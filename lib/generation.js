import {LibraryError} from './library-store.js';
const fail=(s,status=400)=>{throw new LibraryError(s,status)};
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function connection(body){
 if(!body||typeof body!=='object')fail('Connection required');
 let url;try{url=new URL(body.endpoint)}catch{fail('Invalid endpoint')}
 if(url.username||url.password||url.search||url.hash||!(url.protocol==='https:'||url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname)))fail('Use HTTPS or local HTTP; no credentials in URL');
 const path=url.pathname.replace(/\/+$/,'');url.pathname=path.endsWith('/chat/completions')?path:path+'/chat/completions';
 if(typeof body.model!=='string'||!body.model.trim()||body.model.length>200)fail('Model required');
 if(typeof body.key!=='string'||body.key.length>8192||/[\r\n]/.test(body.key))fail('Invalid API key');
 if(!body.key&&!body.keyless)fail('API key required or explicitly select keyless server');
 const params={};for(const [k,min,max] of [['temperature',0,2],['top_p',0,1],['frequency_penalty',-2,2],['presence_penalty',-2,2]])if(body[k]!==undefined&&body[k]!==''){if(!finite(body[k],min,max))fail('Invalid '+k);params[k]=body[k]}
 if(body.reasoning&&['low','medium','high'].includes(body.reasoning))params.reasoning_effort=body.reasoning;
 return {url,model:body.model.trim(),key:body.key,params,stream:body.stream!==false,media:body.media===true,usage:body.usage===true};
}
function usageOf(v){if(!v||typeof v!=='object')return null;const out={};for(const k of ['prompt_tokens','completion_tokens','total_tokens'])if(Number.isSafeInteger(v[k])&&v[k]>=0)out[k]=v[k];const cached=v.prompt_tokens_details?.cached_tokens;if(Number.isSafeInteger(cached)&&cached>=0)out.cached_tokens=cached;return Object.keys(out).length?out:null}
export async function* sse(body){
 const reader=body.getReader(),decoder=new TextDecoder();let buf='',data=[],frameSize=0;
 function line(s){if(s===''){const result=data.length?data.join('\n'):null;data=[];frameSize=0;return result}if(s.startsWith('data:')){frameSize+=s.length;if(frameSize>4*1024*1024)fail('Provider SSE frame too large',502);data.push(s.slice(5).replace(/^ /,''))}return null}
 try{for(;;){const {done,value}=await reader.read();buf+=done?decoder.decode():decoder.decode(value,{stream:true});if(buf.length>4*1024*1024)fail('Provider SSE frame too large',502);let n;while((n=buf.indexOf('\n'))>=0){const result=line(buf.slice(0,n).replace(/\r$/,''));buf=buf.slice(n+1);if(result!==null)yield result}if(done){if(buf){const result=line(buf.replace(/\r$/,''));if(result!==null)yield result}const result=line('');if(result!==null)yield result;break}}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
export async function requestCompletion(config,messages,maxTokens,signal,emit,fetcher=fetch){
 const payload={model:config.model,messages,max_tokens:maxTokens,stream:config.stream,...config.params};if(config.stream&&config.usage)payload.stream_options={include_usage:true};
 const headers={'Content-Type':'application/json','Accept':config.stream?'text/event-stream':'application/json'};if(config.key)headers.Authorization='Bearer '+config.key;
 let response;try{response=await fetcher(config.url,{method:'POST',headers,body:JSON.stringify(payload),redirect:'error',signal})}catch(e){if(signal.aborted)throw e;fail('Connection failed (network, TLS or redirect)',502)}
 if(!response.ok){await response.body?.cancel().catch(()=>{});fail('Provider HTTP '+response.status,502)}
 let content='',reasoning='',usage=null,model=config.model,finish=null,done=false;
 function consume(v){
  if(v.error)fail('Provider returned an error',502);
  if(typeof v.model==='string')model=v.model.slice(0,200);
  usage=usageOf(v.usage)||usage;
  const c=v.choices?.[0],d=c?.delta??c?.message??{};
  if(c?.finish_reason)finish=c.finish_reason;
  if(typeof d.content==='string'){content+=d.content;emit({type:'delta',text:d.content})}
  if(typeof d.reasoning_content==='string')reasoning+=d.reasoning_content;
  if(content.length+reasoning.length>2000000)fail('Provider output limit',502);
 }
 if(config.stream){
  if(!response.body||!response.headers.get('content-type')?.includes('text/event-stream')){await response.body?.cancel();fail('Expected SSE response; disable streaming for this provider',502)}
  for await(const data of sse(response.body)){if(signal.aborted)throw signal.reason;if(data==='[DONE]'){done=true;break}let v;try{v=JSON.parse(data)}catch{fail('Invalid provider SSE JSON',502)}consume(v)}
  if(!done&&!finish)fail('Stream ended before completion',502);
 }else{
  const reader=response.body?.getReader();if(!reader)fail('Empty provider response',502);
  let length=0;const chunks=[];try{for(;;){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>8*1024*1024)fail('Provider response too large',502);chunks.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  let v;try{v=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{fail('Invalid provider JSON',502)}consume(v);
 }
 if(!content.trim())fail('Provider returned no narrative text',502);
 if(finish==='content_filter'||finish==='tool_calls'||finish==='function_call')fail('Provider ended with '+finish,502);
 return {text:content,reasoning,model,usage,finish:finish??'done'};
}
export function createGeneration(narrative,spectrum,identity,fetcher=fetch){
 let running=false;
 return async function generate(body,signal,emit){
  if(running)fail('A generation is already running',409);running=true;
  try{
   const config=connection(body.connection),mode=body.mode??'send';
   if(!['send','regenerate','continue'].includes(mode))fail('Invalid generation mode');
   const snap=await narrative.snapshot(body.story);if(snap.revision!==body.revision)fail('Story changed; reopen',409);
   const draft=typeof body.draft==='string'?body.draft:'';
   if(mode==='send'&&!draft.trim())fail('Write a message first');
   const preview=await spectrum.preview({story:snap.id,revision:snap.revision,draft:mode==='send'?draft:mode==='continue'?'Continue the last assistant reply directly, without repeating it.':'',generationMode:mode});
   if(signal.aborted)throw signal.reason;
   if(preview.blocked)fail('Prompt Inspector: resolve compiler warnings before generating',422);
   const messages=preview.messages.map(m=>({...m}));
   let mediaCount=0;
   if(config.media&&body.allowMedia===true){
    const hashes=snap.identity?.media??[];if(hashes.length>4)fail('Select up to four images for a request');
    const parts=[];let bytes=0;
    for(const h of hashes){const a=await identity.asset(h);bytes+=a.bytes.length;if(bytes>8*1024*1024)fail('Inline media exceeds 8 MiB');parts.push({type:'image_url',image_url:{url:'data:'+a.type+';base64,'+a.bytes.toString('base64')}})}
    if(parts.length){const target=messages.findLast(m=>m.role==='user');if(!target)fail('Inline media requires a user message');target.content=[{type:'text',text:target.content},...parts];mediaCount=parts.length}
   }
   if((await narrative.snapshot(snap.id)).revision!==snap.revision)fail('Story changed before sending',409);
   if(signal.aborted)throw signal.reason;
   emit({type:'request',model:config.model,estimated:preview.budget.estimated,mediaCount});
   const result=await requestCompletion(config,messages,preview.settings.output,signal,emit,fetcher);
   if(signal.aborted)throw signal.reason;
   const saved=await narrative.commitGeneration(snap.id,{revision:snap.revision,mode,draft,result});
   emit({type:'saved',story:saved.id,revision:saved.revision,model:result.model,usage:result.usage,finish:result.finish});
   return saved;
  }finally{running=false}
 };
}
