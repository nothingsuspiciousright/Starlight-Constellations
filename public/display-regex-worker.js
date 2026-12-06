self.onmessage=({data})=>{
 try{let text=data.text;if(typeof text!=='string'||text.length>256000)throw Error('Слишком длинный текст');
 for(const r of data.rules){text=text.replace(new RegExp(r.pattern,r.flags),r.replacement);if(text.length>512000)throw Error('Display-замена слишком велика')}
 postMessage({text})}catch(e){postMessage({error:String(e.message||e)})}
};
