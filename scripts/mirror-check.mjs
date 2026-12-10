// All checks use local fixtures and injected mock fetchers.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readdirSync} from 'node:fs';
const root=fileURLToPath(new URL('../',import.meta.url));
const mirror=readdirSync(new URL('../test/',import.meta.url)).filter(n=>/^mirror-.*\.test\.js$/.test(n)).sort().map(n=>'test/'+n);
const regression=['test/spectrum.test.js','test/tokenized-compile.test.js','test/observatory.test.js','test/generation.test.js'];
const args=['--test',...mirror,...regression];
const r=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit'});
if(r.error){console.error('Mirror suite failed to start:',r.error.code??'UNKNOWN');process.exitCode=1}
else process.exitCode=r.status??1;
