/* DTS Watchdog — service worker (PWA).
   ATURAN KERAS: cache HANYA aset aplikasi (dts.html, manifest, ikon).
   Data trading TIDAK PERNAH di-cache: harga, sinyal, jurnal, feed
   (paper-jurnal-gabungan-full.json / worker /feed), berita, dan JSON data
   lain selalu network-only. Bila SW gagal, halaman tetap jalan normal. */
'use strict';
var CACHE = 'dts-pwa-v1';
var STATIC_ASSETS = ['manifest.json', 'icon-192.png', 'icon-512.png'];
var DATA_PATHS = ['paper-jurnal-gabungan-full.json', '/feed', 'workers.dev'];

function isDataUrl(url) {
  // Semua cross-origin = data/API -> network-only, jangan sentuh cache.
  if (url.origin !== self.location.origin) return true;
  var p = url.pathname;
  for (var i = 0; i < DATA_PATHS.length; i++) {
    if (p.indexOf(DATA_PATHS[i]) !== -1) return true;
  }
  return false;
}
function isStaticAsset(url) {
  if (url.origin !== self.location.origin) return false;
  var p = url.pathname;
  return p.endsWith('/manifest.json') || p.endsWith('/icon-192.png') || p.endsWith('/icon-512.png');
}
function isDocument(url) {
  return url.origin === self.location.origin &&
    (url.pathname.endsWith('/dts.html') || url.pathname === '/' || url.pathname.endsWith('/'));
}

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(STATIC_ASSETS); })
      .then(function () { return self.skipWaiting(); })
      .catch(function () { /* cache gagal = lanjut tanpa SW cache */ })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return; // bukan GET -> pass-through
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (isDataUrl(url)) return; // DATA: network-only, JANGAN sentuh cache
  if (isStaticAsset(url)) {
    // Ikon + manifest: cache-first.
    e.respondWith(
      caches.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        });
      })
    );
    return;
  }
  if (req.mode === 'navigate' || isDocument(url)) {
    // dts.html: network-first (update push langsung sampai), fallback cache saat offline.
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match('dts.html');
        });
      })
    );
    return;
  }
  // Selain itu: pass-through, tidak diintercept.
});
