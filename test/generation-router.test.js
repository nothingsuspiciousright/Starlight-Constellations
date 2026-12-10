import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createExpressHttpServer} from '../lib/express-server.js';
import {createGenerationRouter} from '../lib/generation-router.js';
import {LibraryError} from '../lib/library-store.js';

async function fixture(generate,run){
 let calls=0;
 const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))};
 const tracked=fn=>(req,res,next)=>{Promise.resolve().then(()=>fn(req,res)).catch(next)};
 const credentials={resolve:async value=>{calls++;return value}};
 const router=createGenerationRouter({json,generate,credentials,tracked});
 const server=createExpressHttpServer((req,res)=>json(res,404,{fallback:true}),app=>app.use(router));
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const post=(path,body,headers={})=>fetch(base+path,{method:'POST',headers:{Origin:base,'Content-Type':'application/json','x-starlight-import':'1',...headers},body:typeof body==='string'?body:JSON.stringify(body)});
 try{await run({base,post,calls:()=>calls})}finally{await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()))}
}
test('local generation router preserves access and JSON validation',async()=>{
 await fixture(async()=>{throw Error('unexpected invocation')},async({base,post,calls})=>{
  assert.equal((await fetch(base+'/api/generate')).status,403);
  assert.equal((await post('/api/generate',{}, {Origin:'http://example.invalid'})).status,403);
  assert.equal((await post('/api/generate','{')).status,400);
  assert.equal((await post('/api/generate',[])).status,400);
  assert.equal((await post('/api/generate/',{})).status,404);
  assert.equal(calls(),0);
 });
});
test('local generation router preserves event order and confirmation',async()=>{
 const events=[{type:'delta',text:'Fixture'},{type:'saved',story:'fixture',revision:2}];
 await fixture(async(body,signal,emit)=>{assert.equal(body.story,'fixture');assert.equal(signal.aborted,false);for(const event of events)emit(event)},async({post,calls})=>{
  const res=await post('/api/generate',{story:'fixture',connection:{}});
  assert.equal(res.status,200);assert.match(res.headers.get('content-type'),/application\/x-ndjson/);
  assert.deepEqual((await res.text()).trim().split('\n').map(JSON.parse),events);assert.equal(calls(),1);
 });
});
test('local generation router preserves preview and streamed errors',async()=>{
 const generate=Object.assign(async()=>{throw new LibraryError('Fixture error',502)},{previewSwipe:async body=>({story:body.story})});
 await fixture(generate,async({post,calls})=>{
  const preview=await post('/api/observatory/preview-swipe',{story:'fixture'});
  assert.deepEqual(await preview.json(),{story:'fixture'});assert.equal(calls(),0);
  const res=await post('/api/generate',{connection:{}});assert.equal(res.status,200);
  const event=JSON.parse(await res.text());assert.equal(event.type,'error');assert.equal(event.message,'Fixture error');assert.equal(calls(),1);
 });
});
