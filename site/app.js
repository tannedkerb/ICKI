"use strict";
// Бар Баку — всё работает на телефоне, без ИИ. Данные:
//   data/catalog.json   — реальные цены и фото из ~100 алкомаркетов Баку (Wolt), обновляются раз в день
//   data/cocktails.json — рецепты и фото TheCocktailDB
//   Википедия — описание напитка по запросу
// Мой бар, дневник и счётчик хранятся только на этом телефоне (localStorage) + резервная копия файлом.

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => (Math.round(n * 100) / 100).toFixed(n % 1 ? 2 : 0);
const azn = (n) => `${fmt(n)} ₼`;
const img = (url, w) => (url && url.includes("imageproxy.wolt.com") ? `${url}?w=${w}` : url);

const TYPES = ["вино", "игристое", "виски", "коньяк", "водка", "джин", "ром", "текила", "ликёр", "вермут", "пиво", "другое"];
const ICON = { вино: "🍷", игристое: "🥂", виски: "🥃", коньяк: "🥃", водка: "🍸", джин: "🍸", ром: "🏴‍☠️", текила: "🌵",
  ликёр: "🍶", вермут: "🍸", пиво: "🍺", биттер: "💧", другое: "🍾" };
const LEVELS = { full: "полная", half: "половина", low: "на донышке", empty: "пустая" };
const NEXT = { full: "half", half: "low", low: "empty", empty: "full" };

// ---------- хранилище на телефоне ----------
const KEY = "barbaku.v1";
let S = { bar: [], tastings: [], drinks: [], limit: null };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch (e) { /* пусто — начнём с нуля */ }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("Не удалось сохранить"); } }
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 1900); }

// ---------- данные ----------
let CAT = { products: [], venues: [], updated: 0, byId: {} };
let COCK = [];
const ready = Promise.all([
  fetch("data/catalog.json").then((r) => r.json()).then((d) => { CAT = d; CAT.byId = Object.fromEntries(d.products.map((p) => [p.id, p])); }),
  fetch("data/cocktails.json").then((r) => r.json()).then((d) => { COCK = d; }),
]).catch(() => toast("Нет связи — данные не загрузились"));

// ---------- поиск с русскими названиями ----------
const ALIAS = {
  "джеймсон": "jameson", "хеннесси": "hennessy", "хенесси": "hennessy", "мартини": "martini", "бейлис": "baileys",
  "джек": "jack", "дэниелс": "daniel", "абсолют": "absolut", "савалан": "savalan", "чабиант": "chabiant", "мейсари": "meysari",
  "ивановка": "ivanovka", "шампанское": "champagne", "просекко": "prosecco", "моэт": "moet", "чивас": "chivas",
  "джонни": "johnnie", "уокер": "walker", "бакарди": "bacardi", "капитан": "captain", "егермейстер": "jagermeister",
  "кампари": "campari", "апероль": "aperol", "белуга": "beluga", "финляндия": "finlandia", "смирнофф": "smirnoff",
  "арарат": "ararat", "мерло": "merlot", "каберне": "cabernet", "саперави": "saperavi", "шардоне": "chardonnay",
  "совиньон": "sauvignon", "мадраса": "madrasa", "гранатовое": "nar", "гиннесс": "guinness", "эфес": "efes",
  "хырдалан": "xirdalan", "балантайнс": "ballantine", "бомбей": "bombay", "гордонс": "gordon", "хендрикс": "hendrick",
};
const TR = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
  н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "y",
  ь: "", э: "e", ю: "yu", я: "ya" };
