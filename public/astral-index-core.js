// Shared derived passage index. Original text is not stored.
export const ASTRAL_SCHEMA=1,MAX_PASSAGE=1100;
const stop=new Set('the a an and or to of in on for at as is was were it he she they this that with from by had has have not but you your i we me my our be been are и в на с у о к по из за от до не что как он она они это был была было его её ее для но же то так'.split(' '));
export function astralTerms(text){return [...new Set((String(text??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').match(/[\p{L}\p{N}]+/gu)??[]).filter(w=>w.length>=3&&!stop.has(w)))];}
export function passageAt(text,at){
 let end=Math.min(text.length,at+MAX_PASSAGE);
 if(end<text.length){const part=text.slice(at,end),cut=Math.max(part.lastIndexOf('\n'),part.lastIndexOf('. '),part.lastIndexOf('! '),part.lastIndexOf('? '));if(cut>MAX_PASSAGE*.55)end=at+cut+1}
 return {text:text.slice(at,end),start:at,end};
}
export function buildAstralVolume(text,keys=astralTerms){
 const spans=[],postings=Object.create(null);
 for(let at=0;at<text.length;){const p=passageAt(text,at);at=p.end;if(!p.text.trim())continue;const id=spans.length;spans.push([p.start,p.end]);
  for(const key of new Set(keys(p.text))){if(typeof key!=='string'||!key||key.length>180)continue;(postings[key]??=[]).push(id)}
 }
 return {schema:ASTRAL_SCHEMA,length:text.length,spans,postings};
}
export function validAstralVolume(v,length){
 return v?.schema===ASTRAL_SCHEMA&&v.length===length&&Array.isArray(v.spans)&&v.spans.length<=Math.ceil(length/500)+1&&v.postings&&typeof v.postings==='object'&&!Array.isArray(v.postings)&&v.spans.every((p,i)=>Array.isArray(p)&&p.length===2&&Number.isInteger(p[0])&&Number.isInteger(p[1])&&p[0]>=0&&p[0]<p[1]&&p[1]<=length&&p[1]-p[0]<=MAX_PASSAGE&&(!i||p[0]>=v.spans[i-1][1]));
}
export function astralRank(entries,weights,limit=256){
 const total=entries.reduce((n,e)=>n+e.index.spans.length,0),df=new Map();
 for(const e of entries)for(const [key] of weights){const p=Object.hasOwn(e.index.postings,key)?e.index.postings[key]:null;if(Array.isArray(p))df.set(key,(df.get(key)??0)+p.length)}
 const hits=[];
 for(const e of entries){
  const scores=new Map();
  for(const [key,weight] of weights){const p=Object.hasOwn(e.index.postings,key)?e.index.postings[key]:null;if(!Array.isArray(p))continue;const idf=Math.log(1+(total+1)/((df.get(key)??0)+1));for(const i of p){if(!Number.isInteger(i)||i<0||i>=e.index.spans.length)continue;scores.set(i,(scores.get(i)??0)+weight*Math.min(4,idf))}}
  for(const [i,score] of scores)hits.push({id:e.id,span:e.index.spans[i],score});
 }
 hits.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)||a.span[0]-b.span[0]);
 return {hits:hits.slice(0,limit),total,matched:hits.length};
}
