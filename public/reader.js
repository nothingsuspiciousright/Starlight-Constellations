import {prefixHeights,rowAt,windowFor,storyText} from './reader-core.js';
const $=id=>document.getElementById(id);
const view=$('viewport'),canvas=$('canvas'),status=$('status'),mode=$('mode');
let worker,epoch=0,count=0,heights=[],prefix=new Float64Array(1),frame=0,request=0,pending=new Map(),cache=new Map(),nodes=new Map(),selected=new Map(),pendingSizes=new Map(),sizeFrame=0;
const MAX_CACHE=96,ESTIMATE=520;
const observer=new ResizeObserver(entries=>{
    for(const e of entries){
        const id=Number(e.target.dataset.id);
        if(nodes.get(id)!==e.target)continue;
        const h=Math.max(30,e.target.getBoundingClientRect().height+12);
        pendingSizes.set(id,h);
    }
    if(!sizeFrame)sizeFrame=requestAnimationFrame(applySizes);
});
function applySizes(){
    sizeFrame=0;if(!count||!pendingSizes.size)return;
    const anchor=rowAt(prefix,view.scrollTop),offset=view.scrollTop-prefix[anchor];let changed=false;
    for(const [id,h] of pendingSizes){if(id<count&&Math.abs(heights[id]-h)>1){heights[id]=h;changed=true}}
    pendingSizes.clear();if(!changed)return;
    prefix=prefixHeights(heights);canvas.style.height=prefix[count]+'px';
    for(const [id,node] of nodes)node.style.top=prefix[id]+'px';
    view.scrollTop=prefix[anchor]+Math.min(offset,Math.max(0,heights[anchor]-1));schedule();
}
function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;render()})}
function textEl(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=text;return e}
function makeRow(row){
    const el=document.createElement('article');el.className='message '+row.role;el.dataset.id=row.id;
    const heading=textEl('div','heading',row.name+' · #'+(row.id+1));
    if(row.date)heading.title=row.date;
    const body=textEl('div','body',storyText(row.text,mode.value).replace(/\u2800/g,' '));
    el.append(heading,body);
    if(row.swipeCount>1){
        const controls=document.createElement('div');controls.className='swipes';
        const chosen=selected.get(row.id)?.index??Math.min(row.swipeCount-1,Math.max(0,row.chosen));
        const prev=textEl('button','','☾'),next=textEl('button','','☽'),label=textEl('span','',(chosen+1)+' / '+row.swipeCount);
        prev.disabled=chosen<=0;next.disabled=chosen>=row.swipeCount-1;
        prev.setAttribute('aria-label','Предыдущий вариант');next.setAttribute('aria-label','Следующий вариант');
        const select=i=>{prev.disabled=next.disabled=true;worker.postMessage({type:'swipe',epoch,id:row.id,index:i})};
        prev.onclick=()=>select(chosen-1);next.onclick=()=>select(chosen+1);
        controls.append(prev,label,next);el.append(controls);
    }
    return el;
}
function render(){
    if(!count)return;
    const [a,b]=windowFor(prefix,view.scrollTop,view.clientHeight);
    const anchor=rowAt(prefix,view.scrollTop);
    for(const [id,node] of nodes)if(id<a||id>=b){observer.unobserve(node);node.remove();nodes.delete(id)}
    const needed=[];
    for(let id=a;id<b;id++){
        if(!cache.has(id)){if(!pending.has(id))needed.push(id);continue}
        if(!nodes.has(id)){
            const base=cache.get(id),variant=selected.get(id),row=variant?{...base,text:variant.text}:base;
            const node=makeRow(row);node.style.top=prefix[id]+'px';
            canvas.append(node);nodes.set(id,node);observer.observe(node);
        }
    }
    if(needed.length){
        const rid=++request;for(const id of needed)pending.set(id,rid);
        worker.postMessage({type:'read',epoch,request:rid,ids:needed});
    }
    for(const id of cache.keys()){if(cache.size<=MAX_CACHE)break;if(id<a||id>=b)cache.delete(id)}
    $('position').textContent=(anchor+1)+' / '+count;
    $('diagnostic').textContent=nodes.size+' DOM · '+cache.size+' cached'+(pending.size?' · loading '+pending.size:'');
    if(document.activeElement!==$('number'))$('number').value=anchor+1;
}
function reset(){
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
    epoch++;worker?.terminate();reset();
    worker=new Worker('/reader-worker.js',{type:'module'});
    worker.onerror=e=>{status.textContent='Ошибка чтения: '+e.message;pending.clear()};
    worker.onmessage=({data:m})=>{
        if(m.epoch!==epoch)return;
        if(m.type==='progress'){status.textContent='Индексирование файла: '+m.percent+'%';return}
        if(m.type==='opened'){
            count=m.count;heights=new Float64Array(count).fill(ESTIMATE);prefix=prefixHeights(heights);canvas.style.height=prefix[count]+'px';
            status.textContent=m.name+' · '+count+' сообщений · только чтение';$('number').max=count;
            for(const id of ['first','last','number','jump'])$(id).disabled=false;
            jump(0);return;
        }
        if(m.type==='rows'){
            for(const row of m.rows){if(pending.get(row.id)!==m.request)continue;pending.delete(row.id);cache.set(row.id,row)}
            schedule();return;
        }
        if(m.type==='swipe'){
            selected.delete(m.id);selected.set(m.id,{index:m.index,text:m.text});while(selected.size>32)selected.delete(selected.keys().next().value);
            const node=nodes.get(m.id);if(node){observer.unobserve(node);node.remove();nodes.delete(m.id)}schedule();return;
        }
        if(m.type==='error'){status.textContent=m.text}
    };
    status.textContent='Индексирование…';worker.postMessage({type:'open',epoch,file:f});
});
view.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',()=>{if(count){const anchor=rowAt(prefix,view.scrollTop);for(const n of nodes.values()){observer.unobserve(n);n.remove()}nodes.clear();pendingSizes.clear();heights.fill(ESTIMATE);prefix=prefixHeights(heights);canvas.style.height=prefix[count]+'px';jump(anchor)}});
$('first').onclick=()=>jump(0);$('last').onclick=()=>jump(count-1);
$('jump').onclick=()=>{const n=Number($('number').value);if(Number.isFinite(n))jump(Math.trunc(n)-1)};
$('number').addEventListener('keydown',e=>{if(e.key==='Enter')$('jump').click()});
mode.addEventListener('change',()=>{if(!count)return;const anchor=rowAt(prefix,view.scrollTop);for(const n of nodes.values()){observer.unobserve(n);n.remove()}nodes.clear();pendingSizes.clear();heights.fill(ESTIMATE);prefix=prefixHeights(heights);canvas.style.height=prefix[count]+'px';jump(anchor)});
