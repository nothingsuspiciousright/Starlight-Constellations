import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createCredentials} from '../lib/credentials.js';
test('stored profile key survives new store, never returned by status, restricted to origin',async t=>{
 const root=await mkdtemp(join(tmpdir(),'starlight-keys-'));t.after(()=>rm(root,{recursive:true,force:true}));const id=randomUUID(),url='https://proxy.example';
 await createCredentials(root).set(id,url,'fixture-secret');
 const next=createCredentials(root);assert.deepEqual(await next.status(id,url),{saved:true});assert.equal((await next.resolve({profileId:id,endpoint:url+'/v1',key:''})).key,'fixture-secret');
 assert.deepEqual(await next.status(id,'https://other.invalid'),{saved:false});await assert.rejects(next.resolve({profileId:id,endpoint:'https://other.invalid',key:''}),/not saved/);
 await assert.rejects(next.set('../oops',url,'secret'));await next.clear(id);assert.deepEqual(await next.status(id,url),{saved:false});
});
