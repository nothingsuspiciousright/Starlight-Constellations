import {currentStory,bindStory,createCharacterStory,createAssistantStory,listAssistantStories,openStory} from './narrative.js';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
const button=(t,fn)=>{const b=el('button','',t);b.type='button';b.onclick=fn;return b};
const uid=()=>crypto.randomUUID().replaceAll('-','');
async function api(path='',body,bin=false){
 const r=await fetch('/api/identity'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':bin?'application/octet-stream':'application/json','X-Starlight-Import':'1'},body:bin?body:JSON.stringify(body)});
 if(!r.ok){let msg='Ошибка '+r.status;try{msg=(await r.json()).error||msg}catch{}throw Error(msg)}return r.json();
}
const image=h=>{const i=el('img','identity-portrait');i.src='/api/identity/asset/'+h;i.alt='Локальный портрет';i.loading='lazy';i.decoding='async';return i};
function field(root,label,value='',multi=false){const wrap=el('label','library-field',label),i=el(multi?'textarea':'input');i.value=value??'';i.setAttribute('aria-label',label);if(multi)i.rows=4;wrap.append(i);root.append(wrap);return i}
function select(root,label,values,selected=''){const wrap=el('label','library-field',label),s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of values){const o=el('option','',t);o.value=v;s.append(o)}s.value=selected;wrap.append(s);root.append(wrap);return s}
function checkbox(root,label,checked){const wrap=el('label','setting-toggle',label),i=el('input');i.type='checkbox';i.checked=!!checked;wrap.append(i);root.append(wrap);return i}
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function fileInput(root,label,accept,fn,multiple=false){const wrap=el('label','library-field',label),i=el('input');i.type='file';i.accept=accept;i.multiple=multiple;i.setAttribute('aria-label',label);i.onchange=async()=>{const files=Array.from(i.files||[]);i.value='';if(!files.length)return;i.disabled=true;try{await fn(files)}finally{i.disabled=false}};wrap.append(i);root.append(wrap);return i}
export function mountIdentity(parent,mode){
 const root=el('section','identity-view'),status=el('p','library-status'),body=el('div','identity-body');root.append(status,body);parent.append(root);
 let token=0,catalog=[];
 const tell=s=>{status.textContent=s};
 const guard=fn=>async(...args)=>{try{await fn(...args)}catch(e){tell(e.message)}};
 async function refresh(){const t=++token;const result=await api();if(!root.isConnected||t!==token)return;catalog=result.items;renderList();tell(result.warnings?'Повреждённых записей: '+result.warnings:'Локальные данные · без отправки модели')}
 function renderList(){
  body.replaceChildren();
  if(['gallery','lore'].includes(mode))renderBinding(body);
  const title=el('h3','panel-section',mode==='lore'?'Silver Lorebooks':mode==='gallery'?'Портреты и галереи':mode==='character'?'Персонажи · Character Cards':'Персоны · Facets');body.append(title);
  const createActions=el('div','identity-create-actions');
  if(mode==='persona'){
   body.append(el('p','panel-note','Твои игровые личности: Original, Facets, портрет и привязка к истории.'));createActions.append(button('＋ Персона',()=>editor({kind:'persona',name:'Новая персона',description:'',facets:[]})));body.append(createActions);
  }
  if(mode==='character'){
   body.append(el('p','panel-note','Карточки рассказчиков и NPC, вступления, сценарии и новые истории.'));createActions.append(button('＋ Персонаж',()=>editor({kind:'character',payload:{spec:'chara_card_v2',spec_version:'2.0',data:{name:'Новый персонаж',description:'',personality:'',scenario:'',first_mes:'',mes_example:'',alternate_greetings:[]}}})));body.append(createActions);
   fileInput(body,'Импорт карточки JSON / PNG','.json,.png,application/json,image/png',guard(async([f])=>{if(f.size>12*1024*1024)throw Error('Файл слишком большой');if(f.name.toLowerCase().endsWith('.png'))await api('/png',f,true);else await api('',{kind:'character',payload:JSON.parse(await f.text())});await refresh()}));
  }
  if(mode==='lore'){
   createActions.append(button('＋ Лорбук',()=>editor({kind:'lorebook',name:'Новый лорбук',payload:{entries:{}}})));body.append(createActions);
   fileInput(body,'Импорт лорбука JSON','.json,application/json',guard(async([f])=>{if(f.size>8*1024*1024)throw Error('Файл слишком большой');await api('',{kind:'lorebook',name:f.name.replace(/\.json$/i,''),payload:JSON.parse(await f.text())});await refresh()}));
  }
  const list=el('div','identity-list'+(mode==='character'?' identity-character-grid':''));body.append(list);
  if(mode==='character'){
   const card=el('article','identity-card assistant-card'),avatar=el('div','identity-avatar-wrap'),art=el('div','library-cover','✧'),info=el('div','identity-detail');
   avatar.append(art);if(currentStory()?.assistant)avatar.append(el('span','identity-active-star','✦'));
   info.append(el('h3','','Assistant'),el('p','muted','Обычный разговор · без RP-промптов'),button('Открыть Assistant',guard(async()=>{
    ++token;body.replaceChildren();body.append(button('‹ Назад',guard(refresh)),el('h3','panel-section','✧ Assistant'),el('p','panel-note','Только сообщения разговора. Без персонажа, пресета, лорбуков и рекапов.'));
    const title=field(body,'Название чата','Assistant');
    body.append(button('＋ Новый чат',guard(async()=>{if(await createAssistantStory(title.value,()=>root.isConnected&&parent.closest('dialog')?.open))parent.closest('dialog')?.close()})));
    for(const s of await listAssistantStories())if(root.isConnected)body.append(button(s.title,guard(async()=>{if(await openStory(s.id,null,()=>root.isConnected&&parent.closest('dialog')?.open))parent.closest('dialog')?.close()})));
   })));card.append(avatar,info);list.append(card);
  }
  for(const item of catalog.filter(x=>mode==='gallery'?x.kind!=='lorebook':mode==='lore'?x.kind==='lorebook':x.kind===mode)){
   const card=el('article','identity-card'),info=el('div','identity-detail'),avatar=el('div','identity-avatar-wrap');if(item.portrait)avatar.append(image(item.portrait));else avatar.append(el('div','library-cover','✧'));
   if(mode==='character'&&currentStory()?.identity?.character===item.id){const mark=el('span','identity-active-star','✦');mark.title='Текущая история';mark.setAttribute('aria-label','Персонаж текущей истории');avatar.append(mark)}card.append(avatar);
   info.append(el('h3','',item.name),el('p','muted',item.kind==='character'?'Character card':item.kind==='persona'?'Persona · '+item.facets.length+' Facets':'Lorebook'),button(mode==='gallery'?'Галерея':'Открыть',guard(async()=>editor(await api('/'+item.id),mode==='gallery'))));if(mode==='persona'&&currentStory()?.identity?.persona===item.id)info.append(el('p','identity-active-label','✦ Привязана к истории'));card.append(info);list.append(card);
  }
  if(!list.children.length)list.append(el('p','panel-note','Пока нет записей.'));
 }
 function renderBinding(host,personaItem=null){
  const story=currentStory(),card=el('section',personaItem?'panel-card persona-binding':'panel-card');host.append(card);card.append(el('h3','','Привязка к истории'));
  if(!story){card.append(el('p','panel-note','Открой историю, чтобы изменить её привязку в этом разделе.'));return}
  const b=story.identity||{},personas=catalog.filter(i=>i.kind==='persona');
  card.append(el('p','muted',story.title));
  let collect;
  if(mode==='persona'&&personaItem){
   if(story.assistant){card.append(el('p','panel-note','В чате Assistant персоны не используются.'));return}
   if(b.locked&&b.persona!==personaItem.id){card.append(el('p','panel-note','Другая персона закреплена. Сними Persona Lock внутри её карточки.'));return}
   const bound=b.persona===personaItem.id;
   card.append(el('p','panel-note',bound?'Эта персона привязана к текущей истории.':'Эта персона пока не привязана к текущей истории.'));
   const per=select(card,'Персона',[['','Не выбрана'],[personaItem.id,personaItem.name]],personaItem.id);
   const facet=select(card,'Воплощение Facet',[['','Original']],''),fill=()=>{facet.replaceChildren();for(const [v,t] of [['','Original'],...(personas.find(x=>x.id===per.value)?.facets||[]).map(x=>[x.id,x.name])]){const o=el('option','',t);o.value=v;facet.append(o)}};
   fill();facet.value=bound?(b.facet||''):'';per.onchange=fill;
   const locked=checkbox(card,'Закрепить персону (Persona Lock)',bound&&b.locked);
   const lock=()=>{per.disabled=facet.disabled=locked.checked;};lock();locked.onchange=lock;
   collect=()=>({...b,persona:per.value||null,facet:facet.value||null,locked:locked.checked,unlock:b.locked&&!locked.checked});
  }else if(mode==='lore'){
   const lore=el('div','identity-options');card.append(lore);
   const books=catalog.filter(x=>x.kind==='lorebook').map(x=>[x.id,checkbox(lore,x.name,b.lorebooks?.includes(x.id))]);
   collect=()=>({...b,lorebooks:books.filter(x=>x[1].checked).map(x=>x[0])});
  }else{
   const media=el('div','identity-options');card.append(el('h3','','Визуальные референсы · локальный выбор'),media);
   const hashes=new Set([...(b.media||[]),...catalog.filter(x=>x.id===b.character||x.id===b.persona).flatMap(x=>[x.portrait,...x.gallery].filter(Boolean))]);
   const refs=[];for(const h of hashes){const wrap=el('div','identity-ref');wrap.append(image(h));refs.push([h,checkbox(wrap,'Включить в будущий запрос',b.media?.includes(h))]);media.append(wrap)}
   collect=()=>({...b,media:refs.filter(x=>x[1].checked).map(x=>x[0])});
  }
  const save=button('Сохранить привязку',guard(async()=>{save.disabled=true;try{await bindStory(story,collect());if(personaItem){host.replaceChildren();renderBinding(host,personaItem)}else await refresh();tell('Привязка сохранена для этой истории')}finally{save.disabled=false}}));
  card.append(save);
 }
 function editor(item,galleryOnly=false){
  ++token;body.replaceChildren();const draft=structuredClone(item),bar=el('div','library-bar');bar.append(button('‹ Назад',guard(refresh)));body.append(bar,el('h3','panel-section',item.name||item.payload?.data?.name||'Новая запись'));
  const hero=el('div','identity-hero');if(item.kind==='character'||item.kind==='persona')body.append(hero);
  if(item.id&&item.kind==='persona'&&!galleryOnly){const binding=el('div','persona-binding-host');body.append(binding);renderBinding(binding,item)}
  let collect;
  if(item.kind==='character'){
   const payload=draft.payload,d=payload.data||payload;
   if(!galleryOnly){
    const inputs={};for(const [k,l] of [['name','Имя персонажа'],['description','Описание'],['personality','Личность'],['scenario','Сценарий'],['first_mes','Первое сообщение'],['mes_example','Примеры диалогов'],['system_prompt','System prompt'],['post_history_instructions','Post-history instructions'],['creator_notes','Заметки автора']])inputs[k]=field(body,l,d[k]||'',k!=='name');
    const greetings=el('div','identity-options');body.append(el('h3','panel-section','Альтернативные приветствия'),greetings);const gi=[];
    function greet(v=''){gi.push(field(greetings,'Приветствие '+(gi.length+1),v,true))}
    for(const g of d.alternate_greetings||[])greet(g);body.append(button('＋ Приветствие',()=>greet()));
    collect=()=>{for(const [k,i] of Object.entries(inputs))d[k]=i.value;d.alternate_greetings=gi.map(i=>i.value).filter(x=>x.trim());return {payload}}
   }else collect=()=>({payload});
  }else if(item.kind==='persona'){
   if(!galleryOnly){
    const n=field(body,'Имя персоны',draft.name),desc=field(body,'Original · описание',draft.description,true),fs=el('div','identity-options'),editors=[];body.append(el('h3','panel-section','Facets · воплощения'),fs);
    function facet(f={id:uid(),name:'Новый вариант',description:''}){const card=el('div','panel-card');const name=field(card,'Название Facet',f.name),description=field(card,'Описание Facet',f.description,true);editors.push({id:f.id,name,description});fs.append(card)}
    for(const f of draft.facets||[])facet(f);body.append(button('＋ Facet',()=>facet()));
    collect=()=>({name:n.value,description:desc.value,facets:editors.map(f=>({id:f.id,name:f.name.value,description:f.description.value}))});
   }else collect=()=>({name:draft.name,description:draft.description,facets:draft.facets});
  }else{
   const n=field(body,'Название лорбука',draft.name),list=el('div','identity-options');body.append(list);
   const payload=draft.payload,entries=payload.entries,editors=[];
   function entry(key,data){const c=el('div','panel-card');list.append(c);const title=field(c,'Название записи',data.comment??data.name??''),keys=field(c,'Ключевые слова',(Array.isArray(data.key??data.keys)?(data.key??data.keys):[]).join(', ')),content=field(c,'Содержание записи',data.content??'',true),enabled=checkbox(c,'Активна',!(data.disable===true||data.enabled===false)),constant=checkbox(c,'Постоянная',data.constant===true);editors.push({key,data,title,keys,content,enabled,constant})}
   const pairs=Object.entries(entries),large=pairs.length>100;
   if(!large)for(const [key,data] of pairs)entry(key,data);
   else body.append(el('p','panel-note','Более 100 записей: для защиты мобильного интерфейса доступно редактирование полного JSON, а не тысяч полей одновременно.'));
   if(!large)body.append(button('＋ Запись',()=>{let k=0;while(editors.some(e=>String(e.key)===String(k)))k++;entry(String(k),{uid:k,comment:'',key:[],content:'',disable:false,constant:false})}));
   collect=()=>{const next=Array.isArray(entries)?[]:{};for(const e of editors){const v={...e.data,content:e.content.value,constant:e.constant.checked};if('keys'in v&&!('key'in v))v.keys=e.keys.value.split(',').map(s=>s.trim()).filter(Boolean);else v.key=e.keys.value.split(',').map(s=>s.trim()).filter(Boolean);if('name'in v&&!('comment'in v))v.name=e.title.value;else v.comment=e.title.value;if('enabled'in v&&!('disable'in v))v.enabled=e.enabled.checked;else v.disable=!e.enabled.checked;if(Array.isArray(next))next.push(v);else next[e.key]=v}payload.entries=next;return {name:n.value,payload}}
   const advanced=field(body,'Расширенный JSON · необязательно',large?JSON.stringify(payload,null,2):'',true);advanced.placeholder='Вставь полный JSON только для замены содержимого при сохранении';
   const oldCollect=collect;collect=()=>advanced.value.trim()?{name:n.value,payload:JSON.parse(advanced.value)}:large?{name:n.value,payload}:oldCollect();
  }
  const pics=el('div','identity-pictures');let portrait=draft.portrait||null,gallery=[...(draft.gallery||[])];body.append(el('h3','panel-section','Портрет и галерея'),pics);
  let portraitInput;
  function paint(){hero.replaceChildren();if(item.kind==='character'||item.kind==='persona'){const frame=button('',()=>portraitInput?.click());frame.className='identity-hero-frame';frame.title=portrait?'Заменить портрет':'Выбрать портрет';frame.setAttribute('aria-label',frame.title);frame.append(portrait?image(portrait):el('span','identity-hero-placeholder','✧'));hero.append(frame)}pics.replaceChildren();if(portrait){const p=el('div','identity-ref');p.append(image(portrait),button('Убрать портрет',()=>{portrait=null;paint()}));pics.append(p)}for(const h of gallery){const p=el('div','identity-ref');p.append(image(h),button('В портрет',()=>{portrait=h;paint()}),button('Убрать',()=>{gallery=gallery.filter(x=>x!==h);paint()}));pics.append(p)}}
  paint();portraitInput=fileInput(body,'Загрузить портрет','image/png,image/jpeg,image/webp',guard(async([f])=>{portrait=(await api('/asset',f,true)).hash;paint()}));
  fileInput(body,'Добавить изображения в галерею','image/png,image/jpeg,image/webp',guard(async files=>{for(const f of files){if(gallery.length>=40)break;const h=(await api('/asset',f,true)).hash;if(!gallery.includes(h))gallery.push(h)}paint()}),true);
  const save=button('Сохранить запись',guard(async()=>{save.disabled=true;try{const fields=collect();const saved=await api(item.id?'/'+item.id:'',{kind:item.kind,revision:item.revision,...fields,portrait,gallery});document.dispatchEvent(new CustomEvent('starlight:identity-saved',{detail:saved}));await refresh();tell('Запись сохранена')}finally{save.disabled=false}}));body.append(save);
  if(item.id)body.append(button('Экспорт JSON',()=>download(item.name,item.kind==='persona'?item:item.payload)));
  if(item.id&&item.kind==='character'&&!galleryOnly){
   const data=item.payload.data||item.payload,greets=[data.first_mes||'',...(data.alternate_greetings||[])].filter(x=>x.trim());
   const start=el('section','panel-card');start.append(el('h3','','Новая история с персонажем'),el('p','panel-note','Используются сохранённая карточка и выбранное приветствие. Несохранённые правки редактора не включаются.'));
   const title=field(start,'Название новой истории',item.name+' · история'),choose=select(start,'Выбор вступления',[['','Ввести вручную'],...greets.map((g,i)=>[String(i),'Приветствие '+(i+1)])],greets.length?'0':'');
   const intro=field(start,'Вступление истории',greets[0]||'',true);choose.onchange=()=>{intro.value=choose.value===''?'':greets[Number(choose.value)]};
   const make=button('Начать историю',guard(async()=>{make.disabled=true;try{const v=await createCharacterStory(item,title.value,intro.value,()=>root.isConnected&&parent.closest('dialog')?.open);if(v)parent.closest('dialog')?.close()}finally{make.disabled=false}}));make.className='arcana-primary';start.append(make);body.append(start);
  }
 }
 guard(refresh)();
}
