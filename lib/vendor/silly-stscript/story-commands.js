// Starlight host adapters for the read-only subset of ST commands.
// See SillyTavern slash-commands.js and world-info.js at the pinned revision.
import {state,isFalseBoolean,isTrueBoolean} from './bridge.js';
export function rangeForSnapshot(value,count,max=128){
 const m=/^(\d+)(?:-(\d+))?$/.exec(String(value).trim());
 if(!m)return null;
 const start=Number(m[1]),end=Number(m[2]??m[1]);
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||end>=count||end-start+1>max)throw Error('Message range unavailable or exceeds limit');
 return {start,end};
}
export function readMessages(snapshot,value,args={}){
 const r=rangeForSnapshot(value,snapshot.count);if(!r)return '';
 const rows=snapshot.rows;
 if(r.start<snapshot.start||r.end>=snapshot.start+rows.length)throw Error('Requested messages are outside the bounded script snapshot');
 if(args.role&&!['system','assistant','user'].includes(args.role))throw Error('Invalid role');
 return rows.slice(r.start-snapshot.start,r.end-snapshot.start+1).filter(x=>(isTrueBoolean(args.hidden)||!x.hidden)&&(!args.role||x.role===args.role)).map(x=>(isFalseBoolean(args.names)?'':x.name+': ')+x.text).join('\n\n');
}
function snapshot(){const s=state().story;if(!s)throw Error('This command requires an active chat');return s}
function bookFor(s,name){if(typeof name!=='string'||!name)throw Error('file= is required');const matches=s.books.filter(b=>b.name===name||b.id===name);if(matches.length!==1)throw Error('Lorebook not found or ambiguous in active snapshot');return matches[0]}
function getRow(s,at){
 const n=at===undefined||at===''?s.count-1:Number(at);
 const i=n<0?s.count-1+n:n;
 if(!Number.isSafeInteger(i)||i<s.start||i>=s.count)throw Error('Message outside script snapshot');
 return s.rows[i-s.start];
}
const stringify=x=>x===undefined||x===null?'':typeof x==='string'?x:JSON.stringify(x);
export function registerStoryCommands(add){
 add('messages',(a,v)=>readMessages(snapshot(),v,a),{aliases:['message']});
 for(const [name,key] of [['message-role','role'],['message-name','name']])add(name,(a,v)=>{if(v)throw Error('This stage supports reading only');return getRow(snapshot(),a.at)[key]});
 add('getglobalbooks',()=>JSON.stringify(snapshot().books.filter(b=>b.scopes.includes('global')).map(b=>b.name)),{aliases:['getgloballore','getglobalwi']});
 add('getchatbook',(a,v)=>{if(a.create!==undefined&&isTrueBoolean(a.create)||a.name||v)throw Error('Creating a lorebook is not supported by this command yet');return snapshot().books.find(b=>b.scopes.includes('chat'))?.name??''},{aliases:['getchatlore','getchatwi']});
 add('getcharbook',(a,v)=>{
  if(a.create!==undefined&&isTrueBoolean(a.create)||a.name||v)throw Error('Only the current character and existing books are supported');
  const b=snapshot().books.filter(x=>x.scopes.includes('character')||x.scopes.includes('embedded')).map(x=>x.name);
  const type=a.type??'primary';if(type==='primary')return b[0]??'';if(type==='additional')return JSON.stringify(b.slice(1));if(type==='all')return JSON.stringify(b);throw Error('Unknown book type');
 },{aliases:['getcharlore','getcharwi']});
 add('getentryfield',(a,v)=>{const b=bookFor(snapshot(),a.file);const e=b.entries[String(v)];if(!Object.hasOwn(b.entries,String(v))||!e)throw Error('Entry outside script snapshot');const k=a.field??'content';if(typeof k!=='string'||!Object.hasOwn(e,k))throw Error('Field not available');return stringify(e[k])},{aliases:['getlorefield','getwifield']});
 add('is-mobile',()=>state().env.ismobile??'false');
 // Native extensions are explicitly namespaced; not advertised as ST parity.
 add('starlight-chat-title',()=>snapshot().title);
 add('starlight-preset-id',()=>snapshot().preset??'');
 add('starlight-lorebooks',()=>JSON.stringify(snapshot().books.map(({id,name,scopes})=>({id,name,scopes}))));
}
