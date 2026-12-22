// The new worker waits for all old tabs to close. A partial install cannot replace them.
const base=self.registration.scope;
const prefix='de-shell:'+base+':',name=prefix+'84baba18daa4';
const assets={"credits.html":"39ae9828b7682677f1687930f5ded1d91200fee433d94e4718e6305e33a26fdc","icon-180.png":"581e2f53e08efb5960946006b503eb59e659c8e13e97d9b3a3fb206d7dce3938","icon-192.png":"fac329e6baca610073ae968649dca87320e8cafbf8d5c1f1ce00d12e52238567","icon-512.png":"013d4162c05149c3743e729f6dba1d6c60705ad9fb66789b39e9db06e7f91c37","manifest.webmanifest":"6cf6b8febdc6bd4c302231b585f0c5f4e03cfb2b75d39c22cec7784b0d8fce5e","index.html":"d41cd81be38d96b7895563041014e2c27c27b37b7db14c87334a20f283cafd98"};
async function fetchAsset(cache,file,installing){
  const url=new URL(file,base);
  const response=await fetch(url,{cache:'no-store',redirect:'error'});
  const sha=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
  const digest=Array.from(new Uint8Array(sha),v=>v.toString(16).padStart(2,'0')).join('');
  if(response.ok&&digest===assets[file]){
    try{await cache.put(url,response.clone())}catch(error){if(installing)throw error}
  }else if(installing)throw Error(file);
  return response;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(name);
  try{
    for(const file of Object.keys(assets))await fetchAsset(cache,file,true);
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
    (await cache.match(new URL(path,base)))||fetchAsset(cache,path,false)));
});
