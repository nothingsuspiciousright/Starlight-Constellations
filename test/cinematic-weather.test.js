import test from 'node:test';
import assert from 'node:assert/strict';
import {cinematicKinds,createCinematicWeather} from '../public/cinematic-weather.js';
test('all cinematic effects render bounded frames with finite coordinates',()=>{
 let calls=0;
 function factory(){
  const check=args=>{for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a))};
  const ctx=new Proxy({}, {get(o,p){if(p in o)return o[p];return (...args)=>{check(args);calls++;if(String(p).includes('Gradient'))return {addColorStop(...a){check(a)}}}},set(o,p,v){check([v]);o[p]=v;return true}});
  return {style:{},getContext:()=>ctx};
 }
 for(const kind of cinematicKinds)for(const [w,h] of [[320,135],[860,240],[1,1]]){
  const layer={append(c){this.canvas=c}};
  const render=createCinematicWeather(layer,kind,w,h,{factory,random:()=>.42,dpr:3});
  assert.equal(typeof render,'function');assert.ok(layer.canvas.width*layer.canvas.height<=725000);
  for(const t of [0,33,66,100,4000,16000,16033])render(t);
 }
 assert.ok(calls>1000);
 assert.equal(createCinematicWeather({},'unknown',320,100,{factory}),null);
});
