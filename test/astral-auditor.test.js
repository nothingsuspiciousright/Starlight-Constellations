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
