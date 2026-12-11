import test from 'node:test';
import assert from 'node:assert/strict';
import {letters,selectLetter,rollLetter,herbariumSpec} from '../public/gentle-wonders.js';
test('thirty original letters, unique ids, no repeats while undiscovered remain',()=>{
 assert.equal(letters.length,30);assert.equal(new Set(letters.map(x=>x.body)).size,30);
 const owned=[];for(let i=0;i<30;i++){const next=selectLetter(()=>0,owned);assert(!owned.includes(next.id));owned.push(next.id)}
 assert.equal(rollLetter(()=>.06,[]),null);assert(rollLetter(()=>.04,[]));assert(selectLetter(()=>0,owned));
});
test('herbarium is deterministic and bounded per story and message',()=>{
 const a=herbariumSpec('story',52);assert.deepEqual(a,herbariumSpec('story',52));assert(a.roll>=0&&a.roll<100);assert(a.kind>=0&&a.kind<7);assert(Math.abs(a.tilt)<=8);
});
