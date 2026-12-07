import {projectScripts,addsForeignMarkup} from './regex-core.js';
self.onmessage=({data})=>{
 try{let text=data.text;if(typeof text!=='string'||text.length>256000)throw Error('Слишком длинный текст');
 const guarded=[];for(const r of data.legacy??[]){const next=text.replace(new RegExp(r.pattern,r.flags),r.replacement);if(next.length>512000)throw Error('Display-замена слишком велика');if(addsForeignMarkup(text,next))guarded.push(r.name||'Legacy display rule');else text=next}
 const result=projectScripts(text,data.rules??[],data.options??{mode:'display'});postMessage({...result,guarded:[...guarded,...result.guarded]})
 }catch(e){postMessage({error:String(e.message||e)})}
};
