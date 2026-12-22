"use strict";
// Игорь — карманный бармен Баку. Без ИИ: всё считается на телефоне из настоящих данных.
//   data/catalog.json   — цены и фото из ~100 алкомаркетов Баку (Wolt), раз в день
//   data/cocktails.json — рецепты и фото TheCocktailDB
//   Википедия и Open Food Facts — по запросу
// Бар, дневник, списки и счётчик хранятся только на этом телефоне (localStorage).

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString("ru-RU", { maximumFractionDigits: 2 });
const azn = (n) => `${fmt(n)} ₼`;
const img = (url, w) => (url && /wolt(-menu-images-cdn\.wolt)?\.com/.test(url) ? `${url}?w=${w}` : url);
const ic = (n) => `<svg class="i"><use href="#i-${n}"/></svg>`;
const noimg = `<span class="noimg">${ic("bottle")}</span>`;
const pic = (url, w) => (url ? `<img loading="lazy" src="${esc(img(url, w))}" alt="" onerror="this.outerHTML=noimg">` : noimg);
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const vol = (v) => (v ? (v >= 1000 ? fmt(v / 1000) + " л" : v + " мл") : "");

const TYPES = ["вино", "пиво", "виски", "водка", "игристое", "коньяк", "джин", "ром", "текила", "ликёр", "вермут", "раки", "другое"];
const STRONG = ["виски", "водка", "коньяк", "джин", "ром", "текила", "раки"];
const LEVELS = { full: ["полная", 88], half: ["половина", 50], low: ["на донышке", 14], empty: ["пустая", 0] };
const NEXT = { full: "half", half: "low", low: "empty", empty: "full" };

// ---------- хранилище ----------
const KEY = "barbaku.v1";
const BLANK = { bar: [], tastings: [], drinks: [], limit: null, fav: [], cfav: [], list: [], seen: {}, own: [], col: [], q: null, mute: false, ig: null, bk: 0, bkl: 0, nt: null, look: null, wear: "auto", want: {}, codes: {}, frz: [], tv: null, wr: null, wat: null };
let S = { ...BLANK };
try { S = { ...BLANK, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch (e) { /* начнём с нуля */ }
if (!S.want || typeof S.want !== "object") S.want = {};
if (!S.codes || typeof S.codes !== "object") S.codes = {};
if (!Array.isArray(S.frz)) S.frz = [];
applyLook();
function save() { nativeSync(); tvSync(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("Не удалось сохранить"); } badge(); }
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function badge() { $("list-n").hidden = !S.list.length; $("list-n").textContent = S.list.length; }

function toast(t, undo) {
  const el = $("toast"); el.textContent = t;
  if (undo) { const b = document.createElement("button"); b.textContent = "Вернуть"; b.onclick = () => { undo(); el.classList.remove("on"); }; el.append(b); }
  el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), undo ? 4500 : 2000);
}

// ---------- данные ----------
let CAT = { products: [], venues: [], updated: 0 }, BY = new Map(), COCK = [], failed = false;
const getJson = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
const okCat = (d) => { if (!Array.isArray(d?.products) || !d.products.length) throw new Error("пусто"); return d; };
function setCat(c) { CAT = c; BY = new Map(c.products.map((p) => [p.id, p])); relink(); widgetSync(); wineWarm(); }
// Сначала показываем то, что уже есть в телефоне, свежие цены подставляем, когда скачаются
const quick = (u) => (NATIVE ? nativeQuick(u) : caches.match(u, { ignoreSearch: true }).then((r) => r.json()).catch(() => null));
const ready = Promise.all([quick("data/catalog.json"), quick("data/cocktails.json")]).then(async ([c, k]) => {
  const had = !!c?.products?.length;
  [c, k] = await Promise.all([had ? c : freshCat(), k || getJson("data/cocktails.json")]);
  BASE = k; mergeOwn(); setCat(okCat(c)); listenOrders();
  if (had) freshCat().then((n) => {
    if (n.updated <= CAT.updated) return;
    setCat(n); okShops = null; if (!stack.length && window.scrollY < 40 && tab !== "home") render(); else if (!stack.length && tab === "home" && window.scrollY < 40) renderHome(true);
  }).catch(() => {});
}).catch(() => { failed = true; });
const freshCat = () => (NATIVE ? nativeFresh() : getJson("data/catalog.json?net=1").then(okCat));

// товар в баре, дневнике или списке мог сменить код — находим его по фото или названию
function relink() {
  const was = new Map(); for (const p of CAT.products) for (const x of p.x || []) if (!BY.has(x)) was.set(x, p.id); // склеенные карточки
  const now = (id) => was.get(id) || id;
  for (const b of [...S.bar, ...S.tastings]) if (b.pid) b.pid = now(b.pid);
  S.fav = [...new Set(S.fav.map(now))];
  S.want = Object.fromEntries(Object.entries(S.want).map(([k, v]) => [now(k), v]));
  S.codes = Object.fromEntries(Object.entries(S.codes).map(([k, v]) => [k, now(v)]));
  { const m = new Map(); for (const x of S.list) { const pid = now(x.pid), y = m.get(pid); if (y) y.n += x.n; else m.set(pid, { ...x, pid }); } S.list = [...m.values()]; }
  const byImg = new Map(), byName = new Map(), pack = (n, v) => norm(n) + "|" + (v || "");
  for (const p of CAT.products) { if (p.img) byImg.set(p.img, p); byName.set(pack(p.n, p.v), p); }
  for (const b of [...S.bar, ...S.tastings]) {
    if (!b.pid || BY.has(b.pid)) continue;
    const p = byName.get(pack(b.n, b.v)) || (b.img && byImg.get(b.img));
    if (p && (!b.t || b.t === p.t || b.t === "другое")) { b.pid = p.id; b.t = p.t; }
  }
  save();
}

// ---------- поиск ----------
const ALIAS = {
  "джеймсон": "jameson", "хеннесси": "hennessy", "хенесси": "hennessy", "хеннеси": "hennessy", "мартини": "martini", "бейлис": "baileys", "бейлиз": "baileys",
  "джек": "jack", "дэниелс": "daniel", "дениелс": "daniel", "абсолют": "absolut", "савалан": "savalan", "чабиант": "chabiant", "мейсари": "meysari",
  "ивановка": "ivanovka", "шампанское": "champagne", "просекко": "prosecco", "моэт": "moet", "чивас": "chivas", "ред": "red", "лейбл": "label", "блэк": "black",
  "джонни": "john", "уокер": "walker", "бакарди": "bacardi", "капитан": "captain", "морган": "morgan", "егермейстер": "jagermeister",
  "кампари": "campari", "апероль": "aperol", "белуга": "beluga", "финляндия": "finlandia", "смирнофф": "smirnoff", "хан": "xan",
  "арарат": "ararat", "мерло": "merlot", "каберне": "cabernet", "саперави": "saperavi", "шардоне": "chardonnay", "хугарден": "hoegaarden", "корона": "corona",
  "совиньон": "sauvignon", "мадраса": "madrasa", "гранатовое": "pomegranate", "гиннесс": "guinness", "эфес": "efes", "стелла": "stella", "сиерра": "sierra", "ольмека": "olmeca",
  "хырдалан": "xirdalan", "балантайнс": "ballantine", "бомбей": "bombay", "гордонс": "gordon", "хендрикс": "hendrick", "бифитер": "beefeater", "куантро": "cointreau", "чача": "caca",
};
const TR = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
  н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "y",
  ь: "", э: "e", ю: "yu", я: "ya" };
const translit = (w) => w.replace(/дж/g, "j").split("").map((c) => TR[c] ?? c).join("");
// й и ё не трогаем при снятии акцентов, у остальных букв акценты убираем (Moët → moet, Xırdalan → xirdalan)
const norm = (s) => String(s).toLowerCase().replace(/ё/g, "е").replace(/ı/g, "i").replace(/ə/g, "e").replace(/й/g, "\u0001").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\u0001/g, "й")
  .replace(/['’`´]/g, "").replace(/[.,!()\-/&]/g, " ").replace(/\s+/g, " ").trim();

function queryMatcher(q) {
  const words = norm(q.replace(/(\d)\s+(l|ml|л|мл)(?![a-zа-яё])/gi, "$1$2")).split(" ").filter(Boolean).map((w) => ({ w, alt: [w, ALIAS[w], /[а-я]/.test(w) && w.length > 2 ? translit(w) : null].filter(Boolean) }));
  return (p) => {
    const hay = p._h || (p._h = " " + norm(`${p.n} ${p.t} ${p.wc || ""} ${wineWords(p)} ${p.cc === "AZ" ? "азербайджан azerbaijan" : ""} ${p.v ? `${p.v}ml ${p.v}мл ${p.v / 1000}l ${p.v / 1000}л` : ""}`));
    return words.every(({ w, alt }) => alt.some((a) => (a.length < 4 || /^(сух|сладк|turs|sirin)/.test(a) ? hay.includes(" " + a) : hay.includes(a))) || (w.length > 3 && p.t.startsWith(w.slice(0, -1)) && Math.abs(p.t.length - w.length) < 2));
  };
}
function dist(a, b, max) { // расстояние Левенштейна с отсечкой
  if (Math.abs(a.length - b.length) > max) return 9;
  let prev = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); best = Math.min(best, cur[j]); }
    if (best > max) return 9;
    prev = cur;
  }
  return prev[b.length];
}
let VOCAB;
function fixTypos(q) {
  if (!VOCAB) { VOCAB = new Map(); for (const p of CAT.products) for (const w of norm(p.n).split(" ")) if (w.length > 3 && !/\d/.test(w)) VOCAB.set(w, (VOCAB.get(w) || 0) + p.c); }
  return norm(q).split(" ").map((w) => {
    const t = ALIAS[w] || translit(w);
    if (t.length < 4 || VOCAB.has(t)) return t;
    let best = t, score = -1; const max = t.length > 6 ? 2 : 1;
    for (const [v, n] of VOCAB) { const d = dist(t, v, max); if (d <= max) { const s = (max - d) * 1e5 + n; if (s > score) { score = s; best = v; } } }
    return best;
  }).join(" ");
}

// ---------- вкладки ----------
const TITLES = { home: "Игорь", catalog: "Каталог", bar: "Мой бар", cocktails: "Коктейли", me: "Моё" };
let tab = "home";
document.querySelectorAll("nav.tabs button").forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
function showTab(name) {
  tab = name;
  document.querySelectorAll("nav.tabs button").forEach((x) => x.classList.toggle("on", x.dataset.tab === name));
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("on", x.id === "tab-" + name));
  $("title").textContent = TITLES[name];
  render(); window.scrollTo(0, 0);
}
function render() { return { home: renderHome, catalog: renderCatalog, bar: renderBar, cocktails: renderCocktails, me: renderMe }[tab](); }

