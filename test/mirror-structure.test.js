import test from 'node:test';
import assert from 'node:assert/strict';
import {recapEnvelope} from '../lib/memory-core.js';
import {recapMarkupShape} from '../lib/recap-markup-shape.js';
import {compile,defaultPreset} from '../lib/spectrum-core.js';
import {tokenizedCompile} from '../lib/tokenized-compile.js';

test('Mirror v3 observes canonical fold and rejects a wrapped fold exactly as before',()=>{
 const valid='<en><details><summary>Private heading</summary>Private text</details></en>';
 const wrapped='<en><div class="private-value"><details><summary>Private heading</summary>Private text</details></div></en>';
 let reason,shape;
 const observe=(r,s)=>{reason=r;shape=s};
 assert.deepEqual(recapEnvelope(valid,observe),recapEnvelope(valid));
 assert.equal(reason,'recognized-fold');assert.equal(shape.foldMatched,true);
 assert.equal(shape.body.counts['open:details'],1);assert.equal(shape.residual.tagCount,0);
 assert.equal(recapEnvelope(wrapped,observe),null);
 assert.equal(reason,'ambiguous-inner-markup');assert.equal(shape.foldMatched,false);
 assert.equal(shape.body.counts['open:div'],1);assert.equal(shape.body.structuralBalance.mismatched,0);
 assert(!JSON.stringify(shape).includes('Private'));assert(!JSON.stringify(shape).includes('private-value'));
});
test('Structural report is bounded and excludes custom tag names and attributes',()=>{
 const s=recapMarkupShape('<secret-name private="private-value"><details><summary>Private text</summary></details></secret-name>');
 assert.equal(s.counts['open:other'],1);assert.equal(s.counts['close:other'],1);
 assert(!JSON.stringify(s).includes('secret-name'));assert(!JSON.stringify(s).includes('private-value'));assert(!JSON.stringify(s).includes('Private'));
 assert.equal(recapMarkupShape('x'.repeat(131073)).skipped,'length-limit');
 const many=recapMarkupShape('<span></span>'.repeat(50));assert.equal(many.tagCount,100);assert.equal(many.head.length,12);assert.equal(many.tail.length,12);
});
test('Mirror v3 structural trace does not modify compiled messages',()=>{
 const input={preset:defaultPreset(),rows:[{mes:'<en><div><details><summary>Heading</summary>Text</details></div></en>'},{is_user:true,mes:'Next'}],settings:{recapOnly:true,recapDepth:1}};
 const plain=compile(input),{contextTrace,...rest}=compile({...input,contextTrace:true});
 assert.deepEqual(rest,plain);assert.equal(contextTrace.version,3);
 assert.equal(contextTrace.rows[0].recapReason,'ambiguous-inner-markup');
 assert.equal(contextTrace.rows[0].recapStructure.body.counts['open:div'],1);
});
test('Mirror budget reports local counter and fallback on neutral fixtures',async()=>{
 const input={preset:defaultPreset(),rows:[{mes:'A neutral garden.'},{is_user:true,mes:'Next'}],settings:{context:8192,output:512},contextTrace:true,tokenizerModel:'fixture'};
 const local=await tokenizedCompile(input,{tokenizer:{prepare:async()=>({name:'fixture',count:s=>Math.ceil(s.length/4)})}});
 assert.equal(local.contextTrace.budget.tokenizerStatus,'local');
 assert.equal(local.contextTrace.budget.safetyReserve,Math.ceil(8192*.05));
 const fallback=await tokenizedCompile(input,{tokenizer:{prepare:async()=>{throw Error('Unavailable')}}});
 assert.equal(fallback.contextTrace.budget.tokenizerStatus,'fallback');
 assert.equal(fallback.contextTrace.budget.safetyReserve,0);
 assert.equal(fallback.contextTrace.budget.accountingMatches,true);
});
