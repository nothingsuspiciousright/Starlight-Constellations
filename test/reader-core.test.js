import test from 'node:test';import assert from 'node:assert/strict';import {prefixHeights,rowAt,windowFor,storyText,parseMessage} from '../public/reader-core.js';
for(const n of [300,1000,3000,10000])test('bounded window '+n,()=>{const p=prefixHeights(Array.from({length:n},(_,i)=>160+(i%11)*97));for(const i of [0,Math.floor(n/2),n-1]){assert.equal(rowAt(p,p[i]),i);const [a,b]=windowFor(p,p[i],800);assert(a<=i&&i<b&&b-a<=40)}});
test('story and raw',()=>{assert.equal(storyText('<ru>Привет</ru><en>Hello</en>','story'),'Привет');assert.equal(storyText('<ru>x</ru>','raw'),'<ru>x</ru>')});
test('swipes',()=>{assert.equal(parseMessage('{"mes":"b","swipes":["a","b"],"swipe_id":1}',7).swipes.length,2)});
