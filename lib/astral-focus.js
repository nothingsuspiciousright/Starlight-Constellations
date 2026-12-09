// Local retrieval cues only. Never add assertions to memory or directly to the prompt.
import {recapEnvelope} from './memory-core.js';
import {lexicalTerms,lexicalForms} from './linguistic-precision.js';
import {evidenceRowMap,verifyEvidenceBundle,eligibleEvidenceRow} from './evidence-sources.js';
const str=s=>typeof s==='string'?s:'';
const norm=s=>str(s).normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[\s\u2800]+/gu,' ').trim();
const phrase=s=>' '+norm(s).replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
const generic=new Set('said says looked look looks asked answered reply continued turned thought voice eyes hand hands face head moment suddenly little really thing things сейчас сказал сказала спросил спросила ответил ответила посмотрел посмотрела взгляд глаза голос рука руки лицо голову момент просто снова вдруг немного что-то кто-то ничего только продолжай дальше'.split(' '));
function terms(s){return new Set(lexicalTerms(s).filter(t=>!generic.has(t)).flatMap(t=>lexicalForms(t).filter(x=>x.length>=3&&!generic.has(x))))}
const shared=(a,b)=>[...a].filter(x=>b.has(x));
const strip=s=>str(s).replace(/<!--[\s\S]*?-->/g,' ').replace(/<[^>]*>/g,' ').replace(/[\u2800\t ]+/gu,' ').trim();
const tail=(s,max)=>{s=str(s).trim();if(s.length<=max)return s;const a=s.slice(-max),at=a.search(/\s/u);return at>=0&&at<70?a.slice(at+1):a};
const head=(s,max)=>{s=str(s).trim();if(s.length<=max)return s;const a=s.slice(0,max),at=a.lastIndexOf(' ');return at>max-70?a.slice(0,at):a};
const meaningful=s=>!!s.trim()&&terms(s).size>0;
const privateLine=/\bHIDDEN\b|\bKNOWS\s*:|\bNOBODY\b|^\s*(?:secret|secrets|knowledge permissions|скрытые факты|права на знание|секреты)\s*[:：]?$/iu;
function publicRecap(s){
 // Only avoid using explicitly private headings/lines as automatic search cues.
 // This is a conservative cue filter, not an assertion about character knowledge.
 let privateSection=false;const out=[];
 for(const line of str(s).split(/\n/u)){
  if(/^\s*#{1,6}\s/u.test(line))privateSection=privateLine.test(line.replace(/^\s*#+\s*/,'').trim());
  if(privateSection||privateLine.test(line))continue;
  out.push(line);
 }
 return strip(out.join('\n'));
}
function sceneHeader(s){
 const m=/<mobile_header\b([^>]*?)\/?>/iu.exec(s);if(!m)return {};
 const out={};for(const a of m[1].matchAll(/\b(location|time|date|weather|atmosphere)\s*=\s*(["'])([\s\S]*?)\2/giu)){
  const v=strip(a[3]).slice(0,180);if(v&&!/^[-—–?]+$|^(unknown|n\/a|неизвестно)$/iu.test(v))out[a[1].toLowerCase()]=v;
 }
 return out;
}
function sceneRow(row){
 const raw=str(row.mes),recap=recapEnvelope(raw),header=sceneHeader(raw);
 // Prefer the actual narrative, not the tail containing stats or markup.
 const ru=/<ru(?:\s[^>]*)?>([\s\S]*?)<\/ru\s*>/iu.exec(raw);
 let prose=ru?ru[1]:recap?raw.replace(recap.wrapper,''):raw;
 prose=strip(prose.replace(/<mobile_header\b[^>]*\/?>/giu,''));
 return {prose:tail(prose,1100),recap:publicRecap(recap?.text),header,user:row.is_user===true};
}
function takeScene(rows){
 const recent=[];for(let i=rows.length-1;i>=0&&recent.length<8;i--)if(eligibleEvidenceRow(rows[i]))recent.push(sceneRow(rows[i]));
 const out=[];let location='',boundary=false;
 for(const item of recent){
  const loc=norm(item.header.location);
  if(loc&&location&&loc!==location){boundary=true;break}
  if(loc&&!location)location=loc;
  out.push(item);
 }
 return {items:out,boundary,examined:recent.length};
}
const mutableSlot=f=>f.kind==='anima'&&f.scope==='current'&&!!f.slot;
const sceneSlot=f=>/^(?:location|time|weather|atmosphere|scene)(?::|$)/u.test(f.slot??'');
function verifiedFocusFacts(memory,rows,anchor,location){
 const facts=Array.isArray(memory?.facts)?memory.facts:[],registry=Array.isArray(memory?.entities)?memory.entities:[];
 if(!facts.length||!anchor.trim())return {items:[],entities:[],eligible:0};
 const map=evidenceRowMap(rows),active=[];
 for(const f of facts){
  if(!f||f.hidden||f.knows?.length||f.scope!=='current'||!['genesis','anima'].includes(f.kind)||memory.evidenceConfig?.[f.kind]===false)continue;
  const p=verifyEvidenceBundle(f,map);if(!p)continue;
  active.push({f,index:p[0].number,terms:terms(f.text)});
 }
 const latest=new Map(),conflicted=new Set();
 for(const item of active.filter(x=>mutableSlot(x.f))){
  const old=latest.get(item.f.slot);
  if(!old||old.index<item.index){latest.set(item.f.slot,item);conflicted.delete(item.f.slot)}
  else if(old.index===item.index&&old.f.text!==item.f.text)conflicted.add(item.f.slot);
 }
 const aliases=new Map(),entitiesById=new Map();
 for(const e of registry){
  if(!e?.id||!e.source)continue;const hit=map.get(e.source.id);
  if(!hit||hit.hash!==e.source.hash||!eligibleEvidenceRow(hit.row)||typeof e.quote!=='string'||!e.quote.trim()||!str(hit.row.mes).includes(e.quote))continue;
  entitiesById.set(e.id,e);
  for(const a of [e.en,e.ru,...(e.aliases_en??[]),...(e.aliases_ru??[])]){
   const k=phrase(a);if(k.trim().length<2)continue;
   if(!aliases.has(k))aliases.set(k,new Set());aliases.get(k).add(e.id);
  }
 }
 const anchorPhrase=phrase(anchor),names=new Map();
 for(const [k,ids] of aliases)if(ids.size===1&&anchorPhrase.includes(k)){const id=[...ids][0];if(!names.has(id))names.set(id,[]);names.get(id).push(k)}
 const at=terms(anchor),df=new Map();
 for(const item of active)for(const t of item.terms)if(at.has(t))df.set(t,(df.get(t)??0)+1);
 const scored=[];
 for(const item of active){
  const {f}=item;if(mutableSlot(f)&&(latest.get(f.slot)!==item||conflicted.has(f.slot)))continue;
  // A fresh location header wins over old generic location/scene/weather/time cues.
  if(location&&sceneSlot(f))continue;
  if(!['obligation','relationship','object','condition','event','world','location','time','weather','scene','atmosphere'].includes(f.category)&&!mutableSlot(f))continue;
  const overlap=shared(at,item.terms),fp=phrase(f.text);
  const entityIds=[...names].filter(([,ks])=>ks.some(k=>fp.includes(k))).map(([id])=>id);
  const distinct=overlap.filter(t=>t.length>=6&&(df.get(t)??0)<=2);
  // An entity name by itself is not a reason to resurrect every obligation.
  const nameTerms=new Set([...names.values()].flatMap(ks=>ks.flatMap(k=>[...terms(k)])));
  const other=overlap.filter(t=>!nameTerms.has(t));
  const rare=distinct.some(t=>!nameTerms.has(t));
  if(other.length<2&&!rare&&!(entityIds.length&&other.length))continue;
  const score=other.length*2+(rare?3:0)+Math.min(2,entityIds.length)*2+(f.kind==='anima'?2:0)+(f.category==='obligation'?1:0);
  scored.push({...item,score,entityIds});
 }
 scored.sort((a,b)=>b.score-a.score||b.index-a.index||String(a.f.id).localeCompare(String(b.f.id)));
 const items=scored.slice(0,3).map(x=>({id:x.f.id,text:head(strip(x.f.text),220),kind:x.f.kind,category:x.f.category}));
 // Only add aliases for unambiguous identities actually named in the current scene.
 const entities=[...names.keys()].slice(0,4).flatMap(id=>{const e=entitiesById.get(id);return e?[head([e.en,e.ru].filter(Boolean).join(' '),100)]:[]});
 return {items,entities,eligible:active.length};
}
export function buildAstralFocus(rows,draft='',memory=null){
 const {items,boundary,examined}=takeScene(Array.isArray(rows)?rows:[]);
 const user=head(strip(draft),480),newest=items[0],lastNPC=items.find(x=>!x.user);
 const location=items.find(x=>x.header.location)?.header.location??'';
 const activeHeader=items.find(x=>x.header.location||x.header.atmosphere)?.header??{};
 const scene=[activeHeader.location,activeHeader.atmosphere].filter(Boolean).join(' · ');
 const npc=tail(lastNPC?.prose,550),newestUser=newest?.user?tail(newest.prose,280):'';
 const anchor=[user,npc,newestUser,scene].filter(Boolean).join('\n');
 const at=terms(anchor),prior=[];
 // Prefer short overlapping clauses from earlier turns in the same observed location.
 for(const item of items.slice(0,6)){
  const candidates=[...str(item.recap).split(/[\n!?;]+|\.(?=\s|$)/u),...str(item.prose).split(/[\n!?;]+|\.(?=\s|$)/u)].map(x=>head(x,180)).filter(meaningful);
  let best=null;for(const c of candidates){if(anchor.includes(c))continue;const hit=shared(at,terms(c));const score=hit.length;if(score>0&&(!best||score>best.score))best={text:c,score}}
  if(best&&!prior.some(x=>x.text===best.text))prior.push(best);
 }
 prior.sort((a,b)=>b.score-a.score);
 const focused=verifiedFocusFacts(memory,rows,anchor,location),lines=[];
 // Direct user/NPC cues first for lexical shortlist; newest cues last for precision windows.
 const add=s=>{s=str(s).trim();if(s&&!lines.includes(s))lines.push(s)};
 add(user);add(scene);add(npc);add(newestUser);
 for(const name of focused.entities)add(name);
 for(const fact of focused.items)add(fact.text);
 for(const item of prior.slice(0,3))add(item.text);
 if(!lines.length&&lastNPC)add(tail(lastNPC.prose,550));
 // Keep query compact and deterministic; never append the entire archive.
 const query=lines.join('\n').slice(0,3000);
 return {query,diagnostics:{version:1,rows:items.length,examined,sceneBoundary:boundary,header:!!location,entities:focused.entities.length,factHints:focused.items.length,priorCues:Math.min(3,prior.length),characters:query.length}};
}
