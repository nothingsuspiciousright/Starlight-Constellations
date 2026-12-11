import test from 'node:test';
import assert from 'node:assert/strict';
import {nominaHints,nominaProof,importNomina,nominaProjection} from '../lib/nomina.js';
import {emptyMemory,memoryAction} from '../lib/memory-core.js';
import {auditFingerprint} from '../lib/astral-auditor.js';
import {splitCombined,EVIDENCE_START,EVIDENCE_END} from '../lib/chronicle-evidence.js';
const row={mes:'<ru>Оминис⠀Мракс остановился.</ru><en>Ominis⠀Gaunt stopped.</en>'};
const ref={id:'one',hash:'a'};
const pair={message:1,en:'Ominis Gaunt',ru:'Оминис Мракс',quote:'Ominis⠀Gaunt',ruQuote:'Оминис⠀Мракс'};
test('Nomina hints and proof preserve exact original and recap names',()=>{
 assert.deepEqual(nominaHints(row),{en:['Ominis⠀Gaunt'],ru:['Оминис⠀Мракс']});
 assert.deepEqual(nominaProof(row,pair),{ruQuote:pair.ruQuote});
 assert.equal(nominaProof(row,{...pair,ru:'Оминус Мракс'}),null);
 assert.equal(nominaProof(row,{...pair,ruQuote:'Оминис Мракс'}),null);
});
test('Nomina appendix is optional and separate from facts',()=>{
 const v=splitCombined('Volume\n'+EVIDENCE_START+'\n'+JSON.stringify({items:[],questions:[],names:[pair]})+'\n'+EVIDENCE_END);
 assert.deepEqual(v.evidence.names,[pair]);assert.equal(v.text,'Volume');
});
test('Nomina bundled proposal is audited with exact source and never inserted as a fact',async()=>{
 const rows=[ref,{id:'recent',hash:'b'}],read=async r=>r.id==='one'?row:{mes:'Latest'};
 let s={...emptyMemory(),mode:'chronicle',recent:1};
 s=await memoryAction(s,{type:'volume-draft',from:1,to:1},rows,read);
 s=await memoryAction(s,{type:'volume-generated-apply',id:s.draft.id,text:'History [m1]',jobId:'fixture',finish:'stop',bundledEvidence:{kind:'both',items:[],questions:[],names:[pair]}},rows,read);
 assert.equal(s.candidates.length,1);
 const c=s.candidates[0];assert.equal(c.kind,'entity');assert(c.nominaProof);
 s=await memoryAction(s,{type:'evidence-audit',items:[{id:c.id,fingerprint:auditFingerprint(c),decision:'approve',reason:'Public same name',privacy:'public'}]},rows,read);
 assert.equal(s.facts.length,0);assert.equal(s.entities.length,1);assert.equal(s.entities[0].ru,'Оминис Мракс');
 assert.match(nominaProjection(s.entities),/Оминис Мракс/);
});
test('author dictionary can correct spelling without API, and conflicts are atomic',()=>{
 const s=emptyMemory();importNomina(s,'Ominis Gaunt — Оминис Мракс\nGarreth Weasley — Гарет Уизли');
 importNomina(s,'Garreth Weasley — Гаррет Уизли');assert.equal(s.entities.length,2);assert.equal(s.entities[1].ru,'Гаррет Уизли');
 const before=structuredClone(s.entities);assert.throws(()=>importNomina(s,'Other Person — Оминис Мракс'));assert.deepEqual(s.entities,before);
});

test('Nomina backfill uses an archived source only, preserves exact hints, and rejects a changed source',async()=>{
 const {buildNominaBackfillInput}=await import('../lib/evidence-service.js');
 const second={id:'recent',hash:'b'};
 const memory={...emptyMemory(),mode:'chronicle',recent:1,volumes:[{id:'old',from:1,to:1,source:[ref],text:'Do not rewrite this volume'}]};
 const n={snapshot:async()=>({id:'s',revision:1,messages:2,rowIds:['one','recent']}),memory:async()=>({memory}),async *contextRows(){yield {...row,_memoryRef:ref};yield {mes:'Recent',_memoryRef:second}}};
 const body={story:'s',revision:1,nominaVolume:'old',from:1,to:1,context:20000,maxOutput:1000};
 const p=await buildNominaBackfillInput(n,body);
 assert.equal(p.kind,'nomina');assert.equal(p.volumeId,'old');assert.equal(p.noHints,false);
 assert.deepEqual(JSON.parse(p.messages[1].content).records[0].nameHints,nominaHints(row));
 assert.equal(memory.volumes[0].text,'Do not rewrite this volume');
 await assert.rejects(buildNominaBackfillInput(n,{...body,to:2}));
 await assert.rejects(buildNominaBackfillInput({...n,async *contextRows(){yield {...row,_memoryRef:{...ref,hash:'changed'}};yield {mes:'Recent',_memoryRef:second}}},body),/source changed/);
 const empty=await buildNominaBackfillInput({...n,async *contextRows(){yield {mes:'<ru>Тихо.</ru><en>Silence.</en>',_memoryRef:ref};yield {mes:'Recent',_memoryRef:second}}},body);
 assert.equal(empty.noHints,true);
});
