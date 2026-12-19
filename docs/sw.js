// The asset version and paths are generated alongside the module URLs.
const version = 'f1e7593636be';
const files = ["advanced.css?v=f1e7593636be","advanced.html","advanced.js?v=f1e7593636be","app.js?v=f1e7593636be","calculations.js?v=f1e7593636be","car.svg?v=f1e7593636be","entry.js?v=f1e7593636be","garage.js?v=f1e7593636be","history.js?v=f1e7593636be","icon-192.png","icon-512.png","index.html","interface.js?v=f1e7593636be","manifest.webmanifest","mark.svg","road.png?v=f1e7593636be","storage.js?v=f1e7593636be","styles.css?v=f1e7593636be","ui.js?v=f1e7593636be","views.js?v=f1e7593636be"];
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
