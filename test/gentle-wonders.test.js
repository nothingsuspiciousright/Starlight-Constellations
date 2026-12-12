import test from 'node:test';
import assert from 'node:assert/strict';
import {letters,selectLetter,rollLetter,herbariumSpec,gentleFortune} from '../public/gentle-wonders.js';
test('thirty original letters, unique ids, no repeats while undiscovered remain',()=>{
 assert.equal(letters.length,30);assert.equal(new Set(letters.map(x=>x.body)).size,30);
 const owned=[];for(let i=0;i<30;i++){const next=selectLetter(()=>0,owned);assert(!owned.includes(next.id));owned.push(next.id)}
 assert.equal(rollLetter(()=>.06,[]),null);assert(rollLetter(()=>.04,[]));assert(selectLetter(()=>0,owned));
});
test('herbarium is deterministic and bounded per story and message',()=>{
 const a=herbariumSpec('story',52);assert.deepEqual(a,herbariumSpec('story',52));assert(a.roll>=0&&a.roll<100);assert(a.kind>=0&&a.kind<7);assert(Math.abs(a.tilt)<=8);
});
test('Gentle Fortune guarantees first letter within three visits even with worst luck',()=>{
 let state={};for(let i=1;i<=3;i++){const r=gentleFortune(()=>.999,[],state);state=r.state;assert.equal(!!r.letter,i===3)}
 assert(state.pending);
});
test('subsequent letter has increasing odds and hard tenth-visit cap',()=>{
 let state={};for(let i=1;i<=10;i++){const r=gentleFortune(()=>.999,[1],state);state=r.state;assert.equal(!!r.letter,i===10)}
 assert.notEqual(state.pending,1);
 assert.equal(gentleFortune(()=>.12,[1],{}).letter,null);
 assert(gentleFortune(()=>.12,[1],{misses:1}).letter);
});
test('unopened envelope survives revisits without rolling or counting, and never repeats an owned letter while missing exist',()=>{
 const r=gentleFortune(()=>0,[],{});const again=gentleFortune(()=>{throw Error('pending must not roll')},[],r.state);
 assert.equal(again.letter.id,r.letter.id);assert.deepEqual(again.state,r.state);
 const next=gentleFortune(()=>0,[r.letter.id],r.state);assert.notEqual(next.letter.id,r.letter.id);
 assert(gentleFortune(()=>0,letters.map(l=>l.id),{}).letter);
});
