// Local generation events only; never interprets provider payloads or policies.
export function encodeGenerationEvent(event,sse=false){
 const json=JSON.stringify(event);return sse?'data: '+json+'\n\n':json+'\n';
}
export async function* generationEvents(body,contentType='application/x-ndjson'){
 const sse=contentType.split(';',1)[0].trim().toLowerCase()==='text/event-stream';
 const reader=body.getReader(),decoder=new TextDecoder();let buf='',data=[],pendingCR=false;
 function frame(line){
  if(!sse)return line?JSON.parse(line):undefined;
  if(line===''){const value=data.length?JSON.parse(data.join('\n')):undefined;data=[];return value}
  if(line.startsWith('data:'))data.push(line.slice(5).replace(/^ /,''));
  else if(line==='data')data.push('');
 }
 try{
  for(;;){
   const {done,value}=await reader.read();let chunk=done?decoder.decode():decoder.decode(value,{stream:true});
   if(sse&&chunk){if(pendingCR&&chunk.startsWith('\n'))chunk=chunk.slice(1);pendingCR=chunk.endsWith('\r');chunk=chunk.replace(/\r\n?/g,'\n')}
   buf+=chunk;let i;
   while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i);buf=buf.slice(i+1);const event=frame(line);if(event!==undefined)yield event}
   if(done){if(!sse&&buf.trim())yield JSON.parse(buf);break}
  }
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
