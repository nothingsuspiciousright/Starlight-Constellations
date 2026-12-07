import test from 'node:test';
import assert from 'node:assert/strict';
import {entryView,patchEntry,splitKeys,loreEntries,packEntries} from '../public/lore-core.js';
import {activateLore,normalizeSettings,compile,defaultPreset} from '../lib/spectrum-core.js';
test('World Info untouched metadata and dialect survive edit and pack',()=>{
 const raw={uid:17,key:['moon'],keysecondary:['night'],content:'Lore',future:{x:1},scanDepth:null,extensions:{custom:true}};
 const p={entries:{17:raw},unknownBookField:42};
 assert.deepEqual(packEntries(p,loreEntries(p)),p);
 assert.deepEqual(patchEntry(raw,{content:'New'}),{...raw,content:'New'});
 assert.deepEqual(splitKeys('moon, /a{1,3}/gi, /[a,b]/, night'),['moon','/a{1,3}/gi','/[a,b]/','night']);
 assert.equal(entryView({keys:['x'],enabled:false,insertion_order:7}).disable,true);
});
test('lore depth override and local recursion retain distinct trace',()=>{
 const settings=normalizeSettings({scanDepth:1,loreRecursive:true,loreRecursionSteps:3});
 const books=[{id:'x',entries:{0:{key:['old'],scanDepth:2,content:'silver key'},1:{key:['silver key'],content:'second lore',delayUntilRecursion:1},2:{key:['old'],scanDepth:1,content:'not active'}}}];
 const w=new Set(),r=activateLore(books,[{content:'old'},{content:'now'}],settings,'seed',w);
 assert.equal(w.size,0);assert.equal(r.active.length,2);assert.equal(r.trace[1].reason,'recursion 1');
});
test('advanced unsupported state is explicit, never silently active',()=>{
 const w=new Set(),r=activateLore([{id:'x',entries:{0:{constant:true,content:'secret',vectorized:true}}}],[],normalizeSettings({}),'seed',w);
 assert.equal(r.active.length,0);assert.match([...w][0],/vectorized/);
});
test('new example and note anchors and outlet compile',()=>{
 const preset=defaultPreset();preset.prompts[0].content='Outlet {{outlet::test}}';preset.prompts[0].marker=false;
 const entries=Object.fromEntries([[5,'before example'],[6,'after example'],[2,'before note'],[3,'after note'],[7,'outlet lore']].map(([position,content],i)=>[i,{constant:true,content,position,outletName:position===7?'test':''}]));
 const p=compile({preset,rows:[{mes:'History'}],books:[{id:'b',entries}],settings:{note:{enabled:true,text:'note',depth:0,frequency:1}}});
 assert.equal(p.blocked,false,p.warnings.join('; '));assert(p.messages.some(x=>x.content==='Outlet outlet lore'));assert.deepEqual(p.messages.slice(-3).map(x=>x.content),['before note','note','after note']);
 assert(p.messages.some(x=>x.content==='before example'));assert(p.messages.some(x=>x.content==='after example'));
});

test('sticky, cooldown and delay use original message clock, preview is pure',()=>{
 const books=[{id:'b',entries:{0:{key:['moon'],content:'Lore',sticky:4,cooldown:3},1:{constant:true,content:'Later',delay:8}}}];
 const run=(clock,history,effects=[])=>activateLore(books,history,{...normalizeSettings({}),loreClock:clock,loreEffects:effects},'seed',new Set());
 const a=run(2,[{content:'moon'}]);assert.equal(a.active.length,1);assert.equal(a.nextEffects[0].phase,'sticky');
 const b=run(4,[],a.nextEffects);assert.equal(b.active[0].rec.reason,'sticky · 2 message(s)');assert.equal(b.nextEffects.length,0);
 const c=run(6,[],b.effects);assert.equal(c.active.length,0);assert.equal(c.effects[0].phase,'cooldown');assert.deepEqual(run(6,[],b.effects),c);
 assert.equal(run(8,[{content:'moon'}],c.effects).active.length,1);
 assert.equal(run(9,[{content:'moon'}],c.effects).active.length,2);
 assert.equal(a.nextEffects[0].end,6);
});
test('groups score, override and weighted choices are deterministic and mutually exclusive',()=>{
 const entries={0:{key:['moon'],group:'g',content:'one',groupWeight:0},1:{key:['moon','star'],group:'g',content:'two',groupWeight:100},2:{key:['moon'],group:'h',content:'three',groupOverride:true},3:{key:['moon'],group:'h',content:'four',order:999}};
 const run=()=>activateLore([{id:'b',entries}], [{content:'moon star'}],normalizeSettings({loreGroupScoring:true}),'seed',new Set());
 const a=run();assert.deepEqual(a,run());assert.deepEqual(a.active.map(x=>x.content).sort(),['three','two']);
});
test('filename and tag filters use exact mapped identity; unresolved mappings block',()=>{
 const books=[{id:'b',entries:{0:{constant:true,content:'Lore',characterFilter:{names:['A.png'],tags:['tag1']}}}}];
 const w=new Set(),a=activateLore(books,[],normalizeSettings({}),'seed',w);assert.equal(a.active.length,0);assert.equal(w.size,1);
 const b=activateLore(books,[],{...normalizeSettings({}),loreCharacter:{filename:'A.png',tagIds:['tag1']}},'seed',new Set());assert.equal(b.active.length,1);
 const c=activateLore(books,[],{...normalizeSettings({}),loreCharacter:{filename:'B.png',tagIds:['tag1']}},'seed',new Set());assert.equal(c.active.length,0);
});
test('unknown tag mapping is not treated as an empty tag set',()=>{const books=[{id:'b',entries:{0:{constant:true,content:'Lore',characterFilter:{tags:['x'],isExclude:true}}}}],w=new Set();assert.equal(activateLore(books,[],{...normalizeSettings({}),loreCharacter:{filename:'A.png',tagIds:null}},'seed',w).active.length,0);assert.equal(w.size,1);assert.equal(activateLore(books,[],{...normalizeSettings({}),loreCharacter:{filename:'A.png',tagIds:[]}},'seed',new Set()).active.length,1)});

 test('embedded character-card snake_case fields project and edit losslessly',()=>{
 const raw={id:7,keys:['moon'],secondary_keys:['night'],enabled:true,content:'Lore',insertion_order:4,position:'after_char',extensions:{position:4,scan_depth:2,group_weight:42,group_override:true,match_scenario:true,ignore_budget:true,prevent_recursion:true,custom:{keep:1}}};
 const v=entryView(raw);assert.equal(v.scanDepth,2);assert.equal(v.groupWeight,42);assert.equal(v.groupOverride,true);assert.equal(v.matchScenario,true);assert.equal(v.ignoreBudget,true);assert.equal(v.preventRecursion,true);assert.equal(v.selective,false);assert.equal(v.position,4);
 const patched=patchEntry(raw,{scanDepth:3,groupWeight:17,position:0});assert.equal(patched.extensions.scan_depth,3);assert.equal(patched.extensions.group_weight,17);assert.equal(patched.position,'before_char');assert.equal(patched.extensions.position,0);assert.deepEqual(patched.extensions.custom,{keep:1});assert.equal(raw.extensions.scan_depth,2);assert.equal(entryView(patched).scanDepth,3);
 const run=activateLore([{id:'embedded',entries:[raw]}],[{content:'moon'},{content:'now'}],normalizeSettings({scanDepth:1,loreBudget:0}),'seed',new Set());assert.equal(run.active.length,1);assert.equal(run.active[0].pos,'depth');
 });
