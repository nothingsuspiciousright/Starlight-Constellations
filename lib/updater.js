// Local, current-branch-only updater. No shell, force, arbitrary remote, or secret output.
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {createServer,createConnection} from 'node:net';
import {mkdir,mkdtemp,open,readFile,readdir,realpath,rm,symlink,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
const exec=promisify(execFile);
const shaOK=s=>typeof s==='string'&&/^[a-f0-9]{40,64}$/.test(s);
const error=(message,status=409)=>Object.assign(new Error(message),{status,public:true});
async function git(cwd,args,{timeout=12000,message='Git command failed'}={}){
 try{return (await exec('git',args,{cwd,timeout,maxBuffer:2*1024*1024,windowsHide:true,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'Never'}})).stdout.trim()}
 catch(e){if(e.code==='ENOENT')throw error('Git is not installed',503);throw error(message)}
}
async function checkout(cwd){
 let top,dir;
 try{top=await git(cwd,['rev-parse','--show-toplevel']);dir=await git(cwd,['rev-parse','--absolute-git-dir'])}
 catch(e){if(e.status===503)throw e;throw error('This is not a Git checkout; use a Git clone to update')}
 if(await realpath(top)!==await realpath(cwd))throw error('Application directory is not the Git checkout root');
 return {dir,top};
}
async function lock(dir,fn){
 const path=join(dir,'starlight-update.lock');let h;
 try{h=await open(path,'wx',0o600)}catch(e){if(e.code==='EEXIST')throw error('Another update or launcher is active; retry after it finishes');throw e}
 try{await h.writeFile(String(process.pid));return await fn()}
 finally{await h.close();await rm(path,{force:true})}
}
function processStatus(pid){if(!Number.isSafeInteger(pid)||pid<1)return 'absent';try{process.kill(pid,0);return 'alive'}catch(e){return e.code==='ESRCH'?'absent':e.code==='EPERM'?'denied':'unknown'}}
function alive(pid){return processStatus(pid)==='alive'}
// A process-owned loopback endpoint identifies the actual launcher session.
// The OS closes it even on SIGKILL; it does not rely on readable /proc files.
async function createSessionLease(id){
 const server=createServer(socket=>{socket.on('error',()=>{});socket.end(id+'\n')});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{server.removeListener('error',reject);resolve()})});
 server.unref();
 return {port:server.address().port,close:()=>new Promise(resolve=>server.close(()=>resolve()))};
}
async function probeSession(port,id){
 if(!Number.isInteger(port)||port<1||port>65535)throw error('Invalid launcher session endpoint');
 return new Promise(resolve=>{
  let result='',done=false;
  const socket=createConnection({host:'127.0.0.1',port});
  const finish=value=>{if(done)return;done=true;socket.destroy();resolve(value)};
  socket.setTimeout(1000);
  socket.on('data',b=>{result+=b.toString('utf8');if(result.includes('\n'))finish(result===id+'\n'?'alive':'absent');else if(result.length>100)finish('absent')});
  socket.on('end',()=>finish(result===id+'\n'?'alive':'absent'));
  socket.on('error',e=>finish(e.code==='ECONNREFUSED'?'absent':'unknown'));
  socket.on('timeout',()=>finish('unknown'));
 });
}
const procPlatform=process.platform==='linux'||process.platform==='android';
// Linux/Termux can reuse a PID after a launcher is killed. Match its birth
// tick and boot ID instead of treating every live process as Starlight.
async function processIdentity(pid){
 if(!procPlatform||!Number.isSafeInteger(pid)||pid<1)return null;
 try{
  const stat=await readFile('/proc/'+pid+'/stat','utf8'),end=stat.lastIndexOf(')');
  if(end<0)return null;
  const fields=stat.slice(end+1).trim().split(/\s+/),start=fields[19];
  if(!/^\d+$/.test(start??''))return null;
  let boot=null;try{boot=(await readFile('/proc/sys/kernel/random/boot_id','utf8')).trim()||null}catch{}
  return {start,boot,dead:fields[0]==='Z'||fields[0]==='X'};
 }catch{return null}
}
async function sessionAlive(v,ownPid,top,id){
 if(v.lease!==undefined){const result=await probeSession(v.lease,id);if(result==='unknown')throw error('Cannot verify another launcher session; stop other instances first');return result==='alive'}
 const status=processStatus(v.pid);
 if(status==='absent')return false;
 // On Android a recycled PID may belong to an inaccessible foreign app.
 // EPERM is not proof that a Termux-owned launcher exists.
 if(status==='denied'&&procPlatform)return false;
 if(status!=='alive')throw error('Cannot verify another launcher session; stop other instances first');
 const current=await processIdentity(v.pid);
 if(current?.dead)return false;
 if(v.identity?.start&&current){
  if(v.identity.start!==current.start||v.identity.boot&&current.boot&&v.identity.boot!==current.boot)return false;
  return true;
 }
 // Legacy files contained only a PID. A different old ID pointing to
 // the current parent is a recycled PID, not a second launcher.
 if(v.pid===ownPid)return false;
 if(procPlatform){
  try{
   const args=(await readFile('/proc/'+v.pid+'/cmdline','utf8')).split('\0').filter(Boolean);
   if(args.length&&!args.slice(1).some(a=>/(?:^|\/)scripts\/launcher\.mjs$/.test(a)))return false;
   // Compare checkout when the kernel permits reading the target cwd.
   // A different cwd alone is not proof if an absolute launcher path is used.
   const launcher=args.slice(1).find(a=>/(?:^|\/)scripts\/launcher\.mjs$/.test(a));
   if(launcher){
    try{const cwd=await realpath('/proc/'+v.pid+'/cwd');if(await realpath(resolve(cwd,launcher))!==await realpath(join(top,'scripts','launcher.mjs')))return false}catch{}
   }
  }catch{}
 }
 // On unsupported platforms or unreadable process metadata fail closed.
 return true;
}
export async function registerUpdaterSession(cwd){
 let c;try{c=await checkout(cwd)}catch(e){if(e.public)return null;throw e}
 const sessions=join(c.dir,'starlight-sessions'),id=randomUUID(),path=join(sessions,id+'.json');
 const identity=await processIdentity(process.pid),lease=await createSessionLease(id);
 try{await lock(c.dir,async()=>{await mkdir(sessions,{recursive:true});const h=await open(path,'wx',0o600);try{await h.writeFile(JSON.stringify({pid:process.pid,lease:lease.port,identity:identity?{start:identity.start,boot:identity.boot}:{unavailable:true}}));await h.sync()}finally{await h.close()}})}
 catch(e){await lease.close();await rm(path,{force:true});throw e}
 let closed=false;
 return {id,close:async()=>{if(closed)return;closed=true;try{await rm(path,{force:true})}finally{await lease.close()}}};
}
async function checkSessions(dir,id,pid,top){
 if(!id||!Number.isSafeInteger(pid)||pid<1||!/^[a-f0-9-]{36}$/.test(id))throw error('Start Starlight with its launcher to enable automatic restart');
 const sessions=join(dir,'starlight-sessions');let names;try{names=await readdir(sessions)}catch{throw error('Launcher session is unavailable')}
 let own=false;
 for(const n of names){
  if(!/^[a-f0-9-]{36}\.json$/.test(n))continue;
  let v;try{v=JSON.parse(await readFile(join(sessions,n),'utf8'))}catch{throw error('Cannot verify all launcher sessions; stop other instances first')}
  if(n===id+'.json'){own=v.pid===pid&&alive(pid)&&(v.lease===undefined||await probeSession(v.lease,id)==='alive');continue}
  if(await sessionAlive(v,pid,top,n.slice(0,-5)))throw error('Another Starlight instance is running from this checkout; close it first');
  // Only remove the record after its session is positively ruled out.
  await rm(join(sessions,n),{force:true});
 }
 if(!own)throw error('Launcher session is not valid');
}
export async function assertExclusiveLauncher(cwd,session,pid){const c=await checkout(cwd);return checkSessions(c.dir,session,pid,c.top)}
async function state(cwd){
 const branch=await git(cwd,['symbolic-ref','--quiet','--short','HEAD'],{message:'Detached HEAD; switch to a branch first'});
 const head=await git(cwd,['rev-parse','--verify','HEAD']);
 const upstream=await git(cwd,['rev-parse','--abbrev-ref','--symbolic-full-name','@{upstream}'],{message:'Current branch has no tracking branch'});
 const target=await git(cwd,['rev-parse','--verify','@{upstream}'],{message:'Tracking branch unavailable'});
 const remote=await git(cwd,['config','--get','branch.'+branch+'.remote'],{message:'Current branch has no remote'});
 if(!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(remote)||!shaOK(head)||!shaOK(target))throw error('Unsupported Git tracking configuration');
 const counts=(await git(cwd,['rev-list','--left-right','--count',head+'...'+target])).split(/\s+/).map(Number);
 if(counts.length!==2||counts.some(n=>!Number.isSafeInteger(n)||n<0))throw error('Unable to verify branch history');
 const dirty=!!await git(cwd,['status','--porcelain=v1','--untracked-files=normal'],{message:'Unable to check local changes'});
 return {branch,head,upstream,target,remote,ahead:counts[0],behind:counts[1],dirty};
}
const publicState=({remote,...s})=>({...s,available:s.behind>0&&s.ahead===0,blocked:s.dirty?'Local changes must be committed or removed manually':s.ahead>0?'Local branch has commits not present upstream':null});
async function fetchTracked(cwd,remote){await git(cwd,['fetch','--no-tags','--no-recurse-submodules',remote],{timeout:180000,message:'Fetch failed. Check your internet connection and existing Git authentication; no forced update performed.'})}
export async function inspectUpdate(cwd,{fetchRemote=false}={}){
 const c=await checkout(cwd);
 if(!fetchRemote)return publicState(await state(cwd));
 return lock(c.dir,async()=>{const before=await state(cwd);await fetchTracked(cwd,before.remote);return publicState(await state(cwd))});
}
const dependencyFields=['dependencies','devDependencies','optionalDependencies','peerDependencies','engines','packageManager'];
async function compatible(cwd,head,target){
 let before,after;
 try{before=JSON.parse(await git(cwd,['show',head+':package.json']));after=JSON.parse(await git(cwd,['show',target+':package.json']))}catch{throw error('Cannot verify target package; update manually')}
 if(dependencyFields.some(k=>JSON.stringify(before[k]??null)!==JSON.stringify(after[k]??null)))throw error('This update changes runtime requirements; use the documented manual update');
 // Never silently fast-forward across changed vendor pins or remote definitions.
 const upstreamLayout=ref=>git(cwd,['ls-tree',ref,'--','.gitmodules','vendor/sillytavern'],{message:'Cannot verify pinned upstream layout'});
 if(await upstreamLayout(head)!==await upstreamLayout(target))throw error('This update changes the pinned SillyTavern source; use the documented manual update');
 await git(cwd,['cat-file','-e',target+':scripts/launcher.mjs'],{message:'Target does not contain the supported launcher'});
 await git(cwd,['cat-file','-e',target+':server.js'],{message:'Target server is missing'});
}
// Check the exact upstream tree in an isolated checkout before changing HEAD.
async function candidateStartup(cwd,target){
 const temp=await mkdtemp(join(tmpdir(),'starlight-update-check-')),tree=join(temp,'checkout'),data=join(temp,'data');
 let added=false;
 try{
  await git(cwd,['worktree','add','--detach',tree,target],{timeout:180000,message:'Cannot prepare isolated update check'});added=true;
  const paths=(await git(tree,['ls-files','--','server.js','lib','public','scripts'])).split('\n').filter(p=>/\.(?:mjs|cjs|js)$/.test(p));
  if(!paths.includes('server.js')||paths.length>1000)throw error('Cannot verify candidate source list');
  for(const path of paths){
   try{await exec(process.execPath,['--check',path],{cwd:tree,timeout:10000,windowsHide:true,maxBuffer:65536})}
   catch{throw error('Update blocked: syntax check failed in '+path.slice(0,200)+'. Current version unchanged.')}
  }
  // Runtime requirements have already been compared. Reuse installed packages
  // for the isolated smoke check without changing the real checkout.
  const modules=join(cwd,'node_modules');
  try{if((await stat(modules)).isDirectory())await symlink(await realpath(modules),join(tree,'node_modules'),process.platform==='win32'?'junction':'dir')}catch(e){if(e.code!=='ENOENT')throw error('Cannot link installed dependencies for candidate verification')}
  // The actual server uses loopback only; PORT=0 requests an ephemeral port.
  // Never give the candidate access to the selected library or its launcher.
  const env={...process.env,PORT:'0',STARLIGHT_DATA:data,STARLIGHT_LIBRARY_BASE_ONLY:'1',STARLIGHT_SUPERVISOR_PID:'',STARLIGHT_SUPERVISOR_SESSION:''};
  await new Promise((resolve,reject)=>{
   const child=spawn(process.execPath,['server.js'],{cwd:tree,env,stdio:['ignore','pipe','pipe'],windowsHide:true});
   let ready=false,output='',failed=false;
   const timer=setTimeout(()=>{failed=true;child.kill('SIGKILL')},30000);
   child.stdout.on('data',b=>{output=(output+b.toString()).slice(-8192);if(!ready&&output.includes('First Light: http://127.0.0.1:')){ready=true;child.kill('SIGKILL')}});
   child.stderr.resume();
   child.once('error',()=>{clearTimeout(timer);reject(error('Update blocked: candidate process failed to start. Current version unchanged.'))});
   child.once('close',()=>{clearTimeout(timer);if(ready&&!failed)resolve();else reject(error('Update blocked: candidate server did not start. Current version unchanged.'))});
  });
 }finally{
  if(added){await rm(join(tree,'node_modules'),{force:true}).catch(e=>{if(e.code!=='ENOENT')throw e});}
  if(added)await git(cwd,['worktree','remove','--force',tree],{timeout:30000,message:'Candidate check cleanup failed; current version unchanged'});
  await rm(temp,{recursive:true,force:true});
 }
}
export async function applyUpdate(cwd,{expected,target,session,pid}={}){
 if(!shaOK(expected)||!shaOK(target))throw error('Check for updates first',400);
 const c=await checkout(cwd);
 return lock(c.dir,async()=>{
  await checkSessions(c.dir,session,pid,c.top);
  let s=await state(cwd);
  if(s.head!==expected||s.target!==target||s.dirty||s.ahead||!s.behind)throw error('Branch or working tree changed; check again. No update performed.');
  await fetchTracked(cwd,s.remote);
  s=await state(cwd);
  if(s.head!==expected||s.target!==target||s.dirty||s.ahead||!s.behind)throw error('Upstream or working tree changed; check again. No update performed.');
  await compatible(cwd,expected,target);
  await candidateStartup(cwd,target);
  s=await state(cwd);
  if(s.head!==expected||s.target!==target||s.dirty||s.ahead||!s.behind)throw error('Branch changed during candidate verification; no update performed.');
  // No reset, stash, rebase or arbitrary browser-provided ref. Only this verified upstream commit.
  await git(cwd,['merge','--ff-only','--no-edit','--no-autostash',target],{timeout:180000,message:'Fast-forward failed. Inspect Git status manually; no forced reset performed.'});
  return {head:target,branch:s.branch};
 });
}
