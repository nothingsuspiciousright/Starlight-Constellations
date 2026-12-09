import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAstralFocus} from '../lib/astral-focus.js';
import {memoryRecallQuery} from '../lib/spectrum-core.js';
const row=(id,mes,extra={})=>({mes,_memoryRef:{id,hash:id+'-hash'},...extra});
const fact=(id,source,quote,text,extra={})=>({id,kind:'genesis',category:'object',scope:'current',source:{id:source,hash:source+'-hash'},quote,text,hidden:false,knows:[],...extra});
test('focus follows latest NPC action and scene rather than a vague user reply or stale location',()=>{
 const rows=[row('old','<mobile_header location="Greenhouse"/><ru>Irrelevant emerald cauldron.</ru><en>Emerald cauldron.</en>'),row('new','<mobile_header location="Library" atmosphere="Rain"/><ru>Ominis touched the mint packet in his pocket.</ru><en>The mint packet was a gift.</en>'),row('system','FORBIDDEN_METADATA',{is_system:true}),row('excluded','EXCLUDED_CUE',{extra:{excludeFromContext:true}})];
 const focus=buildAstralFocus(rows,'What is it?');
 assert.match(focus.query,/mint packet/);assert.match(focus.query,/Library/);assert.doesNotMatch(focus.query,/Greenhouse|emerald|FORBIDDEN_METADATA|EXCLUDED_CUE|mobile_header/);assert(focus.diagnostics.sceneBoundary);
 assert.equal(memoryRecallQuery(rows,'What is it?'),focus.query);
});
test('focus only expands verified relevant public facts and latest Anima',()=>{
 const rows=[row('a','The amber lantern belonged to a sailor.'),row('b','The lantern was lost.'),row('c','The lantern was found.'),row('d','A letter remained sealed.'),row('e','<ru>He examined the amber lantern.</ru><en>He examined the amber lantern.</en>')];
 const memory={facts:[fact('gift','a','amber lantern','The amber lantern belonged to a sailor.'),fact('hidden','a','amber lantern','The amber lantern hid a secret ruby.',{hidden:true}),fact('stale','a','amber lantern','The amber lantern concealed a false diamond.',{source:{id:'a',hash:'wrong'}}),fact('past','b','lantern was lost','The amber lantern was lost.',{kind:'anima',category:'condition',slot:'condition:lantern'}),fact('current','c','lantern was found','The amber lantern was found.',{kind:'anima',category:'condition',slot:'condition:lantern'}),fact('unrelated','d','letter remained sealed','A letter remained sealed.',{category:'obligation'})],entities:[]};
 const focus=buildAstralFocus(rows,'Examine the amber lantern.',memory);
 assert(focus.diagnostics.factHints>=1);assert.match(focus.query,/amber lantern was found/);assert.doesNotMatch(focus.query,/secret ruby|false diamond/);
 // Old raw messages may still be legitimate scene history; the active Anima hint is not duplicated.
 assert(focus.diagnostics.factHints<=3);assert(focus.query.length<=3000);
});
test('focus stays compact and ignores unsupported facts and private knowledge',()=>{
 const rows=[row('x','<ru>'+('A silver key. '.repeat(2000))+'</ru><en>Silver key.</en>')];
 const memory={facts:[fact('p','x','silver key','A silver key was promised to Raven.',{category:'obligation',knows:['Raven']}),fact('bad','x','missing quote','A silver key concealed a sapphire.')],entities:[]};
 const f=buildAstralFocus(rows,'The silver key?',memory);assert.equal(f.diagnostics.factHints,0);assert(f.query.length<=3000);
});
