import test from 'node:test';
import assert from 'node:assert/strict';
import {splitLiveVolume} from '../public/memory-live.js';
test('live stream separates actual archive and progressive candidate appendix',()=>{
 assert.deepEqual(splitLiveVolume('First paragraph.'),{chronicle:'First paragraph.',candidates:null});
 assert.deepEqual(splitLiveVolume('First paragraph.\n<<<STARLIGHT_EVIDENCE_JSON>>>\n{"items":['),{chronicle:'First paragraph.',candidates:'{"items":['});
 assert.deepEqual(splitLiveVolume('Text\n<<<STARLIGHT_EVIDENCE_JSON>>>\n{"items":[]}\n<<<END_STARLIGHT_EVIDENCE_JSON>>>'),{chronicle:'Text',candidates:'{"items":[]}\n'});
});
