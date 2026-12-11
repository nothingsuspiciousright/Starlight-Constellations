// Retrieval-only aliases. Never used for evidence validation, identity
// merges, permission changes, canonical spelling, or exact graph directions.
export const searchNameKey=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function forms(v){
 const out=new Set([v]);
 // Conservative regular hard-consonant forms. No guessing for indeclinable
 // endings, soft signs, irregular names or unknown multiword paradigms.
 if(/^[а-я]{4,}[бвгджзклмнпрстфхцчшщ]$/u.test(v)){
  for(const end of ['а','у','ом','е'])out.add(v+end);
 }
 return [...out];
}
export function nominaSearchNames(entities=[]){
 const all=new Map(),byId=new Map();
 for(const e of entities){
  if(!e?.id)continue;
  const names=new Set();
  for(const raw of [e.en,e.ru,...(e.aliases_en??[]),...(e.aliases_ru??[])]){
   const n=searchNameKey(raw);if(!n)continue;names.add(n);
   // Only declared name components, not arbitrary substrings or surnames.
   const first=n.split(' ')[0];
   if(first.length>=3)for(const v of forms(first))names.add(v);
  }
  byId.set(e.id,names);
  for(const n of names){if(!all.has(n))all.set(n,new Set());all.get(n).add(e.id);}
 }
 return new Map([...byId].map(([id,names])=>[id,[...names].filter(n=>all.get(n).size===1)]));
}
export function matchedSearchNames(text,index){
 const body=' '+searchNameKey(text)+' ',out=new Set();
 for(const [id,names] of index)if(names.some(n=>body.includes(' '+n+' ')))out.add(id);
 return out;
}
