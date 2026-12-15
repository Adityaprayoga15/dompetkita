const CACHE = 'dompetkita-v35';
const CORE = ['./', 'index.html', 'admin.html', 'style.css', 'app.js', 'pro.js', 'license.js', 'quick.js', 'bills.js', 'settings.js', 'charts.js', 'manifest.json', 'Icon DompetKita 192x192px.png', 'Icon DompetKita 512x512px.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
});
