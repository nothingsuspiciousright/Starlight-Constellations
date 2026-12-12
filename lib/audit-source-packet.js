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

// Only use text that was actually sent in an original-prose field, or a
// raw excerpt whose entire span occurs verbatim in the current original.
// Whitespace restoration is lossless and requires a unique exact spelling.
// Never promote a recap, display metadata or unsent prose into proof.
export function resolveAuditProof(packet,proof,originals){
 if(!proof||!Number.isInteger(proof.message)||typeof proof.quote!=='string'||!proof.quote.trim())return null;
 const original=originals.get(proof.message);
 if(typeof original!=='string'||!original)return null;
 const passages=[];
 for(const r of [...(packet.records??[]),...(packet.evidence??[])]){
  if(r.message!==proof.message)continue;
  if(r.sourceKind==='original'&&typeof r.text==='string')passages.push(r.text);
  if(typeof r.original?.text==='string')passages.push(r.original.text);
  for(const x of r.original?.excerpts??[])if(typeof x.text==='string')passages.push(x.text);
  for(const x of r.excerpts??[])if(typeof x.text==='string'&&original.includes(x.text))passages.push(x.text);
 }
 const supplied=passages.filter(p=>p&&original.includes(p));
 if(supplied.some(p=>p.includes(proof.quote)))return {...proof};
 const norm=s=>s.replace(/\u2800/gu,' ');
 const needle=norm(proof.quote),full=norm(original),at=full.indexOf(needle);
 if(at<0||full.indexOf(needle,at+1)>=0)return null;
 const exact=original.slice(at,at+needle.length);
 if(!supplied.some(p=>p.includes(exact)))return null;
 return {...proof,quote:exact};
}
// Prefer later scenes that cover the actual mutable assertions, rather than
// the first six generic keyword hits. Candidate order is not chronology.
export function rankAuditStateSources(records,claims,registry=[]){
 const words=s=>new Set((String(s??'').toLowerCase().match(/[\p{L}\p{N}]{5,}/gu)??[]).filter(w=>!new Set(['about','after','before','there','their','which','would','could','should','still','while','these','those','under','where','through','current','state','object','condition','relationship','obligation','message','known','knows']).has(w)));
 const mutable=claims.filter(c=>c.kind==='anima').map(c=>({message:c.message,terms:words(c.text+' '+c.slot),names:registry.filter(e=>e.en&&String(c.text).toLowerCase().includes(e.en.toLowerCase())).map(e=>e.en.toLowerCase())}));
 const ranked=[];
 for(const r of records){
  if(r.sourceKind!=='recap'||r.partial)continue;
  const terms=words(r.text),lower=r.text.toLowerCase();
  let score=0,matched=0;
  for(const c of mutable){if(r.message<=c.message)continue;
   const overlap=[...c.terms].filter(w=>terms.has(w)).length;
   const names=c.names.filter(n=>lower.includes(n)).length;
   if(overlap<2&&!(overlap>=1&&names))continue;
   matched++;score+=Math.min(overlap,8)+Math.min(names,3)*2;
  }
  if(matched)ranked.push({message:r.message,score,matched});
 }
 return ranked.sort((a,b)=>b.score-a.score||b.matched-a.matched||b.message-a.message).map(r=>r.message);
}
