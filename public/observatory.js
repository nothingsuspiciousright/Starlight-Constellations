// Local diagnostics, no background polling or inference.
const $=id=>document.getElementById(id);
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
const button=(t,fn)=>{const b=el('button','',t);b.type='button';b.onclick=fn;return b};
const fmt=v=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('ru-RU'):'—';
const fields={prompt_tokens:'Вход',completion_tokens:'Выход',total_tokens:'Всего',cached_tokens:'Кеш',cache_creation_tokens:'Создание кеша',reasoning_tokens:'Reasoning',tool_input_tokens:'Tool input'};
async function get(path,story){const r=await fetch('/api/observatory'+path+'?story='+encodeURIComponent(story??''),{headers:{'X-Starlight-Import':'1'}});if(!r.ok)throw Error('Observatory · HTTP '+r.status);return r.json()}
function line(host,key,value){const row=el('div','obs-line');row.append(el('span','',key),el('span','',value));host.append(row)}
function download(data){const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download='starlight-observatory.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
let current=null,epoch=0,local=null,last=null;
function paintCounter(){
 const b=local?.budget??last?.budget,caption=$('context-counter'),rail=$('obs-rail-value'),meter=$('obs-rail-meter'),desc=$('obs-rail-detail');
 if(!caption)return;caption.hidden=!current;
 if(!current||!b){caption.textContent='◉ —';rail.textContent='— / —';meter.style.width='0%';desc.textContent=current?'Нет снимка · нажми ◉':'История не открыта';return}
 const ratio=b.context?100*b.estimated/b.context:0,label=local?'Локальная оценка':'Последний запрос';
 caption.textContent='≈'+Math.round(ratio)+'%';caption.title=label+' · '+fmt(b.estimated)+' / '+fmt(b.context)+' · резерв '+fmt(b.output);
 rail.textContent='≈'+fmt(b.estimated)+' / '+fmt(b.context);meter.style.width=Math.max(0,Math.min(100,ratio))+'%';desc.textContent=label+' · резерв '+fmt(b.output)+(last?' · '+last.cache:'');
}
export async function observeStory(story,force=false){
 const same=current?.id===story?.id&&current?.revision===story?.revision;
 if(same&&!force)return;current=story;local=null;last=null;const n=++epoch;paintCounter();
 if(!story)return;
 try{const data=await get('',story.id);if(n!==epoch)return;last=data.latest;paintCounter()}catch{}
}
export function observePreview(v){
 if(!current||v.versions?.story!==current.id||v.versions?.revision!==current.revision)return;
 local={budget:v.budget,savings:v.savings,revision:current.revision};paintCounter();
}
function budgetCard(host,b,s,title){
 const card=el('section','panel-card');card.append(el('h3','',title));
 if(!b){card.append(el('p','panel-note','Нет снимка запроса.'));host.append(card);return}
 line(card,'Контекст (оценка)','≈ '+fmt(b.estimated)+' / '+fmt(b.context));line(card,'Резерв ответа',fmt(b.output));line(card,'Доступно для входа',fmt(b.available));line(card,'История · вошло / исключено',fmt(b.kept)+' / '+fmt(b.dropped));
 if(b.chronicleReserve){line(card,'Chronicle · резерв истории',b.chronicleReserve.percent+'% · ≈ '+fmt(b.chronicleReserve.target));line(card,'Защищённая история / доступно','≈ '+fmt(b.chronicleReserve.required)+' / '+fmt(b.chronicleReserve.available))}
 if(s?.summary)line(card,'Summary · память (оценка)','≈ '+fmt(s.summary.tokens)+' · '+s.summary.position);
 if(s?.archive){line(card,'Chronicle / Palimpest · замещено',fmt(s.archive.covered));line(card,'Архив · экономия (оценка)',s.archive.estimated==null?'Не подтверждена':'≈ '+fmt(s.archive.estimated));line(card,'Архив · токены памяти','≈ '+fmt(s.archive.tokens));line(card,'Архив · пропущено томов',fmt(s.archive.skipped));if(s.archive.integrity){const i=s.archive.integrity;line(card,'Восстановленные исходники',fmt(i.fallbackIncluded)+' / '+fmt(i.fallbackRequired));if(i.fallbackMissing)line(card,'⚠ Не поместились в контекст',fmt(i.fallbackMissing));for(const issue of i.archiveIssues??[])card.append(el('p','panel-note',issue.volume.slice(0,12)+' · '+issue.reason+' · '+issue.surviving+' доступно / '+issue.missing+' удалено или исключено'));}for(const note of s.archive.notes??[])card.append(el('p','panel-note',note))}
 if(s){line(card,'Рекапы · вся история','≈ '+fmt(s.whole.recap));line(card,'Рекапы · вошедшие','≈ '+fmt(s.allocated.recap));line(card,'Prompt Regex · вся история','≈ '+fmt(s.whole.regex));line(card,'Prompt Regex · вошедшие','≈ '+fmt(s.allocated.regex));line(card,'Без рекапа · сохранён оригинал',fmt(s.missingRecaps));}
 card.append(el('p','panel-note','Положительное число — экономия, отрицательное — увеличение. Экономия уже учтена в оценке; не вычитается повторно.'));
 host.append(card);
}
function rowCard(row,host){
 const d=el('details','panel-card obs-request');d.append(el('summary','',row.model+' · '+row.cache+' · '+row.status+' · '+new Date(row.startedAt).toLocaleString()));
 line(d,'Протокол / режим',row.protocol+' / '+row.mode);line(d,'Размер payload',fmt(row.payloadBytes)+' B');line(d,'Время',fmt(row.durationMs)+' ms');line(d,'Изображения',fmt(row.mediaCount));
 for(const [k,v] of Object.entries(fields))line(d,v,fmt(row.usage?.[k]));
 line(d,'Совпавший префикс',row.prefix?.matched==null?'Нет предыдущего сравнения':fmt(row.prefix.matched)+' / '+fmt(row.prefix.currentUnits)+' блоков');
 line(d,'Байты префикса',fmt(row.prefix?.bytes));
 d.append(el('p','panel-note','Префикс — совпадение сериализованных блоков, не доказательство кеширования. HIT/MISS только по явному usage.'));
 host.append(d);
}
export function mountObservatory(parent,story){
 const root=el('section','obs-view'),status=el('p','panel-note'),bar=el('div','obs-bar'),body=el('div','obs-body');root.append(bar,status,body);parent.append(root);
 let all=false,seq=0;
 const refresh=async()=>{const n=++seq;status.textContent='Чтение локального журнала…';try{
 const data=await get('',all?null:story?.id);if(!root.isConnected||n!==seq)return;
 status.textContent='Последние '+data.retained+' записей · максимум 500 на сервере';body.replaceChildren();
 const latest=data.latest;
 if(!all&&local&&current?.id===story?.id)budgetCard(body,local.budget,local.savings,'Текущий локальный снимок');
 budgetCard(body,latest?.budget,latest?.savings,'Последний отправленный запрос');
 if(latest){const card=el('section','panel-card');card.append(el('h3','','✧ Cache · '+latest.cache));line(card,'Модель',latest.model);line(card,'Кешированные токены',fmt(latest.usage?.cached_tokens));line(card,'Вход от провайдера',fmt(latest.usage?.prompt_tokens));line(card,'Всего от провайдера',fmt(latest.usage?.total_tokens));card.append(el('p','panel-note','Отсутствующее usage не означает ноль. Нет автоматического прогрева, повторов или платного explicit cache.'));body.append(card)}
 const totals=el('section','panel-card');totals.append(el('h3','','Token Audit · сохранённый журнал'));
 for(const [schema,t] of Object.entries(data.totals)){totals.append(el('h4','',schema+' · '+t.requests+' запросов'));line(totals,'Сохранено / вспом. / ошибки / прочие',t.saved+' / '+(t.completed??0)+' / '+t.errors+' / '+t.unfinished);for(const [k,v] of Object.entries(fields)){const a=t.fields[k];line(totals,v,a.known?fmt(a.sum)+' ('+a.known+'/'+t.requests+')':'—')}}body.append(totals);
 if(story&&!all&&data.payloadAvailable){body.append(button('Показать последний payload',async()=>{try{const p=await get('/payload',story.id);if(!root.isConnected)return;const d=el('details','panel-card'),area=el('textarea','');d.open=true;d.append(el('summary','','Фактическое тело запроса · локально'),el('p','panel-note','Содержит историю и может содержать изображения. Не публикуй без проверки. Ключ в тело не записан.'));area.readOnly=true;area.rows=12;area.value=p.body;d.append(area);body.append(d)}catch(e){status.textContent=e.message}}))}
 body.append(button('Экспорт числового журнала',()=>download(data)));body.append(el('h3','','История запросов'));for(const row of data.rows)rowCard(row,body);
 }catch(e){if(n===seq)status.textContent=e.message}};
 bar.append(button('↻ Обновить',refresh),button('Все запросы / эта история',()=>{all=!all;refresh()}));
 if(story)bar.append(button('Рассчитать контекст',async()=>{try{const response=await fetch('/api/spectrum/preview',{method:'POST',headers:{'Content-Type':'application/json','X-Starlight-Import':'1'},body:JSON.stringify({story:story.id,revision:story.revision,draft:$('narrative-draft')?.value??''})});const v=await response.json();if(!response.ok)throw Error(v.error||'Ошибка компиляции');observePreview(v);refresh()}catch(e){status.textContent=e.message}}));
 refresh();
}