// ---------- шторка со стопкой: «Назад» возвращает на предыдущую карточку ----------
const stack = [];
let onLeave = null;
function openSheet(view) { // view() возвращает html или [html, после_вставки]
  if (stack.length) stack[stack.length - 1].top = $("sheet").scrollTop;
  stack.push({ view, top: 0 }); history.pushState({ d: stack.length }, "");
  paint();
}
function paint() {
  $("sheet").classList.remove("full");
  if (onLeave) { onLeave(); onLeave = null; }
  const cur = stack[stack.length - 1], on = !!cur;
  $("sheet").classList.toggle("on", on); $("sheet-bg").classList.toggle("on", on); document.body.classList.toggle("lock", on);
  if (!on) return;
  const res = cur.view(), [html, after] = Array.isArray(res) ? res : [res];
  $("sheet-body").innerHTML = html; $("sheet").scrollTop = cur.top;
  if (after) after();
}
function repaint() { if (stack.length) { stack[stack.length - 1].top = $("sheet").scrollTop; paint(); } }
function back() { if (stack.length) history.back(); }
function closeAll() { if (stack.length) history.go(-stack.length); }
window.addEventListener("popstate", (e) => {
  const d = e.state?.d || 0;
  if (stack.length > d) { stack.length = d; paint(); if (!d) render(); }
});
$("sheet-bg").onclick = closeAll;
{ // свайп вниз за ручку
  let y0 = null, dy = 0; const sh = $("sheet"), g = $("grip");
  g.onpointerdown = (e) => { y0 = e.clientY; dy = 0; g.setPointerCapture(e.pointerId); sh.classList.add("drag"); };
  g.onpointermove = (e) => { if (y0 !== null) { dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`; } };
  g.onpointerup = g.onpointercancel = () => { if (y0 === null) return; y0 = null; sh.classList.remove("drag"); sh.style.transform = ""; if (dy > 110) closeAll(); };
}

// ---------- карточка товара в сетке ----------
// скидка настоящая, если цена со скидкой ещё и ниже средней по остальным магазинам
const restAvg = (p) => (p.c > 1 ? (p.avg * p.c - p.min) / (p.c - 1) : null);
function deal(p) {
  const o = p.o[0]; if (!o || !o[2]) return null;
  const pct = Math.round((1 - o[1] / o[2]) * 100); if (pct < 5) return null;
  const rest = restAvg(p);
  return { pct, real: rest && p.c >= 3 ? o[1] < rest * 0.97 : null };
}
function drop(p) { // подешевел по сравнению с прошлой ценой (за последние 14 дней)
  const h = p.h || []; if (h.length < 2) return 0;
  const [day, now] = h[h.length - 1], was = h[h.length - 2][1];
  return now < was * 0.97 && Date.now() - new Date(day) < 14 * 864e5 ? Math.round((1 - now / was) * 100) : 0;
}
// фильтр «рядом» и «открыто сейчас»: подходящие магазины и цена в лучшем из них
let okShops = null;
const offer = (p) => (okShops ? p.o.find((o) => okShops.has(o[0])) : p.o[0]);
const price = (p) => (offer(p) || p.o[0])[1];
function productCard(p) {
  const f = tab === "catalog" && okShops ? offer(p) : null;
  const d = deal(p), dr = drop(p);
  const b = dr >= 3 ? `<span class="badge">подешевел ${dr}%</span>` : d ? `<span class="badge ${d.real === false ? "grey" : ""}">−${d.pct}%</span>` : "";
  return `<button class="pcard" onclick="openProduct('${p.id}')">
    <div class="ph">${pic(p.img, 300)}${b}${S.fav.includes(p.id) ? `<span class="hrt">${ic("heart")}</span>` : ""}</div>
    <div class="info"><div class="nm">${esc(p.n)}</div>
      <div class="sub">${[vol(p.v), f ? esc(shopLine(f[0], true)) : `${p.c} ${plural(p.c, "магазин", "магазина", "магазинов")}`].filter(Boolean).join(" · ")}</div>
      <div class="pr">${f ? azn(f[1]) : (p.max > p.min ? "от " : "") + azn(p.min)}</div></div></button>`;
}
function row(p, right = "", click = `openProduct('${p.id}')`, sub) {
  return `<div class="item"><div class="thumb tap" onclick="${click}">${pic(p.img, 120)}</div><div class="grow tap" onclick="${click}"><div class="nm">${esc(p.n)}</div>
    <div class="muted small">${sub ?? [vol(p.v), "от " + azn(p.min)].filter(Boolean).join(" · ")}</div></div>${right}</div>`;
}
const skeleton = (n) => `<div class="skel"></div>`.repeat(n);
const offline = `<div class="empty">${ic("search")}Данные не загрузились. Нужен интернет хотя бы для первого запуска.<br><button class="btn ghost" style="margin-top:14px" onclick="location.reload()">Попробовать ещё раз</button></div>`;

// ---------- ИГОРЬ ----------
const MAN = `<svg class="man" viewBox="0 0 200 220" aria-hidden="true">
  <path d="M18 220c2-44 34-62 82-62s80 18 82 62z" fill="#0f1714"/><path d="M72 160l28 60 28-60-28-8z" fill="#f3f1e8"/>
  <path d="M100 176l-21-11v22zM100 176l21-11v22z" fill="#d8432f"/><circle cx="100" cy="176" r="5" fill="#a82c1c"/>
  <path d="M84 140h32v22q-16 12-32 0z" fill="#d99a72"/>
  <ellipse cx="50" cy="98" rx="9" ry="13" fill="#d99a72"/><ellipse cx="150" cy="98" rx="9" ry="13" fill="#d99a72"/>
  <path d="M50 88c0-42 22-62 50-62s50 20 50 62c0 40-20 64-50 64S50 128 50 88z" fill="#efb58b"/>
  <path d="M74 38q20-10 40 0" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".4"/>
  <path d="M66 76q12-9 25-2M109 74q13-7 25 2" stroke="#3a1f12" stroke-width="7" stroke-linecap="round" fill="none"/>
  <circle cx="80" cy="92" r="6.5" fill="#20130c"/><circle cx="120" cy="92" r="6.5" fill="#20130c"/><circle cx="82" cy="90" r="2" fill="#fff"/><circle cx="122" cy="90" r="2" fill="#fff"/>
  <g class="lid"><rect x="71" y="83" width="18" height="18" rx="9" fill="#efb58b"/><rect x="111" y="83" width="18" height="18" rx="9" fill="#efb58b"/></g>
  <path d="M100 94q-11 16 0 19 11-3 0-19z" fill="#e29a70"/>
  <path d="M86 133q14 9 28 0" stroke="#8d3f2b" stroke-width="4" stroke-linecap="round" fill="none"/>
  <path class="stache" d="M100 118c9-9 22-8 30 0 7 7 16 5 20-5 3 17-9 26-24 23-11-2-18-7-26-10-8 3-15 8-26 10-15 3-27-6-24-23 4 10 13 12 20 5 8-8 21-9 30 0z" fill="#3a1f12"/>
</svg>`;
function seeded(list, salt = 0) { // «дня»: одинаковый выбор весь день
  const d = new Date(); let x = d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate() + salt * 97;
  x = Math.imul(x ^ (x >>> 7), 2654435761) >>> 0;
  return list[x % list.length];
}
const rail = (title, list, more) => (list.length ? `<div class="hd"><h2>${title}</h2>${more || ""}</div><div class="rail">${list.map(productCard).join("")}</div>` : "");

async function renderHome(keep) { // keep: цены обновились, а Игорь пусть договорит
  await ready;
  if (failed) { $("home").innerHTML = offline; return; }
  const talk = keep && $("bubble") ? $("bubble").textContent : null, hello = talk ?? greet();
  const ps = CAT.products;
  const real = ps.filter((p) => deal(p)?.real).sort((a, b) => b.c * (restAvg(b) - b.min) / restAvg(b) - a.c * (restAvg(a) - a.min) / restAvg(a)).slice(0, 14);
  const drops = ps.filter((p) => drop(p) >= 3).sort((a, b) => b.c - a.c).slice(0, 14);
  const favs = S.fav.map((id) => BY.get(id)).filter(Boolean);
  const day = seeded(COCK.filter(classic));
  const local = ps.filter((p) => p.cc === "AZ" && p.img).slice(0, 14);
  const can = S.bar.some((b) => b.level !== "empty") ? COCK.filter(canMake).sort((a, b) => classic(b) - classic(a)).slice(0, 12) : [];
  $("home").innerHTML = `
    <div class="igor talk" id="igor">${snow()}${shelf()}<button class="say" onclick="poke()">${man(lastNight() ? WATER_SVG : "")}<div class="bubble" id="bubble">${esc(hello)}</div><div class="tip">Нажми, поговорим</div></button></div><div class="chips" id="replies"></div>${coldCard()}${morningCard()}${nyCard()}${writeCard()}${nativeCards()}${backupCard()}
    <div class="tiles"><button class="tile wide" onclick="openWine()">${ic("wine")}<span><b>Вино</b><small>К ужину, по вкусу, сорта и этикетки</small></span></button>${[["openRoulette", "dice", "Рулетка"], ["openParty", "party", "Вечеринка"], ["openScan", "scan", "Сканер"], ["openBudget", "wallet", "Бюджет"], ["openGift", "gift", "Подарок"], ["openShops", "shop", "Магазины"], ["openGuests", "qr", "Гостям"], ["openList", "cart", "Список"], ["openFreezer", "cold", "Морозилка"]].map(([f, i, n]) => `<button class="tile" onclick="${f}()">${ic(i)}${n}</button>`).join("")}</div>
    ${rail("Подешевело", drops)}
    ${can.length ? `<div class="hd"><h2>Из твоего бара</h2><button onclick="cMode='can';showTab('cocktails')">Все</button></div><div class="rail">${can.map((c) => cocktailCard(c)).join("")}</div>` : ""}
    ${rail("Настоящие скидки", real, `<button onclick="F={...F0,sort:'deal'};showTab('catalog')">Все</button>`)}
    <div class="hd"><h2>Коктейль дня</h2></div>
    <button class="feature" onclick="openCocktail('${day.id}')"><img src="${esc(day.img)}" alt=""><div><b>${esc(day.n)}</b>${esc(day.ing.map((i) => i.ru || i.en).slice(0, 4).join(", "))}</div></button>
    ${rail("По твоему вкусу", tasteList().map((x) => x.p), `<button onclick="openTaste()">Почему</button>`)}
    ${rail("Избранное", favs, `<button onclick="seg='fav';showTab('me')">Все</button>`)}
    ${rail("Местное", local, `<button onclick="openCollection()">Коллекция</button>`)}
    <p class="muted foot">Цены ${CAT.venues.filter((v) => !v.br).length} алкомаркетов и ${CAT.venues.filter((v) => v.br).length} сетей Баку, ${when()}.<br>18+. Пейте в меру, за руль не садитесь.</p>`;
  if (talk) replies(); coldTick();
}
const when = () => new Date(CAT.updated * 1000).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

// ---------- КАТАЛОГ ----------
const F0 = { type: "", sort: "pop", min: "", max: "", wc: "", sw: "", gr: "", pl: "", ct: "", size: "", az: false, near: false, open: false };
let F = { ...F0 }, page = 1, shown = [];
const PAGE = 24;
const SORTS = { pop: "Популярные", cheap: "Дешевле", exp: "Дороже", liter: "Дешевле за литр", deal: "Скидки", drop: "Подешевели", gap: "Большая разница цен" };
const SIZES = { mini: ["до 0,25 л", 0, 250], small: ["0,25–0,5 л", 251, 500], std: ["0,5–0,75 л", 501, 750], big: ["больше 0,75 л", 751, 1e5] };
$("types").onclick = (e) => { const b = e.target.closest(".chip"); if (b) { F.type = b.dataset.t; if (F.type !== "вино") F.wc = ""; if (F.type && F.type !== "вино" && F.type !== "игристое") F.sw = F.gr = F.pl = F.ct = ""; renderCatalog(); } };
$("active").onclick = (e) => { const b = e.target.closest(".chip"); if (b) { if (b.dataset.k === "price") F.min = F.max = ""; else F[b.dataset.k] = F0[b.dataset.k]; renderCatalog(); } };
let qT; $("q").oninput = () => { clearTimeout(qT); qT = setTimeout(renderCatalog, 160); };
$("scan-btn").onclick = () => openScan(); $("filter-btn").onclick = openFilters; $("list-btn").onclick = openList; $("orders-btn").onclick = openOrders;
new IntersectionObserver((es) => { if (es[0].isIntersecting && tab === "catalog" && shown.length > page * PAGE) { page++; $("grid").insertAdjacentHTML("beforeend", shown.slice((page - 1) * PAGE, page * PAGE).map(productCard).join("")); } }, { rootMargin: "700px" }).observe($("sentinel"));

function applyFilters(list) {
  okShops = F.near || F.open ? new Set(CAT.venues.map((_, i) => i).filter((i) => (!F.near || (km(i) ?? 99) <= NEAR) && (!F.open || openNow(i)?.on))) : null;
  if (okShops) list = list.filter(offer);
  if (F.type) list = list.filter((p) => p.t === F.type);
  if (F.wc) list = list.filter((p) => p.wc === F.wc);
  if (F.sw || F.gr || F.pl || F.ct) list = list.filter(wineMatch);
  if (F.az) list = list.filter((p) => p.cc === "AZ");
  if (F.min !== "") list = list.filter((p) => price(p) >= +F.min);
  if (F.max !== "") list = list.filter((p) => price(p) <= +F.max);
  if (F.size) list = list.filter((p) => p.v && p.v >= SIZES[F.size][1] && p.v <= SIZES[F.size][2]);
  const by = (f) => [...list].sort((a, b) => f(a) - f(b));
  if (F.sort === "cheap") return by(price);
  if (F.sort === "exp") return by((p) => -price(p));
  if (F.sort === "liter") { list = list.filter((p) => p.v); return by((p) => price(p) / p.v); }
  if (F.sort === "deal") { list = list.filter(deal); return by((p) => { const d = deal(p); return (d.real ? 0 : d.real === null ? 1e3 : 2e3) - d.pct; }); }
  if (F.sort === "drop") { list = list.filter((p) => drop(p) >= 3); return by((p) => -drop(p)); }
  if (F.sort === "gap") { list = list.filter((p) => p.c >= 3); return by((p) => -(p.max - p.min)); }
  return list;
}
async function renderCatalog() {
  $("types").innerHTML = [["", "Все"], ...TYPES.map((t) => [t, cap(t)])].map(([t, n]) => `<button class="chip ${F.type === t ? "on" : ""}" data-t="${t}">${n}</button>`).join("");
  const act = [];
  if (F.sort !== "pop") act.push(["sort", SORTS[F.sort]]);
  if (F.wc) act.push(["wc", cap(F.wc)]); if (F.gr) act.push(["gr", GRAPE[F.gr].n]); if (F.pl) act.push(["pl", PLACE[F.pl].n]); if (F.sw) act.push(["sw", cap(SWEET[+F.sw])]); if (F.ct) act.push(["ct", F.ct]); if (F.size) act.push(["size", SIZES[F.size][0]]); if (F.az) act.push(["az", "Местное"]);
  if (F.near) act.push(["near", `До ${NEAR} км`]); if (F.open) act.push(["open", "Открыто"]);
  if (F.min !== "" || F.max !== "") act.push(["price", `${F.min || 0}–${F.max || "∞"} ₼`]);
  $("active").innerHTML = act.map(([k, n]) => `<button class="chip on" data-k="${k}">${esc(n)} ×</button>`).join("");
  if (!CAT.products.length && !failed) $("grid").innerHTML = skeleton(6);
  await ready;
  if (failed) { $("grid").innerHTML = offline; return; }
  const q = $("q").value.trim(); let note = "", list = CAT.products;
  if (q) {
    list = list.filter(queryMatcher(q));
    if (!list.length) { const f = fixTypos(q); list = CAT.products.filter(queryMatcher(f)); if (list.length) note = `Показываю «${f}». `; }
  }
  shown = applyFilters(list); page = 1;
  $("count").textContent = `${note}${shown.length.toLocaleString("ru-RU")} ${plural(shown.length, "товар", "товара", "товаров")}`;
  $("grid").innerHTML = shown.slice(0, PAGE).map(productCard).join("") || `<div class="empty">${ic("search")}${F.sort === "drop" ? "Пока ничего не подешевело. История цен копится с 3 декабря 2026." : "Ничего не нашлось."}<br>
    ${q && wineTalk(q) ? `<button class="btn" style="margin-top:14px" onclick="askWine($('q').value)">Спросить Игоря про вино</button><br>` : ""}<button class="btn ghost" style="margin-top:14px" onclick="F={...F0};renderCatalog()">Сбросить фильтры</button></div>`;
  $("updated").textContent = `Обновлено ${when()}. Сомнительные цены убраны.`;
}
function openFilters() {
  openSheet(() => {
    const ch = (k, opts) => `<div class="chips wrap">${opts.map(([v, n]) => `<button class="chip ${F[k] === v ? "on" : ""}" onclick="setF('${k}','${v}')">${n}</button>`).join("")}</div>`;
    return `<h2>Фильтры</h2><h3>Сначала</h3>${ch("sort", Object.entries(SORTS))}
      <h3>Цена, ₼</h3><div class="two"><input type="number" inputmode="decimal" placeholder="от" value="${esc(F.min)}" onchange="F.min=this.value"><input type="number" inputmode="decimal" placeholder="до" value="${esc(F.max)}" onchange="F.max=this.value"></div>
      <h3>Объём</h3>${ch("size", [["", "Любой"], ...Object.entries(SIZES).map(([k, v]) => [k, v[0]])])}
      ${!F.type || F.type === "вино" ? `<h3>Вино</h3>${ch("wc", [["", "Любое"], ["красное", "Красное"], ["белое", "Белое"], ["розовое", "Розовое"]])}` : ""}${!F.type || F.type === "вино" || F.type === "игристое" ? wineFilters(ch) : ""}
      <h3>Магазины</h3><div class="chips wrap"><button class="chip ${F.near ? "on" : ""}" onclick="askNear()">Рядом, до ${NEAR} км</button><button class="chip ${F.open ? "on" : ""}" onclick="F.open=!F.open;repaint()">Открыто сейчас</button></div>
      <h3>Откуда</h3><div class="chips wrap"><button class="chip ${F.az ? "on" : ""}" onclick="F.az=!F.az;repaint()">Азербайджан</button></div>
      <div class="btns"><button class="btn ghost" onclick="F={...F0};repaint()">Сбросить</button><button class="btn" onclick="closeAll()">Показать</button></div>`;
  });
}
function setF(k, v) { F[k] = v; repaint(); }

// ---------- ТОВАР ----------
function openProduct(id) {
  if (!BY.get(id)) return toast("Этого товара сейчас нет в магазинах");
  openSheet(() => productView(BY.get(id)));
}
function productView(p) {
  const shop = (o) => shopRow(...o);
  const inBar = S.bar.some((b) => b.pid === p.id && b.level !== "empty"), fav = S.fav.includes(p.id), inList = S.list.some((x) => x.pid === p.id);
  const d = deal(p), span = p.max - p.min || 1, q = encodeURIComponent(p.n);
  const sizes = p.g ? CAT.products.filter((x) => x.g === p.g && x.id !== p.id && x.v).sort((a, b) => a.v - b.v) : [];
  const deals = d ? (d.real === false ? `<p class="small muted">Скидка ${d.pct}% есть, но в среднем у других магазинов ${azn(restAvg(p))}. Особой выгоды нет.</p>`
    : d.real ? `<p class="small good">Скидка настоящая: у остальных в среднем ${azn(restAvg(p))}.</p>` : `<p class="small muted">Скидка ${d.pct}%. Сравнить не с чем: мало магазинов.</p>`) : "";
  const shops = sortShops(p.o), w = wineInfo(p);
  const html = `<div class="hero">${pic(p.img, 800)}</div>
    <h2>${esc(p.n)}</h2><div class="muted">${[cap(p.t) + (p.wc ? " " + p.wc : "") + (w && w.sw !== null && w.how !== "guess" ? " " + (w.fz && w.bub ? w.bub[2] : SWEET[w.sw]) : ""), vol(p.v), p.a ? fmt(p.a) + "%" : "", p.cc === "AZ" ? "Азербайджан" : w?.sure ? w.cty : ""].filter(Boolean).join(" · ")}</div>
    <div class="price"><div><span class="muted small">${p.c > 1 ? "дешевле всего" : "цена"}</span><div class="big-n">${azn(p.min)}</div></div>
      <div class="small muted" style="text-align:right">${p.c > 1 ? `в среднем ${azn(p.avg)}<br>` : ""}${p.v ? azn(p.min / p.v * 1000) + " за литр" : ""}</div></div>${deals}
    ${p.c > 1 && p.max > p.min ? `<div class="range" id="range">${p.o.map((o) => `<i style="left:${(o[1] - p.min) / span * 100}%"></i>`).join("")}<span style="left:0">${fmt(p.min)}</span><span style="right:0">${fmt(p.max)} ₼</span></div>` : ""}
    <div class="btns"><button class="btn" onclick="toggleBar('${p.id}')">${inBar ? "Уже в баре" : "В мой бар"}</button><button class="btn ghost" onclick="toList('${p.id}')">${inList ? "В списке ✓" : "В список"}</button>
      <button class="btn ghost" onclick="toggleFav('${p.id}')">${fav ? "♥ В избранном" : "♡ В избранное"}</button><button class="btn ghost" onclick="openTasting('${p.id}')">Оценить</button></div>
    ${wineBlock(p, w)}${p.c >= 3 ? `<h3>Стоишь у полки? Проверь ценник</h3><div class="card"><div class="row"><input class="num" id="ask" type="number" inputmode="decimal" placeholder="₼" aria-label="Цена в магазине"><div class="grow verdict" id="verdict" style="margin:0"></div></div></div>` : ""}
    <h3>История цены</h3><div class="card">${priceVerdict(p)}${spark(p)}${wantHtml(p)}</div>
    <h3>Где купить</h3>${shopChips(p.o.length > 1)}<div class="card" id="shops">${shops.slice(0, 5).map(shop).join("") || `<span class="muted">${shopSort === "open" ? "Сейчас все эти магазины закрыты." : `В пределах ${NEAR} км нет.`}</span>`}${shops.length > 5 ? `<button class="btn ghost wide" id="all-shops">Ещё ${shops.length - 5}</button>` : ""}</div>
    <div id="snacks"></div>
    ${cheaperHtml(p)}
    ${sizes.length ? `<h3>Другие объёмы</h3>${sizes.map((x) => row(x, "", undefined, `${vol(x.v)} · от ${azn(x.min)} · ${azn(x.min / x.v * 1000)} за литр`)).join("")}` : ""}
    <div class="card wiki" id="wiki" style="margin-top:16px"><span class="muted">Ищу в Википедии…</span></div>
    <div class="links"><a href="#" id="share">Поделиться</a><a target="_blank" rel="noopener" href="https://www.google.com/search?q=${q}">Google</a>
      ${p.t === "вино" || p.t === "игристое" ? `<a target="_blank" rel="noopener" href="https://www.vivino.com/search/wines?q=${q}">Оценки Vivino</a>` : ""}
      ${STRONG.includes(p.t) ? `<a target="_blank" rel="noopener" href="https://www.google.com/search?q=${q}+review+tasting+notes">Отзывы</a>` : ""}</div>`;
  return [html, () => {
    loadWiki(p); loadSnacks(p);
    if ($("all-shops")) $("all-shops").onclick = () => { $("shops").innerHTML = shops.map(shop).join(""); };
    $("share").onclick = (e) => { e.preventDefault(); share(p.n, `${p.n} — от ${azn(p.min)}`, `${HOME_URL}#p=${p.id}`); };
    if ($("ask")) $("ask").oninput = () => {
      const x = parseFloat($("ask").value.replace(",", ".")), v = $("verdict"); $("range")?.querySelector(".you")?.remove();
      if (!x) { v.textContent = ""; return; }
      const cheaper = p.o.filter((o) => o[1] < x).length, all = p.o.length, diff = x - p.avg;
      v.className = "grow verdict " + (x <= p.avg * 0.95 ? "good" : x > p.avg * 1.05 ? "bad" : "acc");
      v.textContent = x <= p.min ? "Бери. Дешевле не нашёл." : x <= p.avg * 0.95 ? `Хорошая цена: на ${azn(-diff)} ниже средней.` : x <= p.avg * 1.05 ? "Обычная цена." : cheaper === all ? `Дорого: все ${all} магазинов дешевле.` : `Дороговато: дешевле в ${cheaper} из ${all}.`;
      if ($("range")) { const i = document.createElement("i"); i.className = "you"; i.style.left = Math.max(0, Math.min(100, (x - p.min) / span * 100)) + "%"; $("range").append(i); }
    };
  }];
}
function spark(p) {
  const h = (p.h || []).map(([d, v]) => [new Date(d).getTime(), v]);
  if (h.length < 2) return `<span class="muted small">С ${new Date(h[0]?.[0] || CAT.updated * 1000).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })} цена не менялась.</span>`;
  h.push([CAT.updated * 1000, h[h.length - 1][1]]);
  const x0 = h[0][0], xs = h[h.length - 1][0] - x0 || 1, lo = Math.min(...h.map((a) => a[1])), hi = Math.max(...h.map((a) => a[1])), ys = hi - lo || 1;
  const pt = h.map(([x, y]) => [(x - x0) / xs * 300, 60 - (y - lo) / ys * 50]);
  let path = `M${pt[0]}`; for (let i = 1; i < pt.length; i++) path += `H${pt[i][0]}V${pt[i][1]}`;
  return `<svg class="spark" viewBox="0 0 300 70" preserveAspectRatio="none"><path d="${path}" fill="none" style="stroke:var(--accent)" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>
    <div class="row between small muted"><span>${new Date(x0).toLocaleDateString("ru-RU")}</span><span>мин. ${azn(lo)} · макс. ${azn(hi)}</span><span>сегодня</span></div>`;
}
function toggleFav(id) { if (S.fav.includes(id)) delete S.want[id]; S.fav = S.fav.includes(id) ? S.fav.filter((x) => x !== id) : [id, ...S.fav]; save(); repaint(); }
function toggleBar(id) {
  const p = BY.get(id), ex = S.bar.find((b) => b.pid === id);
  if (ex && ex.level !== "empty") return toast("Эта бутылка уже в баре");
  if (ex) { ex.level = "full"; delete ex.ml; delete ex.op; } else S.bar.push({ id: uid(), pid: id, n: p.n, t: p.t, v: p.v, img: p.img, level: "full", at: Date.now() });
  save(); sound("pop"); toast("Поставил в бар"); repaint(); if (tab === "bar") renderBar();
}
async function share(title, text, url) {
  if (NATIVE) return native("share", { title, text: [text, url].filter(Boolean).join("\n") }).catch(() => {});
  try { if (navigator.share) await navigator.share({ title, text, url }); else { await navigator.clipboard.writeText([text, url].filter(Boolean).join("\n")); toast("Скопировано"); } } catch (e) { /* отменили */ }
}

