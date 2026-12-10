// Diagnostic only: lexical shape, not an HTML parser or renderer.
// No raw tags, attributes, arbitrary tag names, offsets, or narrative text are emitted.
const allowed=new Set(['en','details','summary','div','span','p','br','section','article','ul','ol','li','b','i','strong','em','table','thead','tbody','tr','td','th','pre','code','hr']);
const relevant=new Set(['en','details','summary']);
const cap=131072;
export function recapMarkupShape(text){
 if(text.length>cap)return {skipped:'length-limit',length:text.length};
 const counts={},head=[],tail=[],stack=[];
 let first=null,last=null,total=0,mismatched=0,maxDepth=0;
 for(const m of text.matchAll(/<(\/?)([a-z][a-z0-9:_-]*)(?=[\s/>])[^<>]*>/gi)){
  const raw=m[2].toLowerCase(),name=allowed.has(raw)?raw:'other';
  const kind=m[1]?'close':/\/\s*>$/.test(m[0])?'self':'open';
  const label=kind+':'+name;
  counts[label]=(counts[label]??0)+1;total++;
  if(head.length<12)head.push(label);
  tail.push(label);if(tail.length>12)tail.shift();
  if(first===null)first=m.index;
  last=m.index+m[0].length;
  if(relevant.has(raw)){
   if(kind==='open'){stack.push(raw);maxDepth=Math.max(maxDepth,stack.length)}
   if(kind==='close'){if(stack.at(-1)===raw)stack.pop();else mismatched++}
  }
 }
 return {length:text.length,tagCount:total,counts,head,tail,sequenceTruncated:total>24,
  nonWhitespaceBeforeFirst:first===null?null:!!text.slice(0,first).trim(),
  nonWhitespaceAfterLast:last===null?null:!!text.slice(last).trim(),
  structuralBalance:{unclosed:stack.length,mismatched,maxDepth}};
}
