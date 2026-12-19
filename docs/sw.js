// The asset version and paths are generated alongside the module URLs.
const version = '34d452b14b33';
const files = ["advanced.css?v=34d452b14b33","advanced.html","advanced.js?v=34d452b14b33","app.js?v=34d452b14b33","calculations.js?v=34d452b14b33","car.svg?v=34d452b14b33","drafts.js?v=34d452b14b33","entry.js?v=34d452b14b33","forecast.js?v=34d452b14b33","garage.js?v=34d452b14b33","history.js?v=34d452b14b33","icon-192.png","icon-512.png","index.html","interface.js?v=34d452b14b33","manifest.webmanifest","mark.svg","road.png?v=34d452b14b33","storage.js?v=34d452b14b33","styles.css?v=34d452b14b33","ui.js?v=34d452b14b33","views.js?v=34d452b14b33"];
const prefix = 'roadbook-' + self.registration.scope + '-';
const name = prefix + version;
const urls = new Set(files.map(file => new URL(file, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(name).then(cache =>
    cache.addAll([...urls].map(url => new Request(url, {cache:'reload'})))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== name) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const target = new URL(request.url);
  if (target.href === self.registration.scope) target.pathname += 'index.html';
  if (!urls.has(target.href)) return;
  event.respondWith(caches.open(name).then(async cache => (await cache.match(target.href)) ?? fetch(request)));
});
