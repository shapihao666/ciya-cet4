// 词芽只接管自己的目录。静态页面单独存入 IndexedDB，避免同域其他站点更新时误删缓存。
const version='20261215a';
const home=self.registration.scope;
const entry=new URL('index.html',home).href;
const dbName='ciya-offline:'+home;
function saved(html) {
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open(dbName,1);
    open.onupgradeneeded=()=>open.result.createObjectStore('pages');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result;
      const tx=db.transaction('pages',html?'readwrite':'readonly');
      const store=tx.objectStore('pages');
      const action=html?store.put(html,version):store.get(version);
      tx.oncomplete=()=>{db.close();resolve(action.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
async function download(){
  const page=await fetch(entry+'?v='+version,{cache:'no-store'});
  if(!page.ok) throw Error('下载失败');
  const html=await page.text();
  if(!html.includes('<!-- ciya-cet4:'+version+' -->')||!html.includes('window.WORDS')) throw Error('页面未完整下载');
  await saved(html);
  return html;
}
self.addEventListener('install',event=>event.waitUntil(download().then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  url.search='';
  url.hash='';
  if(event.request.method!=='GET'||event.request.mode!=='navigate'||![home,entry].includes(url.href)) return;
  event.respondWith((async()=>{
    try {
      const html=await saved()||await download();
      return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8'}});
    } catch {return fetch(event.request)}
  })());
});
self.addEventListener('message',event=>{
  if(event.data==='check' && event.ports[0]){
    const port=event.ports[0];
    event.waitUntil(saved().then(html=>port.postMessage(!!html)).catch(()=>port.postMessage(false)));
  }
});

