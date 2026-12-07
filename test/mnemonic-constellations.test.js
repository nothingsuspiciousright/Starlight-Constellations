import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanMnemonic,mnemonicSignals} from '../lib/mnemonic-constellations.js';
import {searchNavigator} from '../lib/semantic-navigator.js';
import {evidenceAction} from '../lib/evidence-core.js';
import {emptyMemory,projectMemory} from '../lib/memory-core.js';
const ref=i=>({id:'r'+i,hash:'h'+i});
const entities=[{id:'ada',en:'Ada',ru:'Ада',aliases_en:[],aliases_ru:[]},{id:'noah',en:'Noah',ru:'Ноа',aliases_en:[],aliases_ru:[]}];
const parent={id:'f',kind:'genesis',category:'relationship',scope:'current',message:1,sourceNumber:1,source:ref(1),text:'Ada offered Noah shelter.',quote:'Ada offered Noah shelter.',hidden:false,knows:[]};
const hint={en:'when words failed he offered shelter',ru:'когда не нашлось слов он предложил укрытие',kind:'indirect',refs:[1]};
const motif={en:'silver pocket watch',ru:'серебряные карманные часы',role:'keepsake',participants:['Ada','Noah'],refs:[1]};
const fingerprint={actor:'Ada',target:'Noah',refs:[1],outward:{en:'she offered shelter quietly',ru:'она тихо предложила укрытие'}};
const reg={exact:n=>({Ada:'ada',Noah:'noah','Ада':'ada','Ноа':'noah'}[n]??null)};
test('metadata stays parent-source bound; invalid hints are explicit and core fact survives',()=>{
 const raw={anticipation:[hint,{...hint,refs:[2]}],fingerprints:[fingerprint,{...fingerprint,actor:'Bram'}],motifs:[motif]};
 const clean=cleanMnemonic(raw,parent);assert.equal(clean.value.anticipation.length,1);assert.equal(clean.value.fingerprints.length,1);assert.equal(clean.value.motifs.length,1);assert(clean.issues.length>=2);
 assert.equal(cleanMnemonic({worldLexicon:[{en:'silver watch',ru:'серебряные часы',refs:[1]}]},parent).value,null);
});
test('hypothetical allusion retrieves reviewed fact without projecting hint as fact',()=>{
 const f={...parent,resonance:{anticipation:[hint]}};
 const n=searchNavigator({facts:[f],entities,query:'when words failed he offered shelter'});assert.equal(n.hits[0].id,'fact:f');assert(n.hits[0].reasons.some(x=>x.includes('mnemonic anticipation')));assert.equal(n.hits[0].text,parent.text);
 const rows=[{mes:parent.quote,_memoryRef:parent.source}];const state={...emptyMemory(),mode:'chronicle',facts:[f],stableConfig:{enabled:true,recallBudget:0,maxRecall:0}};
 const p=projectMemory(state,rows);assert(p.blocks.some(x=>x.content.includes(parent.text)));assert(!p.blocks.some(x=>x.content.includes(hint.en)));
});
test('fingerprints require exact direction and unique confirmed participants',()=>{
 const f={...parent,resonance:{fingerprints:[fingerprint]}};
 const q='Ada → Noah: she offered shelter quietly';
 const n=searchNavigator({facts:[f],entities,query:q});assert.equal(n.hits[0].id,'fact:f');assert(n.hits[0].reasons.some(x=>x.includes('emotional fingerprint')));
 assert.equal(searchNavigator({facts:[f],entities,query:'Noah → Ada: she offered shelter quietly'}).hits.length,0);
 assert.equal(searchNavigator({facts:[f],entities:[...entities,{...entities[0],id:'other'}],query:q}).hits.length,0);
});
test('motif constellations use distinct current sources and confirmed participants only',()=>{
 const a={...parent,text:'Ada showed Noah a silver pocket watch.',quote:'Ada showed Noah a silver pocket watch.',resonance:{motifs:[motif]}};
 const b={...a,id:'b',message:2,sourceNumber:2,source:ref(2),resonance:{motifs:[{...motif,refs:[2]}]}};
 // b has the same motif and can be found directly, but grouping must not use a dream or same source.
 const x=mnemonicSignals([a,b],reg,'silver pocket watch');assert(x.get('f').some(h=>h.family==='motif'));assert(x.get('b').some(h=>h.family==='motif'));assert(x.get('f').some(h=>h.family==='constellation'));assert(x.get('b').some(h=>h.family==='constellation'));
 const dream=mnemonicSignals([a,{...b,scope:'dream'}],reg,'silver pocket watch');assert(!dream.get('f').some(h=>h.family==='constellation'));
 const same=mnemonicSignals([a,{...b,source:a.source}],reg,'silver pocket watch');assert(!same.get('f').some(h=>h.family==='constellation'));
 const unbound=mnemonicSignals([a,{...b,text:parent.text,quote:parent.quote}],reg,'silver pocket watch');assert(!unbound.get('f').some(h=>h.family==='constellation'));
 const different=mnemonicSignals([a,{...b,text:'Ada showed Bram a silver pocket watch.',quote:'Ada showed Bram a silver pocket watch.',resonance:{motifs:[{...motif,participants:['Ada','Bram'],refs:[2]}]}}],{exact:n=>n==='Bram'?'bram':reg.exact(n)},'silver pocket watch');assert(!different.get('f').some(h=>h.family==='constellation'));
 const hidden={...b,hidden:true,knows:['Ada']};assert(!mnemonicSignals([a,hidden],reg,'silver pocket watch',{manual:false}).has('b'));
 const out=mnemonicSignals([{...a,resonance:{motifs:[motif]}}],reg,'silver pocket watch');assert(!out.get('f').some(h=>h.family==='constellation'));
});
test('approved hint edit validates source, leaves fact identity and state unchanged',async()=>{
 const state={...emptyMemory(),facts:[parent]},refs=[parent.source],read=async()=>({mes:parent.quote});
 await evidenceAction(state,{type:'evidence-mnemonic-edit',id:'f',reviewed:true,resonance:{anticipation:[hint]}},refs,read);
 assert.deepEqual(state.facts[0].resonance.anticipation,[hint]);const {resonance,...rest}=state.facts[0];assert.deepEqual(rest,parent);
 await assert.rejects(evidenceAction(state,{type:'evidence-mnemonic-edit',id:'f',reviewed:true,resonance:{anticipation:[{...hint,refs:[2]}]}},refs,read));
 await assert.rejects(evidenceAction(state,{type:'evidence-mnemonic-edit',id:'f',reviewed:true,resonance:null},[{...ref(1),hash:'changed'}],read));
});
