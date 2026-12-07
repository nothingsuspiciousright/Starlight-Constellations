import {beginLoading} from './loading.js';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
const labels={chats:'Чаты',characters:'Карточки персонажей',personaPortraits:'Аватарки персон',attachments:'Изображения в чатах',files:'Прочие вложения · инвентарь',backgrounds:'Фоны',lorebooks:'Лорбуки',presets:'Пресеты',systemPrompts:'Системные промпты',instruct:'Instruct',contextTemplates:'Шаблоны контекста',reasoning:'Reasoning templates',unsupportedGroupChats:'Групповые чаты · не импортируются',personas:'Персоны',personaDescriptions:'Описания персон',globalRegex:'Глобальные регексы',connectionProfiles:'Профили подключения',proxyProfiles:'Прокси-профили'};
export function mountMigration(host){
 const card=el('section','panel-card migration-card'),note=el('p','panel-note','Выбери папку SillyTavern, data или отдельного пользователя. Только чтение — ничего не импортируется и не изменяется.'),path=el('input'),profile=el('select'),button=el('button','','Проверить библиотеку'),validate=el('button','','Проверить содержимое и хеши'),results=el('div','navigator-results');
 path.placeholder='Путь к папке SillyTavern';path.setAttribute('aria-label','Путь к SillyTavern');profile.hidden=true;profile.setAttribute('aria-label','Профиль SillyTavern');button.type=validate.type='button';card.append(note,path,profile,button,validate,results);host.append(card);
 let busy=false;
 path.addEventListener('input',()=>{profile.hidden=true;profile.replaceChildren();results.replaceChildren()});
 const run=async(deep)=>{
  if(busy||!path.value.trim())return;busy=true;button.disabled=validate.disabled=path.disabled=profile.disabled=true;results.replaceChildren();
  const loader=beginLoading('✧ Migration Studio',{detail:deep?'Validating formats and SHA-256…':'Scanning source folders…'});
  const controller=new AbortController(),cancel=el('button','','Отменить проверку');cancel.type='button';cancel.onclick=()=>controller.abort();document.getElementById('starlight-loading')?.append(cancel);
  try{
   const r=await fetch('/api/migration/scan',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},signal:controller.signal,body:JSON.stringify({source:path.value.trim(),profileName:profile.hidden?'':profile.value,consent:true,validate:deep})}),v=await r.json();if(!r.ok)throw Error(v.error||'Scan failed');if(!card.isConnected)return;
   if(v.state==='choose-profile'){profile.replaceChildren();for(const name of v.profiles){const o=el('option','',name);o.value=name;profile.append(o)}profile.hidden=false;results.append(el('p','panel-note','Выбери профиль и повтори проверку'));return}
   results.append(el('p','panel-note','✧ Предварительная инвентаризация · '+v.visited+' элементов'+(v.partial?' · неполная проверка':'')));
   for(const [k,c] of Object.entries(v.counts)){const row=el('div','migration-count');row.append(el('span','',labels[k]??k),el('small','',c.count+' · '+(c.bytes/1e6).toFixed(2)+' МБ'));results.append(row)}
   if(v.settings){results.append(el('h3','','Из settings.json · только количество'));for(const [k,c] of Object.entries(v.settings)){if(typeof c!=='number')continue;const row=el('div','migration-count');row.append(el('span','',labels[k]??k),el('small','',String(c)));results.append(row)}}
   else results.append(el('p','panel-note','settings.json: '+(v.settingsPresent?'найден, но не обработан':'не найден')));
   if(v.validation){
    const m=v.validation;results.append(el('h3','','✧ Манифест · проверка содержимого'));
    for(const [k,c] of Object.entries(m.counts)){const row=el('div','migration-count');row.append(el('span','',labels[k]??k),el('small','',c.candidate+' допустимо · '+c.invalid+' ошибки · '+c.deferred+' отложено'));results.append(row)}
    results.append(el('p','panel-note','Проверено '+m.files+' файлов · '+(m.bytesRead/1e6).toFixed(2)+' МБ прочитано · одинаковое содержимое: '+m.duplicateContent+(m.limited?' · достигнут лимит проверки':'')));
    const details=el('details');details.append(el('summary','','Примеры файлов и диагностика'));for(const row of m.sample){if(row.status!=='candidate'||row.duplicateContent)details.append(el('p','panel-note',row.path+' · '+(row.reason??'одинаковое содержимое; не объединено')))}if(m.sampleTruncated)details.append(el('p','panel-note','Показана только часть файлов; итоговые количества учитывают весь проверенный набор.'));results.append(details);
    results.append(el('p','panel-note','SHA-256 манифеста: '+m.fingerprint));
    results.append(el('p','panel-note','Допустимый формат не означает готовность привязок или полного импорта. Одинаковые файлы не объединяются автоматически.'));
   }
   results.append(el('p','panel-note','Ещё не подсчитаны: '+v.notYetCounted.join('; ')));
   for(const i of v.issues)results.append(el('p','panel-note',i.path+' · '+i.reason));
   results.append(el('p','panel-note','Темы, CSS, настройки оформления и прочие расширения исключены. Фоны включены. Импорт ещё не выполнен.'));
  }catch(e){if(card.isConnected)results.append(el('p','panel-note',controller.signal.aborted?'Проверка отменена':e.message))}finally{cancel.remove();loader.end();busy=false;button.disabled=validate.disabled=path.disabled=profile.disabled=false}
 };
 button.onclick=()=>run(false);validate.onclick=()=>run(true);
}
