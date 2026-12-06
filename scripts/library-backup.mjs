import {makeBackup,restoreBackup} from '../lib/library-backup.js';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
const root=fileURLToPath(new URL('../.starlight-data/',import.meta.url));
const [mode,source,target]=process.argv.slice(2);
try{
 let result;
 if(mode==='backup'){
  const dest=fileURLToPath(new URL('../.starlight-backups/',import.meta.url));await mkdir(dest,{recursive:true});
  result=await makeBackup(source?resolve(source):process.env.STARLIGHT_DATA||root,target?resolve(target):join(dest,'backup-'+new Date().toISOString().replace(/[:.]/g,'-')));
 }else if(mode==='restore'&&source&&target)result=await restoreBackup(resolve(source),resolve(target));
 else throw Error('Usage: node scripts/library-backup.mjs backup [source] [destination] | restore <backup> <new-directory>');
 console.log('Verified files: '+result.files+'\nDirectory: '+result.directory);
}catch(e){console.error(e.message);process.exitCode=1}
