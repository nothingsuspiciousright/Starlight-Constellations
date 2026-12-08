import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
test('all public JavaScript modules are registered as JavaScript routes',async()=>{
 const source=await readFile(new URL('../server.js',import.meta.url),'utf8');
 const routes=new Set([...source.matchAll(/\['\/([^']+\.js)',\['([^']+\.js)','text\/javascript'\]\]/g)].filter(m=>m[1]===m[2]).map(m=>m[1]));
 const files=(await readdir(new URL('../public/',import.meta.url))).filter(name=>name.endsWith('.js'));
 assert.deepEqual(files.filter(name=>!routes.has(name)),[]);
});
