// Only synthetic conversation storage fixtures; no model requests or credentials.
// Run against two fresh loopback-only test instances (see conformance.yml).
import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID,createHash} from 'node:crypto';

const star='http://127.0.0.1:8787',silly='http://127.0.0.1:8000';
async function request(base,path,options={}){
 assert.ok(path.startsWith('/')&&!path.startsWith('//'));
 const headers=base===star?{...(starHeaders['X-Starlight-Instance']?{'X-Starlight-Instance':starHeaders['X-Starlight-Instance']}:{}),...options.headers}:options.headers;
 const response=await fetch(base+path,{...options,headers,redirect:'error',signal:AbortSignal.timeout(15000)});
 assert.ok(response.ok,base+path+' returned HTTP '+response.status+' '+(response.ok?'':(await response.text()).slice(0,300)));
 return response;
}
async function waitFor(base,path){
 const deadline=Date.now()+120000;
 while(Date.now()<deadline){
  try{const r=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(2000)});if(r.ok){await r.body?.cancel();return}}catch{}
  await new Promise(resolve=>setTimeout(resolve,500));
 }
 throw Error('Local service did not start: '+base);
}
const parseLines=text=>text.split(/\r?\n/).filter(line=>line.trim()).map(JSON.parse);
const encode=rows=>rows.map(row=>JSON.stringify(row)).join('\n')+'\n';
const projection=rows=>rows.filter(row=>typeof row.mes==='string').map(row=>({
 name:row.name,is_user:row.is_user,is_system:row.is_system??false,mes:row.mes,
 ...(Array.isArray(row.swipes)?{swipes:row.swipes,swipe_id:row.swipe_id}:{}),
}));
const starHeaders={'Origin':star,'X-Starlight-Import':'1','Content-Type':'application/json'};
async function starPost(path,data){return (await request(star,path,{method:'POST',headers:starHeaders,body:JSON.stringify(data)})).json()}
async function starHistory(v){return parseLines(await (await request(star,'/api/stories/'+v.id+'/jsonl?revision='+v.revision)).text())}

test('both live servers preserve the same synthetic JSONL history',async t=>{
 await Promise.all([waitFor(star,'/'),waitFor(silly,'/csrf-token')]);
 const html=await (await request(star,'/')).text();
 const instance=html.match(/<meta\s+name="starlight-instance"\s+content="([^"]+)"/i)?.[1];
 assert.ok(instance,'Starlight instance metadata missing');
 starHeaders['X-Starlight-Instance']=instance;
 const tokenResponse=await request(silly,'/csrf-token');
 const cookie=tokenResponse.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ');
 const {token}=await tokenResponse.json();assert.ok(token,'Reference CSRF token missing');
 const sillyHeaders={'Origin':silly,'Cookie':cookie,'X-CSRF-Token':token};
 const sillyPost=async(path,body)=> (await request(silly,path,{method:'POST',headers:{...sillyHeaders,'Content-Type':'application/json'},body:JSON.stringify(body)})).json();
 const name='Conformance-'+randomUUID(),avatar_url=name+'.png',stamp='2026-01-01T00:00:00Z';
 const rows=[
  {user_name:'Reader',character_name:'Gardener',create_date:stamp,chat_metadata:{integrity:name,fixture:'history-v1'}},
  {name:'Gardener',is_user:false,is_system:false,send_date:stamp,mes:'A quiet garden.\n\nЗвёзды ✧⠀'},
  {name:'Reader',is_user:true,is_system:false,send_date:stamp,mes:'Where is the bench?'},
  {name:'Gardener',is_user:false,is_system:false,send_date:stamp,mes:'By the oak.',swipes:['By the oak.','Near the pond.'],swipe_id:0,swipe_info:[{send_date:stamp,extra:{model:'fixture-a',usage:{total_tokens:12}}},{send_date:stamp,extra:{model:'fixture-b',usage:{total_tokens:7}}}],extra:{model:'fixture-a',usage:{total_tokens:12},fixture:'preserve'}},
 ];
 const raw=encode(rows),expected=projection(rows);
 let working,referenceFile;
 await t.test('import identical UTF-8 JSONL into both services',async()=>{
  const imported=await (await request(star,'/api/library/import',{method:'POST',headers:{...starHeaders,'Content-Type':'application/octet-stream','X-Starlight-Filename':name+'.jsonl'},body:raw})).json();
  assert.equal(imported.entry.id,createHash('sha256').update(raw).digest('hex'));
  working=await starPost('/api/stories',{source:imported.entry.id,title:name});
  // Reference creates a sandbox chat directory on first get.
  await sillyPost('/api/chats/get',{avatar_url});
  const form=new FormData();form.set('avatar_url',avatar_url);form.set('character_name','Gardener');form.set('user_name','Reader');form.set('file_type','jsonl');form.set('avatar',new Blob([raw],{type:'application/octet-stream'}),name+'.jsonl');
  const importedRef=await (await request(silly,'/api/chats/import',{method:'POST',headers:sillyHeaders,body:form})).json();
  assert.equal(importedRef.res,true);assert.equal(importedRef.fileNames.length,1);referenceFile=importedRef.fileNames[0];
 });
 assert.ok(working&&referenceFile,'Import must succeed before roundtrip checks');
 const readSilly=()=>sillyPost('/api/chats/get',{avatar_url,file_name:referenceFile.replace(/\.jsonl$/,'')});
 await t.test('history order, roles, exact text, Unicode and alternative bodies match',async()=>{
  const [a,b]=await Promise.all([starHistory(working),readSilly()]);
  assert.deepEqual(projection(a),expected);assert.deepEqual(projection(b),expected);
  assert.deepEqual(a.filter(r=>typeof r.mes==='string').at(-1).swipe_info,rows.at(-1).swipe_info);
  assert.deepEqual(b.at(-1).swipe_info,rows.at(-1).swipe_info);
 });
 await t.test('JSONL export preserves the shared history representation',async()=>{
  const exported=await sillyPost('/api/chats/export',{avatar_url,file:referenceFile,is_group:false,format:'jsonl',exportfilename:'fixture.jsonl'});
  assert.deepEqual(projection(parseLines(exported.result)),expected);
  assert.deepEqual(projection(await starHistory(working)),expected);
 });
 await t.test('selecting a saved alternative preserves both bodies across a storage roundtrip',async()=>{
  const snapshot=await (await request(star,'/api/stories/'+working.id)).json();
  working=await starPost('/api/stories/'+working.id,{op:'select',revision:working.revision,message:snapshot.rowIds.at(-1),variant:1});
  // The reference save endpoint receives the selected row from its client.
  // This is storage parity, not a test of the reference browser swipe handler.
  const refRows=await readSilly(),last=refRows.at(-1);
  last.swipe_id=1;last.mes=last.swipes[1];last.extra={...last.extra,...last.swipe_info[1].extra};
  const saved=await sillyPost('/api/chats/save',{avatar_url,file_name:referenceFile.replace(/\.jsonl$/,''),chat:refRows});
  assert.equal(saved.result,'ok');
  const [a,b]=await Promise.all([starHistory(working),readSilly()]);
  const changed=structuredClone(expected);changed.at(-1).swipe_id=1;changed.at(-1).mes='Near the pond.';
  assert.deepEqual(projection(a),changed);assert.deepEqual(projection(b),changed);
  assert.deepEqual(a.filter(r=>typeof r.mes==='string').at(-1).extra.usage,{total_tokens:7});
 });
});
