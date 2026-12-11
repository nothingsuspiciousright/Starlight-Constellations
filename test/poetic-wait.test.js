import test from 'node:test';
import assert from 'node:assert/strict';
import {poems,createVerseSequence,showPoeticWait} from '../public/poetic-wait.js';
test('fifteen original-language excerpts with attribution, sequential lines and full rotation',()=>{
 assert.equal(poems.length,15);
 assert.equal(new Set(poems.map(p=>p.title)).size,15);
 assert(poems.some(p=>p.title==='No Second Troy'));
 assert(poems.some(p=>p.title==='The Stolen Child'));
 const seq=createVerseSequence(()=>0),first=seq.current();
 const all=[first];for(let i=1;i<poems.reduce((n,p)=>n+p.lines.length,0);i++)all.push(seq.advance());
 assert.equal(new Set(all.map(p=>p.title)).size,15);assert.deepEqual(seq.advance(),first);
});
test('waiting is only for an empty pending non-streaming assistant turn',()=>{
 assert.equal(showPoeticWait({role:'assistant',poeticWaiting:true}),true);
 for(const row of [null,{role:'user',poeticWaiting:true},{role:'assistant',poeticWaiting:false},{role:'assistant',poeticWaiting:true,failure:'stopped'}])assert.equal(showPoeticWait(row),false);
});
