import {createHash} from 'node:crypto';
import {createReadStream,constants} from 'node:fs';
import {mkdir,readdir,lstat,copyFile,readFile,writeFile,rm,realpath} from 'node:fs/promises';
import {join,resolve,dirname,relative,isAbsolute} from 'node:path';
const idPattern=/^[a-f0-9]{64}$/;
const pathPattern=/^entries\/([a-f0-9]{64})\/(original\.jsonl|meta\.json|state\/\d{10}\.json)$/;
async function checksum(path){const hash=createHash('sha256');let bytes=0;for await(const b of createReadStream(path)){hash.update(b);bytes+=b.length}return {sha256:hash.digest('hex'),bytes}}
async function regular(path){if(!(await lstat(path)).isFile())throw Error('Not a regular file: '+path)}
async function directory(path){if(!(await lstat(path)).isDirectory())throw Error('Not a regular directory: '+path)}
async function destination(source,target){
 const src=await realpath(source),parent=await realpath(dirname(resolve(target))),dst=join(parent,resolve(target).split(/[\\/]/).at(-1));
 const rel=relative(src,dst),back=relative(dst,src);
 const inside=r=>r===''||(!r.startsWith('..')&&!isAbsolute(r));
 if(inside(rel)||inside(back))throw Error('Source and destination must be separate directories');
 return {src,dst};
}
async function inventory(root){
 const dir=join(root,'entries');await directory(dir);const paths=[];
 for(const id of (await readdir(dir)).sort()){
  if(!idPattern.test(id))throw Error('Unexpected library entry: '+id);
  const entry=join(dir,id);await directory(entry);
  paths.push('entries/'+id+'/original.jsonl','entries/'+id+'/meta.json');
  const state=join(entry,'state');let names;
  try{await directory(state);names=await readdir(state)}catch(e){if(e.code==='ENOENT')continue;throw e}
  for(const name of names.sort())if(/^\d{10}\.json$/.test(name))paths.push('entries/'+id+'/state/'+name);else if(!name.endsWith('.tmp'))throw Error('Unexpected revision file: '+name);
 }
 return paths;
}
async function inspect(root,paths){
 const files=[];
 for(const path of paths){
  const m=pathPattern.exec(path);if(!m)throw Error('Invalid backup path');
  const full=join(root,path);await regular(full);const data=await checksum(full);
  if(m[2]==='original.jsonl'&&data.sha256!==m[1])throw Error('Original checksum mismatch: '+m[1]);
  if(m[2]==='meta.json'){const meta=JSON.parse(await readFile(full,'utf8'));if(meta.id!==m[1]||meta.schema!==1)throw Error('Invalid original metadata: '+m[1])}
  files.push({path,...data});
 }
 return files;
}
function equal(a,b){return a.length===b.length&&a.every((x,i)=>x.path===b[i].path&&x.sha256===b[i].sha256&&x.bytes===b[i].bytes)}
async function copySet(src,dst,files){
 await mkdir(dst); // exclusive: never overwrite an existing directory
 try{
  await mkdir(join(dst,'entries'));
  for(const f of files){const dest=join(dst,f.path);await mkdir(dirname(dest),{recursive:true});await copyFile(join(src,f.path),dest,constants.COPYFILE_EXCL)}
  if(!equal(files,await inspect(dst,await inventory(dst))))throw Error('Copied bytes failed verification');
 }catch(e){await rm(dst,{recursive:true,force:true});throw e}
}
export async function makeBackup(source,target){
 const {src,dst}=await destination(source,target);const files=await inspect(src,await inventory(src));
 await copySet(src,dst,files);
 try{
  if(!equal(files,await inspect(src,await inventory(src))))throw Error('Source changed during backup; stop server and retry');
  await writeFile(join(dst,'manifest.json'),JSON.stringify({schema:1,createdAt:new Date().toISOString(),files},null,2)+'\n',{flag:'wx',mode:0o600});
 }catch(e){await rm(dst,{recursive:true,force:true});throw e}
 return {directory:dst,files:files.length};
}
export async function restoreBackup(source,target){
 const {src,dst}=await destination(source,target);const manifestPath=join(src,'manifest.json');await regular(manifestPath);
 if((await lstat(manifestPath)).size>16*1024*1024)throw Error('Manifest too large');
 const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
 if(manifest.schema!==1||!Array.isArray(manifest.files)||!manifest.files.every(f=>f&&pathPattern.test(f.path)&&idPattern.test(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>=0))throw Error('Invalid manifest');
 const files=await inspect(src,await inventory(src));
 if(!equal(manifest.files,files))throw Error('Backup manifest mismatch');
 await copySet(src,dst,files);
 return {directory:dst,files:files.length};
}
