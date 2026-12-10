import {parentPort,workerData} from 'node:worker_threads';
try{
 const {runSTscript,supportedCommands}=await import('./vendor/silly-stscript/index.js');
 const result=workerData.catalog?{commands:supportedCommands()}:await runSTscript(workerData.source,workerData.context??{});
 parentPort.postMessage({result});
}catch(e){parentPort.postMessage({error:e?.name==='SlashCommandParserError'?'Script parse error':e?.name==='SlashCommandExecutionError'?'Script execution error':e?.code==='ERR_MODULE_NOT_FOUND'?'STscript dependencies unavailable':'STscript initialization or execution failed'})}
