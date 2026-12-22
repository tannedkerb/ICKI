"use strict";
// Точный сканер, рейтинг магазинов, подарок, полка за спиной, утро после, морозилка, напоминания, телевизор. Грузится перед app.js, общие помощники — там.

// ---------- ТОЧНЫЙ СКАНЕР ----------
// коды приходят из самих магазинов (p.b); что человек выбрал сам, помним в S.codes
let CODES = null;
const okCode = (s) => [...s].reverse().reduce((a, d, i) => a + d * (i % 2 ? 3 : 1), 0) % 10 === 0;
function codeKey(raw) { // EAN, UPC-A и сжатый UPC-E приводим к одному виду, без ведущих нулей
  let s = String(raw).replace(/\D/g, "");
  if (s.length === 8 && /^[01]/.test(s) && !okCode(s)) {
    const [n, a, b, c, d, e, f, k] = s;
    const x = f < 3 ? n + a + b + f + "0000" + c + d + e : f === "3" ? n + a + b + c + "00000" + d + e : f === "4" ? n + a + b + c + d + "00000" + e : n + a + b + c + d + e + "0000" + f;
    if (okCode(x + k)) s = x + k;
  }
  return s.replace(/^0+/, "");
}
function byCode(key) {
  if (CODES?.at !== CAT.updated) { CODES = new Map(); CODES.at = CAT.updated; for (const p of CAT.products) for (const c of p.b || []) CODES.set(c, [...(CODES.get(c) || []), p.id]); }
  return (CODES.get(key) || []).map((id) => BY.get(id)).filter(Boolean);
}
function scanned(raw) { // что увидела камера: наша ссылка или штрихкод
  const h = [SITE, HOME_URL].some((u) => raw.startsWith(u)) && /#((?:tv|t|g|p|c)=.+)$/.exec(raw);
  if (h) { closeAll(); setTimeout(() => goTo(h[1]), 80); return; }
  $("code").value = raw; lookup(raw);
}
const swapSheet = (view) => { if (!stack.length) return openSheet(view); stack[stack.length - 1] = { view, top: 0 }; paint(); };
function pickCode(key, id) { S.codes[key] = id; save(); swapSheet(() => productView(BY.get(id))); }
const codeRows = (key, list) => list.map((p) => row(p, "", `pickCode('${key}','${p.id}')`)).join("");
async function lookup(raw) {
  const code = String(raw).replace(/\D/g, ""), key = codeKey(code), box = $("scan-res"); if (code.length < 8) return toast("Нужно хотя бы 8 цифр");
  box.innerHTML = `<p class="muted">Ищу…</p>`; await ready;
  const mine = BY.get(S.codes[key]), known = mine ? [mine] : byCode(key);
  if (known.length === 1) return swapSheet(() => productView(known[0]));
  const find = `<h3>Найди сам, а я запомню код</h3><input id="cs-q" type="search" placeholder="Название бутылки" autocomplete="off"><div id="cs-res" style="margin-top:10px"></div>`;
  const listen = () => { let t; $("cs-q").oninput = () => { clearTimeout(t); t = setTimeout(() => { const q = $("cs-q").value.trim(); $("cs-res").innerHTML = q.length < 2 ? "" : codeRows(key, CAT.products.filter(queryMatcher(q)).slice(0, 10)) || `<p class="muted small">Не нашлось.</p>`; }, 150); }; };
  if (known.length) { box.innerHTML = `<h3>Один код у нескольких бутылок. Какая твоя?</h3>${codeRows(key, known)}${find}`; return listen(); }
  let p; try { const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_en,brands,quantity,image_front_small_url`); p = r.status === 404 ? null : (await r.json()).product; }
  catch (e) { if (box.isConnected) { box.innerHTML = `<p class="muted">Магазины такого кода не давали, а открытая база не ответила.</p>${find}`; listen(); } return; }
  if (!box.isConnected) return;
  if (!p || !(p.brands || p.product_name)) { box.innerHTML = `<p>Этого кода нет ни у магазинов, ни в открытой базе.</p>${find}`; return listen(); }
  const name = p.product_name_en || p.product_name || "", brand = (p.brands || "").split(",")[0].trim();
  // сколько слов названия совпало; бренд обязателен
  const bw = norm(brand).split(" ").filter((w) => w.length > 2), nw = norm(name).split(" ").flatMap((w) => [w, translit(w), ALIAS[w]]).filter((w) => w && w.length > 2);
  const hits = CAT.products.map((x) => { const h = norm(x.n).split(" "), b = bw.filter((w) => h.includes(w)).length; return [x, b === bw.length && bw.length ? 10 + nw.filter((w) => h.includes(w)).length : bw.length ? 0 : nw.filter((w) => h.includes(w)).length]; })
    .filter((a) => a[1] > 0).sort((a, b) => b[1] - a[1] || b[0].c - a[0].c).slice(0, 8).map((a) => a[0]);
  box.innerHTML = `<div class="item">${p.image_front_small_url ? `<div class="thumb"><img src="${esc(p.image_front_small_url)}" alt=""></div>` : ""}<div class="grow"><div class="nm">${esc(name || brand)}</div><div class="muted small">${esc([brand, p.quantity].filter(Boolean).join(" · "))}</div></div></div>
    ${hits.length ? `<h3>Похоже, это. Выбери, и я запомню</h3>${codeRows(key, hits)}` : ""}${find}`;
  listen();
}

// ---------- ГДЕ ЗАКУПАТЬСЯ ----------
let SHOPS = null, shT = "";
function shopStats() { // насколько цены магазина отличаются от середины по городу на одних и тех же бутылках
  if (SHOPS?.at === CAT.updated) return SHOPS.v;
  const v = CAT.venues.map(() => ({ n: 0, r: [], t: {}, best: [] }));
  for (const p of CAT.products) {
    for (const o of p.o) v[o[0]].n++;
    const n = p.o.length; if (n < 5) continue;
    const mid = (p.o[(n - 1) >> 1][1] + p.o[n >> 1][1]) / 2;
    for (const [i, x] of p.o) { const k = Math.max(-0.7, Math.min(0.7, Math.log(x / mid))); v[i].r.push(k); (v[i].t[p.t] ||= []).push(k); }
    if (p.o[1][1] > p.o[0][1]) v[p.o[0][0]].best.push([p, 1 - p.min / restAvg(p)]);
  }
  const avg = (a) => Math.exp(a.reduce((s, x) => s + x, 0) / a.length) - 1;
  for (const s of v) {
    s.k = s.r.length >= 60 ? avg(s.r) : null; s.best.sort((a, b) => b[1] - a[1]);
    s.t = Object.fromEntries(Object.entries(s.t).filter(([t, a]) => a.length >= 12 && t !== "другое").map(([t, a]) => [t, avg(a)]).sort((a, b) => a[1] - b[1]));
  }
  SHOPS = { at: CAT.updated, v }; return v;
}
const pct = (k) => { const x = Math.round(k * 100); return x ? `${x < 0 ? "−" : "+"}${Math.abs(x)}%` : "0%"; };
const pctC = (k) => (k <= -0.015 ? "good" : k >= 0.015 ? "bad" : "muted");
function openShops() {
  openSheet(() => {
    const st = shopStats(), okS = (vi) => (shopSort === "near" ? (km(vi) ?? 99) <= NEAR : shopSort === "open" ? openNow(vi)?.on : true);
    const L = st.map((s, vi) => ({ vi, s, k: (shT ? s.t[shT] : s.k) ?? null })).filter((x) => x.k !== null && okS(x.vi)).sort((a, b) => a.k - b.k);
    const types = TYPES.filter((t) => st.filter((s) => t in s.t).length >= 5);
    return `<h2>Где закупаться</h2><p class="muted small">Сравнил цены на одни и те же бутылки по всему Баку. Минус значит, что магазин в среднем дешевле.</p>${shopChips(true)}
      <div class="chips wrap thin">${["", ...types].map((t) => `<button class="chip ${shT === t ? "on" : ""}" onclick="shT='${t}';repaint()">${t ? cap(t) : "Всё сразу"}</button>`).join("")}</div>
      ${L.map(({ vi, s, k }, i) => { const v = CAT.venues[vi], o = openNow(vi), d = km(vi); return `<button class="item" onclick="openShop('${esc(v.slug)}')"><b class="rank">${i + 1}</b><div class="grow"><div class="nm">${esc(v.name)}</div><div class="muted small">${[v.br ? "сеть" : "", d !== null ? kmText(d) : "", o && !o.on ? `<span class="bad">${o.text}</span>` : "", num(s.n, "товар", "товара", "товаров")].filter(Boolean).join(" · ")}</div></div><b class="big-n ${pctC(k)}" style="font-size:18px">${pct(k)}</b></button>`; }).join("")
        || `<div class="empty">${ic("shop")}${shopSort === "near" ? `В пределах ${NEAR} км сравнить нечего.` : "Сейчас всё закрыто."}</div>`}
      <p class="small muted">Беру магазины, где есть хотя бы 60 бутылок, которые продаются ещё в четырёх местах. Доставку не считаю.</p>`;
  });
}
function openShop(slug) {
  openSheet(() => {
    const vi = CAT.venues.findIndex((v) => v.slug === slug), v = CAT.venues[vi]; if (!v) return "";
    const s = shopStats()[vi], o = openNow(vi), d = km(vi), ll = place(vi), T = Object.entries(s.t);
    return `<h2>${esc(v.name)}</h2><div class="muted small">${[v.br ? `сеть, ${num(v.br.length, "филиал", "филиала", "филиалов")}` : esc(v.ad || ""), d !== null ? kmText(d) : "", o ? `<span class="${o.on ? "good" : "bad"}">${o.text}</span>` : ""].filter(Boolean).join(" · ")}</div>
      <div class="stats" style="margin-top:14px"><div class="stat"><b class="${s.k === null ? "" : pctC(s.k)}">${s.k === null ? "?" : pct(s.k)}</b><span>к обычной цене</span></div><div class="stat"><b>${s.n}</b><span>${plural(s.n, "товар", "товара", "товаров")}</span></div><div class="stat"><b>${s.best.length}</b><span>дешевле всех</span></div></div>
      <div class="btns"><a class="btn" href="${shopHref(vi)}" target="_blank" rel="noopener">${v.slug === "neptun.az" ? "Открыть сайт" : "Открыть в Wolt"}</a>${ll ? `<a class="btn ghost" href="${mapHref(ll)}" target="_blank" rel="noopener">На карте</a>` : ""}</div>
      ${T.length > 1 ? `<h3>Что тут дешевле, что дороже</h3><div class="card">${T.map(([t, k]) => `<div class="row between" style="padding:5px 0"><span>${cap(t)}</span><b class="${pctC(k)}">${pct(k)}</b></div>`).join("")}</div>` : ""}
      ${s.best.length ? `<h3>Дешевле нет нигде</h3>${s.best.slice(0, 15).map(([p]) => row(p, "", undefined, `${[vol(p.v), azn(p.min)].filter(Boolean).join(" · ")} · <span class="good">в среднем ${azn(restAvg(p))}</span>`)).join("")}` : ""}`;
  });
}
// список на два соседних магазина: не дальше трёх километров друг от друга и с заметной выгодой
const PAIR_KM = 3, PAIR_MIN = 3;
const placesOf = (vi) => { const v = CAT.venues[vi], l = v.br?.length ? v.br : v.ll ? [v.ll] : []; return shopSort === "near" && LOC ? l.filter((p) => kmTo(p) <= NEAR) : l; };
function pairPlan(items, shops) {
  if (items.length < 2 || shops.length < 2) return null;
  const one = shops[0], P = shops.map((s) => items.map((x) => x.p.o.find((o) => o[0] === s.vi)?.[1] ?? Infinity)), L = [];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    let has = 0, sum = 0;
    for (let k = 0; k < items.length; k++) { const m = Math.min(P[i][k], P[j][k]); if (m < Infinity) { has++; sum += m * items[k].n; } }
    if (has > one.has || (has === one.has && sum <= one.sum - PAIR_MIN)) L.push([has, sum, i, j]);
  }
  L.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [has, sum, i, j] of L.slice(0, 600)) {
    let near = null;
    for (const a of placesOf(shops[i].vi)) for (const b of placesOf(shops[j].vi)) { const d = between(a, b), w = d + (LOC ? kmTo(a) : 0); if (d <= PAIR_KM && (!near || w < near.w)) near = { d, w, a, b }; }
    if (!near) continue;
    const part = (x, y, at) => { const l = items.filter((_, k) => P[x][k] < P[y][k] || (P[x][k] === P[y][k] && P[x][k] < Infinity && x < y)); return { vi: shops[x].vi, at, l, sum: l.reduce((a, it) => a + P[x][items.indexOf(it)] * it.n, 0) }; };
    return { has, sum, d: near.d, save: has === one.has ? one.sum - sum : 0, two: [part(i, j, near.a), part(j, i, near.b)].sort((a, b) => b.l.length - a.l.length) };
  }
  return null;
}
function pairHtml(items, shops) {
  const x = pairPlan(items, shops); if (!x) return "";
  const miss = items.length - x.has;
  return `<h3>В двух магазинах по соседству</h3><div class="card">${x.two.map((s) => `${shopRow(s.vi, s.sum, 0, s.at)}<div class="small muted" style="margin:6px 0 10px">${esc(s.l.map((i) => i.p.n + (i.n > 1 ? " × " + i.n : "")).join(", "))}</div>`).join("")}
    <div class="row between"><span>Вместе ${azn(x.sum)}</span>${x.save ? `<b class="good">дешевле на ${azn(x.save)}</b>` : ""}</div><div class="small muted">${x.save ? "" : "В одном магазине всего этого нет. "}${miss ? `Не хватит: ${miss}. ` : ""}Между ними ${kmText(x.d)} по прямой.</div></div>`;
}

// ---------- ПОДАРОК ----------
// коробка или бокалы узнаются по названию в магазине
const WITH_GLASS = /(?:with|\+|and|&|ve)\s*(?:\d\s*)?(?:x\s*)?(?:shot |crystal |gift |original )?(?:glass|st[əae]kan|bokal|tumbler|бокал|стакан)|\d\s*(?:x\s*)?(?:shot )?(?:glass|st[əae]kan|bokal|бокал|стакан)|(?:glass|bokal)(?:es|s|lar|la)?\s*(?:gift|set|pack)|\bst[əae]kan|с (?:\d )?(?:бокал|стакан)/i;
const IN_BOX = /\bgb\b|gift ?box|qutu|\bbox\b|\btube\b|короб/i, IN_GIFT = /gift|подар|h[əe]d[iı]yy|nabor|набор/i;
function packOf(p) { // «Compass Box» — это марка виски, а вино в трёхлитровой коробке не подарок
  if (p._g !== undefined) return p._g;
  const n = p.n.replace(/compass box/gi, ""), no = p.t === "пиво" || /bag.?in|\bbib\b|\b[23]\s?l(?:t|itre|iter)?\b.*box|box.*\b[23]\s?l\b|toilet/i.test(n) || (p.v || 0) > 1500;
  return (p._g = no ? "" : WITH_GLASS.test(n) ? (/[2-6]\s*(?:x\s*)?(?:shot |original )?(?:glass|st|tumbler|bokal|бокал|стакан)|glasses|tumblers|бокалами/i.test(n) ? "с бокалами" : "с бокалом") : IN_BOX.test(n) ? "в коробке" : IN_GIFT.test(n) ? "подарочный набор" : "");
}
const GIFT_TO = { friend: ["Другу", ["виски", "ром", "джин", "текила", "водка"]], her: ["Девушке", ["игристое", "вино", "ликёр"]], folks: ["Родителям", ["коньяк", "вино", "виски"]], boss: ["Начальнику", ["коньяк", "виски"]], host: ["В гости", ["вино", "игристое", "коньяк"]] };
const GIFT_LIKE = ["виски", "коньяк", "вино", "игристое", "ром", "джин", "текила", "водка", "ликёр"];
const NOT_HER = /j[aä]ger|becher|fernet|unicum|balsam|sambuca|absin|bitter/i; // травяное и крепкое девушке не советую
const brandOf = (p) => norm(p.n).split(" ")[0].replace(/[aeiouy\d]/g, ""); // «Srajishvili» и «Sarajishvili» одно и то же
let G = { sum: 60, to: "friend", like: "" }, giftShown = [];
function gifts() { // сначала наборы, потом просто хорошие бутылки; цена ближе к верхней границе бюджета
  const types = G.like ? [G.like] : GIFT_TO[G.to][1];
  const fit = CAT.products.filter((p) => types.includes(p.t) && p.img && p.min <= G.sum && p.min >= G.sum * 0.45 && p.v >= 350 && (G.like || G.to !== "her" || !NOT_HER.test(p.n)));
  const rate = (p) => p.min / G.sum + Math.log10(p.c + 1) * 0.35 + (/бокал/.test(packOf(p)) ? 0.25 : 0) + (p.k ? 0.1 : 0) - (types.indexOf(p.t) * 0.06);
  const best = (l, n) => { const seen = new Set(); return l.sort((a, b) => rate(b) - rate(a)).filter((p) => { const b = brandOf(p); return !seen.has(b) && seen.add(b); }).slice(0, n); }; // по одной от марки
  return [best(fit.filter(packOf), 6), best(fit.filter((p) => !packOf(p) && p.c >= 5 && p.v >= 500 && p.min >= G.sum * 0.65), 5)];
}
function openGift() {
  openSheet(() => {
    const [packs, plain] = giftShown = gifts();
    const line = (p) => row(p, `<button class="pill" onclick="toList('${p.id}')">${S.list.some((x) => x.pid === p.id) ? "В списке ✓" : "В список"}</button>`, undefined, [vol(p.v), azn(p.min), packOf(p) && `<span class="good">${packOf(p)}</span>`, num(p.c, "магазин", "магазина", "магазинов")].filter(Boolean).join(" · "));
    return [`<h2>Подарок</h2><div class="sum" id="gf-sum">${azn(G.sum)}</div><input type="range" id="gf-range" min="20" max="300" step="10" value="${G.sum}" aria-label="Бюджет на подарок">
      <h3>Кому</h3><div class="chips wrap">${Object.entries(GIFT_TO).map(([k, x]) => `<button class="chip ${!G.like && G.to === k ? "on" : ""}" onclick="G.to='${k}';G.like='';repaint()">${x[0]}</button>`).join("")}</div>
      <h3>Или точно знаешь, что любит</h3><div class="chips wrap thin">${GIFT_LIKE.map((t) => `<button class="chip ${G.like === t ? "on" : ""}" onclick="G.like=G.like==='${t}'?'':'${t}';repaint()">${cap(t)}</button>`).join("")}</div>
      ${packs.length ? `<h3>Уже нарядные</h3>${packs.map(line).join("")}` : ""}${plain.length ? `<h3>${packs.length ? "Просто хорошие бутылки" : "Наборов на эти деньги нет, но есть бутылки"}</h3>${plain.map(line).join("")}` : ""}
      ${packs.length + plain.length ? "" : `<div class="empty">${ic("gift")}На эти деньги ничего достойного. Сдвинь бюджет или смени вкус.</div>`}
      <p class="small muted">Коробку и бокалы узнаю по названию в магазине. Перед покупкой глянь на фото или спроси продавца.</p>`, () => {
      $("gf-range").oninput = () => { $("gf-sum").textContent = azn(+$("gf-range").value); };
      $("gf-range").onchange = () => { G.sum = +$("gf-range").value; repaint(); };
    }];
  });
}

// ---------- ПОЛКА ЗА СПИНОЙ ----------
const SHELF_ICON = `<svg class="bt" viewBox="0 0 26 80" style="width:26px;height:var(--h)" preserveAspectRatio="none"><path d="M9 2h8v20c0 6 7 8 7 17v36q0 4-4 4H6q-4 0-4-4V39c0-9 7-11 7-17z" fill="#2c2019" opacity=".72"/><path d="M5 45h16v20H5z" fill="#fff" opacity=".75"/></svg>`;
function shelfBottle(b) {
  const p = BY.get(b.pid), k = p?.k, h = Math.round(Math.max(48, Math.min(86, 46 + (b.v || 700) * 0.04))), ml = bottleMl(b); let body;
  if (k) { const H = h * 100 / (k[3] - k[1]), W = H * k[4] / 100; body = `<span class="bt" style="width:${(W * (k[2] - k[0]) / 100).toFixed(1)}px;height:${h}px"><img src="${esc(img(p.img, 300))}" alt="" style="width:${W.toFixed(1)}px;height:${H.toFixed(1)}px;left:${(-W * k[0] / 100).toFixed(1)}px;top:${(-H * k[1] / 100).toFixed(1)}px"></span>`; }
  else body = SHELF_ICON.replace("var(--h)", h + "px");
  return `<button class="sb" onclick="openBottle('${b.id}')" aria-label="${esc(b.n)}, осталось ${ml} мл">${body}<i style="--l:${Math.round(ml / (b.v || 700) * 100)}%"></i></button>`;
}
function shelf() { // пустые бутылки на полке не стоят
  const l = S.bar.filter((b) => b.level !== "empty").sort((a, b) => b.at - a.at).slice(0, 30);
  return l.length ? `<div class="shelf">${l.map(shelfBottle).join("")}</div>` : "";
}

// ---------- УТРО ПОСЛЕ ----------
const HARD = 5; // столько порций за вечер, чтобы утром встретить водой
function lastNight(now = Date.now()) { // порций со вчерашнего вечера; вопрос имеет смысл только утром
  const d = new Date(now), h = d.getHours(); if (h < 5 || h >= 15) return 0;
  const from = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 16).getTime(), l = S.drinks.filter((x) => x.at >= from && x.at <= now);
  if (!l.length || now - Math.max(...l.map((x) => x.at)) < 3 * 36e5) return 0;
  const u = l.reduce((a, x) => a + x.u, 0); return u >= HARD ? Math.round(u * 10) / 10 : 0;
}
const hashNow = () => (CAT.hash || []).map((x) => ({ x, o: hoursNow(x.hr), d: kmTo(x.ll) }));
const waterDone = () => (S.wat?.d === new Date().toDateString() ? S.wat.n : 0);
function drinkWater(n) { const w = waterDone(); S.wat = { d: new Date().toDateString(), n: w === n ? n - 1 : n }; save(); sound("ice"); if (S.wat.n > w) sayIt(TALK.water[Math.min(TALK.water.length - 1, S.wat.n - 1)]); const el = $("morning"); if (el) el.outerHTML = morningCard(); }
function morningCard() {
  const u = lastNight(), ny = new Date().getMonth() === 0 && new Date().getDate() === 1 && new Date().getHours() < 16; if (!u && !ny) return "";
  const on = hashNow().filter((h) => h.o?.on), w = waterDone(), cheap = on.length ? Math.min(...on.map((h) => h.x.p)) : 0;
  return `<div class="card" id="morning" style="margin-top:12px"><b>${u ? "Утро после" : "Первое утро года"}</b><div class="small muted" style="margin:4px 0 10px">${u ? `Вчера вышло ${num(Math.round(u), "порция", "порции", "порций")}. ` : ""}Сначала вода, потом еда. За руль с утра не садись: алкоголь мог ещё не выйти.</div>
    <div class="water" role="group" aria-label="Стаканы воды">${[1, 2, 3, 4].map((n) => `<button class="${n <= w ? "on" : ""}" onclick="drinkWater(${n})" aria-label="Стакан ${n}">${ic("water")}</button>`).join("")}<span class="small muted">${w >= 4 ? "Литр есть. Уважаю." : "Отмечай стаканы"}</span></div>
    ${CAT.hash?.length ? `<button class="btn wide" onclick="openHash()">${on.length ? `Где хаш: открыто ${num(on.length, "место", "места", "мест")}, от ${azn(cheap)}` : "Где хаш"}</button>` : ""}</div>`;
}
let hashS = "open";
async function hashSort(k) { if (k === "near" && !(await locate())) return; hashS = k; repaint(); }
function openHash() {
  openSheet(() => {
    let l = hashNow(); const on = l.filter((h) => h.o?.on);
    if (hashS === "open" && on.length) l = on;
    l.sort(hashS === "near" ? (a, b) => (a.d ?? 99) - (b.d ?? 99) : (a, b) => a.x.p - b.x.p);
    return `<h2>Где хаш</h2><p class="muted small">Рестораны Баку, где он есть в меню на Wolt. Обычно его варят к утру, поэтому перед дорогой лучше позвонить или заказать.</p>
      <div class="chips wrap">${[["open", "Открыто сейчас"], ["near", "Ближе"], ["all", "Дешевле"]].map(([k, n]) => `<button class="chip ${hashS === k ? "on" : ""}" onclick="hashSort('${k}')">${n}</button>`).join("")}</div>
      ${hashS === "open" && !on.length && l.length ? `<p class="small muted">Сейчас всё закрыто, показываю весь список.</p>` : ""}
      ${l.map(({ x, o, d }) => `<div class="card">${linkRow(`https://wolt.com/az/aze/baku/restaurant/${encodeURIComponent(x.slug)}`, x.n, [esc(x.d), x.r ? "★ " + fmt(x.r) : "", d !== null ? kmText(d) : "", o ? `<span class="${o.on ? "good" : "bad"}">${o.text}</span>` : ""], x.p, 0, x.ll)}</div>`).join("") || `<div class="empty">${ic("bowl")}Список ещё не скачался. Загляни позже.</div>`}`;
  });
}

// ---------- МОРОЗИЛКА ----------
// минуты с комнатной температуры до холодного, средние по тестам Which?, Decanter и America's Test Kitchen
const COLD = { can: ["Пиво в банке", 30, 1], beer: ["Пиво в бутылке", 40, 1], wine: ["Белое вино", 30, 1], fizz: ["Игристое", 40, 1], strong: ["Крепкое", 120, 0] };
let coldK = "can", coldM = COLD.can[1], coldT = 0;
const coldText = (f) => { const s = Math.round((f.end - Date.now()) / 1000); return s > 0 ? clock(s) : s > -60 ? "Пора!" : s > -36e3 ? `+${Math.floor(-s / 60)} мин` : "давно"; };
const coldRow = (f) => `<div class="card row between"><div class="grow"><b>${esc(f.n)}</b><div class="big-n ${f.end <= Date.now() ? "bad" : "acc"}" style="font-size:24px;margin-top:4px" data-cold="${f.id}">${coldText(f)}</div></div><button class="pill" onclick="coldMore('${f.id}')">+10 мин</button><button class="btn" onclick="coldOut('${f.id}')">Достал</button></div>`;
const coldCard = () => (S.frz.length ? `<div id="cold" style="margin-top:12px">${S.frz.map(coldRow).join("")}</div>` : "");
function coldTick() {
  clearInterval(coldT); if (!S.frz.length) return;
  coldT = setInterval(() => {
    if (!S.frz.length) return clearInterval(coldT);
    for (const f of S.frz) {
      for (const el of document.querySelectorAll(`[data-cold="${f.id}"]`)) { el.textContent = coldText(f); if (f.end <= Date.now()) el.classList.replace("acc", "bad"); }
      if (f.end <= Date.now() && !f.rung) { f.rung = 1; save(); if (Date.now() - f.end < 6e4) { sound("bell"); setTimeout(() => sound("bell"), 900); navigator.vibrate?.([300, 150, 300, 150, 300]); } toast(`${f.n}: доставай!`); }
    }
  }, 1000);
}
const coldDraw = () => { if (stack.length) repaint(); const c = $("cold"); if (c) c.outerHTML = coldCard() || `<div id="cold"></div>`; coldTick(); };
async function coldStart() {
  const [n, , risk] = COLD[coldK], now = Date.now();
  S.frz.push({ id: uid(), n, risk, at: now, end: now + coldM * 6e4 }); save(); sound("ice"); coldDraw(); toast(`Засёк. Скажу через ${coldM} мин`);
  if (NATIVE) { const r = await native("askNotify").catch(() => ({})); notesSync(); if (!r.granted) toast("Разреши уведомления, иначе я промолчу"); }
}
function coldMore(id) { const f = S.frz.find((x) => x.id === id); if (!f) return; f.end = Math.max(Date.now(), f.end) + 6e5; delete f.rung; save(); notesSync(); coldDraw(); }
function coldOut(id) { S.frz = S.frz.filter((x) => x.id !== id); save(); notesSync(); coldDraw(); toast("Молодец. Ничего не взорвалось"); }
function openFreezer() {
  openSheet(() => [`<h2>Морозилка</h2><p class="muted small">Положил охлаждаться? Скажу, когда доставать.${NATIVE ? "" : " Сайт напомнит, только пока открыт. Приложение напишет само."}</p>${S.frz.map(coldRow).join("")}
    <h3>Что кладёшь</h3><div class="chips wrap">${Object.entries(COLD).map(([k, x]) => `<button class="chip ${coldK === k ? "on" : ""}" onclick="coldK='${k}';coldM=COLD.${k}[1];repaint()">${x[0]}</button>`).join("")}</div>
    <div class="sum" id="cold-n">${coldM} мин</div><input type="range" id="cold-m" min="5" max="150" step="5" value="${coldM}" aria-label="Минуты"><button class="btn wide" onclick="coldStart()">Положил</button>
    <p class="small muted">${COLD[coldK][2] ? "Время примерное, с комнатной температуры. Через час-полтора пиво и вино могут замёрзнуть и лопнуть." : "Крепкое в домашней морозилке не замерзает, можно не спешить."}</p>`, () => {
    $("cold-m").oninput = () => { $("cold-n").textContent = `${$("cold-m").value} мин`; }; $("cold-m").onchange = () => { coldM = +$("cold-m").value; };
  }]);
}

// ---------- ИГОРЬ ПИШЕТ ПЕРВЫМ ----------
// приложение заранее отдаёт телефону список на две недели, дальше всё работает без интернета и без запуска
const touchBottle = (b) => { if (bottleMl(b) >= (b.v || 700)) delete b.op; else b.op ||= Date.now(); }; // когда бутылку открыли
const atHour = (t, h, m = 0) => { const d = new Date(t); d.setHours(h, m, 0, 0); return d.getTime(); };
function nextDay(wd, h, m, after) { let t = atHour(after, h, m); while (new Date(t).getDay() !== wd || t < after) t = atHour(t + 864e5 + 36e5, h, m); return t; }
function notesPlan(now = Date.now()) {
  const out = [], add = (id, at, title, text, open, ch = "igor") => { if (at > now && at < now + 15 * 864e5) out.push({ id, at: Math.round(at), title, text, open, ch }); };
  for (const f of S.frz) {
    const m = Math.round((f.end - f.at) / 6e4);
    add("cold" + f.id, f.end, "Доставай из морозилки!", f.risk ? `${f.n} лежит уже ${m} мин. Забудешь, и оно лопнет.` : `${f.n} остыло. Этому морозилка не страшна, но напомнить просили.`, "cold", "cold");
    if (f.risk) add("cold2" + f.id, f.end + 9e5, "Я серьёзно", `${f.n} всё ещё в морозилке? Достал, так скажи, и я отстану.`, "cold", "cold");
  }
  if (S.wr !== true) return out;
  const g = ig(), pick = (l, i) => l[(new Date(now).getDate() + i) % l.length], bar = S.bar.filter((b) => b.level !== "empty"), can = COCK.length ? COCK.filter(canMake).length : 0;
  for (const b of bar) { // сколько живёт открытое, знает wine.js: игристое пару дней, плотное красное три, лёгкое белое пять, креплёное до месяца
    const w = b.op ? wineInfo(BY.get(b.pid) || b) : null; if (!w) continue; const n = serve(w).days;
    if (!w.fz) add("op" + b.id, atHour(b.op + (n - 1) * 864e5, 18), "Вино ждёт", n > 9 ? `«${b.n}» открыто почти месяц. Креплёное терпеливое, но не вечное.` : `«${b.n}» открыто ${n > 4 ? "пятый" : "третий"} день. Допить или в соус, дольше оно не проживёт.`, "b=" + b.id);
    else add("op" + b.id, atHour(b.op + 864e5, 18), "Пузырьки уходят", `«${b.n}» открыто со вчера. Долго они не живут.`, "b=" + b.id);
  }
  const eve = S.drinks.filter((d) => d.at > atHour(now - 5 * 36e5, 16)).reduce((a, d) => a + d.u, 0), h = new Date(now).getHours();
  if (eve >= HARD && (h >= 16 || h < 5)) add("am", atHour(h < 5 ? now : now + 864e5, 10), "Живой?", pick(TALK.am, 0), "morning");
  for (let i = 0; i < 2; i++) { // пятница, а в середине недели новости, если давно не заходил
    const fr = nextDay(5, 18, 30, now + 6 * 36e5 + i * 7 * 864e5), we = nextDay(3, 19, 30, now + 2 * 864e5 + i * 7 * 864e5);
    if (newYear(new Date(fr)) === null) add("fr" + i, fr, "Пятница", can ? pick(TALK.fri, i).replace("{b}", num(bar.length, "бутылка", "бутылки", "бутылок")).replace("{c}", num(can, "коктейль", "коктейля", "коктейлей")) : pick(TALK.friEmpty, i), can ? "roulette" : "home");
    if (newYear(new Date(we)) === null) add("we" + i, we, "Игорь", (g.sn || 0) + i < SAGA.length ? pick(TALK.news, i) : pick(TALK.miss, i), (g.sn || 0) < SAGA.length ? "saga" : "home");
  }
  const y = new Date(now).getMonth() === 11 ? new Date(now).getFullYear() : new Date(now).getFullYear() - 1, day = (m, d, hh) => new Date(y + (m ? 0 : 1), m, d, hh).getTime();
  add("ny29", day(11, 29, 12), "До Нового года три дня", "Посчитать бутылки на стол, пока полки не опустели?", "ny");
  add("ny31", day(11, 31, 12), "Сегодня 31-е", S.list.length ? `В списке ещё ${num(S.list.length, "позиция", "позиции", "позиций")}. К вечеру в магазинах будет очередь.` : "Лёд купил? Его каждый год все забывают.", S.list.length ? "list" : "home");
  add("ny1", day(0, 1, 11), "С Новым годом!", "Вода, оливье, хаш. Именно в таком порядке.", "hash");
  return out.sort((a, b) => a.at - b.at);
}
let notesT = 0;
function notesSync() { if (!NATIVE) return; clearTimeout(notesT); notesT = setTimeout(() => native("notes", { json: JSON.stringify(notesPlan()) }).catch(() => {}), 150); }
async function setWrite(on) {
  if (on && !(await native("askNotify").catch(() => ({}))).granted) { toast("Разреши уведомления в настройках телефона"); return; }
  S.wr = on; save(); notesSync(); toast(on ? "Договорились. Ночью молчу, по пустякам не дёргаю" : "Понял, молчу"); $("wr-card")?.remove(); if (tab === "me") renderMe();
}
const writeCard = () => (NATIVE && S.wr == null && hasData() ? `<div class="card" id="wr-card" style="margin-top:12px"><b>Можно я буду писать первым?</b><div class="muted small" style="margin:4px 0 12px">Пара раз в неделю: вино открыто третий день, у меня новости, пора за льдом. С одиннадцати вечера до десяти утра молчу.</div><div class="btns"><button class="btn" onclick="setWrite(true)">Пиши</button><button class="btn ghost" onclick="setWrite(false)">Не надо</button></div></div>` : "");
function tellSaga() { const g = ig(); showTab("home"); setTimeout(() => { if ((g.sn || 0) >= SAGA.length) return speak(); g.sd = new Date().toDateString(); g.sn = (g.sn || 0) + 1; askNow = null; sayIt(SAGA[g.sn - 1]); save(); }, 400); }

// ---------- ТЕЛЕВИЗОР ----------
// телевизор показывает случайный код, телефон шлёт на него меню (связь в relay.js); гости читают меню по тому же коду
const TV_CODE = /^[2-9a-hj-km-np-z]{8}$/, TV_FOR = 14 * 36e5, tvTopic = (c) => "igor-tv-" + c;
const tvOn = () => S.tv && Date.now() - S.tv.at < TV_FOR;
let tvT = 0;
function tvMenu() {
  const l = guestSets()[S.tv?.g || gMode][1]; let own = l.filter((c) => c.own), m = menuCode(l);
  while (m.length > 3000 && own.length) { own = own.slice(0, -1); m = menuCode(l.filter((c) => !c.own).concat(own)); } // длиннее 4 КБ сервис не берёт
  return l.length ? m : "";
}
async function tvSend(force) {
  if (!tvOn()) return; const m = tvMenu(); if (!m || (!force && m === S.tv.m)) return;
  const l = lookNow(); await relaySend(tvTopic(S.tv.c), { m, l: [l[1], l[2], l[5], l[6], accentNow(), l[8], l[9]] }); S.tv.m = m; save();
}
function tvSync() { if (!tvOn() || !COCK.length) return; clearTimeout(tvT); tvT = setTimeout(() => tvSend().catch(() => {}), 4000); }
async function tvConnect(raw) {
  const c = String(raw).toLowerCase().replace(/[^a-z0-9]/g, ""); if (!TV_CODE.test(c)) return toast("Код не подошёл. Он из восьми знаков, как на телевизоре");
  await ready; if (!guestSets()[gMode][1].length) return toast("Меню пустое. Сначала поставь бутылки в «Мой бар»");
  if (!S.q) { S.q = { topic: newTopic(), seen: [], list: [] }; listenOrders(); }
  S.tv = { c, at: Date.now(), m: "", g: gMode }; save();
  try { await tvSend(true); toast("Меню на телевизоре"); if (stack.length) repaint(); else openTv(); } catch (e) { S.tv = null; save(); toast("Не отправилось, проверь интернет"); }
}
function tvOff() { const t = S.tv; S.tv = null; save(); repaint(); if (t) relaySend(tvTopic(t.c), { off: 1 }).catch(() => {}); toast("Телевизор отключён"); }
function openTv() {
  openSheet(() => tvOn() ? `<h2>Бар на телевизоре</h2><div class="card"><b class="good">Подключён</b><div class="small muted" style="margin-top:4px">Меню обновляется само, когда меняется твой бар. Гости наводят камеру на код с экрана, заказы видны и тебе, и на телевизоре.</div></div>
      <div class="btns"><button class="btn" onclick="openOrders()">Заказы (${S.q?.list.length || 0})</button><button class="btn ghost" onclick="tvOff()">Отключить</button></div>`
    : `<h2>Бар на телевизоре</h2><p class="muted small">Меню с фотографиями, код для гостей, очередь заказов и часы до Нового года.</p>
      <div class="card"><ol class="steps"><li>Открой на телевизоре браузер и зайди на<br><b class="acc" style="overflow-wrap:anywhere">${esc(HOME_URL.replace(/^https?:\/\//, ""))}${HOME_URL === SITE ? "tv" : "tv.html"}</b></li><li>На экране появится код. Отсканируй его или введи буквы.</li></ol></div>
      <button class="btn wide" onclick="openScan()">Сканировать код</button><div class="row" style="margin-top:8px"><input id="tv-c" placeholder="или восемь знаков с экрана" autocapitalize="off" autocomplete="off" maxlength="9" aria-label="Код с телевизора"><button class="btn ghost" onclick="tvConnect($('tv-c').value)">Готово</button></div>
      <p class="small muted">Нет браузера в телевизоре? Подключи ноутбук. Меню и заказы идут через открытые серверы ntfy, хранятся там 12 часов.</p>`);
}
async function openTvMenu(c) { // гость навёл камеру на телевизор
  if (!TV_CODE.test(c)) return toast("Код не подошёл");
  try {
    const m = (await relayRead(tvTopic(c))).map((x) => x.d.m).filter((x) => typeof x === "string").pop();
    if (!m) throw new Error("пусто"); openMenu(m);
  } catch (e) { toast("Меню не открылось. Проверь интернет и наведи камеру ещё раз"); }
}
