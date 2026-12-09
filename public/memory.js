import {panelPaint} from './loading.js';
import {currentStory,saveMemory,adoptMemoryRevision} from './narrative.js';
import {mountLinguisticInstall} from './linguistic-install.js';
import {observePreview} from './observatory.js';
import {auxiliaryProfiles,auxiliaryConnection,chronicleConnection,CURRENT_AUX_PROFILE,selectedConnection} from './connections.js';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
function field(host,label,value='',type='text'){const l=el('label',type==='checkbox'?'setting-toggle':'library-field',label),i=el(type==='textarea'?'textarea':'input');if(type!=='textarea')i.type=type;if(type==='checkbox')i.checked=!!value;else i.value=value;i.setAttribute('aria-label',label);if(type==='textarea')i.rows=6;l.append(i);host.append(l);return i}
function select(host,label,options,value){const l=el('label','library-field',label),i=el('select');i.setAttribute('aria-label',label);for(const [v,t] of options){const o=el('option','',t);o.value=v;i.append(o)}i.value=value;l.append(i);host.append(l);return i}
function button(host,label,fn){const b=el('button','',label);b.type='button';b.onclick=fn;host.append(b);return b}
function section(host,title){const c=el('section','panel-card');c.append(el('h3','',title));host.append(c);return c}
function details(host,title){const d=el('details','panel-card');d.append(el('summary','',title));host.append(d);return d}
function note(host,t){host.append(el('p','panel-note',t))}
function lazyNote(host,t){let loaded=false;const render=()=>{if(!loaded&&host.open){loaded=true;note(host,t);host.removeEventListener('toggle',render)}};host.addEventListener('toggle',render);render()}
function download(data){const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download='starlight-memory.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
export function mountMemory(parent,mode){
 const root=el('div','memory-view'+(mode==='memory'?' chronicle-native':'')),status=el('p','library-status'),body=el('div','memory-body');root.append(status,body);parent.append(root);
 let story=currentStory(),busy=false,seq=0,streamController=null,disposed=false,pendingChronicleEdits=null;
 if(!story||story.assistant){note(body,'Открой рабочую RP-историю. Для Assistant сюжетная память не используется.');return}
 const same=()=>!disposed&&root.isConnected&&currentStory()?.id===story.id;
 const dialog=parent.closest('dialog'),observer=new MutationObserver(()=>{if(!root.isConnected||dialog&&!dialog.open){disposed=true;seq++;streamController?.abort();observer.disconnect()}});observer.observe(parent,{childList:true});if(dialog)observer.observe(dialog,{attributes:true,attributeFilter:['open']});
 async function load(){
  const n=++seq,headers={'X-Starlight-Import':'1'};
  const r=await fetch('/api/stories/'+story.id+'/memory',{headers});if(!r.ok)throw Error('Память · HTTP '+r.status);const data=await r.json();
  let jobState=null;if(mode==='memory'){try{const j=await fetch('/api/chronicle?story='+story.id,{headers});if(!j.ok)throw Error('Checkpoint · HTTP '+j.status);jobState=await j.json()}catch(e){jobState={error:e.message}}}
  if(!same()||n!==seq)return;if(data.revision!==story.revision||jobState?.revision!==undefined&&jobState.revision!==story.revision)throw Error('История изменилась. Открой панель заново.');const finish=panelPaint(body);paint(data,jobState);finish()
 }
 const run=fn=>async()=>{if(busy||!same())return;busy=true;try{await fn()}catch(e){if(same())status.textContent=e.name==='AbortError'?'Запрос остановлен':e.message}finally{busy=false}};
 const action=a=>run(async()=>{story=await saveMemory(story,a);if(!same())return;await load();status.textContent='✧ Сохранено'});
 function auxiliary(host,draft,t,kind){
  const aux=details(host,'✧ Вспомогательная модель');
  const prefKey='starlight-memory-aux:'+story.id+':'+kind;let pref={};try{pref=JSON.parse(localStorage.getItem(prefKey)||'{}')||{}}catch{}
  const profile=select(aux,'Отдельный профиль',[['','Выбери профиль'],...auxiliaryProfiles().map(p=>[p.id,p.name+' · '+p.model])],pref.profile||'');
  const context=field(aux,'Контекст вспомогательной модели',pref.context??100000,'number'),maxOutput=field(aux,'Макс. output',pref.maxOutput??8192,'number'),prompt=field(aux,'Дополнительный промпт',pref.prompt||'','textarea');
  note(aux,'Только выбранный исходный диапазон, без RP-пресета и медиа. Запрос может расходовать квоту; результат останется в редакторе до явного сохранения и применения.');
  
  button(aux,'Сгенерировать черновик',run(async()=>{
   const connection=auxiliaryConnection(profile.value);if(!connection)throw Error('Выбери отдельный профиль');
   if(t.value!==draft.text&&!confirm('Заменить несохранённый текст результатом генерации?'))return;
   if(!confirm('Отправить выбранный диапазон вспомогательной модели?'))return;
   const expected={...story};const options={profile:profile.value,context:Number(context.value),maxOutput:Number(maxOutput.value),prompt:prompt.value};
   try{localStorage.setItem(prefKey,JSON.stringify(options))}catch{}
   streamController=new AbortController();const controller=streamController;status.textContent='✧ Генерация черновика…';
   try{const r=await fetch('/api/memory/generate',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},signal:controller.signal,body:JSON.stringify({story:expected.id,revision:expected.revision,kind,draftId:draft.id,connection,context:options.context,maxOutput:options.maxOutput,prompt:options.prompt})});const v=await r.json();if(!r.ok)throw Error(v.error||'Ошибка вспомогательной генерации');
    if(!same()||currentStory()?.revision!==expected.revision||!t.isConnected)return;
    if(v.draftId!==draft.id||v.revision!==expected.revision)throw Error('Источник изменился');
    t.value=v.text;status.textContent='✧ Результат в редакторе · '+v.model+' · сначала сохрани черновик';
   }finally{if(streamController===controller)streamController=null}
  }));
  button(aux,'Остановить',()=>streamController?.abort());
 }
 function chronicleProfile(host,saved=null){
  const prefKey='starlight-memory-aux:'+story.id+':chronicle';let pref={};try{pref=JSON.parse(localStorage.getItem(prefKey)||'{}')||{}}catch{}
  if(saved)pref=saved;
  const options=[['','Select profile'],[CURRENT_AUX_PROFILE,'Use current settings'],...auxiliaryProfiles().map(p=>[p.id,p.name+' · '+p.model])];if(pref.profile&&!options.some(([id])=>id===pref.profile))options.push([pref.profile,'Missing profile · choose a saved connection']);
  const profile=select(host,'Auxiliary API profile',options,pref.profile||'');
  const activeNote=el('p','panel-note');host.append(activeNote);
  function updateActive(){const p=selectedConnection(story.id);activeNote.hidden=profile.value!==CURRENT_AUX_PROFILE;activeNote.textContent=p?'Current RP connection · '+p.name+' · '+p.model:'No active RP API connection · select a connection before generating'}
  profile.addEventListener('change',updateActive);updateActive();
  const maxOutput=field(host,'Max output tokens',pref.maxOutput??8192,'number');maxOutput.min=256;maxOutput.max=32000;
  const advanced=details(host,'Advanced API settings'),context=field(advanced,'Context limit',pref.context??100000,'number'),prompt=field(advanced,'Additional prompt',pref.prompt||'','textarea');context.min=4096;context.max=200000;
  const collect=()=>({profile:profile.value,context:Number(context.value),maxOutput:Number(maxOutput.value),prompt:prompt.value});
  const savePrefs=()=>{if(!saved)localStorage.setItem(prefKey,JSON.stringify(collect()))};
  return {profile,context,maxOutput,prompt,savePrefs,collect};
 }
 function chronicleGenerator(host,draft,t,jobState,shared=null,kind='chronicle'){
  const aux=details(host,kind==='epoch'?'✧ Epoch Distillation · API / Continue':'✧ Вспомогательная модель · потоковый черновик');let job=jobState?.job??null;aux.open=!!job;
  if(jobState?.error){note(aux,jobState.error);button(aux,'Проверить снова',run(load));return}
  const {profile,context,maxOutput,prompt,savePrefs}=shared??chronicleProfile(aux);
  note(aux,'Независимый запрос без RP-пресета и медиа. При стриминге checkpoint сохраняется примерно каждые 12 секунд поступления текста. Continue использует тот же источник и промпт, провайдера можно сменить. Активный архив не меняется.');
  const result=field(aux,'Результат генерации',job?.text??'','textarea'),meta=el('p','panel-note');aux.append(meta);
  const local=()=>!t||t.value===draft.text;
  async function jobAction(op,extra={}){if(!job)throw Error('Нет сохранённой генерации');const r=await fetch('/api/chronicle',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify({op,story:story.id,revision:story.revision,jobId:job.id,...extra})});const v=await r.json();if(!r.ok)throw Error(v.error||'Ошибка Chronicle');return v}
  function show(v){job=v;result.value=v?.text??'';meta.textContent=v?'#'+v.from+'–'+v.to+' · '+(v.orphan?'⚠ исходный черновик изменён · ': '')+(v.finish??v.status)+' · '+v.text.length+' символов': 'Готово к отдельному запросу';result.readOnly=!!streamController;}
  const generate=op=>run(async()=>{
   if(!local())throw Error('Сначала сохрани правки локального черновика');
   if(!draft||job?.orphan)throw Error('Исходный черновик недоступен');
   const connection=chronicleConnection(profile.value,story.id);if(!connection)throw Error(profile.value===CURRENT_AUX_PROFILE?'Нет активного API-подключения истории. Выбери подключение.':'Выбери отдельный профиль');
   if(op==='resume'&&job&&result.value!==job.text){const r=await jobAction('edit',{text:result.value});job=r.job}
   if(!confirm('Отправить отдельный запрос Chronicle модели '+connection.model+'?'))return;
   savePrefs();const expected={...story};streamController=new AbortController();result.readOnly=true;stop.hidden=false;status.textContent='✧ Генерация тома…';
   try{
    const r=await fetch('/api/chronicle',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},signal:streamController.signal,body:JSON.stringify({op,kind,story:expected.id,revision:expected.revision,draftId:draft.id,jobId:job?.id,connection,context:Number(context.value),maxOutput:Number(maxOutput.value),prompt:prompt.value})});
    if(!r.ok){const v=await r.json();throw Error(v.error||'Ошибка Chronicle')}
    const reader=r.body.getReader(),decoder=new TextDecoder();let buffer='',error=null,saved=false;
    try{for(;;){const {value,done}=await reader.read();buffer+=done?decoder.decode():decoder.decode(value,{stream:true});let i;while((i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i);buffer=buffer.slice(i+1);if(!line)continue;const e=JSON.parse(line);
     if(!same()||currentStory()?.revision!==expected.revision){streamController.abort();return}
     if(e.type==='job'||e.type==='saved'){show(e.job);if(e.type==='saved')saved=true}else if(e.type==='text'){result.value=e.text;meta.textContent='✧ Получено '+e.text.length+' символов'}else if(e.type==='error')error=e.message;
    }if(done)break}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
    if(error)throw Error(error);status.textContent=saved?'✧ Генерация сохранена · проверь и сохрани в том':'Поток закрыт · проверь checkpoint';
   }finally{streamController=null;result.readOnly=false;stop.hidden=true;if(same()&&currentStory()?.revision===expected.revision&&(!dialog||dialog.open)){try{await load()}catch{}}}
  });
  const start=button(aux,'Сгенерировать черновик',generate('start')),resume=button(aux,'Continue from cutoff',generate('resume')),stop=button(aux,'Stop & keep draft',()=>streamController?.abort());stop.hidden=true;
  const edit=button(aux,'Сохранить правки результата',run(async()=>{show((await jobAction('edit',{text:result.value})).job);status.textContent='✧ Checkpoint сохранён'}));
  const commit=button(aux,'Сохранить результат в черновик тома',run(async()=>{
   if(!local())throw Error('Сначала сохрани правки локального черновика');
   if(result.value!==job?.text){show((await jobAction('edit',{text:result.value})).job)}
   if(!confirm('Заменить текст локального черновика? Активный архив не изменится.'))return;
   const expected={...story},r=await jobAction('commit');story=await adoptMemoryRevision(expected,r.revision);if(same()){await load();status.textContent='✧ Сохранено в черновик тома · осталось проверить и применить'}
  }));
  const exportBtn=button(aux,'Экспорт результата',()=>download({story:story.id,job:{...job,text:result.value}}));
  const discard=button(aux,'Закрыть сохранённую генерацию',run(async()=>{if(!confirm('Удалить этот checkpoint? Существующий черновик тома и архив останутся.'))return;await jobAction('discard');await load()}));
  start.disabled=!!job||!draft||!!jobState?.busy;resume.disabled=!job||job.orphan||!draft||!!jobState?.busy;edit.disabled=!job||!!jobState?.busy;commit.disabled=!job||job.orphan||!!jobState?.busy;discard.disabled=!job||!!jobState?.busy;exportBtn.disabled=!job;
  if(jobState?.busy)button(aux,'Обновить статус',run(load));show(job);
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
 function paint(data,jobState){
  const s=data.memory;body.replaceChildren();note(body,story.title+' · '+data.messages+' сообщений · ревизия '+data.revision);if(mode==='summary'){renderSummary(data,s);return}
  if(data.migrationMemory){const m=data.migrationMemory,d=details(body,'✧ Migration · '+(m.state==='review'?'память восстановлена':'память отложена'));note(d,'Тома: '+(m.imported??0)+' · пропущено: '+(m.skipped??0)+' · кандидаты Evidence: '+(m.evidenceCandidates??0));note(d,'Эпохи: '+(m.epochsImported??0)+' · пропущено: '+(m.epochsSkipped??0));note(d,m.reason);for(const v of m.volumeIssues??[])note(d,'Том #'+(v.from??'?')+'–'+(v.to??'?')+' · '+v.reason);for(const e of m.epochIssues??[])note(d,'Эпоха #'+e.index+' · '+e.reason);if(m.evidenceDeferred)note(d,'Не преобразовано: '+Object.entries(m.evidenceDeferred).map(([k,v])=>k+' '+v).join(' · '));note(d,'Исходный экспорт сохранён. Проверь память перед включением.');}
  const isBook=mode==='palimpest';let shared=null,settings;
  if(isBook){
   settings=section(body,'✧ Источник памяти');const source=select(settings,'Режим',[['off','Выключена'],['chronicle','Chronicle'],['palimpest','Palimpest']],s.mode),recent=field(settings,'Защищённые последние сообщения',s.recent,'number'),budget=field(settings,'Бюджет памяти (оценка)',s.budget,'number');
   button(settings,'Сохранить настройки',()=>action({type:'settings',mode:source.value,recent:Number(recent.value),budget:Number(budget.value)})());
  }else{
   settings=section(body,'✧ Sola Chronicle');settings.classList.add('chronicle-dashboard');
   const cfg=s.chronicleConfig??{},enabled=field(settings,'Enable for this chat',s.mode==='chronicle','checkbox');
   note(settings,'Activation is saved immediately for this chat. Original messages and Regex are never edited.');
   const recaps=field(settings,'Recaps per volume',cfg.recapsPerVolume??20,'number'),recent=field(settings,'Keep recent messages (total)',s.recent,'number');recaps.min=1;recaps.max=200;recent.min=1;recent.max=1000;
   shared=chronicleProfile(settings,s.chronicleAux??null);
   const settingsScope=data.chronicleSettings??{scope:'legacy',revision:0,settings:null};
   const scopeLabel=el('p','chronicle-status',settingsScope.scope==='shared'?'✧ Shared settings · inherited by all chats unless overridden':settingsScope.scope==='local'?'✧ This chat uses a local override':'✧ No shared settings yet · save once for all chats');settings.append(scopeLabel);
   const auto=field(settings,'Prepare new chronicle automatically',cfg.autoPrepare===true,'checkbox');
   note(settings,'Saved immediately in the current settings scope. Shared changes require confirmation. Local preparation only; API generation and approval always require an explicit action.');
   const p=s.chronicleStatus,notice=el('div','chronicle-status');settings.append(notice);
   let label='Check the available source messages.';
   if(s.mode!=='chronicle')label='Chronicle is disabled.';else if(p?.state==='stale-draft')label='⚠ Draft source changed · export or copy the text, then discard or undo the story change.';else if(s.draft)label='✦ Draft ready · #'+s.draft.from+'–'+s.draft.to;else if(p?.state==='waiting')label='Waiting for '+Math.max(0,p.target-p.count)+' more eligible recap(s) · '+p.count+'/'+p.target+' ready · '+p.protected+' recent messages protected.';else if(p?.state==='stale')label='⚠ '+p.stale+' volume(s) with changed source. Review or remove before continuing.';else if(p?.state==='paused')label='Preparation paused · Ask again to resume.';else if(p?.state==='error'||p?.state==='limit')label='⚠ '+(p.message??'Source or volume limit reached.');
   notice.textContent=label;
   const tools=el('div','chronicle-actions');settings.append(tools);
   button(tools,'Create draft',action({type:'chronicle-prepare'})).disabled=s.mode!=='chronicle'||!!s.draft;
   button(tools,'Ask again',action({type:'chronicle-prepare'})).disabled=s.mode!=='chronicle'||!!s.draft;
   button(tools,'Cancel API',()=>streamController?.abort());
   const foundation=details(settings,'✧ Memory Foundation'),budget=field(foundation,'Memory budget (estimated)',s.budget,'number'),reserve=field(foundation,'Other-context reserve',cfg.reservePercent??0,'range');reserve.min=0;reserve.max=90;reserve.step=1;
   const reserveLabel=el('p','chronicle-reserve');foundation.append(reserveLabel);const paintReserve=()=>{reserveLabel.textContent=Number(reserve.value)===0?'Reserve disabled':'Other-context reserve '+reserve.value+'% · remaining for memory and other fixed inputs up to '+(100-Number(reserve.value))+'%'};reserve.oninput=paintReserve;paintReserve();
   note(foundation,'Reserve applies to available input after output reserve. No approved memory is silently truncated.');
   const eternal=details(settings,'✧ Eternal Memory'),autoEpoch=field(eternal,'Automatically group approved volumes into epochs',cfg.autoEpoch===true,'checkbox'),perEpoch=field(eternal,'Volumes per epoch',cfg.volumesPerEpoch??5,'number');perEpoch.min=2;perEpoch.max=100;
   note(eternal,'Epochs can be distilled via the auxiliary model. Only approved syntheses replace full volumes; originals stay on disk. Marked-secret or overlapping epochs remain full.');
   const epochEnabled=field(eternal,'Enable Epoch Distillation for this chat',s.epochConfig?.enabled===true,'checkbox'),epochTarget=field(eternal,'Compression target (%)',s.epochConfig?.target??40,'number');epochTarget.min=10;epochTarget.max=75;
   button(eternal,'Save Epoch Distillation settings',()=>action({type:'stable-epoch-config',enabled:epochEnabled.checked,target:Number(epochTarget.value)})());
   const stable=field(eternal,'Enable Stable Memory & Deep Archive for this chat',s.stableConfig?.enabled??false,'checkbox'),recallBudget=field(eternal,'Deep Archive recall budget',s.stableConfig?.recallBudget??4000,'number'),maxRecall=field(eternal,'Maximum recalled volumes',s.stableConfig?.maxRecall??3,'number');recallBudget.min=0;recallBudget.max=32000;maxRecall.min=0;maxRecall.max=12;
   button(eternal,'Save Stable Memory activation',()=>action({type:'stable-config',enabled:stable.checked,recallBudget:s.stableConfig?.recallBudget??4000,maxRecall:s.stableConfig?.maxRecall??3})());
   note(eternal,'Recall limits are saved with Save for all chats or Save for this chat only. Activation remains per story.');
   note(eternal,'Local bilingual word/concept and unique name matching. Optional private Linguistica pack adds morphology and sense-aware search; absent/unavailable pack falls back to baseline. No embeddings or paid requests. Optional recall never displaces allocated history. Marked secret volumes remain full. Turning this on also enables source-bound branch inheritance.');
   button(eternal,'Inspect current recall',run(async()=>{const r=await fetch('/api/spectrum/preview',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify({story:story.id,revision:story.revision})});const v=await r.json();if(!r.ok)throw Error(v.error||'Preview failed');const d=v.memory?.stable;status.textContent=d?'Epochs: '+(d.epochs??0)+' · epoch savings ≈ '+(d.epochSavings??0)+' · Stable: '+d.stable+' · full: '+d.full+' · protected: '+d.protectedFull+' · recalled: '+(d.included??0)+' · Linguistica: '+(d.linguistic?.state??'not requested')+' · '+d.recall.map(x=>x.volume.slice(0,8)+': '+x.status+' ('+x.score+')').join(' · '):'No Stable Memory projection'}));
   mountLinguisticInstall(eternal);
   const nav=details(eternal,'✧ Semantic Navigator'),navQuery=field(nav,'Search memory by meaning','','textarea'),navScope=select(nav,'Narrative scope',[['all','All scopes'],['current','Current timeline'],['flashback','Flashback'],['dream','Dream'],['meanwhile','Meanwhile'],['interlude','Interlude'],['alternate','Alternate'],['unknown','Unclassified volume excerpts']],'all');
   navQuery.rows=2;navQuery.maxLength=4000;navQuery.placeholder='A familiar gesture, a lost object, a promise…';
   note(nav,'Local read-only search of approved facts and source-validated volumes. A → B: trust searches explicitly reviewed relationship direction or matching reviewed emotional search hints, with unique confirmed names. Unclassified excerpts are not assumed to be current events. HIDDEN results are author-only; no NPC knowledge is granted.');
   const navResults=el('div','navigator-results');nav.append(navResults);
   const search=button(nav,'Find associated events',run(async()=>{
    if(!navQuery.value.trim())throw Error('Enter a memory query');const expected={...story};navResults.replaceChildren();note(navResults,'Searching local memory…');
    const r=await fetch('/api/spectrum/preview',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify({story:expected.id,revision:expected.revision,navigatorQuery:navQuery.value,navigatorScope:navScope.value})});const v=await r.json();if(!r.ok)throw Error(v.error||'Navigator failed');if(!same()||!navResults.isConnected||currentStory()?.revision!==expected.revision)return;
    const d=v.navigator;if(!d)throw Error('Navigator unavailable');navResults.replaceChildren();note(navResults,(d.hits?.length??0)+' matches · '+(d.scanned??0)+' records searched · '+(d.mnemonicMatches??0)+' mnemonic matches · '+(d.linguistic?.state??'core only')+(d.partial?' · bounded shortlist / partial search':'')+(d.archiveIssues?.length?' · '+d.archiveIssues.length+' invalid or protected volumes omitted':''));
    if(d.blocked)note(navResults,(d.notes??[]).join(' · '));if(d.direction==='ambiguous or unknown identity')note(navResults,'Direction not resolved: use unique, confirmed names.');
    const cards=new Map(),hits=d.hits??[];
    function go(number){if(!same()||currentStory()?.revision!==expected.revision){status.textContent='Story changed; repeat search';return}const n=document.getElementById('number'),j=document.getElementById('jump');if(!n||!j||j.disabled)return;n.value=String(number);dialog?.close();j.click()}
    for(const h of hits){
     const card=el('article','navigator-hit panel-card');cards.set(h.id,card);const range='#'+h.from+(h.to!==h.from?'–'+h.to:'');
     card.append(el('div','navigator-hit-label',(h.kind==='fact'?'VERIFIED RECORD':'VOLUME EXCERPT')+' · '+range+' · '+h.scope+' · '+h.score));
     if(h.hidden)note(card,'HIDDEN · KNOWS: '+(h.knows.join(', ')||'NOBODY'));else if(h.kind==='passage')note(card,'Knowledge permissions and timeline unclassified · excerpt only');
     if(h.title)card.append(el('strong','',h.title));
     card.append(el('p','navigator-hit-text',h.text));const why=details(card,'Why this matched');for(const reason of h.reasons)note(why,reason);
     if(h.quote){const proof=details(card,'Exact source quotations · '+(h.proof?.length||1));for(const p of h.proof?.length?h.proof:[{number:h.from,quote:h.quote}]){note(proof,'#'+p.number);proof.append(el('p','navigator-hit-text',p.quote));button(proof,'Go to #'+p.number,()=>go(p.number))}}
     for(const link of h.relations??[])note(why,'Reviewed record link: '+link.kind+' · '+link.from.slice(0,8)+' → '+link.to.slice(0,8)+' · evidence '+link.evidence.slice(0,8));
     button(card,h.kind==='fact'?'Go to source message':'Go to volume source range',()=>go(h.from));
    }
    for(const g of d.hierarchy?.groups??[]){const epoch=details(navResults,'✧ '+g.title+' · '+g.volumes.reduce((n,v)=>n+v.hits.length,0));epoch.open=true;for(const v of g.volumes){const volume=details(epoch,v.title+(v.from?' · #'+v.from+'–'+v.to:'')+' · '+v.hits.length);volume.open=true;for(const id of v.hits){const c=cards.get(id);if(c){volume.append(c);cards.delete(id)}}}}
    for(const c of cards.values())navResults.append(c);
    if(d.hierarchy?.issues?.length)note(navResults,'Ambiguous epoch membership · '+d.hierarchy.issues.length+' volumes shown without epoch grouping');
   }));nav.insertBefore(search,navResults);navQuery.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();search.click()}});
   const collectSettings=()=>({recallBudget:Number(recallBudget.value),maxRecall:Number(maxRecall.value),recent:Number(recent.value),budget:Number(budget.value),autoPrepare:auto.checked,recapsPerVolume:Number(recaps.value),autoEpoch:autoEpoch.checked,volumesPerEpoch:Number(perEpoch.value),reservePercent:Number(reserve.value),...shared.collect()});
   const saveShared=run(async()=>{
    if(!confirm('Save these settings for all existing and future chats without a local override? Chronicle enable switches and stored memory remain independent. A larger protected tail can temporarily invalidate an archive.'))return;
    const r=await fetch('/api/chronicle/settings',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify({revision:settingsScope.revision,settings:collectSettings()})});const v=await r.json();if(!r.ok)throw Error(v.error||'Shared settings save failed');
    try{story=await saveMemory(story,{type:'chronicle-scope',scope:'shared',enabled:enabled.checked})}catch(e){throw Error('Shared settings saved; current chat activation/scope not saved: '+e.message)}
    if(same()){await load();status.textContent='✧ Shared settings saved · all inheriting chats updated'}
   });
   const saveLocal=run(async()=>{
    story=await saveMemory(story,{type:'chronicle-scope',scope:'local',enabled:enabled.checked,settings:collectSettings()});if(same()){await load();status.textContent='✧ Local override saved'}
   });
   const useShared=run(async()=>{
    if(!confirm('Remove the local override and use shared settings? Stored memory stays intact.'))return;
    story=await saveMemory(story,{type:'chronicle-scope',scope:'shared',enabled:enabled.checked});if(same()){await load();status.textContent='✧ Shared settings inherited'}
   });
   // Preserve unrelated, unsaved form edits when a switch refreshes the dashboard.
   const editFields=[recaps,recent,shared.profile,shared.maxOutput,shared.context,shared.prompt,budget,reserve,autoEpoch,perEpoch,recallBudget,maxRecall];
   const readField=i=>i.type==='checkbox'?i.checked:i.value;
   const editBaseline=editFields.map(readField);
   if(pendingChronicleEdits){
    for(const [index,value] of pendingChronicleEdits){const i=editFields[index];if(i.type==='checkbox')i.checked=value;else i.value=value;i.dispatchEvent(new Event('input'));i.dispatchEvent(new Event('change'))}
    pendingChronicleEdits=null;
   }
   const snapshotEdits=()=>editFields.flatMap((i,index)=>readField(i)!==editBaseline[index]?[[index,readField(i)]]:[]);
   const saveToggle=(input,previous,persist)=>()=>{
    const desired=input.checked;
    if(busy||!same()){input.checked=previous;return}
    if(desired===previous)return;
    const savedNotice=notice.textContent;let committed=false;
    return run(async()=>{
     enabled.disabled=auto.disabled=true;
     status.textContent='✧ Saving Chronicle settings…';notice.textContent='Saving…';
     try{
      // Never save stale form settings into a newer story revision.
      if(currentStory()?.revision!==story.revision)throw Error('История изменилась. Открой панель заново.');
      const message=await persist(desired,()=>{committed=true});
      if(!committed){input.checked=previous;notice.textContent=savedNotice;status.textContent='Изменение отменено';return}
      if(same()){
       pendingChronicleEdits=snapshotEdits();
       await load();
       status.textContent=message;
      }
     }catch(e){
      pendingChronicleEdits=null;
      if(!committed){input.checked=previous;notice.textContent=savedNotice;throw e}
      notice.textContent='Settings saved · reopen this panel to refresh.';
      throw Error('Настройки сохранены, но статус не обновлён: '+e.message);
     }finally{enabled.disabled=auto.disabled=false}
    })();
   };
   enabled.onchange=saveToggle(enabled,s.mode==='chronicle',async(desired,committed)=>{
    story=await saveMemory(story,{type:'chronicle-enable',enabled:desired});committed();
    return desired?'✧ Chronicle enabled for this chat':'✧ Chronicle disabled for this chat';
   });
   auto.onchange=saveToggle(auto,cfg.autoPrepare===true,async(desired,committed)=>{
    if(settingsScope.scope==='shared'){
     if(!confirm('Change automatic preparation for all chats inheriting shared Chronicle settings?'))return;
     const r=await fetch('/api/chronicle/settings',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify({revision:settingsScope.revision,settings:{...settingsScope.settings,autoPrepare:desired}})});
     const v=await r.json();if(!r.ok)throw Error(v.error||'Shared settings save failed');committed();
     if(same())story=await saveMemory(story,{type:'chronicle-enable',enabled:s.mode==='chronicle'});
    }else{
     story=await saveMemory(story,{type:'chronicle-config',autoPrepare:desired,recapsPerVolume:cfg.recapsPerVolume??20,autoEpoch:cfg.autoEpoch===true,volumesPerEpoch:cfg.volumesPerEpoch??5,reservePercent:cfg.reservePercent??0});committed();
    }
    return desired?'✧ Automatic Chronicle preparation enabled':'✧ Automatic Chronicle preparation disabled';
   });
   button(settings,'Save for all chats',saveShared);
   const overrides=details(settings,'✧ Per-chat settings');button(overrides,'Save for this chat only',saveLocal);const inherit=button(overrides,'Use shared settings',useShared);inherit.disabled=!settingsScope.settings;
   note(overrides,'Chat activation is saved by its switch. Shared settings do not turn Chronicle on in another chat. Local overrides take priority. API keys are never copied.');
  }
  button(settings,'Проверить бюджет и источники',run(async()=>{const r=await fetch('/api/spectrum/preview',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify({story:story.id,revision:story.revision})});const v=await r.json();if(!r.ok)throw Error(v.error||'Ошибка компиляции');if(!same())return;observePreview(v);const a=v.savings?.archive;status.textContent=(v.blocked?'⚠ Требуется проверка · ':'✧ Снимок собран · ')+(a?'Архив: '+a.covered+' сообщений · экономия ≈ '+(a.estimated??'не подтверждена')+' · пропущено '+a.skipped+' · '+a.notes.join(' '):'Память выключена')+' · '+(v.warnings??[]).join(' · ')}));
  const create=isBook?section(body,'Palimpest · черновик'):details(body,'✧ Manual source range · Create draft');
  const from=field(create,'Первое сообщение',1,'number'),to=field(create,'Последнее сообщение',Math.max(1,data.messages-s.recent),'number'),title=field(create,'Название',isBook?'Memory Book':'Том '+(s.volumes.length+1));
  note(create,'Локальная упаковка рекапов. Если рекапа нет, используется исходное сообщение. Никаких запросов к провайдеру. Черновик не применяется автоматически.');
  const manual=isBook?field(create,'Текст книги (необязательно)','', 'textarea'):null;
  button(create,'Подготовить черновик',()=>action({type:isBook?'book-draft':'volume-draft',from:Number(from.value),to:Number(to.value),title:title.value,text:manual?.value})()).disabled=!isBook&&!!s.draft;
  const draft=isBook?s.bookDraft:s.draft;
  if(draft){const d=section(body,'✦ Черновик · '+draft.title);note(d,'#'+draft.from+'–'+draft.to+' · без рекапа: '+draft.fallbacks);const t=field(d,'Текст черновика',draft.text,'textarea');if(isBook)auxiliary(d,draft,t,'palimpest');else if(s.chronicleStatus?.state==='stale-draft')note(d,'⚠ Источник изменился. Текст сохранён, но генерация и применение недоступны до восстановления исходника.');else chronicleGenerator(d,draft,t,jobState?.job?.kind==='epoch'?{...jobState,job:null,busy:true}:jobState,shared);button(d,'Сохранить черновик',()=>action({type:isBook?'book-edit':'draft-edit',id:draft.id,text:t.value})());const applyDraft=button(d,'Применить сохранённый черновик',()=>{if(t.value!==draft.text){status.textContent='Сначала сохрани правки черновика';return}if(!isBook&&jobState?.job?.draftId===draft.id){status.textContent='Сначала сохрани или закрой генерацию тома';return}if(draft.finish&&!['stop','STOP','end_turn','stop_sequence','done'].includes(draft.finish)&&!confirm('Генерация могла быть неполной. Продолжить применение?'))return;if(confirm('Применить этот проверенный текст? Исходные сообщения не будут удалены.'))action({type:isBook?'book-apply':'volume-apply',id:draft.id})()});applyDraft.disabled=!isBook&&s.chronicleStatus?.state==='stale-draft';if(!isBook)button(d,'Закрыть черновик',()=>{if(confirm('Закрыть черновик и приостановить автоматическую подготовку?'))action({type:'volume-discard',id:draft.id})()})}
  if(!isBook&&jobState?.job&&jobState.job.kind!=='epoch'&&!draft)chronicleGenerator(body,null,null,jobState,shared);
  if(isBook){if(s.book){const c=details(body,'Активная книга · '+s.book.title);note(c,s.book.text)}for(const b of s.bookVersions){const c=details(body,'Версия · '+b.title+' · '+b.approvedAt);note(c,b.text);button(c,'Восстановить версию',action({type:'book-restore',id:b.id}))}}
  else{
   const archive=section(body,'✧ Chronicle volumes · '+s.volumes.length);for(const v of s.volumes){const c=details(archive,v.title+' · #'+v.from+'–'+v.to);lazyNote(c,v.text);const capsule=s.capsules?.find(x=>x.volume===v.id),edit=details(c,'✧ Stable backbone · '+(capsule?'reviewed':'full volume retained')),backbone=field(edit,'Reviewed narrative backbone',capsule?.text??'','textarea'),pins=field(edit,'Protected exact excerpts (one per line)',capsule?.pins?.join('\n')??'','textarea');note(edit,'Keep all milestones, unresolved obligations, knowledge limits and causal context. Marked-secret volumes cannot be compacted. Exact excerpts must occur in the full volume.');button(edit,'Approve backbone',()=>{if(confirm('I reviewed the full volume and the backbone preserves essential facts and secrets. Full volume remains in archive.'))action({type:'stable-capsule',volume:v.id,signature:data.volumeSignatures?.[v.id],text:backbone.value,pins:pins.value.split('\n').filter(x=>x.trim()),reviewed:true})()});if(capsule)button(edit,'Restore full volume',action({type:'stable-remove',volume:v.id}));button(c,'Убрать из активного архива',()=>{if(confirm('Убрать том? Оригинальные сообщения сохранены.'))action({type:'volume-remove',id:v.id})()})}
   const epochs=details(body,'✧ Epochs · '+s.epochs.length);
   const activeJob=jobState?.job;
   const pending=s.epochConfig?.enabled===true?s.epochs.filter(e=>!e.distillation&&!e.distillationDraft):[];
   if(pending.length){note(epochs,'✦ '+pending.length+' epoch(s) awaiting reviewed synthesis. No API request until confirmed.');epochs.open=true}
   if(activeJob?.kind==='epoch'||s.epochs.some(e=>e.distillationDraft))epochs.open=true;
   if(activeJob?.kind==='epoch'&&!s.epochs.some(e=>e.id===activeJob.draftId))chronicleGenerator(epochs,null,null,jobState,shared,'epoch');
   for(const e of s.epochs){
    const group=details(epochs,e.title+' · '+e.volumes.length+' томов'+(e.distillation?' · reviewed synthesis':''));
    if(e.id===pending[0]?.id||e.distillationDraft||activeJob?.kind==='epoch'&&activeJob.draftId===e.id)group.open=true;
    const members=e.volumes.map(id=>s.volumes.find(v=>v.id===id)).filter(Boolean);
    const original=details(group,'✧ Original volumes · Deep Archive');for(const v of members){const part=details(original,v.title+' · #'+v.from+'–'+v.to);lazyNote(part,v.text)}
    if(e.distillation){const review=details(group,'Approved epoch synthesis');note(review,e.distillation.text);button(review,'Restore full volumes',()=>{if(confirm('Restore the original full volumes in the prompt? Original story messages stay intact.'))action({type:'stable-epoch-restore',epoch:e.id})()})}
    if(e.distillationDraft){
     const draft=details(group,'✦ Review epoch draft');draft.open=true;
     const t=field(draft,'Epoch synthesis',e.distillationDraft.text,'textarea');
     const before=members.reduce((n,v)=>n+v.text.length,0);note(draft,'Original text: '+before+' characters · draft: '+e.distillationDraft.text.length+' characters. Exact token savings are calculated by Spectrum.');
     button(draft,'Approve reviewed epoch',()=>{if(confirm('Review chronology, relationships, obligations and knowledge permissions. Replace full volumes in the prompt with this synthesis? Originals remain available.'))action({type:'stable-epoch-approve',epoch:e.id,signature:e.distillationDraft.signature,text:t.value,reviewed:true})()});
     button(draft,'Discard synthesis draft',()=>{if(confirm('Discard this draft? The approved archive will not change.'))action({type:'stable-epoch-discard',epoch:e.id})()});
    }
    const ownJob=activeJob?.kind==='epoch'&&activeJob.draftId===e.id;
    if(ownJob||s.epochConfig?.enabled===true){
     const state=activeJob&&!ownJob?{...jobState,job:null,busy:true}:jobState;
     chronicleGenerator(group,{id:e.id,text:e.distillationDraft?.text??'',title:e.title},null,state,shared,'epoch');
    }
   }if(s.volumes.length){const title=field(epochs,'Название эпохи'),choices=s.volumes.map(v=>[v.id,field(epochs,v.title,false,'checkbox')]);button(epochs,'Создать эпоху',()=>action({type:'epoch',title:title.value,volumes:choices.filter(([,i])=>i.checked).map(([id])=>id)})())}
   const evidence=details(body,'✧ Genesis · Anima · Evidence');
   const gEnabled=field(evidence,'Genesis · постоянные факты',s.evidenceConfig?.genesis??(s.mode!=='off'),'checkbox'),aEnabled=field(evidence,'Anima · состояние сцены',s.evidenceConfig?.anima??(s.mode!=='off'),'checkbox');
   button(evidence,'Сохранить переключатели',()=>action({type:'evidence-config',genesis:gEnabled.checked,anima:aEnabled.checked})());
   note(evidence,'Модули независимы от архивных томов. Проверенная цитата подтверждает источник, а не автоматически истинность интерпретации. Только подтверждённые записи попадают в контекст.');
   const extract=details(evidence,'✦ Извлечь кандидатов · независимая модель');
   const key='starlight-evidence-profile:'+story.id;let pref={};try{pref=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
   const xKind=select(extract,'Модуль извлечения',[['both','Genesis + Anima'],['genesis','Genesis'],['anima','Anima']],'both');
   const xFrom=field(extract,'Начальное сообщение',Math.max(1,data.messages-39),'number'),xTo=field(extract,'Конечное сообщение',data.messages,'number');
   const profile=select(extract,'Профиль Evidence',[['','Выбери профиль'],...auxiliaryProfiles().map(p=>[p.id,p.name+' · '+p.model])],pref.profile||'');
   const ctx=field(extract,'Контекст',pref.context??100000,'number'),out=field(extract,'Max output',pref.output??8192,'number'),custom=field(extract,'Дополнительный промпт',pref.prompt||'','textarea');
   const mnemonic=field(extract,'Mnemonic Constellations · search hints',pref.mnemonic??true,'checkbox');
   note(extract,'До 200 сообщений за запрос, оригиналы с активными свайпами. Без RP-пресета. Отправка расходует квоту только после подтверждения. Результат сохраняется кандидатами и ASK, не фактами.');
   button(extract,'Извлечь кандидатов',run(async()=>{
    const connection=auxiliaryConnection(profile.value);if(!connection)throw Error('Выбери отдельный профиль');
    if(!confirm('Отправить выбранные оригиналы сообщений вспомогательной модели?'))return;
    const expected={...story},opts={profile:profile.value,context:Number(ctx.value),output:Number(out.value),prompt:custom.value,mnemonic:mnemonic.checked};
    try{localStorage.setItem(key,JSON.stringify(opts))}catch{}
    streamController=new AbortController();status.textContent='✧ Извлечение Evidence…';
    try{
     const r=await fetch('/api/evidence/extract',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},signal:streamController.signal,body:JSON.stringify({story:expected.id,revision:expected.revision,kind:xKind.value,from:Number(xFrom.value),to:Number(xTo.value),context:opts.context,maxOutput:opts.output,prompt:opts.prompt,mnemonic:opts.mnemonic,connection})});
     const v=await r.json();if(!r.ok)throw Error(v.error||'Ошибка Evidence');
     if(!same()||currentStory()?.revision!==expected.revision)return;
     story=await adoptMemoryRevision(expected,v.revision);if(same()){await load();status.textContent='✧ Кандидаты сохранены · проверь Evidence и ASK'}
    }finally{streamController=null}
   }));
   button(extract,'Остановить запрос',()=>streamController?.abort());
   const categories=['event','relationship','obligation','object','secret','world','location','time','weather','atmosphere','scene','condition','other'];
   const scopes=['current','flashback','dream','meanwhile','interlude','alternate','unknown'];
   const names=t=>t.split(',').map(x=>x.trim()).filter(Boolean);
   function mnemonicEditor(host,c){const d=details(host,'✧ Mnemonic Constellations · search hints');note(d,'Optional bilingual JSON metadata. Search hints only. refs must contain the parent message number, not other messages. No knowledge or state changes.');const input=field(d,'Resonance metadata',c?.resonance?JSON.stringify(c.resonance,null,2):'','textarea');input.rows=4;for(const warning of c?.resonanceWarnings??[])note(d,warning);return {d,collect:()=>{const t=input.value.trim();if(!t)return null;try{const v=JSON.parse(t);if(!v||typeof v!=='object'||Array.isArray(v))throw Error();return v}catch{throw Error('Invalid resonance JSON')}}}}
   function supportEditor(host,c){const d=details(host,'✧ Additional exact sources');note(d,'Up to 7 earlier messages. Primary source must be the latest. Every quotation must match the source exactly; do not combine different events or timelines.');const input=field(d,'Supporting quotations',c?.support?.length?JSON.stringify(c.support.map(({message,quote})=>({message,quote})),null,2):'','textarea');input.rows=3;input.placeholder='[{"message": 1, "quote": "Exact quotation"}]';return {d,collect:()=>{const t=input.value.trim();if(!t)return [];try{const v=JSON.parse(t);if(!Array.isArray(v))throw Error();return v}catch{throw Error('Invalid supporting quotations JSON')}}}}
   function candidateEditor(host,c){
    const kind=select(host,'Модуль',[['genesis','Genesis'],['anima','Anima'],['entity','Имя / алиасы']],c?.kind??'genesis');kind.disabled=!!c;
    const message=field(host,'Номер сообщения',c?.message??1,'number'),quote=field(host,'Точная цитата',c?.quote??'','textarea'),fact=field(host,'Запись памяти',c?.text??'','textarea');
    const category=select(host,'Категория',categories.map(v=>[v,v]),c?.category??'other'),scope=select(host,'Временной контекст',scopes.map(v=>[v,v]),c?.scope??'unknown');
    const slot=field(host,'Ключ Anima (например location или relationship:entityID)',c?.slot??''),due=field(host,'Срок обязательства (как в источнике)',c?.due??'');
    const hidden=field(host,'HIDDEN · скрытый факт',c?.hidden??false,'checkbox'),knows=field(host,'Кто знает (через запятую)',(c?.knows??[]).join(', '));
    const en=field(host,'Имя EN',c?.entity?.en??''),ru=field(host,'Имя RU',c?.entity?.ru??''),ae=field(host,'Aliases EN',(c?.entity?.aliases_en??[]).join(', ')),ar=field(host,'Aliases RU',(c?.entity?.aliases_ru??[]).join(', '));
    const hint=mnemonicEditor(host,c),support=supportEditor(host,c);
    const toggle=()=>{const entity=kind.value==='entity';hint.d.hidden=support.d.hidden=entity;for(const el of [en,ru,ae,ar])el.parentElement.hidden=!entity;for(const el of [fact,category,scope,due,hidden,knows])el.parentElement.hidden=entity;slot.parentElement.hidden=kind.value!=='anima'};
    kind.onchange=toggle;toggle();
    return ()=>({kind:kind.value,message:Number(message.value),quote:quote.value,text:fact.value,category:kind.value==='entity'?'other':category.value,scope:kind.value==='entity'?'unknown':scope.value,slot:kind.value==='anima'?slot.value:'',due:kind.value==='entity'?'':due.value,hidden:kind.value==='entity'?false:hidden.checked,knows:kind.value==='entity'?[]:names(knows.value),en:en.value,ru:ru.value,aliases_en:names(ae.value),aliases_ru:names(ar.value),resonance:kind.value==='entity'?null:hint.collect(),support:kind.value==='entity'?[]:support.collect()});
   }
   const createEvidence=details(evidence,'＋ Кандидат вручную'),collect=candidateEditor(createEvidence,null);
   button(createEvidence,'Создать кандидата',()=>{try{const c=collect();action({type:'evidence-batch',from:c.message,to:c.message,items:[c],origin:'manual'})()}catch(e){status.textContent=e.message}});
   const list=section(evidence,'Кандидаты · '+s.candidates.length),selected=[];
   for(const c of s.candidates){
    const d=details(list,c.kind+' · '+c.text.slice(0,70));note(d,'Evidence: '+c.quote);if(c.hidden)note(d,'HIDDEN · '+(c.knows.join(', ')||'NOBODY'));if(c.resonance)note(d,'✧ Search hints · '+Object.keys(c.resonance).join(', '));for(const warning of c.resonanceWarnings??[])note(d,'Search hint omitted: '+warning);
    const decision=select(d,'Пакетное решение',[['','Не выбрано'],['approve','Подтвердить'],['reject','Отклонить']],'');selected.push({id:c.id,decision});
    const editor=details(d,'Редактировать текст, цитату, срок и осведомлённость'),collect=candidateEditor(editor,c);
    button(editor,'Сохранить правки кандидата',()=>{try{action({type:'evidence-edit',id:c.id,...collect()})()}catch(e){status.textContent=e.message}});
    button(d,'Подтвердить сохранённое',()=>{if(confirm('Подтвердить именно сохранённую запись и её интерпретацию?'))action({type:'evidence-review',items:[{id:c.id,decision:'approve'}]})()});
    button(d,'Отклонить',action({type:'evidence-review',items:[{id:c.id,decision:'reject'}]}));
   }
   button(list,'Применить выбранные решения',()=>{const items=selected.filter(x=>x.decision.value).map(x=>({id:x.id,decision:x.decision.value}));if(items.length&&confirm('Применить '+items.length+' решений независимо? Ошибка одной записи не отменяет остальные.'))action({type:'evidence-review',items})()}).disabled=!selected.length;
   if(s.evidenceReport){const report=details(evidence,'Последний отчёт · '+s.evidenceReport.kind);report.open=true;for(const r of s.evidenceReport.results)note(report,(r.index!==undefined?'#'+(r.index+1):r.id?.slice(0,8)??'ASK')+' · '+r.status+(r.reason?' · '+r.reason:''))}
   const asks=section(evidence,'ASK · '+s.questions.length);for(const q of s.questions){const d=details(asks,'#'+q.message+' · '+q.text.slice(0,70));note(d,q.text);button(d,'Закрыть вопрос',action({type:'evidence-ask-dismiss',id:q.id}))}
   const checks=details(evidence,'Checkpoints · '+s.evidenceChecks.length);for(const c of s.evidenceChecks){const d=details(checks,'#'+c.from+'–'+c.to+' · '+(c.reviewed?'просмотрен':'не проверен'));note(d,'Источник: '+c.signature.slice(0,12)+' · '+c.candidateIds.length+' кандидатов. Проверка не гарантирует полноту извлечения.');if(!c.reviewed)button(d,'Отметить проверенным',()=>{if(confirm('Все кандидаты этого диапазона рассмотрены?'))action({type:'evidence-check-review',id:c.id})()})}
   const facts=section(evidence,'Утверждённые записи · '+s.facts.length);
   for(const c of s.facts){const d=details(facts,'✦ '+c.kind+' · '+c.text.slice(0,60));note(d,c.text);note(d,'Evidence: '+c.quote);if(c.category||c.scope||c.slot||c.due)note(d,[c.category,c.scope,c.slot,c.due].filter(Boolean).join(' · '));if(c.hidden)note(d,'HIDDEN · '+(c.knows.join(', ')||'NOBODY'));const support=supportEditor(d,c);button(support.d,'Save reviewed sources',()=>{try{const citations=support.collect();if(confirm('Review and save supporting sources? Primary fact and knowledge permissions stay unchanged.'))action({type:'evidence-support-edit',id:c.id,support:citations,reviewed:true})()}catch(e){status.textContent=e.message}});const hint=mnemonicEditor(d,c);button(hint.d,'Save reviewed search hints',()=>{try{const resonance=hint.collect();if(confirm('Save search hints only? The fact and its source stay unchanged.'))action({type:'evidence-mnemonic-edit',id:c.id,resonance,reviewed:true})()}catch(e){status.textContent=e.message}});button(d,'Убрать запись',()=>{if(confirm('Убрать утверждённую запись?'))action({type:'fact-remove',id:c.id})()})}
   const graph=details(body,'✧ Memory links · '+(s.memoryLinks?.length??0));note(graph,'Reviewed relations only. They never automatically disclose secrets or close obligations. Directional links require the current timeline and source order.');if(s.facts.length>=2){const opts=s.facts.map(f=>[f.id,f.text.slice(0,80)]),from=select(graph,'Earlier / subject record',opts,opts[0][0]),to=select(graph,'Later / target record',opts,opts[1][0]),proof=select(graph,'Evidence record',opts,opts[1][0]),kind=select(graph,'Relation',['related','causes','resolves','reveals','contradicts'].map(x=>[x,x]),'related');button(graph,'Approve relation',()=>{if(confirm('Confirm relation and supporting evidence?'))action({type:'stable-link',kind:kind.value,from:from.value,to:to.value,evidence:proof.value})()});}for(const l of s.memoryLinks??[]){const d=details(graph,l.kind+' · '+l.id.slice(0,8));note(d,[l.from,l.to,l.evidence].map(id=>s.facts.find(f=>f.id===id)?.text??'(missing record)').join(' → '));button(d,'Remove relation',action({type:'stable-link-remove',id:l.id}));}
   const entities=details(body,'✧ Bilingual name registry · EN / RU');for(const e of s.entities){const d=details(entities,e.en+' · '+e.ru+' · '+e.id.slice(0,8));note(d,'EN: '+e.aliases_en.join(', ')+' · RU: '+e.aliases_ru.join(', '));if(e.quote)note(d,'Evidence: '+e.quote);button(d,'Убрать сущность',()=>{if(confirm('Убрать эту сущность? Другие записи не объединяются.'))action({type:'evidence-entity-remove',id:e.id})()})}
   note(entities,'Предложенные имена находятся в кандидатах Evidence. Одинаковые имена никогда не объединяются автоматически.');
  }
  button(body,'Экспорт памяти JSON',()=>download(data));
 }
 run(load)();
}
