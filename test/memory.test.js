import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLibrary} from '../lib/library-store.js';
import {createNarrative} from '../lib/narrative-store.js';
import {createSpectrum} from '../lib/spectrum-store.js';
import {createIdentity} from '../lib/identity-store.js';
import {makeBackup,restoreBackup} from '../lib/library-backup.js';
import {recapSource} from '../lib/memory-core.js';
test('archive draft/apply, missing recap fallback, exact source integrity and branch isolation',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-memory-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const data=join(root,'data'),identity=createIdentity(data),n=createNarrative(data,createLibrary(data),identity),s=createSpectrum(data,n,identity);
 let v=await n.create({title:'Memory',text:'<ru>'+('Old narrative '.repeat(100))+'</ru><en>Old recap</en>'});const id=v.id;
 for(const text of ['Ordinary message without recap','Protected current'])v=await n.mutate(id,{revision:v.revision,op:'append',text});
 const act=async action=>{v=await n.mutate(id,{revision:v.revision,op:'memory',action});return (await n.memory(id)).memory};
 const preview=()=>s.preview({story:id,revision:v.revision});
 await act({type:'settings',mode:'chronicle',recent:1,budget:16000});
 await assert.rejects(act({type:'volume-draft',from:1,to:3}),e=>e.status===400);
 let m=await act({type:'volume-draft',from:1,to:2,title:'First'});
 assert.equal(m.draft.fallbacks,1);assert.match(m.draft.text,/Ordinary message/);assert.equal((await preview()).memory.covered,0);
 m=await act({type:'volume-apply',id:m.draft.id});
 let p=await preview();assert.equal(p.blocked,false);assert.equal(p.memory.covered,2);assert(p.savings.archive.estimated>0);
 assert.equal(p.messages.filter(x=>x.content.includes('Ordinary message')).length,1);assert(!p.messages.some(x=>x.content.includes('Old narrative')));
 const first=(await n.snapshot(id)).rowIds[0];
 v=await n.mutate(id,{revision:v.revision,op:'alternate',message:first,text:'Changed swipe'});
 p=await preview();assert.equal(p.memory.covered,0);assert.equal(p.memory.skipped,1);assert(p.messages.some(x=>x.content==='Changed swipe'));
 v=await n.mutate(id,{revision:v.revision,op:'undo'});assert.equal((await preview()).memory.covered,2);
 const branch=await n.mutate(id,{revision:v.revision,op:'branch',message:first});assert.equal((await n.memory(branch.id)).memory.mode,'off');
 const backup=join(root,'backup'),restored=join(root,'restore');await makeBackup(data,backup);await restoreBackup(backup,restored);const r=createNarrative(restored,createLibrary(restored));assert.equal((await r.memory(id)).memory.volumes.length,1);
});
test('reviewed hidden evidence, independent Palimpest draft and conflict handling',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-facts-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const n=createNarrative(root,createLibrary(root),createIdentity(root)),s=createSpectrum(root,n,createIdentity(root));
 let v=await n.create({title:'Secret',text:'The key is hidden'});const id=v.id;
 v=await n.mutate(id,{revision:v.revision,op:'append',text:'Current'});
 const act=async action=>{v=await n.mutate(id,{revision:v.revision,op:'memory',action});return (await n.memory(id)).memory};
 await act({type:'settings',mode:'palimpest',recent:1,budget:16000});
 await assert.rejects(act({type:'candidate',message:1,quote:'invented',text:'Wrong',kind:'genesis'}),e=>e.status===422);
 let m=await act({type:'candidate',message:1,quote:'key is hidden',text:'A key is hidden',kind:'genesis',hidden:true,knows:['Noah']});
 await act({type:'approve',id:m.candidates[0].id});
 m=await act({type:'book-draft',from:1,to:1,title:'Book',text:'Earlier scene'});
 assert.equal(m.book,null);m=await act({type:'book-apply',id:m.bookDraft.id});
 const p=await s.preview({story:id,revision:v.revision});assert.equal(p.blocked,false);assert(p.messages.some(x=>x.content.includes('HIDDEN · KNOWS: Noah')));
 const conflict=await s.preview({story:id,revision:v.revision,settings:{summary:'Legacy summary'}});assert.equal(conflict.blocked,true);
 const first=(await n.snapshot(id)).rowIds[0];v=await n.mutate(id,{revision:v.revision,op:'edit',message:first,text:'Different'});
 assert.equal((await s.preview({story:id,revision:v.revision})).blocked,true);
});
test('missing or ambiguous recap retains original',()=>{assert.equal(recapSource({mes:'<en>A</en><en>B</en>'}).fallback,true);assert.equal(recapSource({mes:'<en></en>'}).fallback,true);assert.equal(recapSource({is_user:true,mes:'<en>Literal</en>'}).text,'<en>Literal</en>')});

