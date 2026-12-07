import {parentPort,workerData} from 'node:worker_threads';
import {compile} from './spectrum-core.js';
import {inspectNavigator} from './memory-core.js';
try{parentPort.postMessage({result:workerData.navigatorOnly?inspectNavigator(workerData.memory,workerData.rows,workerData.query,workerData.linguistic,workerData.scope):compile(workerData)})}catch(e){parentPort.postMessage({error:String(e.message||e)})}
