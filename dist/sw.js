// Only an anonymous offline page is cached. Never cache API, auth or purchased files.
const CACHE='krinzh-offline-v1';
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.add('/offline.html')).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('krinzh-offline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const u=new URL(event.request.url);if(event.request.method!=='GET'||u.origin!==self.location.origin||event.request.mode!=='navigate'||u.pathname.startsWith('/api/'))return;event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html')));});
