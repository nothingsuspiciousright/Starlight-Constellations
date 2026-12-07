import {postProcessMessages,normalizePromptMode} from './prompt-postprocessing.js';
import {compile,compileAssistant,estimate} from './spectrum-core.js';
import {createLocalTokenizer} from './local-tokenizer.js';
// One consistent counter per compilation. Missing packs fall back before allocation;
// encoding failure during compilation is an error, not a mixed-unit budget.
export async function tokenizedCompile(input,{tokenizer=createLocalTokenizer()}={}){
 const model=input.tokenizerModel;
 let engine=null;
 if(model)try{engine=await tokenizer.prepare(model)}catch{}
 const counter=engine?{name:engine.name,estimate:s=>engine.count(s)+6,method:engine.name+' · text + 6 per block; 5% separate safety reserve'}:null;
 const result=input.assistantOnly?compileAssistant(input.rows,input.draft,input.settings,counter):compile(input,counter);
 result.budget.tokenizerStatus=engine?'local':model?'fallback':'not-selected';
 const mode=normalizePromptMode(input.promptPostProcessing);
 if(mode!=='none'){
  const processed=postProcessMessages(result.messages,mode),measure=counter?.estimate??estimate,estimated=processed.reduce((n,m)=>n+measure(m.content),0);
  result.postProcessing={mode,before:result.messages.length,after:processed.length,estimated};
  result.budget.postProcessing=result.postProcessing;
  if(estimated>result.budget.available){result.blocked=true;result.warnings.push('Post-processed prompt exceeds context budget; reduce context usage or choose another mode.')}
  if(input.localTokenizer===true)result.processedMessages=processed;
 }
 if(input.localTokenizer===true)result.tokenization=await tokenizer.measure(model,result.messages,result.trace);
 return result;
}
