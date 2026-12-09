// Optional evidence appendix: never included in the applied Chronicle prose.
import {EVIDENCE_LAYER_RULES} from './memory-layers.js';
export const EVIDENCE_START='<<<STARLIGHT_EVIDENCE_JSON>>>';
export const EVIDENCE_END='<<<END_STARLIGHT_EVIDENCE_JSON>>>';
export function combinedInstruction(kind){
 return '\nOutput in two parts. First write the normal complete Chronicle volume; do not sacrifice it to the appendix. Then on its own line write '+EVIDENCE_START+' followed by a JSON object {"items":[],"questions":[]} and a final line '+EVIDENCE_END+'. The appendix proposes only important distinct '+kind+' records (aim for 12–25, maximum 40 items and 10 questions). Each item contains kind (genesis or anima), message (supplied exact message number), quote (short verbatim contiguous substring of the supplied record, no translation), text (faithful assertion), category (event, relationship, obligation, object, secret, world, location, time, weather, atmosphere, scene, condition, other), scope (current, flashback, dream, meanwhile, interlude, alternate, unknown), slot (empty except Anima explicit state key condition/relationship/world/object/obligation, with :subject), due (literal deadline or empty), hidden (boolean), knows (array of explicitly informed names; empty means nobody if hidden). Never invent knowledge or identity, infer fulfillment of promises, or confuse archived state with present state. Do not invent direct prose quotations from recaps. Use the exact provided text. No entity merge proposals. Questions: {message,text}. The appendix is a proposal, not an independent audit. For uncertain facts omit the item or add a question. If output is tight, prioritize complete Chronicle prose.'+EVIDENCE_LAYER_RULES;
}
export function splitCombined(text){
 const at=text.indexOf(EVIDENCE_START);if(at<0)return {text:text.trim(),evidence:null,warning:'Evidence appendix missing'};
 const volume=text.slice(0,at).trim(),tail=text.slice(at+EVIDENCE_START.length),end=tail.indexOf(EVIDENCE_END);
 if(end<0||tail.slice(end+EVIDENCE_END.length).trim()||tail.indexOf(EVIDENCE_START)>=0)return {text:volume,evidence:null,warning:'Incomplete or ambiguous evidence appendix'};
 try{const v=JSON.parse(tail.slice(0,end).trim());if(!Array.isArray(v?.items)||v.items.length>40||!Array.isArray(v.questions)||v.questions.length>10||v.items.some(x=>!x||!['genesis','anima'].includes(x.kind)))throw Error();return {text:volume,evidence:{items:v.items,questions:v.questions},warning:null}}
 catch{return {text:volume,evidence:null,warning:'Invalid evidence JSON; Chronicle preserved'}}
}
