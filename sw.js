// ═══════════════════════════════════════
// SERVICE WORKER — Labirinto Mágico PWA
// ═══════════════════════════════════════
const CACHE = 'labirinto-v28';
const ASSETS = [
  './',
  './index.html',
  './estilos.css',
  './Pixel.ttf', './icons.ttf',
  './script.js',
  './modes.js',
  './campaign.js',
  './progression.js',
  './worlds.png',
  './logo.png',
  './combat.js',
  './encounters.js',
  './bosses.png',
  './forms.png',
  './objects.js',
  './objects.png',
  './wildlife.png',
  './forest.png',
  './heroes.js',
  './heroes.png',
  './extras.png',
  './steps.png',
  './effects.js',
  './scenery.js',
  './manifest.json',
  './labirinto-v1.gif',
  './fantasma.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('labirinto-') && k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  // Fontes: cache-first
  if (e.request.url.includes('fonts.')) {
    e.respondWith(
      caches.match(e.request).then(r => r || fetch(e.request).then(res => {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return res;
      }))
    );
    return;
  }
  // Demais: network-first, fallback cache
  e.respondWith(
    fetch(e.request).then(res => {
      if (res && res.status === 200) {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
      }
      return res;
    }).catch(() => caches.match(e.request))
  );
});
