// Only an explicit request from the last open app window can bypass normal waiting.
const base=self.registration.scope;
const prefix='de-shell:'+base+':',name=prefix+'eb5884c891b2';
const assets={"credits.html":"39ae9828b7682677f1687930f5ded1d91200fee433d94e4718e6305e33a26fdc","icon-180.png":"581e2f53e08efb5960946006b503eb59e659c8e13e97d9b3a3fb206d7dce3938","icon-192.png":"fac329e6baca610073ae968649dca87320e8cafbf8d5c1f1ce00d12e52238567","icon-512.png":"013d4162c05149c3743e729f6dba1d6c60705ad9fb66789b39e9db06e7f91c37","library-4f7c701a4d10a44f.js":"4f7c701a4d10a44f416efee7f982e63fd70da76632c80ffecee88c076c143e92","manifest.webmanifest":"6cf6b8febdc6bd4c302231b585f0c5f4e03cfb2b75d39c22cec7784b0d8fce5e","index.html":"cdf3795768427ca0e107bf0b0967f5c8dac545be5fb84578f3d6bc7a162a5c86"};
self.addEventListener('message',event=>{
  const port=event.ports[0];
  if(!port||!event.source?.url?.startsWith(base))return;
  if(event.data==='updateInfo')return port.postMessage({version:'1.1.1',shell:name});
  if(event.data!=='applyUpdate')return;
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    if(windows.some(c=>c.id!==event.source.id&&c.url.startsWith(base)))return port.postMessage('other');
    const cache=await caches.open(name);
    for(const file of Object.keys(assets)){
      if(!await cache.match(new URL(file,base)))return port.postMessage('incomplete');
    }
    await self.skipWaiting();
  })());
});
async function verified(response,file){
  if(!response?.ok)return false;
  const sha=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(sha),v=>v.toString(16).padStart(2,'0')).join('')===assets[file];
}
async function fetchAsset(cache,file,previous){
  const url=new URL(file,base);
  // Reuse only byte-identical assets from this site's shell, including the first page's library.
  if(previous)for(const source of previous){
    const saved=await source.match(url);
    if(await verified(saved,file)){
      if(source!==cache)await cache.put(url,saved);
      return;
    }
  }
  const response=await fetch(url,{cache:'no-store',redirect:'error'});
  if(await verified(response,file)){
    try{await cache.put(url,response.clone())}catch(error){if(previous)throw error}
  }else if(previous)throw Error(file);
  return response;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(name);
  try{
    const previous=[cache];
    for(const key of await caches.keys())if(key!==name&&key.startsWith(prefix))previous.push(await caches.open(key));
    for(const file of Object.keys(assets))await fetchAsset(cache,file,previous);
  }catch(error){await caches.delete(name);throw error}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await self.clients.claim();
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key);
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(base))return;
  const file=req.url.slice(base.length).split('?')[0];
  const path=!file||file==='recover.html'?'index.html':file;
  if(!Object.hasOwn(assets,path))return;
  event.respondWith(caches.open(name).then(async cache=>
    (await cache.match(new URL(path,base)))||fetchAsset(cache,path)));
});
