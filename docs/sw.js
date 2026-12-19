// The asset version and paths are generated alongside the module URLs.
const version = 'cfe7877c96bb';
const files = ["advanced.css?v=cfe7877c96bb","advanced.html","advanced.js?v=cfe7877c96bb","app.js?v=cfe7877c96bb","calculations.js?v=cfe7877c96bb","car.svg?v=cfe7877c96bb","entry.js?v=cfe7877c96bb","garage.js?v=cfe7877c96bb","history.js?v=cfe7877c96bb","icon-192.png","icon-512.png","index.html","interface.js?v=cfe7877c96bb","manifest.webmanifest","mark.svg","road.png?v=cfe7877c96bb","storage.js?v=cfe7877c96bb","styles.css?v=cfe7877c96bb","ui.js?v=cfe7877c96bb","views.js?v=cfe7877c96bb"];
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
