import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLibrary} from '../lib/library-store.js';
import {createNarrative} from '../lib/narrative-store.js';
import {makeBackup,restoreBackup} from '../lib/library-backup.js';

const settings={recent:1,budget:16000,autoPrepare:true,recapsPerVolume:2,autoEpoch:false,volumesPerEpoch:5,reservePercent:48,profile:'saved-profile',context:100000,maxOutput:16384,prompt:'Shared prompt'};
test('shared Chronicle settings override legacy local settings, preserve activation, and survive backup',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-shared-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const data=join(root,'data'),n=createNarrative(data,createLibrary(data));
 let a=await n.create({title:'A',text:'<en>A first</en>'}),b=await n.create({title:'B',text:'<en>B first</en>'});
 await n.chronicleSettings.save({revision:0,settings});
 const mem=async v=>(await n.memory(v.id)).memory;
 assert.equal((await mem(a)).chronicleConfig.recapsPerVolume,2);
 assert.equal((await mem(b)).chronicleAux.profile,'saved-profile');
 assert.equal((await mem(b)).mode,'off');
 a=await n.mutate(a.id,{revision:a.revision,op:'memory',action:{type:'chronicle-scope',scope:'shared',enabled:true}});
 await assert.rejects(n.mutate(b.id,{revision:b.revision,op:'memory',action:{type:'chronicle-scope',scope:'local',enabled:false,settings:{...settings,recapsPerVolume:40}}}),e=>e.status===409);
 await n.chronicleSettings.save({revision:1,settings:{...settings,recapsPerVolume:3}});
 assert.equal((await mem(a)).chronicleConfig.recapsPerVolume,3);assert.equal((await mem(b)).chronicleConfig.recapsPerVolume,3);
 for(const text of ['<en>A second</en>','<en>A third</en>','Tail'])a=await n.mutate(a.id,{revision:a.revision,op:'append',text});
 assert.equal((await mem(a)).draft.to,3);assert.equal((await mem(b)).draft,null);
 const newChat=await n.create({title:'New',text:'New story'});assert.equal((await mem(newChat)).chronicleConfig.recapsPerVolume,3);assert.equal((await mem(newChat)).mode,'off');
 await assert.rejects(n.chronicleSettings.save({revision:1,settings}),e=>e.status===409);
 b=await n.mutate(b.id,{revision:b.revision,op:'memory',action:{type:'chronicle-scope',scope:'shared',enabled:false}});
 assert.equal((await mem(b)).chronicleConfig.recapsPerVolume,3);assert.equal((await mem(b)).mode,'off');
 const backup=join(root,'backup'),restored=join(root,'restored');await makeBackup(data,backup);await restoreBackup(backup,restored);
 const r=createNarrative(restored,createLibrary(restored));assert.equal((await r.chronicleSettings.get()).revision,2);assert.equal((await r.memory(a.id)).memory.chronicleAux.prompt,'Shared prompt');assert.equal((await r.memory(b.id)).memory.draft,null);
});

test('Chronicle activation immediately plans existing sources without changing shared settings or another chat',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-activation-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const data=join(root,'data'),n=createNarrative(data,createLibrary(data));
 let a=await n.create({title:'A',text:'<en>A first</en>'}),b=await n.create({title:'B',text:'<en>B first</en>'});
 await n.chronicleSettings.save({revision:0,settings});
 for(const text of ['<en>A second</en>','Tail'])a=await n.mutate(a.id,{revision:a.revision,op:'append',text});
 const mem=async v=>(await n.memory(v.id)).memory;
 const toggle=async(v,enabled)=>n.mutate(v.id,{revision:v.revision,op:'memory',action:{type:'chronicle-enable',enabled}});
 assert.equal((await mem(a)).mode,'off');assert.equal((await mem(a)).draft,null);
 a=await toggle(a,true);
 const activated=await mem(a);assert.equal(activated.mode,'chronicle');assert.equal(activated.draft.to,2);
 assert.equal((await mem(b)).mode,'off');assert.equal((await n.chronicleSettings.get()).revision,1);
 a=await toggle(a,false);assert.equal((await mem(a)).mode,'off');assert.equal((await mem(a)).draft.id,activated.draft.id);
 a=await toggle(a,true);assert.equal((await mem(a)).draft.id,activated.draft.id);
});

