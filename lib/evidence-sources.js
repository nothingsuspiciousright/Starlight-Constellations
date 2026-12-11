// Explicit source bundles, not automatic consolidation of claims.
import {primaryProse} from './audit-source-packet.js';
export const sameEvidenceRef=(a,b)=>!!a&&!!b&&a.id===b.id&&a.hash===b.hash;
export const eligibleEvidenceRow=r=>r&&!r.is_system&&r.extra?.excludeFromContext!==true&&r.extra?.exclude_from_context!==true;
export function evidenceSources(f){
 if(!f?.source)return [];
 return [{source:f.source,quote:f.quote,message:f.message},...(Array.isArray(f.support)?f.support:[])];
}
export function evidenceRefIndex(refs){
 const index=new Map();for(const r of refs){if(!r?.id)continue;index.set(r.id,index.has(r.id)?null:r)}return index;
}
// Private audiences never merge implicitly.
export const animaStateKey=f=>f?.kind==='anima'&&f.scope==='current'&&f.slot?JSON.stringify([f.slot,f.hidden===true?'private':'public',f.hidden?[...new Set(f.knows??[])].sort():[]]):null;
export function permissionRefsValid(f,index){
 if(f.permissionProof===undefined)return true;
 if(!f.hidden||!Array.isArray(f.permissionProof)||!Array.isArray(f.knows)||f.permissionProof.length!==f.knows.length)return false;
 const names=new Set(),sources=evidenceSources(f);
 for(const p of f.permissionProof){
  if(!p||!f.knows.includes(p.name)||names.has(p.name)||!p.source||typeof p.quote!=='string'||!p.quote.trim()||!sameEvidenceRef(index.get(p.source.id),p.source)||!sources.some(x=>sameEvidenceRef(x.source,p.source)))return false;
  names.add(p.name);
 }
 return names.size===f.knows.length;
}
export function permissionBundleValid(f,map){
 if(f.permissionProof===undefined)return true;
 if(!Array.isArray(f.permissionProof))return false;
 const index=new Map(evidenceSources(f).filter(x=>x?.source).map(x=>[x.source.id,{id:x.source.id,hash:map.get(x.source.id)?.hash}]));
 if(!permissionRefsValid(f,index))return false;
 return f.permissionProof.every(p=>{const hit=map.get(p.source.id);return eligibleEvidenceRow(hit?.row)&&primaryProse(hit.row).includes(p.quote)});
}
export function evidenceRefsValid(f,refs){
 const sources=evidenceSources(f),index=refs instanceof Map?refs:evidenceRefIndex(refs);
 return sources.length>0&&sources.every(x=>sameEvidenceRef(index.get(x.source?.id),x.source))&&permissionRefsValid(f,index);
}
export function evidenceRowMap(rows){
 const map=new Map(),duplicate=new Set();
 for(const [index,row] of rows.entries()){
  const ref=row._memoryRef;if(!ref?.id)continue;
  if(map.has(ref.id)){duplicate.add(ref.id);continue}
  map.set(ref.id,{index,hash:ref.hash,row});
 }
 for(const id of duplicate)map.delete(id);
 return map;
}
export function verifyEvidenceBundle(f,map,{legacyQuoteOptional=false}={}){
 const sources=evidenceSources(f);if(!sources.length)return null;
 const seen=new Set(),out=[];
 for(const [i,x] of sources.entries()){
  const hit=map.get(x.source?.id);if(!hit||seen.has(x.source.id)||hit.hash!==x.source.hash||!eligibleEvidenceRow(hit.row))return null;
  const quote=x.quote;
  if(!(i===0&&legacyQuoteOptional&&!f.support?.length&&quote===undefined)&&!(typeof quote==='string'&&quote.trim()&&typeof hit.row.mes==='string'&&hit.row.mes.includes(quote)))return null;
  if(i&&hit.index>=out[0].number-1)return null;
  seen.add(x.source.id);out.push({number:hit.index+1,source:x.source,quote});
 }
 return permissionBundleValid(f,map)?out:null;
}

// A narrowly scoped reconciliation: an old public Anima record with a
// stale supporting quotation is not a current-state blocker if its primary
// source is still exact and a strictly later, fully verified public state
// supersedes it. Never repair, merge or rewrite the evidence ledger here.
export function reconcileHistoricalSupport(all,verified,map,links=[]){
 const valid=new Set(verified.map(f=>f.id)),linked=new Set(links.flatMap(l=>[l.from,l.to,l.evidence]));
 const slots=new Map(),retired=[];
 for(const f of all)if(animaStateKey(f)){if(!slots.has(f.slot))slots.set(f.slot,[]);slots.get(f.slot).push(f)}
 const ordinary=f=>f.kind==='anima'&&f.scope==='current'&&!!f.slot&&!f.hidden&&!f.knows?.length&&f.permissionProof===undefined&&!f.uncertainty&&!f.sourceMode&&!f.sourceBasis&&!linked.has(f.id)&&!f.historyOnly&&!f.lifecycle;
 for(const f of all){
  if(valid.has(f.id)||!ordinary(f)||!f.support?.length)continue;
  const primary=verifyEvidenceBundle({...f,support:[]},map);
  if(!primary)continue;
  const peers=slots.get(f.slot)??[];
  if(peers.some(p=>!ordinary(p)))continue;
  const positions=peers.map(p=>({p,at:map.get(p.source?.id)?.index}));
  if(positions.some(x=>!Number.isInteger(x.at)))continue;
  const latest=Math.max(...positions.map(x=>x.at)),current=positions.filter(x=>x.at===latest);
  if(latest<=primary[0].number-1||current.length!==1||!valid.has(current[0].p.id))continue;
  retired.push({id:f.id,supersededBy:current[0].p.id});
 }
 return retired;
}
