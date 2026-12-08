import test from 'node:test';
import assert from 'node:assert/strict';
import {createIdentityAutosave,hasPendingIdentityEdits,flushIdentityEdits} from '../public/identity-autosave.js';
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
