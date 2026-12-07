import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {scanMigration} from '../lib/migration-scan.js';
import {createMigrationSnapshot} from '../lib/migration-copy.js';
import {createLibrary} from '../lib/library-store.js';
import {createIdentity} from '../lib/identity-store.js';
import {createNarrative} from '../lib/narrative-store.js';

test('lazy snapshot indexes identical independent chats and materializes only requested story',async t=>{
 const tmp=await mkdtemp(join(tmpdir(),'starlight-lazy-'));t.after(()=>rm(tmp,{recursive:true,force:true}));
 const source=join(tmp,'source'),active=join(tmp,'active');
 await mkdir(join(source,'characters'),{recursive:true});await mkdir(join(source,'chats/A'),{recursive:true});await mkdir(active);
 await writeFile(join(source,'settings.json'),'{}');
 await writeFile(join(source,'characters/A.json'),'{"name":"A","description":"D"}');
 const chat='{"chat_metadata":{}}\n'+JSON.stringify({name:'A',mes:'hello',swipes:['hello','other'],swipe_id:0,extra:{memory:'old memory'},unknown:9})+'\n';
 await writeFile(join(source,'chats/A/one.jsonl'),chat);await writeFile(join(source,'chats/A/two.jsonl'),chat);
 const scan=await scanMigration(source,{validate:true});
 const v=await createMigrationSnapshot(active,{source,fingerprint:scan.validation.fingerprint,lazy:true});
 assert.equal(v.stats.lazyStories,2);
 const library=createLibrary(v.root),identity=createIdentity(v.root),narrative=createNarrative(v.root,library,identity);
 const a=await narrative.list();assert.equal(a.stories.length,2);assert.ok(a.stories.every(s=>s.lazy));assert.notEqual(a.stories[0].id,a.stories[1].id);
 assert.deepEqual(await readdir(join(v.root,'objects')),[]);
 const id=a.stories[0].id;assert.equal((await narrative.snapshot(id)).lazy,true);
 const [one,two]=await Promise.all([narrative.materialize(id),narrative.materialize(id)]);
 assert.equal(one.id,id);assert.deepEqual(one,two);assert.equal(one.lazy,undefined);
 const b=await narrative.list();assert.equal(b.stories.filter(s=>s.lazy).length,1);assert.equal(b.stories.length,2);
 const rows=[];for await(const row of narrative.contextRows(id))rows.push(row);
 assert.equal(rows[0].unknown,9);assert.deepEqual(rows[0].swipes,['hello','other']);assert.equal((await narrative.memory(id)).memory.summary.text,'old memory');assert.equal((await narrative.memory(id)).memory.summaryEnabled,false);
 const remaining=b.stories.find(s=>s.lazy);await writeFile(join(v.root,'migration-sources','chats/A',remaining.title+'.jsonl'),'corrupt');await assert.rejects(narrative.materialize(remaining.id),/изменился|SHA-256/);
 assert.equal(await readFile(join(source,'chats/A/one.jsonl'),'utf8'),chat);
});

test('lazy copy resumes verified files after cancellation, repairs damaged cache and publishes once',async t=>{
 const tmp=await mkdtemp(join(tmpdir(),'starlight-resume-'));t.after(()=>rm(tmp,{recursive:true,force:true}));
 const source=join(tmp,'source'),active=join(tmp,'active');
 await mkdir(join(source,'characters'),{recursive:true});await mkdir(join(source,'chats/A'),{recursive:true});await mkdir(active);
 await writeFile(join(source,'settings.json'),'{}');
 await writeFile(join(source,'characters/A.json'),'{"name":"A","description":"D"}');
 for(const name of ['one','two','three'])await writeFile(join(source,'chats/A',name+'.jsonl'),JSON.stringify({name:'A',mes:name})+'\n');
 const scan=await scanMigration(source,{validate:true}),fingerprint=scan.validation.fingerprint,opts={source,fingerprint,lazy:true};
 const cancel=new AbortController();
 await assert.rejects(createMigrationSnapshot(active,{...opts,signal:cancel.signal,progress:p=>{if(p.phase==='copy'&&p.done===2)cancel.abort()}}));
 const cache=join(active+'.migrations','.resume-'+fingerprint);
 const children=await readdir(active+'.migrations');assert.deepEqual(children,['.resume-'+fingerprint]);
 // A damaged checkpoint must never be treated as valid or injected into a story.
 const saved=await readdir(join(cache,'chats','A'));assert.equal(saved.length,2);
 const damaged=join(cache,'chats','A',saved[0]);await writeFile(damaged,'invalid');
 const resumed=await createMigrationSnapshot(active,opts);
 assert.equal(resumed.stats.copied,4);assert.equal(resumed.stats.reusedCopies,1);assert.equal(resumed.stats.lazyStories,3);assert.equal(resumed.stats.characters,1);
 assert.equal(await readFile(join(resumed.root,'migration-sources','characters','A.json'),'utf8'),'{"name":"A","description":"D"}');
 assert.equal((await createMigrationSnapshot(active,opts)).reused,true);
 assert.deepEqual(await readdir(active+'.migrations'),[fingerprint+'-lazy']);
});
