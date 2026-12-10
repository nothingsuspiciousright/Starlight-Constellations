import test from 'node:test';
import assert from 'node:assert/strict';
import {splitLiveVolume} from '../public/memory-live.js';
test('live stream separates actual archive and progressive candidate appendix',()=>{
 assert.deepEqual(splitLiveVolume('First paragraph.'),{chronicle:'First paragraph.',candidates:null});
 assert.deepEqual(splitLiveVolume('First paragraph.\n<<<STARLIGHT_EVIDENCE_JSON>>>\n{"items":['),{chronicle:'First paragraph.',candidates:'{"items":['});
 assert.deepEqual(splitLiveVolume('Text\n<<<STARLIGHT_EVIDENCE_JSON>>>\n{"items":[]}\n<<<END_STARLIGHT_EVIDENCE_JSON>>>'),{chronicle:'Text',candidates:'{"items":[]}\n'});
});

import {memoryOperationStatus,memoryProgressText} from '../public/memory-live.js';
test('active memory operations override stale ready text until final save',()=>{
 const stored='Память готова.';const operation={text:memoryProgressText('audit','receiving',0)};
 assert.match(memoryOperationStatus({stored,busy:true,operation}).text,/В процессе.*ожидание первого символа/);assert.doesNotMatch(memoryOperationStatus({stored,busy:true,operation}).text,/готова/);
 assert.match(memoryOperationStatus({stored,busy:true,operation:{...operation,stopping:true}}).text,/Остановка/);
 assert.equal(memoryOperationStatus({stored,remote:{busy:true,text:'Аудит'}}).state,'running');
 assert.equal(memoryOperationStatus({stored,busy:true}).state,'running');
 assert.equal(memoryOperationStatus({stored,busy:false}).text,stored);
 assert.match(memoryOperationStatus({stored:'Осталось проверить 3 записи.',outcome:{state:'error',text:'Ошибка'}}).text,/Ошибка.*Осталось проверить/);
});
