const V='pl-576e2fd1e0',F='pl-font-72bfc3dc';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(['/','/en/','/assets/site.css?v=107bcd38','/assets/site.js?v=8cfbd2df'])).catch(()=>{}))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!==F).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return;
  if(r.mode==='navigate'){
    e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res})
      .catch(()=>caches.match(r).then(m=>m||caches.match(u.pathname.startsWith('/en/')?'/en/':'/'))));
    return;
  }
  if(/\.woff2$/.test(u.pathname)){   // 글꼴은 바뀌면 주소(?v=)가 바뀐다: 한 번 받으면 다시 받지 않는다
    e.respondWith(caches.open(F).then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res}))));
    return;
  }
  if(/\.(css|js|png|webmanifest)$/.test(u.pathname)){
    e.respondWith(caches.open(V).then(c=>c.match(r).then(m=>{const f=fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res}).catch(()=>m);return m||f})));
  }
});
