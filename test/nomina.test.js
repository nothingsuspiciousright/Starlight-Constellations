import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyMemory,memoryAction,projectMemory} from '../lib/memory-core.js';
import {nominaProjection} from '../lib/nomina.js';
import {inheritStableMemory} from '../lib/stable-memory.js';
const ref=i=>({id:'r'+i,hash:'h'+i});
const rows=[{mes:'<ru>Оминис Мракс вошёл.</ru><en>Ominis Gaunt entered.</en>',_memoryRef:ref(0)},{mes:'<ru>Гарет ответил.</ru><en>Garreth replied.</en>',_memoryRef:ref(1)},{mes:'Tail',_memoryRef:ref(2)}];
const refs=rows.map(x=>x._memoryRef),read=async r=>rows.find(x=>x._memoryRef.id===r.id);
test('canonical names use original Russian spelling, survive a matching fork and never rewrite sources',async()=>{
 let s={...emptyMemory(),mode:'chronicle'};
 s=await memoryAction(s,{type:'nomina-add',en:'Ominis Gaunt',ru:'Оминис Мракс',aliases_ru:['Оминис Гонт'],message:1},refs,read);
 s=await memoryAction(s,{type:'nomina-add',en:'Garreth',ru:'Гарет',aliases_ru:['Гаррет'],message:2},refs,read);
 const p=projectMemory(s,rows);assert(!p.blocked);const block=p.blocks.find(x=>x.source==='memory:nomina');assert(block.content.includes('Оминис Мракс'));assert(block.content.includes('Гаррет'));
 assert.equal(inheritStableMemory(s,refs.slice(0,1)).entities.length,1);
 assert.equal(rows[0].mes,'<ru>Оминис Мракс вошёл.</ru><en>Ominis Gaunt entered.</en>');
 const changed=[{...rows[0],_memoryRef:{id:'r0',hash:'changed'}},...rows.slice(1)];
 assert(!projectMemory(s,changed).blocks.find(x=>x.source==='memory:nomina').content.includes('Оминис Мракс'));
 await assert.rejects(memoryAction(s,{type:'nomina-add',en:'Other',ru:'Оминис Гонт',message:1},refs,read),e=>e.status===422);
});
test('corrected spelling keeps old form as alias and preserves entity ID',async()=>{
 let s={...emptyMemory(),mode:'chronicle'};
 s=await memoryAction(s,{type:'nomina-add',en:'Nathan',ru:'Нэйтан'},refs,read);
 const id=s.entities[0].id;s=await memoryAction(s,{type:'nomina-edit',id,ru:'Нейтан'},refs,read);
 assert.equal(s.entities[0].id,id);assert.deepEqual(s.entities[0].aliases_ru,['Нэйтан']);assert.equal(nominaProjection(s.entities).mappings[0].canonicalRU,'Нейтан');
});
test('ambiguous names do not merge or acquire a preferred mapping',()=>{
 const p=nominaProjection([{id:'a',en:'Nathan',ru:'Нейтан'},{id:'b',en:'Nathan',ru:'Натан'}]);
 assert.equal(p.content,'');assert.equal(p.conflicts.length,1);
});
