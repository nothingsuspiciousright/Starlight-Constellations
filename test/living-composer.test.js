import test from 'node:test';
import assert from 'node:assert/strict';
import {composeLivingFacts,balanceLivingMemory,livingFoundation} from '../lib/eternal-memory.js';
import {emptyMemory,projectMemory} from '../lib/memory-core.js';

test('living composer preserves protected records, swaps relevant history, and leaves storage unchanged',()=>{
 const rows=Array.from({length:8},(_,i)=>({mes:'Source '+i,_memoryRef:{id:'r'+i,hash:'h'+i}}));
 const fact=(i,text,extra={})=>({id:'f'+i,kind:'genesis',category:'event',scope:'current',text,quote:'Source '+i,source:rows[i]._memoryRef,message:i+1,hidden:false,knows:[],...extra});
 const facts=[fact(0,'World rule remains unchanged',{category:'world'}),fact(1,'Hidden secret remains restricted',{hidden:true,knows:['A']}),fact(2,'Lantern quartz '+('lantern '.repeat(95))),fact(3,'Garden rose '+('garden '.repeat(95))),fact(4,'Active relationship',{category:'relationship'}),fact(5,'The letter remains unopened',{kind:'anima',slot:'object:letter',category:'object'})];
 const s={...emptyMemory(),mode:'chronicle',recent:1,budget:1800,worldPulseEnabled:false,stableConfig:{enabled:true,living:true,recallBudget:0,maxRecall:0},facts};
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

test('living chronicle cools only numbered historical events, recalls by scene and preserves other sections',async()=>{
 const {archiveProjection,livingVolumeProjection}=await import('../lib/stable-memory.js');
 const measure=t=>String(t).length;
 const old={id:'old',title:'Old',from:1,to:5,source:[{id:'a'}],text:'# Entities\nFoundation remains.\n# Narrative Chronicle\n- Arrival [1]\n- Lantern quartz '+('lantern '.repeat(65))+'[2]\n- Garden rose '+('garden '.repeat(65))+'[3]\n- A promise remains [4]\n- Departure [5]\n# Hidden Knowledge\nA secret remains restricted.\n# Unresolved Threads\nA pending matter remains.'};
 const latest={id:'new',title:'New',from:6,to:6,source:[{id:'b'}],text:'Latest scene stays intact.'};
 const accepted=[{v:old,start:0,end:5},{v:latest,start:5,end:6}];
 const s={...emptyMemory(),mode:'chronicle',budget:1600,stableConfig:{enabled:true,living:true,recallBudget:900,maxRecall:1},volumes:[old,latest]};
 const snapshot=structuredClone(s);
 const p=archiveProjection(s,accepted,'lantern quartz',[],null,[],measure),q=archiveProjection(s,accepted,'garden rose',[],null,[],measure);
 const body=p.blocks.map(b=>b.content).join('\n');
 assert.match(body,/Foundation remains/);assert.match(body,/A secret remains restricted/);assert.match(body,/A promise remains/);assert.match(body,/Latest scene stays intact/);
 assert.match(body,/Arrival/);assert.match(body,/Departure/);assert(!body.includes('Lantern quartz'));assert(!body.includes('Garden rose'));
 assert.equal(p.diag.living.coldFullVolumes,1);assert.equal(p.diag.living.deferredEvents,2);
 assert(p.optional.some(b=>b.content.includes('Lantern quartz')));assert(q.optional.some(b=>b.content.includes('Garden rose')));
 assert.deepEqual(s,snapshot);
 assert.equal(livingVolumeProjection({...old,text:'# Narrative Chronicle\n- one [1]\n- two [2]\ncontinuation\n- three [3]'},0,5),null);
 assert.equal(livingVolumeProjection({...old,text:'# Narrative Chronicle\n- one [1]\n- two [99]\n- three [3]'},0,5),null);
});

test('living balance ranks facts and recalls together and lends unused recall space back to facts',()=>{
 const render=(base,selected)=>[...base,...selected.map(r=>r.line)].join(''),measure=s=>s.length;
 const facts=[{id:'f',line:'123456',score:3,index:1},{id:'g',line:'abcd',score:2,index:2}];
 const recall={id:'r',cost:5,score:9};
 const p=balanceLivingMemory({protectedLines:['core'],optionalRecords:facts,recalls:[recall],render,measure,target:13,fixed:0,recallBudget:9,maxRecall:2});
 assert.deepEqual(p.recallIds,['r']);assert.deepEqual(p.diagnostics.selectedIds,['g']);assert.equal(p.diagnostics.remaining,0);
 const q=balanceLivingMemory({protectedLines:['core'],optionalRecords:facts,recalls:[],render,measure,target:14,fixed:0,recallBudget:9,maxRecall:2});
 assert.deepEqual(q.diagnostics.selectedIds,['f','g']);assert.equal(q.diagnostics.recallReserve,0);
 const tiny=balanceLivingMemory({protectedLines:['core'],optionalRecords:facts,recalls:[recall],render,measure,target:3,fixed:2,recallBudget:9,maxRecall:2});
 assert.equal(tiny.content,'core');assert.equal(tiny.diagnostics.protectedOverflow,3);assert.deepEqual(tiny.recallIds,[]);
});

test('continuity ranks previous topics below current ones and expires with its source window',async()=>{
 const {continuityRank}=await import('../lib/stable-memory.js');
 const volumes=[{id:'old',title:'',text:'Sapphire pendant was given to Raven.'},{id:'new',title:'',text:'Crimson letter was delivered to Morgan.'},{id:'noise',title:'',text:'Sapphire stone.'}];
 const oldCue={text:'Raven examined the sapphire pendant.',age:1,weight:.62};
 const ranked=continuityRank('crimson letter',volumes,[],null,[oldCue]);
 assert.equal(ranked[0].volume,'new');assert(ranked.find(x=>x.volume==='old').carryOnly);
 assert(!ranked.some(x=>x.volume==='noise'));
 assert(!continuityRank('crimson letter',volumes,[],null,[]).some(x=>x.volume==='old'));
 const weaker=continuityRank('crimson letter',volumes,[],null,[{...oldCue,age:3,weight:.23}]);
 assert(weaker.find(x=>x.volume==='old').score<ranked.find(x=>x.volume==='old').score);
});

test('foundation stays bounded and independent of scene, and public overflow remains eligible for contextual recall',()=>{
 const measure=s=>s.length, rows=Array.from({length:75},(_,i)=>({mes:'Source '+i,_memoryRef:{id:'r'+i,hash:'h'+i}}));
 const fact=(i,text,extra={})=>({id:'f'+i,kind:'genesis',category:'world',scope:'current',text,quote:'Source '+i,source:rows[i]._memoryRef,message:i+1,hidden:false,knows:[],...extra});
 const facts=Array.from({length:65},(_,i)=>fact(i,'Historical law '+i+' '+('ordinary charter '.repeat(22))));
 facts[64]=fact(64,'Crimson sapphire lighthouse '+('harbor '.repeat(45)));
 facts.push(fact(65,'Restricted secret remains exact',{hidden:true,knows:['Raven'],category:'secret'}),fact(66,'The letter remains unopened',{kind:'anima',category:'object',slot:'object:letter'}));
 const s={...emptyMemory(),mode:'chronicle',recent:1,budget:20000,stableConfig:{enabled:true,living:true,recallBudget:0,maxRecall:0},facts};
 const before=structuredClone(s),options={adaptiveMandatoryBudget:true};
 const a=projectMemory(s,rows,'','crimson sapphire lighthouse',null,measure,null,options);
 const b=projectMemory(s,rows,'','unrelated garden',null,measure,null,options);
 for(const p of [a,b]){
  const d=p.evidence.foundation;
  assert.equal(d.budget,3000);assert(d.tokens<=3000);assert(d.deferred>0);
  assert(!d.selectedIds.includes('f64'));assert(p.tokens<=20000);
  const txt=p.blocks.map(x=>x.content).join('\n');
  assert.match(txt,/HIDDEN · KNOWS: Raven/);assert.match(txt,/The letter remains unopened/);
 }
 assert.deepEqual(a.evidence.foundation.selectedIds,b.evidence.foundation.selectedIds);
 assert(a.evidence.composer.selectedIds.includes('f64'));
 assert.deepEqual(s,before);
});
test('foundation can evolve with independently supported records without mutating the ledger',()=>{
 const mk=(id,index,support=[])=>({id,index,line:id+' '+('x'.repeat(140)),f:{kind:'genesis',scope:'current',category:'world',text:id,support}});
 const records=[mk('old',0),mk('new',1)];
 const measure=s=>s.length;
 const a=livingFoundation(records,measure,2000);
 assert.deepEqual([...a.ids],['old']);
 const b=livingFoundation([records[0],mk('new',1,[{source:{id:'support'}}])],measure,2000);
 assert.deepEqual([...b.ids],['new']);
 assert.equal(b.diagnostics.deferred,1);
 assert.equal(livingFoundation([{...records[0],linked:true}],measure,20000).ids.size,0);
});
