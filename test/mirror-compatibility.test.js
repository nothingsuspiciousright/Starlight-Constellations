import test from 'node:test';
import assert from 'node:assert/strict';
import {compile,macro,defaultPreset} from '../lib/spectrum-core.js';
import {postProcessMessages} from '../lib/prompt-postprocessing.js';
import {connection,requestCompletion} from '../lib/generation.js';
import {requestShape} from '../lib/observatory.js';

const signal=()=>new AbortController().signal;
const config={endpoint:'https://example.invalid/v1',model:'mock-model',key:'fixture-key',stream:true,usage:true};
const event=value=>'data: '+JSON.stringify(value)+'\r\n\r\n';
function streamResponse(wire,size=3){
 const bytes=new TextEncoder().encode(wire);
 return new Response(new ReadableStream({start(c){
  for(let i=0;i<bytes.length;i+=size)c.enqueue(bytes.slice(i,i+size));c.close();
 }}),{headers:{'content-type':'text/event-stream'}});
}
test('Mirror compiler: neutral conditional expansion is repeatable and preserves input',()=>{
 const warnings=new Set(),source='{{if true}}{{upper}}garden{{/upper}}{{else}}unused{{/if}}';
 assert.equal(macro(source,{},warnings,'mirror-neutral'),'GARDEN');
 assert.equal(warnings.size,0);
 const input={preset:defaultPreset(),rows:[{mes:'The garden is quiet.'},{is_user:true,mes:'Open the gate.'}],settings:{context:8192,output:512},seed:'mirror-neutral'};
 const snapshot=structuredClone(input);
 const a=compile(input),b=compile({...input,contextTrace:true});
 const {contextTrace,...rest}=b;
 assert.deepEqual(a,rest);assert.deepEqual(input,snapshot);
 assert.equal(contextTrace.budget.accountingMatches,true);
});
test('Mirror transport: formatting retains each neutral text in order without modifying source',()=>{
 const input=[{role:'system',content:'ALPHA'},{role:'assistant',content:'BRAVO'},{role:'system',content:'CHARLIE'},{role:'user',content:'DELTA'}];
 const original=structuredClone(input);
 for(const mode of ['none','merge','semi','strict','single']){
  const output=postProcessMessages(input,mode,{user:'Reader',char:'Guide'});
  const text=output.map(m=>m.content).join('\n');
  let at=-1;for(const word of ['ALPHA','BRAVO','CHARLIE','DELTA']){
   const next=text.indexOf(word);assert(next>at,mode+': '+word);
   assert.equal(text.indexOf(word,next+word.length),-1);at=next;
  }
 }
 assert.deepEqual(input,original);
});
test('Mirror round trip: exact neutral JSON, fragmented UTF-8, usage and completion',async()=>{
 const messages=[{role:'system',content:'Describe a garden.'},{role:'user',content:'A moonlit path 🌙'}];
 const chunks=[];let calls=0;
 const result=await requestCompletion(connection(config),messages,512,signal(),e=>chunks.push(e.text??''),async(url,o)=>{
  calls++;assert.equal(url.origin,'https://example.invalid');
  assert.equal(o.method,'POST');assert.equal(o.redirect,'error');
  assert.equal(o.headers['Content-Type'],'application/json');
  const body=JSON.parse(o.body);assert.deepEqual(body.messages,messages);
  assert.equal(body.model,'mock-model');assert.equal(body.max_tokens,512);assert.equal(body.stream,true);
  assert.equal(body.stream_options.include_usage,true);
  return streamResponse(event({choices:[{delta:{content:'Лунная '}}]})+event({choices:[{delta:{content:'тропа 🌙'},finish_reason:'stop'}]})+event({choices:[],usage:{prompt_tokens:20,completion_tokens:7,total_tokens:27}})+'data: [DONE]\r\n\r\n');
 });
 assert.equal(calls,1);assert.equal(result.text,'Лунная тропа 🌙');assert.equal(chunks.join(''),result.text);
 assert.equal(result.usage.total_tokens,27);assert.equal(result.finish,'stop');
});
test('Mirror stream: malformed or interrupted events cannot become a completed response',async()=>{
 const invoke=wire=>requestCompletion(connection(config),[{role:'user',content:'Garden'}],512,signal(),()=>{},async()=>streamResponse(wire));
 await assert.rejects(invoke('data: not-json\n\n'),/Invalid provider SSE JSON/);
 await assert.rejects(invoke(event({choices:[{delta:{content:'Partial text'}}]})),/before completion/);
 await assert.rejects(invoke(event({choices:[{delta:{content:'Partial text'},finish_reason:'content_filter'}]})+'data: [DONE]\n\n'),/content_filter/);
});
test('Mirror metadata: counts and numeric parameters do not serialize message bodies',()=>{
 const privateText='PRIVATE_NEUTRAL_FIXTURE';
 const report=requestShape({model:'mock-model',messages:[{role:'user',content:privateText}],stream:true,max_tokens:512},'openai');
 assert.equal(report.roles.user,1);assert.equal(report.parameters.max_tokens,512);
 assert(!JSON.stringify(report).includes(privateText));assert(!JSON.stringify(report).includes('mock-model'));
});
