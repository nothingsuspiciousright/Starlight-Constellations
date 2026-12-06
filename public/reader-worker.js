import {parseMessage} from './reader-core.js';
let file=null, offsets=[], generation=0;
const decoder=new TextDecoder();
const CHUNK=1024*1024, MAX_ROWS=20000, MAX_RECORD=16*1024*1024;
async function open(f,epoch){
    const pairs=[];let start=0,nonblank=false;
    for(let base=0;base<f.size;base+=CHUNK){
        const bytes=new Uint8Array(await f.slice(base,base+CHUNK).arrayBuffer());
        if(epoch!==generation)return;
        for(let i=0;i<bytes.length;i++){
            const b=bytes[i];
            if(b===10){if(nonblank)pairs.push([start,base+i]);start=base+i+1;nonblank=false}
            else if(b!==13&&b!==32&&b!==9)nonblank=true;
        }
        if(pairs.length>MAX_ROWS+1)throw Error('Prototype limit: 20,000 messages.');
        postMessage({type:'progress',epoch,percent:Math.round(Math.min(f.size,base+bytes.length)/Math.max(1,f.size)*100)});
    }
    if(nonblank)pairs.push([start,f.size]);
    if(!pairs.length)throw Error('Empty JSONL file.');
    if(pairs[0][1]-pairs[0][0]>MAX_RECORD)throw Error('First JSONL record is too large.');
    const first=JSON.parse(decoder.decode(await f.slice(...pairs[0]).arrayBuffer()));
    if(!first||typeof first!=='object'||Array.isArray(first))throw Error('Invalid first JSONL record.');
    if(!Object.hasOwn(first,'mes')&&(Object.hasOwn(first,'chat_metadata')||Object.hasOwn(first,'user_name')||Object.hasOwn(first,'character_name')))pairs.shift();
    if(epoch!==generation)return;
    if(!pairs.length)throw Error('No messages in this file.');
    if(pairs.length>MAX_ROWS)throw Error('Prototype limit: 20,000 messages.');
    file=f;offsets=pairs;
    postMessage({type:'opened',epoch,count:pairs.length,name:f.name});
}
async function read(m){
    const source=file,table=offsets;
    if(!source||m.epoch!==generation)return;
    const rows=[];
    for(const id of m.ids.slice(0,40)){
        if(m.epoch!==generation)return;
        if(!Number.isInteger(id)||id<0||id>=table.length)continue;
        try{
            const [a,b]=table[id];
            if(b-a>MAX_RECORD)throw Error('Message exceeds 16 MiB preview limit.');
            const raw=decoder.decode(await source.slice(a,b).arrayBuffer());
            const row=parseMessage(raw,id);
            // Keep alternatives in the source file until a swipe is explicitly requested.
            rows.push({...row,swipeCount:row.swipes.length,swipes:undefined});
        }catch(e){rows.push({id,name:'Unreadable record',role:'system',text:String(e.message||e),date:'',swipeCount:0,chosen:0,error:true})}
    }
    if(m.epoch===generation)postMessage({type:'rows',epoch:m.epoch,request:m.request,rows});
}
async function swipe(m){
    if(!file||m.epoch!==generation||!offsets[m.id])return;
    const source=file,[a,b]=offsets[m.id];
    if(b-a>MAX_RECORD)throw Error('Record too large.');
    const row=parseMessage(decoder.decode(await source.slice(a,b).arrayBuffer()),m.id);
    if(m.epoch!==generation)return;
    if(!Number.isInteger(m.index)||m.index<0||m.index>=row.swipes.length)throw Error('Invalid swipe.');
    postMessage({type:'swipe',epoch:m.epoch,id:m.id,index:m.index,text:row.swipes[m.index]});
}
self.onmessage=async({data:m})=>{
    if(m.type==='open'){generation=m.epoch;file=null;offsets=[]}
    try{if(m.type==='open')await open(m.file,m.epoch);else if(m.type==='read')await read(m);else if(m.type==='swipe')await swipe(m)}
    catch(e){if(m.epoch===generation)postMessage({type:'error',epoch:m.epoch,text:String(e.message||e)})}
};
