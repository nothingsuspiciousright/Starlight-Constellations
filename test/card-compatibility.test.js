import test from 'node:test';
import assert from 'node:assert/strict';
import {cardCompatibility} from '../lib/card-compatibility.js';
test('advisory upstream validator recognizes legacy V1 and does not mutate input',()=>{
 const card=Object.freeze({name:'Fixture',description:'',personality:'',scenario:'',first_mes:'',mes_example:''});
 assert.deepEqual(cardCompatibility(card),{version:1,compatible:true,field:null});
});
test('advisory upstream validator recognizes V3',()=>{
 assert.deepEqual(cardCompatibility({spec:'chara_card_v3',spec_version:'3.0',data:{name:'Fixture'}}),{version:3,compatible:true,field:null});
});
test('advisory upstream validator reports incomplete or invalid input without changing storage',()=>{
 const card={spec:'chara_card_v2',spec_version:'2.0',data:{name:'Fixture'}},before=structuredClone(card);
 assert.equal(cardCompatibility(card).compatible,false);assert.deepEqual(card,before);
 assert.deepEqual(cardCompatibility(null),{version:null,compatible:false,field:'card'});
});
