import {projectScripts} from './regex-core.js';
self.onmessage=({data})=>{
 try{let text=data.text;if(typeof text!=='string'||text.length>256000)throw Error('Слишком длинный текст');
 for(const r of data.legacy??[]){text=text.replace(new RegExp(r.pattern,r.flags),r.replacement);if(text.length>512000)throw Error('Display-замена слишком велика')}
 const result=projectScripts(text,data.rules??[],data.options??{mode:'display'});postMessage(result)
 }catch(e){postMessage({error:String(e.message||e)})}
};
