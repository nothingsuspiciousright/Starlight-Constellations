// Browser-side framing for Starlight's local NDJSON event protocol.
// No provider-specific payload or response policy belongs in this module.
export async function* generationEvents(body){
 const reader=body.getReader(),decoder=new TextDecoder();let buf='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   buf+=done?decoder.decode():decoder.decode(value,{stream:true});
   let i;
   while((i=buf.indexOf('\n'))>=0){
    const line=buf.slice(0,i);buf=buf.slice(i+1);
    if(line)yield JSON.parse(line);
   }
   if(done){if(buf.trim())yield JSON.parse(buf);break}
  }
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
