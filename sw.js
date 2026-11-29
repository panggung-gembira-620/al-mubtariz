// Ganti nomor versi ini setiap kali file website diubah
const VERSION = "pg620-4ecce037";
const FILES = [
  "./",
  "1.png",
  "2.png",
  "about.html",
  "app.js",
  "committee.html",
  "contact.html",
  "countdown.html",
  "download.png",
  "gallery.html",
  "home.html",
  "icons/apple-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "index.html",
  "logo316.png",
  "manifest.webmanifest",
  "melvin.jpg",
  "pajri.jpg",
  "persija.jpg",
  "syukri.jpg",
  "timing.html",
  "video.html"
];
const CDN = ["fonts.googleapis.com", "fonts.gstatic.com", "cdnjs.cloudflare.com"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("pg620-") && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Internet dulu agar selalu terbaru; pakai simpanan saat offline
self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || req.headers.has("range")) return;
  if (url.origin !== location.origin && !CDN.includes(url.hostname)) return;
  event.respondWith(
    fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone();
        event.waitUntil(caches.open(VERSION).then(c => c.put(req, copy)));
      }
      return res;
    }).catch(async () =>
      (await caches.match(req, { ignoreSearch: true })) ||
      (req.mode === "navigate" ? caches.match("home.html") : Response.error()))
  );
});
