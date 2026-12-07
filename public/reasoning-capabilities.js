// Documented Google Gemini 4 capabilities, not a promise about third-party proxies.
// https://ai.google.dev/gemini-api/docs/thinking?generate-content=true
// https://ai.google.dev/gemini-api/docs/openai
export function gemini4(model){
 const match=/(?:^|[\/:])gemini-4-(carbon|argon|neon|hydrogen)(?=$|[-_.:/])/i.exec(String(model??''));
 if(!match)return null;
 const name=match[1].toLowerCase(),extended=['neon','hydrogen'].includes(name);
 return {name,defaultLevel:extended?'high':'medium',levels:extended?['low','medium','high','xhigh']:['low','medium','high']};
}
export function reasoningLevels(model,protocol='openai'){
 const g=gemini4(model);
 if(protocol==='anthropic'||protocol==='gemini'&&!g)return [];
 return g?.levels??['low','medium','high'];
}
export function officialGemini4(model,endpoint){
 try{return !!gemini4(model)&&new URL(endpoint).hostname==='generativelanguage.googleapis.com'}catch{return false}
}
export function reasoningBudgetNote(model,level,output){
 const g=gemini4(model);if(!g||!['high','xhigh'].includes(level||g.defaultLevel))return '';
 return 'Thinking и видимый ответ делят выходной бюджет'+(Number.isFinite(output)&&output<=8192?' (сейчас '+output+' токенов)':'')+'. При небольшом лимите ответ может оборваться или оказаться пустым. Лимит автоматически не повышается.';
}
