import test from 'node:test';
import assert from 'node:assert/strict';
import {createIdentityAutosave,hasPendingIdentityEdits,flushIdentityEdits,createChatLoreAutosave} from '../public/identity-autosave.js';
test('autosave debounces and serializes changes during a write',async()=>{
 let value='old',clock,release;const saved=[];
 const editor=createIdentityAutosave({snapshot:()=>({value}),initial:JSON.stringify({value}),schedule:fn=>(clock=fn,1),cancel:()=>{clock=null},write:async fields=>{saved.push(fields.value);if(saved.length===1)await new Promise(r=>release=r)}});
 value='one';editor.changed();value='two';editor.changed();assert.deepEqual(saved,[]);
 const work=editor.flush();await Promise.resolve();assert.deepEqual(saved,['two']);
 value='three';editor.changed();release();await work;assert.deepEqual(saved,['two','three']);assert.equal(editor.dirty,false);assert.equal(hasPendingIdentityEdits(),false);
});
test('failed writes retain dirty data, retry on flush, and do not duplicate unchanged writes',async()=>{
 let value='old',fail=true,calls=0;
 const editor=createIdentityAutosave({snapshot:()=>({value}),initial:JSON.stringify({value}),schedule:()=>1,cancel:()=>{},write:async()=>{calls++;if(fail)throw Error('conflict')}});
 value='new';editor.changed();await assert.rejects(editor.flush(),/conflict/);assert.equal(editor.dirty,true);
 fail=false;await flushIdentityEdits();assert.equal(editor.dirty,false);editor.changed();await editor.flush();assert.equal(calls,2);
});
test('flush waits for an in-flight portrait upload and its subsequent edit',async()=>{
 let value='old',finish;const saved=[];
 const editor=createIdentityAutosave({snapshot:()=>({value}),initial:JSON.stringify({value}),schedule:()=>1,cancel:()=>{},write:async fields=>saved.push(fields.value)});
 const upload=new Promise(r=>finish=r).then(()=>{value='new portrait';editor.changed()});editor.hold(upload);
 const work=flushIdentityEdits();finish();await work;assert.deepEqual(saved,['new portrait']);assert.equal(editor.dirty,false);
});

test('chat lore toggles auto-save and preserve unrelated identity fields across revisions',async()=>{
 let current={id:'chat-a',revision:1,identity:{character:'char',persona:'persona',locked:true,lorebooks:[]}},selected=['book-a'];const saved=[];
 const auto=createChatLoreAutosave({story:current,readStory:()=>current,selection:()=>selected,schedule:()=>1,cancel:()=>{},bindStory:async(expected,binding)=>{assert.equal(expected.revision,current.revision);saved.push(binding);current={...current,revision:current.revision+1,identity:binding};}});
 auto.changed();await flushIdentityEdits();assert.deepEqual(current.identity.lorebooks,['book-a']);
 current={...current,revision:current.revision+1,identity:{...current.identity,media:['image']}};
 selected=['book-b'];auto.changed();await auto.flush();assert.deepEqual(current.identity,{character:'char',persona:'persona',locked:true,lorebooks:['book-b'],media:['image']});
 selected=[];auto.changed();await auto.flush();assert.deepEqual(current.identity.lorebooks,[]);assert.equal(saved.length,3);
});
test('chat lore pending changes cannot be applied to a different chat',async()=>{
 const original={id:'chat-a',revision:1,identity:{lorebooks:[]}};let current=original,calls=0;
 const auto=createChatLoreAutosave({story:original,readStory:()=>current,selection:()=>['book'],schedule:()=>1,cancel:()=>{},bindStory:async()=>{calls++}});
 auto.changed();current={id:'chat-b',revision:1,identity:{lorebooks:[]}};
 await assert.rejects(auto.flush(),/исходную историю/);assert.equal(calls,0);assert.equal(auto.dirty,true);
 current=original;await auto.flush();assert.equal(calls,1);assert.equal(auto.dirty,false);
});
