// Pin requests to the instance that served this document, never to the latest
// instance discovered in another tab. Only explicit reload changes the pin.
(()=>{
 const instance=document.querySelector('meta[name="starlight-instance"]')?.content;
 const original=window.fetch.bind(window);
 let notified=false;
 function stale(){
  if(notified)return;notified=true;
  const show=()=>{
   const notice=document.createElement('div');notice.className='library-session-notice';notice.setAttribute('role','alert');
   const message=document.createElement('span');message.textContent='Starlight перезапущена или библиотека изменена. Скопируй несохранённый черновик перед обновлением.';
   const button=document.createElement('button');button.type='button';button.textContent='Обновить';button.onclick=()=>location.reload();
   notice.append(message,button);document.body.append(notice);
  };
  if(document.body)show();else document.addEventListener('DOMContentLoaded',show,{once:true});
 }
 window.fetch=async(input,init)=>{
  const url=new URL(input instanceof Request?input.url:input,location.href);
  if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return original(input,init);
  const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));
  headers.set('X-Starlight-Instance',instance??'unavailable');
  const response=await original(input,{...init,headers});
  if(response.status===409){try{if((await response.clone().json()).code==='STALE_LIBRARY_SESSION')stale()}catch{}}
  return response;
 };
})();
