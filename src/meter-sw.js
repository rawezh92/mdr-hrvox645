/* Lets the meter page open with no signal (basements). Network first; the saved copy is used only when offline.
   Only the meter page's own files are kept; the main site is not touched. */
const C = 'st-meter-v1';
const FILES = ['meter.html', 'meter.js', 'meter.css', 'config.js', 'readers.json', 'meter.enc.json', 'logo-service-time.svg', 'logo-service-time-dark.svg', 'favicon.svg', 'meter.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const name = u.pathname.split('/').pop();
  if (!FILES.includes(name)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request, {ignoreSearch:true}).then(r => r || caches.match(name))));
});
