import {mountSoundscape} from './soundscape.js';
import {mountQuickReplies,mountQuickReplyToggle} from './quick-replies.js';
import {mountVariables} from './variables.js';
import {mountBackups} from './backup.js';
import {initWorkspace,mountWorkspace,bindPanelReorder,finishPanelReorder} from './workspace.js';
// Native UI preview. Planned capabilities are deliberately not wired to fake backends.
import {mountMagic} from './narrative-magic.js';
import {mountAtmosphere,applyAtmosphere} from './atmosphere.js';
import {mountSpectrum} from './spectrum.js';
import {mountMemory} from './memory.js';
import {mountSummary} from './summary.js';
import {mountObservatory,refreshOrbitContext} from './observatory.js';
import {mountLibrary} from './library.js';
import {beginLoading} from './loading.js';
import {mountMigration} from './migration.js';
import {mountUpdater} from './updater.js';
import {mountLinguisticInstall} from './linguistic-install.js';
import {openStory,currentStory,generateOpening,createCharacterStory,mountCharacterChats,mountSceneFinder,mountStoryLuminance} from './narrative.js';
import {mountConnections,selectedConnection} from './connections.js';
import {normalizeTheme,themeDocument,glassPresets} from './theme-core.js';
import {mountIdentity} from './identity.js';
import {mountRegexStudio} from './regex-studio.js';
const $=id=>document.getElementById(id);
const groups=[
 ['Пространство',[['library','▤','Библиотека'],['search','⌕','Scene Finder'],['character','♙','Персонажи'],['persona','✧','Персоны'],['gallery','▧','Celestial Gallery'],['lore','◇','Лорбуки']]],
 ['Повествование',[['memory','◈','Chronicle · Anima'],['summary','▱','Summary · Palimpest'],['arcana','♧','Arcana & Origin']]],
 ['Система',[['prompt','≋','Prompt Engine'],['regex','⌁','Regex & Macros'],['providers','⇄','Подключения'],['observatory','◉','Observatory'],['appearance','☼','Appearance Studio'],['atmosphere','☾','Атмосфера'],['luminance','✦','Luminance'],['backup','▣','Backup Manager'],['migration','⇥','Migration Studio'],['settings','⚙','Настройки']]]];
const catalog={
 library:['Celestial Library','Все истории, персонажи, коллекции и ветки в одном пространстве.',[['Истории','Недавние истории','Избранное','Коллекции','Импорт библиотеки']]],
 search:['Scene Finder','Локальный поиск по фразам во всех историях, включая архивные.',[['Область поиска','Текущий чат','Чаты персонажа','Вся библиотека'],['Фильтры','Точная фраза','Повествование / recap','Автор сообщения','Группировка веток']]],
 characterChats:['Чаты персонажа','',[]],
 character:['Characters','Карточки персонажей, сценарии, приветствия и создание историй.',[]],
 persona:['Personas · Facets','Твои игровые личности, Original и независимые воплощения.',[]],
 gallery:['Celestial Gallery','Локальные портреты и визуальные референсы, отдельно от отправки модели.',[['Галерея','Portrait','Gallery','References'],['Отправка модели','Inline media','Pin to prompt','Качество / бюджет','Предпросмотр вложений']]],
 lore:['Silver Lorebooks','Мир, места, NPC, предметы и правила активации.',[['Каталог','Глобальные','Персонажные','Чатовые'],['Записи','Ключевые слова','Приоритет / глубина','Портреты','Activation trace']]],
 memory:['Chronicle · Anima · Genesis','Структурированная память, текущее состояние и проверяемые источники.',[['Chronicle','Тома и эпохи','Капсулы','Stable Memory','Deep Archive'],['Anima','Состояние сцены','Отношения','Обязательства'],['Genesis','Evidence','Кандидаты','Секреты и границы знаний']]],
 summary:['Summary · Palimpest','Every story deserves to be remembered. · Изолированная книга памяти.',[]],
 palimpest:['Palimpest','Ручная книга памяти с черновиками, версиями и явным применением.',[['Memory Book','Активная книга','Черновик','История версий','Импорт / экспорт'],['Генерация','Профиль API','Свой промпт','Checkpoint / Resume']]],
 arcana:['Arcana & Diverse Origin','Колода судьбы и творческие варианты первого ответа.',[['Arcana Fate Deck','Одна карта','Две карты','Три карты','Auto-Fate'],['Diverse Origin','Opening lenses','Environment angles','Цикл / сброс']]],
 prompt:['Prompt Engine','Управление блоками и проверяемая компиляция запроса.',[['Prompt Manager','System','Persona / Facets','Lore','Memory','History','Author’s Note'],['Контроль','Бюджет контекста','Порядок и глубина','Payload preview','Импорт пресета']]],
 regex:['Regex & Macros','Независимые конвейеры отображения и контекста.',[]],
 providers:['Connection Profiles','OpenAI-compatible API · локальные профили · запрос только по действию пользователя.',[['Провайдеры','OpenAI-compatible','Gemini','Anthropic','Custom proxy'],['Генерация','Модель','Context / Output','Sampling','Reasoning','Streaming / Inline media']]],
 observatory:['Observatory','Контекст, usage, кеш и фактические запросы.',[['Контекст','Token Counter','Recap Savings','Last request','Gemini Cache / Prefix Guardian']]],
 atmosphere:['Celestial Atmosphere','Погода, звуки и атмосфера сцен.',[['Weather','Дождь','Снег','Туман','Светлячки','Сакура','Лучи','Момидзи','Пепел','Плёнка'],['Soundscape','Микшер','Auto-Audio','Синхронизация погоды'],['Corvus','Mens Sana','Redacted secrets','Визуальные эффекты','Шёпот']]],
 luminance:['Luminance','Маленькие удобства для больших историй.',[['Коллекции','Lunar Bookmarks','Quote Garden','Margin Notes','Reading Ribbon'],['Инструменты','Draft Keeper','Clean Copy']]],
 backup:['Backup Manager','',[]],
 migration:['Migration Studio','Перенос библиотеки SillyTavern, проверка целостности и переключение хранилищ.',[]],
 settings:['Silver Control Atlas','Встроенные подсистемы и настройки Starlight.',[]]};
