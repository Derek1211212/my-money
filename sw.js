const C='money-v1';
const FILES=['./','index.html','style.css','app.js','manifest.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES))));
// Try the internet first so updates arrive; use the saved copy when offline
self.addEventListener('fetch',e=>e.respondWith(
  fetch(e.request).then(r=>{const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy));return r})
  .catch(()=>caches.match(e.request))));
