import {createHash,randomUUID} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {mkdir,open,readFile,readdir,rename,rm,stat} from 'node:fs/promises';
import {join} from 'node:path';

export const MAX_BYTES=64*1024*1024,MAX_RECORD=16*1024*1024,MAX_ROWS=20000;
export class LibraryError extends Error{constructor(message,status=400){super(message);this.status=status}}
const fail=(s,status)=>{throw new LibraryError(s,status)};
const validId=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
function titleFor(name){return String(name||'История.jsonl').split(/[\\/]/).at(-1).replace(/[\x00-\x1f\x7f]/g,'').slice(0,200)||'История.jsonl'}
export async function inspectJsonl(path){
 let pending=[],length=0,lineNo=0,messages=0,header=null;const decoder=new TextDecoder('utf-8',{fatal:true});
 function line(){lineNo++;let raw;try{raw=decoder.decode(Buffer.concat(pending,length))}catch{fail('Некорректный UTF-8, строка '+lineNo)}pending=[];length=0;if(!raw.trim())return;
 let row;try{row=JSON.parse(raw)}catch{fail('Некорректный JSON, строка '+lineNo)}
 if(!row||typeof row!=='object'||Array.isArray(row))fail('Некорректная запись, строка '+lineNo);
 const meta=row.chat_metadata;
 if(row.group_id!=null||row.group_chat===true||row.is_group===true||meta?.group_id!=null||meta?.group_chat===true||meta?.is_group===true)fail('Обнаружена групповая история. Импорт не поддерживается.');
 if(messages===0&&!header&&!Object.hasOwn(row,'mes')&&(Object.hasOwn(row,'chat_metadata')||Object.hasOwn(row,'user_name')||Object.hasOwn(row,'character_name'))){header=row;return}
 if(typeof row.mes!=='string')fail('Нет текстового поля mes, строка '+lineNo);
 if(++messages>MAX_ROWS)fail('Лимит: 20 000 сообщений',413);
 }
 function append(b){length+=b.length;if(length>MAX_RECORD)fail('Запись превышает 16 MiB, строка '+(lineNo+1),413);if(b.length)pending.push(b)}
 for await(const chunk of createReadStream(path)){let start=0;for(let i=0;i<chunk.length;i++)if(chunk[i]===10){append(chunk.subarray(start,i));line();start=i+1}append(chunk.subarray(start))}
 if(length)line();if(!messages)fail('История не содержит сообщений');
 return {messages,character:typeof header?.character_name==='string'?header.character_name.slice(0,200):'',user:typeof header?.user_name==='string'?header.user_name.slice(0,200):''};
}
export function createLibrary(root){
 const entries=join(root,'entries'),incoming=join(root,'incoming');
 async function init(){await mkdir(entries,{recursive:true});await mkdir(incoming,{recursive:true})}
 async function get(id){if(!validId(id))fail('История не найдена',404);let m;try{m=JSON.parse(await readFile(join(entries,id,'meta.json'),'utf8'))}catch(e){if(e.code==='ENOENT')fail('История не найдена',404);throw e}if(m.id!==id||m.schema!==1)throw Error('Invalid library metadata');return m}
 async function source(id){const meta=await get(id),path=join(entries,id,'original.jsonl');if((await stat(path)).size!==meta.bytes)throw Error('Stored original size mismatch');return {meta,path}}
 async function importStream(stream,name){
  await init();const stage=join(incoming,randomUUID());await mkdir(stage);const path=join(stage,'original.jsonl');let handle;
  try{
   handle=await open(path,'wx',0o600);let bytes=0;const hash=createHash('sha256');
   for await(const chunk of stream){const b=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);bytes+=b.length;if(bytes>MAX_BYTES)fail('Лимит файла: 64 MiB',413);hash.update(b);await handle.writeFile(b)}
   await handle.sync();await handle.close();handle=null;
   const id=hash.digest('hex');const info=await inspectJsonl(path);
   const meta={schema:1,id,sha256:id,title:titleFor(name),bytes,...info,importedAt:new Date().toISOString()};
   const mh=await open(join(stage,'meta.json'),'wx',0o600);try{await mh.writeFile(JSON.stringify(meta,null,2)+'\n');await mh.sync()}finally{await mh.close()}
   try{await rename(stage,join(entries,id));return {entry:meta,duplicate:false}}catch(e){
    if(!['EEXIST','ENOTEMPTY','EPERM','EACCES'].includes(e.code))throw e;
    let existing;try{existing=await source(id)}catch{throw e}
    // An existing directory is never overwritten. Check exact bytes before dedup.
    const check=createHash('sha256');for await(const b of createReadStream(existing.path))check.update(b);
    if(check.digest('hex')!==id)throw Error('Existing original checksum mismatch');
    return {entry:existing.meta,duplicate:true};
   }
  }finally{if(handle)await handle.close().catch(()=>{});await rm(stage,{recursive:true,force:true})}
 }
 async function list({query='',offset=0,limit=40}={}){
  await init();const ids=(await readdir(entries)).filter(validId),all=[],warnings=[];
  // Metadata only; bodies are never read while listing.
  for(const id of ids){try{all.push(await get(id))}catch{warnings.push(id)}}
  const q=String(query).toLocaleLowerCase().slice(0,200);
  const rows=all.filter(m=>[m.title,m.character,m.user].some(v=>String(v||'').toLocaleLowerCase().includes(q))).sort((a,b)=>b.importedAt.localeCompare(a.importedAt)||a.id.localeCompare(b.id));
  const start=Math.max(0,Math.trunc(Number(offset)||0)),size=Math.max(1,Math.min(100,Math.trunc(Number(limit)||40)));
  return {entries:rows.slice(start,start+size),total:rows.length,offset:start,warnings:warnings.length};
 }
 return {init,list,get,source,importStream};
}
