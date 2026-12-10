import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceRecapShape,auditRecapExports} from '../lib/recap-source-integrity.js';
test('Recognizes quote-aware opening without exporting attributes',()=>{
 const text='<en><details data-note="a < b"><summary>Heading</summary>Neutral body</details></en>';
 const s=sourceRecapShape(text);
 assert.equal(s.status,'opening-missed-by-simple-scanner');assert.equal(s.inside['open:details'],1);
 assert(!JSON.stringify(s).includes('Heading'));assert(!JSON.stringify(s).includes('data-note'));
});
test('Separates missing, outside and quoted envelope tags',()=>{
 assert.equal(sourceRecapShape('<en><summary>Heading</summary>Text</details></en>').status,'no-opening-found');
 assert.equal(sourceRecapShape('<details><en><summary>Heading</summary>Text</details></en>').status,'opening-before-envelope');
 assert.equal(sourceRecapShape('<details title="<en>"><summary>Heading</summary>Text</details></en>').status,'literal-envelope-inside-tag');
 assert.equal(sourceRecapShape('<en><details><summary>Heading</summary>Text</details></en>').status,'paired-details-inside');
});
test('Compares exports locally and does not serialize narrative or hashes',()=>{
 const header=JSON.stringify({chat_metadata:{}});
 const row={mes:'<en>Secret neutral notebook</en>',swipe_id:0};
 const a=header+'\n'+JSON.stringify(row),b=JSON.stringify([{...row}]);
 const r=auditRecapExports(a,b);assert.equal(r.positional,true);assert.equal(r.pairs[0].exactText,true);assert.equal(r.pairs[0].sameShape,true);
 assert(!JSON.stringify(r).includes('Secret neutral notebook'));
 const mismatch=auditRecapExports(a,JSON.stringify([{mes:'Other',is_user:true}]));
 assert.equal(mismatch.positional,false);assert.deepEqual(mismatch.pairs,[]);
});
