const C='money-v4';
const FILES=['./','index.html','style.css?v=4','app.js?v=4','manifest.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES))));
// Try the internet first so updates arrive; use the saved copy when offline
self.addEventListener('fetch',e=>e.respondWith(
  fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy))}return r})
  .catch(()=>caches.match(e.request))));
