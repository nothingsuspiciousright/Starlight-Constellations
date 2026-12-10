import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createExpressHttpServer} from '../lib/express-server.js';
import {createLocalDataRouter} from '../lib/local-data-router.js';

test('separate data routes preserve local guard, method checks and fallback',async()=>{
 let running=0,reads=0;
 const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))};
 const tracked=handler=>(req,res,next)=>{running++;(async()=>{try{await handler(req,res)}finally{running--}})().catch(next)};
 const router=createLocalDataRouter({json,tracked,quickReplies:{get:async()=>{reads++;return {items:[]}},save:async value=>value},luminance:{list:async query=>query},identity:{},library:{},narrative:{}});
 const server=createExpressHttpServer((req,res)=>json(res,404,{fallback:true}),app=>{
  app.use((req,res,next)=>{if(req.headers['x-fixture-session']!=='ok')return json(res,409,{stale:true});next()});app.use(router);
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port,headers={'x-fixture-session':'ok','x-starlight-import':'1'};
 try{
  let r=await fetch(base+'/api/quick-replies');assert.equal(r.status,409);assert.equal(reads,0);
  r=await fetch(base+'/api/quick-replies',{headers:{'x-fixture-session':'ok'}});assert.equal(r.status,403);assert.equal(reads,0);
  r=await fetch(base+'/api/quick-replies',{headers});assert.equal(r.status,200);assert.deepEqual(await r.json(),{items:[]});assert.equal(reads,1);
  r=await fetch(base+'/api/quick-replies',{method:'POST',headers:{...headers,Origin:base,'Content-Type':'application/json'},body:JSON.stringify({items:['fixture']})});assert.equal(r.status,200);assert.deepEqual(await r.json(),{items:['fixture']});
  r=await fetch(base+'/api/quick-replies',{method:'POST',headers:{...headers,Origin:'http://example.invalid','Content-Type':'application/json'},body:'{}'});assert.equal(r.status,403);
  r=await fetch(base+'/api/luminance?limit=2',{headers});assert.deepEqual(await r.json(),{limit:'2'});
  r=await fetch(base+'/api/quick-replies/',{headers});assert.equal(r.status,404);assert.deepEqual(await r.json(),{fallback:true});
  assert.equal(running,0);
 }finally{await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()))}
});
