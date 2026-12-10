import test from 'node:test';
import assert from 'node:assert/strict';
import {automaticAuditOffer,readyCheckpointRecovery} from '../public/memory-live.js';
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

test('automatic recovery never applies stale, edited, interrupted or protected results',()=>{
 const job={status:'ready',finish:'stop',text:'Volume [m1]',orphan:false};
 assert(readyCheckpointRecovery(job,{enabled:true}));
 for(const opts of [{enabled:false},{enabled:true,busy:true},{enabled:true,protectedEpoch:true},{enabled:true,stale:true}])assert.equal(readyCheckpointRecovery(job,opts),false);
 for(const patch of [{edited:true},{orphan:true},{status:'interrupted'},{finish:'length'},{text:' '}])assert.equal(readyCheckpointRecovery({...job,...patch},{enabled:true}),false);
});
