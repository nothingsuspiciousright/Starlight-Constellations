import {parentPort,workerData} from 'node:worker_threads';
import {compile,memoryRecallQuery} from './spectrum-core.js';
import {createLocalLinguistics} from './linguistic-local.js';
try{
 const s=workerData.memory;
 // Never touch dictionaries when there are no reviewed backbones to recall.
 if(s?.mode==='chronicle'&&s.stableConfig?.enabled&&s.stableConfig.recallBudget&&s.stableConfig.maxRecall&&s.capsules?.length){
  const engine=createLocalLinguistics();let timer;
  // Bound the optional work independently of the outer compiler deadline.
  try{workerData.linguistic=await Promise.race([engine.prepare(memoryRecallQuery(workerData.rows,workerData.draft)),new Promise(resolve=>{timer=setTimeout(()=>resolve({anchors:[],status:{...engine.status(),state:'time budget fallback'}}),1200)})])}finally{clearTimeout(timer)}
 }
 parentPort.postMessage({result:compile(workerData)})
}catch(e){parentPort.postMessage({error:String(e.message||e)})}
