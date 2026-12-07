// Public health adapters + observed real generation outcomes. No inference probes.
import {createHmac,randomBytes} from 'node:crypto';
import {endpoint} from './model-catalog.js';
const secret=randomBytes(32),cache=new Map(),observations=new Map(),pending=new Map();
const scope=(origin,key)=>createHmac('sha256',secret).update(JSON.stringify([origin,key])).digest('hex');
const trim=s=>typeof s==='string'?s.slice(0,200):'';
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const code=v=>Number.isInteger(v)&&v>=100&&v<=599?v:null;
function boundedSet(map,k,v,max){map.delete(k);map.set(k,v);while(map.size>max)map.delete(map.keys().next().value)}
export function healthProvider(host){
 return host==='pestcore.org'||host==='www.pestcore.org'?'pestcore':host==='jewproxy.tech'||host.endsWith('.jewproxy.tech')?'jewproxy':'generic';
}
export function parsePestcoreHealth(payload){
 if(!Array.isArray(payload?.data))throw Error('Unrecognized health response');
 return {rows:payload.data.slice(0,2500).filter(r=>typeof r?.id==='string'&&r.id.length<=200).map(r=>({id:r.id,provider:trim(r.provider),healthy:typeof r.healthy==='boolean'?r.healthy:null,errorCount:Number.isSafeInteger(r.error_count)&&r.error_count>=0?r.error_count:null,lastStatus:code(r.last_status_code),lastSuccess:date(r.last_success_at),lastError:date(r.last_error_at),checked:date(r.checked_at)})),windowSeconds:Number.isSafeInteger(payload.window_seconds)?payload.window_seconds:null,threshold:Number.isSafeInteger(payload.error_threshold)?payload.error_threshold:null};
}
function baseFor(config){
 const u=new URL(config.url);u.search='';u.hash='';u.pathname=u.pathname.replace(/\/(?:chat\/completions|messages|models\/[^/]+)$/,'').replace(/\/$/,'');return u.href.replace(/\/$/,'');
}
export function recordModelHealth(config,{success=false,httpStatus=null}={}){
 try{
 const origin=new URL(config.url).origin,k=scope(origin,config.key??''),base=baseFor(config),id=config.model;
 const rows=observations.get(k)??new Map(),rowKey=JSON.stringify([base,config.protocol,id]),old=rows.get(rowKey),now=new Date().toISOString();
 boundedSet(rows,rowKey,{base,protocol:config.protocol,id,success,httpStatus:code(httpStatus),checked:now,lastSuccess:success?now:old?.lastSuccess??null,lastError:success?old?.lastError??null:now},2500);
 boundedSet(observations,k,rows,16);
 }catch{}
}
async function remote(u,key,fetcher){
 const r=await fetcher(new URL('/models/health',u.origin),{method:'GET',headers:{Authorization:'Bearer '+key,Accept:'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!r.ok){await r.body?.cancel();return {status:'http-error',httpStatus:r.status,rows:[]}}
 const reader=r.body?.getReader();if(!reader)throw Error('Empty health response');let n=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>2*1024*1024)throw Error('Health response too large');chunks.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 return {status:'ok',...parsePestcoreHealth(JSON.parse(Buffer.concat(chunks).toString('utf8')))};
}
export async function modelHealth(body,fetcher=fetch){
 const u=endpoint(body.endpoint),provider=healthProvider(u.hostname),key=typeof body.key==='string'?body.key:'';
 if(key.length>8192||/[\r\n]/.test(key))throw Error('Invalid key');
 const k=scope(u.origin,key),local=[...(observations.get(k)?.values()??[])];let state={status:'unsupported',rows:[],checked:null};
 if(provider==='pestcore'&&u.protocol==='https:'&&key){
  const old=cache.get(k);if(old&&Date.now()-old.at<300000)state=old.state;
  else{
   if(!pending.has(k)){
    if(pending.size>=8)return {provider,status:'busy',rows:[],local};
    const job=(async()=>{let v;try{v=await remote(u,key,fetcher)}catch{v={status:'unavailable',rows:[]}}v.checked=new Date().toISOString();boundedSet(cache,k,{at:Date.now(),state:v},16);return v})().finally(()=>pending.delete(k));pending.set(k,job);
   }
   state=await pending.get(k);
  }
 }else if(provider==='pestcore')state.status='key-required';
 return {provider,...state,local};
}