// Википедия: показываем статью, только если её заголовок похож на название товара
const wikiCache = new Map();
async function loadWiki(p) {
  const put = (h) => { const b = $("wiki"); if (b && stack.length) b.innerHTML = h; };
  if (wikiCache.has(p.id)) return put(wikiCache.get(p.id));
  const box = $("wiki");
  const brand = p.n.replace(/\d+([.,]\d+)?\s*(ml|l|lt|мл|л|cl|lit\w*)\b\.?/gi, "").replace(/\d+([.,]\d+)?\s*%/g, "").replace(/\(.*?\)/g, "").replace(/\b\d+\s*(yo|y\/?o|years?)?\b/gi, "").replace(/\s+/g, " ").trim();
  const stop = /^(red|white|rose|dry|sweet|extra|gold|silver|black|blue|premium|original|special|classic|reserve|reserva|vodka|wine|beer|gin|rum|whisky|whiskey|cognac|tequila|the|and)$/;
  const words = norm(brand).split(" ").filter((w) => w.length > 2 && !stop.test(w));
  try {
    for (const lang of ["ru", "en"]) for (const query of [...new Set([brand, words.slice(0, 2).join(" "), words[0]])]) {
      if (!query) continue;
      const s = await getJson(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=1&format=json&origin=*`);
      const hit = s.query?.search?.[0]; if (!hit) continue;
      const tw = norm(hit.title).split(" ");
      if (!words.slice(0, 2).some((w) => tw.some((t) => t === w || translit(t) === w || translit(t) === translit(w)))) continue;
      const sum = await getJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title)}`);
      if (!sum.extract || sum.type === "disambiguation") continue;
      if (!/виск|вод[кч]|вин[оа]|пив|джин|ром\b|коньяк|бренд|ликёр|ликер|текил|шампан|напит|алког|вермут|спирт|настойк|виногра|whisk|vodka|wine|beer|\bgin\b|\brum\b|cognac|brandy|liqueur|tequila|champagne|drink|spirit|distill|brew|grape|vermouth|raki/i.test(sum.extract)) continue;
      const h = `<b>${esc(sum.title)}</b><p>${esc(sum.extract)}</p><a target="_blank" rel="noopener" href="${esc(sum.content_urls?.mobile?.page || "")}">Википедия${lang === "en" ? " (англ.)" : ""}</a>`;
      wikiCache.set(p.id, h); if ($("wiki") === box) put(h); return;
    }
    wikiCache.set(p.id, `<span class="muted">В Википедии статьи нет.</span>`);
    if ($("wiki") === box) put(wikiCache.get(p.id));
  } catch (e) { if ($("wiki") === box) put(`<span class="muted">Википедия не ответила.</span>`); }
}

