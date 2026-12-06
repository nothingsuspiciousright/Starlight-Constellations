// Native UI preview. Planned capabilities are deliberately not wired to fake backends.
import {mountLibrary} from './library.js';
import {mountIdentity} from './identity.js';
import {mountDisplayRules} from './display-regex.js';
const $=id=>document.getElementById(id);
const groups=[
 ['Пространство',[['library','▤','Библиотека'],['search','⌕','Scene Finder'],['persona','♙','Персонажи и персоны'],['gallery','▧','Celestial Gallery'],['lore','◇','Лорбуки']]],
 ['Повествование',[['memory','◈','Chronicle · Anima'],['palimpest','▱','Palimpest'],['arcana','♧','Arcana & Origin'],['orbits','⌘','Narrative Orbits']]],
 ['Система',[['prompt','≋','Prompt Engine'],['regex','⌁','Regex & Macros'],['providers','⇄','Подключения'],['observatory','◉','Observatory'],['appearance','☼','Appearance Studio'],['atmosphere','☾','Атмосфера'],['luminance','✦','Luminance'],['settings','⚙','Настройки']]]];
const catalog={
 library:['Celestial Library','Все истории, персонажи, коллекции и ветки в одном пространстве.',[['Истории','Недавние истории','Избранное','Коллекции','Импорт библиотеки']]],
 search:['Scene Finder','Поиск внутри сообщения, по фразам и словоформам. Индекс пока не подключён.',[['Область поиска','Текущий чат','Чаты персонажа','Вся библиотека'],['Фильтры','Точная фраза','Повествование / recap','Автор сообщения','Группировка веток']]],
 persona:['Facets & Characters','Карточки персонажей и персоны с независимыми воплощениями.',[['Персонажи','Карточка V2/V3','Внешность и сценарий','Вступления'],['Facets','Original','Вариант персоны','Привязка к чату','Референсы']]],
 gallery:['Celestial Gallery','Локальные портреты и визуальные референсы, отдельно от отправки модели.',[['Галерея','Portrait','Gallery','References'],['Отправка модели','Inline media','Pin to prompt','Качество / бюджет','Предпросмотр вложений']]],
 lore:['Silver Lorebooks','Мир, места, NPC, предметы и правила активации.',[['Каталог','Глобальные','Персонажные','Чатовые'],['Записи','Ключевые слова','Приоритет / глубина','Портреты','Activation trace']]],
 memory:['Chronicle · Anima · Genesis','Структурированная память, текущее состояние и проверяемые источники.',[['Chronicle','Тома и эпохи','Капсулы','Stable Memory','Deep Archive'],['Anima','Состояние сцены','Отношения','Обязательства'],['Genesis','Evidence','Кандидаты','Секреты и границы знаний']]],
 palimpest:['Palimpest','Ручная книга памяти с черновиками, версиями и явным применением.',[['Memory Book','Активная книга','Черновик','История версий','Импорт / экспорт'],['Генерация','Профиль API','Свой промпт','Checkpoint / Resume']]],
 arcana:['Arcana & Diverse Origin','Колода судьбы и творческие варианты первого ответа.',[['Arcana Fate Deck','Одна карта','Две карты','Три карты','Auto-Fate'],['Diverse Origin','Opening lenses','Environment angles','Цикл / сброс']]],
 orbits:['Narrative Orbits','Визуальное дерево сюжетных веток и закладки.',[['История','Начало','Ветки','Тома и эпохи','Закладки']]],
 prompt:['Prompt Engine','Управление блоками и проверяемая компиляция запроса.',[['Prompt Manager','System','Persona / Facets','Lore','Memory','History','Author’s Note'],['Контроль','Бюджет контекста','Порядок и глубина','Payload preview','Импорт пресета']]],
 regex:['Regex & Macros','Независимые конвейеры отображения и контекста.',[['Regex','Display Regex','Prompt Regex','Before / After','Импорт / экспорт'],['Macros & Commands','Макросы','Переменные','Quick Replies','Slash-команды']]],
 providers:['Connection Profiles','Отдельные подключения RP, памяти и вспомогательных запросов. Пока нет отправки данных.',[['Провайдеры','OpenAI-compatible','Gemini','Anthropic','Custom proxy'],['Генерация','Модель','Context / Output','Sampling','Reasoning','Streaming / Inline media']]],
 observatory:['Observatory','Локальная диагностика уже доступна. Метрики API появятся после подключения генерации.',[['Контекст','Token Counter','Recap Savings','Last request','Gemini Cache / Prefix Guardian']]],
 atmosphere:['Celestial Atmosphere','Общий визуальный и аудиодвижок будущих сцен.',[['Weather','Дождь','Снег','Туман','Светлячки','Сакура','Лучи','Момидзи','Пепел','Плёнка'],['Soundscape','Микшер','Auto-Audio','Синхронизация погоды'],['Corvus','Mens Sana','Redacted secrets','Визуальные эффекты','Шёпот']]],
 luminance:['Luminance','Маленькие удобства для больших историй.',[['Коллекции','Golden Swipe','Quote Garden','Margin Notes','Reading Ribbon'],['Инструменты','Draft Keeper','Clean Copy','Reply-to','Реакции']]],
 settings:['Silver Control Atlas','Встроенные подсистемы и настройки Starlight.',[['Рабочее пространство','Incognito','Порядок панелей','Резервные копии']]]};
