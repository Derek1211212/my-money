const C='money-v5';
const FILES=['./','plus.js?v=5','index.html','style.css?v=5','app.js?v=5','manifest.json','vault-192.png','vault-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES))));
// Try the internet first so updates arrive; use the saved copy when offline
self.addEventListener('fetch',e=>e.respondWith(
  fetch(e.request,{cache:'no-cache'}).then(r=>{const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy));return r})
  .catch(()=>caches.match(e.request))));
