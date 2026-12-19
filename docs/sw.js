// The asset version and paths are generated alongside the module URLs.
const version = 'a1c1434f9466';
const files = ["advanced.css?v=a1c1434f9466","advanced.html","advanced.js?v=a1c1434f9466","app.js?v=a1c1434f9466","calculations.js?v=a1c1434f9466","car.svg?v=a1c1434f9466","drafts.js?v=a1c1434f9466","entry.js?v=a1c1434f9466","garage.js?v=a1c1434f9466","history.js?v=a1c1434f9466","icon-192.png","icon-512.png","index.html","interface.js?v=a1c1434f9466","manifest.webmanifest","mark.svg","road.png?v=a1c1434f9466","storage.js?v=a1c1434f9466","styles.css?v=a1c1434f9466","ui.js?v=a1c1434f9466","views.js?v=a1c1434f9466"];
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
