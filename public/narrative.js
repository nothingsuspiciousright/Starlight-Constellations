import {openHistory} from './reader.js';
const $=id=>document.getElementById(id);
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
const button=(t,fn)=>{const b=el('button','',t);b.type='button';b.onclick=fn;return b};
async function api(path,body){const r=await fetch('/api/stories'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify(body)});if(!r.ok){let msg='Ошибка '+r.status;try{msg=(await r.json()).error||msg}catch{}throw Error(msg)}return r}
let active=null,serial=0,busy=false,opening=false;
export const currentStory=()=>active?{id:active.id,title:active.title,revision:active.revision,identity:structuredClone(active.identity),spectrum:structuredClone(active.spectrum)}:null;
export async function saveSpectrum(expected,settings){if(!active||active.id!==expected.id||active.revision!==expected.revision||busy)throw Error('Story changed');if(!await operation({op:'spectrum',settings},Math.max(0,Number($('number').value)-1)))throw Error('Could not save settings');return currentStory()}
export async function bindStory(expected,binding){if(!active||active.id!==expected.id||active.revision!==expected.revision||busy)throw Error('История изменилась. Откройте настройки заново.');if(!await operation({op:'identity',binding},Math.max(0,Number($('number').value)-1)))throw Error('Не удалось сохранить привязку. Проверьте статус истории.');return currentStory()}

