import test from 'node:test';
import assert from 'node:assert/strict';
test('legacy weather uses bounded, scene-sized particle budgets',async()=>{
 const prev={document:globalThis.document,matchMedia:globalThis.matchMedia,MutationObserver:globalThis.MutationObserver};
 try{
  globalThis.document={body:{dataset:{}},addEventListener(){}};
  globalThis.matchMedia=()=>({matches:false,addEventListener(){}});
  globalThis.MutationObserver=class{observe(){}};
  const {legacyWeatherTuning}=await import('../public/original-weather.js');
  const sample=legacyWeatherTuning('snow',360,160,390,800);
  assert.equal(sample.count,47);
  assert.ok(sample.travelScale>.2&&sample.travelScale<.25);
  assert.ok(sample.referenceWidth===360);
  for(const k of ['snow','rain','petals','leaves','starfall','embers','fireflies','sun','fog','frost']){
   for(const [w,h,vw,vh] of [[1,1,390,800],[360,160,390,800],[800,200,1440,900],[900,650,900,650]]){
    const p=legacyWeatherTuning(k,w,h,vw,vh);
    assert.ok(Number.isInteger(p.count)&&p.count>=1&&p.count<=96,k);
    assert.ok(p.travelScale>0&&p.travelScale<=1,k);
   }
  }
 }finally{for(const [key,value] of Object.entries(prev)){if(value===undefined)delete globalThis[key];else globalThis[key]=value}}
});
