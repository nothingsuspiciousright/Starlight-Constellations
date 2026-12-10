import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createExpressHttpServer} from '../lib/express-server.js';

async function local(handler,run){
 const server=createExpressHttpServer(handler);
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 try{await run('http://127.0.0.1:'+server.address().port)}
 finally{await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()))}
}
test('Express boundary preserves unparsed request bytes and URL',async()=>{
 await local(async(req,res)=>{
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  res.writeHead(200,{'Content-Type':'application/json','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify({method:req.method,url:req.url,body:Buffer.concat(chunks).toString('utf8'),type:req.headers['content-type']}));
 },async(url)=>{
  const body=JSON.stringify({text:'Привет 🌟'});
  const r=await fetch(url+'/fixture?x=%2F&x=2',{method:'POST',headers:{'Content-Type':'application/json'},body});
  assert.equal(r.status,200);
  assert.equal(r.headers.get('x-powered-by'),null);
  assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  assert.deepEqual(await r.json(),{method:'POST',url:'/fixture?x=%2F&x=2',body,type:'application/json'});
 });
});
test('Express boundary preserves explicit local status and headers',async()=>{
 await local((req,res)=>{res.writeHead(403,{'Cache-Control':'no-store'});res.end('Localhost only')},async(url)=>{
  const r=await fetch(url);assert.equal(r.status,403);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(await r.text(),'Localhost only');
 });
});
test('Express boundary returns generic local error without leaking exception text',async()=>{
 await local(async()=>{throw Error('private test exception')},async(url)=>{
  const r=await fetch(url);assert.equal(r.status,500);assert.deepEqual(await r.json(),{error:'Local server error'});
 });
});
test('Express boundary preserves local streaming bytes',async()=>{
 await local((req,res)=>{res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8'});res.write('{"type":"fixture"}\n');res.end('{"type":"end"}\n')},async(url)=>{
  const r=await fetch(url);assert.equal(r.headers.get('content-type'),'application/x-ndjson; charset=utf-8');assert.equal(await r.text(),'{"type":"fixture"}\n{"type":"end"}\n');
 });
});
