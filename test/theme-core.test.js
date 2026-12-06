import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeTheme,themeDocument} from '../public/theme-core.js';
const defaults={size:17,layout:'horizon',background:'moonlight',drop:true,textColor:'#e0dedd',font:'Georgia,serif',gap:12};
test('theme import only uses known data properties, bounds and enum values',()=>{
 const input=JSON.parse('{"size":999,"layout":"other","background":"url(https://example.com)","drop":false,"textColor":"red","font":"evil","gap":-9,"unknown":"x","__proto__":{"bad":1}}');
 const theme=normalizeTheme(input,defaults);assert.deepEqual(theme,{...defaults,size:24,drop:false,gap:4});assert.equal({}.bad,undefined);
 assert.equal(normalizeTheme({background:'a'.repeat(64),textColor:'#ffffff',layout:'workspace'},defaults).layout,'workspace');
 assert.deepEqual(normalizeTheme(null,defaults),defaults);assert.deepEqual(themeDocument(theme),{schema:1,type:'starlight-theme',theme});
});

test('legacy fade migrates independently and explicit zero survives',()=>{const d={edgeFade:18,edgeFadeTop:18,edgeFadeBottom:18};assert.deepEqual(normalizeTheme({edgeFade:27},d),{edgeFade:27,edgeFadeTop:27,edgeFadeBottom:27});assert.deepEqual(normalizeTheme({edgeFade:27,edgeFadeTop:0,edgeFadeBottom:100},d),{edgeFade:27,edgeFadeTop:0,edgeFadeBottom:80});});
