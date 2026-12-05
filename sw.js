/* Tasky service worker.
 * Each build gets its own cache ("tasky-<version>-<sha>", injected by scripts/postbuild.py),
 * holding every file of that build (precache.json). A new build installs in the background
 * and WAITS; the app shows "update available" and only switches when the user taps Update
 * (message SKIP_WAITING). Until then the old build keeps working, fully offline.
 */
const VERSION = 'tasky-2.3.2-755e6ef';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      let files = ['./', 'index.html'];
      try {
        const res = await fetch('precache.json', { cache: 'no-store' });
        if (res.ok) files = files.concat(await res.json());
      } catch (e) {
        /* dev build without precache.json */
      }
      // Cache one by one so a single failure does not abort the install.
      await Promise.all(files.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => null)));
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tasky-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Update checks always go to the network.
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/precache.json')) {
    event.respondWith(fetch(req, { cache: 'no-store' }).catch(() => new Response('{}', { headers: { 'Content-Type': 'application/json' } })));
    return;
  }

  // App shell: the cached index.html of THIS build (the build only changes when the user taps Update).
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(VERSION).then((c) =>
        c.match('index.html').then((hit) => hit || fetch(req).catch(() => c.match('./'))),
      ),
    );
    return;
  }

  // Data files: stale-while-revalidate so new occasions/quotes arrive without an app update.
  const isData = url.pathname.includes('/data/');
  event.respondWith(
    caches.open(VERSION).then((cache) =>
      cache.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        if (cached && !isData) return cached;
        return cached || network;
      }),
    ),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((list) => {
      for (const c of list) if ('focus' in c) return c.focus();
      return self.clients.openWindow('./');
    }),
  );
});
