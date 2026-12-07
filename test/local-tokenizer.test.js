import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalTokenizer,tokenizerFamily} from '../lib/local-tokenizer.js';
test('SillyTavern model family mapping and local counting cache',async()=>{
 for(const name of ['gemini-4-carbon','gemini-4-argon','google/gemini-4-neon','gemini-4-hydrogen'])assert.equal(tokenizerFamily(name),'gemma');
 assert.equal(tokenizerFamily('claude-opus'), 'claude');assert.equal(tokenizerFamily('gpt-4o'),'gpt');assert.equal(tokenizerFamily('unknown'),null);
 let loads=0,counts=0;
 const t=createLocalTokenizer({loader:async(family)=>{loads++;return {name:family,approximate:true,count:s=>{counts++;return [...s].length}}}});
 const m=[{content:'abc'},{content:'аб'},{content:'abc'}],trace=[{source:'preset'},{source:'history:0'},{source:'memory:verified'}];
 const v=await t.measure('gemini-4-carbon',m,trace);assert.equal(v.textTokens,8);assert.deepEqual(v.layers,{instructions:3,history:2,memory:3,draft:0});assert.equal(counts,2);
 await t.measure('gemini-4-neon',m,trace);assert.equal(loads,1);assert.equal(counts,2);
 await t.measure('claude-opus',m,trace);assert.equal(loads,2);assert.equal(counts,4);
 assert.equal((await t.measure('unknown',m)).status,'unsupported');
 const bad=createLocalTokenizer({loader:async()=>{throw Error('missing')}});
 assert.equal((await bad.measure('gemini-4-carbon',m)).status,'unavailable');
});
