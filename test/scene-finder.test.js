import test from 'node:test';
import assert from 'node:assert/strict';
import {createSceneFinder} from '../lib/scene-finder.js';
test('page and cursor traverse all matches without materialization',async()=>{
 const stories=Array.from({length:3},(_,i)=>({id:String(i),title:'Story '+i,messages:43,revision:null,lazy:true,updatedAt:'2026-01-0'+(i+1),identity:{character:'a',persona:'b'}}));
 const n={list:async()=>({stories:[...stories],warnings:0}),async *searchRows(s){for(let i=0;i<s.messages;i++)yield {index:i,row:{mes:'Лунный⠀свет '+i,is_user:i%2===0}}}};
 const finder=createSceneFinder(n),page=await finder.page({limit:2,persona:'b'});assert.equal(page.total,3);assert.equal(page.next,2);assert.equal(page.stories.length,2);
 let cursor=null;const all=[];do{const v=await finder.search({query:'ЛУННЫЙ свет',cursor});all.push(...v.hits);cursor=v.next}while(cursor);
 assert.equal(all.length,129);assert.equal(new Set(all.map(x=>x.story+':'+x.index)).size,129);
 const a=await finder.search({query:'свет',role:'user',limit:1});assert.equal(a.hits.length,1);assert.ok(a.next);
 await assert.rejects(finder.search({query:'другая фраза',cursor:a.next}),e=>e.status===409);
});
