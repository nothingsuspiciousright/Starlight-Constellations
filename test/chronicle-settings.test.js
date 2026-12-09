import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLibrary} from '../lib/library-store.js';
import {createNarrative} from '../lib/narrative-store.js';
import {makeBackup,restoreBackup} from '../lib/library-backup.js';

const settings={recent:1,budget:16000,autoPrepare:true,recapsPerVolume:2,autoEpoch:false,volumesPerEpoch:5,reservePercent:48,profile:'saved-profile',context:100000,maxOutput:16384,prompt:'Shared prompt'};
test('shared Chronicle defaults inherit across chats, preserve local override and activation, and survive backup',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-shared-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const data=join(root,'data'),n=createNarrative(data,createLibrary(data));
 let a=await n.create({title:'A',text:'<en>A first</en>'}),b=await n.create({title:'B',text:'<en>B first</en>'});
 await n.chronicleSettings.save({revision:0,settings});
 const mem=async v=>(await n.memory(v.id)).memory;
 assert.equal((await mem(a)).chronicleConfig.recapsPerVolume,2);
 assert.equal((await mem(b)).chronicleAux.profile,'saved-profile');
 assert.equal((await mem(b)).mode,'off');
 a=await n.mutate(a.id,{revision:a.revision,op:'memory',action:{type:'chronicle-scope',scope:'shared',enabled:true}});
 b=await n.mutate(b.id,{revision:b.revision,op:'memory',action:{type:'chronicle-scope',scope:'local',enabled:false,settings:{...settings,recapsPerVolume:40}}});
 await n.chronicleSettings.save({revision:1,settings:{...settings,recapsPerVolume:3}});
 assert.equal((await mem(a)).chronicleConfig.recapsPerVolume,3);assert.equal((await mem(b)).chronicleConfig.recapsPerVolume,40);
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