const defaults={edgeFade:18,edgeFadeTop:18,edgeFadeBottom:18,layout:'horizon',avatars:true,mobilePortraitLayout:'header',avatarSize:matchMedia('(max-width:760px)').matches?72:44,gap:12,customColors:false,textColor:'#e0dedd',accentColor:'#dedbd8',surfaceColor:'#222223',fontWeight:300,uiSize:13,composerHeight:42,backgroundPosition:'center',backgroundScale:'cover',dropFont:'Georgia,serif',theme:'dark',background:'moonlight',chatAlpha:65,font:'system-ui,sans-serif',ui:'system-ui,sans-serif',size:15,leading:1.22,letter:0,width:820,pad:16,alpha:38,blur:0,panelBlur:12,dim:22,radius:9,drop:true,dropSize:3.3,dropColor:'#dedbd8',ornaments:true,motion:true};
const key='starlight-appearance-v1',localKey='starlight-story-appearance-v1',profileKey='starlight-theme-profiles-v1';
function readJSON(k,fallback){try{return JSON.parse(localStorage.getItem(k)||'null')??fallback}catch{return fallback}}
function writeJSON(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
let globalPrefs=normalizeTheme(readJSON(key,{}),defaults),prefs={...globalPrefs},storyId=null,localScope=false;
let storyThemes=readJSON(localKey,{});if(!storyThemes||typeof storyThemes!=='object'||Array.isArray(storyThemes))storyThemes={};
let profiles=readJSON(profileKey,[]);if(!Array.isArray(profiles))profiles=[];profiles=profiles.filter(x=>x&&typeof x.name==='string'&&x.theme&&typeof x.theme==='object').slice(0,30);
function persistPrefs(){
 if(localScope&&storyId){delete storyThemes[storyId];storyThemes[storyId]={...prefs};if(!writeJSON(localKey,storyThemes))$('status').textContent='Не удалось сохранить тему истории: хранилище браузера заполнено'}
 else{globalPrefs={...prefs};writeJSON(key,globalPrefs)}
}
function switchStory(id){if(id===storyId)return;storyId=/^[a-f0-9]{32}$/.test(id||'')?id:null;localScope=!!(storyId&&Object.hasOwn(storyThemes,storyId));prefs=localScope?normalizeTheme({...globalPrefs,...storyThemes[storyId]},defaults):{...globalPrefs};apply(false)}

const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number(v)||0));
const fontOptions=['Georgia,serif','Times New Roman,serif','system-ui,sans-serif','monospace'];
let lastGeometry='';
const backgroundPresets=[['none','Без фона'],['moonlight','Moonlit Silver'],['forest','Silent Forest'],['paper','Old Manuscript'],['nebula','Silver Nebula']];
let backgrounds=[];try{const saved=JSON.parse(localStorage.getItem('starlight-backgrounds-v1')||'[]');if(Array.isArray(saved))backgrounds=saved.filter(x=>x&&/^[a-f0-9]{64}$/.test(x.hash)&&typeof x.name==='string').slice(0,512)}catch{}
function saveBackgrounds(){try{localStorage.setItem('starlight-backgrounds-v1',JSON.stringify(backgrounds))}catch{}}
function apply(persist=true){
 const root=document.documentElement.style,body=document.body;
 body.dataset.layout=prefs.layout==='workspace'?'workspace':'horizon';body.dataset.avatars=prefs.avatars?'on':'off';body.dataset.mobilePortrait=prefs.mobilePortraitLayout;body.dataset.theme=prefs.theme==='light'?'light':'dark';body.dataset.drop=prefs.drop?'on':'off';body.dataset.ornaments=prefs.ornaments?'on':'off';body.dataset.motion=prefs.motion?'on':'off';
 const selected=prefs.background;const custom=/^[a-f0-9]{64}$/.test(selected);body.dataset.background=custom?'custom':backgroundPresets.some(x=>x[0]===selected)?selected:'none';const bg=custom?'url("/api/identity/asset/'+selected+'")':'';if($('sky').style.backgroundImage!==bg)$('sky').style.backgroundImage=bg;
 const color=(v,f)=>/^#[0-9a-f]{6}$/i.test(v)?v:f;const props={'--edge-fade':clamp(prefs.edgeFade,0,36)+'px','--edge-fade-top':clamp(prefs.edgeFadeTop,0,80)+'px','--edge-fade-bottom':clamp(prefs.edgeFadeBottom,0,80)+'px','--avatar-size':clamp(prefs.avatarSize,28,96)+'px','--message-gap':clamp(prefs.gap,4,24)+'px','--prose-weight':clamp(prefs.fontWeight,300,600),'--ui-size':clamp(prefs.uiSize,11,16)+'px','--composer-height':clamp(prefs.composerHeight,36,80)+'px','--background-position':['center','top','bottom','left','right'].includes(prefs.backgroundPosition)?prefs.backgroundPosition:'center','--background-size':prefs.backgroundScale==='contain'?'contain':'cover','--drop-font':fontOptions.includes(prefs.dropFont)?prefs.dropFont:defaults.dropFont,'--chat-alpha':clamp(prefs.chatAlpha,0,100)/100,'--prose-font':fontOptions.includes(prefs.font)?prefs.font:defaults.font,'--ui-font':fontOptions.includes(prefs.ui)?prefs.ui:defaults.ui,'--prose-size':clamp(prefs.size,13,24)+'px','--leading':clamp(prefs.leading,1.2,2.2),'--letter':clamp(prefs.letter,0,2)+'px','--story-width':clamp(prefs.width,420,1200)+'px','--pad':clamp(prefs.pad,8,30)+'px','--panel-alpha':clamp(prefs.alpha,0,100)/100,'--background-blur':clamp(prefs.blur,0,24)+'px','--panel-blur':clamp(prefs.panelBlur,0,16)+'px','--dim':clamp(prefs.dim,0,65)/100,'--round':clamp(prefs.radius,0,20)+'px','--drop-size':clamp(prefs.dropSize,2,4.5)+'em','--drop-color':/^#[0-9a-f]{6}$/i.test(prefs.dropColor)?prefs.dropColor:defaults.dropColor};
 for(const [k,v] of Object.entries(props))root.setProperty(k,String(v));for(const [k,v] of [['--ink',color(prefs.textColor,defaults.textColor)],['--accent',color(prefs.accentColor,defaults.accentColor)],['--surface',color(prefs.surfaceColor,defaults.surfaceColor)]]){if(prefs.customColors)root.setProperty(k,v);else root.removeProperty(k)}
 const geometry=JSON.stringify([props['--prose-font'],props['--ui-font'],props['--prose-size'],props['--leading'],props['--letter'],props['--story-width'],props['--pad'],prefs.drop,prefs.dropSize,prefs.layout,prefs.avatars,prefs.mobilePortraitLayout,prefs.avatarSize,prefs.gap,prefs.fontWeight,prefs.uiSize,prefs.composerHeight,prefs.dropFont]);if(geometry!==lastGeometry){lastGeometry=geometry;document.dispatchEvent(new Event('starlight:appearance'))}if(persist)persistPrefs()
}
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
const button=(t,fn,cls)=>{const n=el('button',cls,t);n.type='button';n.onclick=fn;return n};
const panel=$('panel'),content=$('panel-content');let lastTrigger=null,panelMotion=null;
function note(t){content.append(el('p','panel-note',t))}
function section(t){content.append(el('h3','panel-section',t))}
function range(label,k,min,max,step,suffix=''){
 const wrap=el('div','setting'),l=el('label','',label),o=el('output','',String(prefs[k])+suffix),input=el('input');input.type='range';input.min=min;input.max=max;input.step=step;input.value=prefs[k];input.setAttribute('aria-label',label);l.append(o);wrap.append(l,input);content.append(wrap);input.oninput=()=>{prefs[k]=Number(input.value);o.textContent=input.value+suffix;apply()};
}
function choice(label,k,options){const wrap=el('div','setting'),l=el('label','',label),s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of options){const op=el('option','',t);op.value=v;s.append(op)}s.value=prefs[k];s.onchange=()=>{prefs[k]=s.value;apply()};wrap.append(l,s);content.append(wrap)}
function toggle(label,k){const l=el('label','setting-toggle',label),i=el('input');i.type='checkbox';i.checked=prefs[k];i.onchange=()=>{prefs[k]=i.checked;apply()};l.append(i);content.append(l)}
function clearBackground(){prefs.background='none';apply()}
function backgroundPicker(){
 const options=[...backgroundPresets,...backgrounds.map(x=>[x.hash,x.name])];if(/^[a-f0-9]{64}$/.test(prefs.background)&&!options.some(x=>x[0]===prefs.background))options.push([prefs.background,'Фон из профиля']);choice('Фон','background',options);
 const file=el('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.setAttribute('aria-label','Загрузить фон');const result=el('p','panel-note','Файлы сохраняются локально. PNG, JPEG, WebP до 12 MiB.');
 file.onchange=async()=>{const f=file.files?.[0];if(!f)return;const scope=storyId;file.disabled=true;try{if(f.size>12*1024*1024)throw Error('Лимит фона 12 MiB');const response=await fetch('/api/identity/asset',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Starlight-Import':'1'},body:f});const data=await response.json();if(!response.ok)throw Error(data.error||'Ошибка загрузки');if(!backgrounds.some(x=>x.hash===data.hash)){if(backgrounds.length>=512)throw Error('До 512 сохранённых фонов');backgrounds.push({hash:data.hash,name:f.name.slice(0,160)});saveBackgrounds()}if(scope!==storyId||!file.isConnected||!panel.open)return;prefs.background=data.hash;apply();if(panel.open&&file.isConnected)show('appearance',false)}catch(e){result.textContent=e.message}finally{file.disabled=false;file.value=''}};
 const label=el('label','setting','Добавить свой фон');label.append(file);content.append(label,result);
 const grid=el('div','background-grid');for(const [id,title] of [...backgroundPresets,...backgrounds.map(x=>[x.hash,x.name])]){const b=button('',()=>{prefs.background=id;apply();show('appearance',false)});b.className='background-choice';b.dataset.preview=/^[a-f0-9]{64}$/.test(id)?'custom':id;b.setAttribute('aria-pressed',String(prefs.background===id));if(b.dataset.preview==='custom'){const img=el('img');img.src='/api/identity/asset/'+id;img.alt='';img.loading='lazy';b.append(img)}b.append(el('span','',title));grid.append(b)}content.append(grid);
 content.append(button('Убрать фон',()=>{clearBackground();show('appearance',false)}));if(/^[a-f0-9]{64}$/.test(prefs.background))content.append(button('Убрать из списка фонов',()=>{backgrounds=backgrounds.filter(x=>x.hash!==prefs.background);saveBackgrounds();clearBackground();show('appearance',false)}));
}
let pickedProfile='';
function themeProfiles(){
 section('Темы · Silver Grimoire');const status=el('p','panel-note',localScope?'✧ Только эта история · изменения сохраняются автоматически':'✧ Общая тема · изменения сохраняются автоматически');content.append(status);
 const scope=el('div','theme-scope');const globalButton=button('Для всех чатов',()=>{if(localScope){delete storyThemes[storyId];writeJSON(localKey,storyThemes);localScope=false;prefs={...globalPrefs};apply(false)}show('appearance',false)}),localButton=button('Для этого чата',()=>{if(!storyId)return;localScope=true;persistPrefs();show('appearance',false)});globalButton.setAttribute('aria-pressed',String(!localScope));localButton.setAttribute('aria-pressed',String(localScope));localButton.disabled=!storyId;scope.append(globalButton,localButton);content.append(scope);
 function persist(next){if(!writeJSON(profileKey,next)){status.textContent='Не удалось сохранить тему';return false}profiles=next;return true}
 const form=el('div','theme-save-form'),name=el('input');name.placeholder='Название новой темы';name.maxLength=80;name.setAttribute('aria-label','Название темы');
 const saveNew=button('Сохранить как новую',()=>{const title=name.value.trim();if(!title){name.focus();status.textContent='Введите название темы';return}if(profiles.some(p=>p.name===title)){status.textContent='Тема уже существует. Выбери её и нажми «Обновить». ';return}if(profiles.length>=30){status.textContent='Лимит: 30 тем';return}if(persist([...profiles,{name:title,theme:{...prefs}}])){pickedProfile=title;show('appearance',false)}});form.append(name,saveNew);content.append(form);
 const picker=el('select');picker.setAttribute('aria-label','Сохранённые темы');const empty=el('option','','Выбрать сохранённую тему');empty.value='';picker.append(empty);for(const v of profiles){const o=el('option','',v.name);o.value=v.name;picker.append(o)}picker.value=pickedProfile;content.append(picker);
 const selected=()=>profiles.find(p=>p.name===picker.value);
 const actions=el('div','theme-profile-actions');
 const applyProfile=button('Применить',()=>{const p=selected();if(!p)return;prefs=normalizeTheme(p.theme,defaults);apply();pickedProfile=p.name;show('appearance',false)});
 const update=button('Обновить',()=>{const p=selected();if(!p||!confirm('Обновить тему «'+p.name+'» текущим оформлением?'))return;if(persist(profiles.map(x=>x===p?{name:p.name,theme:{...prefs}}:x))){status.textContent='✧ Тема обновлена'}});
 const rename=button('Переименовать',()=>{const p=selected();if(!p)return;const n=prompt('Название темы',p.name)?.trim();if(!n||n===p.name)return;if(n.length>80||profiles.some(x=>x.name===n)){status.textContent='Название занято или слишком длинное';return}if(persist(profiles.map(x=>x===p?{...p,name:n}:x))){pickedProfile=n;show('appearance',false)}});
 const remove=button('Удалить',()=>{const p=selected();if(!p||!confirm('Удалить сохранённую тему «'+p.name+'»? Текущее оформление не изменится.'))return;if(persist(profiles.filter(x=>x!==p))){pickedProfile='';show('appearance',false)}});
 const change=()=>{pickedProfile=picker.value;for(const b of actions.children)b.disabled=!selected()};actions.append(applyProfile,update,rename,remove);picker.onchange=change;change();content.append(actions);
 const tools=el('div','library-bar');tools.append(button('Экспорт темы',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(themeDocument(prefs),null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download='starlight-theme.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}));const file=el('input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Импорт темы');file.onchange=async()=>{const f=file.files?.[0];if(!f)return;try{if(f.size>65536)throw Error('Файл темы слишком большой');const doc=JSON.parse(await f.text());if(doc.schema!==1||doc.type!=='starlight-theme'||!doc.theme||typeof doc.theme!=='object'||Array.isArray(doc.theme))throw Error('Некорректная тема Starlight');const next=normalizeTheme(doc.theme,defaults);if(/^[a-f0-9]{64}$/.test(next.background)){const res=await fetch('/api/identity/asset/'+next.background);if(!res.ok)next.background='moonlight';else await res.body?.cancel()}if(!file.isConnected)return;prefs=next;apply();show('appearance',false)}catch(e){status.textContent=e.message}finally{file.value=''}};const label=el('label','library-field','Импорт темы JSON');label.append(file);content.append(tools,label,el('p','panel-note','Профили и настройки локальны в браузере. Экспорт темы переносит параметры, а не файлы картинок; пользовательский фон должен быть в локальном хранилище.'));
}
function appearance(){
 note('Живое оформление: изменения видны сразу и сохраняются в браузере.');themeProfiles();section('Компоновка');choice('Рабочее пространство','layout',[['horizon','Celestial Horizon'],['workspace','Desktop Observatory']]);
 const preview=el('div','preview-sample');preview.append(el('span','drop-cap','З'),document.createTextNode('вёзды мерцали в тишине, пока ночь бережно перелистывала страницы.'));content.append(preview);
 section('Палитра и фон');const glass=el('div','glass-presets');for(const [k,label] of [['dense','Плотно'],['balanced','Баланс'],['airy','Воздушно'],['ethereal','Почти прозрачно']]){const b=button(label,()=>{Object.assign(prefs,glassPresets[k]);apply();const y=content.scrollTop;show('appearance',false);content.scrollTop=y});b.setAttribute('aria-pressed',String(Object.entries(glassPresets[k]).every(([k,v])=>prefs[k]===v)));glass.append(b)}content.append(glass);note('Прозрачность регулируется отдельно от размытия. 0% у сообщений — полностью прозрачная карточка.');choice('Тема','theme',[['dark','Серебряная ночь'],['light','Лунная бумага']]);backgroundPicker();choice('Положение фона','backgroundPosition',[['center','Центр'],['top','Верх'],['bottom','Низ'],['left','Слева'],['right','Справа']]);choice('Масштаб фона','backgroundScale',[['cover','Заполнить'],['contain','Вписать']]);range('Непрозрачность сообщений','chatAlpha',0,100,1,'%');range('Размытие фона','blur',0,24,1,' px');range('Затемнение','dim',0,65,1,'%');range('Размытие панели','panelBlur',0,16,1,' px');range('Непрозрачность панели','alpha',0,100,1,'%');content.append(button('Стекло Starlight Echo Tarot',()=>{Object.assign(prefs,{alpha:38,panelBlur:12});apply();show('appearance',false)}));
 section('Типографика');content.append(button('Типографика Starlight Echo Tarot',()=>{Object.assign(prefs,{font:'system-ui,sans-serif',fontWeight:300,size:15,leading:1.22,letter:.15});apply();show('appearance',false)}));const fonts=fontOptions.map(x=>[x,x.split(',')[0]]);choice('Шрифт повествования','font',fonts);choice('Шрифт интерфейса','ui',fonts);range('Размер текста','size',13,24,1,' px');range('Межстрочный интервал','leading',1.2,2.2,.05);range('Межбуквенный интервал','letter',0,2,.1,' px');range('Толщина текста','fontWeight',300,600,100);range('Размер интерфейса','uiSize',11,16,1,' px');
 section('Геометрия');range('Верхний фейд чата','edgeFadeTop',0,80,1,' px');range('Нижний фейд чата','edgeFadeBottom',0,80,1,' px');range('Ширина истории','width',420,1200,20,' px');range('Внутренний отступ','pad',8,30,1,' px');range('Скругления','radius',0,20,1,' px');range('Промежуток между сообщениями','gap',4,24,1,' px');range('Высота поля ввода','composerHeight',36,80,2,' px');toggle('Аватары сообщений','avatars');range('Размер аватара','avatarSize',28,96,2,' px');choice('Аватар на телефоне','mobilePortraitLayout',[['header','Рядом с хедером · широкий текст'],['center','По центру сверху'],['side','Слева вдоль сообщения']]);section('Цвета');toggle('Своя палитра','customColors');for(const [k,l] of [['textColor','Текст'],['accentColor','Акцент'],['surfaceColor','Панели и сообщения']]){const wrap=el('label','setting',l),i=el('input');i.type='color';i.value=prefs[k];i.oninput=()=>{prefs[k]=i.value;apply()};wrap.append(i);content.append(wrap)}section('Буквица и звёзды');toggle('Буквица первого сообщения','drop');choice('Шрифт буквицы','dropFont',fonts);range('Размер буквицы','dropSize',2,4.5,.1,' em');const col=el('label','setting','Цвет буквицы');const color=el('input');color.type='color';color.value=prefs.dropColor;color.oninput=()=>{prefs.dropColor=color.value;apply()};col.append(color);content.append(col);toggle('Созвездие на полях','ornaments');toggle('Мерцание','motion');
 content.append(button('Восстановить тему',()=>{prefs={...defaults};apply();show('appearance',false)}));
}
function realCard(title,description,action,fn){const card=el('div','panel-card');card.append(el('h3','',title),el('p','',description),button(action,fn));content.append(card)}
let selectedCharacter=null;
const panelTrail=[];let panelDescriptor=null,returningPanel=false;
function backPanel(){
 const nested=content.querySelector('.identity-view');if(nested?.starlightBack?.())return;
 const prior=panelTrail.pop();if(!prior){panel.close();return}
 returningPanel=true;try{show(prior.id,false,prior.diagnostic);requestAnimationFrame(()=>{content.scrollTop=prior.scroll})}finally{returningPanel=false}
}
function show(id,remember=true,diagnostic=null){
 finishPanelReorder();
 if(id!=='appearance'&&!catalog[id])return;if(remember&&!panel.open)lastTrigger=document.activeElement;const switching=panel.open&&panel.dataset.section!==id;
 if(!panel.open)panelTrail.length=0;else if(switching&&!returningPanel&&panelDescriptor){panelTrail.push({...panelDescriptor,scroll:content.scrollTop});if(panelTrail.length>12)panelTrail.shift()}panelDescriptor={id,diagnostic};
 content.replaceChildren();panel.dataset.section=id;$('panel-kicker').textContent=id==='appearance'?'APPEARANCE STUDIO':id==='library'?'CELESTIAL LIBRARY · LOCAL':'STARLIGHT CONSTELLATIONS';$('panel-title').textContent=id==='appearance'?'Appearance Studio':catalog[id][0];$('panel-title').title=$('panel-title').textContent;
 if(id==='appearance')appearance();else{
 
 if(id==='library'){mountLibrary(content,()=>panel.close());realCard('First Light reader','Открыть файл только для чтения, не добавляя его в библиотеку.','Открыть JSONL',()=>{panel.close();$('file').click()})}
 if(['character','persona','gallery','lore'].includes(id))mountIdentity(content,id,id==='character'?{...(diagnostic??{}),selectedCharacterId:currentStory()?.identity?.character??selectedCharacter?.id??null}:{});
 if(id==='characterChats')mountCharacterChats(content,diagnostic?.characterId,()=>panel.close());
 if(id==='regex'){mountRegexStudio(content,diagnostic);mountVariables(content);mountQuickReplies(content,currentStory)}
 if(id==='prompt')mountSpectrum(content);
 if(id==='memory'||id==='palimpest')mountMemory(content,id);
 if(id==='summary')mountSummary(content,()=>show('providers',false),()=>show('palimpest',false));
 if(id==='providers')mountConnections(content,currentStory());
 if(id==='observatory'){mountObservatory(content,currentStory());realCard('Reader diagnostics','Локальный отчёт без текста истории.','Скачать отчёт',()=>$('report').click());const d=window.starlightReaderDiagnostics?.();if(d){const card=el('div','panel-card');card.append(el('h3','','Локальный читатель'),el('p','',d.messages+' сообщений · max DOM '+d.maxDom+' · max cache '+d.maxCache));content.append(card)}}
 if(id==='migration')mountMigration(content);
 if(id==='backup')mountBackups(content,()=>show('migration',false));
 if(id==='search')mountSceneFinder(content,()=>panel.close());
 if(id==='luminance')mountStoryLuminance(content,()=>panel.close());
 if(id==='atmosphere'){mountSoundscape(content);mountAtmosphere(content)}
 if(id==='arcana')mountMagic(content,currentStory(),()=>panel.close());
 if(id==='settings'){section('Все разделы');const grid=el('div','panel-grid');for(const [,items] of groups)for(const [key,glyph,label] of items)if(key!=='settings'){const b=button(key==='persona'?label:glyph+'  '+label,()=>show(key,false));if(key==='persona'){b.replaceChildren();const line=el('span','atlas-section-label');line.append(el('span','persona-star-glyph'),document.createTextNode(label));b.append(line)}b.dataset.sectionKey=key;grid.append(b)}content.append(grid);bindPanelReorder(grid,'atlas','button[data-section-key]')}
 if(id==='settings'){mountWorkspace(content);mountQuickReplyToggle(content);mountUpdater(content);mountLinguisticInstall(content)}
 }
 if(!panel.open)panel.showModal();content.scrollTop=0;
 if(switching&&document.body.dataset.motion!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){panelMotion?.cancel();panelMotion=content.animate([{opacity:.55},{opacity:1}],{duration:175,easing:'cubic-bezier(.18,.78,.28,1)'})}
}
const nav=$('desktop-nav');function paintDesktopNav(){nav.replaceChildren();for(const [name,items] of groups){const visible=items;if(!visible.length)continue;nav.append(el('div','nav-group',name));for(const [key,glyph,label] of visible){const b=button('',()=>show(key),'nav-item');b.dataset.shortcut=key;b.dataset.shortcutGroup=name;b.append(key==='persona'?el('span','persona-star-glyph'):el('span','',glyph),el('span','',label),el('small','','›'));nav.append(b)}}}paintDesktopNav();initWorkspace();
document.addEventListener('starlight:quick-reply-settings',()=>show('regex',false));
document.addEventListener('starlight:regex-diagnostic',e=>show('regex',false,e.detail?.refs??[]));
document.querySelectorAll('[data-panel]').forEach(n=>n.addEventListener('click',()=>show(n.dataset.panel)));$('panel-close').onclick=backPanel;panel.addEventListener('cancel',e=>{e.preventDefault();backPanel()});panel.addEventListener('click',e=>{if(e.target===panel)backPanel()});panel.addEventListener('close',()=>{finishPanelReorder();panelTrail.length=0;panelDescriptor=null;panelMotion?.cancel();lastTrigger?.focus?.()});
function demo(initial=false){if(document.body.dataset.reader==='open')return;selectedCharacter=null;$('character-defs').hidden=true;$('cancel').hidden=true;const loading=initial?beginLoading('Initializing…'):null;$('canvas').style.height='auto';$('canvas').replaceChildren($('demo').content.cloneNode(true));$('story-title').textContent='Silver Grimoire';$('story-subtitle').textContent='Зимний сад';$('story-state').textContent='ГЛАВНАЯ';for(const b of $('canvas').querySelectorAll('[data-home]'))b.onclick=()=>show(b.dataset.home);const recent=$('canvas').querySelector('.home-recent');if(recent)mountLinguisticInstall(recent,{compact:true});fetch('/api/stories/page?limit=3').then(r=>r.ok?r.json():{stories:[]}).then(data=>{if(!recent?.isConnected)return;for(const story of data.stories.slice(0,3)){const b=button('✧  '+story.title,async()=>{b.disabled=true;try{await openStory(story.id,null,()=>recent.isConnected)}catch(e){b.textContent=e.message}finally{b.disabled=false}});b.classList.add('home-story-title');recent.append(b)}}).catch(()=>{}).finally(()=>loading?.end())}
document.addEventListener('starlight:opening',e=>{selectedCharacter=null;$('character-defs').hidden=true;switchStory(e.detail?.id);$('story-title').textContent='Локальная история';$('story-state').textContent='ЗАГРУЗКА';$('story-subtitle').textContent='First Light · только чтение'});
document.addEventListener('starlight:opened',e=>{const character=currentStory()?.identity?.character;selectedCharacter=character?{id:character}:null;$('character-defs').hidden=!character;$('story-title').textContent=e.detail.name;$('story-state').textContent=e.detail.working?'РАБОЧАЯ ИСТОРИЯ':'ЧТЕНИЕ';$('story-subtitle').textContent=e.detail.working?'Локальная версия · ручное редактирование':'Исходный JSONL · без изменений'});
const orbit=$('orbit-menu'),orbitToggle=$('orbit-toggle');function closeOrbit(){finishPanelReorder();orbit.hidden=true;orbitToggle.setAttribute('aria-expanded','false')}orbitToggle.onclick=()=>{if(!orbit.hidden){closeOrbit();return}orbit.hidden=false;orbitToggle.setAttribute('aria-expanded','true');void refreshOrbitContext()};for(const id of ['first','last','jump','cancel','narrative-undo','narrative-redo'])$(id).addEventListener('click',()=>closeOrbit());$('mode').addEventListener('change',closeOrbit);orbit.addEventListener('click',e=>{if(e.target.closest('[data-panel]')){closeOrbit();lastTrigger=orbitToggle}});document.addEventListener('pointerdown',e=>{if(!orbit.hidden&&!orbit.contains(e.target)&&!orbitToggle.contains(e.target))closeOrbit()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!orbit.hidden){closeOrbit();orbitToggle.focus()}});document.addEventListener('starlight:opening',closeOrbit);document.addEventListener('starlight:closed',closeOrbit);
 const chatShortcut=$('character-chats');
 function syncChatShortcut(){chatShortcut.hidden=!currentStory()?.identity?.character}
 document.addEventListener('starlight:swipe-state',syncChatShortcut);document.addEventListener('starlight:opened',syncChatShortcut);document.addEventListener('starlight:opening',()=>{chatShortcut.hidden=true});document.addEventListener('starlight:closed',()=>{chatShortcut.hidden=true});
 chatShortcut.onclick=()=>{const id=currentStory()?.identity?.character;if(id){closeOrbit();show('characterChats',true,{characterId:id})}};
 $('character-defs').onclick=()=>{const id=currentStory()?.identity?.character??selectedCharacter?.id;if(id){closeOrbit();show('character',true,{characterId:id})}};
 function emptyCharacter(character,story=null){selectedCharacter=character;$('character-defs').hidden=false;$('cancel').hidden=!story;$('cancel').disabled=!story;const canvas=$('canvas');canvas.style.height='auto';const stage=el('div','character-empty-state'),stars=el('span','epigraph-stars','✧ · ✦ · ✧'),quote=el('span','epigraph-quote','Omnis fabula sub stella incipit'),actions=el('div','character-empty-actions');stage.append(stars,quote,actions);canvas.replaceChildren(stage);if(!story){$('story-title').textContent=character.name;$('story-state').textContent='НОВАЯ ИСТОРИЯ';$('story-subtitle').textContent='Ещё не начата'}
 const choose=kind=>show('character',true,{characterId:character.id,action:kind});
 if(story){const star=button('✧',()=>{if(!selectedConnection(story.id)){show('providers');return}generateOpening()});star.className='opening-star';star.title='Сгенерировать первое сообщение';star.setAttribute('aria-label',star.title);actions.append(star)}
 const newChat=button('Начать новый чат',async()=>{newChat.disabled=true;try{if(story){await choose('new');return}await createCharacterStory(character,character.name+' · история','',()=>stage.isConnected)}catch(e){if(stage.isConnected)newChat.title=e.message;$('status').textContent=e.message}finally{newChat.disabled=false}});actions.append(newChat,button('Дефы персонажа',()=>choose(null)));
 fetch('/api/stories/page?'+new URLSearchParams({character:character.id,kind:'rp',limit:'2'})).then(r=>r.ok?r.json():{stories:[]}).then(v=>{if(stage.isConnected&&v.stories.some(s=>!s.assistant&&s.id!==story?.id&&s.identity?.character===character.id))actions.append(button('Выбрать старый',()=>choose('old')))}).catch(()=>{});
 }
 document.addEventListener('starlight:empty-story',()=>{const story=currentStory();if(story&&!story.messages&&story.identity?.character)emptyCharacter({id:story.identity.character,name:story.title},story)});
 document.addEventListener('starlight:closed',e=>{switchStory(null);if(e.detail?.character)emptyCharacter(e.detail.character);else demo()});apply(false);applyAtmosphere();demo(true);
