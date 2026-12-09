import test from 'node:test';
import assert from 'node:assert/strict';
import {runtimeFlags,nativeCrash,createRestartBudget} from '../lib/runtime-guard.js';
import {isolatedTask,createIsolatedClient} from '../lib/isolated-runtime.js';
test('Node 24 guard is scoped and can be disabled',()=>{
 assert.deepEqual(runtimeFlags('24.17.0',{}),['--no-wasm-code-gc']);
 assert.deepEqual(runtimeFlags('24.17.0',{STARLIGHT_WASM_GUARD:'off'}),[]);
 assert.deepEqual(runtimeFlags('22.18.0',{}),[]);
 assert.equal(nativeCrash({signal:'SIGABRT'}),true);
 assert.equal(nativeCrash({code:75}),false);assert.equal(nativeCrash({signal:'SIGTERM'}),false);
 const allow=createRestartBudget();assert.equal(allow(0),true);assert.equal(allow(1000),true);assert.equal(allow(2000),false);assert.equal(allow(301000),true);
});
test('isolated tokenizer returns unsupported without touching server state',async()=>{
 const result=await isolatedTask('measure',{model:'unknown',messages:[],trace:[]});
 assert.equal(result.status,'unsupported');
});
test('isolated runtime rejects a failed task and remains usable',async()=>{
 const client=createIsolatedClient();
 try{await assert.rejects(client.request('unknown',{}),/Unknown isolated runtime task/);assert.equal((await client.request('measure',{model:'unknown',messages:[]})).status,'unsupported')}finally{client.close()}
});
