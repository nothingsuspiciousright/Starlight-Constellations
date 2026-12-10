import {LibraryError} from './library-store.js';
const fail=(message,status)=>{throw new LibraryError(message,status)};
// Transport framing only. Provider outcomes and message persistence remain in generation.js.
export async function* sse(body){
 const reader=body.getReader(),decoder=new TextDecoder();let buf='',data=[],frameSize=0,pendingCR=false;
 function line(s){if(s===''){const result=data.length?data.join('\n'):null;data=[];frameSize=0;return result}if(s.startsWith('data:')){frameSize+=s.length;if(frameSize>4*1024*1024)fail('Provider SSE frame too large',502);data.push(s.slice(5).replace(/^ /,''))}return null}
 try{for(;;){const {done,value}=await reader.read();let chunk=done?decoder.decode():decoder.decode(value,{stream:true});if(chunk){if(pendingCR&&chunk.startsWith('\n'))chunk=chunk.slice(1);pendingCR=chunk.endsWith('\r');buf+=chunk.replace(/\r\n?/g,'\n')}if(buf.length>4*1024*1024)fail('Provider SSE frame too large',502);let n;while((n=buf.indexOf('\n'))>=0){const result=line(buf.slice(0,n));buf=buf.slice(n+1);if(result!==null)yield result}if(done){if(buf){const result=line(buf);if(result!==null)yield result}const result=line('');if(result!==null)yield result;break}}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
