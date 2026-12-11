// AFTERLIGHT service worker (ARCHITECTURE 20): offline play for the PWA. Hand-written; the build replaces the
// precache list and the version below with the files of that build (vite.config.ts, plugin `afterlight-pwa`).
// It is registered only in the browser build, never inside the Android app (src/app/pwa.ts).
'use strict';
const VERSION = 'dev';
const PRECACHE = [];
const CACHE = 'afterlight-' + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map((p) => new URL(p, self.registration.scope).href))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('afterlight-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // the game is one page: answer navigations from the cached shell, refresh it in the background
    event.respondWith(caches.open(CACHE).then(async (cache) => {
      const shell = await cache.match(new URL('./', self.registration.scope).href) || await cache.match(new URL('index.html', self.registration.scope).href);
      const fresh = fetch(req).then((res) => { if (res.ok) cache.put(new URL('./', self.registration.scope).href, res.clone()); return res; }).catch(() => null);
      return shell || (await fresh) || Response.error();
    }));
    return;
  }
  // hashed build assets never change: cache first
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok && url.pathname.includes('/assets/')) caches.open(CACHE).then((cache) => cache.put(req, res.clone()));
    return res;
  })));
});
