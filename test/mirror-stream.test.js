import test from 'node:test';
import assert from 'node:assert/strict';
import {sse} from '../lib/generation.js';

async function frames(text,chunkSize){
 const bytes=new TextEncoder().encode(text);
 const stream=new ReadableStream({start(controller){
  for(let i=0;i<bytes.length;i+=chunkSize)controller.enqueue(bytes.slice(i,i+chunkSize));
  controller.close();
 }});
 const result=[];for await(const frame of sse(stream))result.push(frame);return result;
}
test('SSE parser preserves UTF-8 and CRLF across chunk boundaries',async()=>{
 const wire=': heartbeat\r\ndata: {"text":"Луна 🌙"}\r\n\r\ndata: [DONE]\r\n\r\n';
 for(const n of [1,2,3,7,64])assert.deepEqual(await frames(wire,n),['{"text":"Луна 🌙"}','[DONE]']);
});
test('SSE parser joins multiple data lines and preserves event order',async()=>{
 const wire='event: message\ndata: first\ndata: second\n\n: ignored\n\ndata: third\n\n';
 for(const n of [1,5,128])assert.deepEqual(await frames(wire,n),['first\nsecond','third']);
});
