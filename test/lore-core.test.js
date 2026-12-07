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
 const w=new Set(),r=activateLore([{id:'x',entries:{0:{constant:true,content:'secret',sticky:2}}}],[],normalizeSettings({}),'seed',w);
 assert.equal(r.active.length,0);assert.match([...w][0],/timed effects/);
});
test('new example and note anchors and outlet compile',()=>{
 const preset=defaultPreset();preset.prompts[0].content='Outlet {{outlet::test}}';preset.prompts[0].marker=false;
 const entries=Object.fromEntries([[5,'before example'],[6,'after example'],[2,'before note'],[3,'after note'],[7,'outlet lore']].map(([position,content],i)=>[i,{constant:true,content,position,outletName:position===7?'test':''}]));
 const p=compile({preset,rows:[{mes:'History'}],books:[{id:'b',entries}],settings:{note:{enabled:true,text:'note',depth:0,frequency:1}}});
 assert.equal(p.blocked,false,p.warnings.join('; '));assert(p.messages.some(x=>x.content==='Outlet outlet lore'));assert.deepEqual(p.messages.slice(-3).map(x=>x.content),['before note','note','after note']);
 assert(p.messages.some(x=>x.content==='before example'));assert(p.messages.some(x=>x.content==='after example'));
});