const translit = (w) => w.replace(/дж/g, "j").split("").map((c) => TR[c] ?? c).join("");
const norm = (s) => s.toLowerCase().replace(/ё/g, "е").replace(/[’'`´.,!()\-]/g, " ");

function queryMatcher(q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  return (p) => {
    const hay = p._h || (p._h = norm(`${p.n} ${p.t} ${p.wc || ""}`));
    return words.every((w) => hay.includes(w) || (ALIAS[w] && hay.includes(ALIAS[w])) ||
      (/[а-я]/.test(w) && w.length > 2 && hay.includes(translit(w))) ||
      (TYPES.includes(w) && p.t === w) || (w.length > 3 && TYPES.some((t) => t.startsWith(w) && p.t === t)));
  };
}

// ---------- вкладки ----------
const TITLES = { catalog: "Каталог", bar: "Мой бар", cocktails: "Коктейли", diary: "Дневник", count: "Счётчик" };
document.querySelectorAll("nav.tabs button").forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
function showTab(name) {
  document.querySelectorAll("nav.tabs button").forEach((x) => x.classList.toggle("on", x.dataset.tab === name));
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("on", x.id === "tab-" + name));
  $("title").textContent = TITLES[name];
  $("menu-btn").hidden = name !== "bar" && name !== "diary";
  ({ catalog: renderCatalog, bar: renderBar, cocktails: renderCocktails, diary: renderDiary, count: renderCount })[name]();
  window.scrollTo(0, 0);
}

// ---------- шторка ----------
function openSheet(html) {
  $("sheet-body").innerHTML = html;
  $("sheet").scrollTop = 0;
  $("sheet").classList.add("on"); $("sheet-bg").classList.add("on");
  history.pushState({ sheet: 1 }, "");
}
function closeSheet(fromPop) {
  if (!$("sheet").classList.contains("on")) return;
  $("sheet").classList.remove("on"); $("sheet-bg").classList.remove("on");
  if (!fromPop) history.back();
}
$("sheet-bg").onclick = () => closeSheet();
window.addEventListener("popstate", () => closeSheet(true)); // кнопка «Назад» на Android закрывает шторку

// ---------- КАТАЛОГ ----------
let cType = "", cPage = 1;
const PAGE = 30;
$("types").innerHTML = [`<button class="chip on" data-t="">Все</button>`]
  .concat(TYPES.map((t) => `<button class="chip" data-t="${t}">${ICON[t]} ${t[0].toUpperCase() + t.slice(1)}</button>`)).join("");
$("types").onclick = (e) => {
  const b = e.target.closest(".chip"); if (!b) return;
  cType = b.dataset.t; cPage = 1;
  $("types").querySelectorAll(".chip").forEach((x) => x.classList.toggle("on", x === b));
  renderCatalog();
};
let qTimer;
$("q").oninput = () => { clearTimeout(qTimer); qTimer = setTimeout(() => { cPage = 1; renderCatalog(); }, 160); };
$("sort").onchange = () => { cPage = 1; renderCatalog(); };
$("more").onclick = () => { cPage++; renderCatalog(true); };

function filteredProducts() {
  const q = $("q").value.trim();
  let list = CAT.products;
  if (cType) list = list.filter((p) => p.t === cType);
  if (q) list = list.filter(queryMatcher(q));
  const s = $("sort").value;
  if (s === "cheap") list = [...list].sort((a, b) => a.min - b.min);
  if (s === "exp") list = [...list].sort((a, b) => b.min - a.min);
  if (s === "deal") list = list.filter((p) => p.o[0] && p.o[0][2]).sort((a, b) => (a.o[0][1] / a.o[0][2]) - (b.o[0][1] / b.o[0][2]));
  return list;
}

function productCard(p) {
  const deal = p.o[0] && p.o[0][2] ? Math.round((1 - p.o[0][1] / p.o[0][2]) * 100) : 0;
  return `<button class="pcard" onclick="openProduct('${p.id}')">
    <div class="ph">${p.img ? `<img loading="lazy" src="${esc(img(p.img, 300))}" alt="">` : `<span class="noimg">${ICON[p.t]}</span>`}
      ${deal >= 5 ? `<span class="badge">−${deal}%</span>` : ""}</div>
    <div class="info"><div class="nm">${esc(p.n)}</div>
      <div class="sub">${p.v ? (p.v >= 1000 ? p.v / 1000 + " л" : p.v + " мл") + " · " : ""}${p.c} маг.</div>
      <div class="pr">${p.max > p.min ? "от " : ""}${azn(p.min)}</div></div></button>`;
}

async function renderCatalog(append) {
  await ready;
  const list = filteredProducts();
  $("count").textContent = `${list.length.toLocaleString("ru-RU")} товаров`;
  const slice = list.slice(append ? (cPage - 1) * PAGE : 0, cPage * PAGE);
  const html = slice.map(productCard).join("");
  if (append) $("grid").insertAdjacentHTML("beforeend", html);
  else $("grid").innerHTML = html || `<div class="empty" style="grid-column:1/-1"><span class="big">🔎</span>Ничего не нашлось.<br>
    <a class="btn ghost" style="margin-top:12px" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent($("q").value + " qiymət Bakı")}">Искать в Google</a></div>`;
  $("more").hidden = list.length <= cPage * PAGE;
  if (CAT.updated) $("updated").textContent = `Цены ${CAT.venues.length} магазинов Баку на Wolt · обновлено ` +
    new Date(CAT.updated * 1000).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

function shopUrl(slug) { return `https://wolt.com/az/aze/baku/venue/${slug}`; }
function volText(v) { return v ? (v >= 1000 ? v / 1000 + " л" : v + " мл") : ""; }

function openProduct(id) {
  const p = CAT.byId[id];
  const shops = p.o.map(([vi, price, orig]) => {
    const v = CAT.venues[vi];
    return `<a class="shop" href="${shopUrl(v.slug)}" target="_blank" rel="noopener"><span>${esc(v.name)}</span>
      <span><b>${azn(price)}</b>${orig ? `<s>${azn(orig)}</s>` : ""}</span></a>`;
  }).join("");
  const q = encodeURIComponent(p.n);
  const inBar = S.bar.some((b) => b.pid === p.id && b.level !== "empty");
  openSheet(`
    <div class="hero">${p.img ? `<img src="${esc(img(p.img, 800))}" alt="">` : `<span style="font-size:80px">${ICON[p.t]}</span>`}</div>
    <h2>${esc(p.n)}</h2>
    <div class="muted">${ICON[p.t]} ${p.t}${p.wc ? " " + p.wc : ""}${p.v ? " · " + volText(p.v) : ""}</div>
    <div class="prices">
      <div><b>${azn(p.min)}</b><span>минимум</span></div>
      <div><b>${azn(p.avg)}</b><span>в среднем</span></div>
      <div><b>${azn(p.max)}</b><span>максимум</span></div>
    </div>
    <p class="muted small">Есть в ${p.c} магазинах на Wolt. В обычном магазине бывает дешевле — Wolt закладывает доставку.</p>
    <h3>Где дешевле</h3>
    <div class="card">${shops}</div>
    <div class="btns">
      <button class="btn" onclick="addToBar('${p.id}')">${inBar ? "✓ Уже в баре" : "＋ В мой бар"}</button>
      <button class="btn ghost" onclick="openTasting('${p.id}')">⭐ Оценить</button>
    </div>
    <div class="wiki" id="wiki"><span class="muted">Ищу описание в Википедии…</span></div>
    <div class="links">
      <a target="_blank" rel="noopener" href="https://www.google.com/search?q=${q}">Google</a>
      ${p.t === "вино" || p.t === "игристое" ? `<a target="_blank" rel="noopener" href="https://www.vivino.com/search/wines?q=${q}">Vivino — оценки</a>` : ""}
      ${["виски", "коньяк", "ром", "джин", "текила", "водка"].includes(p.t) ? `<a target="_blank" rel="noopener" href="https://www.google.com/search?q=${q}+review+tasting+notes">Отзывы</a>` : ""}
      <a target="_blank" rel="noopener" href="https://www.google.com/search?tbm=isch&q=${q}">Фото</a>
    </div>`);
  loadWiki(p.n, p.t);
}

// Википедия: ищем бренд, показываем начало статьи, только если заголовок реально похож на запрос
async function loadWiki(name, type) {
  const box = $("wiki");
  const brand = name.replace(/\d+([.,]\d+)?\s*(ml|l|lt|мл|л|cl)\b/gi, "").replace(/\d+([.,]\d+)?\s*%/g, "")
    .replace(/\b(\d+\s*(yo|years?|yaş|лет))\b/gi, "").replace(/\s+/g, " ").trim();
  const words = norm(brand).split(" ").filter((w) => w.length > 2);
  for (const lang of ["ru", "en"]) {
    try {
      for (const query of [brand, words.slice(0, 2).join(" ")]) {
        if (!query) continue;
        const s = await fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=1&format=json&origin=*`).then((r) => r.json());
        const hit = s.query?.search?.[0];
        if (!hit) continue;
        const title = norm(hit.title);
        if (!words.some((w) => title.includes(w) || title.includes(translit(w)))) continue;
        const sum = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title)}`).then((r) => r.json());
        if (!sum.extract || sum.type === "disambiguation") continue;
        if (!$("wiki")) return;
        box.innerHTML = `<b>${esc(sum.title)}</b><p style="margin:6px 0">${esc(sum.extract)}</p>
          <a target="_blank" rel="noopener" href="${esc(sum.content_urls?.mobile?.page || "")}">Википедия (${lang}) →</a>`;
        return;
      }
    } catch (e) { /* нет сети — молча */ }
  }
  if ($("wiki")) box.innerHTML = `<span class="muted">В Википедии статьи не нашлось — загляните в Google ниже.</span>`;
}

// ---------- МОЙ БАР ----------
function addToBar(pid) {
  const p = CAT.byId[pid];
  const ex = S.bar.find((b) => b.pid === pid);
  if (ex) { ex.level = "full"; } else S.bar.push({ id: uid(), pid, n: p.n, t: p.t, v: p.v, img: p.img, level: "full", at: Date.now() });
  save(); toast("Добавлено в бар"); closeSheet();
}
function renderBar() {
  if (!S.bar.length) {
    $("bar-list").innerHTML = `<div class="empty"><span class="big">🍾</span>Бар пуст.<br>Добавьте бутылки — и во вкладке «Коктейли» появится, что из них сделать.</div>`;
    return;
  }
  const order = (b) => (b.level === "empty" ? 1 : 0);
  const items = [...S.bar].sort((a, b) => order(a) - order(b) || a.t.localeCompare(b.t) || a.n.localeCompare(b.n));
  let html = "", last = "";
  for (const b of items) {
    const group = b.level === "empty" ? "закончились" : b.t;
    if (group !== last) { html += `<h3>${esc(group)}</h3>`; last = group; }
    html += `<div class="item" style="${b.level === "empty" ? "opacity:.5" : ""}">
      <div class="thumb ${b.img ? "" : "dark"}">${b.img ? `<img loading="lazy" src="${esc(img(b.img, 120))}" alt="">` : ICON[b.t] || "🍾"}</div>
      <div class="grow" ${b.pid != null ? `onclick="openProduct('${b.pid}')"` : ""}><div class="nm">${esc(b.n)}</div>
        <div class="muted small">${[volText(b.v), b.pid != null && CAT.byId[b.pid] ? "от " + azn(CAT.byId[b.pid].min) : ""].filter(Boolean).join(" · ")}</div></div>
      <button class="level" onclick="cycleLevel('${b.id}')">${LEVELS[b.level]}</button>
    </div>`;
  }
  $("bar-list").innerHTML = html + `<p class="muted small" style="text-align:center">Нажмите на остаток, чтобы поменять. Долгое нажатие — удалить.</p>`;
  $("bar-list").querySelectorAll(".item").forEach((el, i) => {
    let t; const id = items[i].id;
    el.addEventListener("touchstart", () => { t = setTimeout(() => removeBottle(id), 650); }, { passive: true });
    el.addEventListener("touchend", () => clearTimeout(t)); el.addEventListener("touchmove", () => clearTimeout(t));
    el.addEventListener("contextmenu", (e) => { e.preventDefault(); removeBottle(id); });
  });
}
function cycleLevel(id) { const b = S.bar.find((x) => x.id === id); b.level = NEXT[b.level]; save(); renderBar(); }
function removeBottle(id) {
  const b = S.bar.find((x) => x.id === id);
  if (b && confirm(`Убрать «${b.n}» из бара?`)) { S.bar = S.bar.filter((x) => x.id !== id); save(); renderBar(); }
}

function openAddBottle() {
  openSheet(`<h2>Добавить бутылку</h2>
    <p class="muted small">Найдите в каталоге — подтянутся фото и цены. Нет в каталоге — добавьте вручную ниже.</p>
    <input id="ab-q" type="search" placeholder="Начните вводить название…" autocomplete="off">
    <div class="pick" id="ab-res"></div>
    <h3>Вручную</h3>
    <div class="form">
      <input id="ab-name" placeholder="Название">
      <div class="two"><select id="ab-type">${TYPES.concat("биттер").map((t) => `<option>${t}</option>`).join("")}</select>
        <input id="ab-vol" type="number" inputmode="numeric" placeholder="Объём, мл"></div>
      <button class="btn" onclick="addManual()">Добавить</button>
    </div>`);
  const run = () => {
    const q = $("ab-q").value.trim();
    if (q.length < 2) { $("ab-res").innerHTML = ""; return; }
    const res = CAT.products.filter(queryMatcher(q)).slice(0, 25);
    $("ab-res").innerHTML = res.map((p) => `<div class="item" onclick="addToBar('${p.id}')">
      <div class="thumb">${p.img ? `<img loading="lazy" src="${esc(img(p.img, 120))}" alt="">` : ICON[p.t]}</div>
      <div class="grow"><div class="nm">${esc(p.n)}</div><div class="muted small">${volText(p.v)} · от ${azn(p.min)}</div></div>
      <span style="font-size:22px;color:var(--accent)">＋</span></div>`).join("") || `<p class="muted small">Не нашлось — добавьте вручную.</p>`;
  };
  let t; $("ab-q").oninput = () => { clearTimeout(t); t = setTimeout(run, 150); };
  setTimeout(() => $("ab-q").focus(), 250);
}
function addManual() {
  const n = $("ab-name").value.trim(); if (!n) return $("ab-name").focus();
  S.bar.push({ id: uid(), pid: null, n, t: $("ab-type").value, v: +$("ab-vol").value || null, img: null, level: "full", at: Date.now() });
  save(); toast("Добавлено"); closeSheet(); renderBar();
}

// ---------- КОКТЕЙЛИ ----------
let cMode = "can", ckPage = 1;
$("cmodes").onclick = (e) => {
  const b = e.target.closest(".chip"); if (!b) return;
  cMode = b.dataset.m; ckPage = 1;
  $("cmodes").querySelectorAll(".chip").forEach((x) => x.classList.toggle("on", x === b));
  renderCocktails();
};
let cqT; $("cq").oninput = () => { clearTimeout(cqT); cqT = setTimeout(() => { ckPage = 1; renderCocktails(); }, 160); };
$("cmore").onclick = () => { ckPage++; renderCocktails(); };

function have(ing) {
  // есть ли ингредиент в баре: крепкое — по типу, конкретный ликёр/биттер — по названию
  const bar = S.bar.filter((b) => b.level !== "empty");
  if (ing.kind === "basic") return true;
  if (ing.kind !== "alc") return false;
  const key = ing.en.toLowerCase();
  const byName = bar.some((b) => norm(b.n).includes(key) || (ing.ru && norm(b.n).includes(norm(ing.ru))));
  if (byName) return true;
  if (ing.type === "биттер") return bar.some((b) => b.t === "биттер" || /angostura|bitters|ангостур/i.test(b.n));
  if (!ing.generic) return false;
  if (ing.type === "вермут") {
    if (/campari|aperol|lillet|dubonnet/.test(key)) return false; // конкретный бренд — только по названию (проверено выше)
    const vermouths = bar.filter((b) => b.t === "вермут" && !/campari|aperol|bitter|биттер/i.test(b.n));
    const dry = (b) => /dry|secco|сух|extra/i.test(b.n);
    if (/dry/.test(key)) return vermouths.some(dry);
    if (/sweet|red|rosso/.test(key)) return vermouths.some((b) => !dry(b) && !/bianco|blanc|white/i.test(b.n));
    return vermouths.length > 0;
  }
  return bar.some((b) => b.t === ing.type);
}
function missingOf(c) { return c.ing.filter((i) => i.kind === "alc" && !have(i)); }

async function renderCocktails() {
  await ready;
  const q = norm($("cq").value.trim());
  let list = COCK;
  if (q) list = list.filter((c) => norm(c.n).includes(q) || c.ing.some((i) => norm(i.en).includes(q) || (i.ru && norm(i.ru).includes(q))));
  const barN = S.bar.filter((b) => b.level !== "empty").length;
  if (cMode !== "all") {
    if (!barN) {
      $("c-hint").textContent = "";
      $("cgrid").innerHTML = `<div class="empty" style="grid-column:1/-1"><span class="big">🍸</span>Добавьте бутылки в «Мой бар» — покажу, что из них можно сделать.<br>Или откройте «Все».</div>`;
      $("cmore").hidden = true; return;
    }
    const need = cMode === "can" ? 0 : 1;
    list = list.filter((c) => c.ing.some((i) => i.kind === "alc") && missingOf(c).length === need);
    $("c-hint").textContent = cMode === "can"
      ? "Всё крепкое есть в баре. Соки, сиропы и прочее — смотрите в рецепте."
      : "Не хватает одной бутылки — она подписана на карточке.";
  } else $("c-hint").textContent = `${COCK.length} коктейлей с фото и рецептами`;
  const slice = list.slice(0, ckPage * PAGE);
  $("cgrid").innerHTML = slice.map((c) => {
    const miss = cMode === "one" ? missingOf(c)[0] : null;
    return `<button class="pcard" onclick="openCocktail('${c.id}')">
      <div class="ph dark"><img loading="lazy" src="${esc(c.img)}/preview" alt=""></div>
      <div class="info"><div class="nm">${esc(c.n)}</div>
      <div class="sub">${miss ? "нужен: " + esc(miss.ru || miss.en) : esc(c.ing.filter((i) => i.kind === "alc").map((i) => i.ru || i.en).join(", "))}</div></div></button>`;
  }).join("") || `<div class="empty" style="grid-column:1/-1"><span class="big">🤷</span>Ничего не нашлось.</div>`;
  $("cmore").hidden = list.length <= slice.length;
}

function openCocktail(id) {
  const c = COCK.find((x) => x.id === id);
  const rows = c.ing.map((i) => {
    const ok = have(i);
    const mark = i.kind === "basic" ? "·" : ok ? "✅" : i.kind === "alc" ? "❌" : "🛒";
    return `<div class="ing"><span class="st">${mark}</span><span>${esc(i.ru || i.en)}${i.ru ? ` <span class="muted small">${esc(i.en)}</span>` : ""}</span>
      <span class="m">${esc(i.m)}</span></div>`;
  }).join("");
  const missAlc = missingOf(c);
  const buy = missAlc.map((i) => {
    const match = CAT.products.find((p) => p.t === i.type && (!i.generic ? norm(p.n).includes(i.en.toLowerCase()) : true));
    return match ? `<div class="item" onclick="openProduct('${match.id}')"><div class="thumb">${match.img ? `<img src="${esc(img(match.img, 120))}" alt="">` : ICON[match.t]}</div>
      <div class="grow"><div class="nm">${esc(i.ru || i.en)}: например ${esc(match.n)}</div><div class="muted small">от ${azn(match.min)}</div></div></div>` : "";
  }).join("");
  openSheet(`
    <div class="hero dark"><img src="${esc(c.img)}" alt=""></div>
    <h2>${esc(c.n)}</h2>
    <div class="muted">${esc([c.cat, c.glass, c.alc === "Alcoholic" ? "" : c.alc].filter(Boolean).join(" · "))}</div>
    <h3>Ингредиенты</h3>
    <div class="card">${rows}</div>
    <p class="muted small">✅ есть в баре · ❌ нет в баре · 🛒 купить в магазине · без значка — найдётся дома</p>
    ${buy ? `<h3>Докупить в Баку</h3>${buy}` : ""}
    <h3>Как готовить</h3>
    <div class="card">${esc(c.how)}</div>
    <div class="links">
      <a target="_blank" rel="noopener" href="https://translate.google.com/?sl=en&tl=ru&op=translate&text=${encodeURIComponent(c.how)}">Перевести рецепт</a>
      <a target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(c.n + " коктейль рецепт")}">Рецепты на русском</a>
      <a target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(c.n + " cocktail")}">Видео</a>
    </div>
    <button class="btn ghost wide" onclick="addDrink('${esc(c.n).replace(/'/g, "")}',60,40);closeSheet()">🍸 Записать в счётчик</button>`);
}

// ---------- ДНЕВНИК ----------
let tRating = 0;
function openTasting(pid) {
  const p = pid != null ? CAT.byId[pid] : null;
  tRating = 0;
  openSheet(`<h2>Впечатление</h2>
    <div class="form">
      <label>Что пили<input id="t-name" value="${esc(p ? p.n : "")}"></label>
      <label>Оценка<div class="stars" id="t-stars">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button type="button" data-n="${n}">${n}</button>`).join("")}</div></label>
      <div class="two"><label>Цена, ₼<input id="t-price" type="number" inputmode="decimal" value="${p ? p.min : ""}"></label>
        <label>Где<input id="t-place" placeholder="дома, бар…"></label></div>
      <label>Вкус, аромат, с чем пили<textarea id="t-notes"></textarea></label>
      <button class="btn" onclick="saveTasting(${pid != null ? "'" + pid + "'" : "null"})">Сохранить</button>
    </div>`);
  $("t-stars").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    tRating = +b.dataset.n;
    $("t-stars").querySelectorAll("button").forEach((x) => x.classList.toggle("on", +x.dataset.n <= tRating));
  };
}
function saveTasting(pid) {
  const n = $("t-name").value.trim(); if (!n) return $("t-name").focus();
  const p = pid != null ? CAT.byId[pid] : null;
  S.tastings.unshift({ id: uid(), pid, n, r: tRating || null, price: +$("t-price").value || null, place: $("t-place").value.trim(),
    notes: $("t-notes").value.trim(), img: p ? p.img : null, t: p ? p.t : null, at: Date.now() });
  save(); toast("Записано"); closeSheet();
  if ($("tab-diary").classList.contains("on")) renderDiary();
}
function renderDiary() {
  if (!S.tastings.length) {
    $("diary-list").innerHTML = `<div class="empty"><span class="big">⭐</span>Пока пусто. Оценивайте то, что пробуете, — потом легко вспомнить, что понравилось.</div>`;
    return;
  }
  const best = S.tastings.filter((t) => t.r >= 8).length;
  $("diary-list").innerHTML = `<p class="muted small">${S.tastings.length} записей · понравилось (8+): ${best}</p>` +
    S.tastings.map((t) => `<div class="item">
      <div class="thumb ${t.img ? "" : "dark"}">${t.img ? `<img loading="lazy" src="${esc(img(t.img, 120))}" alt="">` : ICON[t.t] || "⭐"}</div>
      <div class="grow"><div class="nm">${esc(t.n)}</div>
        <div class="muted small">${[new Date(t.at).toLocaleDateString("ru-RU"), t.price && azn(t.price), t.place].filter(Boolean).map(esc).join(" · ")}</div>
        ${t.notes ? `<div class="small" style="margin-top:3px">${esc(t.notes)}</div>` : ""}</div>
      ${t.r ? `<b style="font-size:20px;color:var(--accent)">${t.r}</b>` : ""}
      <button class="level" onclick="delTasting('${t.id}')">✕</button></div>`).join("");
}
function delTasting(id) { if (confirm("Удалить запись?")) { S.tastings = S.tastings.filter((t) => t.id !== id); save(); renderDiary(); } }

// ---------- СЧЁТЧИК ----------
const units = (ml, abv) => Math.round(ml * abv / 100 * 0.789 / 10 * 100) / 100;
function addDrink(n, ml, abv) {
  S.drinks.unshift({ id: uid(), n, ml, abv, u: units(ml, abv), at: Date.now() });
  save(); toast(`+${units(ml, abv)} порции`);
  if ($("tab-count").classList.contains("on")) renderCount();
}
function renderCount() {
  const now = Date.now(), sum = (ms) => S.drinks.filter((d) => now - d.at < ms).reduce((a, d) => a + d.u, 0);
  const u7 = sum(7 * 864e5);
  $("s-24").textContent = fmt(sum(864e5)); $("s-7").textContent = fmt(u7);
  $("s-days").textContent = new Set(S.drinks.filter((d) => now - d.at < 7 * 864e5).map((d) => new Date(d.at).toDateString())).size;
  $("s-limit").value = S.limit ?? "";
  $("s-fill").style.width = S.limit ? Math.min(100, u7 / S.limit * 100) + "%" : "0";
  $("s-fill").classList.toggle("over", !!S.limit && u7 > S.limit);
  $("d-list").innerHTML = S.drinks.slice(0, 40).map((d) => `<div class="item"><div class="grow"><div class="nm">${esc(d.n)}</div>
    <div class="muted small">${d.ml} мл · ${d.abv}% · ${new Date(d.at).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div></div>
    <b>${fmt(d.u)}</b><button class="level" onclick="delDrink('${d.id}')">✕</button></div>`).join("");
}
function delDrink(id) { S.drinks = S.drinks.filter((d) => d.id !== id); save(); renderCount(); }
$("s-limit").onchange = () => { const v = parseFloat($("s-limit").value); S.limit = isNaN(v) ? null : v; save(); renderCount(); };

// ---------- резервная копия ----------
$("menu-btn").onclick = () => openSheet(`<h2>Резервная копия</h2>
  <p class="muted">Бар, дневник и счётчик хранятся только на этом телефоне. Сохраните копию файлом, чтобы не потерять при очистке браузера или смене телефона.</p>
  <button class="btn wide" onclick="exportData()">⬇ Сохранить копию</button>
  <label class="btn ghost wide">⬆ Восстановить из файла<input type="file" accept="application/json" hidden onchange="importData(this.files[0])"></label>`);
function exportData() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }));
  a.download = `bar-baku-${new Date().toISOString().slice(0, 10)}.json`; a.click();
}
async function importData(file) {
  try {
    const d = JSON.parse(await file.text());
    if (!Array.isArray(d.bar)) throw 0;
    if (!confirm("Заменить текущие данные данными из файла?")) return;
    S = { bar: [], tastings: [], drinks: [], limit: null, ...d }; save(); toast("Восстановлено"); closeSheet(); showTab("bar");
  } catch (e) { toast("Это не файл копии"); }
}

// ---------- офлайн и установка ----------
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
renderCatalog();
