// Synthetic, reproducible end-to-end memory projection + Spectrum compiler.
// No user chat, network, provider, paid API, or writes to the story store.
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {emptyMemory,projectMemory} from '../lib/memory-core.js';
import {compile,defaultPreset,estimate} from '../lib/spectrum-core.js';
import {createLocalTokenizer} from '../lib/local-tokenizer.js';
import {buildAstralFocus} from '../lib/astral-focus.js';

export const INFINITY_SIZES=[1000,3000,10000,30000];
const round=n=>Math.round(n*10)/10;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const memoryStats=()=>{const m=process.memoryUsage();return {rssMiB:round(m.rss/1048576),heapMiB:round(m.heapUsed/1048576)}};
const recap=(prose,ops=[])=>'<ru>'+prose+'</ru>'+(ops.length?'<!--SC_WORLD_DELTA '+JSON.stringify(ops)+'-->':'')+'\n<en><details><summary>recap</summary>'+prose+'</details></en>';
export function infinityFixture(n){
 if(!Number.isSafeInteger(n)||n<100||n>30000||n%2)throw Error('Choose an even size from 100 to 30000');
 const rows=Array.from({length:n},(_,i)=>{
  const source='Source '+i+'. ';
  let text=source+'The travellers crossed the courtyard, recorded an ordinary encounter and continued their journey. Дорога продолжалась.';
  if(i===1)text=source+'The city charter forbids breaking sworn sanctuary. The sapphire astrolabe was placed beneath the cedar shelf.';
  if(i===3)text=source+'Only Rowan and Iris know the sealed map identifies the hidden passage.';
  if(i===5)text=source+'The brass key lies inside the garden chest.';
  if(i===n-2)text=source+'The travellers returned to the library.';
  if(i===n-1)text=source+'The courier delivered the silver parcel. RECENT_TAIL_MARKER';
  const ops=i===1?[{op:'ADD',id:'parcel_delivery',kind:'task',text:'Deliver the silver parcel',scope:'UNSPECIFIED',known:[]}]:i===n-1?[{op:'DONE',id:'parcel_delivery',text:'The courier delivered the silver parcel.'}]:[];
  return {name:i%2?'Narrator':'Player',is_user:i%2===0,mes:i%2?recap(text,ops):text,_memoryRef:{id:'r'+i,hash:'h'+i}};
 });
 const facts=[],volumes=[];
 const fact=(id,i,text,extra={})=>({id,kind:'genesis',category:'event',scope:'current',text,quote:'Source '+i+'.',source:rows[i]._memoryRef,message:i+1,hidden:false,knows:[],...extra});
 facts.push(fact('foundation',1,'The city charter forbids breaking sworn sanctuary.',{category:'world'}),fact('secret',3,'The sealed map identifies the hidden passage.',{category:'secret',hidden:true,knows:['Rowan','Iris']}),fact('state-old',5,'The parcel is awaiting delivery.',{kind:'anima',category:'object',slot:'object:parcel'}),fact('astrolabe',1,'The sapphire astrolabe was placed beneath the cedar shelf.'),fact('key',5,'The brass key lies inside the garden chest.'));
 const end=n-14;
 for(let start=0;start+40<=end;start+=40){
  const at=start+7,last=start+40,tag='journey '+start;
  const bullets=['- The travellers arrived at the courtyard ['+(start+1)+']',
    '- '+(start===0?'The sapphire astrolabe was placed beneath the cedar shelf. ':'')+('Recorded ordinary observations of '+tag+'. ').repeat(9)+'['+(start+2)+']',
    '- '+(start===0?'The brass key lies inside the garden chest. ':'')+('The group passed the old fountain during '+tag+'. ').repeat(9)+'['+(start+6)+']',
    '- The travellers continued onward ['+last+']'];
  const text='# Narrative Chronicle\n'+bullets.join('\n')+(start===0?'\n# Hidden Knowledge\nOnly Rowan and Iris know the sealed map identifies the hidden passage.':'');
  volumes.push({id:'v'+start,title:'Volume '+(start/40+1),from:start+1,to:last,source:rows.slice(start,last).map(r=>r._memoryRef),text,approvedAt:'fixture'});
  facts.push(fact('charter-'+start,at,'The city charter forbids breaking sworn sanctuary.',{category:'world'}),fact('journey-'+start,at,('Recorded the encounter and ordinary observations of '+tag+'. ').repeat(3)));
  if(start%200===0)facts.push(fact('private-'+start,at,'Private testimony for '+tag+' remains restricted.',{category:'secret',hidden:true,knows:['Rowan','Iris']}));
 }
 facts.push(fact('state-new',n-1,'The parcel has been delivered.',{kind:'anima',category:'object',slot:'object:parcel'}));
 const state={...emptyMemory(),mode:'chronicle',budget:20000,recent:14,volumes,facts,stableConfig:{enabled:true,living:true,recallBudget:4000,maxRecall:6}};
 return {rows,state};
}
const textOf=p=>[...p.blocks,...p.optional].map(b=>b.content).join('\n');
export function runInfinityCase(n,counter=null){
 const {rows,state}=infinityFixture(n),measure=counter?.estimate??estimate;
 const before=hash({rows,state}),baseline=memoryStats(),queries=['Where was the sapphire astrolabe beneath the cedar shelf?','Where is the brass key inside the garden chest?'];
 const results=[];
 for(const draft of queries){
  const focus=buildAstralFocus(rows,draft,state),start=performance.now();
  const p=projectMemory(state,rows,'',focus.query,null,measure,null,{adaptiveMandatoryBudget:true,continuity:focus.continuity});
  const projectionMs=round(performance.now()-start),t=performance.now();
  const compiled=compile({rows,memory:state,preset:defaultPreset(),settings:{context:100000,output:8000},draft},counter);
  const compileMs=round(performance.now()-t),body=textOf(p),final=compiled.messages.map(m=>typeof m.content==='string'?m.content:'').join('\n');
  const l=compiled.budget.layers,allocated=p.tokens+p.optional.reduce((sum,b)=>sum+measure(b.content),0);
  const delivered=['archive','verified','worldPulse','recall','summary'].reduce((sum,k)=>sum+(l[k]??0),0);
  const expected=draft.includes('astrolabe')?'sapphire astrolabe was placed beneath the cedar shelf':'brass key lies inside the garden chest';
  results.push({query:draft,projectionMs,compileMs,projectedMemory:allocated,deliveredMemory:delivered,overBudget:Math.max(0,allocated-state.budget),foundation:p.evidence.foundation.tokens,protectedOverflow:p.evidence.composer.protectedOverflow,archive:p.archiveTokens,recall:p.optional.length,covered:p.covered.length,skipped:p.skipped.length,blocked:compiled.blocked,projectionBlocked:p.blocked,foundationPresent:body.includes('The city charter forbids breaking sworn sanctuary.'),secretPresent:body.includes('The sealed map identifies the hidden passage.'),secretScopeExplicit:body.includes('HIDDEN · KNOWS: Rowan, Iris')||body.includes('"Rowan","Iris"')&&body.includes('HIDDEN · KNOWS GROUP:'),latestState:body.includes('The parcel has been delivered.')&&!body.includes('The parcel is awaiting delivery.'),journalCurrent:body.includes('The courier delivered the silver parcel.'),recallPresent:body.includes(expected),recallDelivered:final.includes(expected),recentTailDelivered:final.includes('RECENT_TAIL_MARKER'),warnings:compiled.warnings.slice(0,3),memory:memoryStats()});
 }
 const rollback=projectMemory({...state,facts:state.facts.filter(f=>f.id!=='state-new')},rows.slice(0,-1),'','silver parcel',null,measure,null,{adaptiveMandatoryBudget:true});
 const rollbackBody=rollback.blocks.map(b=>b.content).join('\n');
 const staleRows=[...rows];staleRows[3]={...rows[3],_memoryRef:{id:'r3',hash:'changed'}};
 const stale=projectMemory(state,staleRows,'','sealed map',null,measure,null,{adaptiveMandatoryBudget:true});
 const safety={storageUnchanged:hash({rows,state})===before,rollbackRestored:rollbackBody.includes('The parcel is awaiting delivery.')&&!rollbackBody.includes('The parcel has been delivered.')&&!rollbackBody.includes('The courier delivered the silver parcel.'),staleSecretBlocked:stale.blocked&&stale.staleFacts.includes('secret'),staleVolumeNotCovered:!stale.covered.includes('r3')};
 const goals={budget:results.every(p=>p.projectedMemory<=20000&&p.deliveredMemory<=20000),recall:results.every(p=>p.recallPresent&&p.recallDelivered),generation:results.every(p=>!p.blocked&&p.recentTailDelivered)};
 return {messages:n,volumes:state.volumes.length,facts:state.facts.length,baseline,safety,goals,results};
}
async function main(){
 const args=process.argv.slice(2),model=args.find(s=>s.startsWith('--model='))?.slice(8),sizes=args.find(s=>s.startsWith('--sizes='))?.slice(8).split(',').map(Number)??INFINITY_SIZES;
 const tokenizer=createLocalTokenizer();let counter=null;
 try{
  if(model){const engine=await tokenizer.prepare(model);if(!engine)throw Error('No supported tokenizer for '+model);counter={name:engine.name,estimate:s=>engine.count(s)+6,method:engine.name+' + 6 per block'};}
  console.log(JSON.stringify({benchmark:'Infinity',node:process.version,platform:process.platform,model:model??null,method:counter?.method??'UTF-8 bytes / 3 + 6 per block (estimate)',note:'Synthetic local compiler benchmark, no model quality or Android latency measured.'}));
  let met=true;
  for(const n of sizes){const result=runInfinityCase(n,counter);console.log(JSON.stringify(result));met&&=Object.values(result.safety).every(Boolean)&&Object.values(result.goals).every(Boolean);}
  if(args.includes('--strict')&&!met)process.exitCode=2;
 }finally{tokenizer.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main();
