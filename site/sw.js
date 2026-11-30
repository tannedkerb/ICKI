// Офлайн-режим: оболочка приложения в кеше, данные — «сначала сеть, без сети — кеш», фото — кеш по мере просмотра.
const SHELL = "shell-v1";
const DATA = "data-v1";
const IMGS = "imgs-v1";
const SHELL_FILES = ["./", "index.html", "style.css", "app.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  const keep = [SHELL, DATA, IMGS];
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !keep.includes(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    return (await cache.match(req)) || Response.error();
  }
}
async function cacheFirst(req) {
  const cache = await caches.open(IMGS);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") {
    cache.put(req, res.clone());
    cache.keys().then((ks) => { if (ks.length > 600) ks.slice(0, 100).forEach((k) => cache.delete(k)); });
  }
  return res;
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.origin === location.origin) {
    e.respondWith(url.pathname.includes("/data/") ? networkFirst(e.request, DATA) : networkFirst(e.request, SHELL));
  } else if (/imageproxy\.wolt\.com|thecocktaildb\.com\/images/.test(url.href)) {
    e.respondWith(cacheFirst(e.request));
  }
});
