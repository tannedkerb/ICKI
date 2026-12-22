// Оболочка сразу из кеша; её номер меняет app/bundle.py при публикации, тогда всё скачивается заново целиком.
// Данные: сеть (до 4 с), иначе кеш; с ?net=1 только сеть. Фото и шрифты: кеш по мере просмотра.
const DEV = /^(localhost|127\.)/.test(location.hostname);
const SHELL = "shell-v0", DATA = "data-v3", IMGS = "imgs-v2", FONTS = "fonts-v1";
const FILES = ["./", "index.html", "style.css", "app.js", "more.js", "life.js", "relay.js", "plus.js", "wine.js", "native.js", "look.js", "talk.js", "qr.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"];
const DATA_FILES = ["data/catalog.json", "data/cocktails.json"];

// addAll падает, если запись уже есть, поэтому кладём по одной; цены качаем, только когда их ещё нет
async function load(c, f) { const r = await fetch(new Request(f, { cache: "reload" })); if (!r.ok) throw new Error(f + " " + r.status); await c.put(f, r); }
self.addEventListener("install", (e) => e.waitUntil(Promise.all([
  caches.open(SHELL).then((c) => Promise.all(FILES.map((f) => load(c, f)))),
  caches.open(DATA).then((c) => Promise.all(DATA_FILES.map(async (f) => (await c.match(f)) || load(c, f)))),
]).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => {
  const keep = [SHELL, DATA, IMGS, FONTS];
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => /^(shell|data|imgs|fonts)-v/.test(k) && !keep.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function shell(e) {
  const hit = !DEV && await (await caches.open(SHELL)).match(e.request, { ignoreSearch: true });
  return hit || fresh(e, SHELL);
}
async function net(e) {
  const res = await fetch(e.request, { cache: "no-cache" }), url = new URL(e.request.url); url.search = "";
  if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(DATA).then((c) => c.put(url.href, copy)).catch(() => {})); }
  return res;
}
async function fresh(e, name) {
  const cache = await caches.open(name);
  const net = fetch(e.request, { cache: "no-cache" }).then(async (res) => { if (res.ok) await cache.put(e.request, res.clone()); return res; });
  e.waitUntil(net.catch(() => {}));
  const hit = await cache.match(e.request, { ignoreSearch: true });
  if (!hit) return net;
  const slow = new Promise((r) => setTimeout(() => r(hit), 4000));
  return Promise.race([net.then((r) => (r.ok ? r : hit)).catch(() => hit), slow]);
}
async function kept(req, name, max) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") {
    // чужие фото браузер засчитывает в квоту с большим запасом, поэтому держим немного
    cache.put(req, res.clone()).then(() => cache.keys()).then((ks) => { if (ks.length > max) return Promise.all(ks.slice(0, 20).map((k) => cache.delete(k))); }).catch(() => {});
  }
  return res;
}
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin) {
    if (url.pathname.includes("/app/")) return; // страница APK и список обновлений всегда из сети
    e.respondWith(!url.pathname.includes("/data/") ? shell(e) : url.search === "?net=1" ? net(e) : fresh(e, DATA));
  }
  else if (/wolt\.com$/.test(url.hostname) || url.pathname.startsWith("/images/media/")) e.respondWith(kept(e.request, IMGS, 150));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(kept(e.request, FONTS, 60));
});
