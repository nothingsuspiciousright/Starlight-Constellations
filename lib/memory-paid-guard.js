// Silent Autonomy: fail closed before paid auxiliary calls. No source text,
// credentials, provider payload or output is stored in this ledger.
import {mkdir,open,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {LibraryError} from './library-store.js';
export function createMemoryPaidGuard(root){
 const directory=story=>{if(typeof story!=='string'||!/^[a-f0-9]{32}$/.test(story))throw new LibraryError('Invalid story ID',400);return join(root,'memory-paid-guard',story)};
 const hold=story=>join(directory(story),'audit-hold');
 const attempted=(story,key)=>join(directory(story),'extract-'+createHash('sha256').update(key).digest('hex'));
 const exists=async path=>{try{await readFile(path);return true}catch(e){if(e.code==='ENOENT')return false;throw e}};
 async function claim(story,path){
  await mkdir(directory(story),{recursive:true,mode:0o700});
  let h;try{h=await open(path,'wx',0o600)}catch(e){if(e.code==='EEXIST')return false;throw e}
  try{await h.writeFile('1');await h.sync()}finally{await h.close()}
  return true;
 }
 return {
  awaitingAudit:story=>exists(hold(story)),
  async beginAudit(story,{automatic=false}={}){
   const fresh=await claim(story,hold(story));
   if(!fresh&&automatic)throw new LibraryError('Previous audit requires explicit consent; automatic paid request blocked',409);
  },
  async completeAudit(story){await rm(hold(story),{force:true})},
  async beginExtraction(story,key){
   if(!await claim(story,attempted(story,key)))throw new LibraryError('Automatic extraction already attempted; explicit manual retry required',409);
  }
 };
}
