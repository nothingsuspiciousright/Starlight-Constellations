import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';

test('every relative static JavaScript import in served modules has an explicit server route',async()=>{
 const server=await readFile(new URL('../server.js',import.meta.url),'utf8');
 const routes=new Map([...server.matchAll(/\['(\/[^']+)',\['([^']+\.js)','text\/javascript'\]\]/g)].map(m=>[m[1],m[2]]));
 assert(routes.has('/shell.js'));
 assert.equal(routes.get('/stscript-editor.js'),'stscript-editor.js','STscript editor must be reachable by browser imports');
 assert.equal(routes.get('/stscript-dialog.js'),'stscript-dialog.js','Oracle module must be reachable by browser imports');
 assert.equal(routes.get('/celestial-library.js'),'celestial-library.js','Reference library must be reachable by browser imports');
 assert.equal(routes.get('/cognitive-tools.js'),'cognitive-tools.js','Cognitive Tools must be reachable by browser imports');
 assert.equal(routes.get('/memory-live.js'),'memory-live.js','Memory stream module must be reachable by browser imports');
 assert.equal(routes.get('/gemini-safety.js'),'gemini-safety.js','Gemini settings module must be reachable by browser imports');
 const files=new Set(await readdir(new URL('../public/',import.meta.url)));
 const missing=[];
 for(const [route,file] of routes){
  assert(files.has(file),'Missing served file '+file);
  const source=await readFile(new URL('../public/'+file,import.meta.url),'utf8');
  for(const m of source.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"](\.\/[^'"\n]+\.js)['"]/g)){
   const target=new URL(m[1],'http://localhost'+route).pathname;
   if(!routes.has(target))missing.push(file+' → '+target);
  }
 }
 assert.deepEqual(missing,[]);
});
