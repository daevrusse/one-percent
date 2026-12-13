/* ONE% · Service Worker: caché offline, Web Push y acciones de notificación */
const CACHE = 'onepercent-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

// Red primero para HTML; caché primero para recursos estáticos con hash
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});

// Web Push desde el servidor (Supabase Edge Function)
self.addEventListener('push', (e) => {
  let data = {};
  try {
    data = e.data ? e.data.json() : {};
  } catch {
    data = { title: 'ONE%', body: e.data ? e.data.text() : '' };
  }
  const title = data.title || 'ONE%';
  e.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || 'Tu versión del futuro se construye con lo que haces hoy.',
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: data.tag,
      data: { url: data.url || './#/', tag: data.tag },
      actions: [
        { action: 'open', title: 'Abrir' },
        { action: 'snooze', title: 'Posponer 15 min' },
      ],
    }),
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { url = './#/', tag = '' } = e.notification.data || {};
  e.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (e.action === 'snooze') {
        if (all.length) all.forEach((c) => c.postMessage({ type: 'snooze', tag }));
        else await self.clients.openWindow(`./?snooze=${encodeURIComponent(tag)}#/`);
        return;
      }
      const client = all[0];
      if (client) {
        client.postMessage({ type: 'navigate', url });
        return client.focus();
      }
      return self.clients.openWindow(url);
    })(),
  );
});
