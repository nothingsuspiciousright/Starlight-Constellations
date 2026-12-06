import {openHistory} from './reader.js';
import {selectedConnection} from './connections.js';
const $=id=>document.getElementById(id);
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
const button=(t,fn)=>{const b=el('button','',t);b.type='button';b.onclick=fn;return b};
async function api(path,body){const r=await fetch('/api/stories'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify(body)});if(!r.ok){let msg='Ошибка '+r.status;try{msg=(await r.json()).error||msg}catch{}throw Error(msg)}return r}
let active=null,serial=0,busy=false,opening=false,generation=null;
const preview=$('generation-preview'),liveText=$('generation-text'),liveState=$('generation-state'),stop=$('generation-stop');
export const currentStory=()=>active?{id:active.id,title:active.title,revision:active.revision,identity:structuredClone(active.identity),spectrum:structuredClone(active.spectrum)}:null;
export async function saveSpectrum(expected,settings){if(!active||active.id!==expected.id||active.revision!==expected.revision||busy)throw Error('Story changed');if(!await operation({op:'spectrum',settings},Math.max(0,Number($('number').value)-1)))throw Error('Could not save settings');return currentStory()}
export async function bindStory(expected,binding){if(!active||active.id!==expected.id||active.revision!==expected.revision||busy)throw Error('История изменилась. Откройте настройки заново.');if(!await operation({op:'identity',binding},Math.max(0,Number($('number').value)-1)))throw Error('Не удалось сохранить привязку. Проверьте статус истории.');return currentStory()}

