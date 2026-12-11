import test from 'node:test';
import assert from 'node:assert/strict';
import {replayAnima,stripDelta,animaPrompt,packAnimaRows,historicalAnimaLines} from '../lib/world-pulse/anima.mjs';
import {projectWorldPulse,worldPulseEnabled} from '../lib/world-pulse/adapter.mjs';
import {splitMessage,streamProjection,cleanCopy} from '../public/manuscript-core.js';
const row=(i,mes,is_user=false)=>({mes,is_user,name:is_user?'Player':'Narrator',_memoryRef:{id:'row'+i,hash:'hash'+i}});
const reply=(text,ops=[])=>'<ru>'+text+'</ru>'+(ops.length?'<!--SC_WORLD_DELTA '+JSON.stringify(ops)+'-->':'')+'\n<en><details><summary>recap</summary>'+text+'</details></en>';
const add={op:'ADD',id:'letter_pending',kind:'task',text:'Deliver the sealed letter',scope:'HIDDEN',known:['Alice']};
const memory={mode:'chronicle',recent:5,evidenceConfig:{anima:true},volumes:[],facts:[],candidates:[]};

test('original journal restores selected timeline and rejects malformed atomic updates',()=>{
 const rows=[row(0,reply('Alice keeps a sealed letter.',[add])),row(1,reply('Alice delivered the letter.',[{op:'DONE',id:add.id}]))];
 assert.equal(replayAnima(rows).active[0].status,'done');
 assert.equal(replayAnima(rows.slice(0,-1)).active[0].status,'active');
 const bad=row(1,reply('Alice waited.',[{op:'DONE',id:add.id},{op:'UPDATE',id:'unknown_id',text:'wrong'}]));
 assert.equal(replayAnima([rows[0],bad]).active[0].status,'active');
 assert.equal(replayAnima([rows[0],bad]).errors.length,1);
 const p=projectWorldPulse([rows[0],{...rows[1],worldPulseSwipeMismatch:true}],memory);
 assert.match(p.base,/"status":"active"/);
 assert.doesNotMatch(p.base,/"status":"done"/);
});

test('volume-owned exact source produces dynamic hint and ACK retires it',()=>{
 const rows=[row(0,reply('Alice keeps a sealed letter.',[add])),...Array.from({length:7},(_,i)=>row(i+1,'Time passes.',true))];
 const v={id:'v',approvedAt:'today',source:[rows[0]._memoryRef]};
 const m={...memory,volumes:[v],facts:[{kind:'anima',scope:'current',category:'obligation',text:'Deliver the sealed letter',quote:'Alice keeps a sealed letter.',source:rows[0]._memoryRef,volumeId:v.id,hidden:true,knows:['Alice']}]};
 assert.equal(projectWorldPulse(rows,{...m,candidates:m.facts,facts:[]}).diagnostics.hints,0);
 const p=projectWorldPulse(rows,m);assert.equal(p.diagnostics.hints,1);
 const id=p.full.match(/"id":"(hint_[^"]+)"/)[1];
 const ack={op:'ACK',id,evidence:[{ref:0,quote:'Alice keeps a sealed letter.'}]};
 const next=[...rows,row(8,reply('Alice checks the letter.',[ack]))];
 assert.equal(projectWorldPulse(next,m).diagnostics.hints,0);
 assert.equal(projectWorldPulse(next.slice(0,-1),m).diagnostics.hints,1);
 assert.equal(projectWorldPulse([{...rows[0],_memoryRef:{id:'row0',hash:'edited'}},...rows.slice(1)],m).diagnostics.hints,0);
});

test('journal is hidden from rendering and copy but retained in raw source',()=>{
 const raw=reply('Alice waits.',[add]);
 assert.match(raw,/SC_WORLD_DELTA/);
 assert.doesNotMatch(stripDelta(raw),/SC_WORLD_DELTA/);
 assert.doesNotMatch(JSON.stringify(splitMessage(raw)),/SC_WORLD_DELTA/);
 assert.doesNotMatch(streamProjection('<ru>Alice waits.</ru><!--SC_WORLD_DELTA [{"op":'),/SC_WORLD_DELTA/);
 assert.equal(cleanCopy(raw),'Alice waits.');
 assert.equal(worldPulseEnabled(memory),true);
 assert.equal(worldPulseEnabled({...memory,worldPulseEnabled:false}),false);
 assert.equal(worldPulseEnabled({...memory,mode:'off'}),false);
});