const draft=$('narrative-draft'),tools=$('narrative-tools'),send=$('narrative-send'),dialog=$('narrative-dialog');
function draftKey(id){return 'starlight-draft:'+id}
function saveDraft(){if(active)try{localStorage.setItem(draftKey(active.id),JSON.stringify({text:draft.value,role:$('narrative-role').value}))}catch{}}
function readDraft(id){try{return JSON.parse(localStorage.getItem(draftKey(id))||'{}')}catch{return {}}}
function sync(){
 const enabled=!!active;tools.hidden=!enabled;draft.disabled=!enabled||busy;send.disabled=!enabled||busy;draft.placeholder=enabled?'Добавить сообщение вручную…':'Продолжение истории… (макет)';
 draft.setAttribute('aria-label',enabled?'Черновик сообщения':'Поле ввода будущей генерации');send.setAttribute('aria-label',enabled?'Добавить сообщение':'Отправить — пока недоступно');send.title=enabled?'Сохранить сообщение без API':'Генерация ещё не реализована';
 $('composer-status').textContent=enabled?(active.identity?.persona?'Персона выбрана для истории · вручную':'Ручное редактирование · API не подключён'):'Только чтение · генерация в плане';
 $('narrative-undo').disabled=busy||!active?.undo;$('narrative-redo').disabled=busy||!active?.redo;
 for(const id of ['narrative-clone','narrative-rename','narrative-refresh','narrative-role'])$(id).disabled=busy||!enabled;
 if(enabled){$('narrative-export').href='/api/stories/'+active.id+'/jsonl?revision='+active.revision;$('narrative-export').download=active.title+'.jsonl'}
}
function clear(){saveDraft();active=null;serial++;draft.value='';sync()}
document.addEventListener('starlight:opening',()=>{if(!opening)clear()});
document.addEventListener('starlight:closed',clear);
draft.addEventListener('input',saveDraft);$('narrative-role').onchange=saveDraft;window.addEventListener('pagehide',saveDraft);
export async function openStory(id,anchor=null,guard=()=>true){
 const ticket=++serial;
 const v=await(await api('/'+id)).json();
 const links=v.identity||{};
 const [blob,portraits]=await Promise.all([(await api('/'+id+'/jsonl?revision='+v.revision)).blob(),Promise.all([['assistant',links.character],['user',links.persona]].filter(([,id])=>id).map(async([role,id])=>{try{const res=await fetch('/api/identity/'+id);if(!res.ok)return [];const data=await res.json();return [role,data.portrait]}catch{return []}})).then(entries=>Object.fromEntries(entries.filter(x=>x.length===2)))]);
 if(ticket!==serial||!guard())return false;
 if(active?.id!==id){saveDraft();const saved=readDraft(id);draft.value=typeof saved.text==='string'?saved.text:'';$('narrative-role').value=saved.role==='assistant'?'assistant':'user'}
 active=v;opening=true;try{openHistory(new File([blob],v.title,{type:'application/json'}),{id,anchor,action,portraits})}finally{opening=false}sync();return true;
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
 if(op==='select'){await operation({...base,variant},row.id);return}
 let args;
 if(op==='edit'||op==='alternate')args=await ask(op==='edit'?'Редактировать исходный текст':'Добавить альтернативный ответ',{value:op==='edit'?row.text:'',note:'Сохраняется новая ревизия. Оригинальный импорт не меняется.'});
 else if(op==='branch')args=await ask('Новая сюжетная ветка',{name:a.title+' · ветка',note:'Ветка включает выбранное сообщение и всё до него. Исходная история сохранится.'});
 else if(op==='delete')args=await ask('Удалить сообщение?',{note:'Удаление обратимо через Отмену. Последнее сообщение пустой истории удалять нельзя.'});
 if(!args||active!==a)return;
 await operation({...base,...args},row.id);
}
send.onclick=async()=>{if(!active||busy||!draft.value.trim())return;const id=active.id,value=draft.value;if(await operation({op:'append',role:$('narrative-role').value,text:value},active.messages)){if(active?.id===id&&draft.value===value){draft.value='';saveDraft()}}};
$('narrative-undo').onclick=()=>operation({op:'undo'},Math.max(0,Number($('number').value)-1));
$('narrative-redo').onclick=()=>operation({op:'redo'},Math.max(0,Number($('number').value)-1));
$('narrative-clone').onclick=async()=>{const a=active;if(!a)return;const v=await ask('Клонировать историю',{name:a.title+' · копия'});if(v&&active===a)await operation({op:'clone',title:v.title},0)};
$('narrative-rename').onclick=async()=>{const a=active;if(!a)return;const v=await ask('Название истории',{name:a.title});if(v&&active===a)await operation({op:'rename',title:v.title},Math.max(0,Number($('number').value)-1))};
$('narrative-refresh').onclick=async()=>{if(!active||busy)return;try{await openStory(active.id,Math.max(0,Number($('number').value)-1))}catch(e){$('status').textContent=e.message}};
export async function createFromImport(entry,guard,close){const v=await(await api('',{source:entry.id,title:entry.displayTitle+' · рабочая копия'})).json();if(guard()&&await openStory(v.id,0,guard))close()}
export function mountStories(parent,close){
 const root=el('section','working-list'),status=el('p','library-status','Загрузка рабочих историй…'),list=el('div','working-list');
 root.append(el('h3','panel-section','✧ Рабочие истории'),button('＋ Новая история',async()=>{const v=await ask('Новая история',{name:'Новая история',value:'',note:'Введи первое сообщение рассказчика. Генерация пока не подключена.'});if(!v||!root.isConnected)return;try{const created=await(await api('',{...v,role:'assistant'})).json();if(root.isConnected&&await openStory(created.id,0,()=>root.isConnected&&parent.closest('dialog')?.open))close()}catch(e){status.textContent=e.message}}),status,list);
 parent.append(root);
 (async()=>{try{const data=await(await api('')).json();if(!root.isConnected)return;status.textContent=data.stories.length+' рабочих историй'+(data.warnings?' · ошибок: '+data.warnings:'');
 list.classList.add('grimoire-grid');const cards=await fetch('/api/identity').then(r=>r.ok?r.json():{items:[]}).catch(()=>({items:[]}));const byId=new Map(cards.items.map(x=>[x.id,x]));if(!root.isConnected)return;
 for(const story of data.stories){const card=el('article','panel-card grimoire-story');card.append(el('div','grimoire-cover','✧'),el('h3','',story.title),el('p','',story.messages+' сообщений · ревизия '+story.revision+(story.parent?' · ветка/копия':'')),button('Открыть рабочую историю',async()=>{try{if(await openStory(story.id,null,()=>root.isConnected&&parent.closest('dialog')?.open))close()}catch(e){status.textContent=e.message}}));const portrait=byId.get(story.identity?.character)?.portrait;if(portrait){const image=el('img','grimoire-cover-image');image.src='/api/identity/asset/'+portrait;image.alt='';image.loading='lazy';image.decoding='async';card.querySelector('.grimoire-cover').prepend(image)}list.append(card)}
 }catch(e){status.textContent=e.message}})();
}
sync();

export async function createCharacterStory(character,title,text,guard=()=>true){const v=await(await api('',{title,text,role:'assistant',name:character.name,binding:{character:character.id}})).json();if(guard()&&await openStory(v.id,0,guard))return v;return null}