// ---------- СКАНЕР ----------
function openScan() {
  openSheet(() => [`<h2>Сканер штрихкода</h2><p class="muted small">Наведи на штрихкод бутылки. Коды беру у самих магазинов, а чего у них нет, ищу в открытой базе Open Food Facts.</p>
    <div class="cam" id="cam" hidden><video id="vid" playsinline muted></video></div><p class="small muted" id="cam-msg"></p>
    <div class="row"><input id="code" inputmode="numeric" placeholder="или введи цифры под штрихкодом" aria-label="Штрихкод"><button class="btn" onclick="lookup($('code').value)">Найти</button></div><div id="scan-res" style="margin-top:14px"></div>`, startCam]);
}
async function startCam() {
  let stream, dead = false;
  onLeave = () => { dead = true; stream?.getTracks().forEach((t) => t.stop()); };
  if (NATIVE) {
    try { const r = await native("scan"); if (!dead && r.code) scanned(r.code); }
    catch (e) { if (!dead && $("cam-msg")) $("cam-msg").textContent = "Сканер не открылся: ему нужны сервисы Google, а в первый раз ещё и интернет. Цифры можно ввести вручную."; }
    return;
  }
  if (!("BarcodeDetector" in window) || !navigator.mediaDevices) { $("cam-msg").textContent = "Этот браузер не умеет читать штрихкоды камерой. На Android нужен Chrome. Цифры можно ввести вручную."; return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    if (dead) { stream.getTracks().forEach((t) => t.stop()); return; }
    const v = $("vid"); v.srcObject = stream; $("cam").hidden = false; await v.play();
    const det = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "qr_code"] });
    while (!dead) {
      const r = await det.detect(v).catch(() => []);
      if (r.length && !dead) { navigator.vibrate?.(60); onLeave(); onLeave = null; $("cam").hidden = true; return scanned(r[0].rawValue); }
      await new Promise((f) => setTimeout(f, 180));
    }
  } catch (e) { if (!dead && $("cam-msg")) $("cam-msg").textContent = "Нет доступа к камере. Цифры можно ввести вручную."; }
}

// ---------- СПИСОК ПОКУПОК ----------
function toList(id, n = 1, quiet) {
  const ex = S.list.find((x) => x.pid === id); if (ex) ex.n += n; else S.list.push({ pid: id, n }); save();
  if (!quiet) { toast(ex ? "Добавил ещё одну" : "В списке"); repaint(); }
}
function setQty(id, d) { const x = S.list.find((i) => i.pid === id); if (!x) return; x.n += d; if (x.n < 1) S.list = S.list.filter((i) => i !== x); save(); repaint(); }
function planList() {
  const items = S.list.map((x) => ({ ...x, p: BY.get(x.pid) })).filter((x) => x.p);
  const total = items.reduce((a, x) => a + x.p.min * x.n, 0), V = new Map();
  for (const x of items) for (const [vi, price] of x.p.o) { const v = V.get(vi) || { sum: 0, has: 0 }; v.sum += price * x.n; v.has++; V.set(vi, v); }
  const shops = [...V].map(([vi, v]) => ({ vi, ...v })).filter((x) => shopSort === "near" ? (km(x.vi) ?? 99) <= NEAR : shopSort === "open" ? openNow(x.vi)?.on : true).sort((a, b) => b.has - a.has || a.sum - b.sum);
  return { items, total, shops };
}
function openList() {
  openSheet(() => {
    const { items, total, shops } = planList();
    if (!S.list.length) return `<h2>Список покупок</h2><div class="empty">${ic("cart")}Пусто. Добавляй бутылки из каталога, и я найду один магазин, где весь список дешевле.</div>`;
    const gone = S.list.length - items.length;
    return `<h2>Список покупок</h2>${items.map((x) => row(x.p, `<div class="stepper"><button onclick="setQty('${x.pid}',-1)" aria-label="Меньше">−</button><b>${x.n}</b><button onclick="setQty('${x.pid}',1)" aria-label="Больше">+</button></div>`)).join("")}
      ${gone ? `<p class="small bad">${gone} из списка сейчас нигде нет.</p>` : ""}
      <h3>В одном магазине</h3>${shopChips(true)}${shops.slice(0, 3).map((s) => { const miss = items.filter((x) => !x.p.o.some((o) => o[0] === s.vi)); return `<div class="card">${shopRow(s.vi, s.sum)}
        <div class="small ${miss.length ? "muted" : "good"}">${miss.length ? "нет: " + esc(miss.map((x) => x.p.n).join(", ")) : "есть всё"}</div></div>`; }).join("") || `<p class="muted small">${shopSort === "near" ? `В пределах ${NEAR} км ничего из списка нет.` : "Сейчас такие магазины закрыты."}</p>`}
      ${pairHtml(items, shops)}
      <div class="card" style="margin-top:16px"><div class="row between"><span>Если брать каждое, где дешевле</span><b>${azn(total)}</b></div><div class="small muted">Без доставки: у каждого магазина она своя.</div></div>
      <div class="btns"><button class="btn" onclick="shareList()">Отправить</button><button class="btn ghost" onclick="clearList()">Очистить</button></div>`;
  });
}
function shareList() { const { items, total } = planList(); share("Список", items.map((x) => `${x.n} × ${x.p.n} (${azn(x.p.min)}, ${CAT.venues[x.p.o[0][0]].name})`).join("\n") + `\nИтого от ${azn(total)}`); }
function clearList() { const old = S.list; S.list = []; save(); repaint(); toast("Список очищен", () => { S.list = old; save(); repaint(); }); }

