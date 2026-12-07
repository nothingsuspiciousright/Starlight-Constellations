import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyMemory,inspectNavigator,projectMemory} from '../lib/memory-core.js';
import {evidenceAction} from '../lib/evidence-core.js';
import {inheritStableMemory} from '../lib/stable-memory.js';
import {navigatorHierarchy} from '../lib/navigator-hierarchy.js';
const ref=i=>({id:'r'+i,hash:'h'+i}),row=(i,mes)=>({mes,_memoryRef:ref(i)}),rows=[row(0,'Ada promised to return.'),row(1,'Ada returned with the lantern.'),row(2,'Tail')],refs=rows.map(r=>r._memoryRef),read=async r=>rows.find(x=>x._memoryRef.id===r.id);
const item={kind:'genesis',message:2,quote:rows[1].mes,text:'Ada returned as promised with the lantern.',scope:'current',category:'event',support:[{message:1,quote:rows[0].mes}],hidden:true,knows:['Ada']};
test('multi-source review is atomic; stale secondary source blocks projection and search',async()=>{
 const state={...emptyMemory(),mode:'chronicle',recent:1,stableConfig:{enabled:true,recallBudget:0,maxRecall:0}};
 await evidenceAction(state,{type:'evidence-batch',from:1,to:2,items:[item]},refs,read);
 assert.equal(state.candidates.length,1);const id=state.candidates[0].id;
 const stale=[{...ref(0),hash:'changed'},...refs.slice(1)];
 await evidenceAction(state,{type:'evidence-review',items:[{id,decision:'approve'}]},stale,read);assert.equal(state.facts.length,0);assert.equal(state.candidates.length,1);
 await evidenceAction(state,{type:'evidence-review',items:[{id,decision:'approve'}]},refs,read);assert.equal(state.facts.length,1);assert.equal(state.facts[0].support.length,1);
 const good=projectMemory(state,rows);assert(!good.blocked);assert(good.blocks.some(b=>b.content.includes('HIDDEN · KNOWS: Ada')));
 const n=inspectNavigator(state,rows,'lantern');assert.equal(n.hits[0].proof.length,2);assert.equal(n.hits[0].proof[1].number,1);
 const changed=[{...rows[0],_memoryRef:stale[0]},...rows.slice(1)];assert(projectMemory(state,changed).blocked);assert.equal(inspectNavigator(state,changed,'lantern').hits.length,0);
 assert.equal(inheritStableMemory(state,stale).facts.length,0);assert.equal(inheritStableMemory(state,refs).facts.length,1);
});
test('support cannot point outside extraction range, forward, or reuse primary',async()=>{
 for(const bad of [{...item,support:[{message:2,quote:rows[1].mes}]},{...item,support:[{message:1,quote:'invented'}]}]){
  const s=emptyMemory();await evidenceAction(s,{type:'evidence-batch',from:1,to:2,items:[bad]},refs,read);assert.equal(s.candidates.length,0);assert.equal(s.evidenceReport.results[0].status,'rejected');
 }
 const s=emptyMemory();await evidenceAction(s,{type:'evidence-batch',from:2,to:2,items:[item]},refs,read);assert.equal(s.candidates.length,0);
});
test('hierarchy does not duplicate overlapping epoch memberships or pretend gaps are contiguous',()=>{
 const accepted=[{v:{id:'a',title:'First'},start:0,end:2},{v:{id:'b',title:'Second'},start:9,end:11},{v:{id:'c',title:'Third'},start:19,end:20}],epochs=[{id:'e',title:'Winter',volumes:['a','b']},{id:'f',title:'Spring',volumes:['b','c']}];
 const hits=[{id:'1',volume:'a',score:4},{id:'2',volume:'b',score:3},{id:'3',volume:'c',score:2},{id:'4',volume:null,score:1}];
 const h=navigatorHierarchy(accepted,epochs,hits);assert.deepEqual(h.issues,[{volume:'b',reason:'ambiguous-epoch-membership'}]);assert.equal(h.groups.flatMap(g=>g.volumes.flatMap(v=>v.hits)).length,4);assert.equal(h.groups.find(g=>g.id==='unassigned').volumes.find(v=>v.id==='b').from,10);
});

test('editing unrelated candidate fields cannot silently rebind stale supporting source',async()=>{const state=emptyMemory();await evidenceAction(state,{type:'evidence-batch',from:1,to:2,items:[item]},refs,read);const c=state.candidates[0];const stale=[{...ref(0),hash:'changed'},...refs.slice(1)];const {support,...edit}=item;await assert.rejects(evidenceAction(state,{...edit,type:'evidence-edit',id:c.id},stale,read));assert.equal(state.candidates[0].support[0].source.hash,ref(0).hash)});
