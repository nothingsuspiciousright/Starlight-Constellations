import test from 'node:test';
import assert from 'node:assert/strict';
import {generationEvents,encodeGenerationEvent} from '../public/generation-stream.js';
const enc=new TextEncoder(), fixture=[{type:'delta',text:'Привет 🌟\nмир'},{type:'saved',story:'fixture',revision:2}];
const body=(text,step=1)=>{const bytes=enc.encode(text);return new ReadableStream({start(c){for(let i=0;i<bytes.length;i+=step)c.enqueue(bytes.slice(i,i+step));c.close()}})};
async function collect(b,type){const out=[];for await(const event of generationEvents(b,type))out.push(event);return out}
test('local SSE and legacy NDJSON produce identical ordered events',async()=>{for(const sse of [true,false])for(const step of [1,2,7,4096])assert.deepEqual(await collect(body(fixture.map(e=>encodeGenerationEvent(e,sse)).join(''),step),sse?'text/event-stream; charset=utf-8':undefined),fixture)});
test('SSE supports comments, multiline data and split CRLF',async()=>{for(const step of [1,3,7])assert.deepEqual(await collect(body(': hello\r\ndata: {"type":\r\ndata: "saved"}\r\n\r\n',step),'text/event-stream'),[{type:'saved'}])});
test('SSE never interprets incomplete final save event as confirmation',async()=>{assert.deepEqual(await collect(body(encodeGenerationEvent(fixture[0],true)+'data: '+JSON.stringify(fixture[1])+'\n'),'text/event-stream'),[fixture[0]])});
test('malformed event rejects and unlocks stream',async()=>{const b=body('data: {bad}\n\n');await assert.rejects(collect(b,'text/event-stream'),SyntaxError);assert.equal(b.locked,false)});
test('consumer cancellation closes source',async()=>{let cancelled=false;const b=new ReadableStream({start(c){c.enqueue(enc.encode(encodeGenerationEvent(fixture[0],true)))},cancel(){cancelled=true}});for await(const event of generationEvents(b,'text/event-stream')){assert.deepEqual(event,fixture[0]);break}assert.equal(cancelled,true);assert.equal(b.locked,false)});
test('local error event remains an error event',async()=>{const e={type:'error',message:'Fixture error',recoverable:true};assert.deepEqual(await collect(body(encodeGenerationEvent(e,true),'text/event-stream'.length),'text/event-stream'),[e])});
