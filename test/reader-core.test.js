import test from 'node:test';import assert from 'node:assert/strict';import {prefixHeights,rowAt,windowFor,storyText,parseMessage} from '../public/reader-core.js';
for(const n of [300,1000,3000,10000])test('bounded window '+n,()=>{const p=prefixHeights(Array.from({length:n},(_,i)=>160+(i%11)*97));for(const i of [0,Math.floor(n/2),n-1]){assert.equal(rowAt(p,p[i]),i);const [a,b]=windowFor(p,p[i],800);assert(a<=i&&i<b&&b-a<=40)}});
test('story and raw',()=>{assert.equal(storyText('<ru>Привет</ru><en>Hello</en>','story'),'Привет');assert.equal(storyText('<ru>x</ru>','raw'),'<ru>x</ru>')});
test('swipes',()=>{assert.equal(parseMessage('{"mes":"b","swipes":["a","b"],"swipe_id":1}',7).swipes.length,2)});

test('cartographer time belongs to selected swipe and imports legacy timings',()=>{
 const m={mes:'a',swipe_id:0,swipes:['a','b','c'],extra:{generation_ms:12345},swipe_info:[{extra:{generation_ms:12345}},{gen_started:1700000000000,gen_finished:1700000024000},null]};
 const raw=JSON.stringify(m);assert.equal(parseMessage(raw,0).generationMs,12345);assert.equal(parseMessage(raw,0,1).generationMs,24000);assert.equal(parseMessage(raw,0,2).generationMs,null);
 assert.equal(parseMessage(JSON.stringify({...m,is_user:true}),0).generationMs,null);
 assert.equal(parseMessage(JSON.stringify({mes:'old',gen_started:'2025-01-01T00:00:00Z',gen_finished:'2025-01-01T00:00:07Z'}),0).generationMs,7000);
 assert.equal(parseMessage(JSON.stringify({mes:'manual'}),0).generationMs,null);
});
