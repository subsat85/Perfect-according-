// Offline support: precache the whole app shell, serve cache-first, and
// refresh in the background. No push, no notifications, no background sync.
const VERSION = 'breathe-v1.0.0';
const SHELL = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'js/app.js', 'js/core.js', 'js/fmt.js', 'js/store.js', 'js/ui.js', 'js/icons.js',
  'js/screens-quit.js', 'js/screens-dive.js', 'js/screens-more.js',
  'assets/art/ocean-wide.webp', 'assets/art/surface.webp', 'assets/art/diver-wide.webp',
  'assets/art/deep.webp', 'assets/art/diver-close.webp', 'assets/art/diver-close-band.webp',
  'assets/icons/icon-180.png', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/maskable-512.png',
  ...['arabic', 'latin'].flatMap((s) => [400, 500, 600, 700].map((w) => `assets/fonts/ibm-plex-sans-arabic-${s}-${w}-normal.woff2`)),
];

self.addEventListener('install', (e) => {
  // cache: 'reload' bypasses the browser's HTTP cache (GitHub Pages sends
  // max-age=600), so a new version never precaches stale or mixed files.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('breathe-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const isNav = req.mode === 'navigate';
    const cached = await cache.match(isNav ? 'index.html' : req, { ignoreSearch: true });
    // background refresh revalidates with the server instead of the HTTP cache
    const network = fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res.ok && res.type === 'basic') cache.put(isNav ? 'index.html' : req, res.clone());
      return res;
    }).catch(() => null);
    if (cached) { e.waitUntil(network); return cached; }
    return (await network) || new Response('Offline', { status: 503 });
  })());
});
