// Non-secret profiles persist in browser. API keys are held only in this page's memory.
const KEY='starlight-connections-v1',keys=new Map();
function read(){try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');return {profiles:Array.isArray(v.profiles)?v.profiles.filter(p=>p&&typeof p.id==='string'&&typeof p.endpoint==='string'&&typeof p.model==='string').slice(0,30):[],selected:v.selected??null,stories:v.stories&&typeof v.stories==='object'?v.stories:{}}}catch{return {profiles:[],selected:null,stories:{}}}}
let state=read();
const catalogKey='starlight-model-catalog-v1';let catalogs={};try{const x=JSON.parse(localStorage.getItem(catalogKey)||'{}');if(x&&typeof x==='object'&&!Array.isArray(x))catalogs=x}catch{}
function saveCatalogs(){try{while(Object.keys(catalogs).length>12)delete catalogs[Object.keys(catalogs)[0]];localStorage.setItem(catalogKey,JSON.stringify(catalogs))}catch{}}
function catalogScope(value,mode){try{const u=new URL(value);let p=u.pathname.replace(/\/+$/,'').replace(/\/(?:chat\/completions|models)$/,'');if(mode==='proxy'||mode==='auto'&&(!p||/\/proxy(?:\/|$)/.test(p)))p=p.replace(/\/proxy(?:\/.*)?$/,'');return JSON.stringify([u.origin+p,mode])}catch{return ''}}
function persist(){localStorage.setItem(KEY,JSON.stringify(state));document.dispatchEvent(new Event('starlight:connections'))}
export function selectedConnection(story){const id=story&&Object.hasOwn(state.stories,story)?state.stories[story]:state.selected;const p=state.profiles.find(x=>x.id===id);return p?{...p,key:keys.get(p.id)??''}:null}
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
const button=(t,fn)=>{const b=el('button','',t);b.type='button';b.onclick=fn;return b};
function field(host,label,value='',type='text'){const l=el('label','library-field',label),i=el('input');i.type=type;if(type==='checkbox')i.checked=!!value;else i.value=value??'';i.setAttribute('aria-label',label);l.append(i);host.append(l);return i}
function select(host,label,options,value){const l=el('label','library-field',label),s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of options){const o=el('option','',t);o.value=v;s.append(o)}s.value=value??'';l.append(s);host.append(l);return s}
export function mountConnections(parent,story){
 const root=el('section','spectrum-view'),status=el('p','library-status'),body=el('div','connection-body');root.append(status,body);parent.append(root);
 const say=t=>status.textContent=t;
 const blank=()=>({id:null,name:'Новый профиль',endpoint:'',model:'',stream:true,media:false,usage:false,keyless:false,reasoning:'',discoveryMode:'auto',adaptSystem:false,temperature:'',top_p:'',frequency_penalty:'',presence_penalty:''});
 function render(id){
  body.replaceChildren();body.append(el('h3','panel-section','✧ First Generation · OpenAI-compatible'),el('p','panel-note','Адрес и параметры сохраняются локально. API-ключ живёт только в памяти текущей вкладки, после перезагрузки вводится заново. Генерация только по твоему действию. Sync запрашивает лишь списки моделей, без отправки истории.'));
  const selected=selectedConnection(story?.id);
  const scope=select(body,'Подключение для истории',[['inherit','Общий профиль'],['manual','Ручной режим'],...state.profiles.map(p=>[p.id,p.name])],story&&Object.hasOwn(state.stories,story.id)?state.stories[story.id]??'manual':'inherit');
  if(!story)scope.disabled=true;
  const global=select(body,'Общий профиль',[['','Ручной режим'],...state.profiles.map(p=>[p.id,p.name])],state.selected??'');
  global.onchange=()=>{state.selected=global.value||null;persist();render(id)};
  scope.onchange=()=>{if(!story)return;if(scope.value==='inherit')delete state.stories[story.id];else state.stories[story.id]=scope.value==='manual'?null:scope.value;persist();render(id)};
  body.append(el('p','panel-note','Активный профиль: '+(selected?.name??'ручной режим')+(selected?.key?' · ключ введён':'')));
  const pick=select(body,'Редактировать профиль',[['','＋ Новый профиль'],...state.profiles.map(p=>[p.id,p.name])],id??selected?.id??'');
  pick.onchange=()=>render(pick.value||'');
  const profile=state.profiles.find(p=>p.id===pick.value)??blank(),card=el('div','panel-card');body.append(card);
  const name=field(card,'Название подключения',profile.name),endpoint=field(card,'API Base URL',profile.endpoint),key=field(card,'API ключ',keys.get(profile.id)??'','password');
 const discovery=select(card,'Режим адреса',[['auto','Автоматически'],['proxy','Мультипровайдерный прокси'],['direct','Прямой API']],profile.discoveryMode??'auto');
 const model=field(card,'ID модели',profile.model);let selection=profile.selection??null;model.oninput=()=>{selection=null;showSelection()};
  key.autocomplete='off';key.spellcheck=false;endpoint.placeholder='https://proxy.example';model.placeholder='model-id';
  card.append(el('p','panel-note','Для мультипрокси достаточно корневого адреса. Sync обнаруживает маршруты, а выбор модели запоминает её API. Для ручного ID можно оставить точный API Base URL. HTTPS или HTTP на localhost.'));
  const keyless=field(card,'Сервер без API-ключа',profile.keyless===true,'checkbox');
  const adapt=field(card,'Разрешить преобразование внутренних system-блоков для native API',profile.adaptSystem===true,'checkbox');
 card.append(el('p','panel-note','Gemini и Anthropic не поддерживают произвольные system-роли внутри истории. Без разрешения несовместимый запрос остановится до отправки; с разрешением такие блоки станут явно помеченным user-текстом. OpenAI-compatible маршрут не меняет роли.'));
 const stream=field(card,'Потоковая генерация',profile.stream!==false,'checkbox'),usage=field(card,'Запрашивать usage в SSE',profile.usage===true,'checkbox'),media=field(card,'Разрешить inline media',profile.media===true,'checkbox');
  const reasoning=select(card,'Reasoning effort',[['','Не отправлять'],['low','low'],['medium','medium'],['high','high']],profile.reasoning||'');
  const numbers={};for(const [k,l] of [['temperature','Temperature'],['top_p','Top P'],['frequency_penalty','Frequency penalty'],['presence_penalty','Presence penalty']]){numbers[k]=field(card,l,profile[k]??'','number');numbers[k].step='0.05';numbers[k].placeholder='По умолчанию провайдера'}
  const save=button('Сохранить подключение',()=>{
   try{
    const u=new URL(endpoint.value.trim());if(u.username||u.password||u.search||u.hash||!(u.protocol==='https:'||u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)))throw Error('Нужен HTTPS или локальный HTTP');
    if(!name.value.trim()||!model.value.trim())throw Error('Укажи название и ID модели');if(!profile.id&&state.profiles.length>=30)throw Error('До 30 профилей');
    const v={id:profile.id??crypto.randomUUID(),name:name.value.trim().slice(0,160),endpoint:u.toString(),model:model.value.trim().slice(0,200),stream:stream.checked,usage:usage.checked,keyless:keyless.checked,media:media.checked,reasoning:reasoning.value,discoveryMode:discovery.value,adaptSystem:adapt.checked};
    if(selection&&selection.id===v.model)v.selection={id:selection.id,name:selection.name,route:selection.route,label:selection.label,protocol:selection.protocol,base:selection.base,key:selection.key};
    for(const [k,i] of Object.entries(numbers)){if(i.value==='')continue;const n=Number(i.value),bounds=k==='temperature'?[0,2]:k==='top_p'?[0,1]:[-2,2];if(!Number.isFinite(n)||n<bounds[0]||n>bounds[1])throw Error('Некорректное значение '+k);v[k]=n}
    const existing=state.profiles.findIndex(p=>p.id===v.id);if(existing<0)state.profiles.push(v);else state.profiles[existing]=v;keys.set(v.id,key.value);persist();render(v.id);say('Профиль сохранён. Выбери его для истории или как общий.')
   }catch(e){say(e.message)}
  });card.append(save);
  // Model picker is bounded to 60 mounted rows. Pins are scoped by origin and route.
  const picker=el('section','model-picker'),head=el('div','model-picker-head'),title=el('h3','','✧ Models'),count=el('span','model-count','0'),sync=button('↻ Sync',syncCatalog),manual=button('＋ ID',()=>{selection=null;model.value='';showSelection();model.focus()});head.append(title,count,sync,manual);picker.append(head);
  const search=el('input');search.type='search';search.placeholder='Поиск модели…';search.setAttribute('aria-label','Поиск моделей');picker.append(search);
  const filters=el('div','model-filters'),notice=el('p','panel-note'),list=el('div','model-results'),more=button('Показать ещё',()=>{limit+=60;paint()});picker.append(filters,notice,list,more);
  const badge=el('p','panel-note model-selection');card.insertBefore(picker,model.parentElement);card.insertBefore(badge,model.parentElement.nextSibling);
  let group='all',limit=60,syncing=false;
  const entry=()=>catalogs[catalogScope(endpoint.value,discovery.value)]??{models:[],pins:[],errors:[]};
  function showSelection(){badge.textContent=selection?'Выбрано: '+selection.name+' · '+selection.label+' · '+selection.protocol+' · '+selection.base:'Ручной ID · адрес используется без автоматического маршрута'}
  function invalidate(){selection=null;group='all';limit=60;showSelection();paint()}
  endpoint.addEventListener('input',invalidate);discovery.onchange=invalidate;
  search.oninput=()=>{limit=60;paint()};
  function paint(){
   const data=entry(),models=Array.isArray(data.models)?data.models:[],pins=Array.isArray(data.pins)?data.pins:[],pinSet=new Set(pins);
   count.textContent=String(models.length);filters.replaceChildren();
   const groups=[['all','Все'],['pinned','★ Избранные'],...Array.from(new Set(models.map(m=>m.route))).map(r=>[r||'direct',models.find(m=>m.route===r)?.label??r])];
   for(const [id,label] of groups){const b=button(label,()=>{group=id;limit=60;paint()});b.setAttribute('aria-pressed',String(group===id));filters.append(b)}
   const q=search.value.trim().toLowerCase(),visible=models.filter(m=>(group==='all'||group==='pinned'&&pinSet.has(m.key)||group===(m.route||'direct'))&&(!q||[m.name,m.id,m.label].some(s=>s.toLowerCase().includes(q)))).sort((a,b)=>Number(pinSet.has(b.key))-Number(pinSet.has(a.key))||a.name.localeCompare(b.name));
   list.replaceChildren();let marked=false;
   for(const m of visible.slice(0,limit)){
    if(pinSet.has(m.key)&&!marked){list.append(el('div','model-section-label','★ ИЗБРАННЫЕ'));marked=true}
    const row=el('div','model-row'),choose=button('',()=>{selection=m;model.value=m.id;showSelection();paint()}),pin=button(pinSet.has(m.key)?'★':'☆',()=>{const scope=catalogScope(endpoint.value,discovery.value);if(!scope)return;const d=entry(),next=new Set(d.pins??[]);if(next.has(m.key))next.delete(m.key);else next.add(m.key);catalogs[scope]={...d,pins:[...next].slice(0,500)};saveCatalogs();paint()});
    choose.className='model-choice';choose.append(el('span','model-name',(selection?.key===m.key?'✓  ':'')+m.name),el('small','model-id',m.id),el('span','model-route',m.label+(m.stale?' · старый каталог':'')));choose.setAttribute('aria-label','Выбрать '+m.name+' · '+m.label);pin.className='model-pin';pin.setAttribute('aria-label',(pinSet.has(m.key)?'Открепить ':'Закрепить ')+m.name+' · '+m.label);pin.setAttribute('aria-pressed',String(pinSet.has(m.key)));row.append(choose,pin);list.append(row);
   }
   more.hidden=visible.length<=limit;notice.textContent=syncing?'Синхронизация каталогов…':data.updatedAt?'Последний Sync: '+new Date(data.updatedAt).toLocaleString()+(data.errors?.length?' · некоторые маршруты недоступны ('+data.errors.length+')':''):'Нажми Sync, чтобы получить модели. Список не содержит придуманных ID.';
  }
  async function syncCatalog(){
   if(syncing)return;const scope=catalogScope(endpoint.value,discovery.value);if(!scope){say('Укажи корректный адрес прокси');return}
   if(!key.value&&!keyless.checked){say('Введи API-ключ или включи режим без ключа');return}
   syncing=true;sync.disabled=true;paint();
   try{
    const response=await fetch('/api/models/sync',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify({endpoint:endpoint.value,key:key.value,keyless:keyless.checked,mode:discovery.value})});
    const result=await response.json();if(!response.ok)throw Error(result.error||'Sync failed');
    if(!Array.isArray(result.models))throw Error('Некорректный каталог');
    const old=catalogs[scope]??{},pins=old.pins??[];
    // Failed refresh must not erase the last successful catalog or favorite routes.
    if(result.models.length){const fresh=new Map(result.models.map(m=>[m.key,m]));for(const m of old.models??[])if(pins.includes(m.key)&&!fresh.has(m.key))fresh.set(m.key,{...m,stale:true});catalogs[scope]={...result,models:[...fresh.values()].slice(0,2500),pins}}
    else catalogs[scope]={...old,errors:result.errors??[],pins,updatedAt:result.updatedAt};
    saveCatalogs();if(root.isConnected){say(result.models.length?'Найдено моделей: '+result.models.length:'Ни один каталог не ответил. Сохранённые модели не удалены.');group='all';limit=60}
   }catch(e){if(root.isConnected)say(e.message)}finally{syncing=false;sync.disabled=false;if(root.isConnected)paint()}
  }
  showSelection();paint();
  if(profile.id)card.append(button('Очистить ключ',()=>{keys.delete(profile.id);key.value='';say('Ключ удалён из памяти вкладки')}),button('Удалить профиль',()=>{keys.delete(profile.id);state.profiles=state.profiles.filter(p=>p.id!==profile.id);if(state.selected===profile.id)state.selected=null;for(const k of Object.keys(state.stories))if(state.stories[k]===profile.id)state.stories[k]=null;persist();render('');say('Профиль удалён')}));
 }
 render();
}
