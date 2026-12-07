// Optional display projections. No rule ever edits stored messages.
import {scriptList,nativeSettings} from './regex-core.js';
const KEY='starlight-display-rules-v1',MAX_TEXT=256000;
const validate=rules=>{if(!Array.isArray(rules)||rules.length>30)throw Error('До 30 правил');return rules.map(r=>{if(!r||typeof r.pattern!=='string'||r.pattern.length>2000||typeof r.replacement!=='string'||r.replacement.length>4000||typeof r.flags!=='string'||!/^[gimsuy]*$/.test(r.flags))throw Error('Некорректное правило');new RegExp(r.pattern,r.flags);return {name:String(r.name||'').slice(0,100),pattern:r.pattern,flags:r.flags,replacement:r.replacement,enabled:r.enabled!==false}})};
function load(){try{return validate(JSON.parse(localStorage.getItem(KEY)||'[]'))}catch{return []}}
export function createDisplayPipeline(onResult,onError){
 let rules=load(),native=[],scopeEpoch=0,features=nativeSettings(),reported=new Set(),worker=null,active=null,timer=0,queue=[],seen=new WeakSet(),suspended=false;
 function reset(){clearTimeout(timer);worker?.terminate();worker=null;active=null;queue=[];seen=new WeakSet();suspended=false}
 function stop(reason){reset();suspended=true;onError(reason+' · исходный текст сохранён')}
 function pump(){
  if(active||!queue.length||suspended)return;
  if(!worker){worker=new Worker('/display-regex-worker.js',{type:'module'});worker.onmessage=e=>{const row=active;clearTimeout(timer);active=null;if(!row)return;if(e.data.error){stop(e.data.error);return}onResult(row,e.data.text);const fresh=(e.data.guardedRefs??[]).filter(ref=>{const key=JSON.stringify(ref);if(reported.has(key))return false;reported.add(key);return true});if(fresh.length)onError('Native compatibility · HTML display skipped: '+fresh.map(x=>x.name).join(', '),fresh);pump()};worker.onerror=()=>stop('Ошибка display-регексов')}
  active=queue.shift();timer=setTimeout(()=>stop('Display-регекс превысил лимит времени'),750);
  worker.postMessage({text:active.text,legacy:rules.map((r,index)=>({...r,_displayIndex:index})).filter(r=>r.enabled),rules:native,options:{placement:active.role==='user'?1:2,depth:active.displayDepth??0,mode:'display',env:active.displayEnv??{}}});
 }
 return {features:()=>features,depthSensitive:()=>native.some(r=>!r.disabled&&(r.minDepth!=null||r.maxDepth!=null)),reset,close(){scopeEpoch++;reset();native=[];reported.clear()},reload(){reset();rules=load()},async configure(preset,useShared=false){const ticket=++scopeEpoch;reset();rules=load();native=[];reported.clear();try{if(useShared){const r=await fetch('/api/spectrum/shared');if(!r.ok)throw Error('Shared RP settings unavailable');const s=await r.json();if(s.settings)preset=s.settings.preset}if(ticket!==scopeEpoch)return false;const [g,p]=await Promise.all([fetch('/api/regex/global').then(r=>{if(!r.ok)throw Error('Global regex unavailable');return r.json()}),preset?fetch('/api/spectrum/'+preset).then(r=>{if(!r.ok)throw Error('Preset regex unavailable');return r.json()}):null]);if(ticket!==scopeEpoch)return false;features=nativeSettings(g.native);const mark=(list,scope)=>list.map((r,index)=>({...r,_displayDiagnostic:{scope,index,id:r.id??null}}));native=[...mark(g.enabled!==false?g.rules:[],'global'),...mark(p&&p.preset.extensions?.starlight_regex_enabled!==false?scriptList(p.preset):[],'preset')];reset();return true}catch(e){if(ticket===scopeEpoch)onError(e.message);return false}},enqueue(row){if(suspended||!rules.some(r=>r.enabled)&&!native.some(r=>!r.disabled)||row.text.length>MAX_TEXT||seen.has(row)||queue.length>=40)return;seen.add(row);queue.push(row);pump()}};
}
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
const button=(t,fn)=>{const b=el('button','',t);b.type='button';b.onclick=fn;return b};
export function mountDisplayRules(parent){
 const root=el('section','panel-card');parent.append(root);root.append(el('h3','','Display Regex · визуальный слой'),el('p','panel-note','Правила применяются только к отображению. Исходник, экспорт и будущий промпт не меняются. HTML не исполняется. При зависании worker останавливается.'));
 const list=el('div','identity-options'),status=el('p','panel-note');root.append(list);
 let rules=load();
 function field(card,title,value){const l=el('label','library-field',title),i=el('input');i.value=value;i.setAttribute('aria-label',title);l.append(i);card.append(l);return i}
 function paint(){list.replaceChildren();for(const [index,r] of rules.entries()){
  const c=el('details','panel-card legacy-regex-script'),enabled=el('input');c.append(el('summary','',r.name||'Unnamed display rule'));c.dataset.regexIndex=String(index);enabled.type='checkbox';enabled.checked=r.enabled;enabled.onchange=()=>r.enabled=enabled.checked;const l=el('label','setting-toggle','Включено');l.append(enabled);c.append(l);
  for(const [k,title] of [['name','Название правила'],['pattern','Регулярное выражение'],['flags','Флаги'],['replacement','Замена']]){const i=field(c,title,r[k]);i.oninput=()=>r[k]=i.value}
  c.append(button('Export JSON',()=>{const u=URL.createObjectURL(new Blob([JSON.stringify({scriptName:r.name,findRegex:'/'+r.pattern+'/'+r.flags,replaceString:r.replacement,placement:[1,2],disabled:r.enabled===false,markdownOnly:true,promptOnly:false,trimStrings:[]},null,2)],{type:'application/json'})),a=el('a');a.href=u;a.download='display-regex.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}),button('Убрать правило',()=>{rules.splice(index,1);paint()}),button('↑',()=>{if(index){[rules[index-1],rules[index]]=[rules[index],rules[index-1]];paint()}}));list.append(c)
 }}
 paint();root.append(button('＋ Display Regex',()=>{if(rules.length<30){rules.push({name:'',pattern:'',flags:'g',replacement:'',enabled:true});paint()}}),button('Сохранить display-правила',()=>{try{rules=validate(rules);if(rules.some(r=>!r.pattern))throw Error('Пустой паттерн');localStorage.setItem(KEY,JSON.stringify(rules));document.dispatchEvent(new Event('starlight:display-rules'));status.textContent='Сохранено · только отображение'}catch(e){status.textContent=e.message}}),status);
}
