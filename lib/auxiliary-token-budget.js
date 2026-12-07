import {createLocalTokenizer} from './local-tokenizer.js';
// A separate engine per auxiliary job: another profile may run concurrently.
// Preserve the legacy conservative fallback if a model vocabulary is absent.
export const legacySummaryMeasure=messages=>messages.reduce((n,m)=>n+Buffer.byteLength(m.content)+8,0);
export const legacyAuxMeasure=messages=>messages.reduce((n,m)=>n+Math.ceil(Buffer.byteLength(m.content)/3)+6,0);
export async function auxiliaryTokenBudget(model,{tokenizer=createLocalTokenizer()}={}){
 let engine=null;
 if(model)try{engine=await tokenizer.prepare(model)}catch{}
 return {model,local:!!engine,method:engine?engine.name+' · text + 6 per block; 10% reserve + 128':'UTF-8 byte upper estimate + 10% reserve',
  measure:engine?messages=>messages.reduce((n,m)=>n+engine.count(m.content)+6,0):legacySummaryMeasure,
  close:()=>tokenizer.close?.()};
}
