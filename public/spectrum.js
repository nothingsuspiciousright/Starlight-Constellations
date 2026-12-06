import {currentStory,saveSpectrum} from './narrative.js';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
const button=(t,fn)=>{const b=el('button','',t);b.type='button';b.onclick=fn;return b};
async function api(path='',body){const r=await fetch('/api/spectrum'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify(body)});if(!r.ok){let msg='Ошибка '+r.status;try{msg=(await r.json()).error||msg}catch{}throw Error(msg)}return r.json()}
function field(host,label,value='',type='text'){const l=el('label','library-field',label),i=el(type==='textarea'?'textarea':'input');if(type!=='textarea')i.type=type;if(type==='checkbox')i.checked=!!value;else i.value=value??'';i.setAttribute('aria-label',label);if(type==='textarea')i.rows=4;l.append(i);host.append(l);return i}
function choice(host,label,options,value){const l=el('label','library-field',label),s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of options){const o=el('option','',t);o.value=v;s.append(o)}s.value=value??'';l.append(s);host.append(l);return s}
function download(name,data){const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
export function mountSpectrum(parent){
 const root=el('section','spectrum-view'),status=el('p','library-status'),body=el('div','spectrum-body');root.append(status,body);parent.append(root);
 let story=currentStory(),catalog=[],record=null,loading=0;
 const say=t=>status.textContent=t;
 const safe=fn=>async(...args)=>{try{await fn(...args)}catch(e){say(e.message)}};
 const live=()=>root.isConnected&&parent.closest('dialog')?.open;
 async function refresh(selected){
  const n=++loading,data=await api();if(!live()||n!==loading)return;catalog=data.items;render(selected);
 }
 function render(selected){
  body.replaceChildren();const state=story?.spectrum??{};
  body.append(el('h3','panel-section','✧ Spectrum · Prompt Manager'),el('p','panel-note','Локальная компиляция. Никаких запросов к модели. Импортированные пресеты сохраняются отдельными ревизиями. Инспектор использует последнюю сохранённую ревизию пресета.'));
  const choose=choice(body,'Пресет',[['','Встроенный минимальный'],...catalog.map(x=>[x.id,x.name])],selected??state.preset??'');
  const file=field(body,'Импорт пресета SillyTavern','','file');file.accept='.json,application/json';
  file.onchange=safe(async()=>{const f=file.files?.[0];if(!f)return;if(f.size>8*1024*1024)throw Error('Лимит 8 MiB');const preset=JSON.parse(await f.text());const v=await api('',{name:f.name.replace(/\.json$/i,''),preset});await refresh(v.id);say('Пресет импортирован. Выбери и сохрани настройки истории.')});
  const editor=el('div','spectrum-editor');body.append(editor);
  const settings=el('section','panel-card');body.append(settings);
  const order=choice(settings,'Порядок пресета',[['100001','100001 · стандартный']],state.orderKey??'100001');
  const context=field(settings,'Контекст',state.context??100000,'number'),output=field(settings,'Резерв ответа',state.output??4096,'number');
  const scenario=field(settings,'Сценарий этой истории',state.scenario??'','textarea');
  const summary=field(settings,'Summary · память истории',state.summary??'','textarea');settings.append(el('p','panel-note','Подставляется через {{Summary}}. Если пусто, макрос возвращает пустой текст. Автоматическая Хроника ещё не подключена.'));
  const note=field(settings,'Author’s Note',state.note?.text??'','textarea'),enabled=field(settings,'Включить Author’s Note',state.note?.enabled??false,'checkbox'),depth=field(settings,'Глубина Author’s Note',state.note?.depth??4,'number'),noteRole=choice(settings,'Роль Author’s Note',[['system','system'],['user','user'],['assistant','assistant']],state.note?.role??'system'),freq=field(settings,'Частота Author’s Note',state.note?.frequency??1,'number');
  const scan=field(settings,'Глубина поиска лора',state.scanDepth??8,'number'),loreBudget=field(settings,'Бюджет лора',state.loreBudget??4000,'number'),regex=field(settings,'Включить Prompt Regex',state.regex!==false,'checkbox'),recap=field(settings,'Сжимать старые ответы до рекапа',state.recapOnly??false,'checkbox'),recapDepth=field(settings,'Глубина сохранения полного ответа',state.recapDepth??4,'number');
  const collect=()=>({preset:choose.value||null,orderKey:order.value,context:Number(context.value),output:Number(output.value),scenario:scenario.value,summary:summary.value,note:{text:note.value,enabled:enabled.checked,depth:Number(depth.value),role:noteRole.value,frequency:Number(freq.value)},scanDepth:Number(scan.value),loreBudget:Number(loreBudget.value),regex:regex.checked,recapOnly:recap.checked,recapDepth:Number(recapDepth.value)});
  const inspect=el('section','panel-card spectrum-inspector');body.append(inspect);inspect.append(el('h3','','Prompt Inspector'));
  const result=el('div','spectrum-result');
  if(story){
   settings.append(el('p','panel-note',story.title),button('Сохранить настройки истории',safe(async()=>{story=await saveSpectrum(story,collect());say('Настройки истории сохранены')})));
   inspect.append(button('Собрать запрос',safe(async()=>{const before=story;result.replaceChildren(el('p','panel-note','Компиляция…'));const v=await api('/preview',{story:before.id,revision:before.revision,settings:collect(),draft:document.getElementById('narrative-draft')?.value??''});if(!live()||currentStory()?.id!==before.id||currentStory()?.revision!==before.revision)return;showResult(v,result)})));
  }else settings.append(el('p','panel-note','Открой рабочую историю для привязки и предпросмотра.'));
  inspect.append(result);
  let editorEpoch=0;
  async function loadEditor(){
   const n=++editorEpoch;editor.replaceChildren();record=null;const id=choose.value;
   if(!id){order.replaceChildren();const o=el('option','','Стандартный');o.value='100001';order.append(o);editor.append(el('p','panel-note','Встроенный пресет: системный блок, карточка, персона, лор, история и post-history instructions.'));return}
   const v=await api('/'+id);if(!live()||n!==editorEpoch)return;record=v;
   const preset=structuredClone(v.preset),orders=Array.isArray(preset.prompt_order)?preset.prompt_order:[];
   const wanted=order.value||state.orderKey||'100001';order.replaceChildren();for(const key of (orders.length?orders.map(x=>String(x.character_id)):['100001'])){const o=el('option','',key);o.value=key;order.append(o)}order.value=[...order.options].some(o=>o.value===wanted)?wanted:[...order.options].some(o=>o.value==='100001')?'100001':order.options[0]?.value;
   const name=field(editor,'Название пресета',v.name),list=el('div','spectrum-blocks');editor.append(list);
   let entries=[];
   function prepare(){const selectedOrder=orders.find(o=>String(o.character_id)===order.value);const by=new Map(preset.prompts.map(p=>[p.identifier,p]));const seen=new Set();entries=(selectedOrder?.order??preset.prompts.map(p=>({identifier:p.identifier,enabled:p.enabled!==false}))).map(o=>{seen.add(o.identifier);return {p:by.get(o.identifier),enabled:o.enabled!==false}}).filter(x=>x.p);for(const p of preset.prompts)if(!seen.has(p.identifier))entries.push({p,enabled:false});paint()}
   function paint(){list.replaceChildren();for(const [i,e] of entries.entries()){const p=e.p,d=el('details','panel-card spectrum-block');d.append(el('summary','',(e.enabled?'✦ ':'◇ ')+(p.name||p.identifier)));const on=field(d,'Активен',e.enabled,'checkbox');on.onchange=()=>{e.enabled=on.checked;d.querySelector('summary').textContent=(e.enabled?'✦ ':'◇ ')+(p.name||p.identifier)};
    const nm=field(d,'Название блока',p.name??p.identifier);nm.oninput=()=>{p.name=nm.value;d.querySelector('summary').textContent=(e.enabled?'✦ ':'◇ ')+p.name};const r=choice(d,'Роль блока',[['system','system'],['user','user'],['assistant','assistant']],p.role??'system');r.onchange=()=>p.role=r.value;
    const pos=choice(d,'Позиция блока',[['0','В порядке пресета'],['1','В глубине истории']],String(p.injection_position??0));pos.onchange=()=>p.injection_position=Number(pos.value);
    const dep=field(d,'Глубина блока',p.injection_depth??0,'number');dep.oninput=()=>p.injection_depth=Number(dep.value);
    const pri=field(d,'Порядок инъекции',p.injection_order??100,'number');pri.oninput=()=>p.injection_order=Number(pri.value);
    if(!p.marker){const t=field(d,'Текст блока',p.content??'','textarea');t.oninput=()=>p.content=t.value}else d.append(el('p','panel-note','Динамический маркер · '+p.identifier));
    d.append(button('↑',()=>{if(i){[entries[i-1],entries[i]]=[entries[i],entries[i-1]];paint()}}),button('↓',()=>{if(i+1<entries.length){[entries[i+1],entries[i]]=[entries[i],entries[i+1]];paint()}}));list.append(d)}}
   const commitOrder=()=>{const rows=entries.map(e=>({identifier:e.p.identifier,enabled:e.enabled}));const o=orders.find(x=>String(x.character_id)===order.value);if(o)o.order=rows;else {preset.prompt_order=[...orders,{character_id:order.value,order:rows}]};for(const e of entries)e.p.enabled=e.enabled};
   order.onchange=()=>{prepare()};prepare();
   editor.append(button('＋ Блок',()=>{const p={identifier:crypto.randomUUID(),name:'Новый блок',role:'system',content:'',injection_position:0,injection_depth:0,injection_order:100};preset.prompts.push(p);entries.push({p,enabled:true});paint()}));
   const rules=preset.extensions?.regex_scripts??preset.regex_scripts??[];const rr=el('details','panel-card');rr.append(el('summary','','Prompt Regex · '+rules.length+' правил'),el('p','panel-note','Редактор JSON сохраняет исходные поля ST. Display-only правила не применяются к промпту.'));const raw=field(rr,'Regex scripts JSON',JSON.stringify(rules,null,2),'textarea');editor.append(rr);
   editor.append(button('Сохранить пресет',safe(async()=>{commitOrder();const rr=JSON.parse(raw.value);if(!Array.isArray(rr))throw Error('Regex scripts must be an array');preset.extensions={...preset.extensions,regex_scripts:rr};const saved=await api('/'+v.id,{name:name.value,revision:v.revision,preset});await refresh(saved.id);say('Ревизия пресета сохранена')})),button('Экспорт пресета',()=>download(v.name,v.preset)));
  }
  choose.onchange=safe(loadEditor);safe(loadEditor)();
 }
 function showResult(v,host){
  host.replaceChildren();const b=v.budget;host.append(el('h3','',v.blocked?'⚠ Требуется проверка':'✧ Снимок собран'),el('p','panel-note','≈ '+b.estimated+' / '+b.available+' токенов · резерв '+b.output+' · история '+b.kept+' · исключено '+b.dropped),el('p','panel-note','Оценка, не модельный токенизатор. Отправлено провайдеру: нет.'));
  for(const w of v.warnings)host.append(el('p','library-error',w));
  const trace=el('details','panel-card');trace.append(el('summary','','Порядок и роли · '+v.trace.length));for(const t of v.trace)trace.append(el('p','panel-note',t.role+' · '+t.source+' · ≈'+t.estimatedTokens+(t.depth===null?'':' · depth '+t.depth)));host.append(trace);
  const lore=el('details','panel-card');lore.append(el('summary','','Активация лора · '+v.lore.length));for(const t of v.lore)lore.append(el('p','panel-note',(t.active?'✓ ':'— ')+t.label+' · '+t.reason));host.append(lore);
  const payload=el('details','panel-card');payload.append(el('summary','','JSON запроса · локально'));const text=el('textarea','');text.readOnly=true;text.rows=12;text.value=JSON.stringify({messages:v.messages},null,2);payload.append(text);host.append(payload,button('Экспорт снимка JSON',()=>download('starlight-prompt-preview',v)));
 }
 safe(refresh)();
}
