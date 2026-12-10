// Gemini protocol-specific request and response adapter.
import {fail,providerOutcome,sse,providerFailure} from './transport.js';
import {safeReferences} from '../../public/provider-options.js';
import {convertNative} from './native.js';
import {geminiSafetySettings} from '../../public/gemini-safety.js';
import {gemini4} from '../../public/reasoning-capabilities.js';
export function buildPayload(c,messages,max){
 const {system,turns}=convertNative(c,messages);
 const generationConfig={maxOutputTokens:max,...c.geminiOptions};for(const [a,b] of [['temperature','temperature'],['top_p','topP'],['frequency_penalty','frequencyPenalty'],['presence_penalty','presencePenalty']])if(c.params[a]!==undefined)generationConfig[b]=c.params[a];
  if(c.params.reasoning_effort){if(!gemini4(c.model)?.levels.includes(c.params.reasoning_effort))fail('Unsupported Gemini thinking level; choose Auto',422);generationConfig.thinkingConfig={thinkingLevel:c.params.reasoning_effort}}
  if(c.thinkingOff==='gemini-budget-zero')generationConfig.thinkingConfig={thinkingBudget:0};
  if(c.requestReasoning&&!c.thinkingOff)generationConfig.thinkingConfig={...generationConfig.thinkingConfig,includeThoughts:true};
  if(c.imageQuality&&turns.some(t=>t.parts.some(p=>p.inlineData)))generationConfig.mediaResolution='MEDIA_RESOLUTION_'+c.imageQuality.toUpperCase();
  const safetySettings=geminiSafetySettings(c.geminiSafety);
  return {contents:turns,generationConfig,safetySettings,...(system.length?{systemInstruction:{parts:system.map(text=>({text}))}}:{})};
}
export async function complete(c,payload,signal,emit,fetcher=fetch,onUsage=()=>{}){
 const gem=true,headers={'Content-Type':'application/json','Accept':c.stream?'text/event-stream':'application/json'};
 if(c.key){headers.Authorization='Bearer '+c.key;headers[gem?'x-goog-api-key':'x-api-key']=c.key}if(!gem)headers['anthropic-version']='2023-06-01';
 let res;try{res=await fetcher(c.url,{method:'POST',headers,body:JSON.stringify(payload),redirect:'error',signal})}catch(e){if(signal.aborted)throw e;fail('Connection failed (network, TLS or redirect)',502)}
 if(!res.ok)await providerFailure(res,c);
 let text='',reasoning='',finish=null,usage={},model=c.model,reportedModel='missing',done=false,references=[];
 function cite(citation){if(c.webSearch&&citation?.type==='web_search_result_location')references=safeReferences([...references,{url:citation.url,title:citation.title}])}
 function put(s,thought=false){if(typeof s!=='string')return;if(thought){if(c.saveReasoning!==false)reasoning+=s}else{text+=s;emit({type:'delta',text:s})}if(text.length+reasoning.length>2000000)fail('Provider output limit',502)}

 function consume(v){
  if(!v||typeof v!=='object'||Array.isArray(v))fail('Invalid provider response object',502);
   const u=v.usageMetadata??{};for(const [k,n] of [['prompt_tokens',u.promptTokenCount],['completion_tokens',u.candidatesTokenCount],['total_tokens',u.totalTokenCount],['cached_tokens',u.cachedContentTokenCount],['reasoning_tokens',u.thoughtsTokenCount],['tool_input_tokens',u.toolUsePromptTokenCount]])if(Number.isSafeInteger(n)&&n>=0)usage[k]=n;
   if(Object.keys(usage).length)onUsage({...usage});
   if(v.error||v.type==='error')fail('Provider returned an error',502);
   if(v.promptFeedback?.blockReason)providerOutcome('Provider blocked request','provider_block');
   const candidate=v.candidates?.[0];for(const part of candidate?.content?.parts??[]){if(part.functionCall)fail('Tool calls unsupported',502);put(part.text,part.thought===true)}
   if(candidate?.finishReason)finish=candidate.finishReason;if(v.modelVersion){model=String(v.modelVersion).slice(0,200);reportedModel=v.modelVersion===c.model?'same':'different'}

 }
 if(c.stream){if(!res.headers.get('content-type')?.includes('text/event-stream')||!res.body){await res.body?.cancel();fail('Expected SSE response',502)}for await(const frame of sse(res.body)){if(signal.aborted)throw signal.reason;if(frame==='[DONE]'){done=true;break}let v;try{v=JSON.parse(frame)}catch{fail('Invalid provider SSE JSON',502)}consume(v)}if(!done&&!finish)fail('Stream ended before completion',502)}
 else{const rd=res.body?.getReader();if(!rd)fail('Empty response',502);const chunks=[];let size=0;try{for(;;){const {done,value}=await rd.read();if(done)break;size+=value.byteLength;if(size>8*1024*1024)fail('Provider output limit',502);chunks.push(Buffer.from(value))}}finally{await rd.cancel().catch(()=>{});rd.releaseLock()}let v;try{v=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{fail('Invalid provider JSON',502)}consume(v)}
 signal.throwIfAborted();
 if(['SAFETY','RECITATION','BLOCKLIST','PROHIBITED_CONTENT','SPII','refusal'].includes(finish))providerOutcome('Provider did not finish normally: '+finish,'provider_block');
 if(finish&&!['STOP','MAX_TOKENS','end_turn','max_tokens','stop_sequence','stop'].includes(finish))fail('Provider did not finish normally: '+finish,502);
 if(!text.trim())providerOutcome('Provider did not finish normally: '+(finish??'empty'),'empty_response');
 return {text,reasoning,model,reportedModel,usage:Object.keys(usage).length?usage:null,finish:finish??'done',references};
}