// ---------- ВЕЧЕРИНКА ----------
let P = { people: 8, hours: 4, rate: 1, tier: "mid", mix: { пиво: 40, вино: 30, крепкое: 30 } }, partyPick = [];
function partyPlan() {
  const need = P.people * P.hours * P.rate, sum = Object.values(P.mix).reduce((a, b) => a + b, 0) || 1, out = [];
  const src = { пиво: [["пиво"], 330, 1000, 5], игристое: [["игристое"], 750, 750, 12], вино: [P.mix.игристое === undefined ? ["вино", "игристое"] : ["вино"], 750, 750, 12.5], крепкое: [["водка", "виски", "джин", "ром", "текила"], 500, 1000, 40] };
  for (const [k, pct] of Object.entries(P.mix)) {
    if (!pct) continue;
    const [types, lo, hi, abv] = src[k];
    const pool = CAT.products.filter((p) => types.includes(p.t) && p.v >= lo && p.v <= hi && p.c >= 3 && p.img).sort((a, b) => a.min / a.v - b.min / b.v);
    if (!pool.length) continue;
    const [a, b] = { low: [0.04, 0.3], mid: [0.35, 0.65], top: [0.75, 0.95] }[P.tier];
    const zone = pool.slice(Math.floor(pool.length * a), Math.max(1, Math.ceil(pool.length * b))).sort((x, y) => y.c - x.c);
    const want = need * pct / sum, picks = [zone[0]];
    if (want > 12) { const two = zone.find((x) => x.t !== zone[0].t) || zone.find((x) => x.g !== zone[0].g); if (two) picks.push(two); }
    for (const p of picks) out.push({ p, n: Math.max(1, Math.ceil(want / picks.length / units(p.v, p.a || abv) - 0.15)) });
  }
  return { need, out };
}
function openParty() {
  openSheet(() => {
    const { need, out } = partyPlan(); partyPick = out; const cost = out.reduce((a, x) => a + x.p.min * x.n, 0);
    const rng = (k, n, lo, hi, v, suf) => `<label><span>${n}: <b style="color:var(--text)">${v}${suf}</b></span><input type="range" min="${lo}" max="${hi}" value="${v}" onchange="${k};repaint()"></label>`;
    return `<h2>Вечеринка</h2><div class="form">${rng("P.people=+this.value", "Пьющих гостей", 2, 40, P.people, "")}${rng("P.hours=+this.value", "Часов", 1, 8, P.hours, "")}</div>
      <h3>Как пьём</h3><div class="chips wrap">${[[0.7, "Спокойно"], [1, "Нормально"], [1.4, "Бодро"]].map(([v, n]) => `<button class="chip ${P.rate === v ? "on" : ""}" onclick="P.rate=${v};repaint()">${n}</button>`).join("")}</div>
      <h3>Что пьём</h3><div class="form">${Object.keys(P.mix).map((k) => rng(`P.mix['${k}']=+this.value`, cap(k), 0, 100, P.mix[k], "")).join("")}</div>
      <h3>Бюджет</h3><div class="chips wrap">${[["low", "Попроще"], ["mid", "Средний"], ["top", "Подороже"]].map(([v, n]) => `<button class="chip ${P.tier === v ? "on" : ""}" onclick="P.tier='${v}';repaint()">${n}</button>`).join("")}</div>
      <div class="price"><div><span class="muted small">выйдет примерно</span><div class="big-n">${azn(Math.round(cost))}</div></div><div class="small muted" style="text-align:right">${azn(cost / P.people)} с человека<br>${fmt(need)} порций</div></div>
      ${out.map((x) => row(x.p, `<b class="big-n" style="font-size:20px">${x.n}</b>`, undefined, `${vol(x.p.v)} · ${azn(x.p.min)} · вместе ${azn(x.p.min * x.n)}`)).join("") || `<p class="muted">Выбери хоть что-нибудь.</p>`}
      <p class="small muted">Порция — 10 г спирта. В час на человека считаю по ${fmt(P.rate)}. Бутылки: самые распространённые в своей цене, по реальным ценам. Воды бери минимум по литру на гостя.</p>
      <button class="btn wide" onclick="partyPick.forEach((x)=>toList(x.p.id,x.n,true));toast('Всё в списке');openList()">Всё в список покупок</button>`;
  });
}

// ---------- МОЙ БАР ----------
async function renderBar() {
  await ready;
  if (!S.bar.length) { $("bar-list").innerHTML = `<div class="empty">${ic("bottle")}Бар пуст. Поставь сюда свои бутылки, и я скажу, что из них смешать.</div>`; $("unlock").innerHTML = ""; return; }
  const items = [...S.bar].sort((a, b) => (a.level === "empty") - (b.level === "empty") || a.t.localeCompare(b.t) || a.n.localeCompare(b.n));
  const full = items.filter((b) => b.level !== "empty"), worth = full.reduce((a, b) => a + (BY.get(b.pid)?.min || 0) * (bottleMl(b) / (b.v || 700)), 0);
  let html = `<div class="stats"><div class="stat"><b>${full.length}</b><span>${plural(full.length, "бутылка", "бутылки", "бутылок")}</span></div><div class="stat tap" onclick="cMode='can';showTab('cocktails')"><b>${COCK.filter(canMake).length}</b><span>коктейлей</span></div><div class="stat"><b>${fmt(Math.round(worth))}</b><span>₼ в баре</span></div></div>`, last = "";
  for (const b of items) {
    const g = b.level === "empty" ? "закончились" : b.t; if (g !== last) { html += `<h3>${esc(g)}</h3>`; last = g; }
    const p = BY.get(b.pid), open = `class="grow tap" onclick="openBottle('${b.id}')"`;
    html += `<div class="item" ${b.level === "empty" ? 'style="opacity:.6"' : ""}><div class="thumb ${b.img ? "" : "dark"}">${pic(b.img, 120)}</div><div ${open}><div class="nm">${esc(b.n)}</div>
      <div class="muted small">${[vol(b.v), b.level === "empty" ? "пустая" : `осталось ${bottleMl(b)} мл`, p ? "от " + azn(p.min) : ""].filter(Boolean).join(" · ")}</div></div>
      ${b.level === "empty" && p ? `<button class="pill" onclick="toList('${p.id}')">Купить</button>` : ""}
      <button class="lvl" onclick="cycleLevel('${b.id}')" aria-label="Изменить остаток"><i style="height:${Math.round(bottleMl(b) / (b.v || 700) * 88)}%"></i></button><button class="del" onclick="removeBottle('${b.id}')" aria-label="Убрать">${ic("x")}</button></div>`;
  }
  $("bar-list").innerHTML = html + `<p class="muted small center">Нажми на строку, чтобы указать остаток в мл, или на бутылочку, чтобы быстро сменить.</p><button class="btn ghost wide" style="margin-bottom:8px" onclick="openGuests()">Меню для гостей</button>`;
  // какая бутылка откроет больше всего новых коктейлей
  const gain = new Map();
  for (const c of COCK) { if (!c.ing.some((i) => i.kind === "alc")) continue; const m = missing(c); if (m.length === 1) { const k = m[0].ru || m[0].en; const g = gain.get(k) || { i: m[0], list: [] }; g.list.push(c); gain.set(k, g); } }
  const top = [...gain.values()].sort((a, b) => b.list.length - a.list.length).slice(0, 5);
  $("unlock").innerHTML = top.length ? `<div class="hd"><h2>Что докупить</h2></div>` + top.map(({ i, list }) => {
    const p = findFor(i), t = `+${list.length} ${plural(list.length, "коктейль", "коктейля", "коктейлей")}: ${list.slice(0, 2).map((c) => c.n).join(", ")}${list.length > 2 ? "…" : ""}`;
    return `<div class="item"><div class="thumb ${p ? "" : "dark"}">${pic(p?.img, 120)}</div><div class="grow ${p ? "tap" : ""}" ${p ? `onclick="openProduct('${p.id}')"` : ""}><div class="nm">${esc(cap(i.ru || i.en))}</div><div class="small good">${esc(t)}</div>${p ? `<div class="muted small">${esc(p.n)}, от ${azn(p.min)}</div>` : ""}</div>${p ? `<button class="pill" onclick="toList('${p.id}')">В список</button>` : ""}</div>`;
  }).join("") : "";
}
function cycleLevel(id) { const b = S.bar.find((x) => x.id === id); b.level = NEXT[b.level] || "full"; delete b.ml; touchBottle(b); save(); renderBar(); }
function removeBottle(id) { const i = S.bar.findIndex((x) => x.id === id); if (i < 0) return; const [b] = S.bar.splice(i, 1); save(); renderBar(); toast("Убрал из бара", () => { S.bar.splice(i, 0, b); save(); renderBar(); }); }
function openAddBottle() {
  openSheet(() => [`<h2>Добавить бутылку</h2><div class="search" style="margin:12px 0 0"><input id="ab-q" type="search" placeholder="Начни вводить название" autocomplete="off"><button class="sq" onclick="openScan()" aria-label="Сканировать штрихкод">${ic("scan")}</button></div><div id="ab-res" style="margin-top:10px"></div>
    <h3>Нет в каталоге</h3><div class="form"><input id="ab-name" placeholder="Название"><div class="two"><select id="ab-type">${TYPES.concat("биттер").map((t) => `<option>${t}</option>`).join("")}</select><input id="ab-vol" type="number" inputmode="numeric" placeholder="Объём, мл"></div><button class="btn ghost" onclick="addManual()">Добавить вручную</button></div>`, () => {
    const run = () => {
      const q = $("ab-q").value.trim(); if (q.length < 2) { $("ab-res").innerHTML = ""; return; }
      let r = CAT.products.filter(queryMatcher(q)); if (!r.length) r = CAT.products.filter(queryMatcher(fixTypos(q)));
      $("ab-res").innerHTML = r.slice(0, 15).map((p) => row(p, `<button class="pill" onclick="toggleBar('${p.id}')">${S.bar.some((b) => b.pid === p.id && b.level !== "empty") ? "в баре" : "+"}</button>`, `toggleBar('${p.id}')`)).join("") || `<p class="muted small">Не нашлось.</p>`;
    };
    let t; $("ab-q").oninput = () => { clearTimeout(t); t = setTimeout(run, 150); };
    $("ab-q").value = openAddBottle.q || ""; run(); $("ab-q").addEventListener("input", () => { openAddBottle.q = $("ab-q").value; });
    setTimeout(() => $("ab-q")?.focus(), 300);
  }]);
}
function addManual() {
  const n = $("ab-name").value.trim(); if (!n) return $("ab-name").focus();
  S.bar.push({ id: uid(), pid: null, n, t: $("ab-type").value, v: +$("ab-vol").value || null, img: null, level: "full", at: Date.now() }); save(); toast("Поставил в бар"); closeAll();
}

