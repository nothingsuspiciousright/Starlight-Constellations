import test from 'node:test';
import assert from 'node:assert/strict';
import {automaticAuditOffer} from '../public/memory-live.js';
const candidate=(id,overrides={})=>({id,origin:'model',volumeId:'v',...overrides});
test('automatic audits are volume-owned and exclude restored/manual/orphan records',()=>{
 const memory={volumes:[{id:'v'}],candidates:[candidate('a',{bundled:true}),candidate('b'),candidate('c',{origin:'manual'}),candidate('d',{auditRestored:true}),candidate('e',{volumeId:'deleted'})]};
 assert.deepEqual(automaticAuditOffer(memory).ids,['a','b']);
 const remaining={...memory,candidates:memory.candidates.slice(1)};
 assert.equal(automaticAuditOffer(remaining),null);
 assert.deepEqual(automaticAuditOffer(remaining,{continuation:true}).ids,['b']);
 assert.notEqual(automaticAuditOffer(memory).key,automaticAuditOffer(remaining,{continuation:true}).key);
 assert.equal(automaticAuditOffer(memory,{attempts:4}),null);
});
test('unchanged pending set has stable key regardless of order',()=>{
 const a={volumes:[{id:'v'}],candidates:[candidate('b',{bundled:true}),candidate('a')]};
 assert.equal(automaticAuditOffer(a).key,automaticAuditOffer({...a,candidates:[...a.candidates].reverse()}).key);
});
