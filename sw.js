/* Yip Yip offline support, for the copy that lives on a phone.

   Only used when the app is hosted as plain files (publish_phone.py makes that copy).
   With server.py on the Mac this never registers.

   - The app's own files: ask the network first so updates arrive, but only wait a moment.
     With a weak signal or none, the saved copy opens straight away.
   - Fonts: use the saved copy, refresh it quietly.                                          */
const CACHE = 'yipyip-55e7f99d4c'; // publish_phone.py replaces this with a fingerprint of the files
const FONTS = 'yipyip-fonts';
const SHELL = [
  './',
  'index.html',
  'css/styles.css',
  'js/seed.js',
  'js/seed-mine.js',
  'js/ui.js',
  'js/store.js',
  'js/updates.js',
  'js/sync.js',
  'js/views.js',
  'js/actions.js',
  'js/app.js',
  'assets/logo.svg',
  'assets/icon-180.png',
  'assets/icon-192.png',
  'manifest.webmanifest',
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const WAIT_MS = 3000;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== FONTS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function appFile(req) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(req, { ignoreSearch: true });
  const fresh = fetch(req).then((res) => {
    if (res.ok && !new URL(req.url).search) cache.put(req, res.clone());
    return res;
  });
  if (!saved) return fresh.catch(() => cache.match('index.html'));
  fresh.catch(() => {}); // a failure here is expected when offline
  const patience = new Promise((resolve, reject) => setTimeout(reject, WAIT_MS));
  return Promise.race([fresh, patience]).catch(() => saved);
}

async function font(req) {
  const cache = await caches.open(FONTS);
  const saved = await cache.match(req);
  const fresh = fetch(req).then((res) => {
    if (res.ok) cache.put(req, res.clone());
    return res;
  });
  if (!saved) return fresh;
  fresh.catch(() => {});
  return saved;
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (FONT_HOSTS.includes(url.hostname)) return e.respondWith(font(e.request));
  if (url.origin !== location.origin || url.pathname.includes('/api/')) return;
  e.respondWith(appFile(e.request));
});

/* The page tells us which font files it loaded before this worker took over, so the very
   first visit is enough to work offline. */
self.addEventListener('message', (e) => {
  const urls = (e.data && e.data.fonts) || [];
  e.waitUntil(
    caches.open(FONTS).then((cache) =>
      Promise.all(
        urls
          .filter((u) => FONT_HOSTS.includes(new URL(u).hostname))
          .map((u) =>
            cache.match(u).then(
              (hit) =>
                hit ||
                fetch(u)
                  .then((res) => res.ok && cache.put(u, res))
                  .catch(() => {})
            )
          )
      )
    )
  );
});