test('Summary can coexist without double coverage; archive ordering survives a stale earlier volume',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-order-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const n=createNarrative(root,createLibrary(root),createIdentity(root)),s=createSpectrum(root,n,createIdentity(root));
 let v=await n.create({title:'Order',text:'<en>FIRST</en>'});const id=v.id;
 for(const text of ['MIDDLE','<en>LATER</en>','TAIL'])v=await n.mutate(id,{revision:v.revision,op:'append',text});
 const act=async action=>{v=await n.mutate(id,{revision:v.revision,op:'memory',action});return (await n.memory(id)).memory};
 await act({type:'settings',mode:'chronicle',recent:1,budget:16000});
 for(const i of [1,3]){const m=await act({type:'volume-draft',from:i,to:i,title:'Volume '+i});await act({type:'volume-apply',id:m.draft.id})}
 let m=await act({type:'summary-draft',from:2,to:2,title:'Summary',text:'OVERALL SUMMARY'});
 await act({type:'summary-apply',id:m.summaryDraft.id});await act({type:'summary-toggle',enabled:true});
 let p=await s.preview({story:id,revision:v.revision});
 assert.equal(p.blocked,false);assert.equal(p.memory.covered,2);
 assert.equal(p.messages.filter(x=>x.content.includes('OVERALL SUMMARY')).length,1);
 let a=p.messages.findIndex(x=>x.content.includes('[CHRONICLE · Volume 1 · historical archive;')),b=p.messages.findIndex(x=>x.content==='MIDDLE'),c=p.messages.findIndex(x=>x.content.includes('[CHRONICLE · Volume 3 · historical archive;'));
 assert(a>=0&&a<b&&b<c);
 const first=(await n.snapshot(id)).rowIds[0];v=await n.mutate(id,{revision:v.revision,op:'edit',message:first,text:'REVISED FIRST'});
 p=await s.preview({story:id,revision:v.revision});assert.equal(p.memory.covered,1);
 a=p.messages.findIndex(x=>x.content==='REVISED FIRST');b=p.messages.findIndex(x=>x.content==='MIDDLE');c=p.messages.findIndex(x=>x.content.includes('[CHRONICLE · Volume 3 · historical archive;'));assert(a>=0&&a<b&&b<c);
 await act({type:'settings',mode:'off',recent:1,budget:16000});
 p=await s.preview({story:id,revision:v.revision});assert.equal(p.memory.covered,0);assert(p.messages.some(x=>x.content.includes('OVERALL SUMMARY')));
 const middle=(await n.snapshot(id)).rowIds[1];v=await n.mutate(id,{revision:v.revision,op:'edit',message:middle,text:'REVISED MIDDLE'});
 p=await s.preview({story:id,revision:v.revision});assert.equal(p.blocked,true);assert(!p.messages.some(x=>x.content.includes('OVERALL SUMMARY')));
});

test('automatic Chronicle schedules review drafts on append, counts fallback, groups epochs and preserves paused state',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-auto-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const n=createNarrative(root,createLibrary(root)),id=(await n.create({title:'Automation',text:'<en>First recap</en>'})).id;
 let v=await n.snapshot(id);
 const act=async action=>{v=await n.mutate(id,{revision:v.revision,op:'memory',action});return (await n.memory(id)).memory};
 const append=async(text,role='assistant')=>{v=await n.mutate(id,{revision:v.revision,op:'append',text,role});return (await n.memory(id)).memory};
 await act({type:'settings',mode:'chronicle',recent:1,budget:16000});
 let m=await act({type:'chronicle-config',autoPrepare:true,recapsPerVolume:2,autoEpoch:true,volumesPerEpoch:2,reservePercent:48});
 assert.equal(m.chronicleStatus.state,'waiting');
 await append('User reply','user');await append('Fallback second');m=await append('Protected user','user');
 assert.equal(m.draft.from,1);assert.equal(m.draft.to,3);assert.equal(m.draft.fallbacks,1);assert.equal(m.volumes.length,0);
 m=await act({type:'volume-apply',id:m.draft.id});assert.equal(m.volumes.length,1);
 await append('<en>Third recap</en>');await append('Another user','user');await append('<en>Fourth recap</en>');m=await append('Tail','user');
 assert.equal(m.draft.from,4);assert.equal(m.draft.to,7);assert.equal(m.volumes.length,1);
 m=await act({type:'volume-apply',id:m.draft.id});assert.equal(m.epochs.length,1);assert.equal(m.epochs[0].automatic,true);assert.equal(m.epochs[0].volumes.length,2);
 await append('<en>Fifth</en>');await append('<en>Sixth</en>');m=await append('Tail again','user');
 m=await act({type:'volume-discard',id:m.draft.id});assert.equal(m.chronicleStatus.state,'paused');m=await append('New after discard');assert.equal(m.draft,null);
 m=await act({type:'chronicle-prepare'});assert(m.draft);
 const old=(await n.snapshot(id)).rowIds[0];v=await n.mutate(id,{revision:v.revision,op:'edit',message:old,text:'Changed first'});
 m=await act({type:'volume-discard',id:m.draft.id});m=await act({type:'chronicle-prepare'});assert.equal(m.chronicleStatus.state,'stale');assert.equal(m.draft,null);
});

