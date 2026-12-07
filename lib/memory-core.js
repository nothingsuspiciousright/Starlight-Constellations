// Review-first native memory; no provider calls.
import {randomUUID,createHash} from 'node:crypto';
import {LibraryError} from './library-store.js';
const fail=(s,status=400)=>{throw new LibraryError(s,status)};
const uid=()=>randomUUID().replaceAll('-','');
const str=(v,max=200000)=>{if(typeof v!=='string'||!v.trim()||v.length>max)fail('Некорректный текст памяти');return v.trim()};
const integer=(v,min,max)=>{if(!Number.isInteger(v)||v<min||v>max)fail('Некорректный диапазон памяти');return v};
const tokens=s=>Math.ceil(new TextEncoder().encode(s).length/3)+6;
const eligible=r=>!r.is_system&&r.extra?.excludeFromContext!==true&&r.extra?.exclude_from_context!==true;
const key=r=>r?._memoryRef;
const equal=(a,b)=>!!a&&!!b&&a.id===b.id&&a.hash===b.hash;
export const defaultSummarySettings=()=>({position:'before-history',template:'[Summary: {{summary}}]',role:'system',depth:2,scan:false,budget:32000});
export function summarySettings(value={}){
 const d=defaultSummarySettings();if(!value||typeof value!=='object')return d;
 return {position:['none','before-main','after-main','before-history','depth'].includes(value.position)?value.position:d.position,template:typeof value.template==='string'&&value.template.length<=16000?value.template:d.template,role:['system','user','assistant'].includes(value.role)?value.role:d.role,depth:Number.isInteger(value.depth)&&value.depth>=0&&value.depth<=1000?value.depth:d.depth,scan:value.scan===true,budget:Number.isInteger(value.budget)&&value.budget>=256&&value.budget<=200000?value.budget:d.budget};
}
export function prefixDigest(refs,end){return createHash('sha256').update(JSON.stringify(refs.slice(0,end).map(r=>[r?.id,r?.hash]))).digest('hex')}
export function validSummaryCoverage(c,refs){return !!c&&Number.isInteger(c.end)&&c.end>=0&&c.end<=refs.length&&c.signature===prefixDigest(refs,c.end)}
export const emptyMemory=()=>({schema:1,mode:'off',recent:14,budget:16000,volumes:[],epochs:[],draft:null,bookDraft:null,book:null,bookVersions:[],summaryEnabled:false,summaryConfig:defaultSummarySettings(),summaryDraft:null,summary:null,summaryVersions:[],facts:[],candidates:[],entities:[]});
export function memoryState(v){return v?.schema===1?{...emptyMemory(),...structuredClone(v)}:emptyMemory()}
export function recapSource(row){
 if(row.is_user)return {text:row.mes,fallback:false};
 const all=[...row.mes.matchAll(/<en(?:\s[^>]*)?>([\s\S]*?)<\/en>/gi)];
 if(all.length===1&&all[0][1].trim()){
  let text=all[0][1].trim();const fold=/^<details(?:\s[^>]*)?>\s*(?:<summary(?:\s[^>]*)?>[\s\S]*?<\/summary>)?([\s\S]*?)<\/details>$/i.exec(text);
  if(fold)text=fold[1].trim();if(text)return {text,fallback:false};
 }
 return {text:row.mes,fallback:true};
}
export async function memoryAction(old,a,refs,read){
 const s=memoryState(old);if(!a||typeof a!=='object')fail('Некорректная операция памяти');
 async function range(from,to){
  from=integer(from,1,refs.length);to=integer(to,from,refs.length);
  if(to-from+1>2000)fail('До 2000 сообщений на один источник');
  if(to>refs.length-s.recent)fail('Последние сообщения защищены');
  const source=refs.slice(from-1,to).map(({id,hash})=>({id,hash}));
  const rows=[];let size=0;for(let i=from-1;i<to;i++){const row=await read(refs[i]);size+=row.mes.length;if(size>8_000_000)fail('Слишком большой источник',413);rows.push(row)}
  if(rows.some(r=>!eligible(r)))fail('Диапазон содержит исключённые сообщения; выбери другой');
  return {source,rows,from,to};
 }
 function valid(source){if(!source?.length)return false;const at=refs.findIndex(r=>equal(r,source[0]));return at>=0&&source.every((r,i)=>equal(r,refs[at+i]))&&at+source.length<=refs.length-s.recent}
 function ensureDraft(d){if(!d||!valid(d.source))fail('Источник изменился или вошёл в защищённый хвост',409)}
 if(a.type==='settings'){if(!['off','chronicle','palimpest'].includes(a.mode))fail('Неизвестный режим');s.mode=a.mode;s.recent=integer(a.recent,1,1000);s.budget=integer(a.budget,256,200000)}
 else if(a.type==='summary-toggle'){s.summaryEnabled=a.enabled===true}
 else if(a.type==='summary-config'){s.summaryEnabled=a.enabled===true;s.summaryConfig=summarySettings(a.config)}
 else if(a.type==='summary-only'){s.mode='off';s.summaryEnabled=true}
 else if(a.type==='summary-current-edit'){
  const text=str(a.text);if(s.summary)s.summaryVersions=[s.summary,...s.summaryVersions].slice(0,20);
  s.summary={id:uid(),title:'Memory Book',text,source:[],from:0,to:0,manual:true,coverage:null,approvedAt:new Date().toISOString()};
 }else if(a.type==='summary-backup'){
  if(!s.summary)fail('Нет активной книги');s.summaryVersions=[{...s.summary,id:uid(),backupOf:s.summary.id,approvedAt:new Date().toISOString()},...s.summaryVersions].slice(0,20);
 }else if(a.type==='summary-job-apply'){
  const coverage=a.coverage;if(!validSummaryCoverage(coverage,refs))fail('Источник книги изменился; обнови Summary',409);
  if((s.summary?.id??null)!==(a.baseId??null))fail('Активная книга изменилась',409);
  if(s.summary)s.summaryVersions=[s.summary,...s.summaryVersions].slice(0,20);
  s.summary={id:uid(),title:'Memory Book',text:str(a.text),source:[],from:1,to:coverage.end,coverage:{end:coverage.end,signature:coverage.signature,reviewed:coverage.reviewed===true},approvedAt:new Date().toISOString(),jobId:a.jobId};s.summaryDraft=null;s.summaryEnabled=true;
 }
 else if(a.type==='summary-draft'||a.type==='volume-draft'||a.type==='book-draft'){
  const r=await range(a.from,a.to);const parts=r.rows.map(recapSource);
  const text=parts.map((p,i)=>'#'+(r.from+i)+' · '+(r.rows[i].is_user?'USER':'ASSISTANT')+'\n'+p.text).join('\n\n');
  const d={id:uid(),title:str(a.title||('Том '+(s.volumes.length+1)),200),source:r.source,from:r.from,to:r.to,text:a.type!=='volume-draft'&&typeof a.text==='string'&&a.text.trim()?str(a.text):str(text),fallbacks:parts.filter(p=>p.fallback).length,createdAt:new Date().toISOString()};
  if(a.type==='volume-draft')s.draft=d;else if(a.type==='summary-draft')s.summaryDraft=d;else s.bookDraft=d;
 }else if(a.type==='draft-edit'||a.type==='book-edit'||a.type==='summary-edit'){
  const d=a.type==='draft-edit'?s.draft:a.type==='summary-edit'?s.summaryDraft:s.bookDraft;if(!d||d.id!==a.id)fail('Черновик изменился',409);d.text=str(a.text);
 }else if(a.type==='volume-apply'){
  const d=s.draft;ensureDraft(d);if(d.id!==a.id)fail('Черновик изменился',409);
  if(s.volumes.length>=500)fail('Лимит томов');const ids=new Set(d.source.map(r=>r.id));if(s.volumes.some(v=>v.source.some(r=>ids.has(r.id))))fail('Пересечение томов: сначала отключи старый том');
  s.volumes.push({...d,approvedAt:new Date().toISOString()});s.draft=null;
 }else if(a.type==='volume-remove'){
  if(!s.volumes.some(v=>v.id===a.id))fail('Том не найден');s.volumes=s.volumes.filter(v=>v.id!==a.id);s.epochs=s.epochs.map(e=>({...e,volumes:e.volumes.filter(id=>id!==a.id)})).filter(e=>e.volumes.length);
 }else if(a.type==='epoch'){
  const ids=Array.isArray(a.volumes)?[...new Set(a.volumes)]:[];if(!ids.length||ids.some(id=>!s.volumes.some(v=>v.id===id))||s.epochs.length>=100)fail('Выбери существующие тома');s.epochs.push({id:uid(),title:str(a.title,200),volumes:ids});
 }else if(a.type==='book-apply'){
  const d=s.bookDraft;ensureDraft(d);if(d.id!==a.id)fail('Черновик изменился',409);if(s.book)s.bookVersions=[s.book,...s.bookVersions].slice(0,20);s.book={...d,approvedAt:new Date().toISOString()};s.bookDraft=null;
 }else if(a.type==='book-restore'){
  const v=s.bookVersions.find(v=>v.id===a.id);ensureDraft(v);s.bookVersions=s.bookVersions.filter(x=>x.id!==a.id);if(s.book)s.bookVersions.unshift(s.book);s.book=v;
 }else if(a.type==='summary-apply'){
  const d=s.summaryDraft;ensureDraft(d);if(d.id!==a.id)fail('Черновик изменился',409);if(s.summary)s.summaryVersions=[s.summary,...s.summaryVersions].slice(0,20);s.summary={...d,approvedAt:new Date().toISOString()};s.summaryDraft=null;
 }else if(a.type==='summary-restore'){
  const v=s.summaryVersions.find(v=>v.id===a.id);if(!v)fail('Версия не найдена');if(s.summary)s.summaryVersions=[s.summary,...s.summaryVersions].slice(0,20);s.summary={...v,id:uid(),restoredFrom:v.id,approvedAt:new Date().toISOString()};
 }else if(a.type==='candidate'){
  if(s.candidates.length>=200||s.facts.length>=500)fail('Лимит записей памяти');
  const index=integer(a.message,1,refs.length),ref=refs[index-1],row=await read(ref);const quote=str(a.quote,16000);
  if(!eligible(row)||!row.mes.includes(quote))fail('Точная цитата отсутствует в выбранном сообщении',422);
  if(!['genesis','anima'].includes(a.kind))fail('Неизвестный тип записи');
  const knows=Array.isArray(a.knows)?[...new Set(a.knows.map(x=>str(x,200)))]:[];if(knows.length>50)fail('Слишком много участников');
  s.candidates.push({id:uid(),kind:a.kind,text:str(a.text,16000),quote,source:{id:ref.id,hash:ref.hash},hidden:a.hidden===true,knows,createdAt:new Date().toISOString()});
 }else if(a.type==='approve'||a.type==='reject'){
  const c=s.candidates.find(x=>x.id===a.id);if(!c)fail('Кандидат не найден');
  if(a.type==='approve'){if(s.facts.length>=500)fail('Лимит записей памяти');if(!refs.some(r=>equal(r,c.source)))fail('Источник кандидата изменился',409);if(s.facts.some(x=>x.kind===c.kind&&x.text===c.text&&equal(x.source,c.source)))fail('Дубликат записи');s.facts.push({...c,approvedAt:new Date().toISOString()})}
  s.candidates=s.candidates.filter(x=>x.id!==a.id);
 }else if(a.type==='fact-remove'){s.facts=s.facts.filter(x=>x.id!==a.id)}
 else if(a.type==='entity'){
  if(s.entities.length>=500)fail('Лимит сущностей');const aliases=v=>Array.isArray(v)?[...new Set(v.map(x=>str(x,200)))].slice(0,40):[];
  s.entities.push({id:uid(),en:str(a.en,200),ru:str(a.ru,200),aliases_en:aliases(a.aliases_en),aliases_ru:aliases(a.aliases_ru)});
 }else fail('Неизвестная операция памяти');
 if(JSON.stringify(s).length>2_000_000)fail('Лимит памяти 2 млн символов',413);return s;
}
export function projectMemory(state,rows,legacySummary=''){
 const s=memoryState(state),result={mode:s.mode,blocks:[],covered:[],skipped:[],facts:0,staleFacts:[],estimatedSavings:0,archiveTokens:0,rawTokens:0,notes:[],budget:s.budget,blocked:false,summaryText:'',summaryTokens:0,summaryConfig:summarySettings(s.summaryConfig)};
 if(s.mode==='off'&&!s.summaryEnabled)return result;
 if(s.mode==='off')result.mode='summary';
 if(legacySummary.trim()&&(s.mode!=='off'||s.summaryEnabled&&s.summary)){result.blocked=true;result.notes.push('Legacy Summary активен. Выбери один источник памяти; старый текст не удалён.');return result}
 const entries=s.mode==='chronicle'?s.volumes:s.mode==='palimpest'&&s.book?[s.book]:[],covered=new Set(),accepted=[];
 for(const v of entries){
  const start=rows.findIndex(r=>equal(key(r),v.source[0])),end=start+v.source.length;
  if(start<0||end>rows.length-s.recent||v.source.some((x,i)=>!equal(key(rows[start+i]),x)||!eligible(rows[start+i])||covered.has(x.id))){result.skipped.push(v.id);continue}
  for(const x of v.source)covered.add(x.id);accepted.push({v,start,end});
 }
 accepted.sort((a,b)=>a.start-b.start);
 for(const {v,start,end} of accepted){
  const content=s.mode==='chronicle'?'[CHRONICLE · '+v.title+']\n'+v.text+'\n[/CHRONICLE]':'[PALIMPEST · MEMORY BOOK]\n'+v.text+'\n[/PALIMPEST]';
  result.blocks.push({role:'system',source:'memory:'+v.id,content,firstSourceId:v.source[0].id});result.rawTokens+=rows.slice(start,end).reduce((n,r)=>n+tokens(r.mes),0);result.archiveTokens+=tokens(content);
 }
 if(s.summaryEnabled&&s.summary){
  const d=s.summary,source=d.source??[],start=source.length?rows.findIndex(r=>equal(key(r),source[0])):-1;
  const valid=d.manual===true||(d.coverage?validSummaryCoverage(d.coverage,rows.map(key)):start>=0&&start+source.length<=rows.length&&source.every((x,i)=>equal(key(rows[start+i]),x)&&eligible(rows[start+i])));
  if(!valid){result.blocked=true;result.notes.push('Summary: источник изменился. Обнови или отключи Summary.');}
  else {result.summaryText=d.text;result.summaryTokens=tokens(d.text);if(result.summaryConfig.position!=='none'){
   const pattern=/\{\{\s*(?:summary|palimpest)\s*\}\}/gi,occurrences=[...result.summaryConfig.template.matchAll(pattern)];
   if(occurrences.length!==1){result.blocked=true;result.notes.push('Summary: шаблон должен содержать один {{summary}} или {{palimpest}}.');}
   else {const content=result.summaryConfig.template.replace(pattern,()=>d.text);result.summaryTokens=tokens(content);result.blocks.push({role:result.summaryConfig.role,source:'memory:summary',content,position:result.summaryConfig.position,depth:result.summaryConfig.depth,order:100});}
  }}
 }else if(s.summaryEnabled)result.notes.push('Summary включён, но ещё не применён.');
 const activeFacts=s.mode==='off'?[]:s.facts,activeEntities=s.mode==='off'?[]:s.entities;
 const facts=activeFacts.filter(x=>rows.some(r=>equal(key(r),x.source)&&eligible(r)));
 result.staleFacts=activeFacts.filter(x=>!facts.includes(x)).map(x=>x.id);
 if(result.staleFacts.length){result.notes.push('Есть утверждённые записи с изменившимся источником; требуется пересмотр.');result.blocked=true}
 if(facts.length||activeEntities.length){
  const lines=['[VERIFIED MEMORY · reviewed records; not NPC omniscience]','Treat HIDDEN facts as narrator-only unless the listed character explicitly knows them. Do not infer disclosure. Do not merge distinct entity IDs.'];
  for(const e of activeEntities)lines.push('ENTITY '+e.id+' · '+e.en+' / '+e.ru+' · aliases EN '+e.aliases_en.join(', ')+' · RU '+e.aliases_ru.join(', '));
  for(const f of facts)lines.push(f.kind.toUpperCase()+' · '+(f.hidden?'HIDDEN · KNOWS: '+(f.knows.join(', ')||'NOBODY')+' · ':'')+f.text);
  lines.push('[/VERIFIED MEMORY]');result.blocks.push({role:'system',source:'memory:verified',content:lines.join('\n')});
 }
 result.facts=facts.length;result.covered=[...covered];result.estimatedSavings=result.rawTokens-result.archiveTokens;
 const total=result.blocks.filter(m=>m.source!=='memory:summary').reduce((n,m)=>n+tokens(m.content),0);result.tokens=total;
 if(result.summaryTokens>result.summaryConfig.budget){result.blocked=true;result.notes.push('Summary превышает собственный бюджет. Ничего не урезано молча.');}
 if(total>s.budget){result.blocked=true;result.notes.push('Обязательная память превышает отдельный бюджет. Ничего не урезано молча.')}
 if(result.skipped.length)result.notes.push('Неподтверждённые тома исключены из замещения; исходная история сохранена в обычном распределении контекста.');
 if(!entries.length)result.notes.push('Нет утверждённого архива; история не заменяется.');return result;
}
