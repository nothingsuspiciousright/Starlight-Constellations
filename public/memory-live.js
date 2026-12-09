// Read-only display of actual streamed text, never interpreted as HTML.
const START='<<<STARLIGHT_EVIDENCE_JSON>>>',END='<<<END_STARLIGHT_EVIDENCE_JSON>>>';
export function splitLiveVolume(raw){
 const at=raw.indexOf(START);
 if(at<0)return {chronicle:raw,candidates:null};
 const tail=raw.slice(at+START.length),end=tail.indexOf(END);
 return {chronicle:raw.slice(0,at).trimEnd(),candidates:(end<0?tail:tail.slice(0,end)).trimStart()};
}
const labels={chronicle:'Том',candidates:'Кандидаты',audit:'Аудит'};
export function createMemoryLive(){
 const root=document.createElement('details');root.className='panel-card memory-live';root.hidden=true;
 const summary=document.createElement('summary');summary.textContent='✧ Живой поток памяти';
 const label=document.createElement('p');label.className='panel-note memory-live-status';label.setAttribute('aria-live','polite');
 const tabs=document.createElement('div');tabs.className='memory-live-tabs';
 const output=document.createElement('pre');output.className='memory-live-output';output.tabIndex=0;output.setAttribute('aria-label','Полученный текст модели');
 const foot=document.createElement('p');foot.className='panel-note';foot.textContent='Текст поступает от модели. Кандидаты и решения до сохранения предварительные.';
 root.append(summary,label,tabs,output,foot);
 let streams={},selected='chronicle',active=null,phase='',started=false,lastText=null;
 const buttons={};
 for(const [key,title] of Object.entries(labels)){const b=document.createElement('button');b.type='button';b.textContent=title;b.onclick=()=>{selected=key;render(true)};buttons[key]=b;tabs.append(b)}
 function render(force=false){
  root.hidden=!started;if(!started)return;
  label.textContent=phase||'Последний полученный текст';
  for(const [key,b] of Object.entries(buttons)){b.hidden=!(key in streams);b.setAttribute('aria-pressed',String(key===selected));}
  const text=streams[selected]??'',empty=active===selected?'Ожидание первого символа…':'Нет полученного текста.';
  const display=text||empty;
  const bottom=output.scrollHeight-output.scrollTop-output.clientHeight<48;
  if(force||lastText!==display){output.textContent=display;lastText=display;if(force||bottom)output.scrollTop=output.scrollHeight}
  summary.textContent='✧ Живой поток памяти'+(active?' · '+labels[active]:'');
 }
 function begin(key,initial='',reset=false){
  if(reset)streams={};
  streams[key]=initial;selected=active=key;started=true;phase=labels[key]+' · '+(initial?'продолжение':'подготовка запроса');root.open=true;render(true);
 }
 function stage(key,state,characters=0){
  if(active!==key){begin(key)}
  phase=labels[key]+' · '+({preparing:'подготовка источников',waiting:'ожидание первого символа',receiving:'получено '+characters.toLocaleString('ru-RU')+' символов',saving:'проверка и сохранение'}[state]??state);render();
 }
 function text(key,value){
  if(!started)begin(key);
  if(key==='chronicle'){
   const split=splitLiveVolume(value);streams.chronicle=split.chronicle;
   if(split.candidates!==null){streams.candidates=split.candidates;if(active!=='candidates'){active=selected='candidates';root.open=true}}
   const k=split.candidates===null?'chronicle':'candidates';
   phase=labels[k]+' · получено '+streams[k].length.toLocaleString('ru-RU')+' символов';
  }else{streams[key]=value;phase=labels[key]+' · получено '+value.length.toLocaleString('ru-RU')+' символов'}
  render();
 }
 function restore(job){
  if(!job||started)return;
  const key='chronicle';begin(key,job.text??'',true);text(key,job.text??'');
  active=null;
  phase=(job.status==='interrupted'?'Прервано':'Сохранённый checkpoint')+' · '+(job.text?.length??0).toLocaleString('ru-RU')+' символов';render();
 }
 function finish(message){if(!started)return;active=null;phase=message;render()}
 return {root,begin,stage,text,restore,finish};
}
