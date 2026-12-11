import test from 'node:test';
import assert from 'node:assert/strict';
import {composeLivingFacts} from '../lib/eternal-memory.js';
import {emptyMemory,projectMemory} from '../lib/memory-core.js';

test('living composer preserves protected records, swaps relevant history, and leaves storage unchanged',()=>{
 const rows=Array.from({length:8},(_,i)=>({mes:'Source '+i,_memoryRef:{id:'r'+i,hash:'h'+i}}));
 const fact=(i,text,extra={})=>({id:'f'+i,kind:'genesis',category:'event',scope:'current',text,quote:'Source '+i,source:rows[i]._memoryRef,message:i+1,hidden:false,knows:[],...extra});
 const facts=[fact(0,'World rule remains unchanged',{category:'world'}),fact(1,'Hidden secret remains restricted',{hidden:true,knows:['A']}),fact(2,'Lantern quartz '+('lantern '.repeat(95))),fact(3,'Garden rose '+('garden '.repeat(95))),fact(4,'Active relationship',{category:'relationship'}),fact(5,'The letter remains unopened',{kind:'anima',slot:'object:letter',category:'object'})];
 const s={...emptyMemory(),mode:'chronicle',recent:1,budget:1500,stableConfig:{enabled:true,living:true,recallBudget:0,maxRecall:0},facts};
 const before=structuredClone(s), measure=t=>String(t).length;
 const first=projectMemory(s,rows,'','lantern quartz',null,measure,null,{adaptiveMandatoryBudget:true});
 const second=projectMemory(s,rows,'','garden rose',null,measure,null,{adaptiveMandatoryBudget:true});
 for(const result of [first,second]){
  const text=result.blocks.map(b=>b.content).join('\n');
  assert.match(text,/World rule remains unchanged/);assert.match(text,/HIDDEN · KNOWS: A/);assert.match(text,/Active relationship/);assert.match(text,/The letter remains unopened/);
  assert.equal(result.evidence.composer.deferred,1);assert(result.tokens<=s.budget);
 }
 assert(first.blocks.some(b=>b.content.includes('Lantern quartz')));assert(!first.blocks.some(b=>b.content.includes('Garden rose')));
 assert(second.blocks.some(b=>b.content.includes('Garden rose')));assert(!second.blocks.some(b=>b.content.includes('Lantern quartz')));
 assert.deepEqual(s,before);
});
test('composer never removes protected records when their budget is too small',()=>{
 const render=(base,selected)=>[...base,...selected.map(r=>r.line)].join('\n'),measure=s=>s.length;
 const result=composeLivingFacts({protectedLines:['protected'],optionalRecords:[{id:'a',line:'optional',score:10,index:1}],render,measure,target:4,fixed:2});
 assert.equal(result.content,'protected');assert.equal(result.diagnostics.protectedOverflow,7);assert.equal(result.diagnostics.deferred,1);
});
