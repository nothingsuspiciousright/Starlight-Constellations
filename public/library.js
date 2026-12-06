import {openHistory} from './reader.js';
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const btn=(text,action)=>{const e=node('button','',text);e.type='button';e.onclick=action;return e};
async function request(url,opts){const r=await fetch(url,opts);if(!r.ok){let msg='Ошибка '+r.status;try{msg=(await r.json()).error||msg}catch{}throw Error(msg)}return r}
export function mountLibrary(parent,close){
 const root=node('section','library-view');parent.append(root);
 const bar=node('div','library-bar'),input=node('input');input.type='file';input.multiple=true;input.accept='.jsonl,application/json,text/plain';input.hidden=true;input.setAttribute('aria-label','Импорт историй в библиотеку');
 const importBtn=btn('＋ Импорт JSONL',()=>input.click()),refresh=btn('Обновить',()=>load(0));bar.append(importBtn,refresh,input);
 const help=node('p','panel-note','Копии сохраняются локально на сервере Starlight. Исходные файлы остаются неизменными. До 64 MiB и 20 000 сообщений на файл.');
 const search=node('input','library-search');search.type='search';search.placeholder='Название истории или персонаж…';search.setAttribute('aria-label','Поиск в библиотеке');
 const status=node('p','library-status');status.setAttribute('role','status');
 const results=node('div','library-results'),pager=node('div','library-bar');
 root.append(bar,help,search,status,results,pager);
 let seq=0,offset=0,timer=0,busy=false;
 const report=node('div','library-import-report');root.insertBefore(report,search);
 async function load(start=0){
  const n=++seq;status.textContent='Загрузка каталога…';results.replaceChildren();pager.replaceChildren();
  try{const data=await (await request('/api/library?'+new URLSearchParams({q:search.value,offset:start,limit:24}))).json();if(n!==seq||!root.isConnected)return;offset=data.offset;status.textContent=data.total+' историй'+(data.warnings?' · повреждённых записей: '+data.warnings:'');
   if(!data.entries.length)results.append(node('p','panel-note',search.value?'Ничего не найдено.':'Библиотека пока пуста. Импортируй копию истории.'));
   for(const entry of data.entries){
    const card=node('article','library-story'),cover=node('div','library-cover','✧'),detail=node('div','library-detail'),title=node('h3','',entry.title),meta=node('p','', [entry.character,entry.messages+' сообщений',(entry.bytes/1048576).toFixed(2)+' MiB'].filter(Boolean).join(' · '));
    const actions=node('div','library-bar');const read=btn('Читать',async()=>{read.disabled=true;status.textContent='Открытие локальной копии…';try{const blob=await(await request('/api/library/'+entry.id+'/original')).blob();if(!root.isConnected||!parent.closest('dialog')?.open)return;openHistory(new File([blob],entry.title,{type:'application/json'}));close()}catch(e){if(root.isConnected)status.textContent=e.message}finally{read.disabled=false}});
    const save=node('a','library-export','Экспорт оригинала');save.href='/api/library/'+entry.id+'/original';save.download=entry.title;actions.append(read,save);detail.append(title,meta,actions);card.append(cover,detail);results.append(card);
   }
   if(offset>0)pager.append(btn('‹ Назад',()=>load(Math.max(0,offset-24))));if(offset+data.entries.length<data.total)pager.append(btn('Дальше ›',()=>load(offset+24)));
  }catch(e){if(n===seq&&root.isConnected)status.textContent=e.message}
 }
 search.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>load(0),200)};
 input.onchange=async()=>{if(busy)return;const files=Array.from(input.files||[]);input.value='';if(!files.length)return;busy=true;importBtn.disabled=true;report.replaceChildren();
  for(let i=0;i<files.length;i++){const f=files[i];if(!root.isConnected)break;status.textContent='Импорт '+(i+1)+' / '+files.length+'…';
   try{if(f.size>64*1048576)throw Error('Файл превышает 64 MiB');const data=await(await request('/api/library/import',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Starlight-Import':'1','X-Starlight-Filename':encodeURIComponent(f.name)},body:f})).json();report.append(node('p','',f.name+' — '+(data.duplicate?'уже в библиотеке':'сохранено')))}
   catch(e){report.append(node('p','library-error',f.name+' — '+e.message))}
  }
  busy=false;importBtn.disabled=false;if(root.isConnected)load(0);
 };
 load();
}
