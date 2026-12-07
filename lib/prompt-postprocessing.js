// Prompt transport formatting only. Never modify stored history or source records.
import {LibraryError} from './library-store.js';
export const promptModes=['none','merge','semi','strict','single'];
export function normalizePromptMode(value){
 if(value===undefined||value===null||value==='')return 'none';
 if(!promptModes.includes(value))throw new LibraryError('Invalid Prompt Post-Processing mode',422);
 return value;
}
const parts=content=>typeof content==='string'?[{type:'text',text:content}]:content;
function join(a,b){return typeof a==='string'&&typeof b==='string'?a+'\n\n'+b:[...parts(a),{type:'text',text:'\n\n'},...parts(b)]}
function wrap(content,role){return typeof content==='string'?'['+role+']\n'+content+'\n[/'+role+']':[{type:'text',text:'['+role+']\n'},...content,{type:'text',text:'\n[/'+role+']'}]}
export function postProcessMessages(messages,value){
 const mode=normalizePromptMode(value);if(mode==='none')return messages;
 const output=[];let seenConversation=false;
 for(const m of messages){
  if(!['system','user','assistant'].includes(m.role)||m.tool_calls?.length||m.function_call||m.tool_call_id)throw new LibraryError('Prompt Post-Processing supports text and inline media, not tool-call history',422);
  if(typeof m.content!=='string'&&!Array.isArray(m.content))throw new LibraryError('Unsupported message content',422);
  let role=m.role,content=m.content;
  if(mode==='single'){content=wrap(content,role);role='user'}
  else if(mode==='semi'||mode==='strict'){
   if(role==='system'&&seenConversation){role='user';content=wrap(content,'System instruction')}
   if(role!=='system'){
    if(!seenConversation&&mode==='strict'&&role==='assistant')output.push({role:'user',content:'[Start a new chat]'});
    seenConversation=true;
   }
  }
  const prev=output.at(-1);
  if(prev?.role===role)prev.content=join(prev.content,content);else output.push({role,content});
 }
 return output;
}
