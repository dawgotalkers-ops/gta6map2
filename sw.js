const SHELL_CACHE = 'gta6-minimap-shell-v2';
const TILE_CACHE = 'gta6-offline-tiles-v1';
const SHELL_FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_FILES)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = event.request.url;

  // Serve ArcGIS map tiles from downloaded offline cache first when available
  if (url.includes('arcgisonline.com') && url.includes('/tile/')) {
    event.respondWith(
      caches.open(TILE_CACHE).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        try {
          const resp = await fetch(event.request);
          if (resp && resp.ok) cache.put(event.request, resp.clone());
          return resp;
        } catch (e) {
          return new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  // Network-first with offline cache fallback for app shell & CDN libs
  event.respondWith(
    fetch(event.request)
      .then((resp) => {
        if (resp && resp.ok && (url.startsWith(self.location.origin) || url.includes('unpkg.com') || url.includes('cdn.tailwindcss.com'))) {
          const clone = resp.clone();
          caches.open(SHELL_CACHE).then((c) => c.put(event.request, clone)).catch(() => {});
        }
        return resp;
      })
      .catch(() => caches.match(event.request))
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
