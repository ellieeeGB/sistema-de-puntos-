// Service worker: guarda la "cáscara" de la app para que abra rápido aunque la red esté lenta.
// Los datos (Supabase) siempre van a la red: nunca se cachean.
const CACHE = 'bolo-gala-v11';
const CASCARA = ['./', 'index.html', 'styles.css', 'config.js', 'js/app.js', 'js/fx.js', 'js/ui.js', 'fonts/bodoni-moda-latin-400-normal.woff2', 'fonts/bodoni-moda-latin-400-italic.woff2', 'fonts/jost-latin-400-normal.woff2', 'fonts/jost-latin-500-normal.woff2', 'fonts/pinyon-script-latin-400-normal.woff2', 'js/api-supabase.js', 'js/api-demo.js',
  'vendor/supabase.js', 'icon.svg', 'icon-192.png', 'manifest.webmanifest'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CASCARA))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
// Red primero (para recibir cambios al instante); si no hay red, usa la copia guardada
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
