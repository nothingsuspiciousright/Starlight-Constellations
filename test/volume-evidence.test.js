import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {emptyMemory,memoryAction} from '../lib/memory-core.js';
const refs=[{id:'one',hash:'a'},{id:'two',hash:'b'}],read=async()=>({mes:'A blue lantern was found.'});
const item={kind:'genesis',message:1,quote:'A blue lantern was found.',text:'A blue lantern was found.',category:'event',scope:'current'};
test('deleting a volume clears its candidate/checkpoint/question but retains independent evidence',async()=>{
 let s={...emptyMemory(),mode:'chronicle',recent:1};
 s=await memoryAction(s,{type:'volume-draft',from:1,to:1},refs,read);
 const id=s.draft.id;
 s=await memoryAction(s,{type:'volume-generated-apply',id,jobId:'fixture',finish:'stop',text:'History',bundledEvidence:{kind:'both',items:[item],questions:[{message:1,text:'Where is the lantern?'}]}},refs,read);
 assert.equal(s.candidates[0].volumeId,id);assert.equal(s.questions[0].volumeId,id);
 s=await memoryAction(s,{type:'evidence-batch',origin:'manual',from:1,to:1,items:[{...item,text:'Independent observation.'}]},refs,read);
 s=await memoryAction(s,{type:'volume-remove',id,resetEvidence:true},refs,read);
 assert.equal(s.volumes.length,0);assert.equal(s.candidates.length,1);assert.equal(s.candidates[0].origin,'manual');assert.equal(s.questions.length,0);assert.equal(s.evidenceChecks.length,1);
});
test('legacy orphan cleanup matches bundled checkpoint, not independent records with same source',async()=>{
 const s={...emptyMemory(),mode:'chronicle',facts:[{id:'old',origin:'model',source:refs[0],createdAt:'2026-01-01T00:00:00.000Z'},{id:'manual',origin:'manual',source:refs[0]}],evidenceChecks:[{id:'check',origin:'model',bundled:true,from:1,to:1,signature:createHash('sha256').update(JSON.stringify([['one','a']])).digest('hex'),candidateIds:['old'],createdAt:'2026-01-01T00:00:00.003Z'}],questions:[{id:'q',source:refs[0],createdAt:'2026-01-01T00:00:00.002Z'}]};
 const result=await memoryAction(s,{type:'volume-evidence-cleanup',resetEvidence:true},refs,read);
 assert.deepEqual(result.facts.map(f=>f.id),['manual']);assert.equal(result.evidenceChecks.length,0);assert.equal(result.questions.length,0);
});

test('bundled evidence certifies only layers enabled when a saved draft is applied',async()=>{
 const {planEvidenceExtraction}=await import('../lib/evidence-core.js');
 let s={...emptyMemory(),mode:'chronicle',recent:1};
 s=await memoryAction(s,{type:'volume-draft',from:1,to:1},refs,read);
 const id=s.draft.id;
 s=await memoryAction(s,{type:'volume-generated-edit',id,jobId:'fixture',finish:'stop',text:'History',bundledEvidence:{kind:'both',items:[item,{...item,kind:'anima',slot:'object:lantern'}],questions:[]}},refs,read);
 const paused=await memoryAction(s,{type:'evidence-config',genesis:false,anima:false},refs,read);
 const noEvidence=await memoryAction(paused,{type:'volume-apply',id},refs,read);
 assert.equal(noEvidence.volumes.length,1);assert.equal(noEvidence.evidenceChecks.length,0);
 s=await memoryAction(s,{type:'evidence-config',genesis:true,anima:false},refs,read);
 s=await memoryAction(s,{type:'volume-apply',id},refs,read);
 assert.equal(s.evidenceChecks[0].kind,'genesis');assert.equal(s.candidates.length,1);assert.equal(planEvidenceExtraction(s,refs),null);
 s=await memoryAction(s,{type:'evidence-config',genesis:true,anima:true},refs,read);
 assert.equal(planEvidenceExtraction(s,refs).volume,id);
});
