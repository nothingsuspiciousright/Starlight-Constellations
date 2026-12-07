// Single source of truth for RP generation-only instructions.
export const utilityDefaults=Object.freeze({
 opening:'Generate an original opening scene for this story, consistent with the character, scenario, persona, lore and active narrative instructions. Establish a situation without deciding the user character’s actions or dialogue. Begin directly with the narrative.',
 openingSwipe:'Generate an original alternative opening scene for this story, consistent with the character, scenario, persona, lore and active narrative instructions. Establish a situation without deciding the user character’s actions or dialogue. Begin directly with the narrative.',
 continue:'Continue the last assistant reply directly, without repeating it.'
});
export const utilityKey='starlight_utility_prompts';
export function utilityPrompts(preset){
 const raw=preset?.extensions?.[utilityKey];
 if(raw===undefined)return {...utilityDefaults};
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid Utility Prompts');
 const out={...utilityDefaults};
 for(const k of Object.keys(utilityDefaults))if(Object.hasOwn(raw,k)){
  if(typeof raw[k]!=='string'||!raw[k].trim()||raw[k].length>16000)throw Error('Utility Prompt '+k+': expected nonempty text up to 16000 characters');
  out[k]=raw[k];
 }
 return out;
}
