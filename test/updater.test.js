import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,copyFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {inspectUpdate,applyUpdate,registerUpdaterSession} from '../lib/updater.js';
const exec=promisify(execFile);
const git=async(cwd,...args)=>(await exec('git',args,{cwd,windowsHide:true,env:{...process.env,GIT_TERMINAL_PROMPT:'0'}})).stdout.trim();
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'starlight-update-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const remote=join(root,'remote.git'),writer=join(root,'writer'),client=join(root,'client');
 await git(root,'init','--bare',remote);await mkdir(writer);await git(writer,'init','-b','main');
 await git(writer,'config','user.name','Updater Test');await git(writer,'config','user.email','updater@example.invalid');
 await mkdir(join(writer,'scripts'));await writeFile(join(writer,'scripts','launcher.mjs'),'// fixture');
 await writeFile(join(writer,'server.js'),'// first');await writeFile(join(writer,'package.json'),'{"name":"fixture","version":"1.0.0","engines":{"node":">=22"}}');
 await git(writer,'add','.');await git(writer,'commit','-m','initial');await git(writer,'remote','add','origin',remote);await git(writer,'push','-u','origin','main');await git(root,'clone','-b','main',remote,client);
 const session=await registerUpdaterSession(client);assert.ok(session);t.after(()=>session.close().catch(()=>{}));
 const startup='\nconsole.log("First Light: http://127.0.0.1:0");setInterval(()=>{},1000);';
 const publish=async(text,{broken=false}={})=>{await writeFile(join(writer,'server.js'),text+(broken?'':startup));await git(writer,'add','.');await git(writer,'commit','-m','update');await git(writer,'push')};
 return {root,writer,client,session,publish,startup};
}
test('updater only fast-forwards verified current upstream, rejects dirty tree, other sessions and stale target',async t=>{
 const {root,client,session,publish,startup}=await fixture(t);
 const args=v=>({expected:v.head,target:v.target,session:session.id,pid:process.pid});
 const data=join(root,'user-data');await writeFile(data,'private');
 await publish('// second');
 let info=await inspectUpdate(client,{fetchRemote:true});assert.equal(info.available,true);assert.equal(info.behind,1);assert.equal(info.branch,'main');
 await writeFile(join(client,'local.txt'),'local');
 await assert.rejects(applyUpdate(client,args(info)),/working tree changed/);
 await rm(join(client,'local.txt'));
 const second=await registerUpdaterSession(client);
 try{await assert.rejects(applyUpdate(client,args(info)),/Another Starlight instance/)}finally{await second.close()}
 await publish('// third');await assert.rejects(applyUpdate(client,args(info)),/Upstream or working tree changed/);
 info=await inspectUpdate(client,{fetchRemote:true});assert.equal(info.behind,2);
 const result=await applyUpdate(client,args(info));assert.equal(result.head,info.target);
 assert.equal((await readFile(join(client,'server.js'),'utf8')).replace(/\r\n/g,'\n'),'// third'+startup);
 assert.equal(await readFile(data,'utf8'),'private');assert.equal((await inspectUpdate(client)).available,false);
});
test('updater refuses dependency changes before touching checkout',async t=>{
 const {writer,client,session,publish}=await fixture(t);
 await writeFile(join(writer,'package.json'),'{"name":"fixture","version":"2.0.0","dependencies":{"new":"1.0.0"},"engines":{"node":">=22"}}');await publish('// dependencies changed');
 const info=await inspectUpdate(client,{fetchRemote:true});
 await assert.rejects(applyUpdate(client,{expected:info.head,target:info.target,session:session.id,pid:process.pid}),/runtime requirements/);
 assert.equal(await git(client,'rev-parse','HEAD'),info.head);
});
test('launcher restarts child exactly on update exit code',async t=>{
 const {client,root}=await fixture(t);
 await mkdir(join(client,'lib'));await copyFile(fileURLToPath(new URL('../lib/updater.js',import.meta.url)),join(client,'lib','updater.js'));
 await copyFile(fileURLToPath(new URL('../scripts/launcher.mjs',import.meta.url)),join(client,'scripts','launcher.mjs'));
 // Fixture package lacks type:module; mark it explicitly for Node versions which need it.
 await writeFile(join(client,'package.json'),'{"type":"module"}');
 const marker=join(root,'restart-count');
 await writeFile(join(client,'server.js'),"import {existsSync,writeFileSync} from 'node:fs';const p=process.env.TEST_RESTART_COUNT;if(!existsSync(p)){writeFileSync(p,'first');process.exit(75)}writeFileSync(p,'second');");
 const r=await exec(process.execPath,[join(client,'scripts','launcher.mjs'),'--open'],{cwd:client,env:{...process.env,TEST_RESTART_COUNT:marker},timeout:20000,windowsHide:true});
 assert.match(r.stdout,/Restarting updated Starlight/);assert.equal(await readFile(marker,'utf8'),'second');
});

test('updater refuses broken candidate syntax and startup without advancing HEAD',async t=>{
 const {root,client,session,publish}=await fixture(t),data=join(root,'sentinel');await writeFile(data,'untouched');
 const args=v=>({expected:v.head,target:v.target,session:session.id,pid:process.pid});
 await publish("const broken = ;",{broken:true});
 let info=await inspectUpdate(client,{fetchRemote:true});
 await assert.rejects(applyUpdate(client,args(info)),/syntax check failed/);
 assert.equal(await git(client,'rev-parse','HEAD'),info.head);
 await publish("throw Error('startup failure')",{broken:true});
 info=await inspectUpdate(client,{fetchRemote:true});
 await assert.rejects(applyUpdate(client,args(info)),/candidate server did not start/);
 assert.equal(await git(client,'rev-parse','HEAD'),info.head);
 assert.equal(await readFile(data,'utf8'),'untouched');
});
