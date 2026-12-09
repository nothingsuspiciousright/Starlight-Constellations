// Original narrative, rather than display telemetry or generated recaps.
export function primaryProse(row){
 const raw=String(row?.mes??'');
 if(row?.is_user)return raw;
 const ru=[...raw.matchAll(/<ru(?:\s[^>]*)?>([\s\S]*?)<\/ru\s*>/giu)];
 if(ru.length===1)return ru[0][1];
 if(ru.length||/<\/?ru\b/iu.test(raw))return '';
 const plain=raw.replace(/<en(?:\s[^>]*)?>[\s\S]*?<\/en\s*>/giu,'').trim();
 return /<[^>]+>/.test(plain)?'':plain;
}
export function originalPacket(row,{max=9000}={}){
 const prose=primaryProse(row);
 if(!prose)return {text:'',complete:false};
 if(prose.length<=max)return {text:prose,complete:true};
 const half=Math.floor(max/2);
 return {excerpts:[{from:0,to:half,text:prose.slice(0,half)},{from:prose.length-half,to:prose.length,text:prose.slice(-half)}],complete:false};
}
export function relevantExisting(c,f){
 return c.id!==f.id&&(!!c.slot&&c.slot===f.slot||c.source?.id===f.source?.id||c.hidden&&f.hidden&&c.knows?.some(n=>f.knows?.includes(n))||c.text===f.text);
}
