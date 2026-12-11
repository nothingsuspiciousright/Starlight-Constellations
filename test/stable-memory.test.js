import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLibrary} from '../lib/library-store.js';
import {createNarrative} from '../lib/narrative-store.js';
import {emptyMemory,projectMemory,planChronicle,chronicleArchiveStatus} from '../lib/memory-core.js';
import {volumeSignature,recallRank,inheritStableMemory} from '../lib/stable-memory.js';
import {compile,defaultPreset} from '../lib/spectrum-core.js';
const ref=i=>({id:'r'+i,hash:'h'+i});
const row=(i,mes)=>({mes,_memoryRef:ref(i)});
const vol=(id,i,text)=>({id,title:id,source:[ref(i)],text,from:i+1,to:i+1});
const long='The old folding caliper was made of quartz. '+('A lengthy ordinary description. '.repeat(60));
const v=vol('v1',0,long),secret=vol('v2',1,'HIDDEN: Noah knows the secret. '+('Private details. '.repeat(50)));
const cfg={enabled:true,recallBudget:4000,maxRecall:3};
const base={...emptyMemory(),mode:'chronicle',recent:1,budget:16000,stableConfig:cfg,volumes:[v,secret],capsules:[{volume:'v1',signature:volumeSignature(v),text:'An old instrument was found.',pins:['The old folding caliper was made of quartz.']},{volume:'v2',signature:volumeSignature(secret),text:'Short.',pins:[]}],facts:[{id:'secretfact',kind:'genesis',hidden:true,knows:[],text:'Protected evidence',source:ref(1)}],evidenceConfig:{genesis:false,anima:false}};
const rows=[row(0,long),row(1,secret.text),row(2,'Где штангенциркуль?')];
test('reviewed stable backbone preserves pins and marked-secret full volume; recall is optional',()=>{
 const p=projectMemory(base,rows,'','Где штангенциркуль?');
 assert.equal(p.stable.stable,1);assert.equal(p.stable.protectedFull,1);assert.equal(p.covered.length,2);
 assert(p.blocks.some(b=>b.content.includes('PROTECTED EXACT EXCERPTS')));
 assert(p.blocks.some(b=>b.content.includes('Private details.')));
 assert(p.blocks.some(b=>b.content.includes('HIDDEN · KNOWS: NOBODY · Protected evidence')));
 assert.equal(p.optional.length,1);assert.equal(p.optional[0].source,'memory:recall:v1');
 const q=projectMemory({...base,capsules:[{...base.capsules[0],signature:'stale'}]},rows,'','caliper');assert.equal(q.stable.stable,0);assert.equal(q.optional.length,0);
});
test('recall never displaces allocated history and savings reflect recall expense',()=>{
 const input={rows,memory:base,settings:{context:16000,output:1000},preset:defaultPreset(),draft:'Where is the caliper?'};
 const p=compile(input);assert.equal(p.blocked,false);assert.equal(p.memory.stable.included,1);
 const q=compile({...input,memory:{...base,stableConfig:{...cfg,maxRecall:0}}});
 assert.equal(p.budget.kept,q.budget.kept);assert(p.budget.estimated>q.budget.estimated);assert(p.savings.archive.estimated<q.savings.archive.estimated);
 const tight=compile({...input,settings:{context:2048,output:1000}});assert.equal(tight.memory.stable.included,0);
});
test('ambiguous name aliases do not expand across distinct identities',()=>{
 const entities=[{id:'a',en:'Noah',ru:'Ноа',aliases_en:['Smith'],aliases_ru:[]},{id:'b',en:'Noah',ru:'Ноа',aliases_en:['Jones'],aliases_ru:[]}];
 assert.equal(recallRank('Ноа',[{id:'x',title:'x',text:'Smith'}],entities).length,0);
 assert.equal(recallRank('Smith',[{id:'x',title:'x',text:'Smith'}],entities)[0].entities[0],'a');
});
test('branch excludes later sources, ungrounded names and pending jobs',()=>{
 const s={...base,entities:[{id:'manual'},{id:'early',source:ref(0)},{id:'late',source:ref(3)}],facts:[{id:'early',source:ref(0)},{id:'late',source:ref(3)}],draft:{id:'pending'},summary:{manual:true,text:'Future'},summaryEnabled:true,memoryLinks:[{id:'x',from:'early',to:'late',evidence:'late'}]};
 const b=inheritStableMemory(s,[ref(0),ref(1),ref(2)]);
 assert.deepEqual(b.facts.map(x=>x.id),['early']);assert.deepEqual(b.entities.map(x=>x.id),['early']);assert.equal(b.draft,null);assert.equal(b.summary,null);assert.equal(b.memoryLinks.length,0);assert.equal(b.volumes.length,2);
 assert.equal(s.facts.length,2);
});
test('backbone approval and relation temporal guard persist via narrative revisions',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-stable-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const n=createNarrative(root,createLibrary(root));let a=await n.create({title:'Stable',text:long});const id=a.id;
 for(const text of ['Later event','Dream event','Tail'])a=await n.mutate(id,{revision:a.revision,op:'append',text});
 const act=async action=>{a=await n.mutate(id,{revision:a.revision,op:'memory',action});return (await n.memory(id)).memory};
 await act({type:'settings',mode:'chronicle',recent:1,budget:16000});
 let m=await act({type:'volume-draft',from:1,to:1,title:'Archive'});m=await act({type:'volume-apply',id:m.draft.id});
 const volume=m.volumes[0],signature=volumeSignature(volume);
 await assert.rejects(act({type:'stable-capsule',volume:volume.id,signature,text:'Short',pins:['not present'],reviewed:true}));
 await act({type:'stable-capsule',volume:volume.id,signature,text:'Instrument discovered.',pins:['The old folding caliper was made of quartz.'],reviewed:true});
 await act({type:'stable-config',...cfg});
 const entry=(message,quote,category,scope)=>({kind:'genesis',message,quote,text:quote,category,scope});
 m=await act({type:'evidence-batch',from:1,to:3,items:[entry(1,'The old folding caliper was made of quartz.','obligation','current'),entry(2,'Later event','event','current'),entry(3,'Dream event','event','dream')]});
 m=await act({type:'evidence-review',items:m.candidates.map(c=>({id:c.id,decision:'approve'}))});
 const [x,y,z]=m.facts;
 await assert.rejects(act({type:'stable-link',kind:'resolves',from:x.id,to:z.id,evidence:z.id}));
 m=await act({type:'stable-link',kind:'resolves',from:x.id,to:y.id,evidence:y.id});assert.equal(m.memoryLinks.length,1);
 const branch=await n.mutate(id,{revision:a.revision,op:'branch',message:(await n.snapshot(id)).rowIds[1]});
 const b=(await n.memory(branch.id)).memory;assert.equal(b.facts.length,2);assert.equal(b.memoryLinks.length,1);assert.equal(b.capsules.length,1);
});