test('Chronicle reserve is independent of Summary and blocks rather than silently dropping protected history',async()=>{
 const {compile,defaultPreset}=await import('../lib/spectrum-core.js');
 const rows=Array.from({length:5},(_,i)=>({mes:'x'.repeat(1500),is_user:i%2===0,_memoryRef:{id:String(i),hash:'h'+i}}));
 const memory={mode:'chronicle',schema:1,recent:3,chronicleConfig:{reservePercent:48},budget:16000};
 const p=compile({rows,memory,settings:{context:2048,output:1000},preset:defaultPreset()});
 assert.equal(p.blocked,true);assert(p.warnings.some(w=>w.includes('Chronicle reserve')));assert.equal(p.budget.chronicleReserve.percent,48);
 const q=compile({rows,memory:{...memory,mode:'off'},settings:{context:2048,output:1000},preset:defaultPreset()});
 assert.equal(q.budget.chronicleReserve,null);
});

// Real disk-backed revisions: the same story feeds Chronicle, Summary and Genesis.
test('source mutation quarantines stale draft, Summary and hidden fact; undo restores them and redo quarantines again',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-cross-memory-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const identity=createIdentity(root),n=createNarrative(root,createLibrary(root),identity),s=createSpectrum(root,n,identity);
 let v=await n.create({title:'Branch integrity',text:'<ru>Ada knows the silver key.</ru><en>Silver key discovered.</en>'});const id=v.id;
 for(const text of ['Second scene','Protected tail'])v=await n.mutate(id,{revision:v.revision,op:'append',text});
 const act=async action=>{v=await n.mutate(id,{revision:v.revision,op:'memory',action});return (await n.memory(id)).memory};
 const preview=()=>s.preview({story:id,revision:v.revision});
 await act({type:'settings',mode:'chronicle',recent:1,budget:16000});
 let m=await act({type:'candidate',message:1,quote:'Ada knows the silver key.',text:'HIDDEN_SENTINEL',kind:'genesis',hidden:true,knows:['Ada']});await act({type:'approve',id:m.candidates[0].id});
 m=await act({type:'summary-draft',from:1,to:1,title:'Summary',text:'SUMMARY_SENTINEL'});await act({type:'summary-apply',id:m.summaryDraft.id});await act({type:'summary-toggle',enabled:true});
 m=await act({type:'volume-draft',from:1,to:2,title:'Draft'});const draft=m.draft.id,first=(await n.snapshot(id)).rowIds[0];
 const good=await preview();assert(!good.blocked);assert(good.messages.some(x=>x.content.includes('HIDDEN · KNOWS: Ada')&&x.content.includes('HIDDEN_SENTINEL')));assert(good.messages.some(x=>x.content.includes('SUMMARY_SENTINEL')));
 v=await n.mutate(id,{revision:v.revision,op:'alternate',message:first,text:'Different timeline'});m=(await n.memory(id)).memory;assert.equal(m.chronicleStatus.state,'stale-draft');assert.equal(m.draft.id,draft);
 let bad=await preview();assert(bad.blocked);assert(!bad.messages.some(x=>x.content.includes('HIDDEN_SENTINEL')||x.content.includes('SUMMARY_SENTINEL')));await assert.rejects(act({type:'volume-apply',id:draft}),e=>e.status===409);
 v=await n.mutate(id,{revision:v.revision,op:'undo'});assert.equal((await n.memory(id)).memory.chronicleStatus.state,'draft');assert(!(await preview()).blocked);
 v=await n.mutate(id,{revision:v.revision,op:'redo'});assert((await preview()).blocked);assert.equal((await n.memory(id)).memory.chronicleStatus.state,'stale-draft');
 v=await n.mutate(id,{revision:v.revision,op:'undo'});v=await n.mutate(id,{revision:v.revision,op:'delete',message:first});assert((await preview()).blocked);assert.equal((await n.memory(id)).memory.chronicleStatus.state,'stale-draft');
 v=await n.mutate(id,{revision:v.revision,op:'undo'});m=await act({type:'volume-apply',id:draft});assert.equal(m.volumes.length,1);assert(!(await preview()).blocked);
});