// ---------- КОКТЕЙЛИ ----------
let cMode = "classic", cBase = "", ckPage = 1, portions = 1;
$("cmodes").onclick = (e) => { const b = e.target.closest(".chip"); if (b) { cMode = b.dataset.m; ckPage = 1; renderCocktails(); } };
$("cbase").onclick = (e) => { const b = e.target.closest(".chip"); if (b) { cBase = cBase === b.dataset.b ? "" : b.dataset.b; ckPage = 1; renderCocktails(); } };
let cqT; $("cq").oninput = () => { clearTimeout(cqT); cqT = setTimeout(() => { ckPage = 1; if ($("cq").value.trim()) cMode = "all"; renderCocktails(); }, 160); };
$("cmore").onclick = () => { ckPage++; renderCocktails(); };

// чем можно закрыть конкретный ингредиент
const SAME = [[/triple sec|cointreau|orange curacao|orange liqueur|grand marnier/, /triple sec|cointreau|куантро|cura[cs]ao|grand marnier/], [/kahlua|coffee liqueur|tia maria/, /kahlua|kahlau|калуа|coffee liq|tia maria/],
  [/baileys|irish cream/, /baileys|бейлис|irish cream|sheridan/], [/j.germeister/, /j.germeister|егермейстер/], [/amaretto/, /amaretto|амаретто|disaronno/], [/sambuca/, /sambuca|самбука/], [/absinthe/, /absinth|absin|абсент|xenta/],
  [/campari/, /campari|кампари/], [/aperol/, /aperol|апероль/], [/lillet/, /lillet/], [/dubonnet/, /dubonnet/], [/malibu|coconut liqueur/, /malibu|batida|coconut|малибу/], [/melon/, /melon|midori/],
  [/maraschino liqueur/, /maraschino/], [/creme de cassis/, /cassis/], [/creme de menthe/, /menthe|mint liq/], [/creme de cacao|chocolate liqueur/, /cacao|chocolate/], [/blue cura/, /blue cura/], [/peach.*schnapps|peachtree/, /peach|archers/],
  [/cherry (brandy|liqueur|heering)/, /cherry|вишн/], [/banan/, /banan/], [/limoncello/, /limoncello/], [/ouzo/, /ouzo/], [/frangelico/, /frangelico/], [/galliano/, /galliano/], [/elderflower|st\. germain/, /elderflower|germain/], [/port\b/, /\bport\b|porto|портвейн/], [/sherry/, /sherry|херес/], [/cachaca/, /cacha[cç]a|кашаса/], [/mezcal/, /mezcal|мескаль/], [/passoa|passion.*liq/, /passoa/], [/apricot brandy/, /apricot/]];
const hasWord = (n, k) => ` ${n} `.includes(` ${k} `) || ` ${n} `.includes(` ${k}s `); // целым словом: в «Original» нет джина
function fits(b, ing) { // b — бутылка из бара или товар каталога
  const key = ing.en.toLowerCase(), n = norm(b.n), same = SAME.find(([a]) => a.test(key));
  if (same) return same[1].test(n);
  if (hasWord(n, norm(key))) return b.t !== "ликёр" || ing.type === "ликёр";
  if (ing.type === "биттер") return b.t === "биттер" || (/angostura|ангостур|peychaud|\bbitters\b|bitter truth/.test(n) && b.t !== "ром");
  if (!ing.generic) return false;
  if (ing.type === "вермут") {
    if (b.t !== "вермут" || /campari|aperol|bitter|биттер|prosecco|asti|fernet|branca/.test(n)) return false;
    const dry = /dry|secco|сух/.test(n);
    return /dry/.test(key) ? dry : /sweet|red|rosso/.test(key) ? /rosso|red|россо|красн/.test(n) : true;
  }
  if (/red wine/.test(key)) return b.t === "вино" && (b.wc === "красное" || /red|красн|merlot|cabernet|saperavi|rosso|malbec|shiraz/.test(n));
  if (/white wine/.test(key)) return b.t === "вино" && (b.wc === "белое" || /white|бел|chardonnay|sauvignon|riesling|bianco|pinot grigio/.test(n));
  return b.t === ing.type;
}
const have = (ing) => (ing.kind === "basic" ? true : ing.kind === "alc" ? S.bar.some((b) => b.level !== "empty" && fits({ ...b, wc: BY.get(b.pid)?.wc }, ing)) : false);
const missing = (c) => c.ing.filter((i) => i.kind === "alc" && !have(i));
const canMake = (c) => c.ing.some((i) => i.kind === "alc") && !missing(c).length;
const findFor = (ing) => { const l = CAT.products.filter((p) => fits(p, ing)); return l.filter((p) => p.v >= 350 && p.c >= 3).slice(0, 12).sort((a, b) => a.min - b.min)[0] || l[0]; };

const classic = (c) => (c.cl ?? (c.ru ? 1 : 0));
const stepsOf = (c) => (c.ru || c.how).split(/(?<=[.!])\s+(?=[A-ZА-ЯЁ(])/).map((s) => s.trim()).filter((s) => s.length > 2);
function cocktailCard(c, miss) {
  return `<button class="pcard" onclick="openCocktail('${c.id}')"><div class="ph dark"><img loading="lazy" src="${esc(cimg(c, true))}" alt="">${S.cfav.includes(c.id) ? `<span class="hrt">${ic("heart")}</span>` : ""}</div>
    <div class="info"><div class="nm"><b>${esc(c.n)}</b></div><div class="sub">${miss ? `<span class="acc">нужно: ${esc(miss.ru || miss.en)}</span>` : esc(c.ing.filter((i) => i.kind === "alc").map((i) => i.ru || i.en).join(", "))}</div></div></button>`;
}
async function renderCocktails() {
  document.querySelectorAll("#cmodes .chip").forEach((x) => x.classList.toggle("on", x.dataset.m === cMode));
  if (!COCK.length && !failed) $("cgrid").innerHTML = skeleton(4);
  await ready; if (failed) { $("cgrid").innerHTML = offline; return; }
  $("cbase").innerHTML = ["водка", "джин", "ром", "виски", "текила", "игристое", "вино", "коньяк", "ликёр", "пиво"].map((t) => `<button class="chip ${cBase === t ? "on" : ""}" data-b="${t}">${cap(t)}</button>`).join("");
  const q = norm($("cq").value); let list = COCK, hint = "";
  if (q) list = list.filter((c) => norm(c.n).includes(q) || norm(c.n).includes(translit(q)) || c.ing.some((i) => norm(i.en).includes(q) || (i.ru && norm(i.ru).includes(q))));
  if (cBase) list = list.filter((c) => c.ing.some((i) => i.type === cBase));
  const bar = S.bar.some((b) => b.level !== "empty");
  if (cMode === "can" || cMode === "one") {
    if (!bar) { $("c-hint").textContent = ""; $("cgrid").innerHTML = `<div class="empty">${ic("glass")}Сначала поставь бутылки в «Мой бар».<br><button class="btn ghost" style="margin-top:14px" onclick="showTab('bar')">Открыть бар</button></div>`; $("cmore").hidden = true; return; }
    list = cMode === "can" ? list.filter(canMake) : list.filter((c) => missing(c).length === 1);
    hint = cMode === "can" ? "Алкоголь для них у тебя есть. Соки и сиропы смотри в рецепте. Бутылки одного типа считаю взаимозаменяемыми: скотч и ирландский виски, любой джин. " : "";
  } else if (cMode === "classic") { list = list.filter(classic); hint = "Самые известные рецепты. "; }
  else if (cMode === "own") list = list.filter((c) => c.own);
  else if (cMode === "fav") list = list.filter((c) => S.cfav.includes(c.id));
  $("c-hint").textContent = `${hint}${list.length} ${plural(list.length, "коктейль", "коктейля", "коктейлей")}`;
  const slice = list.slice(0, ckPage * PAGE);
  $("cgrid").innerHTML = slice.map((c) => cocktailCard(c, cMode === "one" ? missing(c)[0] : null)).join("") || `<div class="empty">${ic("glass")}${cMode === "fav" ? "Нажми ♡ в рецепте, и он будет здесь." : cMode === "own" ? "Придумал своё? Запиши, и оно попадёт в меню для гостей и в рулетку." : "Ничего не нашлось."}</div>`;
  if (cMode === "own") $("cgrid").insertAdjacentHTML("afterbegin", `<button class="btn" style="grid-column:1/-1" onclick="openOwn()">Записать свой коктейль</button>`);
  $("cmore").hidden = list.length <= slice.length;
}
// унции, рюмки и чайные ложки → миллилитры, с учётом числа порций
const ML = { oz: 30, shot: 45, shots: 45, jigger: 45, jiggers: 45, cl: 10, ml: 1, dl: 100, tsp: 5, tblsp: 15, tbsp: 15, cup: 240, cups: 240, pint: 475, qt: 950, l: 1000 };
const CNT = { dash: "дэш", dashes: "дэша", splash: "чуть-чуть", pinch: "щепотка", slice: "ломтик", wedge: "долька", sprig: "веточка", sprigs: "веточки", cube: "кубик", part: "часть", parts: "части", drops: "капли" };
const WORD = { "top": "долить", "top up": "долить", "top up with": "долить", "fill": "долить", "fill with": "долить", "fill to top with": "долить", "to taste": "по вкусу", "garnish": "украсить", "garnish with": "украсить", "dash": "дэш", "twist of": "цедра", "1 twist of": "цедра", "cubes": "кубики", "juice of 1/2": "сок половинки", "juice of 1": "сок одного", "juice of 1/4": "сок четвертинки", "crushed": "дроблёный", "1 whole": "1 целый", "full glass": "полный бокал", "squeeze": "выжать", "chopped": "нарезать", "pinch": "щепотка" };
function measure(m, k) {
  const raw = m.trim(); if (!raw) return ""; const low = raw.toLowerCase();
  if (WORD[low]) return WORD[low] + (k > 1 && /сок|цедра|дэш|щеп|целый/.test(WORD[low]) ? ` × ${k}` : "");
  const t = low.replace(/½/g, "1/2").replace(/(\d)\s*-\s*\d+/, "$1");
  const x = t.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)\s*([a-z]*)(.*)$/) || null, y = !x && t.match(/^(\d+(?:\.\d+)?)\s*([a-z]*)(.*)$/);
  if (!x && !y) return raw;
  const n = (x ? (+x[1] || 0) + x[2] / x[3] : +y[1]) * k, u = x ? x[4] : y[2], rest = (x ? x[5] : y[3]).trim();
  if (ML[u]) { const ml = n * ML[u]; return (ml >= 1000 ? fmt(ml / 1000) + " л" : (ml < 10 ? fmt(Math.round(ml * 2) / 2) : Math.round(ml / 2.5) * 2.5 % 1 ? Math.round(ml) : Math.round(ml / 2.5) * 2.5) + " мл") + (rest && !/^[/,]/.test(rest) ? " " + rest : ""); }
  if (CNT[u] && !rest) return u === "splash" ? CNT[u] : `${fmt(n)} ${CNT[u]}`;
  return k === 1 ? raw : !u && !rest ? fmt(n) : `${raw} × ${k}`;
}
// спирта в порции: складываем только то, что измерено в объёме
const ABV = { водка: 40, джин: 40, ром: 40, виски: 40, текила: 38, коньяк: 40, ликёр: 25, вермут: 15, игристое: 11.5, вино: 12.5, пиво: 5 };
function cocktailUnits(c) {
  let u = 0;
  for (const i of c.ing) if (i.kind === "alc" && ABV[i.type]) { const m = measure(i.m || "", 1).match(/^([\d,]+) мл/); if (m) u += units(parseFloat(m[1].replace(",", ".")), ABV[i.type]); }
  return Math.round(u * 10) / 10;
}
function openCocktail(id) { portions = 1; openSheet(() => cocktailView(COCK.find((x) => x.id === id))); }
function cocktailView(c) {
  const rows = c.ing.map((i) => { const ok = have(i), cls = i.kind === "basic" ? "" : ok ? "ok" : i.kind === "alc" ? "no" : "buy"; return `<div class="ing"><span class="dot ${cls}"></span><span>${esc(cap(i.ru || i.en))}</span><span class="m">${esc(measure(i.m || "", portions))}</span></div>`; }).join("");
  const buy = missing(c).map((i) => [i, findFor(i)]).filter((a) => a[1]);
  const steps = stepsOf(c), left = servings(c);
  const u = cocktailUnits(c), q = encodeURIComponent(c.n);
  return [`<div class="hero dark"><img src="${esc(cimg(c))}" alt=""></div><h2>${esc(c.n)}</h2><div class="muted">${esc([c.cat, c.glass, c.alc === "Non alcoholic" ? "без алкоголя" : "", u ? `≈ ${fmt(u)} ${plural(Math.round(u), "порция", "порции", "порций")} спирта` : ""].filter(Boolean).join(" · "))}</div>
    <div class="row between" style="margin-top:16px"><span>Сколько делаем</span><div class="stepper"><button onclick="portions=Math.max(1,portions-1);repaint()" aria-label="Меньше">−</button><b>${portions}</b><button onclick="portions=Math.min(20,portions+1);repaint()" aria-label="Больше">+</button></div></div>
    <div class="card" style="margin-top:12px">${rows}</div><p class="small muted">Зелёная точка: есть в баре. Красная: нет. Кружок: купить в обычном магазине. Серая: обычно есть дома. Унции переведены в мл.</p>
    ${left !== null ? `<p class="${left ? "good" : "bad"}">${left ? `Из бара хватит на ${left >= 50 ? "50+" : left} ${plural(Math.min(left, 50), "порцию", "порции", "порций")}.` : "Бутылка есть, но остатка на порцию не хватит."}</p>` : ""}<h3>Готовим</h3><button class="btn wide" style="margin:0 0 8px" onclick="openCook('${c.id}')">Готовить по шагам</button><div class="card"><ol class="steps" id="steps">${steps.map((s) => `<li class="tap">${esc(s)}</li>`).join("")}</ol></div>
    ${buy.length ? `<h3>Докупить</h3>${buy.map(([i, p]) => row(p, `<button class="pill" onclick="toList('${p.id}')">В список</button>`, undefined, `${esc(i.ru || i.en)} · от ${azn(p.min)}`)).join("")}` : ""}
    <div class="btns"><button class="btn" id="made">Сделал, записать</button><button class="btn ghost" onclick="toggleCFav('${c.id}')">${S.cfav.includes(c.id) ? "♥ В избранном" : "♡ В избранное"}</button></div>
    <div class="links">${c.ru ? "" : `<a target="_blank" rel="noopener" href="https://translate.google.com/?sl=en&tl=ru&op=translate&text=${encodeURIComponent(c.how)}">Перевести</a>`}<a target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${q}+cocktail">Видео</a><a href="#" id="share">Поделиться</a></div>${c.own ? `<button class="btn ghost wide" id="own-ed">Изменить рецепт</button>` : ""}`, () => {
    $("steps").onclick = (e) => e.target.closest("li")?.classList.toggle("done");
    $("made").onclick = () => { closeAll(); made(c, portions, true); };
    if ($("own-ed")) $("own-ed").onclick = () => openOwn(c.id);
    $("share").onclick = (e) => { e.preventDefault(); share(c.n, c.n + "\n" + c.ing.map((i) => `${i.ru || i.en} ${measure(i.m || "", 1)}`.trim()).join("\n"), c.own ? "" : `${HOME_URL}#c=${c.id}`); };
  }];
}
function toggleCFav(id) { S.cfav = S.cfav.includes(id) ? S.cfav.filter((x) => x !== id) : [id, ...S.cfav]; save(); repaint(); }

