import test from 'node:test';
import assert from 'node:assert/strict';
import {replayAnima,stripDelta} from '../lib/world-pulse/anima.mjs';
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
 const m={...memory,volumes:[v],candidates:[{kind:'anima',scope:'current',category:'obligation',text:'Deliver the sealed letter',quote:'Alice keeps a sealed letter.',source:rows[0]._memoryRef,volumeId:v.id,hidden:true,knows:['Alice']}]};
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
