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
