// Read-only partition of an archive. All protected spans are exact offsets
// into the original volume; nothing is rewritten on disk.
export const secretMarker=/\b(?:hidden|secret|nobody|knows|knowledge permissions?|confidential|undisclosed)\b|секрет|тайн[аыуеой]|никто не зна|скрыт|осведомлён/iu;
const marked=t=>secretMarker.test(t.replaceAll('\u2800',' '));
export function epochProtection(text){
 if(typeof text!=='string'||!text.trim())return null;
 if(!marked(text))return {compressible:text,pins:[]};
 // Ambiguous inline-only restrictions or fenced markup cannot be safely split.
 if(/^\s*(?:`{3,}|~{3,})/m.test(text))return null;
 const headings=[...text.matchAll(/^(#{1,6})[ \t\u2800]+([^\r\n]+)(?:\r?$)/gm)];
 const sections=[];
 for(let i=0;i<headings.length;i++){
  const h=headings[i];if(!marked(h[2]))continue;
  let j=i+1;while(j<headings.length&&headings[j][1].length>h[1].length)j++;
  const end=headings[j]?.index??text.length;
  if(!sections.length||h.index>=sections.at(-1).end)sections.push({start:h.index,end,kind:'section'});
 }
 if(!sections.length)return null;
 const pins=[],ordinary=[];let at=0;
 function rest(from,to){
  const raw=text.slice(from,to);let pos=from;
  // Keep marked paragraphs outside the restricted headings as exact excerpts.
  // A declaration whose extent is unclear fails closed.
  for(const part of raw.split(/(\r?\n[ \t\u2800]*\r?\n(?:[ \t\u2800]*\r?\n)*)/)){
   if(marked(part)){
    if(/(?:^|\n)\s*(?:[-*]\s*)?(?:\[\s*(?:hidden|secret|скрыто|секрет)\b|\*{0,2}(?:hidden|secret|скрыто|секрет)\s*:)/iu.test(part))return false;
    pins.push({start:pos,end:pos+part.length,kind:'marked passage'});
    ordinary.push('\n\n[Original marked passage retained separately.]\n\n');
   }else ordinary.push(part);
   pos+=part.length;
  }
  return true;
 }
 for(const section of sections){
  if(!rest(at,section.start))return null;
  pins.push(section);ordinary.push('\n\n[Original restricted section retained separately.]\n\n');at=section.end;
 }
 if(!rest(at,text.length))return null;
 return {compressible:ordinary.join('').trim(),pins:pins.map(p=>({...p,text:text.slice(p.start,p.end)}))};
}
export const intersectsProtected=(offset,pins=[])=>Array.isArray(offset)&&pins.some(p=>offset[0]<p.end&&offset[1]>p.start);
