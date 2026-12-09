// Persistent index of already reviewed and source-verified facts; never infers new facts.
import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {join} from 'node:path';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const norm=x=>String(x??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function buildFactIndex(facts,entities,links){
 const ids=new Set(facts.map(x=>x.id)),categories=Object.create(null),scopes=Object.create(null),participants=Object.create(null),directions=Object.create(null),aliases=new Map();
 const add=(m,k,id)=>{if(!k)return;(m[k]??=[]).push(id)};
 for(const e of entities)for(const n of [e.en,e.ru,...(e.aliases_en??[]),...(e.aliases_ru??[])]){const k=norm(n);if(!k)continue;if(!aliases.has(k))aliases.set(k,new Set());aliases.get(k).add(e.id)}
 const exact=n=>{const a=aliases.get(norm(n));return a?.size===1?[...a][0]:null};
 for(const f of facts){
  add(categories,f.category??'other',f.id);add(scopes,f.scope??'unknown',f.id);
  const text=' '+norm(f.text)+' ',seen=new Set();for(const [n,a] of aliases)if(a.size===1&&text.includes(' '+n+' '))seen.add([...a][0]);for(const id of seen)add(participants,id,f.id);
  if(f.category==='relationship'){const m=/^\s*([^\n:→]{1,100})\s*→\s*([^\n:→]{1,100}):/u.exec(f.text);if(m){const a=exact(m[1]),b=exact(m[2]);if(a&&b&&a!==b)add(directions,a+'→'+b,f.id)}}
 }
 return {categories,scopes,participants,directions,links:links.filter(l=>[l.from,l.to,l.evidence].every(id=>ids.has(id))).map(l=>({kind:l.kind,from:l.from,to:l.to,evidence:l.evidence}))};
}
export function astralFactIndex(facts,entities,links,storage){
 const signature=digest([1,facts,entities,links]),path=storage?.root&&/^[a-f0-9]{32}$/.test(storage.story)?join(storage.root,'astral-index',storage.story,'facts.json'):null;
 if(path)try{const v=JSON.parse(readFileSync(path,'utf8'));if(v.signature===signature&&v.checksum===digest(v.index))return {...v.index,reused:true}}catch{}
 const index=buildFactIndex(facts,entities,links);
 if(path){let tmp;try{mkdirSync(join(storage.root,'astral-index',storage.story),{recursive:true,mode:0o700});tmp=path+'.'+randomUUID()+'.tmp';writeFileSync(tmp,JSON.stringify({signature,checksum:digest(index),index}),{flag:'wx',mode:0o600});renameSync(tmp,path)}catch{}finally{if(tmp)try{rmSync(tmp,{force:true})}catch{}}}
 return {...index,reused:false};
}
