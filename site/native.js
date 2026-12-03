// Игорь как Android-приложение. На сайте этот файл ничего не меняет.
const NATIVE = !!window.Capacitor?.isNativePlatform?.();
const SITE = "https://tannedkerb.github.io/ICKI/";
const HOME_URL = NATIVE ? SITE : location.origin + location.pathname; // ссылки для друзей всегда ведут на сайт
const native = (method, opts = {}) => Capacitor.nativePromise("Igor", method, opts);
let appInfo = null, newApp = null, syncT = 0;

async function nativeJson(u) { // каталог свежий с сайта, без сети последний скачанный, в крайнем случае из APK
  const ok = async (r) => { if (!r || !r.ok) throw new Error(r?.status); return r.json(); };
  const bundled = () => fetch(u).then(ok);
  if (!u.includes("catalog")) return bundled();
  const box = await caches.open("app-data").catch(() => null);
  try {
    const r = await fetch(SITE + u, { signal: AbortSignal.timeout(7000), cache: "no-cache" }), copy = r.clone(), d = await ok(r);
    if (!Array.isArray(d.products) || !d.products.length) throw new Error("пусто");
    box?.put(u, copy).catch(() => {}); return d;
  } catch (e) {
    const [a, b] = await Promise.all([box?.match(u).then(ok).catch(() => null), bundled().catch(() => null)]);
    if (!a && !b) throw e;
    return !a ? b : !b || a.updated >= b.updated ? a : b;
  }
}
function nativeSync() { // что помнить фоновой проверке цен
  if (!NATIVE || failed || !BY.size) return;
  clearTimeout(syncT);
  syncT = setTimeout(async () => {
    const items = S.fav.map((id) => BY.get(id)).filter(Boolean).map((p) => ({ id: p.id, n: p.n, min: p.min }));
    if (items.length && S.nt == null) { // первый раз спрашиваем, потом только по кнопке
      S.nt = false; S.nt = (await native("askNotify").catch(() => ({}))).granted === true; save(); if (tab === "me") renderMe();
    }
    native("watch", { json: JSON.stringify(items), on: S.nt === true }).catch(() => {});
  }, 900);
}
async function toggleNotify() {
  if (S.nt) S.nt = false;
  else { const r = await native("askNotify").catch(() => ({})); if (!r.granted) { toast("Разреши уведомления в настройках телефона"); return; } S.nt = true; }
  save(); renderMe(); toast(S.nt ? "Скажу, когда избранное подешевеет" : "Больше не пишу");
}
async function nativeBackup(quiet) {
  const name = `igor-${new Date().toISOString().slice(0, 10)}.json`;
  try { await native("backup", { name, text: JSON.stringify({ ...S, q: null }) }); S.bk = Date.now(); save(); toast(quiet ? "Сохранил копию в Загрузки/Igor" : "Копия: Загрузки/Igor/" + name); if (tab === "me") renderMe(); }
  catch (e) { if (!quiet) toast("Не получилось сохранить копию"); }
}
const hasData = () => S.bar.length + S.tastings.length + S.own.length + S.col.length + S.fav.length + S.drinks.length + S.list.length + S.cfav.length > 0;
function nativeCards() {
  if (!NATIVE) return "";
  const up = newApp ? `<div class="card" style="margin-top:14px"><b>Вышла версия ${esc(newApp.name)}</b><div class="muted small" style="margin:4px 0 12px">${esc(newApp.what || "")}</div><a class="btn wide" style="display:block;text-align:center" href="${SITE}app/" target="_blank">Обновить</a></div>` : "";
  const move = hasData() ? "" : `<div class="card" style="margin-top:14px"><b>Переезжаешь с сайта?</b><div class="muted small" style="margin:4px 0 12px">Открой Игоря в Chrome, «Моё» → «Сохранить копию». Потом выбери тут этот файл из загрузок.</div><label class="btn wide tap" style="display:block;text-align:center">Выбрать файл<input type="file" accept="application/json,.json" hidden onchange="importData(this.files[0])"></label></div>`;
  return up + move;
}
const nativeMe = () => (NATIVE ? `<button class="btn ghost wide" onclick="toggleNotify()">Уведомления о ценах: ${S.nt ? "включены" : "выключены"}</button><p class="small muted">${appInfo ? `Версия ${esc(appInfo.name)}. ` : ""}Цены избранного проверяю пару раз в день, даже когда приложение закрыто. Копию сохраняю сам раз в неделю.</p>` : "");
async function nativeLaunch() { // открыли из уведомления
  const r = await native("launch").catch(() => ({}));
  if (r.p) { await ready; if (BY.has(r.p)) { closeAll(); setTimeout(() => openProduct(r.p), 60); } }
}
async function nativeStart() {
  if (!NATIVE) return;
  document.addEventListener("visibilitychange", () => { if (!document.hidden) nativeLaunch(); });
  appInfo = await native("info").catch(() => null);
  await ready; nativeSync(); nativeLaunch();
  if (!failed && hasData() && Date.now() - (S.bk || 0) > 7 * 864e5) nativeBackup(true);
  try {
    const v = await fetch(SITE + "app/version.json", { cache: "no-cache" }).then((r) => r.json());
    if (appInfo && v.code > appInfo.code) { newApp = v; if (tab === "home" && !stack.length) renderHome(); }
  } catch (e) { /* без сети обновление не проверить */ }
}
