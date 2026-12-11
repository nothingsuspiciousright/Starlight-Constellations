import test from 'node:test';
import assert from 'node:assert/strict';
import {poems,createVerseSequence,showPoeticWait} from '../public/poetic-wait.js';
const lines=poems.flatMap(p=>p.lines);
function cycle(seq){return Array.from({length:lines.length},(_,i)=>i===0?seq.current():seq.advance())}
test('expanded original-language pool has more Blake than Yeats and no duplicate lines',()=>{
 assert(poems.length>=30);assert(lines.length>=180);
 assert.equal(new Set(lines).size,lines.length);
 assert.equal(new Set(poems.map(p=>p.title)).size,poems.length);
 assert(poems.some(p=>p.title==='No Second Troy'));
 assert(poems.some(p=>p.title==='The Stolen Child'));
 assert(poems.filter(p=>p.author==='William Blake').flatMap(p=>p.lines).length>poems.filter(p=>p.author==='W. B. Yeats').flatMap(p=>p.lines).length);
});
test('shuffle bag exhausts all lines without repeats, attribution preserved, reshuffle boundary safe',()=>{
 const seq=createVerseSequence(()=>0),first=cycle(seq);
 assert.equal(new Set(first.map(x=>x.text)).size,lines.length);
 for(const v of first)assert(poems.some(p=>p.author===v.author&&p.title===v.title&&p.lines.includes(v.text)));
 const last=first.at(-1),next=seq.advance();assert.notEqual(next.text,last.text);
 const second=cycle(seq);assert.equal(new Set(second.map(x=>x.text)).size,lines.length);
 const alternate=cycle(createVerseSequence(()=>.91));assert.notDeepEqual(alternate,first);
});
test('new short production sessions share the bag instead of repeating opening quotes',()=>{
 const first=Array.from({length:lines.length},()=>createVerseSequence().current().text);
 assert.equal(new Set(first).size,lines.length);
 assert.notEqual(createVerseSequence().current().text,first.at(-1));
});
test('waiting is only for an empty pending non-streaming assistant turn',()=>{
 assert.equal(showPoeticWait({role:'assistant',poeticWaiting:true}),true);
 for(const row of [null,{role:'user',poeticWaiting:true},{role:'assistant',poeticWaiting:false},{role:'assistant',poeticWaiting:true,failure:'stopped'}])assert.equal(showPoeticWait(row),false);
});
