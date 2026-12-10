import test from 'node:test';
import assert from 'node:assert/strict';
import {compile,defaultPreset} from '../lib/spectrum-core.js';
import {compilerRow} from '../lib/spectrum-store.js';
test('Mirror observes neutral compilation without changing any other result',()=>{
 const preset=defaultPreset();
 preset.extensions.regex_scripts=[{findRegex:'/Earlier/g',replaceString:'Old',placement:[2],minDepth:2,promptOnly:true}];
 const rows=[{mes:'<ru>Earlier scene</ru><en>Earlier recap</en>',swipe_id:2},{mes:'Hidden neutral note',is_system:true},{is_user:true,mes:'The moon rises'},{mes:'Current answer'}];
 const input={preset,rows,settings:{recapOnly:true,recapDepth:2},seed:'mirror-fixture'};
 const plain=compile(input),traced=compile({...input,contextTrace:true});
 assert.equal(plain.contextTrace,undefined);
 const {contextTrace,...other}=traced;
 assert.deepEqual(other,plain);
 const [first,hidden]=contextTrace.rows;
 assert.equal(first.row,0);assert.equal(first.activeSwipe,2);assert.equal(first.recap,'applied');
 assert.equal(first.regexChanges.length,1);assert.equal(first.regexChanges[0].scope,'preset');assert.equal(first.regexChanges[0].ruleIndex,0);
 assert(first.originalLength>first.afterRecapLength);assert(first.afterRecapLength>first.afterRegexLength);
 assert.equal(first.status,'included');assert.equal(hidden.reason,'is_system');
 assert.equal(plain.messages[first.compiledIndex].content,'<en>Old recap</en>');
 assert(!JSON.stringify(contextTrace).includes('Earlier'));assert(!JSON.stringify(contextTrace).includes('Hidden neutral note'));
 assert.equal(rows[0].mes,'<ru>Earlier scene</ru><en>Earlier recap</en>');
});
test('Mirror records budget exclusion and active swipe projection',()=>{
 const r=compile({rows:[{mes:'x'.repeat(10000)},{is_user:true,mes:'newest'}],settings:{context:2048,output:512},contextTrace:true});
 assert.equal(r.contextTrace.rows[0].reason,'context-budget');assert.equal(r.contextTrace.rows[1].status,'included');
 assert.equal(compilerRow({mes:'test',swipe_id:3}).swipe_id,3);
});

test('Mirror v2 explains recap recognition without changing parser output',()=>{
 const rows=[{mes:'Plain neutral text'},{mes:'<en>Unclosed'},{mes:'<en> </en>'},{mes:'<en>One</en><en>Two</en>'},{mes:'<ru>Scene</ru><en>Recap</en>'},{is_user:true,mes:'Next'}];
 const input={rows,preset:defaultPreset(),settings:{recapOnly:true,recapDepth:1}};
 const plain=compile(input),traced=compile({...input,contextTrace:true});
 const {contextTrace,...rest}=traced;assert.deepEqual(rest,plain);
 assert.deepEqual(contextTrace.rows.map(r=>r.recapReason),['no-recognized-envelope','unpaired-envelope','empty-body','multiple-envelope-tags','recognized-envelope','user-message']);
 assert.equal(contextTrace.recapSummary.applied,1);assert.equal(contextTrace.recapSummary.missing,4);
 assert(!JSON.stringify(contextTrace).includes('Plain neutral text'));
});
test('Mirror v2 reconciles budget, reserves and first rejected history item',()=>{
 const r=compile({rows:[{mes:'x'.repeat(10000)},{is_user:true,mes:'newest'}],settings:{context:2048,output:512},contextTrace:true});
 const b=r.contextTrace.budget;assert.equal(b.limit,b.context-b.outputReserve-b.safetyReserve);
 assert.equal(b.remaining,b.limit-b.used);assert.equal(b.firstBudgetRejection.historyIndex,0);
 assert(b.firstBudgetRejection.cost>b.firstBudgetRejection.remaining);
 assert.equal(b.historyDropped,1);assert.equal(b.accountingMatches,true);
 assert.equal(Object.values(b.layers).reduce((a,v)=>a+v,0),b.assembled);
});
