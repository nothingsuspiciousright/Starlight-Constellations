import {readFile,stat} from 'node:fs/promises';
import {auditRecapExports} from '../lib/recap-source-integrity.js';
const paths=process.argv.slice(2);
if(paths.length!==2){console.error('Usage: node scripts/audit-recap-source.mjs SILLY.jsonl STARLIGHT.jsonl');process.exitCode=1}
else{
 let stage='A';
 try{
  const read=async path=>{if((await stat(path)).size>64*1024*1024)throw Error('EXPORT_TOO_LARGE');return readFile(path,'utf8')};
  const a=await read(paths[0]);stage='B';const b=await read(paths[1]);stage='parse';
  console.log(JSON.stringify(auditRecapExports(a,b),null,2));
 }catch(e){const known=new Set(['ENOENT','EACCES','EXPORT_TOO_LARGE','EMPTY_EXPORT','INVALID_JSON_OR_JSONL','NO_RECOGNIZED_RECORDS']);const code=e.code??e.message;console.error('Recap audit failed at '+stage+': '+(known.has(code)?code:'UNEXPECTED_ERROR'));process.exitCode=1}
}
