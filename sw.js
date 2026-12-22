/* Keeps the app working with no signal. The page is fetched fresh when online, so
   new versions show up right away; everything else is served from cache and refreshed. */
var PREFIX = 'op-omer-', CACHE = PREFIX + 'v1';
var CORE = ['./', 'manifest.webmanifest', 'icon-180.jpg', 'icon-64.jpg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  var ours = url.origin === location.origin, font = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!ours && !font) return;

  var fresh = caches.open(CACHE).then(function (c) {
    return fetch(req).then(function (r) {
      if (r.ok || r.type === 'opaque') return c.put(req.mode === 'navigate' ? './' : req, r.clone()).then(function () { return r; });
      return r;
    });
  });
  if (req.mode === 'navigate') {
    /* Weak gym signal: stop waiting after 3 seconds and use the saved copy. */
    var slow = new Promise(function (res) { setTimeout(res, 3000); }).then(function () { return caches.match('./'); });
    e.respondWith(Promise.race([fresh, slow]).then(function (r) { return r || fresh; }).catch(function () { return caches.match('./'); }));
  } else {
    e.respondWith(caches.match(req).then(function (hit) { return hit || fresh; }));
    e.waitUntil(fresh.catch(function () {}));
  }
});