test('global edits replace old local configuration and prepare uses new threshold and API settings',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-global-profile-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const n=createNarrative(root,createLibrary(root));let a=await n.create({title:'A',text:'<en>First</en>'}),b=await n.create({title:'B',text:'<en>Other</en>'});
 a=await n.mutate(a.id,{revision:a.revision,op:'memory',action:{type:'chronicle-scope',scope:'local',enabled:true,settings:{...settings,autoPrepare:false,recapsPerVolume:20,maxOutput:8192}}});
 const global={...settings,autoPrepare:false,recapsPerVolume:40,maxOutput:16000,profile:'current-profile',epochEnabled:true,epochTarget:40,stableEnabled:true};
 await n.chronicleSettings.save({revision:0,settings:global});
 for(const text of ['<en>Second</en>','Tail'])a=await n.mutate(a.id,{revision:a.revision,op:'append',text});
 a=await n.mutate(a.id,{revision:a.revision,op:'memory',action:{type:'chronicle-prepare'}});
 for(const v of [a,b]){const m=(await n.memory(v.id)).memory;assert.equal(m.chronicleConfig.recapsPerVolume,40);assert.equal(m.chronicleAux.maxOutput,16000);assert.equal(m.chronicleAux.profile,'current-profile');assert.equal(m.epochConfig.enabled,true);assert.equal(m.stableConfig.enabled,true)}
 const m=(await n.memory(a.id)).memory;assert.equal(m.chronicleStatus.target,40);assert.equal(m.draft,null);assert.equal((await n.memory(b.id)).memory.mode,'off');
 const restarted=createNarrative(root,createLibrary(root));assert.equal((await restarted.memory(a.id)).memory.chronicleAux.maxOutput,16000);
});

test('Genesis and Anima default on globally, survive restart and respect explicit Summary-only mode',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-evidence-shared-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const n=createNarrative(root,createLibrary(root));let a=await n.create({title:'A',text:'Scene'}),b=await n.create({title:'B',text:'Other'});
 await n.chronicleSettings.save({revision:0,settings});
 const mem=async v=>(await n.memory(v.id)).memory;
 for(const v of [a,b])assert.deepEqual((await mem(v)).evidenceConfig,{genesis:true,anima:true});
 a=await n.mutate(a.id,{revision:a.revision,op:'memory',action:{type:'summary-only'}});
 assert.deepEqual((await mem(a)).evidenceConfig,{genesis:false,anima:false});
 assert.deepEqual((await mem(b)).evidenceConfig,{genesis:true,anima:true});
 await n.chronicleSettings.save({revision:1,settings:{...settings,genesisEnabled:false,animaEnabled:true}});
 assert.deepEqual((await mem(b)).evidenceConfig,{genesis:false,anima:true});
 const restarted=createNarrative(root,createLibrary(root));
 assert.deepEqual((await restarted.memory(b.id)).memory.evidenceConfig,{genesis:false,anima:true});
 a=await n.mutate(a.id,{revision:a.revision,op:'memory',action:{type:'chronicle-enable',enabled:true}});
 assert.deepEqual((await mem(a)).evidenceConfig,{genesis:false,anima:true});
 assert.equal((await mem(a)).candidates.length,0);
});

test('Braille volume output is an opt-in shared setting that survives restart',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-braille-settings-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const n=createNarrative(root,createLibrary(root)),a=await n.create({title:'A',text:'Scene'}),b=await n.create({title:'B',text:'Scene'});
 await n.chronicleSettings.save({revision:0,settings});
 assert.equal((await n.chronicleSettings.get()).settings.brailleVolumes,false);
 await n.chronicleSettings.save({revision:1,settings:{...settings,brailleVolumes:true}});
 const restarted=createNarrative(root,createLibrary(root));
 for(const v of [a,b])assert.equal((await restarted.memory(v.id)).memory.chronicleAux.brailleVolumes,true);
});

test('original volume source is independent of Braille format and shared across chats',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-original-settings-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const n=createNarrative(root,createLibrary(root)),a=await n.create({title:'A',text:'Scene'}),b=await n.create({title:'B',text:'Scene'});
 await n.chronicleSettings.save({revision:0,settings});
 assert.equal((await n.chronicleSettings.get()).settings.originalVolumes,false);
 await n.chronicleSettings.save({revision:1,settings:{...settings,originalVolumes:true,brailleVolumes:false}});
 const restarted=createNarrative(root,createLibrary(root));
 for(const v of [a,b]){const aux=(await restarted.memory(v.id)).memory.chronicleAux;assert.equal(aux.originalVolumes,true);assert.equal(aux.brailleVolumes,false)}
});