test('full clone preserves disabled or stale reviewed memory without inheriting auxiliary jobs',()=>{
 const s={...base,mode:'off',stableConfig:{enabled:false},summary:{manual:true,text:'MANUAL SUMMARY'},summaryEnabled:true,summaryVersions:[{id:'prior',manual:true,text:'Prior'}],draft:{id:'pending'},candidates:[{id:'pending-evidence'}],questions:[{id:'pending-ask'}],evidenceChecks:[{id:'old-check'}]};
 const clone=inheritStableMemory(s,rows.map(r=>r._memoryRef),{clone:true});
 assert.deepEqual(clone.volumes,s.volumes);assert.deepEqual(clone.facts,s.facts);assert.deepEqual(clone.summary,s.summary);assert.deepEqual(clone.summaryVersions,s.summaryVersions);assert.equal(clone.mode,'off');assert.equal(clone.draft,null);assert.equal(clone.candidates.length,0);assert.equal(clone.questions.length,0);assert.equal(clone.evidenceChecks.length,0);clone.facts[0].text='Independent';assert.notEqual(clone.facts[0].text,s.facts[0].text);
});


test('temporal inheritance retains complete volumes in the protected tail without recompression',async()=>{
 const refs=Array.from({length:102},(_,i)=>ref(i)),rows=refs.map((r,i)=>({...row(i,'Original scene '+i),is_user:i%2===0}));
 const volume=(id,a,b)=>({id,title:id,text:'Approved '+id,from:a+1,to:b,source:refs.slice(a,b)});
 const parent={...emptyMemory(),mode:'chronicle',recent:14,volumes:[volume('first',0,40),volume('future',40,80)],chronicleConfig:{...emptyMemory().chronicleConfig,recapsPerVolume:20,autoPrepare:true}};
 const branch=inheritStableMemory(parent,refs.slice(0,52));
 assert.deepEqual(branch.volumes,[parent.volumes[0]]);
 assert.deepEqual(chronicleArchiveStatus(branch,refs.slice(0,52)),{active:[],pending:[{id:'first',remaining:2}],stale:[]});
 const plan=await planChronicle(branch,refs.slice(0,52),async()=>{throw Error('Already archived source must not be reread')});
 assert.equal(plan.state,'waiting');assert.equal(plan.count,0);
 const pending=projectMemory(branch,rows.slice(0,52));
 assert.equal(pending.covered.length,0);assert(!pending.blocks.some(x=>x.content.includes('Approved first')));
 assert.equal(pending.archiveIssues[0].reason,'protected-tail');assert.equal(pending.fallbackIds.length,40);
 const ready=projectMemory(branch,rows.slice(0,54));assert.equal(ready.covered.length,40);assert(ready.blocks.some(x=>x.content.includes('Approved first')));
 assert.deepEqual(chronicleArchiveStatus(branch,refs.slice(0,54)),{active:['first'],pending:[],stale:[]});
 const next=await planChronicle(branch,refs.slice(0,54),async()=>{throw Error('No unarchived eligible rows yet')});assert.equal(next.state,'waiting');assert.equal(next.count,0);
 const changed=refs.slice(0,52);changed[10]={...changed[10],hash:'edited'};
 assert.equal(inheritStableMemory(parent,changed),null);
 assert.equal((await planChronicle(branch,changed,async()=>({mes:'irrelevant'}))).state,'stale');
 assert.equal(parent.volumes.length,2);
});
