import test from 'node:test';
import assert from 'node:assert/strict';
import {compileAssistant,normalizeSettings} from '../lib/spectrum-core.js';
test('Assistant sends only ordinary conversation, no RP instructions or welcome',()=>{
 const rows=[{mes:'Welcome',extra:{assistant_welcome:true}},{mes:'System',is_system:true},{mes:'Question',is_user:true},{mes:'Answer'}];
 const v=compileAssistant(rows,'Next',normalizeSettings({recapOnly:true,regex:true,note:{enabled:true,text:'RP'}}));
 assert.deepEqual(v.messages,[{role:'user',content:'Question'},{role:'assistant',content:'Answer'},{role:'user',content:'Next'}]);assert.equal(v.blocked,false);assert.equal(v.budget.mandatory,0);
});