test('full clone retains reviewed Summary and Genesis with Stable Memory disabled; branch drops unverified legacy overview',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-clone-memory-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const identity=createIdentity(root),n=createNarrative(root,createLibrary(root),identity),s=createSpectrum(root,n,identity);
 let v=await n.create({title:'Original',text:'Ada knows the silver key.'});const id=v.id;
 v=await n.mutate(id,{revision:v.revision,op:'append',text:'Later scene'});
 const act=async action=>{v=await n.mutate(id,{revision:v.revision,op:'memory',action});return (await n.memory(id)).memory};
 await act({type:'settings',mode:'chronicle',recent:1,budget:16000});let m=await act({type:'candidate',message:1,quote:'silver key',text:'HIDDEN_CLONE_SENTINEL',kind:'genesis',hidden:true,knows:['Ada']});await act({type:'approve',id:m.candidates[0].id});
 await act({type:'summary-current-edit',text:'SUMMARY_CLONE_SENTINEL'});await act({type:'summary-toggle',enabled:true});
 const clone=await n.mutate(id,{revision:v.revision,op:'clone'});let cm=(await n.memory(clone.id)).memory;assert.equal(cm.mode,'chronicle');assert.equal(cm.stableConfig.enabled,false);assert.equal(cm.facts.length,1);assert.equal(cm.summary.text,'SUMMARY_CLONE_SENTINEL');
 const p=await s.preview({story:clone.id,revision:clone.revision});assert(!p.blocked,p.warnings.join('; '));assert(p.messages.some(x=>x.content.includes('HIDDEN_CLONE_SENTINEL')));assert(p.messages.some(x=>x.content.includes('SUMMARY_CLONE_SENTINEL')));
 const first=(await n.snapshot(id)).rowIds[0];v=await n.mutate(id,{revision:v.revision,op:'edit',message:first,text:'A different past'});
 const stale=await n.mutate(id,{revision:v.revision,op:'clone'});assert.equal((await n.memory(stale.id)).memory.facts.length,1);assert((await s.preview({story:stale.id,revision:stale.revision})).blocked);
 v=await n.mutate(id,{revision:v.revision,op:'spectrum',settings:{summary:'UNVERIFIED_FUTURE_SENTINEL'}});const branch=await n.mutate(id,{revision:v.revision,op:'branch',message:first});assert.equal((await n.snapshot(branch.id)).spectrum.summary,'');assert.equal((await n.snapshot(id)).spectrum.summary,'UNVERIFIED_FUTURE_SENTINEL');
});

test('Spectrum preview gives regeneration a temporary tail slot, but not ordinary previews',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-regenerate-memory-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const identity=createIdentity(root),n=createNarrative(root,createLibrary(root),identity),s=createSpectrum(root,n,identity);
 let v=await n.create({title:'Regenerate boundary',text:'<ru>Original archived prose</ru><en>Archive recap</en>'});const id=v.id;
 for(const text of ['Archived second','Protected user','Final assistant'])v=await n.mutate(id,{revision:v.revision,op:'append',text});
 const act=async action=>{v=await n.mutate(id,{revision:v.revision,op:'memory',action});return (await n.memory(id)).memory};
 await act({type:'settings',mode:'chronicle',recent:2,budget:16000});
 const m=await act({type:'volume-draft',from:1,to:2});await act({type:'volume-apply',id:m.draft.id});
 for(const swipe of [false,true]){
  const p=await s.preview({story:id,revision:v.revision,generationMode:'regenerate',swipe});
  assert.equal(p.memory.covered,2);assert.equal(p.memory.integrity.fallbackRequired,0);assert.equal(p.blocked,false,p.warnings.join('; '));
  assert(!p.messages.some(x=>x.content.includes('Final assistant')));
 }
 const p=await s.preview({story:id,revision:v.revision});assert.equal(p.memory.covered,2);assert(p.messages.some(x=>x.content.includes('Final assistant')));
});
