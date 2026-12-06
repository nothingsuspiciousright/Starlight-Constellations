import {prefixHeights,rowAt,windowFor,storyText,trimCache,captureAnchor,anchorTop} from './reader-core.js';
const $=id=>document.getElementById(id);
const view=$('viewport'),canvas=$('canvas'),status=$('status'),mode=$('mode');
let worker,epoch=0,count=0,heights=[],prefix=new Float64Array(1),frame=0,request=0,pending=new Map(),cache=new Map(),nodes=new Map(),selected=new Map(),pendingSizes=new Map(),sizeFrame=0;
const ESTIMATE=520,KEY='starlight-position-v1';
let signature='',identity='',saveTimer=0,started=0,firstText=false;
function save(){if(!identity||!count)return;try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');delete v[identity];v[identity]=captureAnchor(prefix,view.scrollTop);const keys=Object.keys(v);while(keys.length>64)delete v[keys.shift()];localStorage.setItem(KEY,JSON.stringify(v))}catch{}}
function remove(id){const n=nodes.get(id);if(n){observer.unobserve(n);n.remove();nodes.delete(id)}pendingSizes.delete(id)}
const observer=new ResizeObserver(entries=>{
    for(const e of entries){
        const id=Number(e.target.dataset.id);
        if(nodes.get(id)!==e.target)continue;
        const h=Math.max(56,e.target.getBoundingClientRect().height+12);
        pendingSizes.set(id,h);
    }
    if(!sizeFrame)sizeFrame=requestAnimationFrame(applySizes);
});
function applySizes(){
    sizeFrame=0;if(!count||!pendingSizes.size)return;
    const anchor=rowAt(prefix,view.scrollTop),offset=view.scrollTop-prefix[anchor];let changed=false;
    for(const [id,h] of pendingSizes){if(id<count&&Math.abs(heights[id]-h)>1){heights[id]=h;changed=true}}
    pendingSizes.clear();if(!changed)return;
    prefix=prefixHeights(heights);canvas.style.height=(prefix[count]+view.clientHeight)+'px';
    for(const [id,node] of nodes)node.style.top=prefix[id]+'px';
    view.scrollTop=prefix[anchor]+Math.min(offset,Math.max(0,heights[anchor]-1));schedule();
}
function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;render()})}
function textEl(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=text;return e}
function makeRow(row){
    const el=document.createElement('article');el.className='message '+row.role;el.dataset.id=row.id;
    const heading=textEl('div','heading',row.name+' · #'+(row.id+1));
    if(row.date)heading.title=row.date;
    const body=textEl('div','body',mode.value==='raw'?row.text:storyText(row.text,mode.value).replace(/\u2800/g,' '));
    el.append(heading,body);
    if(row.swipeCount>1){
        const controls=document.createElement('div');controls.className='swipes';
        const chosen=Math.max(0,row.valid.indexOf(row.chosen));
        const prev=textEl('button','','☾'),next=textEl('button','','☽'),label=textEl('span','',(chosen+1)+' / '+row.valid.length);
        prev.disabled=chosen<=0;next.disabled=chosen>=row.valid.length-1;
        prev.setAttribute('aria-label','Предыдущий вариант');next.setAttribute('aria-label','Следующий вариант');
        const select=i=>{selected.set(row.id,row.valid[i]);cache.delete(row.id);remove(row.id);signature='';schedule()};
        prev.onclick=()=>select(chosen-1);next.onclick=()=>select(chosen+1);
        controls.append(prev,label,next);el.append(controls);
    }
    return el;
}
function render(){
 if(!count)return;
 const [a,b]=windowFor(prefix,view.scrollTop,view.clientHeight),anchor=rowAt(prefix,view.scrollTop);
 for(const id of nodes.keys())if(id<a||id>=b)remove(id);
 const ids=Array.from({length:b-a},(_,i)=>a+i),needed=[];
 for(const id of ids){
  const row=cache.get(id);if(!row)needed.push({id,variant:selected.get(id)});
  if(row&&!nodes.has(id)){const node=makeRow(row);node.style.top=prefix[id]+'px';canvas.append(node);nodes.set(id,node);observer.observe(node)}
 }
 const next=JSON.stringify(ids.map(id=>[id,selected.get(id)]));
 if(next!==signature){signature=next;pending.clear();const rid=++request;for(const x of needed)pending.set(x.id,rid);worker.postMessage({type:'window',epoch,request:rid,items:needed.sort((x,y)=>Math.abs(x.id-anchor)-Math.abs(y.id-anchor))})}
 const bytes=trimCache(cache,new Set(ids));
 $('position').textContent=(anchor+1)+' / '+count;
 $('diagnostic').textContent=nodes.size+' DOM · '+cache.size+' cached · '+(bytes/1048576).toFixed(1)+' MiB'+(pending.size?' · loading':'');
 if(!firstText&&cache.has(anchor)){firstText=true;status.textContent+=' · first text '+Math.round(performance.now()-started)+' ms'}
 if(document.activeElement!==$('number'))$('number').value=anchor+1;
 clearTimeout(saveTimer);saveTimer=setTimeout(save,300);
}
function reset(){
 clearTimeout(saveTimer);cancelAnimationFrame(frame);frame=0;cancelAnimationFrame(sizeFrame);sizeFrame=0;identity='';signature='';firstText=false;
    for(const node of nodes.values())observer.unobserve(node);
    nodes.clear();cache.clear();pending.clear();selected.clear();pendingSizes.clear();
    count=0;heights=[];prefix=new Float64Array(1);canvas.replaceChildren();canvas.style.height='0px';view.scrollTop=0;
    for(const id of ['first','last','number','jump'])$(id).disabled=true;
    $('position').textContent='0 / 0';
}
function jump(id){
    if(!count)return;id=Math.max(0,Math.min(count-1,id));view.scrollTop=prefix[id];schedule();
}
$('file').addEventListener('change',()=>{
    const f=$('file').files?.[0];if(!f)return;
    save();epoch++;worker?.terminate();reset();started=performance.now();$('file').value='';$('cancel').disabled=false;
    worker=new Worker('/reader-worker.js',{type:'module'});
    worker.onerror=e=>{status.textContent='Ошибка чтения: '+e.message;pending.clear()};
    worker.onmessage=({data:m})=>{
        if(m.epoch!==epoch)return;
        if(m.type==='progress'){status.textContent='Индексирование файла: '+m.percent+'%';return}
        if(m.type==='opened'){
            count=m.count;identity=m.identity;heights=new Float64Array(count).fill(ESTIMATE);prefix=prefixHeights(heights);canvas.style.height=(prefix[count]+view.clientHeight)+'px';
            status.textContent=m.name+' · '+count+' сообщений · только чтение';$('number').max=count;
            for(const id of ['first','last','number','jump'])$(id).disabled=false;
            let saved;try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')[identity]}catch{};view.scrollTop=saved?anchorTop(prefix,saved):0;schedule();return;
        }
        if(m.type==='row'&&m.request===request){const row=m.row;pending.delete(row.id);cache.delete(row.id);cache.set(row.id,row);remove(row.id);schedule();return}
        if(m.type==='done'&&m.request===request){pending.clear();schedule();return}
        if(m.type==='error'){status.textContent=m.text}
    };
    status.textContent='Индексирование…';worker.postMessage({type:'open',epoch,file:f});
});
view.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',()=>{if(count){const anchor=captureAnchor(prefix,view.scrollTop);for(const n of nodes.values()){observer.unobserve(n);n.remove()}nodes.clear();pendingSizes.clear();heights.fill(ESTIMATE);prefix=prefixHeights(heights);canvas.style.height=(prefix[count]+view.clientHeight)+'px';view.scrollTop=anchorTop(prefix,anchor);schedule()}});
$('first').onclick=()=>jump(0);$('last').onclick=()=>jump(count-1);
$('jump').onclick=()=>{const n=Number($('number').value);if(Number.isFinite(n))jump(Math.trunc(n)-1)};
$('number').addEventListener('keydown',e=>{if(e.key==='Enter')$('jump').click()});
mode.addEventListener('change',()=>{if(!count)return;const anchor=captureAnchor(prefix,view.scrollTop);for(const n of nodes.values()){observer.unobserve(n);n.remove()}nodes.clear();pendingSizes.clear();heights.fill(ESTIMATE);prefix=prefixHeights(heights);canvas.style.height=(prefix[count]+view.clientHeight)+'px';view.scrollTop=anchorTop(prefix,anchor);schedule()});

$('cancel').onclick=()=>{save();epoch++;worker?.terminate();worker=null;reset();$('cancel').disabled=true;status.textContent='История закрыта. Исходный файл не изменён.'};
window.addEventListener('pagehide',save);
