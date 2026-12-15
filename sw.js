'use strict';
var VERSION = 'sagandzuri-v22';
var SHELL = ['./', './index.html', './offline.html', './css/reset.css', './css/tokens.css', './css/page.css', './css/style.css',
  './js/theme.js', './js/app.js', './manifest.json', './favicon/favicon-32x32.png', './favicon/icon-192.png', './favicon/icon-512.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // immutable images: cache-first
  if (url.pathname.indexOf('/img/') !== -1 || url.pathname.indexOf('/favicon/') !== -1) {
    event.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    }));
    return;
  }

  // everything else (html, css, js, data): network-first, cache as offline fallback
  event.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      caches.open(VERSION).then(function (c) { c.put(req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('./offline.html');
      return new Response('', { status: 503, statusText: 'Offline' });
    });
  }));
});