test('Metabolism packs active journal losslessly, preserving exact IDs, statuses, scope and source',()=>{
 const ops=Array.from({length:12},(_,i)=>({op:'ADD',id:'item_'+i,kind:'item',text:'The item '+i+' is retained.',scope:i%2?'HIDDEN':'UNSPECIFIED',known:i%2?['Alice']:[],...(i===2?{subject:'Alice',slot:'item_two',due:{date:'1890-09-08',time:null}}:{})}));
 const rows=[row(0,reply('Items are kept.',ops)),row(1,reply('One item is delivered.',[{op:'DONE',id:'item_3',text:'Delivered to Alice.'}]))];
 const state=replayAnima(rows),measure=s=>s.length,m={...memory,stableConfig:{living:true}};
 const plain=animaPrompt(state),packed=animaPrompt(state,{compactActive:true});
 const original=plain.split('\n').filter(l=>l.startsWith('{"id":')).map(JSON.parse);
 let fields=[];const decoded=[];
 for(const l of packed.split('\n')){
  if(l.startsWith('FIELDS '))fields=JSON.parse(l.slice(7));
  else if(l.startsWith('["item_'))decoded.push(Object.fromEntries(JSON.parse(l).map((v,i)=>[fields[i],v])));
 }
 assert.equal(original.length,12);assert.deepEqual(decoded,original);
 assert(decoded.some(r=>r.id==='item_3'&&r.status==='done'&&r.scope==='HIDDEN'&&r.known[0]==='Alice'));
 const p=projectWorldPulse(rows,m,{measure});
 assert.equal(p.diagnostics.metabolism.format,'columnar');assert(p.diagnostics.metabolism.saved>0);assert.equal(p.diagnostics.metabolism.activeRetained,12);
 assert(!projectWorldPulse(rows,memory,{measure}).base.includes('FIELDS '));
 assert(!projectWorldPulse(rows.slice(0,1),m,{measure}).base.includes('Delivered to Alice.'));
});
test('Metabolism retains historical private evidence and only uses packing when measured smaller',()=>{
 const rows=[row(0,reply('Alice knows the old location.',[{op:'ADD',id:'private_place',kind:'knowledge',text:'Old location',scope:'HIDDEN',known:['Alice']} ])),row(1,reply('Alice knows the new location.',[{op:'UPDATE',id:'private_place',text:'New location'}]))];
 const state=replayAnima(rows);
 assert(animaPrompt(state,{compactActive:true}).includes('Historical / other-branch HIDDEN evidence'));
 assert(animaPrompt(state,{compactActive:true}).includes('Old location'));
 const p=projectWorldPulse(rows,{...memory,stableConfig:{living:true}},{measure:s=>s.length});
 assert.equal(p.diagnostics.metabolism.protectedHistoryRetained,1);assert.equal(p.diagnostics.metabolism.format,'objects');
});

test('Veil packs historical journal rows losslessly without making old holders current',()=>{
 const ops=Array.from({length:12},(_,i)=>({op:'ADD',id:'secret_'+i,kind:'knowledge',text:'Old secret '+i,scope:'HIDDEN',known:['Alice','Raven']}));
 const rows=[row(0,reply('Old secrets.',ops)),row(1,reply('New secrets.',ops.map((o,i)=>({op:'UPDATE',id:o.id,text:'New secret '+i}))))];
 const state=replayAnima(rows),original=historicalAnimaLines(state.protectedHistory).map(JSON.parse);
 let fields=[];const decoded=[];
 for(const l of historicalAnimaLines(state.protectedHistory,true)){
  if(l.startsWith('FIELDS '))fields=JSON.parse(l.slice(7));
  else if(l.startsWith('['))decoded.push(Object.fromEntries(JSON.parse(l).map((v,i)=>[fields[i],v])));
 }
 assert.equal(original.length,12);assert.deepEqual(decoded,original);
 assert(decoded.every(r=>r.superseded&&r.known.includes('Alice')&&r.text.startsWith('Old secret')));
 const p=projectWorldPulse(rows,{...memory,stableConfig:{living:true}},{measure:s=>s.length});
 assert.equal(p.diagnostics.veil.historyFormat,'columnar');assert(p.diagnostics.veil.saved>0);assert.equal(p.diagnostics.veil.historicalRetained,12);
 assert.match(p.base,/Historical rows only/);
 assert(!projectWorldPulse(rows.slice(0,1),{...memory,stableConfig:{living:true}},{measure:s=>s.length}).base.includes('New secret'));
});
