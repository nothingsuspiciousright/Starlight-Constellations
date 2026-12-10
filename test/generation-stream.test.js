import test from 'node:test';
import assert from 'node:assert/strict';
import {generationEvents} from '../public/generation-stream.js';
const enc=new TextEncoder();
const fixture=[{type:'delta',text:'Привет 🌟'},{type:'saved',story:'fixture',revision:2}];
function body(text,step){const bytes=enc.encode(text);return new ReadableStream({start(c){for(let i=0;i<bytes.length;i+=step)c.enqueue(bytes.slice(i,i+step));c.close()}})}
async function collect(b){const out=[];for await(const event of generationEvents(b))out.push(event);return out}
test('fragmented UTF-8 and multiple local events',async()=>{for(const step of [1,2,7,4096])assert.deepEqual(await collect(body(fixture.map(JSON.stringify).join('\n')+'\n',step)),fixture)});
test('final line without newline remains readable',async()=>assert.deepEqual(await collect(body(JSON.stringify(fixture[0]),1)),[fixture[0]]));
test('malformed JSON rejects and releases lock',async()=>{const b=body('{bad}\n',2);await assert.rejects(collect(b),SyntaxError);assert.equal(b.locked,false)});
test('consumer exits early and cancels upstream',async()=>{let cancelled=false;const b=new ReadableStream({start(c){c.enqueue(enc.encode(JSON.stringify(fixture[0])+'\n'))},cancel(){cancelled=true}});for await(const event of generationEvents(b)){assert.deepEqual(event,fixture[0]);break}assert.equal(cancelled,true);assert.equal(b.locked,false)});
test('saved and error event order is preserved',async()=>{const events=[fixture[1],{type:'error',message:'Fixture error',recoverable:true}];assert.deepEqual(await collect(body(events.map(JSON.stringify).join('\n'),4)),events)});
