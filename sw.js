// Only cache the frame itself. The page manages schedule snapshots and scores.
const cacheName = 'sports-frame-shell-v1';
const files = ['/', '/index.html', '/style.css', '/script.js', '/catalog.json'];
self.addEventListener('install', event => {
    event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files))
        .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
    event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    if (url.origin !== self.location.origin || event.request.method !== 'GET' ||
        !files.includes(url.pathname)) return;
    event.respondWith((async () => {
        const cache = await caches.open(cacheName);
        try {
            const response = await fetch(event.request);
            if (!response.ok) return await cache.match(url.pathname) || response;
            await cache.put(url.pathname, response.clone()).catch(() => {});
            return response;
        } catch {
            return await cache.match(url.pathname) || Response.error();
        }
    })());
});
