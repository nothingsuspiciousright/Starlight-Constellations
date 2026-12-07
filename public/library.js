import {openHistory} from './reader.js';
import {beginLoading} from './loading.js';
import {mountStories,createFromImport} from './narrative.js';
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const btn=(text,action)=>{const e=node('button','',text);e.type='button';e.onclick=action;return e};
async function request(url,opts){const r=await fetch(url,opts);if(!r.ok){let msg='Ошибка '+r.status;try{msg=(await r.json()).error||msg}catch{}throw Error(msg)}return r}
async function mutate(entry,patch){return (await request('/api/library/'+entry.id+'/state',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify({revision:entry.revision,...patch})})).json()}
function select(label,values){const e=node('select','library-select');e.setAttribute('aria-label',label);for(const [v,t] of values){const o=node('option','',t);o.value=v;e.append(o)}return e}
export function mountLibrary(parent,close){
 const root=node('section','library-view');parent.append(root);
 const bar=node('div','library-bar'),input=node('input');input.type='file';input.multiple=true;input.accept='.jsonl,application/json,text/plain';input.hidden=true;input.setAttribute('aria-label','Импорт историй в библиотеку');
 const importBtn=btn('＋ Импорт JSONL',()=>input.click()),refresh=btn('Обновить',()=>load(0));const seed=btn('✧ Заполнить тестовыми историями',async()=>{seed.disabled=true;report.replaceChildren(node('p','','Подготавливаю тестовые истории…'));try{const result=await(await request('/api/demo/seed',{method:'POST',headers:{'X-Starlight-Import':'1'}})).json();status.textContent='Демо: '+result.stories+' историй · '+result.identities+' записей. Открой библиотеку заново для рабочих историй.';await load(0);if(root.isConnected){report.replaceChildren(node('p','','Демо готово: '+result.stories+' рабочих историй и '+result.identities+' записей.'))}}catch(e){status.textContent=e.message}finally{seed.disabled=false}});bar.append(importBtn,refresh,seed,input);
 const help=node('p','panel-note','Единая библиотека историй. Открывай игру прямо из карточки; оригиналы JSONL остаются неизменными. До 64 MiB и 20 000 сообщений на файл.');
 const search=node('input','library-search');search.type='search';search.placeholder='Название, персонаж, тег…';search.setAttribute('aria-label','Поиск в библиотеке');
 const filters=node('div','library-bar'),filter=select('Раздел библиотеки',[['active','Все истории'],['favorite','Избранное'],['archive','Архив'],['originals','Все исходники']]),sort=select('Сортировка',[['recent','Недавние'],['title','По названию'],['size','По объёму']]),collection=select('Коллекция',[['','Все коллекции']]);filters.append(filter,sort,collection);
 const status=node('p','library-status');status.setAttribute('role','status');
 const results=node('div','library-results'),pager=node('div','library-bar'),report=node('div','library-import-report');
 const workingHost=node('div','unified-working');root.append(bar,help,report,search,filters,workingHost,status,results,pager);
 let seq=0,offset=0,timer=0,busy=false;
 const visible=()=>root.isConnected&&parent.closest('dialog')?.open;
 async function change(entry,patch){try{await mutate(entry,patch);if(visible())await load(offset)}catch(e){if(visible())status.textContent=e.message}}
 function editor(entry,detail){
  const existing=detail.querySelector('.library-editor');if(existing){existing.remove();return}
  const form=node('form','library-editor');const fields={};for(const [key,label,value] of [['displayTitle','Название',entry.displayTitle],['collection','Коллекция',entry.collection],['tags','Теги через запятую',entry.tags.join(', ')]]){const wrap=node('label','library-field',label),i=node('input');i.value=value;i.maxLength=key==='tags'?980:200;i.setAttribute('aria-label',label);wrap.append(i);form.append(wrap);fields[key]=i}
  const save=node('button','','Сохранить');save.type='submit';form.append(save,btn('Отмена',()=>form.remove()));form.onsubmit=async e=>{e.preventDefault();save.disabled=true;await change(entry,{displayTitle:fields.displayTitle.value,collection:fields.collection.value,tags:fields.tags.value.split(',').map(s=>s.trim()).filter(Boolean)});save.disabled=false};detail.append(form);
 }
 async function load(start=0){
  const n=++seq;workingHost.replaceChildren();if(filter.value==='active'&&!collection.value)mountStories(workingHost,close,{query:search.value,sort:sort.value});status.textContent='Загрузка каталога…';results.replaceChildren();pager.replaceChildren();
  try{const data=await(await request('/api/library?'+new URLSearchParams({q:search.value,offset:start,limit:24,filter:filter.value==='originals'?'active':filter.value,sort:sort.value,collection:collection.value,unlinked:filter.value==='active'?'1':'0'}))).json();if(n!==seq||!root.isConnected)return;offset=data.offset;if(offset>0&&!data.entries.length){load(Math.max(0,offset-24));return}
   const chosen=collection.value;collection.replaceChildren();for(const name of ['',...new Set([...data.collections,...(chosen?[chosen]:[])])]){const o=node('option','',name||'Все коллекции');o.value=name;collection.append(o)}collection.value=chosen;
   status.textContent=data.total+(filter.value==='active'?' новых импортов':' исходников')+(data.warnings?' · повреждённых записей: '+data.warnings:'');
   if(!data.entries.length&&filter.value!=='active')results.append(node('p','panel-note',search.value?'Ничего не найдено.':'В этом разделе пока нет историй.'));
   for(const entry of data.entries){
    const card=node('article','library-story'),cover=node('div','library-cover',entry.favorite?'✦':'✧'),detail=node('div','library-detail'),title=node('h3','',entry.displayTitle),meta=node('p','',[entry.character,entry.messages+' сообщений',(entry.bytes/1048576).toFixed(2)+' MiB'].filter(Boolean).join(' · '));
    const actions=node('div','library-bar');
    const read=btn('Читать',async()=>{clearTimeout(timer);read.disabled=true;status.textContent='Открытие локальной копии…';try{const blob=await(await request('/api/library/'+entry.id+'/original')).blob();if(!visible()||n!==seq)return;try{await mutate(entry,{opened:true})}catch{}if(!visible()||n!==seq)return;openHistory(new File([blob],entry.title,{type:'application/json'}));close()}catch(e){if(visible())status.textContent=e.message}finally{read.disabled=false}});
    const save=node('a','library-export','Экспорт оригинала');save.href='/api/library/'+entry.id+'/original';save.download=entry.title;
    const fav=btn(entry.favorite?'★':'☆',()=>change(entry,{favorite:!entry.favorite}));fav.setAttribute('aria-label',entry.favorite?'Убрать из избранного':'В избранное');
    const more=btn('Править',()=>editor(entry,detail));
    const archive=btn(entry.archived?'Восстановить':'В архив',()=>change(entry,{archived:!entry.archived}));
    const verify=btn('Проверить SHA',async()=>{verify.disabled=true;try{await request('/api/library/'+entry.id+'/verify',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:'{}'});status.textContent='SHA-256 совпадает · '+entry.displayTitle}catch(e){status.textContent=e.message}finally{verify.disabled=false}});
    const work=btn('Открыть историю',async()=>{clearTimeout(timer);work.disabled=true;try{await createFromImport(entry,()=>visible()&&n===seq,close)}catch(e){if(visible())status.textContent=e.message}finally{work.disabled=false}});actions.append(work,read,fav,more,archive,verify,save);detail.append(title,meta);if(entry.collection||entry.tags.length)detail.append(node('p','library-tags',[entry.collection,...entry.tags].filter(Boolean).join(' · ')));detail.append(actions);card.append(cover,detail);results.append(card);
   }
   if(offset>0)pager.append(btn('‹ Назад',()=>load(Math.max(0,offset-24))));if(offset+data.entries.length<data.total)pager.append(btn('Дальше ›',()=>load(offset+24)));
  }catch(e){if(n===seq&&root.isConnected)status.textContent=e.message}
 }
 search.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>load(0),200)};filter.onchange=sort.onchange=collection.onchange=()=>load(0);
 input.onchange=async()=>{if(busy)return;const files=Array.from(input.files||[]);input.value='';if(!files.length)return;busy=true;importBtn.disabled=true;report.replaceChildren();
  const loading=beginLoading('Gathering stories…',{total:files.length,done:0,detail:'0 / '+files.length+' файлов обработано'});
  try{for(let i=0;i<files.length;i++){const f=files[i];if(!visible())break;status.textContent='Импорт '+(i+1)+' / '+files.length+'…';
   try{if(f.size>64*1048576)throw Error('Файл превышает 64 MiB');const data=await(await request('/api/library/import',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Starlight-Import':'1','X-Starlight-Filename':encodeURIComponent(f.name)},body:f})).json();report.append(node('p','',f.name+' — '+(data.duplicate?'уже в библиотеке':'сохранено')))}
   catch(e){report.append(node('p','library-error',f.name+' — '+e.message))}
   loading.update({done:i+1,detail:(i+1)+' / '+files.length+' файлов обработано'});
  }}finally{loading.end();busy=false;importBtn.disabled=false;if(visible())load(0);}
 };
 load();
}
