import {createHash} from 'node:crypto';
import {LibraryError} from './library-store.js';
const fail=(s,status=400)=>{throw new LibraryError(s,status)};
const normalize=s=>String(s??'').normalize('NFC').replace(/[\s\u2800]+/gu,' ').toLocaleLowerCase('ru');
const int=(v,fallback,max)=>v==null?fallback:Math.max(0,Math.min(max,Number.isSafeInteger(Number(v))?Number(v):fallback));
function select(stories,{query='',character='',persona='',story='',sort='recent',kind=''}={}){
 const q=normalize(query).trim();
 const rows=stories.filter(s=>(!character||s.identity?.character===character)&&(!persona||s.identity?.persona===persona)&&(!story||s.id===story)&&(!kind||kind==='assistant'&&s.assistant||kind==='rp'&&!s.assistant)&&(!q||normalize(s.title).includes(q)));
 if(sort==='title')rows.sort((a,b)=>a.title.localeCompare(b.title,'ru')||a.id.localeCompare(b.id));
 else if(sort==='size')rows.sort((a,b)=>b.messages-a.messages||a.id.localeCompare(b.id));
 else rows.sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))||a.id.localeCompare(b.id));
 return rows;
}
export function createSceneFinder(narrative){
 async function page(options={}){
  const data=await narrative.list(),rows=select(data.stories,options),offset=int(options.offset,0,20000),limit=Math.max(1,int(options.limit,24,100));
  return {stories:rows.slice(offset,offset+limit),offset,total:rows.length,warnings:data.warnings,next:offset+limit<rows.length?offset+limit:null};
 }
 async function search(options={},signal){
  const query=normalize(options.query).trim();if(!query||query.length>500)fail('Введи фразу до 500 символов');
  const data=await narrative.list(),rows=select(data.stories,{...options,query:'',sort:'recent'}),limit=Math.max(1,int(options.limit,40,40));
  const signature=createHash('sha256').update(JSON.stringify([query,options.role??'',rows.map(s=>[s.id,s.revision,s.messages])])).digest('hex');
  let at=0,start=0;
  if(options.cursor){let c;try{c=JSON.parse(Buffer.from(options.cursor,'base64url').toString('utf8'))}catch{fail('Некорректный курсор')};if(c.signature!==signature)fail('Библиотека изменилась. Начни поиск заново.',409);if(!Number.isSafeInteger(c.at)||c.at<0||c.at>=rows.length||!Number.isSafeInteger(c.start)||c.start<0||c.start>rows[c.at].messages)fail('Некорректный курсор');at=c.at;start=c.start}
  const cursor=(at,start)=>at<rows.length?Buffer.from(JSON.stringify({signature,at,start})).toString('base64url'):null;
  const hits=[],errors=[];let visited=0;const deadline=Date.now()+1500;
  for(let i=at;i<rows.length;i++){
   signal?.throwIfAborted();const story=rows[i];let next=i===at?start:0;
   try{
    for await(const {index,row} of narrative.searchRows(story,signal)){
     if(index<next)continue;
     signal?.throwIfAborted();next=index+1;visited++;
     const role=row.is_system?'system':row.is_user?'user':'assistant';
     if(!options.role||options.role===role){
      const mes=normalize(row.mes),pos=mes.indexOf(query);
      if(pos>=0){hits.push({story:story.id,title:story.title,revision:story.revision,index,role,name:String(row.name??'').slice(0,200),snippet:(pos>90?'…':'')+mes.slice(Math.max(0,pos-90),pos+query.length+130)+(pos+query.length+130<mes.length?'…':''),lazy:!!story.lazy});}
     }
     if(hits.length>=limit||Date.now()>=deadline||visited>=20000)return {hits,next:next<story.messages?cursor(i,next):cursor(i+1,0),visited,errors,warnings:data.warnings};
    }
   }catch(e){signal?.throwIfAborted();errors.push({story:story.id,title:story.title});}
   if(Date.now()>=deadline)return {hits,next:cursor(i+1,0),visited,errors,warnings:data.warnings};
  }
  return {hits,next:null,visited,errors,warnings:data.warnings};
 }
 return {page,search};
}
