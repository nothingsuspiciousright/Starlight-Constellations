import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {astralCandidates} from '../lib/astral-index.js';
import {searchNavigator} from '../lib/semantic-navigator.js';
import {buildAstralVolume,astralRank} from '../public/astral-index-core.js';
import {emptyMemory,inspectNavigator} from '../lib/memory-core.js';
const ref=i=>({id:'r'+i,hash:'h'+i}),vol=(i,text)=>({id:'v'+i,title:'Volume '+i,text,source:[ref(i)],from:i+1,to:i+1});
const a=(v,i)=>({v,start:i,end:i+1});
test('Astral Index reuses disk postings, changes only touched volume and recovers corruption',async t=>{
 const root=await mkdtemp(join(tmpdir(),'astral-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const storage={root,story:'a'.repeat(32)},accepted=[a(vol(0,'A quartz caliper was found.'),0),a(vol(1,'A red letter arrived.'),1)];
 const search=()=>astralCandidates(accepted,'quartz caliper',null,[],storage);
 let r=search();assert.equal(r.stats.built,2);assert.equal(r.hits[0].id,'v0');
 r=search();assert.equal(r.stats.reused,2);assert.equal(r.stats.built,0);
 accepted[1]=a(vol(1,'A blue letter arrived.'),1);r=search();assert.equal(r.stats.built,1);assert.equal(r.stats.reused,1);
 const dir=join(root,'astral-index',storage.story),files=await readdir(dir);await writeFile(join(dir,files[0]),'broken');r=search();assert.equal(r.stats.built,1);assert.equal(r.stats.reused,1);
 const isolated=astralCandidates(accepted,'quartz',null,[],{root,story:'b'.repeat(32)});assert.equal(isolated.stats.built,2);
});
test('inverted shortlist finds late passage and retrieves literal source',()=>{
 const text=('Ordinary weather and dull scenery. '.repeat(1800))+' The quartz folding caliper lay beneath the oak desk.';
 const v=vol(0,text),accepted=[a(v,0)];
 const r=searchNavigator({accepted,query:'quartz folding caliper oak desk',astral:{},manual:false});
 assert(r.astral);assert(r.hits.some(h=>h.text.includes('quartz folding caliper')));for(const h of r.hits)assert.equal(h.text,text.slice(...h.offset));
});
test('stale source is not recovered from cached postings',()=>{
 const v=vol(0,'The quartz folding caliper lay beneath the oak desk.'),s={...emptyMemory(),mode:'chronicle',recent:1,volumes:[v]};
 const rows=[{mes:v.text,_memoryRef:ref(0)},{mes:'tail',_memoryRef:ref(1)}];
 assert(inspectNavigator(s,rows,'quartz folding caliper',null,'all',{}).hits.length);
 rows[0]._memoryRef={...ref(0),hash:'changed'};assert.equal(inspectNavigator(s,rows,'quartz folding caliper',null,'all',{}).hits.length,0);
});
test('shared browser index contains offsets and postings rather than original text',()=>{
 const text='The quartz folding caliper was found.',index=buildAstralVolume(text);
 assert.equal(Object.hasOwn(index,'text'),false);assert.deepEqual(astralRank([{id:'v',index}],new Map([['quartz',1]])).hits[0].span,[0,text.length]);
});
