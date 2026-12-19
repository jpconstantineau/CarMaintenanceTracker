// The asset version and paths are generated alongside the module URLs.
const version = 'd65a2bfdf465';
const files = ["advanced.css?v=d65a2bfdf465","advanced.html","advanced.js?v=d65a2bfdf465","app.js?v=d65a2bfdf465","calculations.js?v=d65a2bfdf465","car.svg","entry.js?v=d65a2bfdf465","garage.js?v=d65a2bfdf465","history.js?v=d65a2bfdf465","icon-192.png","icon-512.png","index.html","interface.js?v=d65a2bfdf465","manifest.webmanifest","mark.svg","road.png","storage.js?v=d65a2bfdf465","styles.css?v=d65a2bfdf465","ui.js?v=d65a2bfdf465","views.js?v=d65a2bfdf465"];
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
