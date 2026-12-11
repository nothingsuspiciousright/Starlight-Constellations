import {letters,LETTER_MAX_INPUT,LETTER_MAX_REPLY} from './v-letters-core.js';
const ARCHIVE='starlight-v-letters-v1',DETAILS='starlight-v-correspondence-v1';
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
export function collected(){const a=read(ARCHIVE,[]);return Array.isArray(a)?[...new Set(a.filter(id=>letters.some(x=>x.id===id)))]:[]}
function entries(){const d=read(DETAILS,{});return d&&typeof d==='object'&&!Array.isArray(d)?d:{}}
function record(id){const d=entries()[id];return d&&typeof d==='object'&&!Array.isArray(d)?d:{}}
export function letterRecord(id){
 const d=record(id),raw=Array.isArray(d.turns)?d.turns:[],turns=[];
 for(let i=0;i+1<raw.length;i+=2){const a=raw[i],b=raw[i+1];if(a?.role!=='user'||b?.role!=='assistant'||typeof a.text!=='string'||typeof b.text!=='string'||a.text.length>LETTER_MAX_INPUT||b.text.length>LETTER_MAX_REPLY)break;turns.push(a,b)}
 return {received:typeof d.received==='string'?d.received:null,favorite:d.favorite===true,draft:typeof d.draft==='string'?d.draft.slice(0,LETTER_MAX_INPUT):'',turns};
}
export function patchLetter(id,patch){
 if(!collected().includes(id))return false;
 const d=entries();d[id]={...record(id),...patch};return write(DETAILS,d);
}
export function rememberLetter(id){
 const ids=collected();if(ids.includes(id))return true;
 if(!letters.some(l=>l.id===id)||!write(ARCHIVE,[...ids,id]))return false;
 patchLetter(id,{received:new Date().toISOString()});return true;
}
