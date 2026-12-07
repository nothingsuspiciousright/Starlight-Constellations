import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyMemory,recapSource,projectMemory,prefixDigest} from '../lib/memory-core.js';
import {inheritStableMemory} from '../lib/stable-memory.js';
import {compile,defaultPreset} from '../lib/spectrum-core.js';

const ref=i=>({id:'row-'+i,hash:'hash-'+i});
const row=(i,mes)=>({mes,_memoryRef:ref(i)});
const fact=(i,id,hidden=false)=>({id,kind:'genesis',text:'FACT-'+id,quote:'Scene '+i,source:ref(i),hidden,knows:hidden?['Ada']:[],scope:'current'});
const volume=(id,from,to)=>({id,title:id,source:Array.from({length:to-from},(_,i)=>ref(from+i)),from:from+1,to,text:'Archived '+from+'–'+to});

test('ambiguous, nested and unfinished recap never silently replace original narrative',()=>{
 const malformed=['<ru>BODY_A</ru><en>A</en><en>B</en>','<ru>BODY_B</ru><en>A</en><en>unfinished','<ru>BODY_C</ru><en><en>nested</en></en>','<ru>BODY_D</ru><en> </en>'];
 for(const mes of malformed)assert.equal(recapSource({mes}).fallback,true);
 const p=compile({rows:[...malformed.map((mes,i)=>row(i,mes)),row(4,'<ru>Valid prose</ru><en>Valid recap</en>')],preset:defaultPreset(),settings:{recapOnly:true,recapDepth:0,context:48000,output:4096}});
 assert.equal(p.blocked,false,p.warnings.join('; '));for(const mes of malformed)assert(p.messages.some(x=>x.content===mes));assert(p.messages.some(x=>x.content==='<en>Valid recap</en>'));assert.equal(p.savings.missingRecaps,4);
});

test('ordinary Chronicle branch keeps grounded secrets, archive and summary, not future records',()=>{
 const refs=Array.from({length:12},(_,i)=>ref(i)),s={...emptyMemory(),mode:'chronicle',recent:2,volumes:[volume('early',0,3),volume('late',8,10)],facts:[fact(1,'early',true),fact(9,'future',true)],entities:[{id:'manual'},{id:'early',en:'Ada',ru:'Ада',aliases_en:[],aliases_ru:[],source:ref(1)},{id:'future',en:'Later',ru:'Позже',aliases_en:[],aliases_ru:[],source:ref(9)}],summaryEnabled:true,summary:{id:'s',text:'Grounded summary',coverage:{end:3,signature:prefixDigest(refs,3)}},draft:{id:'pending'},memoryLinks:[{id:'future-link',from:'early',to:'future',evidence:'future'}]};
 const inherited=inheritStableMemory(s,refs.slice(0,6));
 assert(inherited);assert.equal(inherited.stableConfig.enabled,false);assert.deepEqual(inherited.volumes.map(x=>x.id),['early']);assert.deepEqual(inherited.facts.map(x=>x.id),['early']);assert.deepEqual(inherited.entities.map(x=>x.id),['early']);assert.equal(inherited.summary.text,'Grounded summary');assert.equal(inherited.draft,null);assert.equal(inherited.memoryLinks.length,0);
 const p=projectMemory(inherited,refs.slice(0,6).map((_,i)=>row(i,'Scene '+i)));
 assert.equal(p.blocked,false,p.notes.join('; '));assert(p.blocks.some(x=>x.content.includes('HIDDEN · KNOWS: Ada')&&x.content.includes('FACT-early')));assert(!p.blocks.some(x=>x.content.includes('FACT-future')));
 assert.equal(inheritStableMemory({...s,summary:{manual:true,text:'Unverified future'}},refs.slice(0,6)).summary,null);
 assert.equal(s.facts.length,2);
});

for(const count of [300,1000,3000])test('memory compiler scale '+count+' rows: archive, protected tail and stale fallback',()=>{
 const rows=Array.from({length:count},(_,i)=>row(i,'<ru>Scene '+i+' '+('Narrative '.repeat(10))+'</ru><en>Recap '+i+'</en>'));
 const recent=14,coveredEnd=Math.floor((count-recent)/40)*40;
 const volumes=Array.from({length:coveredEnd/40},(_,i)=>volume('v'+i,i*40,(i+1)*40));
 const memory={...emptyMemory(),mode:'chronicle',recent,budget:32000,volumes,facts:[fact(1,'early',true)],chronicleConfig:{...emptyMemory().chronicleConfig,reservePercent:48}};
 const input={rows,memory,preset:defaultPreset(),settings:{context:48000,output:4096,recapOnly:true,recapDepth:14}};
 const good=compile(input);assert.equal(good.blocked,false,good.warnings.join('; '));assert.equal(good.memory.covered,coveredEnd);assert.equal(good.savings.archivedRowsSkipped,coveredEnd);assert.equal(good.messages.filter(x=>x.content.startsWith('[CHRONICLE · ')).length,volumes.length);assert(good.messages.some(x=>x.content.includes('HIDDEN · KNOWS: Ada')));
 assert(good.messages.some(x=>x.content===rows.at(-1).mes));assert.equal(Object.values(good.budget.layers).reduce((a,b)=>a+b,0),good.budget.estimated);
 const changed=rows.slice();changed[40]={...changed[40],mes:'EDITED_SOURCE_40',_memoryRef:{id:ref(40).id,hash:'edited'}};
 const stale=compile({...input,rows:changed});assert.equal(stale.blocked,false,stale.warnings.join('; '));assert.equal(stale.memory.covered,coveredEnd-40);assert.equal(stale.memory.integrity.fallbackRequired,40);assert.equal(stale.memory.integrity.fallbackMissing,0);assert(stale.messages.some(x=>x.content==='EDITED_SOURCE_40'));assert(stale.messages.some(x=>x.content===rows[41].mes));
});
