import {fork} from 'node:child_process';
import {runtimeFlags,nativeCrash,journalCrash} from './runtime-guard.js';
const entry=new URL('./isolated-runtime-child.js',import.meta.url);
// One request at a time per client, idle shutdown, bounded job duration.
export function createIsolatedClient({timeout=20000,component='tokenizer',idleMs=30000,spawnChild=fork}={}){
 let child=null,pending=null,idle=null,closed=false,sequence=0,queue=Promise.resolve();
 function drop(force=false){
  clearTimeout(idle);idle=null;const p=child;child=null;
  if(p){try{if(force)p.kill('SIGKILL');else if(p.connected)p.disconnect()}catch{}}
 }
 function start(){
  const p=spawnChild(entry,[],{execArgv:[...runtimeFlags(),'--max-old-space-size=256'],stdio:['ignore','ignore','ignore','ipc'],serialization:'advanced',windowsHide:true});child=p;
  p.on('message',m=>{if(p!==child||!pending||m?.id!==pending.id)return;const job=pending;pending=null;clearTimeout(job.timer);if(m.error)job.reject(new Error(m.error));else job.resolve(m.result)});
  const lost=(code,signal)=>{if(p!==child)return;child=null;clearTimeout(idle);idle=null;if(nativeCrash({code,signal}))void journalCrash(component,{code,signal});if(pending){const job=pending;pending=null;clearTimeout(job.timer);job.reject(new Error('Isolated '+component+' stopped; server remains available'))}};
  p.once('exit',lost);p.once('error',()=>lost(null,null));return p;
 }
 function request(op,data){
  const job=queue.catch(()=>{}).then(()=>new Promise((resolve,reject)=>{
   if(closed){reject(new Error('Isolated runtime closed'));return}
   clearTimeout(idle);idle=null;let p;
   try{p=child?.connected?child:start();p.ref?.();p.channel?.ref?.()}catch(e){reject(e);return}
   const id=++sequence;
   const finish=()=>{if(child===p){p.unref?.();p.channel?.unref?.();idle=setTimeout(()=>drop(),idleMs);idle.unref?.()}};
   pending={id,resolve:v=>{finish();resolve(v)},reject:e=>{finish();reject(e)},timer:setTimeout(()=>{const j=pending;pending=null;drop(true);j?.reject(new Error('Isolated '+component+' exceeded time limit'))},timeout)};
   try{p.send({id,op,data},error=>{if(error&&pending?.id===id){const j=pending;pending=null;clearTimeout(j.timer);drop(true);j.reject(new Error('Isolated runtime IPC failed'))}})}catch{const j=pending;pending=null;clearTimeout(j?.timer);drop(true);reject(new Error('Isolated runtime IPC failed'))}
  }));queue=job;return job;
 }
 return {request,close(){closed=true;if(pending){const j=pending;pending=null;clearTimeout(j.timer);drop(true);j.reject(new Error('Isolated runtime closed'))}else drop()}};
}
export async function isolatedTask(op,data,options){const client=createIsolatedClient(options);try{return await client.request(op,data)}finally{client.close()}}
export function createIsolatedTokenizer(){
 const client=createIsolatedClient();
 return {async measure(model,messages,trace=[]){try{return await client.request('measure',{model,messages,trace})}catch{return {status:'unavailable',model}}},async budget(model,messages){try{return await client.request('budget',{model,messages})}catch{return {status:'unavailable',model}}},close:()=>client.close()};
}
