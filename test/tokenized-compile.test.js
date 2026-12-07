import test from 'node:test';
import assert from 'node:assert/strict';
import {tokenizedCompile} from '../lib/tokenized-compile.js';
import {createLocalTokenizer} from '../lib/local-tokenizer.js';
import {defaultPreset} from '../lib/spectrum-core.js';
test('selected tokenizer governs allocation and diagnostics; absent pack falls back consistently',async()=>{
 const input={rows:[{mes:'А'.repeat(3300),is_user:false}],draft:'next',settings:{context:2048,output:256},preset:defaultPreset(),tokenizerModel:'gemini-4-carbon',localTokenizer:true};
 const tokenizer=createLocalTokenizer({loader:async()=>({name:'fixture',approximate:true,count:s=>Math.ceil(s.length/10)})});
 const a=await tokenizedCompile(input,{tokenizer});
 assert(!a.blocked,a.warnings.join('; '));assert.equal(a.budget.tokenizerStatus,'local');assert.equal(a.budget.estimated,a.tokenization.textTokens+6*a.messages.length);assert.equal(a.budget.kept,2);
 const bad=createLocalTokenizer({loader:async()=>{throw Error('missing')}});
 const b=await tokenizedCompile(input,{tokenizer:bad});assert.equal(b.budget.tokenizerStatus,'fallback');assert.equal(b.budget.safety,0);assert.equal(b.budget.kept,1);
});
