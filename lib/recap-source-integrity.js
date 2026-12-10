// Read-only source audit. Lexical heuristics, not HTML validation.
// Never export source text, arbitrary tag names, attribute values, hashes, or paths.
const known=new Set(['en','details','summary']);
const maxText=512000;
function tokens(text){
 const result=[];
 // Consume complete quoted attributes, including literal angle brackets in them.
 for(const m of text.matchAll(/<(\/?)([a-z][a-z0-9:_-]*)(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>/gi)){
  const name=m[2].toLowerCase();
  result.push({name:known.has(name)?name:'other',kind:m[1]?'close':/\/\s*>$/.test(m[0])?'self':'open',start:m.index,end:m.index+m[0].length});
 }
 return result;
}
function count(items){
 const out={};for(const t of items){if(!known.has(t.name))continue;const k=t.kind+':'+t.name;out[k]=(out[k]??0)+1}return out;
}
export function sourceRecapShape(text){
 if(typeof text!=='string'||text.length>maxText)return {skipped:'invalid-or-oversized'};
 const ts=tokens(text),en=ts.filter(t=>t.name==='en'),literal=[...text.matchAll(/<en(?:\s[^>]*)?>|<\/en\s*>/gi)];
 const shape={length:text.length,whole:count(ts),literalEnvelopeTags:literal.length,lexicalEnvelopeTags:en.length};
 if(literal.length!==2||!/^<en(?:\s[^>]*)?>$/i.test(literal[0][0])||!/^<\/en\s*>$/i.test(literal[1][0])){
  return {...shape,status:'no-single-literal-envelope'};
 }
 const start=literal[0].index+literal[0][0].length,end=literal[1].index;
 const inside=ts.filter(t=>t.start>=start&&t.end<=end),body=text.slice(start,end);
 const opening=ts.filter(t=>t.name==='details'&&t.kind==='open');
 const closing=inside.filter(t=>t.name==='details'&&t.kind==='close').length;
 const literalOpenings=[...body.matchAll(/<details(?=[\s/>])/gi)].length;
 const detailsInside=inside.filter(t=>t.name==='details'&&t.kind==='open').length;
 const detailsBefore=opening.filter(t=>t.end<=start).length;
 const detailsCrossing=opening.filter(t=>t.start<start&&t.end>start).length;
 const envelopeInOtherTag=ts.some(t=>t.name!=='en'&&t.start<literal[0].index&&t.end>literal[0].index);
 const simple=[...body.matchAll(/<(\/?)(details|summary)(?=[\s/>])[^<>]*>/gi)];
 const simpleOpen=simple.filter(t=>!t[1]&&t[2].toLowerCase()==='details').length;
 let status='other';
 if(envelopeInOtherTag)status='literal-envelope-inside-tag';
 else if(closing===1&&detailsInside===1&&simpleOpen===0)status='opening-missed-by-simple-scanner';
 else if(closing===1&&detailsInside===0&&detailsBefore>0)status='opening-before-envelope';
 else if(closing===1&&detailsInside===0&&literalOpenings>0)status='unparsed-opening-prefix';
 else if(closing===1&&detailsInside===0)status='no-opening-found';
 else if(closing===1&&detailsInside===1)status='paired-details-inside';
 else if(closing===0&&detailsInside===0)status='no-details-inside';
 return {...shape,status,inside:count(inside),detailsBefore,detailsCrossing,literalOpenings,simpleOpen,envelopeInOtherTag};
}
export function exportRecords(text){
 const source=text.replace(/^\uFEFF/,'').trim();
 if(!source)throw Error('EMPTY_EXPORT');
 let items;
 try{const parsed=JSON.parse(source);items=Array.isArray(parsed)?parsed:Array.isArray(parsed.messages)?parsed.messages:[parsed]}
 catch{try{items=source.split(/\r?\n/).filter(s=>s.trim()).map(s=>JSON.parse(s))}catch{throw Error('INVALID_JSON_OR_JSONL')}}
 return items.filter(r=>typeof r?.mes==='string').map(r=>({text:r.mes,role:r.is_user?'user':r.is_system?'system':'assistant',swipe:Number.isSafeInteger(r.swipe_id)&&r.swipe_id>=0?r.swipe_id:null}));
}
export function auditRecapExports(a,b){
 const left=exportRecords(a),right=exportRecords(b);
 if(!left.length||!right.length)throw Error('NO_RECOGNIZED_RECORDS');
 const positional=left.length===right.length&&left.every((r,i)=>r.role===right[i].role);
 const summarize=rows=>{
  const counts={};const assistants=rows.filter(r=>r.role==='assistant');
  for(const r of assistants){const s=sourceRecapShape(r.text),k=s.status??s.skipped;counts[k]=(counts[k]??0)+1}
  return {records:rows.length,assistants:assistants.length,shapeCounts:counts};
 };
 const pairs=[];
 if(positional)for(let i=0;i<left.length;i++){
  const x=left[i],y=right[i];if(x.role!=='assistant')continue;
  const sx=sourceRecapShape(x.text),sy=sourceRecapShape(y.text);
  pairs.push({row:i,exactText:x.text===y.text,activeSwipeA:x.swipe,activeSwipeB:y.swipe,
   sameShape:JSON.stringify(sx)===JSON.stringify(sy),a:sx,b:sy});
 }
 return {version:1,indexBasis:'zero-based recognized records; positional pairs are not proof of alignment',
  positional,summaryA:summarize(left),summaryB:summarize(right),pairs};
}