const defaults={theme:'dark',background:'moonlight',chatAlpha:65,font:'Georgia,serif',ui:'system-ui,sans-serif',size:17,leading:1.75,letter:0,width:820,pad:16,alpha:86,blur:0,panelBlur:0,dim:22,radius:9,drop:true,dropSize:3.3,dropColor:'#dedbd8',ornaments:true,motion:true};
const key='starlight-appearance-v1';let prefs={...defaults};try{const v=JSON.parse(localStorage.getItem(key)||'{}');for(const k of Object.keys(defaults))if(typeof v[k]===typeof defaults[k])prefs[k]=v[k]}catch{}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number(v)||0));
const fontOptions=['Georgia,serif','Times New Roman,serif','system-ui,sans-serif','monospace'];
let lastGeometry='';
const backgroundPresets=[['none','Без фона'],['moonlight','Moonlit Silver'],['forest','Silent Forest'],['paper','Old Manuscript'],['nebula','Silver Nebula']];
let backgrounds=[];try{const saved=JSON.parse(localStorage.getItem('starlight-backgrounds-v1')||'[]');if(Array.isArray(saved))backgrounds=saved.filter(x=>x&&/^[a-f0-9]{64}$/.test(x.hash)&&typeof x.name==='string').slice(0,100)}catch{}
function saveBackgrounds(){try{localStorage.setItem('starlight-backgrounds-v1',JSON.stringify(backgrounds))}catch{}}
function apply(persist=true){
 const root=document.documentElement.style,body=document.body;
 body.dataset.theme=prefs.theme==='light'?'light':'dark';body.dataset.drop=prefs.drop?'on':'off';body.dataset.ornaments=prefs.ornaments?'on':'off';body.dataset.motion=prefs.motion?'on':'off';
 const selected=prefs.background;const custom=/^[a-f0-9]{64}$/.test(selected);body.dataset.background=custom?'custom':backgroundPresets.some(x=>x[0]===selected)?selected:'none';const bg=custom?'url("/api/identity/asset/'+selected+'")':'';if($('sky').style.backgroundImage!==bg)$('sky').style.backgroundImage=bg;
 const props={'--chat-alpha':clamp(prefs.chatAlpha,15,100)/100,'--prose-font':fontOptions.includes(prefs.font)?prefs.font:defaults.font,'--ui-font':fontOptions.includes(prefs.ui)?prefs.ui:defaults.ui,'--prose-size':clamp(prefs.size,13,24)+'px','--leading':clamp(prefs.leading,1.3,2.2),'--letter':clamp(prefs.letter,0,2)+'px','--story-width':clamp(prefs.width,420,1200)+'px','--pad':clamp(prefs.pad,8,30)+'px','--panel-alpha':clamp(prefs.alpha,55,100)/100,'--background-blur':clamp(prefs.blur,0,24)+'px','--panel-blur':clamp(prefs.panelBlur,0,16)+'px','--dim':clamp(prefs.dim,0,65)/100,'--round':clamp(prefs.radius,0,20)+'px','--drop-size':clamp(prefs.dropSize,2,4.5)+'em','--drop-color':/^#[0-9a-f]{6}$/i.test(prefs.dropColor)?prefs.dropColor:defaults.dropColor};
 for(const [k,v] of Object.entries(props))root.setProperty(k,String(v));
 const geometry=JSON.stringify([props['--prose-font'],props['--ui-font'],props['--prose-size'],props['--leading'],props['--letter'],props['--story-width'],props['--pad'],prefs.drop,prefs.dropSize]);if(geometry!==lastGeometry){lastGeometry=geometry;document.dispatchEvent(new Event('starlight:appearance'))}if(persist)try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}
}
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
const button=(t,fn,cls)=>{const n=el('button',cls,t);n.type='button';n.onclick=fn;return n};
const panel=$('panel'),content=$('panel-content');let lastTrigger=null;
function note(t){content.append(el('p','panel-note',t))}
function section(t){content.append(el('h3','panel-section',t))}
function range(label,k,min,max,step,suffix=''){
 const wrap=el('div','setting'),l=el('label','',label),o=el('output','',String(prefs[k])+suffix),input=el('input');input.type='range';input.min=min;input.max=max;input.step=step;input.value=prefs[k];input.setAttribute('aria-label',label);l.append(o);wrap.append(l,input);content.append(wrap);input.oninput=()=>{prefs[k]=Number(input.value);o.textContent=input.value+suffix;apply()};
}
function choice(label,k,options){const wrap=el('div','setting'),l=el('label','',label),s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of options){const op=el('option','',t);op.value=v;s.append(op)}s.value=prefs[k];s.onchange=()=>{prefs[k]=s.value;apply()};wrap.append(l,s);content.append(wrap)}
function toggle(label,k){const l=el('label','setting-toggle',label),i=el('input');i.type='checkbox';i.checked=prefs[k];i.onchange=()=>{prefs[k]=i.checked;apply()};l.append(i);content.append(l)}
function clearBackground(){prefs.background='none';apply()}
function backgroundPicker(){
 choice('Фон','background',[...backgroundPresets,...backgrounds.map(x=>[x.hash,x.name])]);
 const file=el('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.setAttribute('aria-label','Загрузить фон');const result=el('p','panel-note','Файлы сохраняются локально. PNG, JPEG, WebP до 12 MiB.');
 file.onchange=async()=>{const f=file.files?.[0];if(!f)return;file.disabled=true;try{if(f.size>12*1024*1024)throw Error('Лимит фона 12 MiB');const response=await fetch('/api/identity/asset',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Starlight-Import':'1'},body:f});const data=await response.json();if(!response.ok)throw Error(data.error||'Ошибка загрузки');if(!backgrounds.some(x=>x.hash===data.hash)){if(backgrounds.length>=100)throw Error('До 100 сохранённых фонов');backgrounds.push({hash:data.hash,name:f.name.slice(0,160)});saveBackgrounds()}prefs.background=data.hash;apply();if(panel.open&&file.isConnected)show('appearance',false)}catch(e){result.textContent=e.message}finally{file.disabled=false;file.value=''}};
 const label=el('label','setting','Добавить свой фон');label.append(file);content.append(label,result);
 const grid=el('div','background-grid');for(const [id,title] of [...backgroundPresets,...backgrounds.map(x=>[x.hash,x.name])]){const b=button('',()=>{prefs.background=id;apply();show('appearance',false)});b.className='background-choice';b.dataset.preview=/^[a-f0-9]{64}$/.test(id)?'custom':id;b.setAttribute('aria-pressed',String(prefs.background===id));if(b.dataset.preview==='custom'){const img=el('img');img.src='/api/identity/asset/'+id;img.alt='';img.loading='lazy';b.append(img)}b.append(el('span','',title));grid.append(b)}content.append(grid);
 content.append(button('Убрать фон',()=>{clearBackground();show('appearance',false)}));if(/^[a-f0-9]{64}$/.test(prefs.background))content.append(button('Убрать из списка фонов',()=>{backgrounds=backgrounds.filter(x=>x.hash!==prefs.background);saveBackgrounds();clearBackground();show('appearance',false)}));
}
function appearance(){
 note('Настройки работают и сохраняются в браузере. Расширенные профили и импорт темы пока в плане.');
 const preview=el('div','preview-sample');preview.append(el('span','drop-cap','З'),document.createTextNode('вёзды мерцали в тишине, пока ночь бережно перелистывала страницы.'));content.append(preview);
 section('Палитра и фон');choice('Тема','theme',[['dark','Серебряная ночь'],['light','Лунная бумага']]);backgroundPicker();range('Непрозрачность сообщений','chatAlpha',15,100,1,'%');range('Размытие фона','blur',0,24,1,' px');range('Затемнение','dim',0,65,1,'%');range('Размытие панели','panelBlur',0,16,1,' px');range('Непрозрачность панели','alpha',55,100,1,'%');
 section('Типографика');const fonts=fontOptions.map(x=>[x,x.split(',')[0]]);choice('Шрифт повествования','font',fonts);choice('Шрифт интерфейса','ui',fonts);range('Размер текста','size',13,24,1,' px');range('Межстрочный интервал','leading',1.3,2.2,.05);range('Межбуквенный интервал','letter',0,2,.1,' px');
 section('Геометрия');range('Ширина истории','width',420,1200,20,' px');range('Внутренний отступ','pad',8,30,1,' px');range('Скругления','radius',0,20,1,' px');section('Буквица и звёзды');toggle('Буквица первого сообщения','drop');range('Размер буквицы','dropSize',2,4.5,.1,' em');const col=el('label','setting','Цвет буквицы');const color=el('input');color.type='color';color.value=prefs.dropColor;color.oninput=()=>{prefs.dropColor=color.value;apply()};col.append(color);content.append(col);toggle('Созвездие на полях','ornaments');toggle('Мерцание','motion');
 content.append(button('Восстановить тему',()=>{prefs={...defaults};apply();show('appearance',false)}));
}
function realCard(title,description,action,fn){const card=el('div','panel-card');card.append(el('span','tag','ДОСТУПНО СЕЙЧАС'),el('h3','',title),el('p','',description),button(action,fn));content.append(card)}
function show(id,remember=true){
 if(id!=='appearance'&&!catalog[id])return;if(remember&&!panel.open)lastTrigger=document.activeElement;
 content.replaceChildren();$('panel-kicker').textContent=id==='appearance'?'APPEARANCE STUDIO':id==='library'?'CELESTIAL LIBRARY · LOCAL':'CONSTELLATIONS · UI PREVIEW';$('panel-title').textContent=id==='appearance'?'Appearance Studio':catalog[id][0];
 if(id==='appearance')appearance();else{
 const data=catalog[id];note(data[1]);
 if(id==='library'){mountLibrary(content,()=>panel.close());realCard('First Light reader','Открыть файл только для чтения, не добавляя его в библиотеку.','Открыть JSONL',()=>{panel.close();$('file').click()})}
 if(['persona','gallery','lore'].includes(id))mountIdentity(content,id);
 if(id==='regex')mountDisplayRules(content);
 if(id==='observatory'){realCard('Reader diagnostics','Локальный отчёт без текста истории.','Скачать отчёт',()=>$('report').click());const d=window.starlightReaderDiagnostics?.();if(d){const card=el('div','panel-card');card.append(el('h3','','Локальный читатель'),el('p','',d.messages+' сообщений · max DOM '+d.maxDom+' · max cache '+d.maxCache));content.append(card)}}
 if(id==='settings'){section('Все разделы');const grid=el('div','panel-grid');for(const [,items] of groups)for(const [key,glyph,label] of items)if(key!=='settings'){const b=button(glyph+'  '+label,()=>show(key,false));b.append(el('small','',key==='appearance'?'Настройки работают':'Панель / макет'));grid.append(b)}content.append(grid)}
 for(const [title,...items] of (['library','persona','gallery','lore'].includes(id)?[]:data[2])){section(title);const grid=el('div','panel-grid');for(const t of items){const card=el('div','panel-card');card.append(el('h3','',t),el('span','tag','ПЛАН · МАКЕТ'));grid.append(card)}content.append(grid)}
 }
 if(!panel.open)panel.showModal();content.scrollTop=0;
}
const nav=$('desktop-nav');for(const [name,items] of groups){nav.append(el('div','nav-group',name));for(const [key,glyph,label] of items){const b=button('',()=>show(key),'nav-item');b.append(el('span','',glyph),el('span','',label),el('small','','›'));nav.append(b)}}
document.querySelectorAll('[data-panel]').forEach(n=>n.addEventListener('click',()=>show(n.dataset.panel)));$('panel-close').onclick=()=>panel.close();panel.addEventListener('click',e=>{if(e.target===panel)panel.close()});panel.addEventListener('close',()=>lastTrigger?.focus?.());$('reading-tab').onclick=()=>{if(panel.open)panel.close();$('viewport').focus()};
function demo(){if(document.body.dataset.reader==='open')return;$('canvas').style.height='auto';$('canvas').replaceChildren($('demo').content.cloneNode(true));$('story-title').textContent='Серебряный берег';$('story-subtitle').textContent='Пролог · Иллюстрация будущего интерфейса';$('story-state').textContent='ДЕМОНСТРАЦИЯ'}
document.addEventListener('starlight:opening',()=>{$('story-title').textContent='Локальная история';$('story-state').textContent='ЗАГРУЗКА';$('story-subtitle').textContent='First Light · только чтение'});
document.addEventListener('starlight:opened',e=>{$('story-title').textContent=e.detail.name;$('story-state').textContent=e.detail.working?'РАБОЧАЯ ИСТОРИЯ':'ЧТЕНИЕ';$('story-subtitle').textContent=e.detail.working?'Локальная версия · ручное редактирование':'Исходный JSONL · без изменений'});
document.addEventListener('starlight:closed',demo);apply(false);demo();
