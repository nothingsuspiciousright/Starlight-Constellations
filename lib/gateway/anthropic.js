// Anthropic protocol-specific request and response adapter.
import {fail,providerOutcome,sse,providerFailure} from './transport.js';
import {safeReferences} from '../../public/provider-options.js';
import {convertNative} from './native.js';
import {omitNativeClaudeThoughts} from '../../public/reasoning-capabilities.js';
export function buildPayload(c,messages,max){
 const {system,turns}=convertNative(c,messages);
  if(c.params.reasoning_effort)fail('Reasoning effort not mapped on native routes; use provider default',422);
 if(c.params.frequency_penalty!==undefined||c.params.presence_penalty!==undefined)fail('Anthropic does not support these penalties',422);
 return {model:c.model,max_tokens:max,stream:c.stream,messages:turns,...(c.thinkingOff==='anthropic-disabled'?{thinking:{type:'disabled'}}:c.saveReasoning===false&&omitNativeClaudeThoughts(c.model,c.protocol,c.url)?{thinking:{type:'adaptive',display:'omitted'}}:{}),...(c.webSearch?{tools:[{type:'web_search_20250305',name:'web_search',max_uses:3}]}:{}),...(system.length?{system:system.join('\n\n')} :{}),...('temperature'in c.params?{temperature:c.params.temperature}:{}),...('top_p'in c.params?{top_p:c.params.top_p}:{})};
}

export async function complete(c,payload,signal,emit,fetcher=fetch,onUsage=()=>{}){
 const gem=false,headers={'Content-Type':'application/json','Accept':c.stream?'text/event-stream':'application/json'};
 if(c.key){headers.Authorization='Bearer '+c.key;headers[gem?'x-goog-api-key':'x-api-key']=c.key}if(!gem)headers['anthropic-version']='2023-06-01';
 let res;try{res=await fetcher(c.url,{method:'POST',headers,body:JSON.stringify(payload),redirect:'error',signal})}catch(e){if(signal.aborted)throw e;fail('Connection failed (network, TLS or redirect)',502)}
 if(!res.ok)await providerFailure(res,c);
 let text='',reasoning='',finish=null,usage={},model=c.model,reportedModel='missing',done=false,references=[];
 function cite(citation){if(c.webSearch&&citation?.type==='web_search_result_location')references=safeReferences([...references,{url:citation.url,title:citation.title}])}
 function put(s,thought=false){if(typeof s!=='string')return;if(thought){if(c.saveReasoning!==false)reasoning+=s}else{text+=s;emit({type:'delta',text:s})}if(text.length+reasoning.length>2000000)fail('Provider output limit',502)}

 function consume(v){
  if(!v||typeof v!=='object'||Array.isArray(v))fail('Invalid provider response object',502);
   const msg=v.message??v;if(msg.model){model=String(msg.model).slice(0,200);reportedModel=msg.model===c.model?'same':'different'}
   for(const u of [msg.usage,v.usage])if(u){for(const [k,n] of [['prompt_tokens',u.input_tokens],['completion_tokens',u.output_tokens],['cached_tokens',u.cache_read_input_tokens],['cache_creation_tokens',u.cache_creation_input_tokens]])if(Number.isSafeInteger(n)&&n>=0)usage[k]=n}
   if(Object.keys(usage).length)onUsage({...usage});
   if(v.error||v.type==='error')fail('Provider returned an error',502);
   for(const b of (Array.isArray(msg.content)?msg.content:[])){if(b.type==='tool_use'||b.type==='server_tool_use'&&(!c.webSearch||b.name!=='web_search'))fail('Tool calls unsupported',502);for(const q of Array.isArray(b.citations)?b.citations:[])cite(q);put(b.type==='thinking'?b.thinking:b.text,b.type==='thinking')}
   if(v.type==='content_block_start'){const b=v.content_block;if(b?.type==='tool_use'||b?.type==='server_tool_use'&&(!c.webSearch||b.name!=='web_search'))fail('Tool calls unsupported',502);for(const q of Array.isArray(b?.citations)?b.citations:[])cite(q);put(b?.type==='thinking'?b.thinking:b?.text,b?.type==='thinking')}
   if(v.type==='content_block_delta'){const d=v.delta;if(d?.type==='citations_delta')cite(d.citation);put(d?.type==='thinking_delta'?d.thinking:d?.text,d?.type==='thinking_delta')}
   if(v.delta?.stop_reason||msg.stop_reason)finish=v.delta?.stop_reason||msg.stop_reason;if(v.type==='message_stop')done=true;
 }
 if(c.stream){if(!res.headers.get('content-type')?.includes('text/event-stream')||!res.body){await res.body?.cancel();fail('Expected SSE response',502)}for await(const frame of sse(res.body)){if(signal.aborted)throw signal.reason;if(frame==='[DONE]'){done=true;break}let v;try{v=JSON.parse(frame)}catch{fail('Invalid provider SSE JSON',502)}consume(v)}if(!done&&!finish)fail('Stream ended before completion',502)}
 else{const rd=res.body?.getReader();if(!rd)fail('Empty response',502);const chunks=[];let size=0;try{for(;;){const {done,value}=await rd.read();if(done)break;size+=value.byteLength;if(size>8*1024*1024)fail('Provider output limit',502);chunks.push(Buffer.from(value))}}finally{await rd.cancel().catch(()=>{});rd.releaseLock()}let v;try{v=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{fail('Invalid provider JSON',502)}consume(v)}
 signal.throwIfAborted();
 if(['SAFETY','RECITATION','BLOCKLIST','PROHIBITED_CONTENT','SPII','refusal'].includes(finish))providerOutcome('Provider did not finish normally: '+finish,'provider_block');
 if(finish&&!['STOP','MAX_TOKENS','end_turn','max_tokens','stop_sequence','stop'].includes(finish))fail('Provider did not finish normally: '+finish,502);
 if(!text.trim())providerOutcome('Provider did not finish normally: '+(finish??'empty'),'empty_response');
 return {text,reasoning,model,reportedModel,usage:Object.keys(usage).length?usage:null,finish:finish??'done',references};
}