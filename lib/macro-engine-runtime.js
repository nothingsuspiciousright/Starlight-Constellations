// Explicit first-stage opt-in: never silently switch after a failed expansion.
const requested=process.env.STARLIGHT_MACRO_ENGINE==='original';
let original=null;
if(requested)original=await import('./vendor/silly-macros/index.js');
export const originalMacroEnabled=()=>requested;
export const expandOriginalMacros=(...args)=>original.evaluateOriginal(...args);
