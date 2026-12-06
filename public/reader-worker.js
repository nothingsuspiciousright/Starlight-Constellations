import {parseMessage} from './reader-core.js';
let file=null, offsets=[], generation=0, latest=null, busy=false, desired=0;
const decoder=new TextDecoder(), CHUNK=1024*1024, MAX_ROWS=20000, MAX_RECORD=16*1024*1024;
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const send=(m,data)=>postMessage({epoch:m.epoch,...data});
async function open(m){
 generation=m.epoch;file=null;offsets=[];desired=0;latest=null;
 const f=m.file,pairs=[],hashes=[];let start=0,nonblank=false;
 try{
 for(let base=0;base<f.size;base+=CHUNK){
  const bytes=new Uint8Array(await f.slice(base,base+CHUNK).arrayBuffer());
  hashes.push(hex(await crypto.subtle.digest('SHA-256',bytes)));
  if(m.epoch!==generation)return;
  const first=base===0&&bytes[0]===239&&bytes[1]===187&&bytes[2]===191?3:0;if(first)start=3;
  for(let i=first;i<bytes.length;i++){const b=bytes[i];if(b===10){if(nonblank)pairs.push([start,base+i]);start=base+i+1;nonblank=false}else if(b!==13&&b!==32&&b!==9)nonblank=true}
  if(pairs.length>MAX_ROWS+1)throw Error('Limit: 20,000 messages.');
  send(m,{type:'progress',percent:Math.round(Math.min(f.size,base+bytes.length)/Math.max(1,f.size)*100)});
 }
 if(nonblank)pairs.push([start,f.size]);if(!pairs.length)throw Error('Empty JSONL.');
 if(pairs[0][1]-pairs[0][0]<=MAX_RECORD){try{const first=JSON.parse(decoder.decode(await f.slice(...pairs[0]).arrayBuffer()));if(first&&typeof first==='object'&&!Array.isArray(first)&&!Object.hasOwn(first,'mes')&&(Object.hasOwn(first,'chat_metadata')||Object.hasOwn(first,'user_name')||Object.hasOwn(first,'character_name')))pairs.shift()}catch{/* retain malformed row */}}
 if(!pairs.length||pairs.length>MAX_ROWS)throw Error('No messages or row limit exceeded.');
 const identity=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('starlight-v1:'+f.size+':'+hashes.join(''))));
 if(m.epoch!==generation)return;file=f;offsets=pairs;send(m,{type:'opened',count:pairs.length,name:f.name,identity});
 }catch(e){if(m.epoch===generation)send(m,{type:'error',text:String(e.message||e)})}
}
async function pump(){
 if(busy)return;busy=true;
 try{while(latest){
  const m=latest;latest=null;const source=file,table=offsets;if(!source||m.epoch!==generation)continue;
  for(const item of m.items){
   if(m.epoch!==generation||m.request!==desired)break;
   const id=item.id;if(!Number.isInteger(id)||!table[id])continue;let row;
   try{const [a,b]=table[id];if(b-a>MAX_RECORD)throw Error('Record exceeds 16 MiB preview limit.');
    const parsed=parseMessage(decoder.decode(await source.slice(a,b).arrayBuffer()),id);
    const valid=parsed.swipes.flatMap((s,i)=>typeof s==='string'?[i]:[]);
    if(valid.includes(item.variant)){parsed.text=parsed.swipes[item.variant];parsed.chosen=item.variant}
    const {swipes,...rest}=parsed; if(!valid.includes(rest.chosen)&&valid.length)rest.chosen=valid[0];row={...rest,valid,swipeCount:valid.length};
   }catch(e){row={id,name:'Unreadable record',role:'system',text:String(e.message||e),date:'',valid:[],swipeCount:0,chosen:0,error:true}}
   if(m.epoch!==generation||m.request!==desired)break;send(m,{type:'row',request:m.request,row});
  }
  if(m.epoch===generation&&m.request===desired)send(m,{type:'done',request:m.request});
 }}finally{busy=false;if(latest)void pump()}
}
self.onmessage=({data:m})=>{if(m.type==='open'){void open(m);return}if(m.type!=='window'||m.epoch!==generation||!file||m.request<=desired)return;desired=m.request;latest=m;void pump()};
