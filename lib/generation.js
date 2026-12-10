import {providerOptions,safeReferences} from '../public/provider-options.js';
import {geminiSafetySettings} from '../public/gemini-safety.js';
import {gemini4,reasoningLevels,officialGemini4,reasoningOffMode,omitNativeClaudeThoughts} from '../public/reasoning-capabilities.js';
import {utilityDefaults} from '../public/utility-prompts.js';
import {resolveModelEndpoint} from './model-catalog.js';
import {LibraryError} from './library-store.js';
import {requestShape,comparisonContext} from './observatory.js';
import {createConsoleTrace} from './console-trace.js';
import {recoverableInterruption} from './recovery-vault.js';
import {normalizePromptMode,postProcessMessages} from './prompt-postprocessing.js';
import {recordModelHealth} from './model-health.js';
import {cognitiveDefinitions,cognitiveReserve,cognitiveCompletion} from './cognitive-tools.js';
const fail=(s,status=400)=>{throw new LibraryError(s,status)};
// Persist only fixed, content-free outcome categories, never provider refusal text.
const providerOutcome=(message,outcome)=>{const error=new LibraryError(message,502);error.providerOutcome=outcome;throw error};
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function connection(body){
 if(!body||typeof body!=='object')fail('Connection required');
 let url;try{url=new URL(body.endpoint)}catch{fail('Invalid endpoint')}
 if(url.username||url.password||url.search||url.hash||!(url.protocol==='https:'||url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname)))fail('Use HTTPS or local HTTP; no credentials in URL');
 const selected=resolveModelEndpoint(body);url=selected.url;const protocol=selected.protocol;
 const path=url.pathname.replace(/\/+$/,'');if(protocol==='openai')url.pathname=path.endsWith('/chat/completions')?path:path+'/chat/completions';else if(protocol==='anthropic')url.pathname=path+'/messages';else {if(!/^[a-zA-Z0-9._-]+$/.test(body.model||''))fail('Invalid Gemini model ID');url.pathname=path+'/models/'+body.model+':'+(body.stream!==false?'streamGenerateContent':'generateContent');if(body.stream!==false)url.searchParams.set('alt','sse')}
 if(typeof body.model!=='string'||!body.model.trim()||body.model.length>200)fail('Model required');
 if(typeof body.key!=='string'||body.key.length>8192||/[\r\n]/.test(body.key))fail('Invalid API key');
 if(!body.key&&!body.keyless)fail('API key required or explicitly select keyless server');
 const params={};for(const [k,min,max] of [['temperature',0,2],['top_p',0,1],['frequency_penalty',-2,2],['presence_penalty',-2,2]])if(body[k]!==undefined&&body[k]!==''){if(!finite(body[k],min,max))fail('Invalid '+k);params[k]=body[k]}
 // SillyTavern Custom requests token probabilities independently of the preset.
 if(protocol==='openai'&&body.requestTokenProbabilities===true){
  params.logprobs=true;
  params.top_logprobs=5;
 }
 const effort=body.reasoning??'',thinkingOff=effort==='off'?reasoningOffMode(body.model,protocol,url):'';
 if(effort==='off'&&!thinkingOff)fail('Reasoning Off is unsupported for this model or route; choose Auto',422);
 if(effort!==''&&effort!=='auto'&&effort!=='off'){
  if(!reasoningLevels(body.model,protocol).includes(effort))fail('Reasoning effort '+effort+' is unsupported for this model or route; choose Auto',422);
  params.reasoning_effort=effort;
 }
 if(officialGemini4(body.model,url)){delete params.temperature;delete params.top_p}
 const noSampling=officialGemini4(body.model,url)||/gemini-3\.[678]-flash|gemini-3\.5-flash-lite/i.test(body.model);
 const geminiOptions={};if(protocol==='gemini'){
  if(!noSampling&&body.top_k!==undefined&&body.top_k!==''){if(!Number.isSafeInteger(body.top_k)||body.top_k<1||body.top_k>2147483647)fail('Invalid Top K');geminiOptions.topK=body.top_k}
  if(body.seed!==undefined&&body.seed!==''){if(!Number.isSafeInteger(body.seed)||body.seed<0||body.seed>2147483647)fail('Invalid Seed');geminiOptions.seed=body.seed}
  if(body.stopSequences!==undefined){if(!Array.isArray(body.stopSequences)||body.stopSequences.length>5||body.stopSequences.some(s=>typeof s!=='string'||!s.length||s.length>256))fail('Invalid Stop Sequences');if(body.stopSequences.length)geminiOptions.stopSequences=[...body.stopSequences]}
  if(noSampling){delete params.temperature;delete params.top_p}
 }
 const options=providerOptions(body.model,protocol),imageQuality=options.imageQuality.includes(body.imageQuality)?body.imageQuality:'',requestReasoning=body.requestReasoning===true&&options.thoughtSummary&&!thinkingOff,webSearch=body.webSearch===true&&options.webSearch;
 if(options.verbosity&&['low','medium','high'].includes(body.verbosity))params.verbosity=body.verbosity;
 return {url,protocol,promptPostProcessing:body.promptPostProcessing==='preset'?'preset':normalizePromptMode(body.promptPostProcessing),adaptSystem:body.adaptSystem===true,model:body.model.trim(),key:body.key,params,imageQuality,requestReasoning,saveReasoning:body.saveReasoning!==false,thinkingOff,webSearch,geminiOptions,geminiSafety:body.geminiSafety,stream:body.stream!==false,media:body.media===true,usage:body.usage===true};
}
// Memory jobs must never inherit optional research or presentation tools from RP profiles.
// Enforce this at the server boundary, including callers that bypass the browser.
export function auxiliaryConnection(body,overrides={}){
 const config=connection({...body,...overrides,requestTokenProbabilities:false,media:false,webSearch:false,requestReasoning:false,saveReasoning:false,verbosity:'',imageQuality:''});
 if(config.promptPostProcessing==='preset')config.promptPostProcessing='none';
 return config;
}
function usageOf(v){if(!v||typeof v!=='object')return null;const out={};for(const k of ['prompt_tokens','completion_tokens','total_tokens'])if(Number.isSafeInteger(v[k])&&v[k]>=0)out[k]=v[k];const cached=v.prompt_tokens_details?.cached_tokens??v.cached_tokens;if(Number.isSafeInteger(cached)&&cached>=0)out.cached_tokens=cached;const reasoning=v.completion_tokens_details?.reasoning_tokens;if(Number.isSafeInteger(reasoning)&&reasoning>=0)out.reasoning_tokens=reasoning;return Object.keys(out).length?out:null}
export async function* sse(body){
 const reader=body.getReader(),decoder=new TextDecoder();let buf='',data=[],frameSize=0,pendingCR=false;
 function line(s){if(s===''){const result=data.length?data.join('\n'):null;data=[];frameSize=0;return result}if(s.startsWith('data:')){frameSize+=s.length;if(frameSize>4*1024*1024)fail('Provider SSE frame too large',502);data.push(s.slice(5).replace(/^ /,''))}return null}
 try{for(;;){const {done,value}=await reader.read();let chunk=done?decoder.decode():decoder.decode(value,{stream:true});if(chunk){if(pendingCR&&chunk.startsWith('\n'))chunk=chunk.slice(1);pendingCR=chunk.endsWith('\r');buf+=chunk.replace(/\r\n?/g,'\n')}if(buf.length>4*1024*1024)fail('Provider SSE frame too large',502);let n;while((n=buf.indexOf('\n'))>=0){const result=line(buf.slice(0,n));buf=buf.slice(n+1);if(result!==null)yield result}if(done){if(buf){const result=line(buf);if(result!==null)yield result}const result=line('');if(result!==null)yield result;break}}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
// Read only a bounded JSON error from the provider. Never send the raw body,
// headers or request payload to the UI; do not retry an unsuccessful request.
async function providerFailure(response,config){
 const status=response.status,reader=response.body?.getReader();let detail='';
 if(reader){
  let timer;const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2500)});
  try{
   const decoder=new TextDecoder(),chunks=[];let bytes=0,complete=false;
   for(;;){const part=await Promise.race([reader.read(),timeout]);if(!part)break;if(part.done){complete=true;break}bytes+=part.value.byteLength;if(bytes>32768)break;chunks.push(decoder.decode(part.value,{stream:true}))}
   if(complete){
    const body=JSON.parse(chunks.join('')+decoder.decode()),err=body?.error??body;
    const value=typeof err==='string'?err:typeof err?.message==='string'?err.message:'';
    const code=typeof err?.code==='string'?err.code:typeof err?.status==='string'?err.status:typeof err?.type==='string'?err.type:'';
    let safe=value.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
    if(config.key)safe=safe.split(config.key).join('[redacted]');
    safe=safe.replace(/(?:Bearer\s+|(?:api[_ -]?key|authorization|token)\s*[:=]\s*["']?)[^\s"',;]+/gi,'[redacted]').replace(/\b(?:sk-[A-Za-z0-9_-]+|AIza[A-Za-z0-9_-]+)\b/g,'[redacted]').replace(/https?:\/\/[^\s"'<>]+/gi,'[url]').replace(/data:[^\s"']+/gi,'[media]');
    // Error codes are constrained identifiers; provider text is only local
    // display, never interpreted as HTML or added to history/observatory.
    detail=[/^[a-zA-Z0-9_.-]{1,80}$/.test(code)&&code!==config.key?code:'',safe.slice(0,480)].filter(Boolean).join(' · ');
   }
  }catch{}finally{clearTimeout(timer);reader.cancel().catch(()=>{});try{reader.releaseLock()}catch{}}
 }
 fail('Provider HTTP '+status+(detail?' · '+detail:' · Provider did not return a readable JSON error'),502);
}
function providerBody(config,messages,maxTokens){
 if(!config.toolWireMessages)messages=postProcessMessages(messages,config.promptPostProcessing,config.promptNames,config.squashBoundaries);
 if(config.protocol&&config.protocol!=='openai')return nativePayload(config,messages,maxTokens);
 const {temperature,presence_penalty,frequency_penalty,top_p,seed,...extra}=config.params;
 const payload={messages,model:config.model,temperature,max_tokens:maxTokens,stream:config.stream,presence_penalty,frequency_penalty,top_p,seed,...extra};if(config.stream&&config.usage)payload.stream_options={include_usage:true};
 if(config.cognitiveOffer){payload.tools=cognitiveDefinitions();payload.tool_choice='auto';payload.parallel_tool_calls=false}
 return payload;
}
export async function requestCompletion(config,messages,maxTokens,signal,emit,fetcher=fetch,onUsage=()=>{}){
 signal.throwIfAborted();
 const payload=providerBody(config,messages,maxTokens);
 if(config.protocol&&config.protocol!=='openai')return nativeCompletion(config,payload,signal,emit,fetcher,onUsage);
 // SillyTavern Custom negotiates streaming via the JSON flag and uses node-fetch's wildcard Accept.
 const headers={'Content-Type':'application/json','Accept':config.customPreset?'*/*':config.stream?'text/event-stream':'application/json'};if(config.key)headers.Authorization='Bearer '+config.key;
 let response;try{response=await fetcher(config.url,{method:'POST',headers,body:JSON.stringify(payload),redirect:'error',signal})}catch(e){if(signal.aborted)throw e;fail('Connection failed (network, TLS or redirect)',502)}
 if(!response.ok)await providerFailure(response,config);
 let content='',reasoning='',usage=null,model=config.model,reportedModel='missing',finish=null,done=false,explicitRefusal=false,toolCalls=null;
 function consume(v){
  if(!v||typeof v!=='object'||Array.isArray(v))fail('Invalid provider response object',502);
  if(typeof v.model==='string'&&v.model){model=v.model.slice(0,200);reportedModel=v.model===config.model?'same':'different'}
  const reported=usageOf(v.usage);if(reported){usage={...usage,...reported};onUsage(usage)}
  if(v.error)fail('Provider returned an error',502);
  const c=v.choices?.[0];
  if(c?.finish_reason)finish=c.finish_reason;
  if(c?.message?.tool_calls!==undefined){if(!config.cognitiveOffer||config.stream)fail('Unexpected tool call',502);toolCalls=c.message.tool_calls}
  if(c?.delta?.tool_calls||c?.message?.function_call||c?.delta?.function_call)fail('Unsupported tool response',502);
  if([c?.delta?.refusal,c?.message?.refusal].some(value=>typeof value==='string'&&value.trim()))explicitRefusal=true;
  // Some Custom bridges provide completion-style text or an empty delta with a full message.
  const chunk=c?.delta?.content??c?.message?.content??c?.text;
  if(!explicitRefusal&&typeof chunk==='string'){content+=chunk;emit({type:'delta',text:chunk})}
  const thought=c?.delta?.reasoning_content??c?.message?.reasoning_content;
  if(config.saveReasoning!==false&&typeof thought==='string')reasoning+=thought;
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
 signal.throwIfAborted();
 if(explicitRefusal)providerOutcome('Provider returned a structured refusal','structured_refusal');
 if(['content_filter','safety','refusal'].includes(String(finish).toLowerCase()))providerOutcome('Provider ended with '+finish,'provider_block');
 if(config.cognitiveOffer&&finish==='tool_calls'&&toolCalls)return {text:content,reasoning,model,reportedModel,usage,finish,toolCalls};
 if(toolCalls)fail('Invalid tool call completion',502);
 if(['tool_calls','function_call','error','cancelled','canceled'].includes(String(finish).toLowerCase()))fail('Provider ended with '+finish,502);
 if(!content.trim())providerOutcome('Provider returned no narrative text','empty_response');
 return {text:content,reasoning,model,reportedModel,usage,finish:finish??'done'};
}
export function createGeneration(narrative,spectrum,identity,fetcher=fetch,observatory=null,consoleWriter=console.log,vault=null){
 let running=false;
 // Pure request preparation is shared with local swipe inspection. No provider,
 // credentials, ledger writes, recovery jobs or story commits in this phase.
 async function prepare(body,signal,trace,stage){
   const config=connection(body.connection),mode=body.mode??'send';
   if(!['send','reply','regenerate','continue','opening'].includes(mode))fail('Invalid generation mode');
   const snap=await narrative.snapshot(body.story);if(snap.revision!==body.revision)fail('Story changed; reopen',409);if(snap.assistant)config.webSearch=false;
   const draft=typeof body.draft==='string'?body.draft:'';
   if(mode==='opening'&&(snap.messages!==0||snap.assistant||!snap.identity?.character))fail('Opening requires an empty character story',409);
   if(mode==='send'&&!draft.trim())fail('Write a message first');
   if(mode==='reply'&&snap.lastRole!=='user')fail('Last message must be a user message',409);
   stage('compiler');const preview=await spectrum.preview({story:snap.id,revision:snap.revision,draft:mode==='send'?draft:mode==='continue'&&snap.assistant?utilityDefaults.continue:'',generationMode:mode,swipe:mode==='regenerate'&&body.swipe===true,protocol:config.protocol,magic:body.magic,macroRuntime:body.macroRuntime,webSearch:config.webSearch,tokenizerModel:config.model,promptPostProcessing:config.promptPostProcessing});
   if(signal.aborted)throw signal.reason;
   if(preview.blocked){
    trace?.log('COMPILER BLOCKED',{warnings:preview.warnings,budget:preview.budget});
    const warnings=(Array.isArray(preview.warnings)?preview.warnings:[]).map(w=>String(w).replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,300)).map(w=>config.key?w.split(config.key).join('[redacted]'):w);
    const reasons=warnings.slice(0,10);if(warnings.length>10)reasons.push('+'+(warnings.length-10)+' more in Prompt Inspector');
    const budget=preview.budget??{};
    if(!reasons.length&&Number.isFinite(budget.mandatory)&&Number.isFinite(budget.available)&&budget.mandatory>budget.available)reasons.push('Mandatory layers exceed context budget ('+budget.mandatory+' / '+budget.available+' tokens)');
    if(!reasons.length)reasons.push('No safe prompt could be assembled; inspect the context budget and history markers');
    fail('Prompt Inspector · '+reasons.join(' · '),422)
   }
   stage('prepare request');
   if(config.protocol==='openai'&&preview.transport?.sampling){
    const {seed,...sampling}=preview.transport.sampling;
    const options={...body.connection};
    for(const [key,value] of Object.entries(sampling))if(options[key]==null||options[key]==='')options[key]=value;
    config.params=connection(options).params;
    if(seed!==undefined)config.params.seed=seed;
   }
   config.customPreset=config.protocol==='openai'&&config.promptPostProcessing==='preset'&&!!preview.versions?.preset;
   config.promptPostProcessing=preview.transport?.mode??normalizePromptMode(config.promptPostProcessing);
   config.squashBoundaries=preview.transport?.squashBoundaries;
   config.promptNames=preview.promptNames;
   const messages=preview.messages.map(m=>({...m}));
   const cognitive=body.cognitiveTools===true&&!snap.assistant;
   if(cognitive&&(config.protocol!=='openai'||config.stream||config.media||config.webSearch))fail('Cognitive Tools: requires non-streaming OpenAI-compatible route, without media or web search',422);
   if(cognitive&&(!Number.isFinite(preview.budget.available)||preview.budget.available-preview.budget.estimated<cognitiveReserve))fail('Cognitive Tools: insufficient spare context (8192 tokens reserved)',422);
   config.cognitiveOffer=cognitive;
   let mediaCount=0;
   if(config.media&&body.allowMedia===true){
    const hashes=snap.identity?.media??[];if(hashes.length>4)fail('Select up to four images for a request');
    const parts=[];let bytes=0;
    for(const h of hashes){const a=await identity.asset(h);bytes+=a.bytes.length;if(bytes>8*1024*1024)fail('Inline media exceeds 8 MiB');parts.push({type:'image_url',image_url:{url:'data:'+a.type+';base64,'+a.bytes.toString('base64'),...(config.protocol==='openai'&&config.imageQuality?{detail:config.imageQuality}:{})}})}
    if(parts.length){const target=messages.findLast(m=>m.role==='user');if(!target)fail('Inline media requires a user message');target.content=[{type:'text',text:target.content},...parts];mediaCount=parts.length}
   }
   if((await narrative.snapshot(snap.id)).revision!==snap.revision)fail('Story changed before sending',409);
   if(signal.aborted)throw signal.reason;
   return {config,snap,draft,mode,preview,messages,mediaCount};
 }
 async function previewSwipe(input){
  const body={story:input.story,revision:input.revision,mode:'regenerate',swipe:true,magic:input.magic,macroRuntime:input.macroRuntime,
   connection:{...input.connection,key:'',keyless:true,consoleTrace:false}};
  const {config,snap,preview,messages}=await prepare(body,new AbortController().signal,null,()=>{});
  if(config.media&&snap.identity?.media?.length)fail('Для чата с вложениями используй отправленный payload.',422);
  return {body:JSON.stringify(providerBody(config,messages,preview.settings.output)),
   ...comparisonContext(config,preview,true),providerSent:false};
 }
 async function generate(body,signal,emit){
  if(running)fail('A generation is already running',409);running=true;let audit=null,observedUsage=null,result=null,stage='connection',diagnostic=null,healthConfig=null,recovery=null;
  const trace=createConsoleTrace({enabled:body?.connection?.consoleTrace===true,key:typeof body?.connection?.key==='string'?body.connection.key:'',write:consoleWriter});
  try{
   const {config,snap,draft,mode,preview,messages,mediaCount}=await prepare(body,signal,trace,value=>{stage=value});
   healthConfig=config;
   emit({type:'request',model:config.model,estimated:preview.budget.estimated,mediaCount});
   let providerStart=null,genStarted=null;
   if(vault){recovery=vault.begin({story:snap.id,revision:snap.revision,mode,draft,title:snap.title,model:config.model,warning:()=>emit({type:'vault-warning'})});emit({type:'vault',id:recovery.id})}
   diagnostic={model:config.model===config.key?'[redacted]':config.model.replace(/[^a-zA-Z0-9._:/-]/g,'?').slice(0,200),protocol:config.protocol,mode,stream:config.stream,usage:config.usage,maxOutput:preview.settings.output,estimatedInput:preview.budget.estimated,tokenizer:preview.budget.tokenizerStatus??'estimate',mediaCount,httpStatus:null};
   const auditedFetch=async(url,options)=>{
    if(observatory){
     if(audit){await observatory.finish(audit,'completed',observedUsage,{finish:'tool_calls'}).catch(()=>{});audit=null;observedUsage=null}
     audit=await observatory.begin({config,story:snap.id,revision:snap.revision,mode,preview,mediaCount,swipe:mode==='regenerate'&&body.swipe===true},options.body);
     if(signal.aborted)throw signal.reason;
     emit({type:'audit',id:audit.id});
    }
    stage='provider';
    // Use the serialized request, since post-processing and native conversion can change roles.
    const shape=audit?.shape??requestShape(JSON.parse(options.body),config.protocol);
    diagnostic.roles=shape.roles;diagnostic.params=shape.parameters;
    trace?.request(options.body);
    providerStart??=performance.now();genStarted??=new Date().toISOString();
    const response=await fetcher(url,options);
    diagnostic.httpStatus=response.status;
    if(audit)audit.httpStatus=response.status;
    trace?.log('HTTP',{status:response.status});
    return response;
   };
   const output=e=>{trace?.delta(e);if(e.type==='delta')recovery?.append(e.text);emit(e)};
   if(config.cognitiveOffer){
    const wire=postProcessMessages(messages,config.promptPostProcessing,config.promptNames,config.squashBoundaries);
    result=await cognitiveCompletion({config,messages:wire,max:preview.settings.output,signal,emit:output,context:{story:snap,documents:spectrum.documents},
     complete:(c,m,max,s,send)=>requestCompletion(c,m,max,s,send,auditedFetch,u=>{observedUsage=u}),
     onRound:first=>{observedUsage=first.usage}
    });
   }else result=await requestCompletion(config,messages,preview.settings.output,signal,output,auditedFetch,u=>{observedUsage=u});
   recordModelHealth(config,{success:true,httpStatus:diagnostic?.httpStatus});trace?.response(result);stage='save';
   if(signal.aborted)throw signal.reason;
   const generationMs=providerStart===null?null:Math.max(0,Math.round(performance.now()-providerStart));
   const genFinished=genStarted===null?null:new Date().toISOString();
   const saved=await narrative.commitGeneration(snap.id,{revision:snap.revision,mode,recoveryId:recovery?.id,draft:preview.storedDraft??draft,draftPrepared:typeof preview.storedDraft==='string',loreEffects:preview.loreEffects,macroVariables:preview.macroVariables,firstIncludedMessageId:preview.firstIncludedMessageId,result:{...result,generationMs,genStarted,genFinished,auditId:audit?.id??null,generationMode:mode,generationPreset:preview.generationPreset??null,generationIdentity:preview.generationIdentity??null}});
   let globalVariableWarning=false;
   if(preview.globalVariableChanges!==null&&preview.globalVariableChanges!==undefined){
    try{await spectrum.variableStore.save({revision:preview.versions.variableRevision,values:preview.globalVariableChanges})}catch{globalVariableWarning=true;trace?.log('GLOBAL VARIABLES NOT SAVED',{reason:'revision conflict or storage error'})}
   }
   await recovery?.committed();recovery=null;
   if(audit)audit.reportedModel=result.reportedModel;
   if(audit)await observatory.finish(audit,'saved',result.usage,{savedRevision:saved.revision,finish:result.finish}).catch(()=>{});
   trace?.log('SAVED',{revision:saved.revision,generationMs});emit({type:'saved',story:saved.id,revision:saved.revision,model:result.model,usage:result.usage,finish:result.finish,...(globalVariableWarning?{globalVariableWarning:true}:{})});
   return saved;
  }catch(e){if(recovery){const recoverable=stage==='save'||recoverableInterruption(e,signal);if(recoverable&&e&&typeof e==='object')e.vaultRecoverable=true;await recovery.finish(recoverable?'interrupted':'copy-only');recovery=null}if(stage==='provider'&&healthConfig&&!signal.aborted)recordModelHealth(healthConfig,{success:false,httpStatus:diagnostic?.httpStatus});trace?.error(e,stage,signal.aborted);if(!trace&&!signal.aborted){try{consoleWriter('[Starlight · GENERATION ERROR] '+JSON.stringify({stage,...diagnostic,detail:diagnostic?.httpStatus>=400?'Provider rejected request; enable Console Trace for full details':'Generation failed; enable Console Trace for full details'}))}catch{}}if(audit)await observatory.finish(audit,signal.aborted?'stopped':'error',result?.usage??observedUsage,!signal.aborted&&['structured_refusal','provider_block','empty_response'].includes(e?.providerOutcome)?{providerOutcome:e.providerOutcome}:{}).catch(()=>{});throw e}finally{running=false}
 }
 return Object.assign(generate,{previewSwipe});
}

function nativePayload(c,messages,max){
 const gem=c.protocol==='gemini',system=[],turns=[];let seen=false;
 for(const m of messages){
  if(m.role==='system'&&!seen){if(typeof m.content!=='string')fail('Unsupported system media');system.push(m.content);continue}
  let role=m.role,content=m.content;
  if(role==='system'){if(!c.adaptSystem)fail('Native protocol cannot preserve interleaved system roles. Enable explicit system-role adaptation or use OpenAI-compatible route.',422);role='user';content='[System instruction]\n'+content+'\n[/System instruction]'}
  seen=true;
  const parts=(typeof content==='string'?[{type:'text',text:content}]:content).map(p=>{
   if(p.type==='text')return gem?{text:p.text}:{type:'text',text:p.text};
   const a=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(p.image_url?.url||'');
   if(!a)fail('Unsupported inline media');return gem?{inlineData:{mimeType:a[1],data:a[2]}}:{type:'image',source:{type:'base64',media_type:a[1],data:a[2]}};
  });
  const r=role==='assistant'?(gem?'model':'assistant'):'user',field=gem?'parts':'content';
  if(turns.at(-1)?.role===r)turns.at(-1)[field].push(...parts);else turns.push({role:r,[field]:parts});
 }
 if(!turns.length)fail('Native protocol requires a conversation',422);
 if(!gem&&turns[0].role!=='user')fail('Anthropic requires a first user message; use an OpenAI route or start with a user turn',422);
 if(c.params.reasoning_effort&&!gem)fail('Reasoning effort not mapped on native routes; use provider default',422);
 if(gem){
  const generationConfig={maxOutputTokens:max,...c.geminiOptions};for(const [a,b] of [['temperature','temperature'],['top_p','topP'],['frequency_penalty','frequencyPenalty'],['presence_penalty','presencePenalty']])if(c.params[a]!==undefined)generationConfig[b]=c.params[a];
  if(c.params.reasoning_effort){if(!gemini4(c.model)?.levels.includes(c.params.reasoning_effort))fail('Unsupported Gemini thinking level; choose Auto',422);generationConfig.thinkingConfig={thinkingLevel:c.params.reasoning_effort}}
  if(c.thinkingOff==='gemini-budget-zero')generationConfig.thinkingConfig={thinkingBudget:0};
  if(c.requestReasoning&&!c.thinkingOff)generationConfig.thinkingConfig={...generationConfig.thinkingConfig,includeThoughts:true};
  if(c.imageQuality&&turns.some(t=>t.parts.some(p=>p.inlineData)))generationConfig.mediaResolution='MEDIA_RESOLUTION_'+c.imageQuality.toUpperCase();
  const safetySettings=geminiSafetySettings(c.geminiSafety);
  return {contents:turns,generationConfig,safetySettings,...(system.length?{systemInstruction:{parts:system.map(text=>({text}))}}:{})};
 }
 if(c.params.frequency_penalty!==undefined||c.params.presence_penalty!==undefined)fail('Anthropic does not support these penalties',422);
 return {model:c.model,max_tokens:max,stream:c.stream,messages:turns,...(c.thinkingOff==='anthropic-disabled'?{thinking:{type:'disabled'}}:c.saveReasoning===false&&omitNativeClaudeThoughts(c.model,c.protocol,c.url)?{thinking:{type:'adaptive',display:'omitted'}}:{}),...(c.webSearch?{tools:[{type:'web_search_20250305',name:'web_search',max_uses:3}]}:{}),...(system.length?{system:system.join('\n\n')} :{}),...('temperature'in c.params?{temperature:c.params.temperature}:{}),...('top_p'in c.params?{top_p:c.params.top_p}:{})};
}
async function nativeCompletion(c,payload,signal,emit,fetcher,onUsage){
 const gem=c.protocol==='gemini',headers={'Content-Type':'application/json','Accept':c.stream?'text/event-stream':'application/json'};
 if(c.key){headers.Authorization='Bearer '+c.key;headers[gem?'x-goog-api-key':'x-api-key']=c.key}if(!gem)headers['anthropic-version']='2023-06-01';
 let res;try{res=await fetcher(c.url,{method:'POST',headers,body:JSON.stringify(payload),redirect:'error',signal})}catch(e){if(signal.aborted)throw e;fail('Connection failed (network, TLS or redirect)',502)}
 if(!res.ok)await providerFailure(res,c);
 let text='',reasoning='',finish=null,usage={},model=c.model,reportedModel='missing',done=false,references=[];
 function cite(citation){if(c.webSearch&&citation?.type==='web_search_result_location')references=safeReferences([...references,{url:citation.url,title:citation.title}])}
 function put(s,thought=false){if(typeof s!=='string')return;if(thought){if(c.saveReasoning!==false)reasoning+=s}else{text+=s;emit({type:'delta',text:s})}if(text.length+reasoning.length>2000000)fail('Provider output limit',502)}
 function consume(v){
  if(!v||typeof v!=='object'||Array.isArray(v))fail('Invalid provider response object',502);
  if(gem){
   const u=v.usageMetadata??{};for(const [k,n] of [['prompt_tokens',u.promptTokenCount],['completion_tokens',u.candidatesTokenCount],['total_tokens',u.totalTokenCount],['cached_tokens',u.cachedContentTokenCount],['reasoning_tokens',u.thoughtsTokenCount],['tool_input_tokens',u.toolUsePromptTokenCount]])if(Number.isSafeInteger(n)&&n>=0)usage[k]=n;
   if(Object.keys(usage).length)onUsage({...usage});
   if(v.error||v.type==='error')fail('Provider returned an error',502);
   if(v.promptFeedback?.blockReason)providerOutcome('Provider blocked request','provider_block');
   const candidate=v.candidates?.[0];for(const part of candidate?.content?.parts??[]){if(part.functionCall)fail('Tool calls unsupported',502);put(part.text,part.thought===true)}
   if(candidate?.finishReason)finish=candidate.finishReason;if(v.modelVersion){model=String(v.modelVersion).slice(0,200);reportedModel=v.modelVersion===c.model?'same':'different'}
  }else{
   const msg=v.message??v;if(msg.model){model=String(msg.model).slice(0,200);reportedModel=msg.model===c.model?'same':'different'}
   for(const u of [msg.usage,v.usage])if(u){for(const [k,n] of [['prompt_tokens',u.input_tokens],['completion_tokens',u.output_tokens],['cached_tokens',u.cache_read_input_tokens],['cache_creation_tokens',u.cache_creation_input_tokens]])if(Number.isSafeInteger(n)&&n>=0)usage[k]=n}
   if(Object.keys(usage).length)onUsage({...usage});
   if(v.error||v.type==='error')fail('Provider returned an error',502);
   for(const b of (Array.isArray(msg.content)?msg.content:[])){if(b.type==='tool_use'||b.type==='server_tool_use'&&(!c.webSearch||b.name!=='web_search'))fail('Tool calls unsupported',502);for(const q of Array.isArray(b.citations)?b.citations:[])cite(q);put(b.type==='thinking'?b.thinking:b.text,b.type==='thinking')}
   if(v.type==='content_block_start'){const b=v.content_block;if(b?.type==='tool_use'||b?.type==='server_tool_use'&&(!c.webSearch||b.name!=='web_search'))fail('Tool calls unsupported',502);for(const q of Array.isArray(b?.citations)?b.citations:[])cite(q);put(b?.type==='thinking'?b.thinking:b?.text,b?.type==='thinking')}
   if(v.type==='content_block_delta'){const d=v.delta;if(d?.type==='citations_delta')cite(d.citation);put(d?.type==='thinking_delta'?d.thinking:d?.text,d?.type==='thinking_delta')}
   if(v.delta?.stop_reason||msg.stop_reason)finish=v.delta?.stop_reason||msg.stop_reason;if(v.type==='message_stop')done=true;
  }
  
 }
 if(c.stream){if(!res.headers.get('content-type')?.includes('text/event-stream')||!res.body){await res.body?.cancel();fail('Expected SSE response',502)}for await(const frame of sse(res.body)){if(signal.aborted)throw signal.reason;if(frame==='[DONE]'){done=true;break}let v;try{v=JSON.parse(frame)}catch{fail('Invalid provider SSE JSON',502)}consume(v)}if(!done&&!finish)fail('Stream ended before completion',502)}
 else{const rd=res.body?.getReader();if(!rd)fail('Empty response',502);const chunks=[];let size=0;try{for(;;){const {done,value}=await rd.read();if(done)break;size+=value.byteLength;if(size>8*1024*1024)fail('Provider output limit',502);chunks.push(Buffer.from(value))}}finally{await rd.cancel().catch(()=>{});rd.releaseLock()}let v;try{v=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{fail('Invalid provider JSON',502)}consume(v)}
 signal.throwIfAborted();
 if(['SAFETY','RECITATION','BLOCKLIST','PROHIBITED_CONTENT','SPII','refusal'].includes(finish))providerOutcome('Provider did not finish normally: '+finish,'provider_block');
 if(finish&&!['STOP','MAX_TOKENS','end_turn','max_tokens','stop_sequence','stop'].includes(finish))fail('Provider did not finish normally: '+finish,502);
 if(!text.trim())providerOutcome('Provider did not finish normally: '+(finish??'empty'),'empty_response');
 return {text,reasoning,model,reportedModel,usage:Object.keys(usage).length?usage:null,finish:finish??'done',references};
}