// ---------- РУЛЕТКА ----------
let rMode = null, rWin = null;
function openRoulette() {
  rWin = null; if (rMode === null) rMode = S.bar.some((b) => b.level !== "empty") ? "can" : "classic";
  openSheet(() => [`<h2>Рулетка</h2><div class="chips wrap">${[["can", "Из моего бара"], ["classic", "Классика"], ["all", "Все"]].map(([k, n]) => `<button class="chip ${rMode === k ? "on" : ""}" onclick="rMode='${k}';rWin=null;repaint()">${n}</button>`).join("")}</div>
    <div class="reel" id="reel">${rWin ? `<div><img src="${esc(cimg(rWin))}" alt=""></div>` : `<div class="empty">${ic("dice")}Крути или тряхни телефон</div>`}</div>
    <h2 id="r-name" style="text-align:center;min-height:30px">${rWin ? esc(rWin.n) : ""}</h2><div class="btns"><button class="btn" onclick="spin()">Крутить</button><button class="btn ghost" id="r-open" ${rWin ? "" : "disabled style='opacity:.4'"} onclick="openCocktail(rWin.id)">Рецепт</button></div>`, () => {
    let last = 0; const f = (e) => { const a = e.accelerationIncludingGravity; if (a && Math.hypot(a.x, a.y, a.z) > 26 && Date.now() - last > 2500) { last = Date.now(); spin(); } };
    window.addEventListener("devicemotion", f); onLeave = () => { window.removeEventListener("devicemotion", f); clearTimeout(spin.t); spin.busy = false; };
  }]);
}
async function spin() {
  await ready; if (spin.busy) return;
  const pool = rMode === "can" ? COCK.filter(canMake) : rMode === "classic" ? COCK.filter(classic) : COCK;
  if (!pool.length) return toast("Из твоего бара пока ничего не выходит");
  spin.busy = true; sound("shake"); $("r-name").textContent = "";
  const seq = Array.from({ length: 14 }, () => pool[Math.floor(Math.random() * pool.length)]), win = seq[13];
  $("reel").innerHTML = `<div>${seq.map((c) => `<img src="${esc(cimg(c, true))}" alt="">`).join("")}</div>`;
  $("reel").firstChild.animate([{ transform: "translateY(0)" }, { transform: `translateY(-${13 * 250}px)` }], { duration: 2200, easing: "cubic-bezier(.1,.7,.1,1)", fill: "forwards" });
  spin.t = setTimeout(() => { spin.busy = false; rWin = win; navigator.vibrate?.([40, 40, 90]); if ($("r-name")) { $("r-name").textContent = win.n; $("r-open").disabled = false; $("r-open").style.opacity = 1; } }, 2300);
}

