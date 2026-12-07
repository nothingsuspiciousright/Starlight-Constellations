import {parentPort,workerData} from 'node:worker_threads';
import {activateLore} from './spectrum-core.js';
try{
 const {books,history,settings,seed}=workerData,warnings=new Set();
 const result=activateLore(books,history,settings,seed,warnings);
 if(warnings.size)parentPort.postMessage({error:[...warnings].join('; ')});
 else parentPort.postMessage({text:result.active.map(x=>x.content).join('\n\n')});
}catch(e){parentPort.postMessage({error:String(e.message||e)})}
