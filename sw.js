const CACHE = 'sculpted-ledger-v5';

const LOCAL_FILES = [
  './',
  './index.html',
  './transactions.html',
  './planning.html',
  './reports.html',
  './settings.html',
  './vermoegen.html',
  './manifest.json',
  './icon.svg',
  './js/db.js',
  './js/ui.js',
  './js/sync.js',
  './js/ocr.js',
  './js/quotes.js',
  './css/theme.css',
  './apple-touch-icon.png',
  './icon-192.png',
  './css/app.css',
  './js/vendor/chart.umd.min.js',
];

// Hosts that must never be intercepted (auth + graph)
const PASSTHROUGH = [
  'login.microsoftonline.com',
  'login.microsoft.com',
  'graph.microsoft.com',
  'alcdn.msauth.net',
  'alphavantage.co',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(LOCAL_FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // Never intercept auth or graph API calls
  if (PASSTHROUGH.some(h => url.hostname.includes(h))) return;

  // Network-first so updates show up immediately; the cache only serves offline
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
      }
      return res;
    }).catch(() => caches.match(e.request))
  );
});
