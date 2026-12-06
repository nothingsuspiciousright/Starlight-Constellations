// Non-secret profiles persist in browser. API keys are held only in this page's memory.
const KEY='starlight-connections-v1',keys=new Map();
function read(){try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');return {profiles:Array.isArray(v.profiles)?v.profiles.filter(p=>p&&typeof p.id==='string'&&typeof p.endpoint==='string'&&typeof p.model==='string').slice(0,30):[],selected:v.selected??null,stories:v.stories&&typeof v.stories==='object'?v.stories:{}}}catch{return {profiles:[],selected:null,stories:{}}}}
let state=read();
function persist(){localStorage.setItem(KEY,JSON.stringify(state));document.dispatchEvent(new Event('starlight:connections'))}
export function selectedConnection(story){const id=story&&Object.hasOwn(state.stories,story)?state.stories[story]:state.selected;const p=state.profiles.find(x=>x.id===id);return p?{...p,key:keys.get(p.id)??''}:null}
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
const button=(t,fn)=>{const b=el('button','',t);b.type='button';b.onclick=fn;return b};
function field(host,label,value='',type='text'){const l=el('label','library-field',label),i=el('input');i.type=type;if(type==='checkbox')i.checked=!!value;else i.value=value??'';i.setAttribute('aria-label',label);l.append(i);host.append(l);return i}
function select(host,label,options,value){const l=el('label','library-field',label),s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of options){const o=el('option','',t);o.value=v;s.append(o)}s.value=value??'';l.append(s);host.append(l);return s}
export function mountConnections(parent,story){
 const root=el('section','spectrum-view'),status=el('p','library-status'),body=el('div','connection-body');root.append(status,body);parent.append(root);
 const say=t=>status.textContent=t;
 const blank=()=>({id:null,name:'Новый профиль',endpoint:'',model:'',stream:true,media:false,usage:false,keyless:false,reasoning:'',temperature:'',top_p:'',frequency_penalty:'',presence_penalty:''});
 function render(id){
  body.replaceChildren();body.append(el('h3','panel-section','✧ First Generation · OpenAI-compatible'),el('p','panel-note','Адрес и параметры сохраняются локально. API-ключ живёт только в памяти текущей вкладки, после перезагрузки вводится заново. Запрос отправляется только по нажатию генерации. Автоматических проверок, запросов моделей и повторов нет.'));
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
  const name=field(card,'Название подключения',profile.name),endpoint=field(card,'API Base URL',profile.endpoint),model=field(card,'ID модели',profile.model),key=field(card,'API ключ',keys.get(profile.id)??'','password');
  key.autocomplete='off';key.spellcheck=false;endpoint.placeholder='https://proxy.example/v1';model.placeholder='model-id';
  card.append(el('p','panel-note','Укажи базовый адрес API (обычно /v1) или полный /chat/completions. Поддерживаются HTTPS и HTTP на localhost. Ключ не экспортируется и не входит в резервные копии.'));
  const keyless=field(card,'Сервер без API-ключа',profile.keyless===true,'checkbox');
  const stream=field(card,'Потоковая генерация',profile.stream!==false,'checkbox'),usage=field(card,'Запрашивать usage в SSE',profile.usage===true,'checkbox'),media=field(card,'Разрешить inline media',profile.media===true,'checkbox');
  const reasoning=select(card,'Reasoning effort',[['','Не отправлять'],['low','low'],['medium','medium'],['high','high']],profile.reasoning||'');
  const numbers={};for(const [k,l] of [['temperature','Temperature'],['top_p','Top P'],['frequency_penalty','Frequency penalty'],['presence_penalty','Presence penalty']]){numbers[k]=field(card,l,profile[k]??'','number');numbers[k].step='0.05';numbers[k].placeholder='По умолчанию провайдера'}
  const save=button('Сохранить подключение',()=>{
   try{
    const u=new URL(endpoint.value.trim());if(u.username||u.password||u.search||u.hash||!(u.protocol==='https:'||u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)))throw Error('Нужен HTTPS или локальный HTTP');
    if(!name.value.trim()||!model.value.trim())throw Error('Укажи название и ID модели');if(!profile.id&&state.profiles.length>=30)throw Error('До 30 профилей');
    const v={id:profile.id??crypto.randomUUID(),name:name.value.trim().slice(0,160),endpoint:u.toString(),model:model.value.trim().slice(0,200),stream:stream.checked,usage:usage.checked,keyless:keyless.checked,media:media.checked,reasoning:reasoning.value};
    for(const [k,i] of Object.entries(numbers)){if(i.value==='')continue;const n=Number(i.value),bounds=k==='temperature'?[0,2]:k==='top_p'?[0,1]:[-2,2];if(!Number.isFinite(n)||n<bounds[0]||n>bounds[1])throw Error('Некорректное значение '+k);v[k]=n}
    const existing=state.profiles.findIndex(p=>p.id===v.id);if(existing<0)state.profiles.push(v);else state.profiles[existing]=v;keys.set(v.id,key.value);persist();render(v.id);say('Профиль сохранён. Выбери его для истории или как общий.')
   }catch(e){say(e.message)}
  });card.append(save);
  if(profile.id)card.append(button('Очистить ключ',()=>{keys.delete(profile.id);key.value='';say('Ключ удалён из памяти вкладки')}),button('Удалить профиль',()=>{keys.delete(profile.id);state.profiles=state.profiles.filter(p=>p.id!==profile.id);if(state.selected===profile.id)state.selected=null;for(const k of Object.keys(state.stories))if(state.stories[k]===profile.id)state.stories[k]=null;persist();render('');say('Профиль удалён')}));
 }
 render();
}