const draft=$('narrative-draft'),tools=$('narrative-tools'),send=$('narrative-send'),dialog=$('narrative-dialog');
function draftKey(id){return 'starlight-draft:'+id}
function saveDraft(){if(active)try{localStorage.setItem(draftKey(active.id),JSON.stringify({text:draft.value,role:$('narrative-role').value}))}catch{}}
function readDraft(id){try{return JSON.parse(localStorage.getItem(draftKey(id))||'{}')}catch{return {}}}
function swipeState(row){return {busy:busy||!active,connected:!!active&&row.id===active.messages-1&&row.role==='assistant'&&!!selectedConnection(active.id)}}
function sync(){
 const enabled=!!active,connection=active?selectedConnection(active.id):null;tools.hidden=!enabled;draft.disabled=!enabled||busy;send.disabled=!enabled||busy;draft.placeholder=enabled?(connection?'Продолжение истории…':'Добавить сообщение вручную…'):'Открой рабочую историю…';
 draft.setAttribute('aria-label',enabled?'Черновик сообщения':'Поле ввода будущей генерации');send.setAttribute('aria-label',enabled?(connection?'Отправить модели':'Добавить сообщение'):'Отправить — пока недоступно');send.title=connection?'Отправить модели '+connection.model:enabled?'Сохранить сообщение без API':'Открой рабочую историю';stop.hidden=!generation;send.hidden=!!generation;$('generation-repeat').hidden=$('generation-continue').hidden=!connection;$('generation-repeat').disabled=$('generation-continue').disabled=$('generation-manual').disabled=busy||!enabled;
 $('composer-status').textContent=enabled?(connection?connection.model:'Ручное редактирование'):'Только чтение';
 $('narrative-undo').disabled=busy||!active?.undo;$('narrative-redo').disabled=busy||!active?.redo;
 for(const id of ['narrative-clone','narrative-rename','narrative-refresh','narrative-role'])$(id).disabled=busy||!enabled;
 if(enabled){$('narrative-export').href='/api/stories/'+active.id+'/jsonl?revision='+active.revision;$('narrative-export').download=active.title+'.jsonl'}
 document.dispatchEvent(new Event('starlight:swipe-state'));
}
function clear(){generation?.controller.abort();saveDraft();active=null;serial++;draft.value='';preview.hidden=true;liveText.textContent='';sync()}
document.addEventListener('starlight:opening',()=>{if(!opening)clear()});
document.addEventListener('starlight:closed',clear);
document.addEventListener('starlight:connections',sync);
draft.addEventListener('input',saveDraft);$('narrative-role').onchange=saveDraft;window.addEventListener('pagehide',saveDraft);
export async function openStory(id,anchor=null,guard=()=>true){
 if(generation&&active?.id!==id){generation.controller.abort();preview.hidden=true;liveText.textContent=''}
 const ticket=++serial;
 const v=await(await api('/'+id)).json();
 const links=v.identity||{};
 const [blob,portraits]=await Promise.all([(await api('/'+id+'/jsonl?revision='+v.revision)).blob(),Promise.all([['assistant',links.character],['user',links.persona]].filter(([,id])=>id).map(async([role,id])=>{try{const res=await fetch('/api/identity/'+id);if(!res.ok)return [];const data=await res.json();return [role,data.portrait]}catch{return []}})).then(entries=>Object.fromEntries(entries.filter(x=>x.length===2)))]);
 if(ticket!==serial||!guard())return false;
 if(active?.id!==id){saveDraft();const saved=readDraft(id);draft.value=typeof saved.text==='string'?saved.text:'';$('narrative-role').value=saved.role==='assistant'?'assistant':'user'}
 active=v;opening=true;try{openHistory(new File([blob],v.title,{type:'application/json'}),{id,anchor,action,portraits,swipeState})}finally{opening=false}sync();return true;
}
async function operation(payload,anchor){
 if(!active||busy)return false;
 const a=active,ticket=serial;busy=true;sync();
 try{const v=await(await api('/'+a.id,{revision:a.revision,...payload})).json();
  if(ticket!==serial||active?.id!==a.id)return false;
  return await openStory(v.id,anchor,()=>active?.id===a.id)
 }catch(e){if(active?.id===a.id){$('status').classList.remove('quiet-status');$('status').textContent=e.message;}return false}finally{busy=false;sync()}
}
let resolveForm=null;
function ask(title,{name=null,value=null,note=''}={}){
 if(dialog.open)return Promise.resolve(null);
 $('narrative-title').textContent=title;$('narrative-name-label').hidden=name===null;$('narrative-text-label').hidden=value===null;
 $('narrative-name').value=name??'';$('narrative-text').value=value??'';$('narrative-note').textContent=note;
 $('narrative-confirm').textContent=title==='Удалить сообщение?'?'Удалить':'Сохранить';dialog.showModal();return new Promise(resolve=>{resolveForm=resolve});
}
dialog.addEventListener('close',()=>{const fn=resolveForm;resolveForm=null;fn?.(null)});
$('narrative-close').onclick=()=>dialog.close();
$('narrative-form').onsubmit=e=>{e.preventDefault();const fn=resolveForm;resolveForm=null;const data={title:$('narrative-name').value,text:$('narrative-text').value};dialog.close();fn?.(data)};
async function action(op,row,variant){
 if(!active||busy)return;
 const a=active,message=a.rowIds[row.id];if(!message)return;
 const base={op,message};
 if(op==='regenerate'){if(swipeState(row).connected)await generate('regenerate');return}
 if(op==='select'){await operation({...base,variant},row.id);return}
 let args;
 if(op==='edit'||op==='alternate')args=await ask(op==='edit'?'Редактировать исходный текст':'Добавить альтернативный ответ',{value:op==='edit'?row.text:'',note:'Сохраняется новая ревизия. Оригинальный импорт не меняется.'});
 else if(op==='branch')args=await ask('Новая сюжетная ветка',{name:a.title+' · ветка',note:'Ветка включает выбранное сообщение и всё до него. Исходная история сохранится.'});
 else if(op==='delete')args=await ask('Удалить сообщение?',{note:'Удаление обратимо через Отмену. Последнее сообщение пустой истории удалять нельзя.'});
 if(!args||active!==a)return;
 await operation({...base,...args},row.id);
}
async function manualSend(){if(!active||busy||!draft.value.trim())return;const id=active.id,value=draft.value;if(await operation({op:'append',role:$('narrative-role').value,text:value},active.messages)){if(active?.id===id&&draft.value===value){draft.value='';saveDraft()}}}
async function generate(mode){
 if(!active||busy)return;
 const a=active,config=selectedConnection(a.id),value=draft.value;
 if(!config||mode==='send'&&!value.trim())return;
 
 // Explicit permission per call, separate from the profile's capability switch.
 const count=a.identity?.media?.length??0;
 if(config.media&&count>0&&!window.confirm('Отправить '+count+' выбранных изображений вместе с контекстом на '+new URL(config.endpoint).host+'?'))return;
 const controller=new AbortController(),ticket=serial;generation={controller,id:a.id};busy=true;preview.hidden=false;liveText.textContent='';liveState.textContent='Сборка контекста…';sync();
 let saved=null,partial='',pendingFrame=0;
 const paint=()=>{pendingFrame=0;if(!valid())return;liveText.textContent=partial;liveText.scrollTop=liveText.scrollHeight};
 const valid=()=>active?.id===a.id&&serial===ticket;
 try{
  const response=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},signal:controller.signal,body:JSON.stringify({story:a.id,revision:a.revision,mode,draft:mode==='send'?value:'',connection:config,allowMedia:config.media&&count>0})});
  if(!response.ok||!response.body)throw Error('Локальный HTTP '+response.status);
  const reader=response.body.getReader(),decoder=new TextDecoder();let buf='';
  const event=line=>{
   const e=JSON.parse(line);
   if(e.type==='error')throw Error(e.message);
   if(e.type==='saved'){saved=e;return}
   if(!valid())return;
   if(e.type==='request')liveState.textContent=e.model+' · запрос отправляется';
   if(e.type==='delta'){partial+=e.text;if(!pendingFrame)pendingFrame=requestAnimationFrame(paint)}
  };
  try{for(;;){const {done,value}=await reader.read();buf+=done?decoder.decode():decoder.decode(value,{stream:true});let i;while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i);buf=buf.slice(i+1);if(line)event(line)}if(done){if(buf.trim())event(buf);break}}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  if(!saved)throw Error('Ответ не сохранён. Проверь историю перед повтором.');
  if(valid()){
   if(mode==='send'&&draft.value===value){draft.value='';saveDraft()}
   await openStory(a.id,mode==='send'?a.messages+1:a.messages-1,()=>active?.id===a.id);
   preview.hidden=true;
  }
 }catch(e){if(valid()){if(pendingFrame)cancelAnimationFrame(pendingFrame);pendingFrame=0;paint();liveState.textContent=controller.signal.aborted?'Остановлено · проверь историю перед повтором':e.message;preview.hidden=false}}
 finally{if(pendingFrame)cancelAnimationFrame(pendingFrame);generation=null;busy=false;sync()}
}
send.onclick=()=>active&&selectedConnection(active.id)?generate('send'):manualSend();
$('generation-manual').onclick=manualSend;
$('generation-repeat').onclick=()=>generate('regenerate');
$('generation-continue').onclick=()=>generate('continue');
stop.onclick=()=>generation?.controller.abort();
$('generation-dismiss').onclick=()=>{if(generation)return;preview.hidden=true;liveText.textContent=''};

