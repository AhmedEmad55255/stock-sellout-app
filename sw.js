/* Stock & Sellout service worker
 * Resilient install: only cache files that actually exist.
 * External libraries remain network-loaded by the app's CDN fallback.
 */
const CACHE_NAME = 'seb-stock-sellout-v8';
const APP_SHELL = ['./', './index.html', './manifest.json', './icons/icon.svg', './xlsx.full.min.js', './exceljs.min.js', './html2canvas.min.js', './jspdf.umd.min.js', './data/model-catalog.json', './model-template.gz.b64'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Cache shell files independently: one missing optional file must not
    // abort installation of the entire PWA.
    await Promise.allSettled(APP_SHELL.map((url) => cache.add(url)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('seb-stock-sellout-') && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const isPage = request.mode === 'navigate' || url.pathname.endsWith('/index.html');

    // Network-first app pages ensure published updates reach existing users.
    if (isPage) {
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        if (response && response.ok && response.type === 'basic') {
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        return (await cache.match(request)) || (await cache.match('./index.html')) || Response.error();
      }
    }

    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === 'basic') {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch (error) {
      return Response.error();
    }
  })());
});
