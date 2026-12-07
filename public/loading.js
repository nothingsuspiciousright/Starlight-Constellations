// Delayed, operation-bound loader. No minimum duration and no synthetic progress.
const jobs=new Map();let serial=0,timer=0,shown=false;
const dialog=()=>document.getElementById('starlight-loading');
function paint(){
 const d=dialog();if(!d)return;
 const job=[...jobs.values()].at(-1);
 if(!job){clearTimeout(timer);timer=0;shown=false;if(d.open)d.close();return}
 if(!shown)return;
 d.querySelector('#loading-title').textContent=job.title;
 d.querySelector('#loading-detail').textContent=job.detail??'';
 const p=d.querySelector('#loading-progress');
 p.hidden=!(Number.isFinite(job.total)&&job.total>0);
 if(!p.hidden){p.max=job.total;p.value=Math.min(job.total,Math.max(0,job.done??0))}
 if(!d.open){try{d.showModal()}catch{shown=false}}
}
export function beginLoading(title='Initializing…',options={}){
 const id=++serial,j={title,...options};jobs.set(id,j);
 if(!timer&&!shown)timer=setTimeout(()=>{timer=0;shown=true;paint()},350);
 paint();
 let ended=false;
 return {update(patch){if(ended)return;Object.assign(j,patch);paint()},end(){if(ended)return;ended=true;jobs.delete(id);paint()}};
}
dialog()?.addEventListener('cancel',e=>e.preventDefault());
