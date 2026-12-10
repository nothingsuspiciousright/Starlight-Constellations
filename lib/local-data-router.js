import express from 'express';
import {createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {LibraryError,MAX_BYTES} from './library-store.js';
import {pngCard} from './identity-store.js';
import {cardCompatibility} from './card-compatibility.js';

// Starlight data endpoints mounted in Express Router, following ST's
// endpoint registration architecture. Existing request handling is retained.
export function createLocalDataRouter({json,quickReplies,identity,luminance,library,narrative,tracked}){
 const router=express.Router({caseSensitive:true,strict:true});
 router.all('/api/quick-replies',tracked(async(req,res)=>{
  const host=req.headers.host,url=new URL(req.url,'http://'+host);
     try{
      if(req.headers['x-starlight-import']!=='1')throw new LibraryError('Local same-origin request required',403);
      if(req.method==='GET'){json(res,200,await quickReplies.get());return}
      if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')throw new LibraryError('Local same-origin request required',403);
      let n=0,chunks=[];for await(const chunk of req){n+=chunk.length;if(n>600*1024)throw new LibraryError('Request too large',413);chunks.push(chunk)}
      let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new LibraryError('Invalid JSON')}
      if(!body||typeof body!=='object'||Array.isArray(body))throw new LibraryError('Invalid body');json(res,200,await quickReplies.save(body));
     }catch(e){json(res,e instanceof LibraryError?e.status:500,{error:e instanceof LibraryError?e.message:'Quick Replies unavailable'})}return;
 }));
 router.all(/^\/api\/identity.*$/,tracked(async(req,res)=>{
  const host=req.headers.host,url=new URL(req.url,'http://'+host);
     try{
      const p=url.pathname.split('/'),id=p[3],valid=/^[a-f0-9]{32}$/.test(id||'');
      if(req.method==='GET'&&url.pathname==='/api/identity'){
       const result=await identity.list({trash:url.searchParams.get('trash')==='1'});
       if(url.searchParams.get('characterStats')==='1'){
        const data=await narrative.list(),stats=new Map();
        for(const story of data.stories){const id=story.identity?.character;if(!id)continue;const s=stats.get(id)??{chatCount:0,lastStoryUpdate:null};s.chatCount++;if(story.updatedAt&&(!s.lastStoryUpdate||story.updatedAt>s.lastStoryUpdate))s.lastStoryUpdate=story.updatedAt;stats.set(id,s)}
        for(const item of result.items)if(item.kind==='character')Object.assign(item,stats.get(item.id)??{chatCount:0,lastStoryUpdate:null});
        result.storyWarnings=data.warnings;
       }
       json(res,200,result);return}
      if(req.method==='GET'&&valid&&p.length===5&&p[4]==='compatibility'){const record=await identity.get(id);if(record.kind!=='character')throw new LibraryError('Character card required',400);json(res,200,{revision:record.revision,...cardCompatibility(record.payload)});return}
      if(req.method==='GET'&&valid&&p.length===4){json(res,200,await identity.get(id));return}
      if(req.method==='GET'&&p.length===5&&id==='asset'){
       const a=await identity.asset(p[4]);res.writeHead(200,{'Content-Type':a.type,'Content-Length':a.bytes.length,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cache-Control':'private, max-age=86400'});res.end(a.bytes);return
      }
      if(req.method==='POST'&&(url.pathname==='/api/identity'||url.pathname==='/api/identity/asset'||url.pathname==='/api/identity/png'||url.pathname==='/api/identity/bulk'||url.pathname==='/api/identity/persona-titles'||(valid&&p.length===4))){
       const binary=['asset','png'].includes(id);
       if(req.headers.origin!=='http://'+host||req.headers['x-starlight-import']!=='1'||req.headers['content-type']!==(binary?'application/octet-stream':'application/json'))throw new LibraryError('Local same-origin request required',403);
       let n=0,chunks=[];for await(const chunk of req){n+=chunk.length;if(n>12*1024*1024)throw new LibraryError('Request too large',413);chunks.push(chunk)}
       const buf=Buffer.concat(chunks);
       if(id==='asset'){json(res,201,await identity.upload(buf));return}
       if(id==='png'){const payload=pngCard(buf);const a=await identity.upload(buf);json(res,201,await identity.save({kind:'character',payload,portrait:a.hash}));return}
       let body;try{body=JSON.parse(buf.toString('utf8'))}catch{throw new LibraryError('Invalid JSON')}
       if(id==='bulk'){json(res,200,await identity.bulk(body));return}
       if(id==='persona-titles'){json(res,200,await identity.restorePersonaTitles(body));return}
       json(res,valid?200:201,await identity.save(body,valid?id:null));return
      }
      json(res,404,{error:'Not found'});
     }catch(e){if(res.headersSent){res.destroy();return}if(e instanceof LibraryError)json(res,e.status,{error:e.message});else{console.error('Identity operation failed',e.code||e.name);json(res,500,{error:'Ошибка локальной записи'})}}return;
 }));
 router.all('/api/luminance',tracked(async(req,res)=>{
  const host=req.headers.host,url=new URL(req.url,'http://'+host);
     try{
      if(req.headers['x-starlight-import']!=='1')throw new LibraryError('Local same-origin request required',403);
      if(req.method==='GET'){const query=Object.fromEntries(url.searchParams);json(res,200,query.locate?await luminance.locate(query.locate):query.marks?{items:await luminance.marks(query.marks)}:await luminance.list(query));return}
      if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')throw new LibraryError('Local same-origin request required',403);
      let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>65536)throw new LibraryError('Request too large',413);chunks.push(chunk)}
      let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new LibraryError('Invalid JSON')}
      json(res,200,await luminance.mutate(body??{}));
     }catch(e){if(e instanceof LibraryError)json(res,e.status,{error:e.message});else{console.error('Luminance failed',e.code||e.name);json(res,500,{error:'Ошибка локальной коллекции'})}}return;
 }));
 router.all(/^\/api\/library.*$/,tracked(async(req,res)=>{
  const host=req.headers.host,url=new URL(req.url,'http://'+host);
      try{
       if(req.method==='GET'&&url.pathname==='/api/library'){json(res,200,await library.list({query:url.searchParams.get('q')||'',offset:url.searchParams.get('offset'),limit:url.searchParams.get('limit'),filter:url.searchParams.get('filter')||'active',sort:url.searchParams.get('sort')||'recent',collection:url.searchParams.get('collection')||'',exclude:url.searchParams.get('unlinked')==='1'?(await narrative.list()).stories.map(s=>s.source).filter(Boolean):[]}));return}
       if(req.method==='POST'&&url.pathname==='/api/library/import'){
        if(req.headers.origin!=='http://'+host||req.headers['x-starlight-import']!=='1'||req.headers['content-type']!=='application/octet-stream')throw new LibraryError('Local same-origin import required',403);
        if(Number(req.headers['content-length'])>MAX_BYTES)throw new LibraryError('File exceeds 64 MiB',413);
        let name;try{name=decodeURIComponent(String(req.headers['x-starlight-filename']||'History.jsonl'))}catch{throw new LibraryError('Invalid filename')}
        const result=await library.importStream(req,name);json(res,result.duplicate?200:201,result);return;
       }
       const parts=url.pathname.split('/');
       if(parts.length===5&&parts[3]?.length===64&&/^[a-f0-9]+$/.test(parts[3])&&['state','verify'].includes(parts[4])&&req.method==='POST'){
        if(req.headers.origin!=='http://'+host||req.headers['x-starlight-import']!=='1'||req.headers['content-type']!=='application/json')throw new LibraryError('Local same-origin request required',403);
        let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>16384)throw new LibraryError('Request too large',413);chunks.push(chunk)}
        let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new LibraryError('Invalid JSON')}
        json(res,200,parts[4]==='verify'?await library.verify(parts[3]):await library.update(parts[3],body));return;
       }
       const match=parts.length===5&&parts[3]?.length===64&&/^[a-f0-9]+$/.test(parts[3])&&parts[4]==='original'?[null,parts[3]]:null;
       if(req.method==='GET'&&match){const {meta,path}=await library.source(match[1]);res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':meta.bytes,'Content-Disposition':'attachment; filename="'+meta.id+'.jsonl"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});await pipeline(createReadStream(path),res);return}
       json(res,404,{error:'Not found'});
      }catch(e){if(res.headersSent){res.destroy();return}if(e instanceof LibraryError)json(res,e.status,{error:e.message});else{console.error('Library operation failed',e.code||e.name);json(res,500,{error:'Ошибка локального хранилища'})}}return;
 }));
 return router;
}
