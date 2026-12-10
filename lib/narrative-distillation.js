// Archive compression is a projection, never an edit of approved source text.
import {evidenceSources,verifyEvidenceBundle,eligibleEvidenceRow} from './evidence-sources.js';
export const DISTILLATION_RULES=' Use a single authoritative occurrence of each assertion within the output. Prefer four compact sections: Entities (only newly established enduring identity facts), Narrative Chronicle (dated, source-numbered events and consequences), Hidden Knowledge (all restricted facts, explicit permissions or unknown permissions; place the actual secret only here, not in Entities, public events or Unresolved Threads; refer to event IDs without restating secret details), Unresolved Threads (only meaningful still-open threads, reference the event numbers rather than restating their narrative). Do not add a separate inventory table, duplicate biographies or repeat a full event in another section. Preserve relationship development, emotional turning points, character-specific motives and explicitly attributed subjective perceptions, meaningful gestures, gifts, inside jokes, promises, symbolic details and dramatic irony. Do not reduce characters to mechanical event logs or invent motives. Repeated actions at different times are distinct events: retain their development or an accurate count and pattern, never collapse them as duplicates. Group related actions under one event ID, prefer short sentences and avoid routine minute-by-minute timestamps, repeated gestures with no distinct narrative meaning, full NPC roster and incidental classroom procedure. Preserve distinct emotionally meaningful moments. Give dated context only where it helps interpretation. Keep facts atomic and use explicit names, not ambiguous pronouns. Preserve every consequential change, contradiction, exception, uncertainty, disclosure and knowledge restriction. Use existing-history hints only to avoid repeating unchanged established background, never as new evidence or as a reason to omit a new event. Do not cite an earlier hint as a source of a new claim. The new volume must remain intelligible if earlier archive retrieval is unavailable.';
const publicHistory=f=>f?.kind==='genesis'&&!f.hidden&&!f.knows?.length&&f.scope==='current'&&!f.slot&&!f.due&&!f.uncertainty;
const background=f=>publicHistory(f)&&['condition','world','other'].includes(f.category)&&typeof f.text==='string'&&f.text.length<=300;
export function priorHintCandidates(memory,from,rowIds){
 // Only earlier source IDs; never feed facts from the range being regenerated.
 const positions=new Map(rowIds.slice(0,from).map((id,i)=>[id,i]));
 return (memory.facts??[]).filter(f=>background(f)&&evidenceSources(f).length&&evidenceSources(f).every(x=>positions.has(x.source?.id))).slice(-100);
}
export function priorHistoryHints(candidates,rowMap){
 const hints=[],seen=new Set();let chars=0;
 for(const f of [...candidates].reverse()){
  const proof=verifyEvidenceBundle(f,rowMap);
  if(!proof||seen.has(f.text)||chars+f.text.length>1800||hints.length>=12)continue;
  seen.add(f.text);chars+=f.text.length;
  hints.push({message:proof[0].number,text:f.text});
 }
 return hints.reverse();
}
const normalize=s=>String(s??'').replace(/[\s\u2800]+/gu,' ').trim();
// A full exact standalone bullet with one explicit matching source number is
// sufficient for ordinary historical assertions. Never use fuzzy matching or
// substring matches, or suppress secrets, uncertainty, temporal state or links.
function exactPublicLines(volume){
 const entries=new Set();let section='';
 for(const raw of String(volume.text??'').split('\n')){
  const line=raw.replaceAll('\u2800',' ').trim();
  const heading=/^#{1,6}\s+(.+)$/.exec(line);
  if(heading){section=heading[1].toLowerCase();continue}
  // Restrict to explicitly named public narrative sections. Dates and subheadings
  // within the narrative keep the same section; unknown headings fail closed.
  if(!/^(?:narrative chronicle|chronicle)$/.test(section))continue;
  const m=/^-\s+(.+?)\s*\[(\d+)\]\s*$/.exec(line);
  if(!m||/\b(?:HIDDEN|KNOWS|NOBODY|unknown|uncertain|rumou?r|allegedly|recounted)\b/i.test(m[1])||/\[|\]|[<>]/.test(m[1]))continue;
  entries.add(Number(m[2])+'\0'+normalize(m[1]));
 }
 return entries;
}
export function duplicateArchiveFacts(facts,accepted,blocks,rowMap,linkedIds){
 const bySource=new Map(),dedup=new Set();
 for(const {v,start,end} of accepted){
  // Only actual full volume blocks; distilled epochs/capsules may omit the fact.
  const block=blocks.find(b=>b.source==='memory:'+v.id);
  if(!block||!block.content.startsWith('[CHRONICLE · ')||!block.content.includes('\n'+v.text+'\n[/CHRONICLE]'))continue;
  const lines=exactPublicLines(v);if(!lines.size)continue;
  for(const r of v.source??[])bySource.set(r.id,{lines,start,end});
 }
 for(const f of facts){
  if(!publicHistory(f)||f.category!=='event'||f.support?.length||linkedIds.has(f.id))continue;
  const v=bySource.get(f.source?.id),hit=rowMap.get(f.source?.id);
  if(!v||!hit||hit.hash!==f.source.hash||hit.index<v.start||hit.index>=v.end||!v.lines.has((hit.index+1)+'\0'+normalize(f.text)))continue;
  dedup.add(f.id);
 }
 return dedup;
}
