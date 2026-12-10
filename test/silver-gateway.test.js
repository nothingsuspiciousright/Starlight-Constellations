import test from 'node:test';
import assert from 'node:assert/strict';
import {providerAdapter,providerBody,requestCompletion} from '../lib/gateway/index.js';
import {requestCompletion as legacyCompletion,sse} from '../lib/generation.js';

const messages=[{role:'system',content:'Scene context'},{role:'user',content:'Hello'}];
const base={model:'fixture',key:'fixture-key',url:new URL('https://example.invalid/api'),params:{temperature:0.8,top_p:0.9},geminiOptions:{},promptPostProcessing:'none',saveReasoning:true,stream:false};
const replies={
 openai:{model:'fixture',choices:[{message:{content:'Hello',reasoning_content:'thought'},finish_reason:'stop'}],usage:{prompt_tokens:4,completion_tokens:2}},
 gemini:{modelVersion:'fixture',candidates:[{content:{parts:[{text:'thought',thought:true},{text:'Hello'}]},finishReason:'STOP'}],usageMetadata:{promptTokenCount:4,candidatesTokenCount:2}},
 anthropic:{model:'fixture',content:[{type:'thinking',thinking:'thought'},{type:'text',text:'Hello'}],stop_reason:'end_turn',usage:{input_tokens:4,output_tokens:2}},
};
const frames={
 openai:[{choices:[{delta:{content:'Hel'}}]},{choices:[{delta:{content:'lo'},finish_reason:'stop'}]}],
 gemini:[{candidates:[{content:{parts:[{text:'Hel'}]}}]},{candidates:[{content:{parts:[{text:'lo'}]},finishReason:'STOP'}]}],
 anthropic:[{type:'content_block_delta',delta:{type:'text_delta',text:'Hel'}},{type:'content_block_delta',delta:{type:'text_delta',text:'lo'}},{type:'message_delta',delta:{stop_reason:'end_turn'}},{type:'message_stop'}],
};
function mock(value,stream=false){
 const wire=[];
 return {wire,fetcher:async(url,options)=>{wire.push({url:String(url),...options});return new Response(stream?value.map(v=>'data: '+JSON.stringify(v)+'\n\n').join(''):JSON.stringify(value),{headers:{'content-type':stream?'text/event-stream':'application/json'}})}};
}
test('legacy generation exports resolve to gateway and unknown protocol fails closed',()=>{
 assert.equal(legacyCompletion,requestCompletion);assert.equal(typeof sse,'function');
 assert.equal(providerAdapter(),providerAdapter('openai'));
 assert.throws(()=>providerAdapter('unknown'),/Unsupported provider protocol/);
});
test('wire builders preserve protocol-specific shapes and do not mutate messages',()=>{
 const original=JSON.stringify(messages);
 const o=providerBody({...base,protocol:'openai'},messages,128);
 assert.deepEqual(o.messages,messages);assert.equal(o.max_tokens,128);
 const g=providerBody({...base,protocol:'gemini'},messages,128);
 assert.equal(g.contents[0].parts[0].text,'Hello');assert.equal(g.systemInstruction.parts[0].text,'Scene context');assert.equal(g.generationConfig.maxOutputTokens,128);
 const a=providerBody({...base,protocol:'anthropic'},messages,128);
 assert.equal(a.system,'Scene context');assert.equal(a.messages[0].content[0].text,'Hello');assert.equal(a.max_tokens,128);
 assert.equal(JSON.stringify(messages),original);
});
for(const protocol of Object.keys(replies)){
 test(protocol+' JSON result, usage and request headers',async()=>{
  const c={...base,protocol},events=[],usage=[],m=mock(replies[protocol]);
  const r=await requestCompletion(c,messages,128,new AbortController().signal,e=>events.push(e),m.fetcher,u=>usage.push(u));
  assert.equal(r.text,'Hello');assert.equal(r.reasoning,'thought');assert.equal(r.reportedModel,'same');
  assert.equal(r.usage.prompt_tokens,4);assert.equal(usage.at(-1).completion_tokens,2);
  assert.deepEqual(events,[{type:'delta',text:'Hello'}]);assert.equal(m.wire.length,1);
  assert.equal(m.wire[0].headers.Authorization,'Bearer fixture-key');assert.equal(m.wire[0].redirect,'error');
  if(protocol==='gemini')assert.equal(m.wire[0].headers['x-goog-api-key'],'fixture-key');
  if(protocol==='anthropic')assert.equal(m.wire[0].headers['anthropic-version'],'2023-06-01');
 });
 test(protocol+' streaming sends distinct chunks and returns complete text',async()=>{
  const c={...base,protocol,stream:true},events=[],m=mock(frames[protocol],true);
  const r=await requestCompletion(c,messages,128,new AbortController().signal,e=>events.push(e),m.fetcher);
  assert.equal(r.text,'Hello');assert.deepEqual(events.map(e=>e.text),['Hel','lo']);
  assert.equal(m.wire[0].headers.Accept,'text/event-stream');
 });
}
test('structured provider outcomes remain errors, with no retry',async()=>{
 for(const [protocol,value,expected] of [
  ['openai',{choices:[{message:{refusal:'Unavailable'},finish_reason:'stop'}]},'structured_refusal'],
  ['gemini',{promptFeedback:{blockReason:'SAFETY'}},'provider_block'],
  ['anthropic',{stop_reason:'refusal',content:[]},'provider_block'],
  ['openai',{choices:[{message:{content:''},finish_reason:'stop'}]},'empty_response'],
 ]){
  const m=mock(value);
  await assert.rejects(requestCompletion({...base,protocol},messages,128,new AbortController().signal,()=>{},m.fetcher),e=>e.providerOutcome===expected);
  assert.equal(m.wire.length,1);
 }
});
test('already aborted request never reaches the provider',async()=>{
 const controller=new AbortController();controller.abort();
 let calls=0;
 await assert.rejects(requestCompletion({...base,protocol:'openai'},messages,128,controller.signal,()=>{},async()=>{calls++;throw Error('Unexpected fetch')}));
 assert.equal(calls,0);
});
