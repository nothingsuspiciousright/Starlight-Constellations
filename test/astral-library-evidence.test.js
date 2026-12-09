import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLibraryIndex,libraryBloom,possiblePhrase} from '../lib/astral-library-index.js';
import {buildFactIndex} from '../lib/astral-fact-index.js';
import {planEvidenceExtraction} from '../lib/evidence-core.js';
test('library index preserves literal phrase and recap matching, skips warm negative blocks',async t=>{
 const root=await mkdtemp(join(tmpdir(),'astral-library-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const rows=Array.from({length:70},(_,i)=>({mes:i===65?'The LUNAR lantern <en>Синий⠀цвет</en>':'ordinary scene'}));
 assert(possiblePhrase(libraryBloom(rows.slice(64)),'синий цвет'));
 const story={id:'a'.repeat(32),messages:70,revision:1};let reads=0,keys=['a','b'];
 const n={searchIndexKeys:async()=>keys,async *searchRows(s,signal,start){for(let i=start;i<rows.length;i++){reads++;yield {index:i,row:rows[i]}}}};
 const idx=createLibraryIndex(root,n),collect=async(q,only=false)=>{const x=[];for await(const row of idx.rows(story,null,0,q,only))x.push(row);return x};
 await collect('',true);reads=0;const hits=await collect('lunar lantern');assert(hits.some(x=>x.index===65&&x.row));assert.equal(reads,6);
 keys=['a','changed'];rows[65].mes='Golden key';reads=0;assert((await collect('golden key')).some(x=>x.index===65&&x.row));assert.equal(reads,6);
});
test('fact index preserves direction and refuses ambiguous alias merge',()=>{
 const facts=[{id:'f',category:'relationship',scope:'current',text:'Ada → Noah: trust'},{id:'e',category:'event',scope:'dream',text:'A dream'}],entities=[{id:'a',en:'Ada'},{id:'n',en:'Noah'}];
 const a=buildFactIndex(facts,entities,[]);assert.deepEqual(a.directions['a→n'],['f']);assert.deepEqual(a.categories.event,['e']);
 const b=buildFactIndex(facts,[...entities,{id:'other',en:'Ada'}],[]);assert.equal(Object.keys(b.directions).length,0);
});
test('automatic evidence plan only schedules source-valid latest approved volume, no repeated checkpoint',()=>{
 const refs=Array.from({length:202},(_,i)=>({id:'r'+i,hash:'h'+i})),s={mode:'chronicle',evidenceConfig:{genesis:true,anima:true},volumes:[{id:'v',source:refs.slice(0,201)}],candidates:[],facts:[],evidenceChecks:[]};
 const p=planEvidenceExtraction(s,refs);assert.deepEqual([p.from,p.to,p.kind],[1,200,'both']);s.evidenceChecks.push(p);assert.equal(planEvidenceExtraction(s,refs).from,201);
 const changed=refs.slice();changed[0]={...changed[0],hash:'changed'};assert.equal(planEvidenceExtraction(s,changed),null);
});
