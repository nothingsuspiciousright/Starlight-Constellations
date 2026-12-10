import test from 'node:test';
import assert from 'node:assert/strict';
import {sse} from '../lib/provider-sse.js';

const encoder=new TextEncoder();
function stream(text,step=1){
 const bytes=encoder.encode(text);
 return new ReadableStream({start(c){for(let i=0;i<bytes.length;i+=step)c.enqueue(bytes.slice(i,i+step));c.close()}});
}
async function collect(body){const out=[];for await(const frame of sse(body))out.push(frame);return out}
test('isolated SSE framing preserves UTF-8 and multiline data across byte boundaries',async()=>{
 const source=': keepalive\r\nid: 7\r\ndata: Привет 🌟\r\ndata: мир\r\n\r\ndata: [DONE]\n\n';
 for(const step of [1,2,3,7,64])assert.deepEqual(await collect(stream(source,step)),['Привет 🌟\nмир','[DONE]']);
});
test('isolated SSE framing preserves CR-only and final unterminated legacy frame',async()=>{
 assert.deepEqual(await collect(stream('data: first\r\rdata: second')),['first','second']);
});
test('isolated SSE framing cancels and unlocks the source on consumer exit',async()=>{
 let cancelled=false;
 const body=new ReadableStream({start(c){c.enqueue(encoder.encode('data: first\n\n'))},cancel(){cancelled=true}});
 for await(const frame of sse(body)){assert.equal(frame,'first');break}
 assert.equal(cancelled,true);assert.equal(body.locked,false);
});
test('isolated SSE framing rejects oversized frames and releases the source',async()=>{
 const body=stream('data: '+'x'.repeat(4*1024*1024+1)+'\n\n',1024*1024);
 await assert.rejects(collect(body),/Provider SSE frame too large/);assert.equal(body.locked,false);
});
