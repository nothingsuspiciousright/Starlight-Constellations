// Serial, debounced identity writes. The server revision is supplied by the
// caller and advanced only after acknowledgement. Never discard a failed edit.
const pending=new Set();
export function hasPendingIdentityEdits(){return pending.size>0}
export async function flushIdentityEdits(){while(pending.size)await Promise.all([...pending].map(editor=>editor.flush()))}
export function createIdentityAutosave({snapshot,write,onState=()=>{},delay=650,initial=null,schedule=setTimeout,cancel=clearTimeout}){
 let version=0,committed=0,last=initial,timer=null,running=null;
 const holds=new Set();
 const dirty=()=>version!==committed||holds.size>0;
 const update=()=>{if(dirty())pending.add(editor);else pending.delete(editor)};
 function stop(){if(timer!==null){cancel(timer);timer=null}}
 function changed(){version++;update();onState('pending');stop();timer=schedule(()=>{timer=null;void flush().catch(()=>{})},delay)}
 function hold(task){holds.add(task);update();onState('pending');const release=()=>{holds.delete(task);update()};task.then(release,release)}
 function flush(){
  stop();if(running)return running;
  if(!dirty())return Promise.resolve();
  running=Promise.resolve().then(async()=>{
   while(dirty()){
    if(holds.size)await Promise.allSettled([...holds]);
    if(version===committed)continue;
    const target=version,value=JSON.stringify(snapshot());
    if(value!==last){onState('saving');await write(JSON.parse(value));last=value}
    committed=target;update();
   }
   onState('saved');
  }).catch(error=>{onState('error',error);throw error}).finally(()=>{running=null;update()});
  return running;
 }
 const editor={changed,hold,flush,get dirty(){return dirty()}};return editor;
}
if(typeof window!=='undefined'){
 window.addEventListener('beforeunload',e=>{if(hasPendingIdentityEdits()){e.preventDefault();e.returnValue=''}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')void flushIdentityEdits().catch(()=>{})});
}

 // A chat-scoped selection uses the latest revision of that same chat.
 // Never apply a pending selection to another chat or overwrite unrelated links.
 export function createChatLoreAutosave({story,readStory,bindStory,selection,onState,schedule,cancel}){
  return createIdentityAutosave({snapshot:()=>({lorebooks:[...new Set(selection())]}),initial:JSON.stringify({lorebooks:[...new Set(story.identity?.lorebooks??[])]}),delay:150,schedule,cancel,onState,write:async({lorebooks})=>{
   const current=readStory();
   if(!current||current.id!==story.id||current.assistant)throw Error('Открой исходную историю, чтобы сохранить лорбуки.');
   await bindStory(current,{...current.identity,lorebooks});
  }});
 }
