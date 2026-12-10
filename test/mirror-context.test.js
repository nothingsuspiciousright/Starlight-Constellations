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
