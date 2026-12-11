// Eternal Memory: protected fact classification, bounded recall allocation,
// and a disposable, source-bound local ledger index. Never authoritative storage.
import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {join} from 'node:path';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function eternalCore(facts,unresolved=[]){
 const ids=new Set(),counts={restricted:0,world:0,continuity:0,uncertain:0,unknown:0};
 for(const f of facts){
  const reason=f.hidden||f.knows?.length||f.category==='secret'?'restricted':f.kind==='anima'&&f.scope==='current'?'continuity':f.kind==='genesis'&&f.scope==='current'&&['world','condition'].includes(f.category)?'world':f.uncertainty?'uncertain':null;
  if(reason&&!ids.has(f.id)){ids.add(f.id);counts[reason]++}
 }
 for(const f of unresolved)if(!ids.has(f.id)){ids.add(f.id);counts.unknown++}
 return {ids,counts};
}
// At most twelve candidates: exact bounded subset selection under the actual
// remaining prompt budget. Never change protected history or mandatory memory.
export function adaptiveRecall(candidates,{budget=0,max=0}={}){
 const cap=Math.max(0,Math.floor(Number(budget)||0)),limit=Math.max(0,Math.min(12,Math.floor(Number(max)||0)));
 const items=candidates.slice(0,12).map((x,i)=>({...x,i})).filter(x=>Number.isFinite(x.cost)&&x.cost>0&&x.cost<=cap);
 let best={score:0,cost:0,indices:[]};
 for(let mask=1;mask<(1<<items.length);mask++){
  let cost=0,score=0;const indices=[];
  for(let j=0;j<items.length;j++)if(mask&(1<<j)){
   const x=items[j];cost+=x.cost;score+=Math.max(0,Number.isFinite(x.score)?x.score:0)+.01;indices.push(x.i);
   if(cost>cap||indices.length>limit)break;
  }
  if(cost>cap||indices.length>limit)continue;
  if(score>best.score+1e-8||Math.abs(score-best.score)<=1e-8&&cost<best.cost)best={score,cost,indices};
 }
 return {...best,budget:cap,considered:items.length};
}
const source=x=>x?.source?{id:x.source.id,hash:x.source.hash}:null;
const proof=x=>({source:source(x),quoteHash:typeof x?.quote==='string'?digest(x.quote):null});
export function ledgerSnapshot(state,verified,projection){
 const active=new Set(projection.active.map(f=>f.id)),historical=new Set(projection.historical.map(f=>f.id)),valid=new Set(verified.map(f=>f.id));
 const record=f=>({id:f.id,kind:f.kind,scope:f.scope,hidden:f.hidden===true,source:proof(f),support:(f.support??[]).map(proof),permissionProof:(f.permissionProof??[]).map(p=>({nameHash:digest(p.name),...proof(p)})),assertionHash:digest(f.text??''),lifecycle:f.lifecycle??null});
 const facts=(state.facts??[]).map(f=>({...record(f),status:!valid.has(f.id)?'unverified':active.has(f.id)?'active':historical.has(f.id)?'historical':'verified'}));
 return {version:1,facts,candidates:(state.candidates??[]).map(record),quarantine:(state.evidenceQuarantine??[]).map(f=>({...record(f),status:f.audit?.status??'quarantine'})),audit:(state.evidenceAuditLog??[]).map(x=>({id:x.id,status:x.status,source:source(x),at:x.at??null})),conflicts:projection.conflicts.map(digest)};
}
export function persistLedgerIndex(snapshot,storage){
 if(!storage?.root||! /^[a-f0-9]{32}$/.test(storage.story??''))return {state:'not-configured'};
 const dir=join(storage.root,'astral-index',storage.story),path=join(dir,'ledger.json'),checksum=digest(snapshot);
 try{const old=JSON.parse(readFileSync(path,'utf8'));if(old.checksum===checksum&&digest(old.snapshot)===checksum)return {state:'current',checksum}}catch{}
 let tmp;try{
  mkdirSync(dir,{recursive:true,mode:0o700});tmp=path+'.'+randomUUID()+'.tmp';
  writeFileSync(tmp,JSON.stringify({checksum,snapshot}),{flag:'wx',mode:0o600});renameSync(tmp,path);
  return {state:'updated',checksum};
 }catch{return {state:'unavailable'}}finally{if(tmp)try{rmSync(tmp,{force:true})}catch{}}
}

/** A source-validated projection, never a storage mutation. Mandatory records
 * retain their exact serialization. Optional records are indivisible. */
export function composeLivingFacts({protectedLines,optionalRecords,render,measure,target,fixed=0,reserve=0}){
 const mandatoryCost=measure(render(protectedLines,[])),fullCost=measure(render(protectedLines,optionalRecords));
 const cap=Math.max(0,target-fixed),selected=[];
 const requestedReserve=Math.min(Math.max(0,reserve),Math.max(0,cap-mandatoryCost));
 const ceiling=Math.max(mandatoryCost,cap-requestedReserve);
 if(fullCost<=ceiling)selected.push(...optionalRecords);
 else{
  const ranked=[...optionalRecords].sort((a,b)=>b.score-a.score||b.index-a.index||String(a.id).localeCompare(String(b.id)));
  for(const rec of ranked){
   const candidate=[...selected,rec];
   if(measure(render(protectedLines,candidate))<=ceiling)selected.push(rec);
  }
 }
 selected.sort((a,b)=>a.index-b.index||String(a.id).localeCompare(String(b.id)));
 const selectedIds=new Set(selected.map(r=>r.id));
 const content=render(protectedLines,selected),used=measure(content);
 return {content,diagnostics:{target,fixed,protectedTokens:mandatoryCost,fullTokens:fullCost,selectedTokens:used,selected:selected.length,deferred:optionalRecords.length-selected.length,selectedIds:[...selectedIds],deferredIds:optionalRecords.filter(r=>!selectedIds.has(r.id)).map(r=>r.id),recallReserve:requestedReserve,protectedOverflow:Math.max(0,fixed+mandatoryCost-target)}};
}
