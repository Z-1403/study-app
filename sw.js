/* Study offline shell. Change the version when publishing a new build. */
'use strict';
const base = new URL('./',self.location.href);
const prefix = 'study-offline-' + base.pathname + '::';
const name = prefix + '2026.12.22.3w';
const page = new URL('index.html',base).href;
const files = ['index.html','manifest.json','icon-180.png','icon-192.png','icon-512.png'].map(p=>new URL(p,base).href);
function isStudy(response,html) {
  return response.ok && /text\/html/i.test(response.headers.get('content-type')||'') &&
    html.includes('name="study-shell"') && html.includes('id="snapshot">null<') && html.includes('</html>');
}
async function populate() {
  const cache=await caches.open(name);
  const responses=await Promise.all(files.map(async (url,i)=>{
    const response=await fetch(url,{cache:'reload',credentials:'same-origin'});
    if(!response.ok || (!i && !isStudy(response,await response.clone().text()))) throw Error('Invalid app shell');
    if(i===1) await response.clone().json();
    if(i>1 && !response.headers.get('content-type')?.includes('image/png')) throw Error('Icon unavailable');
    return response;
  }));
  await Promise.all(files.map((file,i)=>cache.put(file,responses[i])));
}
self.addEventListener('install',event=>event.waitUntil(populate().then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith(prefix)&&key!==name) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('message',event=>{
  if(event.data!=='check-study' || !event.ports[0])return;
  event.waitUntil((async()=>{
    try{
      let cache=await caches.open(name);
      if(!(await Promise.all(files.map(f=>cache.match(f)))).every(Boolean))await populate();
      event.ports[0].postMessage('ready');
    }catch{event.ports[0].postMessage('unavailable')}
  })());
});
async function openStudy(){
  const cache=await caches.open(name);
  const local=await cache.match(page);
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),3500);
  try{
    const res=await fetch(page,{cache:'no-cache',signal:controller.signal});
    if(isStudy(res,await res.clone().text())){
      try{await cache.put(page,res.clone())}catch{}
      return res;
    }
    return local||res;
  }catch(error){if(local)return local;throw error}
  finally{clearTimeout(timeout)}
}
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const target=new URL(req.url);
  target.search='';target.hash='';
  if(req.mode==='navigate'&&(target.href===page||target.href===base.href)){
    event.respondWith(openStudy());
  }else if(files.slice(1).includes(target.href)){
    event.respondWith(caches.open(name).then(async c=>(await c.match(target.href))||fetch(req)));
  }
});
