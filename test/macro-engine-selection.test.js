import test from 'node:test';
import assert from 'node:assert/strict';
import {selectMacroEngine} from '../lib/macro-engine-runtime.js';
const good={evaluateOriginal:()=> 'Reader|cba|yes|Blue'};
test('auto selects verified original',async()=>{const r=await selectMacroEngine('auto',async()=>good);assert.equal(r.engine,good);assert.equal(r.status,'original-ready')});
test('auto retains portable if initialization fails',async()=>{const r=await selectMacroEngine('auto',async()=>{throw Error('fixture')});assert.equal(r.engine,null);assert.equal(r.status,'portable-startup-check-failed')});
test('auto rejects wrong expansion',async()=>{const r=await selectMacroEngine('auto',async()=>({evaluateOriginal:()=> 'wrong'}));assert.equal(r.engine,null)});
test('explicit portable needs no dependencies',async()=>{assert.equal((await selectMacroEngine('portable',async()=>{throw Error('must not load')})).status,'portable-explicit')});
test('explicit original surfaces errors',async()=>{await assert.rejects(selectMacroEngine('original',async()=>{throw Error('fixture')}))});
