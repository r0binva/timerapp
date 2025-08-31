self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open('app-cache-v3').then((cache) => cache.addAll([
      './',
      './index.html',
      './manifest.webmanifest',
      './assets/icon-192.png',
      './assets/icon-512.png',
      './assets/icon-180.png'
    ]))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((resp) => {
      return resp || fetch(event.request).then((response) => { caches.open('app-cache-v3').then(c=>c.put(event.request, response.clone()));
        return response;
      }).catch(() => {
        return new Response('<h1>Offline</h1><p>Innehåll ej tillgängligt.</p>', { headers:{'Content-Type':'text/html'}});
      });
    })
  );
});