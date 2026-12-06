// Local profile secrets: not served as files, not part of library backup.
import {mkdir,readFile,open,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {endpoint} from './model-catalog.js';
import {LibraryError} from './library-store.js';
const valid=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);
const fail=(s,status=400)=>{throw new LibraryError(s,status)};
export function createCredentials(root){
 const dir=join(root,'credentials');
 const path=id=>{if(!valid(id))fail('Invalid profile ID');return join(dir,id+'.json')};
 async function read(id){const file=path(id);try{const v=JSON.parse(await readFile(file,'utf8'));if(typeof v.key!=='string'||typeof v.origin!=='string')throw Error('Invalid credentials');return v}catch(e){if(e.code==='ENOENT')return null;throw e}}
 async function set(id,address,key){
  const file=path(id),origin=endpoint(address).origin;
  if(typeof key!=='string'||!key||key.length>8192||/[\r\n]/.test(key))fail('Invalid API key');
  await mkdir(dir,{recursive:true,mode:0o700});const tmp=file+'.'+randomUUID()+'.tmp';
  try{const h=await open(tmp,'wx',0o600);try{await h.writeFile(JSON.stringify({origin,key}));await h.sync()}finally{await h.close()}await rename(tmp,file)}finally{await rm(tmp,{force:true})}
 }
 async function status(id,address){const v=await read(id);return {saved:!!v&&v.origin===endpoint(address).origin}}
 async function clear(id){await rm(path(id),{force:true})}
 async function resolve(config){
  if(!config||typeof config!=='object')fail('Connection required');
  if(config.key)return config;
  if(!config.profileId)return config;
  if(config.keyless&&!valid(config.profileId))return {...config,key:''};
  const v=await read(config.profileId);
  if(!v||v.origin!==endpoint(config.endpoint).origin){if(config.keyless)return {...config,key:''};fail('API key not saved for this server',422)}
  return {...config,key:v.key};
 }
 return {set,status,clear,resolve};
}
