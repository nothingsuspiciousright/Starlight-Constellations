// A script runs on a snapshot. Only one durable store may be changed per
// execution until a cross-store transaction journal exists.
import {validateVariables} from './variable-store.js';
import {LibraryError} from './library-store.js';
import {runScriptPreview} from './stscript-service.js';
import {availableReplies} from '../public/command-core.js';
const same=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k]);
export function planScriptCommit(beforeLocal,beforeGlobal,result){
 if(result.aborted)return {kind:'none'};
 const local=validateVariables(result.local),global=validateVariables(result.global),lc=!same(beforeLocal,local),gc=!same(beforeGlobal,global);
 if(lc&&gc)throw new LibraryError('Script changes both chat and global variables; split into two runs. Nothing saved.',409);
 return lc?{kind:'local',values:local}:gc?{kind:'global',values:global}:{kind:'none'};
}
export function createStoryScriptService(narrative,identity,variables,replies,execute=runScriptPreview){
 let running=false;
 return async body=>{
  if(running)throw new LibraryError('Another story script is running',409);
  if(!body||typeof body.source!=='string'||body.source.length>32768||typeof body.story!=='string'||!/^[a-f0-9]{32}$/.test(body.story)||!Number.isSafeInteger(body.revision)||body.revision<0)throw new LibraryError('Invalid script request');
  running=true;
  try{
   const snap=await narrative.snapshot(body.story);
   if(snap.revision!==body.revision||snap.lazy||snap.trashed||snap.assistant)throw new LibraryError('Active roleplay chat changed or is unavailable',409);
   const globals=await variables.get(),local=validateVariables(snap.macroVariables??{}),global=validateVariables(globals.values);
   const binding=snap.identity??{}, {character,persona,books=[]}=await identity.worldInfo(binding),char=character?.payload?.data??character?.payload??{},facet=persona?.facets?.find(x=>x.id===binding.facet),user=String(facet?.name??persona?.name??'You'),name=String(char.name??'Narrator');
   const last=await narrative.lastChatRow(snap);
   const env={user,char:name,group:name,groupnotmuted:name,notchar:user,persona:String(facet?.description??persona?.description??''),description:String(char.description??''),personality:String(char.personality??''),scenario:String(snap.spectrum?.scenario||char.scenario||''),charprompt:String(char.system_prompt??''),charinstruction:String(char.post_history_instructions??''),charfirstmessage:String(char.first_mes??''),macroGreetings:Array.isArray(char.alternate_greetings)?char.alternate_greetings:[],charcreatornotes:String(char.creator_notes??''),charversion:String(char.character_version??''),lastmessage:String(last?.mes??'').slice(0,100000),lastmessageid:snap.messages?String(snap.messages-1):'',allchatrange:snap.messages?'0-'+(snap.messages-1):'',ismobile:String(body.isMobile===true),macroNow:Date.now()};
   const library=availableReplies((await replies.get()).replies,snap.id).filter(x=>x.kind==='script');
   // Shadow global replies by chat-specific replies with the same label.
   const scripts=Object.fromEntries([...library.filter(x=>x.story===null),...library.filter(x=>x.story===snap.id)].map(x=>[x.name,x.text]));
   // Keep snapshot data bounded; only active books are exposed to explicitly run scripts.
   const storyRows=narrative.scriptRows?await narrative.scriptRows(snap.id,snap.revision):{start:snap.messages,count:snap.messages,rows:[]};
   let loreBytes=0;const lore=[];
   for(const b of books){
    const entries=Object.create(null),rawEntries=b.payload?.entries??{};
    const scopes=[...new Set([b.scope,...(binding.lorebooks??[]).includes(b.id)?['chat']:[],...(character?.worldInfoBooks??[]).includes(b.id)?['character']:[]])];
    for(const [key,entry] of Object.entries(rawEntries)){
     if(!entry||typeof entry!=='object')continue;
     const selected=Object.fromEntries(Object.entries(entry).filter(([k])=>!['__proto__','constructor','prototype'].includes(k)));
     const size=Buffer.byteLength(JSON.stringify(selected))+Buffer.byteLength(key);
     if(loreBytes+size>512*1024)break;
     loreBytes+=size;entries[String(entry.uid??entry.id??key)]=selected;
    }
    lore.push({id:b.id,name:String(b.name??char.name??'Embedded lorebook'),scopes,entries});
   }
   const story={...storyRows,title:String(snap.title??''),preset:snap.spectrum?.preset??null,books:lore};
   const result=await execute({source:body.source},{env,local,global,scripts,story});
   const plan=planScriptCommit(local,global,result);
   const latest=await narrative.snapshot(snap.id);
   if(latest.revision!==snap.revision||(await variables.get()).revision!==globals.revision)throw new LibraryError('Script snapshot changed; nothing saved',409);
   let revision=snap.revision;
   if(plan.kind==='local')revision=(await narrative.mutate(snap.id,{op:'variables',revision,values:plan.values})).revision;
   if(plan.kind==='global')await variables.save({revision:globals.revision,values:plan.values});
   // Do not return complete variable dictionaries to the client.
   return {pipe:result.pipe,events:result.events,steps:result.steps,aborted:result.aborted,revision,committed:plan.kind};
  }finally{running=false}
 };
}
