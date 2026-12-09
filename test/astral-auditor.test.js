import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyMemory,memoryAction} from '../lib/memory-core.js';
import {auditFingerprint,parseAuditResponse,sameMemoryAssertion} from '../lib/astral-auditor.js';
const refs=[{id:'one',hash:'a'},{id:'two',hash:'b'}],read=async r=>({mes:r.id==='one'?'A blue lantern was found. A secret was whispered.':'A blue lantern was found.'});
const candidate=(message,quote,text,extra={})=>({kind:'genesis',message,quote,text,category:'event',scope:'current',...extra});
test('auditor rechecks sources, isolates hidden records and consolidates exact facts',async()=>{
 let s={...emptyMemory(),mode:'chronicle'};
 s=await memoryAction(s,{type:'evidence-batch',origin:'model',from:1,to:2,items:[candidate(1,'A blue lantern was found.','A blue lantern was found.'),candidate(2,'A blue lantern was found.','A blue lantern was found.'),candidate(1,'A secret was whispered.','A secret was whispered.',{category:'secret',hidden:true,knows:[]})]},refs,read);
 const items=s.candidates.map(c=>({id:c.id,fingerprint:auditFingerprint(c),decision:'approve',reason:'Verified'}));
 s=await memoryAction(s,{type:'evidence-audit',items},refs,read);
 assert.equal(s.facts.length,1);assert.equal(s.candidates.length,0);assert.equal(s.evidenceQuarantine.length,1);assert.equal(s.evidenceReport.results[1].status,'consolidated');
 assert.equal(s.evidenceQuarantine[0].hidden,true);
});
test('stale fingerprint or source never becomes an approved fact',async()=>{
 let s={...emptyMemory(),mode:'chronicle'};
 s=await memoryAction(s,{type:'evidence-batch',origin:'model',from:1,to:1,items:[candidate(1,'A blue lantern was found.','A blue lantern was found.')]},refs,read);
 const c=s.candidates[0];s=await memoryAction(s,{type:'evidence-audit',items:[{id:c.id,fingerprint:'bad',decision:'approve',reason:'Verified'}]},refs,read);
 assert.equal(s.facts.length,0);assert.equal(s.candidates.length,1);
 s=await memoryAction(s,{type:'evidence-audit',items:[{id:c.id,fingerprint:auditFingerprint(c),decision:'approve',reason:'Verified'}]},[{id:'one',hash:'changed'},refs[1]],read);
 assert.equal(s.facts.length,0);assert.equal(s.candidates.length,1);
});
test('audit rejects invented or duplicate decision IDs',()=>{
 assert.throws(()=>parseAuditResponse(JSON.stringify({decisions:[{id:'wrong',decision:'approve',reason:'yes'}]}),['right']));
 assert.throws(()=>parseAuditResponse(JSON.stringify({decisions:[{id:'right',decision:'approve',reason:'yes'},{id:'right',decision:'reject',reason:'no'}]}),['right']));
 assert.equal(sameMemoryAssertion(candidate(1,'a','same',{hidden:true,knows:['A']}),candidate(2,'a','same',{hidden:true,knows:['B']})),false);
});

test('compact audit retains exact quote and timeline without uploading irrelevant original prose',async()=>{
 const {buildAuditInput}=await import('../lib/evidence-service.js');
 const raw='Before. A blue lantern was found. After. '+('IRRELEVANT_PROSE '.repeat(15000))+'<en>A lantern was found.</en>';
 const rows=[{mes:raw,_memoryRef:{id:'one',hash:'a'}},{mes:'<ru>'+('OTHER_PROSE '.repeat(10000))+'</ru><en>The lantern was given away.</en>',_memoryRef:{id:'two',hash:'b'}}];
 const c={...candidate(1,'A blue lantern was found.','A blue lantern was found.'),id:'c',origin:'model',source:{id:'one',hash:'a'},knows:[]};
 const record={revision:1,messages:2,memory:{candidates:[c],facts:[],entities:[]}};
 const n={async *contextRows(){yield* rows}},counter={method:'fixture',measure:async messages=>messages.reduce((n,m)=>n+m.content.length,0)};
 const p=await buildAuditInput(n,{story:'s',context:10000,maxOutput:1000},counter,record);
 const data=JSON.parse(p.messages[1].content);
 assert.equal(p.candidates.length,1);assert.equal(data.evidence[0].excerpts[0].text.includes(c.quote),true);
 assert(data.records.some(r=>r.text==='The lantern was given away.'));
 assert(p.budget.estimated<5000);assert(!p.messages[1].content.includes('OTHER_PROSE'));
 assert.deepEqual(p.omitted,[]);
});

test('rescue retains verified historical gift and explicit uncertainty, not current possession',async()=>{
 let s={...emptyMemory(),mode:'chronicle'};
 s=await memoryAction(s,{type:'evidence-batch',origin:'model',from:1,to:1,items:[candidate(1,'A blue lantern was found.','A blue lantern was found and is still held.')]},refs,read);
 const c=s.candidates[0];
 const [d]=parseAuditResponse(JSON.stringify({decisions:[{id:c.id,decision:'approve',reason:'Only finding is established.',replacement:'A blue lantern was found.',uncertainty:'Its subsequent fate is unknown.'}]}),[c.id]);
 s=await memoryAction(s,{type:'evidence-audit',items:[{...d,fingerprint:auditFingerprint(c)}]},refs,read);
 assert.equal(s.facts[0].text,'A blue lantern was found.');assert.equal(s.facts[0].uncertainty,'Its subsequent fate is unknown.');
 assert.match(s.facts[0].auditRevision.originalText,/still held/);assert.equal(s.evidenceQuarantine.length,0);
});
test('explicit narrator-only secret survives without granting knowledge; fabricated permissions stay deferred',async()=>{
 let s={...emptyMemory(),mode:'chronicle'};
 s=await memoryAction(s,{type:'evidence-batch',origin:'model',from:1,to:1,items:[candidate(1,'A secret was whispered.','A secret was whispered.',{category:'secret',hidden:true,knows:['A']})]},refs,read);
 const c=s.candidates[0];
 const bad={id:c.id,decision:'approve',reason:'Bad permission',confirmedKnows:['B'],permissionProof:[{name:'B',message:1,quote:'A secret was whispered.'}],fingerprint:auditFingerprint(c)};
 let q=await memoryAction(s,{type:'evidence-audit',items:[bad]},refs,read);
 assert.equal(q.facts.length,0);assert.equal(q.evidenceQuarantine.length,1);
 s=await memoryAction(s,{type:'evidence-audit',items:[{...bad,confirmedKnows:[],permissionProof:[]}]},refs,read);
 assert.equal(s.facts.length,1);assert.equal(s.facts[0].hidden,true);assert.deepEqual(s.facts[0].knows,[]);
});
