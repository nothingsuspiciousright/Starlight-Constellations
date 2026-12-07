import {currentStory,saveMemory} from './narrative.js';
import {observePreview} from './observatory.js';
import {auxiliaryProfiles,auxiliaryConnection} from './connections.js';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
function field(host,label,value='',type='text'){const l=el('label',type==='checkbox'?'setting-toggle':'library-field',label),i=el(type==='textarea'?'textarea':'input');if(type!=='textarea')i.type=type;if(type==='checkbox')i.checked=!!value;else i.value=value;i.setAttribute('aria-label',label);if(type==='textarea')i.rows=6;l.append(i);host.append(l);return i}
function select(host,label,options,value){const l=el('label','library-field',label),i=el('select');i.setAttribute('aria-label',label);for(const [v,t] of options){const o=el('option','',t);o.value=v;i.append(o)}i.value=value;l.append(i);host.append(l);return i}
function button(host,label,fn){const b=el('button','',label);b.type='button';b.onclick=fn;host.append(b);return b}
function section(host,title){const c=el('section','panel-card');c.append(el('h3','',title));host.append(c);return c}
function details(host,title){const d=el('details','panel-card');d.append(el('summary','',title));host.append(d);return d}
function note(host,t){host.append(el('p','panel-note',t))}
function download(data){const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download='starlight-memory.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
export function mountMemory(parent,mode){
 const root=el('div','memory-view'),status=el('p','library-status'),body=el('div','memory-body');root.append(status,body);parent.append(root);
 let story=currentStory(),busy=false,seq=0;
 if(!story||story.assistant){note(body,'Открой рабочую RP-историю. Для Assistant сюжетная память не используется.');return}
 const same=()=>root.isConnected&&currentStory()?.id===story.id;
 async function load(){const n=++seq;const r=await fetch('/api/stories/'+story.id+'/memory',{headers:{'X-Starlight-Import':'1'}});if(!r.ok)throw Error('Память · HTTP '+r.status);const data=await r.json();if(!same()||n!==seq)return;if(data.revision!==story.revision)throw Error('История изменилась. Открой панель заново.');paint(data)}
 const run=fn=>async()=>{if(busy)return;busy=true;try{await fn()}catch(e){if(root.isConnected)status.textContent=e.message}finally{busy=false}};
 const action=a=>run(async()=>{story=await saveMemory(story,a);if(!same())return;await load();status.textContent='✧ Сохранено'});
 function auxiliary(host,draft,t,kind){
  const aux=details(host,'✧ Вспомогательная модель');
  const prefKey='starlight-memory-aux:'+story.id+':'+kind;let pref={};try{pref=JSON.parse(localStorage.getItem(prefKey)||'{}')||{}}catch{}
  const profile=select(aux,'Отдельный профиль',[['','Выбери профиль'],...auxiliaryProfiles().map(p=>[p.id,p.name+' · '+p.model])],pref.profile||'');
  const context=field(aux,'Контекст вспомогательной модели',pref.context??100000,'number'),maxOutput=field(aux,'Макс. output',pref.maxOutput??8192,'number'),prompt=field(aux,'Дополнительный промпт',pref.prompt||'','textarea');
  note(aux,'Только выбранный исходный диапазон, без RP-пресета и медиа. Запрос может расходовать квоту; результат останется в редакторе до явного сохранения и применения.');
  let controller=null;
  button(aux,'Сгенерировать черновик',run(async()=>{
   const connection=auxiliaryConnection(profile.value);if(!connection)throw Error('Выбери отдельный профиль');
   if(t.value!==draft.text&&!confirm('Заменить несохранённый текст результатом генерации?'))return;
   if(!confirm('Отправить выбранный диапазон вспомогательной модели?'))return;
   const expected={...story};const options={profile:profile.value,context:Number(context.value),maxOutput:Number(maxOutput.value),prompt:prompt.value};
   try{localStorage.setItem(prefKey,JSON.stringify(options))}catch{}
   controller=new AbortController();status.textContent='✧ Генерация черновика…';
   try{const r=await fetch('/api/memory/generate',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},signal:controller.signal,body:JSON.stringify({story:expected.id,revision:expected.revision,kind,draftId:draft.id,connection,context:options.context,maxOutput:options.maxOutput,prompt:options.prompt})});const v=await r.json();if(!r.ok)throw Error(v.error||'Ошибка вспомогательной генерации');
    if(!same()||currentStory()?.revision!==expected.revision||!t.isConnected)return;
    if(v.draftId!==draft.id||v.revision!==expected.revision)throw Error('Источник изменился');
    t.value=v.text;status.textContent='✧ Результат в редакторе · '+v.model+' · сначала сохрани черновик';
   }finally{controller=null}
  }));
  button(aux,'Остановить',()=>controller?.abort());
 }
 function renderSummary(data,s){
  const settings=section(body,'✧ Summary · отдельная память истории');
  const enabled=field(settings,'Включить Summary',s.summaryEnabled,'checkbox');
  note(settings,'Summary — общая нить сюжета. Может работать вместе с Chronicle: не заменяет сообщения и не прибавляет себе экономию архива. Общий бюджет памяти задаётся в Chronicle. Старый ручной {{Summary}} из Prompt Engine нужно очистить перед включением нативного Summary.');
  button(settings,'Сохранить настройки Summary',()=>action({type:'summary-toggle',enabled:enabled.checked})());
  const c=section(body,'Новый Summary'),from=field(c,'Первое сообщение',1,'number'),to=field(c,'Последнее сообщение',Math.max(1,data.messages-s.recent),'number');
  const manual=field(c,'Текст Summary (необязательно)','','textarea');
  button(c,'Подготовить черновик Summary',()=>action({type:'summary-draft',from:Number(from.value),to:Number(to.value),title:'Summary',text:manual.value})());
  const draft=s.summaryDraft;
  if(draft){const d=section(body,'✦ Черновик Summary');note(d,'#'+draft.from+'–'+draft.to+' · без рекапа: '+draft.fallbacks);const t=field(d,'Текст черновика',draft.text,'textarea');auxiliary(d,draft,t,'summary');
   button(d,'Сохранить черновик',()=>action({type:'summary-edit',id:draft.id,text:t.value})());
   button(d,'Применить Summary',()=>{if(t.value!==draft.text){status.textContent='Сначала сохрани правки черновика';return}if(confirm('Применить этот Summary?'))action({type:'summary-apply',id:draft.id})()});
  }
  if(s.summary){const a=section(body,'Активный Summary');note(a,s.summary.text);note(a,'#'+s.summary.from+'–'+s.summary.to+' · '+s.summary.approvedAt)}
  for(const v of s.summaryVersions){const a=details(body,'Предыдущий Summary · '+v.approvedAt);note(a,v.text);button(a,'Восстановить',action({type:'summary-restore',id:v.id}))}
  button(body,'Экспорт памяти JSON',()=>download(data));
 }
 function paint(data){
  const s=data.memory;body.replaceChildren();note(body,story.title+' · '+data.messages+' сообщений · ревизия '+data.revision);if(mode==='summary'){renderSummary(data,s);return}
  const settings=section(body,'✧ Источник памяти');const source=select(settings,'Режим',[['off','Выключена'],['chronicle','Chronicle'],['palimpest','Palimpest']],s.mode),recent=field(settings,'Защищённые последние сообщения',s.recent,'number'),budget=field(settings,'Бюджет памяти (оценка)',s.budget,'number');
  note(settings,'Только один архивный источник. Нативный Summary может работать отдельно. Старый ручной Summary в Prompt Engine необходимо отключить самостоятельно, если активируется нативная память.');button(settings,'Сохранить настройки',()=>action({type:'settings',mode:source.value,recent:Number(recent.value),budget:Number(budget.value)})());
  button(settings,'Проверить бюджет и источники',run(async()=>{const r=await fetch('/api/spectrum/preview',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify({story:story.id,revision:story.revision})});const v=await r.json();if(!r.ok)throw Error(v.error||'Ошибка компиляции');if(!same())return;observePreview(v);const a=v.savings?.archive;status.textContent=(v.blocked?'⚠ Требуется проверка · ':'✧ Снимок собран · ')+(a?'Архив: '+a.covered+' сообщений · экономия ≈ '+(a.estimated??'не подтверждена')+' · пропущено '+a.skipped+' · '+a.notes.join(' '):'Память выключена')+' · '+(v.warnings??[]).join(' · ')}));
  const isBook=mode==='palimpest',create=section(body,isBook?'Palimpest · черновик':'Chronicle · новый том');
  const from=field(create,'Первое сообщение',1,'number'),to=field(create,'Последнее сообщение',Math.max(1,data.messages-s.recent),'number'),title=field(create,'Название',isBook?'Memory Book':'Том '+(s.volumes.length+1));
  note(create,'Локальная упаковка рекапов. Если рекапа нет, используется исходное сообщение. Никаких запросов к провайдеру. Черновик не применяется автоматически.');
  const manual=isBook?field(create,'Текст книги (необязательно)','', 'textarea'):null;
  button(create,'Подготовить черновик',()=>action({type:isBook?'book-draft':'volume-draft',from:Number(from.value),to:Number(to.value),title:title.value,text:manual?.value})());
  const draft=isBook?s.bookDraft:s.draft;
  if(draft){const d=section(body,'✦ Черновик · '+draft.title);note(d,'#'+draft.from+'–'+draft.to+' · без рекапа: '+draft.fallbacks);const t=field(d,'Текст черновика',draft.text,'textarea');auxiliary(d,draft,t,isBook?'palimpest':'chronicle');button(d,'Сохранить черновик',()=>action({type:isBook?'book-edit':'draft-edit',id:draft.id,text:t.value})());button(d,'Применить сохранённый черновик',()=>{if(t.value!==draft.text){status.textContent='Сначала сохрани правки черновика';return}if(confirm('Применить этот проверенный текст? Исходные сообщения не будут удалены.'))action({type:isBook?'book-apply':'volume-apply',id:draft.id})()})}
  if(isBook){if(s.book){const c=details(body,'Активная книга · '+s.book.title);note(c,s.book.text)}for(const b of s.bookVersions){const c=details(body,'Версия · '+b.title+' · '+b.approvedAt);note(c,b.text);button(c,'Восстановить версию',action({type:'book-restore',id:b.id}))}}
  else{
   const archive=section(body,'Тома · '+s.volumes.length);for(const v of s.volumes){const c=details(archive,v.title+' · #'+v.from+'–'+v.to);note(c,v.text);button(c,'Убрать из активного архива',()=>{if(confirm('Убрать том? Оригинальные сообщения сохранены.'))action({type:'volume-remove',id:v.id})()})}
   const epochs=section(body,'Эпохи · '+s.epochs.length);for(const e of s.epochs)note(epochs,e.title+' · '+e.volumes.length+' томов');if(s.volumes.length){const title=field(epochs,'Название эпохи'),choices=s.volumes.map(v=>[v.id,field(epochs,v.title,false,'checkbox')]);button(epochs,'Создать эпоху',()=>action({type:'epoch',title:title.value,volumes:choices.filter(([,i])=>i.checked).map(([id])=>id)})())}
   const evidence=section(body,'Genesis · Anima · Evidence'),kind=select(evidence,'Тип записи',[['genesis','Genesis · факт'],['anima','Anima · состояние']],'genesis'),message=field(evidence,'Номер сообщения',1,'number'),quote=field(evidence,'Точная цитата','','textarea'),fact=field(evidence,'Запись памяти','','textarea'),hidden=field(evidence,'HIDDEN · скрытый факт',false,'checkbox'),knows=field(evidence,'Кто знает (через запятую)','');
   button(evidence,'Создать кандидата',()=>action({type:'candidate',kind:kind.value,message:Number(message.value),quote:quote.value,text:fact.value,hidden:hidden.checked,knows:knows.value.split(',').map(x=>x.trim()).filter(Boolean)})());
   for(const c of s.candidates){const d=details(evidence,'Кандидат · '+c.kind+' · '+c.text.slice(0,60));note(d,c.text);note(d,'Evidence: '+c.quote);if(c.hidden)note(d,'HIDDEN · '+(c.knows.join(', ')||'NOBODY'));button(d,'Подтвердить',action({type:'approve',id:c.id}));button(d,'Отклонить',action({type:'reject',id:c.id}))}
   for(const c of s.facts){const d=details(evidence,'✦ '+c.kind+' · '+c.text.slice(0,60));note(d,c.text);note(d,'Evidence: '+c.quote);if(c.hidden)note(d,'HIDDEN · '+(c.knows.join(', ')||'NOBODY'));button(d,'Убрать запись',()=>{if(confirm('Убрать утверждённую запись?'))action({type:'fact-remove',id:c.id})()})}
   const entities=section(body,'Реестр имён · EN / RU');for(const e of s.entities)note(entities,e.en+' · '+e.ru+' · '+e.id.slice(0,8));const en=field(entities,'Имя EN'),ru=field(entities,'Имя RU'),ae=field(entities,'Aliases EN'),ar=field(entities,'Aliases RU');button(entities,'Добавить отдельную сущность',()=>action({type:'entity',en:en.value,ru:ru.value,aliases_en:ae.value.split(',').map(x=>x.trim()).filter(Boolean),aliases_ru:ar.value.split(',').map(x=>x.trim()).filter(Boolean)})());
  }
  button(body,'Экспорт памяти JSON',()=>download(data));
 }
 run(load)();
}
