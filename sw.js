/* sw.js — menyimpan berkas aplikasi di perangkat agar dibuka seketika, juga saat sinyal hilang.
   Data dari server TIDAK disimpan di sini. Naikkan VERSI setiap kali berkas frontend berubah. */
var VERSI = 'sainstika-1.2.1';
var INTI = ['./', 'index.html', 'js/config.js', 'css/style.css?v=1.2.1', 'js/awal.js?v=1.2.1', 'js/ikon.js?v=1.2.1', 'js/inti.js?v=1.2.1', 'js/render.js?v=1.2.1', 'js/siswa.js?v=1.2.1', 'js/app.js?v=1.2.1', 'fonts/plus-jakarta-sans-latin-400-normal.woff2', 'fonts/plus-jakarta-sans-latin-700-normal.woff2'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(INTI); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return /^sainstika-/.test(x) && x !== VERSI; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  function jaringan() { return fetch(e.request).then(function (r) { if (r.ok) { var s = r.clone(); caches.open(VERSI).then(function (c) { c.put(e.request, s); }); } return r; }); }
  /* Halaman dan config.js: jaringan dulu supaya pembaruan langsung terpakai. Selebihnya: simpanan dulu. */
  if (e.request.mode === 'navigate' || /config\.js$/.test(u.pathname)) e.respondWith(jaringan().catch(function () { return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()); }); }));
  else e.respondWith(caches.match(e.request).then(function (r) { return r || jaringan(); }));
});