// ---------- МОЁ: дневник, счётчик, избранное ----------
let seg = "diary", tRating = 0;
$("seg").onclick = (e) => { const b = e.target.closest("button"); if (b) { seg = b.dataset.s; renderMe(); } };
async function renderMe() {
  await ready;
  $("seg").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.s === seg));
  $("me").innerHTML = { diary: diaryView, count: countView, fav: favView }[seg]() + `<div class="hd"><h2>Данные</h2></div><p class="muted small">Всё хранится только на этом телефоне. Сохраняй копию перед сменой телефона или очисткой Chrome.</p>
    <div class="muted small" style="margin:6px 0 8px">${S.bk ? "Последняя копия: " + dayOf(S.bk) + "." : "Копии ещё не было."} Для переезда на новый телефон: сохрани тут, восстанови там.</div><div class="btns"><button class="btn ghost" onclick="exportData()">Сохранить копию</button><label class="btn ghost tap">Восстановить<input type="file" accept="application/json,.json" hidden onchange="importData(this.files[0])"></label></div><button class="btn ghost wide" onclick="toggleMute()">Звуки: ${S.mute ? "выключены" : "включены"}</button><button class="btn ghost wide" onclick="openLook()">Оформление и цвета</button><button class="btn ghost wide" onclick="openWardrobe()">Гардероб Игоря</button>${nativeMe()}`;
  if ($("s-limit")) $("s-limit").onchange = () => { const v = parseFloat($("s-limit").value); S.limit = v > 0 ? v : null; save(); renderMe(); };
}
function favView() {
  const l = S.fav.map((id) => BY.get(id)).filter(Boolean);
  return l.length ? `<div class="grid">${l.map(productCard).join("")}</div>` : `<div class="empty">${ic("heart")}Добавляй сюда то, за чьей ценой следишь. Когда подешевеет, скажу на главной.</div>`;
}
function openTasting(pid, editId) {
  const ed = editId && S.tastings.find((t) => t.id === editId), p = pid ? BY.get(pid) : null;
  tRating = ed?.r || 0;
  openSheet(() => [`<h2>${ed ? "Изменить запись" : "Впечатление"}</h2><div class="form"><label>Что пили<input id="t-name" value="${esc(ed ? ed.n : p ? p.n : "")}"></label>
    <label>Оценка<div class="stars" id="t-stars">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button type="button" data-n="${n}" class="${n <= tRating ? "on" : ""}">${n}</button>`).join("")}</div></label>
    <div class="two"><label>Цена, ₼<input id="t-price" type="number" inputmode="decimal" value="${esc(ed ? ed.price ?? "" : p ? p.min : "")}"></label><label>Где<input id="t-place" placeholder="дома, в баре" value="${esc(ed?.place || "")}"></label></div>
    <label>Вкус, аромат, с чем пили<textarea id="t-notes">${esc(ed?.notes || "")}</textarea></label><button class="btn" id="t-save">Сохранить</button>${ed ? `<button class="btn ghost" id="t-del">Удалить</button>` : ""}</div>`, () => {
    $("t-stars").onclick = (e) => { const b = e.target.closest("button"); if (b) { tRating = +b.dataset.n; $("t-stars").querySelectorAll("button").forEach((x) => x.classList.toggle("on", +x.dataset.n <= tRating)); } };
    $("t-save").onclick = () => {
      const n = $("t-name").value.trim(); if (!n) return $("t-name").focus();
      const d = { n, r: tRating || null, price: +$("t-price").value || null, place: $("t-place").value.trim(), notes: $("t-notes").value.trim() };
      if (ed) Object.assign(ed, d); else S.tastings.unshift({ id: uid(), pid: p?.id || null, img: p?.img || null, t: p?.t || null, v: p?.v, at: Date.now(), ...d });
      save(); toast("Записал"); back();
    };
    if ($("t-del")) $("t-del").onclick = () => { const i = S.tastings.indexOf(ed); S.tastings.splice(i, 1); save(); back(); toast("Удалил", () => { S.tastings.splice(i, 0, ed); save(); render(); }); };
  }]);
}
function diaryView() {
  const add = `<button class="btn wide" onclick="openTasting()">Записать впечатление</button>`, T = S.tastings;
  if (!T.length) return `<div class="empty">${ic("me")}Оценивай то, что пробуешь. Я посчитаю, что тебе нравится на самом деле.</div>${add}<button class="btn ghost wide" onclick="openCollection()">Местная коллекция</button>`;
  const g = {}; for (const t of T) if (t.r && t.t) (g[t.t] ||= []).push(t.r);
  const taste = Object.entries(g).map(([t, a]) => [t, a.reduce((x, y) => x + y) / a.length, a.length]).sort((a, b) => b[1] - a[1]);
  return `${add}<button class="btn ghost wide" onclick="openTaste()">Что мне понравится</button><button class="btn ghost wide" onclick="openCollection()">Местная коллекция</button>${taste.length > 1 ? `<h3>Твой вкус</h3><div class="card">${taste.map(([t, v, n]) => `<div class="row between small"><span>${cap(t)} <span class="muted">(${n})</span></span><b>${fmt(Math.round(v * 10) / 10)}</b></div><div class="track" style="margin:4px 0 10px"><div class="fill" style="width:${v * 10}%"></div></div>`).join("")}</div>` : ""}
    <h3>${T.length} ${plural(T.length, "запись", "записи", "записей")}</h3>${T.map((t) => `<button class="item" onclick="openTasting(null,'${t.id}')"><div class="thumb ${t.img ? "" : "dark"}">${pic(t.img, 120)}</div><div class="grow"><div class="nm">${esc(t.n)}</div>
    <div class="muted small">${[new Date(t.at).toLocaleDateString("ru-RU"), t.price && azn(t.price), t.place].filter(Boolean).map(esc).join(" · ")}</div>${t.notes ? `<div class="small" style="margin-top:3px">${esc(t.notes)}</div>` : ""}</div>${t.r ? `<b class="big-n acc" style="font-size:21px">${t.r}</b>` : ""}</button>`).join("")}`;
}
const units = (ml, abv) => Math.round(ml * abv / 100 * 0.789 / 10 * 100) / 100;
const sumUnits = (ms) => { const now = Date.now(); return S.drinks.filter((d) => now - d.at < ms).reduce((a, d) => a + d.u, 0); };
function addDrink(n, ml, abv, u) {
  const d = { id: uid(), n, ml: u ? null : ml, abv: u ? null : abv, u: u ?? units(ml, abv), at: Date.now() };
  S.drinks.unshift(d); save(); if (tab === "me") renderMe(); cheer();
  toast(`Записал: ${fmt(d.u)} порции`, () => delDrink(d.id));
}
function delDrink(id) { S.drinks = S.drinks.filter((d) => d.id !== id); save(); if (tab === "me") renderMe(); }
function countView() {
  const u7 = sumUnits(7 * 864e5), days = [], d0 = new Date(); d0.setHours(0, 0, 0, 0);
  for (let i = 13; i >= 0; i--) { const a = new Date(d0); a.setDate(a.getDate() - i); const b = new Date(a); b.setDate(b.getDate() + 1); days.push([a, S.drinks.filter((d) => d.at >= a && d.at < b).reduce((s, d) => s + d.u, 0)]); }
  const max = Math.max(...days.map((d) => d[1]), 1); let dry = 0; for (let i = 13; i >= 0 && !days[i][1]; i--) dry++;
  return `<div class="stats"><div class="stat"><b>${fmt(sumUnits(864e5))}</b><span>за сутки</span></div><div class="stat"><b>${fmt(u7)}</b><span>за 7 дней</span></div><div class="stat"><b>${dry === 14 ? "14+" : dry}</b><span>${plural(dry, "день", "дня", "дней")} без алкоголя</span></div></div>
    <div class="chips wrap">${[["Пиво 0,5", 500, 5], ["Бокал вина", 150, 12.5], ["Крепкое 50 мл", 50, 40], ["Игристое", 150, 11.5], ["Коктейль", 60, 40]].map(([n, m, a]) => `<button class="chip" onclick="addDrink('${n}',${m},${a})">+ ${n}</button>`).join("")}</div>
    <div class="card"><div class="bars">${days.map(([d, v]) => `<div><i class="${v ? "" : "zero"}" style="height:${v / max * 72}px" title="${fmt(v)}"></i>${d.getDate()}</div>`).join("")}</div><p class="small muted">Порций по дням, последние две недели</p></div>
    <div class="card"><div class="row between"><label for="s-limit">Лимит в неделю</label><input id="s-limit" class="num" type="number" inputmode="decimal" placeholder="нет" value="${esc(S.limit ?? "")}"></div>
      ${S.limit ? `<div class="track"><div class="fill ${u7 > S.limit ? "over" : ""}" style="width:${Math.min(100, u7 / S.limit * 100)}%"></div></div><p class="small ${u7 > S.limit ? "bad" : "muted"}">${u7 > S.limit ? `Перебор на ${fmt(u7 - S.limit)}` : `Осталось ${fmt(S.limit - u7)}`}</p>` : ""}
      <p class="muted small">1 порция = 10 г спирта: 250 мл пива 5%, 100 мл вина 12,5% или 32 мл крепкого 40%.</p></div>
    ${S.drinks.slice(0, 30).map((d) => `<div class="item"><div class="grow"><div class="nm">${esc(d.n)}</div><div class="muted small">${[d.ml && d.ml + " мл", d.abv && fmt(d.abv) + "%", new Date(d.at).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(" · ")}</div></div><b>${fmt(d.u)}</b><button class="del" onclick="delDrink('${d.id}')" aria-label="Удалить">${ic("x")}</button></div>`).join("")}`;
}

// ---------- копия ----------
function exportData() { // файл со всем, что есть в приложении, включая свои коктейли с фото
  if (NATIVE) return nativeBackup(false);
  const name = `igor-${new Date().toISOString().slice(0, 10)}.json`, a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...S, q: null })], { type: "application/json" }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  S.bk = Date.now(); save(); toast("Копия в загрузках: " + name); $("bk-card")?.remove(); if (tab === "me") renderMe();
}
const backupDue = () => !NATIVE && S.bar.length + S.tastings.length + S.own.length + S.col.length >= 3 && Date.now() - Math.max(S.bk || 0, S.bkl || 0) > 7 * 864e5;
function backupLater() { S.bkl = Date.now(); save(); $("bk-card")?.remove(); }
const backupCard = () => (backupDue() ? `<div class="card" id="bk-card" style="margin-top:14px"><b>${S.bk ? "Копии больше недели" : "Копии ещё нет"}</b><div class="muted small" style="margin:4px 0 12px">Бар и дневник живут только в этом телефоне. Сохрани файл, чтобы не потерять.</div><div class="btns"><button class="btn" onclick="exportData()">Сохранить копию</button><button class="btn ghost" onclick="backupLater()">Через неделю</button></div></div>` : "");
const dayOf = (t) => new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
navigator.storage?.persist?.().catch(() => {}); // просим Chrome не чистить данные сам
async function importData(file) {
  if (!file) return;
  let d; try { d = JSON.parse(await file.text()); } catch (e) { d = null; }
  const arr = ["bar", "tastings", "drinks", "fav", "cfav", "list", "own", "col"], safe = (x) => /^[\w-]{1,40}$/.test(x);
  if (!d || !Array.isArray(d.bar)) return toast("Это не файл копии");
  for (const k of arr) d[k] = (Array.isArray(d[k]) ? d[k] : []).filter((x) => (typeof x === "string" ? safe(x) : x && (k === "list" ? safe(x.pid) && x.n > 0 : k === "own" ? isOwn(x) : safe(x.id) && (x.pid == null || safe(x.pid)))));
  const cnt = [[d.bar, "бутылок"], [d.tastings, "записей в дневнике"], [d.own, "своих коктейлей"], [d.fav, "в избранном"]].filter(([x]) => x.length).map(([x, w]) => `${w}: ${x.length}`).join("\n");
  if (!confirm(`Заменить всё, что сейчас в приложении, данными из файла?\n\n${cnt || "Файл пустой"}`)) return;
  const before = JSON.stringify(S), put = (x) => { S = x; mergeOwn(); listenOrders(); relink(); showTab("bar"); };
  S = { ...BLANK, ...Object.fromEntries(arr.map((k) => [k, d[k]])), limit: +d.limit || null, mute: !!d.mute, nt: S.nt, wr: S.wr, frz: S.frz, tv: null, q: null, bk: Date.now(),
    codes: Object.fromEntries(Object.entries(d.codes && typeof d.codes === "object" ? d.codes : {}).filter(([k, v]) => /^\d{6,14}$/.test(k) && safe(v))),
    look: d.look && LOOKS[d.look.k] ? { k: d.look.k, a: HEX.test(d.look.a || "") ? d.look.a : null } : null, wear: OUTFITS[d.wear] ? d.wear : "auto",
    want: Object.fromEntries(Object.entries(d.want && typeof d.want === "object" ? d.want : {}).filter(([k, v]) => safe(k) && v > 0).map(([k, v]) => [k, +v])) };
  applyLook();
  put(S); toast("Восстановил", () => { put({ ...BLANK, ...JSON.parse(before) }); applyLook(); });
}

// ---------- запуск ----------
async function route() {
  const h = location.hash.slice(1); if (!h) return;
  history.replaceState(null, "", location.pathname); await ready; if (!failed) goTo(h);
}
function goTo(h) { // ссылки, ярлыки, код с экрана и уведомления
  const [k, v] = h.split("=");
  if (k === "p") openProduct(v); else if (k === "c" && COCK.some((c) => c.id === v)) openCocktail(v); else if (k === "g") openMenu(v);
  else if (k === "t") openTvMenu(v); else if (k === "tv") tvConnect(v); else if (k === "b") openBottle(v); else if (k === "saga") tellSaga(); else if (k === "morning") showTab("home");
  else ({ scan: openScan, list: openList, roulette: openRoulette, orders: openOrders, cold: openFreezer, hash: openHash, ny: nyParty, gift: openGift, shops: openShops })[k]?.();
}
window.addEventListener("hashchange", route);
if (!NATIVE && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
history.replaceState(null, "");
badge(); $("home").innerHTML = `<div class="skel" style="aspect-ratio:1.7;border-radius:28px"></div>`; renderHome(); route(); nativeStart();
