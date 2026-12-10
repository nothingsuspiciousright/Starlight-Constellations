import express from 'express';
import {LibraryError} from './library-store.js';
import {recoverableInterruption} from './recovery-vault.js';

// Mount the existing local generation contract in an Express Router.
// Provider transport, payload assembly, response handling and history persistence
// remain in the existing generation service.
export function createGenerationRouter({json,generate,credentials,tracked}){
 const router=express.Router({caseSensitive:true,strict:true});
 router.all(['/api/generate','/api/observatory/preview-swipe'],tracked(async(req,res)=>{
  const host=req.headers.host,url=new URL(req.url,'http://'+host);
     const controller=new AbortController();
     try{
      if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['x-starlight-import']!=='1'||req.headers['content-type']!=='application/json')throw new LibraryError('Local same-origin request required',403);
      let n=0,chunks=[];for await(const chunk of req){n+=chunk.length;if(n>2*1024*1024)throw new LibraryError('Request too large',413);chunks.push(chunk)}
      let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new LibraryError('Invalid JSON')}
      if(!body||typeof body!=='object'||Array.isArray(body))throw new LibraryError('Invalid request');
      if(url.pathname==='/api/observatory/preview-swipe'){
       json(res,200,await generate.previewSwipe(body));return;
      }
      res.on('close',()=>controller.abort());
      res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.flushHeaders();
      const emit=event=>{if(!res.destroyed&&!res.writableEnded)res.write(JSON.stringify(event)+'\n')};
      await generate({...body,connection:await credentials.resolve(body.connection)},controller.signal,emit);res.end();
     }catch(e){const message=e instanceof LibraryError?e.message:controller.signal.aborted?'Generation stopped':'Generation failed';const recoverable=e?.vaultRecoverable===true||recoverableInterruption(e,controller.signal);if(!res.headersSent)json(res,e instanceof LibraryError?e.status:500,{error:message});else if(!res.destroyed&&!res.writableEnded){res.write(JSON.stringify({type:'error',message,recoverable})+'\n');res.end()}}
     return;
 }));
 return router;
}
