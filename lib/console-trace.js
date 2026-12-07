// Opt-in local terminal diagnostics. Never print headers, credentials or image bytes.
import {randomUUID} from 'node:crypto';
export function createConsoleTrace({enabled=false,key='',write=console.log}={}){
 if(!enabled)return null;
 const id=randomUUID().slice(0,8);let partial='',truncated=false;
 const clean=s=>{
  let out=String(s);
  if(key)out=out.split(key).join('[redacted]');
  return out.replace(/data:image\/[^;\s]+;base64,[A-Za-z0-9+/=]+/gi,'[inline image omitted]').replace(/(?:Bearer\s+|(?:api[_ -]?key|authorization)\s*[:=]\s*["']?)[^\s"',;]+/gi,'[redacted]').replace(/\b(?:sk-[A-Za-z0-9_-]+|AIza[A-Za-z0-9_-]+)\b/g,'[redacted]').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'');
 };
 function log(label,value){
  try{const text=JSON.stringify(value,(k,v)=>{
   if(/^(?:authorization|api[_-]?key|x-api-key|x-goog-api-key|key|access_token)$/i.test(k))return '[redacted]';
   if(k==='data'&&typeof v==='string')return '[inline data omitted]';
   return typeof v==='string'?clean(v):v;
  },2);write('[Starlight · '+id+' · '+label+']\n'+text)}catch{/* Diagnostics must never affect a request. */}
 }
 return {log,request(body){try{log('PROMPT · provider payload',JSON.parse(body))}catch{log('PROMPT',{note:'Payload could not be inspected'})}},delta(e){if(e.type==='delta'&&typeof e.text==='string'){const remaining=2000000-partial.length;if(e.text.length>remaining)truncated=true;if(remaining>0)partial+=e.text.slice(0,remaining)}},response(result){log('RESPONSE',{model:result.model,text:result.text,reasoning:result.reasoning||undefined,finish:result.finish,usage:result.usage});partial='';},error(e,stage,stopped){log(stopped?'STOPPED':'ERROR',{stage,message:e?.message??String(e),partial:partial||undefined,truncated:truncated||undefined});partial='';}};
}