$('narrative-undo').onclick=()=>operation({op:'undo'},Math.max(0,Number($('number').value)-1));
$('narrative-redo').onclick=()=>operation({op:'redo'},Math.max(0,Number($('number').value)-1));
$('narrative-clone').onclick=async()=>{const a=active;if(!a)return;const v=await ask('Клонировать историю',{name:a.title+' · копия'});if(v&&active===a)await operation({op:'clone',title:v.title},0)};
$('narrative-rename').onclick=async()=>{const a=active;if(!a)return;const v=await ask('Название истории',{name:a.title});if(v&&active===a)await operation({op:'rename',title:v.title},Math.max(0,Number($('number').value)-1))};
$('narrative-refresh').onclick=async()=>{if(!active||busy)return;try{await openStory(active.id,Math.max(0,Number($('number').value)-1))}catch(e){$('status').textContent=e.message}};
export async function createFromImport(entry,guard,close){const existing=(await(await api('')).json()).stories.find(s=>s.source===entry.id&&!s.parent);const v=existing??await(await api('',{source:entry.id,title:entry.displayTitle.replace(/\.jsonl$/i,'')})).json();if(guard()&&await openStory(v.id,0,guard))close()}
export function mountStories(parent,close,{query='',sort='recent'}={}){
 const root=el('section','working-list'),status=el('p','library-status','Загрузка рабочих историй…'),list=el('div','working-list');
 root.append(el('h3','panel-section','✧ Истории'),button('＋ Новая история',async()=>{const v=await ask('Новая история',{name:'Новая история',value:'',note:'Введи первое сообщение рассказчика. Генерация пока не подключена.'});if(!v||!root.isConnected)return;try{const created=await(await api('',{...v,role:'assistant'})).json();if(root.isConnected&&await openStory(created.id,0,()=>root.isConnected&&parent.closest('dialog')?.open))close()}catch(e){status.textContent=e.message}}),status,list);
 parent.append(root);
 (async()=>{try{const data=await(await api('')).json();if(!root.isConnected)return;const q=query.trim().toLocaleLowerCase();const stories=data.stories.filter(s=>s.title.toLocaleLowerCase().includes(q));if(sort==='title')stories.sort((a,b)=>a.title.localeCompare(b.title,'ru'));if(sort==='size')stories.sort((a,b)=>b.messages-a.messages);status.textContent=stories.length+' игровых историй'+(data.warnings?' · ошибок: '+data.warnings:'');
 list.classList.add('grimoire-grid');const cards=await fetch('/api/identity').then(r=>r.ok?r.json():{items:[]}).catch(()=>({items:[]}));const byId=new Map(cards.items.map(x=>[x.id,x]));if(!root.isConnected)return;
 for(const story of stories){const card=el('article','panel-card grimoire-story');card.append(el('div','grimoire-cover','✧'),el('h3','',story.title),el('p','',story.messages+' сообщений · ревизия '+story.revision+(story.parent?' · ветка/копия':'')),button('Открыть рабочую историю',async()=>{try{if(await openStory(story.id,null,()=>root.isConnected&&parent.closest('dialog')?.open))close()}catch(e){status.textContent=e.message}}));const portrait=byId.get(story.identity?.character)?.portrait;if(portrait){const image=el('img','grimoire-cover-image');image.src='/api/identity/asset/'+portrait;image.alt='';image.loading='lazy';image.decoding='async';card.querySelector('.grimoire-cover').prepend(image)}if(story.source){const source=el('details','grimoire-source');source.append(el('summary','','Исходник JSONL'));const download=el('a','','Экспорт оригинала');download.href='/api/library/'+story.source+'/original';download.download=story.title+'.jsonl';source.append(download,button('Читать оригинал',async()=>{try{const res=await fetch('/api/library/'+story.source+'/original');if(!res.ok)throw Error('Исходник недоступен');const blob=await res.blob();if(!root.isConnected)return;openHistory(new File([blob],story.title+'.jsonl',{type:'application/json'}));close()}catch(e){status.textContent=e.message}}));card.append(source)}list.append(card)}
 }catch(e){status.textContent=e.message}})();
}
sync();

export async function createCharacterStory(character,title,text,guard=()=>true){const v=await(await api('',{title,text,role:'assistant',name:character.name,binding:{character:character.id}})).json();if(guard()&&await openStory(v.id,0,guard))return v;return null}
