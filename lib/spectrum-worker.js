import {parentPort,workerData} from 'node:worker_threads';
import {compile} from './spectrum-core.js';
try{parentPort.postMessage({result:compile(workerData)})}catch(e){parentPort.postMessage({error:String(e.message||e)})}
