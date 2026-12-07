// Independent native model using the public ST World Info JSON contract.
// Preserve original field names, nullable inherited settings and extension fields.
export const entryDefaults=()=>({key:[],keysecondary:[],comment:'',content:'',constant:false,vectorized:false,selective:true,selectiveLogic:0,addMemo:false,order:100,position:0,disable:false,ignoreBudget:false,excludeRecursion:false,preventRecursion:false,matchPersonaDescription:false,matchCharacterDescription:false,matchCharacterPersonality:false,matchCharacterDepthPrompt:false,matchScenario:false,matchCreatorNotes:false,delayUntilRecursion:0,probability:100,useProbability:true,depth:4,outletName:'',group:'',groupOverride:false,groupWeight:100,scanDepth:null,caseSensitive:null,matchWholeWords:null,useGroupScoring:null,automationId:'',role:0,sticky:null,cooldown:null,delay:null,triggers:[]});
export const positions=[[0,'Before Character'],[1,'After Character'],[2,'Before Author’s Note'],[3,'After Author’s Note'],[4,'At Depth'],[5,'Before Example Messages'],[6,'After Example Messages'],[7,'Outlet']];
export const secondaryModes=[[0,'AND ANY'],[1,'NOT ALL'],[2,'NOT ANY'],[3,'AND ALL']];
export const scanFields=[['matchPersonaDescription','Persona Description'],['matchCharacterDescription','Character Description'],['matchCharacterPersonality','Character Personality'],['matchCharacterDepthPrompt','Character Depth Prompt'],['matchScenario','Scenario'],['matchCreatorNotes','Creator Notes']];
export const unsupportedEntry=e=>[...(e.vectorized?['vectorized']:[]),...(e.sticky||e.cooldown||e.delay?['timed effects']:[]),...(e.group?['inclusion groups']:[]),...(e.automationId?['automationId']:[])];
export function entryView(raw){
 const e=raw??{},x=e.extensions??{},d={...entryDefaults(),...x,...e};
 d.key=Array.isArray(e.key??e.keys)?(e.key??e.keys):[];d.keysecondary=Array.isArray(e.keysecondary??e.secondary_keys)?(e.keysecondary??e.secondary_keys):[];
 d.comment=String(e.comment??e.name??'');d.disable=e.disable??(e.enabled===false);
 d.order=e.order??e.insertion_order??100;
 d.position=typeof e.position==='number'?e.position:typeof x.position==='number'?x.position:e.position==='after_char'?1:0;
 d.role=e.role??x.role??0;d.triggers=Array.isArray(d.triggers)?d.triggers:[];return d;
}
// Edit only fields the user touched; aliases are retained in the input dialect.
export function patchEntry(raw,patch){
 const r=structuredClone(raw);for(const [k,v] of Object.entries(patch)){
  if(k==='key'&&!Object.hasOwn(r,'key')&&Object.hasOwn(r,'keys'))r.keys=v;
  else if(k==='keysecondary'&&!Object.hasOwn(r,'keysecondary')&&Object.hasOwn(r,'secondary_keys'))r.secondary_keys=v;
  else if(k==='comment'&&!Object.hasOwn(r,'comment')&&Object.hasOwn(r,'name'))r.name=v;
  else if(k==='disable'&&!Object.hasOwn(r,'disable')&&Object.hasOwn(r,'enabled'))r.enabled=!v;
  else if(k==='order'&&!Object.hasOwn(r,'order')&&Object.hasOwn(r,'insertion_order'))r.insertion_order=v;
  else if(k==='position'&&typeof r.position==='string'&&(v===0||v===1)){r.position=v===0?'before_char':'after_char';if(typeof r.extensions?.position==='number')r.extensions.position=v}
  else if(!Object.hasOwn(r,k)&&r.extensions&&Object.hasOwn(r.extensions,k))r.extensions[k]=v;
  else r[k]=v;
 }return r;
}
export function splitKeys(value){
 // Commas in /regex/ and character classes or quantifiers are not separators.
 const out=[];let buf='',inRegex=false,escaped=false,cls=false;
 for(const ch of String(value)){
  if(escaped){buf+=ch;escaped=false;continue}
  if(ch==='\\'&&inRegex){buf+=ch;escaped=true;continue}
  if(ch==='/'&&!inRegex&&!buf.trim()){inRegex=true;buf+=ch;continue}
  if(inRegex){if(ch==='[')cls=true;if(ch===']')cls=false;if(ch==='/'&&!cls)inRegex=false;buf+=ch;continue}
  if(ch===','||ch==='\n'){if(buf.trim())out.push(buf.trim());buf='';continue}
  buf+=ch;
 }if(buf.trim())out.push(buf.trim());return out;
}
export function loreEntries(payload){const e=payload?.entries;if(!e||typeof e!=='object')throw Error('World Info must contain entries');return Object.entries(e)}
export function packEntries(payload,pairs){const result=structuredClone(payload);result.entries=Array.isArray(payload.entries)?pairs.map(([,e])=>e):Object.fromEntries(pairs);return result}
