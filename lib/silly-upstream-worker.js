// Private, single-request Express host for the unmodified upstream router.
// A real HTTP socket is necessary because upstream owns disconnect and SSE piping.
import {workerData,parentPort} from 'node:worker_threads';
import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const requireUpstream=createRequire(new URL('../vendor/sillytavern/package.json',import.meta.url));
const express=requireUpstream('express');

// Upstream logs full prompt/response bodies at debug level and can include provider
// errors. Keep private content and credentials out of Starlight's shared console.
for(const name of ['debug','info','log','warn','error'])console[name]=()=>{};
const {body,key,directory,token}=workerData;
globalThis.DATA_ROOT=directory;
globalThis.COMMAND_LINE_ARGS={};
const {setConfigFilePath}=await import('../vendor/sillytavern/src/util.js');
setConfigFilePath(fileURLToPath(new URL('../vendor/sillytavern/default/config.yaml',import.meta.url)));
const {router}=await import('../vendor/sillytavern/src/endpoints/backends/chat-completions.js');
if(key){
 const id=randomUUID();
 await writeFile(join(directory,'secrets.json'),JSON.stringify({api_key_custom:[{id,value:key,label:'Starlight request',active:true}]}),{mode:0o600,flag:'wx'});
 body.custom_auth={version:1,auth:{mode:'bearer',required:true},credential:{mode:'reference',key:'api_key_custom',id,endpoint:body.custom_url}};
}else{
 body.custom_auth={version:1,auth:{mode:'none'},credential:{mode:'none'}};
}
const app=express();
app.disable('x-powered-by');
let used=false;
app.use((req,res,next)=>{
 if(used||req.method!=='POST'||req.path!=='/api/backends/chat-completions/generate'||req.headers['x-starlight-worker-token']!==token)return res.sendStatus(404);
 used=true;
 req.body=body;
 req.user={directories:{root:directory}};
 // Upstream forwards the SSE bytes without setting their Content-Type.
 if(body.stream)res.set('Content-Type','text/event-stream');
 next();
});
app.use('/api/backends/chat-completions',router);
app.use((err,req,res,next)=>{if(res.headersSent)return res.destroy();res.status(502).json({error:true})});
const server=app.listen(0,'127.0.0.1',()=>parentPort.postMessage({port:server.address().port}));
