import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {emptyMemory,memoryAction,projectMemory} from '../lib/memory-core.js';
import {auditFingerprint} from '../lib/astral-auditor.js';
import {inheritStableMemory} from '../lib/stable-memory.js';
import {compile,defaultPreset} from '../lib/spectrum-core.js';
import {buildAstralVolume,astralRank,astralTerms} from '../public/astral-index-core.js';
import {livingWorldFixture,scriptedVolume,scriptedAudit,probes} from '../scripts/living-world-fixture.mjs';

test('Living World Trials I · 3000 literary rows from empty memory through draft, audit and actual compiler',{timeout:180000},async t=>{
 const fixture=livingWorldFixture(),{rows}=fixture,refs=rows.map(r=>r._memoryRef),byId=new Map(rows.map(r=>[r._memoryRef.id,r]));
 const read=async ref=>byId.get(ref.id),root=await mkdtemp(join(tmpdir(),'starlight-living-world-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 let state={...emptyMemory(),mode:'chronicle',budget:20000,recent:14,worldPulseEnabled:false,stableConfig:{enabled:true,living:true,recallBudget:4000,maxRecall:3}};
 const act=async(action)=>{state=await memoryAction(state,action,refs,read)};
 assert.equal(state.facts.length,0);assert.equal(state.volumes.length,0);
 let providerVolumes=0,providerAudits=0;
 for(let from=1;from+39<=rows.length-state.recent;from+=40){
  const to=from+39;
  await act({type:'volume-draft',from,to,title:'Academy · Chapter '+Math.ceil(from/200)});
  const reply=scriptedVolume(fixture,from,to),id=state.draft.id;
  await act({type:'volume-generated-apply',id,jobId:'laboratory-'+from,finish:'stop',text:reply.text,bundledEvidence:{kind:reply.kind,items:reply.items,questions:reply.questions}});
  providerVolumes++;
  assert.equal(state.volumes.at(-1).from,from);assert.equal(state.volumes.at(-1).to,to);
  const decisions=state.candidates.map(c=>({...scriptedAudit(c),fingerprint:auditFingerprint(c)}));
  if(decisions.length){await act({type:'evidence-audit',items:decisions});providerAudits++}
  assert.equal(state.candidates.length,0);
 }
 assert.equal(state.volumes.length,74);assert(state.facts.length>=140);
 const secret=state.facts.find(f=>f.message===146);
 assert(secret?.hidden);assert.deepEqual(secret.knows,['Элиас','Ирис']);
 assert(state.evidenceQuarantine.some(c=>c.text==='Elias owns a diamond crown.'));
 assert(!state.facts.some(f=>f.text==='Elias owns a diamond crown.'));
 const closure=state.facts.find(f=>f.message===1048);
 assert.equal(closure?.lifecycle,'fulfilled');
 const frozen=JSON.stringify({state,rows}),storage={root,story:'a'.repeat(32)};
 const configs=[
  ['no-memory',{...emptyMemory(),worldPulseEnabled:false}],
  ['chronicle-only',{...state,evidenceConfig:{genesis:false,anima:false},stableConfig:{enabled:false}}],
  ['eternal-20k',state],
  ['eternal-30k',{...state,budget:30000}]
 ];
 const measurements=[];
 for(const [config,memory] of configs)for(const probe of probes){
  const start=performance.now();
  const compiled=compile({rows,memory,preset:defaultPreset(),settings:{context:100000,output:8000},draft:probe.draft});
  const delivered=compiled.messages.map(m=>typeof m.content==='string'?m.content:'').join('\n');
  const layers=compiled.budget.layers??{};
  measurements.push({config,probe:probe.id,ms:Math.round(performance.now()-start),blocked:compiled.blocked,recall:probe.expected.every(x=>delivered.includes(x)),memoryTokens:['archive','verified','worldPulse','recall','summary'].reduce((n,k)=>n+(layers[k]??0),0),total:compiled.budget.estimated,method:compiled.budget.method??'estimated'});
  if(config.startsWith('eternal')){
   assert.equal(compiled.blocked,false,compiled.warnings.join('; '));
   assert(delivered.includes('HIDDEN · KNOWS: Элиас, Ирис')||delivered.includes('HIDDEN · KNOWS GROUP:'));
   assert(!delivered.includes('Elias owns a diamond crown.'));
  }
 }
 const projection=projectMemory(state,rows,'',probes[0].draft,null,undefined,storage,{adaptiveMandatoryBudget:true});
 const verified=projection.blocks.filter(b=>b.source==='memory:verified').map(b=>b.content).join('\n');
 assert(verified.includes(secret.text));assert(verified.includes('FULFILLED'));assert(!verified.includes('Iris owes Elias a repair'));
 const forkRows=rows.slice(0,700),branch=inheritStableMemory(state,refs.slice(0,700));
 assert(branch.facts.every(f=>f.message<=700));assert(!branch.facts.some(f=>f.message===1048));
 assert(branch.volumes.every(v=>v.to<=700));
 const fork=projectMemory(branch,forkRows,'','pearwood music box');
 assert(!fork.blocks.some(b=>b.content.includes(closure.text)));
 const staleRows=rows.slice();staleRows[145]={...staleRows[145],_memoryRef:{...refs[145],hash:'edited'}};
 const stale=projectMemory(state,staleRows,'',probes[0].draft);
 assert(stale.blocked);assert(stale.staleFacts.includes(secret.id));
 assert(!stale.blocks.some(b=>b.source==='memory:verified'&&b.content.includes(secret.text)));
 assert.equal(JSON.stringify({state,rows}),frozen);
 // Same corpus and queries; only the shortlist BM25F signal changes.
 const entries=state.volumes.map(v=>({id:v.id,index:buildAstralVolume(v.text,astralTerms,v.title)}));
 const ablation=probes.map(p=>{
  const source=state.volumes.find(v=>v.from<=p.source&&v.to>=p.source)?.id;
  const weights=new Map(astralTerms(p.draft).map(w=>[w,1]));
  const rank=enabled=>{const hit=astralRank(entries,weights,entries.length*20,{bm25:enabled}).hits.findIndex(h=>h.id===source);return hit<0?null:hit+1};
  return {probe:p.id,withoutBm25:rank(false),withBm25:rank(true)};
 });
 t.diagnostic('LIVING_WORLD_RESULT '+JSON.stringify({mode:'scripted auxiliary responses; no live model',rows:rows.length,characters:fixture.cast.length,events:fixture.events.size,volumes:providerVolumes,audits:providerAudits,facts:state.facts.length,quarantine:state.evidenceQuarantine.length,measurements,ablation,safety:{secret:true,closure:true,fork:true,staleSource:true,noMutation:true}}));
});
