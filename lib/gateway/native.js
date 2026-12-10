// Native conversation conversion shared by Gemini and Anthropic.
// The existing explicit role adaptation and inline media contract is preserved.
import {fail} from './transport.js';
export function convertNative(c,messages){
 const gem=c.protocol==='gemini',system=[],turns=[];let seen=false;
 for(const m of messages){
  if(m.role==='system'&&!seen){if(typeof m.content!=='string')fail('Unsupported system media');system.push(m.content);continue}
  let role=m.role,content=m.content;
  if(role==='system'){if(!c.adaptSystem)fail('Native protocol cannot preserve interleaved system roles. Enable explicit system-role adaptation or use OpenAI-compatible route.',422);role='user';content='[System instruction]\n'+content+'\n[/System instruction]'}
  seen=true;
  const parts=(typeof content==='string'?[{type:'text',text:content}]:content).map(p=>{
   if(p.type==='text')return gem?{text:p.text}:{type:'text',text:p.text};
   const a=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(p.image_url?.url||'');
   if(!a)fail('Unsupported inline media');return gem?{inlineData:{mimeType:a[1],data:a[2]}}:{type:'image',source:{type:'base64',media_type:a[1],data:a[2]}};
  });
  const r=role==='assistant'?(gem?'model':'assistant'):'user',field=gem?'parts':'content';
  if(turns.at(-1)?.role===r)turns.at(-1)[field].push(...parts);else turns.push({role:r,[field]:parts});
 }
 if(!turns.length)fail('Native protocol requires a conversation',422);
 if(!gem&&turns[0].role!=='user')fail('Anthropic requires a first user message; use an OpenAI route or start with a user turn',422);

 return {gem,system,turns};
}
