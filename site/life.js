"use strict";
// Замена подешевле, остатки в мл, заказы гостей, вкус, свои коктейли, коллекция, живой Игорь и звуки.

// ---------- ЗАМЕНА ПОДЕШЕВЛЕ ----------
const KIND = {
  виски: [["ирландский", /jameson|bushmills|tullamore|irish|west cork|kilbeggan|proper/], ["бурбон", /bourbon|jim beam|jack dan|wild turkey|makers|four roses|bulleit|evan william/], ["односолодовый", /single malt|glen(?!garry)|macallan|laphroaig|lagavulin|talisker|ardbeg|dalmore|bowmore|singleton|auchentoshan|aberlour|cardhu/], ["шотландский", /scotch|chivas|ballantin|label|grant|dewar|famous grouse|teacher|white horse|clan|william law|monkey|johnn|bells|j b /]],
  текила: [["выдержанная", /gold|reposado|anejo|oro|aged/], ["белая", /silver|blanco|plata|white/]],
  ром: [["тёмный", /dark|black|negro|gold|oro|spiced|anejo|oakheart/], ["белый", /white|blanca|silver|superior|carta blanca/]],
  вермут: [["сухой", /dry|secco/], ["красный", /rosso|red/], ["белый", /bianco/], ["биттер", /campari|aperol|bitter/]],
  пиво: [["тёмное", /dark|dunkel|stout|guinness|porter|black/], ["пшеничное", /weiss|weizen|wheat|hoegaarden|white|blanc|weihen|hefe/]],
  игристое: [["просекко", /prosec/], ["шампанское", /champagne|moet|veuve|mumm|perignon/], ["асти", /asti/]],
};
const kindOf = (p) => { const w = wineInfo(p); if (w && !w.fz) return ""; const n = norm(p.n); return (KIND[p.t] || []).find(([, rx]) => rx.test(n))?.[0] || ""; };
const sweet = (p) => { const w = wineInfo(p); if (w) return w.sw === null ? "" : SWEET[w.sw]; const n = norm(p.n); return /semi ?sweet|полусл|yarim ?sirin/.test(n) ? "полусладкое" : /semi ?dry|полусух/.test(n) ? "полусухое" : /sweet|сладк/.test(n) ? "сладкое" : /brut|dry|сух|secco/.test(n) ? "сухое" : ""; };
function cheaper(p) {
  if (!p.v || ["ликёр", "другое"].includes(p.t)) return []; // у ликёров вкус разный, замены по цифрам нет
  const k = kindOf(p), sw = sweet(p), name = norm(p.n), flavored = /flavou?r|honey|apple|lemon|orange|cherry|peach|raspberry|melon|lime|mint|pineapple|strawberr|caramel|pomegranate|mango|peppar|citron|fire|cinnamon|salted|vanill|passion|grapefruit|currant|kurant|berry|citrus|ice\b/;
  if (["виски", "текила", "ром", "вермут"].includes(p.t) && !k) return [];
  if (flavored.test(name)) return []; // ароматизированное не заменяем
  const seen = new Set();
  return CAT.products.filter((x) => x.id !== p.id && x.g !== p.g && x.t === p.t && x.v && Math.abs(x.v - p.v) <= p.v * 0.07 && x.min <= p.min * 0.88 && x.c >= 3 && x.img
    && kindOf(x) === k && (!p.wc || x.wc === p.wc) && (!sw || sweet(x) === sw) && (!p.a || !x.a || Math.abs(p.a - x.a) <= 2.5) && !flavored.test(norm(x.n)) && !!x.cc === !!p.cc)
    .sort((a, b) => Math.log(b.c) * 2 - Math.log(a.c) * 2 + (b.min - a.min) / p.min * 3)
    .filter((x) => !seen.has(x.g) && seen.add(x.g)).slice(0, 3);
}
const cheaperHtml = (p) => { if (wineInfo(p)) return wineCheaperHtml(p); const l = cheaper(p); return l.length ? `<h3>Похожее дешевле</h3>${l.map((x) => row(x, "", undefined, `<span class="good">на ${azn(p.min - x.min)} дешевле</span> · ${azn(x.min)} · ${x.c} ${plural(x.c, "магазин", "магазина", "магазинов")}`)).join("")}<p class="small muted">Совпадают тип${kindOf(p) ? ` (${kindOf(p)})` : ""}, объём${p.a ? " и крепость" : ""}. Вкус может отличаться.</p>` : ""; };

// ---------- ОСТАТКИ В МЛ ----------
const SHARE = { full: 1, half: 0.5, low: 0.15, empty: 0 };
const bottleMl = (b) => (b.level === "empty" ? 0 : b.ml ?? Math.round((b.v || 700) * SHARE[b.level]));
function setMl(b, ml) {
  const v = b.v || 700; b.ml = Math.max(0, Math.min(v, Math.round(ml)));
  b.level = b.ml <= v * 0.02 ? "empty" : b.ml <= v * 0.25 ? "low" : b.ml <= v * 0.7 ? "half" : "full";
  if (b.level === "empty") b.ml = 0;
  touchBottle(b);
}
function measureMl(m) { const x = measure(m || "", 1).match(/^([\d\s.,]+?)\s(мл|л)(?!\p{L})/u); return x ? parseFloat(x[1].replace(/\s/g, "").replace(",", ".")) * (x[2] === "л" ? 1000 : 1) : 0; }
// раздаём бутылки по ингредиентам; null — не хватает
function allocate(c, n) {
  const pool = S.bar.filter((b) => b.level !== "empty").map((b) => ({ b, left: bottleMl(b), f: { ...b, wc: BY.get(b.pid)?.wc } })), take = [];
  for (const i of c.ing) {
    if (i.kind !== "alc") continue;
    let need = measureMl(i.m) * n; const own = pool.filter((x) => fits(x.f, i)).sort((a, b) => a.left - b.left);
    if (!own.length) return null;
    for (const x of own) { if (need <= 0) break; const t = Math.min(need, x.left); if (t > 0) { x.left -= t; need -= t; take.push([x.b, t]); } }
    if (need > 0.5) return null;
  }
  return take;
}
function servings(c) { if (!canMake(c) || !c.ing.some((i) => i.kind === "alc" && measureMl(i.m))) return null; let n = 0; while (n < 50 && allocate(c, n + 1)) n++; return n; }
function useUp(c, n) {
  const take = allocate(c, n); if (!take?.length) return null;
  const was = new Map(take.map(([b]) => [b, [b.ml, b.level]]));
  for (const [b, t] of take) setMl(b, bottleMl(b) - t);
  save(); return () => { for (const [b, [ml, level]] of was) { b.ml = ml; b.level = level; touchBottle(b); } save(); };
}
function openBottle(id) {
  const b = S.bar.find((x) => x.id === id); if (!b) return;
  const v = b.v || 700;
  openSheet(() => [`<h2>${esc(b.n)}</h2><p class="muted small">Сколько осталось? Когда жмёшь «Сделал» в рецепте, я списываю сам.${b.op ? ` Открыта ${dayOf(b.op)}.` : ""}</p>${wineBar(b)}<div class="sum" id="ml-n">${bottleMl(b)} мл</div>
    <input type="range" id="ml" min="0" max="${v}" step="${v > 500 ? 10 : 5}" value="${bottleMl(b)}" aria-label="Остаток"><div class="btns">${b.pid && BY.get(b.pid) ? `<button class="btn ghost" onclick="openProduct('${b.pid}')">Цены</button>` : "<span></span>"}<button class="btn" id="ml-ok">Сохранить</button></div>`, () => {
    $("ml").oninput = () => { $("ml-n").textContent = `${$("ml").value} мл`; };
    $("ml-ok").onclick = () => { setMl(b, +$("ml").value); save(); back(); };
  }]);
}
// «Сделал» в рецепте: списать из бара и записать в счётчик одной отменой
function made(c, n, log) {
  const undo = useUp(c, n); sound("ice"); cheer();
  const u = log ? cocktailUnits(c) || units(60, 40) : 0, d = log && { id: uid(), n: c.n, ml: null, abv: null, u, at: Date.now() };
  if (d) { S.drinks.unshift(d); save(); }
  toast(`${log ? `Записал: ${fmt(u)} ${plural(Math.round(u), "порция", "порции", "порций")}. ` : ""}${undo ? "Из бара списал." : log ? "" : "Готово."}`, undo || d ? () => { undo?.(); if (d) S.drinks = S.drinks.filter((x) => x !== d); save(); repaint(); render(); } : undefined);
}

// ---------- СВОИ КОКТЕЙЛИ ----------
let BASE = []; // рецепты из базы без своих, по ним считается код меню
const OWN_ID = /^own-[a-z0-9]{4,20}$/, OWN_IMG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const OWN_PIC = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#202a25" d="M0 0h100v100H0z"/><path d="M27 30h46L50 54zM50 54v22M38 76h24" fill="none" stroke="#f4a63a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>');
const cimg = (c, small) => (c.own ? c.img || OWN_PIC : c.img + (small ? "/small" : ""));
const isOwn = (c) => c && OWN_ID.test(c.id) && typeof c.n === "string" && Array.isArray(c.ing) && (!c.img || OWN_IMG.test(c.img));
function mergeOwn() { S.own = S.own.filter(isOwn); COCK = BASE.concat(S.own.map((c) => ({ ...c, own: 1, cl: 0, alc: "Alcoholic", how: c.ru })))
  .sort((a, b) => !!b.own - !!a.own || a.n.toLowerCase().localeCompare(b.n.toLowerCase())); }
const RU_TYPE = [["джин", /джин|^gin\b/], ["водка", /водк|vodka/], ["ром", /(^|\s)ром(\s|$)|\brum\b/], ["текила", /текил|tequila/], ["виски", /виски|бурбон|скотч|whisk|bourbon/], ["коньяк", /коньяк|бренди|brandy|cognac/], ["вермут", /вермут|vermouth/], ["игристое", /шампан|игрист|просекко|prosecco/], ["вино", /вин[оа](?!град)|портвейн/], ["пиво", /пив[оа]|лагер|эль(\s|$)/], ["ликёр", /ликёр|ликер|liqueur/]];
function parseIng(line) { // «джин 50 мл» → название и мера
  const x = line.trim().match(/^(.*?)[\s,–—-]+((?:\d[\d.,/]*|½)\s*(?:мл|л|г|шт|ч\.?\s?л\.?|ст\.?\s?л\.?|дэш\w*|веточ\w*|ломтик\w*|капл\w*|кубик\w*)?\.?|по вкусу|долить|щепотка)$/i);
  const name = (x ? x[1] : line).trim().slice(0, 60), key = name.toLowerCase().replace(/ё/g, "е");
  let m = (x ? x[2] : "").trim(); const ml = m.match(/^([\d.,]+)\s*(мл|л)\.?$/i); if (ml) m = `${ml[1].replace(",", ".")} ${/мл/i.test(ml[2]) ? "ml" : "l"}`;
  for (const c of BASE) for (const i of c.ing) if ((i.ru && i.ru.toLowerCase().replace(/ё/g, "е") === key) || i.en.toLowerCase() === key) return { en: i.en, ru: name, m, kind: i.kind, type: i.type, generic: i.generic };
  const t = RU_TYPE.find(([, rx]) => rx.test(name.toLowerCase()));
  return t ? { en: name, ru: name, m, kind: "alc", type: t[0], generic: t[0] !== "ликёр" } : { en: name, ru: name, m, kind: /^(л[её]д|сахар|сироп сахарный|соль|вода|лимон|лайм|мята|м[её]д|перец|кофе|молоко)$/i.test(name) ? "basic" : "buy" };
}
const ingLine = (i) => `${i.ru || i.en} ${measure(i.m || "", 1)}`.trim();
function shrink(file) { // фото до 480 px, чтобы поместилось в память телефона
  return new Promise((res, rej) => { const im = new Image(), u = URL.createObjectURL(file); im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("фото")); };
    im.onload = () => { const k = 480 / Math.min(im.width, im.height), c = document.createElement("canvas"); c.width = c.height = 480; c.getContext("2d").drawImage(im, (480 - im.width * k) / 2, (480 - im.height * k) / 2, im.width * k, im.height * k); URL.revokeObjectURL(u); res(c.toDataURL("image/jpeg", 0.72)); }; im.src = u; });
}
function openOwn(id) {
  const ed = id && S.own.find((c) => c.id === id); let photo = ed?.img || null;
  openSheet(() => [`<h2>${ed ? "Изменить коктейль" : "Свой коктейль"}</h2><div class="form"><label class="ownph tap"><img id="o-img" src="${photo || OWN_PIC}" alt=""><span>Фото</span><input type="file" id="o-file" accept="image/*" hidden></label>
    <label>Название<input id="o-n" maxlength="60" value="${esc(ed?.n || "")}"></label><label>Состав, по строке на ингредиент<textarea id="o-ing" rows="5" placeholder="джин 50 мл&#10;тоник 150 мл&#10;лайм 1">${esc(ed ? ed.ing.map(ingLine).join("\n") : "")}</textarea></label>
    <label>Как готовить<textarea id="o-how" rows="4" maxlength="1500" placeholder="Наполни бокал льдом. Влей джин…">${esc(ed?.ru || "")}</textarea></label><button class="btn" id="o-ok">Сохранить</button>${ed ? `<button class="btn ghost" id="o-del">Удалить</button>` : ""}</div>`, () => {
    $("o-file").onchange = async () => { try { photo = await shrink($("o-file").files[0]); $("o-img").src = photo; } catch (e) { toast("Это фото не открылось"); } };
    $("o-ok").onclick = () => {
      const n = $("o-n").value.trim(), ing = $("o-ing").value.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 15).map(parseIng);
      if (!n) return $("o-n").focus(); if (!ing.length) return $("o-ing").focus();
      const c = { id: ed?.id || "own-" + uid(), n, img: photo, ing, ru: $("o-how").value.trim() || "Смешай всё.", cat: "свой рецепт", glass: "" }, old = S.own;
      S.own = ed ? S.own.map((x) => (x.id === ed.id ? c : x)) : [c, ...S.own];
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { S.own = old; return toast("Память телефона полна. Попробуй без фото."); }
      mergeOwn(); toast("Сохранил"); back(); render();
    };
    if ($("o-del")) $("o-del").onclick = () => { const old = S.own; S.own = S.own.filter((x) => x.id !== ed.id); save(); mergeOwn(); closeAll(); toast("Удалил", () => { S.own = old; save(); mergeOwn(); render(); }); };
  }]);
}

// ---------- ЗАКАЗЫ ГОСТЕЙ ----------
// сама связь в relay.js
const TOPIC = /^igor-[a-f0-9]{24}$/;
const newTopic = () => "igor-" + [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
let orderES = null;
function listenOrders() {
  orderES?.close(); orderES = null; const q = S.q; if (!q || !TOPIC.test(q.topic)) return orderBadge();
  orderES = relayListen(q.topic, "12h", (m) => {
    const d = m.d; if (q !== S.q || q.seen.includes(m.id) || typeof d.c !== "string" || typeof d.k !== "string") return;
    q.seen = [...q.seen, m.id].slice(-400);
    if (q.list.length < 50) { const c = COCK.find((x) => x.id === d.c); if (c) { q.list.push({ id: m.id, c: c.id, who: String(d.n || "Гость").slice(0, 20), k: d.k.slice(0, 20), at: m.at }); if (NATIVE && document.hidden) native("notify", { title: "Новый заказ", text: `${String(d.n || "Гость").slice(0, 20)}: ${c.n}` }).catch(() => {}); sound("bell"); navigator.vibrate?.([80, 60, 80]); toast(`${String(d.n || "Гость").slice(0, 20)}: ${c.n}`); } }
    save(); orderBadge(); if ($("orders")) repaint();
  });
  orderBadge();
}
function orderBadge() { const b = $("orders-btn"); if (!b) return; b.hidden = !S.q; $("orders-n").hidden = !S.q?.list.length; $("orders-n").textContent = S.q?.list.length || ""; }
function openOrders() {
  openSheet(() => S.q ? `<h2 id="orders">Заказы</h2>${S.q.list.map((o) => { const c = COCK.find((x) => x.id === o.c); return c ? `<div class="item"><div class="thumb dark tap" onclick="openCocktail('${c.id}')"><img src="${esc(cimg(c, true))}" alt=""></div><div class="grow tap" onclick="openCocktail('${c.id}')"><div class="nm">${esc(c.n)}</div><div class="muted small">${esc(o.who)} · ${new Date(o.at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}</div></div><button class="pill" onclick="orderDone('${esc(o.id)}',true)">Готово</button><button class="del" onclick="orderDone('${esc(o.id)}',false)" aria-label="Отказать">${ic("x")}</button></div>` : ""; }).join("") || `<div class="empty">${ic("glass")}Пока тихо. Заказы прилетят сюда сами, пока приложение открыто.</div>`}
    <div class="btns"><button class="btn ghost" onclick="openGuests()">Показать QR</button><button class="btn ghost" onclick="ordersOff()">Закрыть приём</button></div>` : `<h2>Заказы</h2><p class="muted">Приём закрыт.</p>`);
}
function orderDone(id, ok) {
  const o = S.q?.list.find((x) => x.id === id); if (!o) return;
  S.q.list = S.q.list.filter((x) => x !== o); const c = COCK.find((x) => x.id === o.c); save(); orderBadge(); repaint();
  relaySend(S.q.topic + "-b", { k: o.k, ok, c: c?.n.slice(0, 60) }).catch(() => toast("Гостю не дошло: нет связи"));
  if (ok && c) made(c, 1, false);
}
function ordersOn() { S.q = { topic: newTopic(), seen: [], list: [] }; save(); listenOrders(); repaint(); }
function ordersOff() { const old = S.q; S.q = null; save(); listenOrders(); repaint(); toast("Приём закрыт, старая ссылка меню работает без заказов", () => { S.q = old; save(); listenOrders(); repaint(); }); }
// сторона гостя
let guestES = null, guestKeys = new Set();
function guestListen(topic) {
  if (guestES) return;
  guestES = relayListen(topic + "-b", "1h", ({ d }) => { if (!guestKeys.has(d.k)) return; guestKeys.delete(d.k); sound("bell"); navigator.vibrate?.([80, 60, 80]); toast(d.ok ? `${String(d.c).slice(0, 60)} готов, забирай!` : `${String(d.c).slice(0, 60)} сейчас не получится`); if (!guestKeys.size) { guestES.close(); guestES = null; } });
}
async function guestOrder(c, topic) {
  const name = $("g-name").value.trim(); if (!name) return $("g-name").focus();
  try { localStorage.setItem("barbaku.guest", name); } catch (e) { /* не страшно */ }
  const b = $("g-want"); b.disabled = true; const k = uid();
  guestKeys.add(k); try { await relaySend(topic, { c: c.id, n: name, k }); guestListen(topic); toast("Заказ ушёл. Не закрывай страницу, скажу, когда готово"); back(); } catch (e) { guestKeys.delete(k); b.disabled = false; toast("Не отправилось, проверь интернет"); }
}

// ---------- ВКУС ----------
function tasteModel() {
  const T = S.tastings.filter((t) => t.r && t.t && t.t !== "другое"); if (T.length < 3) return null;
  const avg = T.reduce((a, t) => a + t.r, 0) / T.length, W = new Map();
  const add = (k, r) => { const w = W.get(k) || [0, 0]; w[0] += r - avg; w[1]++; W.set(k, w); };
  for (const t of T) for (const k of feats(BY.get(t.pid) || { n: t.n, t: t.t, v: t.v })) add(k, t.r);
  return { avg, W, tried: new Set(T.map((t) => BY.get(t.pid)?.g).filter(Boolean)), names: new Set(T.map((t) => norm(t.n))) };
}
function feats(p) {
  const f = ["t:" + p.t]; if (p.wc) f.push("wc:" + p.t + p.wc); if (p.cc === "AZ") f.push("az:" + p.t); const k = kindOf(p), s = sweet(p), w = wineInfo(p); if (w) { for (const g of w.g) if (hasGrape(w, g)) f.push("g:" + g); if (w.sure && w.cty && w.cty !== "Азербайджан") f.push("c:" + w.cty); } if (k) f.push("k:" + p.t + k); if (s) f.push("s:" + p.t + s);
  const b = norm(p.n).split(" ")[0]; if (b.length > 3) f.push("b:" + b); return f;
}
function tasteList(n = 12) {
  const M = tasteModel(); if (!M) return [];
  const liked = [...M.W].filter(([k, [s, c]]) => k.startsWith("t:") && s / (c + 1) > -0.4).map(([k]) => k.slice(2)), seen = new Set();
  return CAT.products.filter((p) => liked.includes(p.t) && p.c >= 3 && p.img && p.v >= (p.t === "пиво" ? 300 : 350) && !M.tried.has(p.g) && !M.names.has(norm(p.n)))
    .map((p) => { let s = 0, why = null, top = 0.1; for (const k of feats(p)) { const w = M.W.get(k); if (!w) continue; const x = w[0] / (w[1] + 2); s += x; const y = k[0] === "t" ? x * 0.35 : x; if (y > top) { top = y; why = k; } } return { p, s: s + Math.log(p.c) * 0.04, why }; })
    .filter((x) => x.why).sort((a, b) => b.s - a.s).filter((x) => !seen.has(x.p.g) && seen.add(x.p.g)).slice(0, n);
}
const whyText = (k) => ({ t: (v) => v, wc: (v) => v.replace(/^(вино|игристое)/, "$1 "), az: (v) => `${v} из Азербайджана`, k: (v) => TYPES.reduce((a, t) => (v.startsWith(t) ? `${t}, ${v.slice(t.length)}` : a), v), s: (v) => TYPES.reduce((a, t) => (v.startsWith(t) ? `${t}, ${v.slice(t.length)}` : a), v), b: (v) => cap(v), g: (v) => GRAPE[v].n, c: (v) => v })[k.split(":")[0]](k.slice(k.indexOf(":") + 1));
function openTaste() {
  openSheet(() => { const l = tasteList(20); return `<h2>По твоему вкусу</h2><p class="muted small">Сравниваю каталог с твоими оценками: тип, цвет, сладость, сорт, марка, страна. То, что уже оценил, не предлагаю.</p>${l.map(({ p, why }) => row(p, "", undefined, `${[vol(p.v), "от " + azn(p.min)].filter(Boolean).join(" · ")}<br><span class="good">нравится: ${esc(whyText(why))}</span>`)).join("") || `<div class="empty">${ic("me")}Оцени хотя бы три напитка в дневнике, и среди них тот, что понравился.</div>`}`; });
}

// ---------- КОЛЛЕКЦИЯ МЕСТНОГО ----------
// [марка, как узнать в названии, район, широта, долгота, источник]. Без точки — место не нашлось в источниках.
const AT = "https://azerbaijan.travel/wineries-main-page/";
const BRANDS_AZ = [
  ["Savalan", /\bsavalan\b/, "Габала", 40.85, 47.75, "https://www.nationalgeographic.com/travel/article/paid-content-best-vineyards-in-azerbaijan"],
  ["Chabiant", /\b(chabiant|cabiant|cabian)\b/, "Исмаиллы", 40.79, 48.15, "https://www.lonelyplanet.com/points-of-interest/chabiant-winery/1627400"],
  ["Meysari", /\bm[ae][iy]s[ae]r[iy]\b/, "Шемаха", 40.63, 48.6, AT + "meysari-winery"],
  ["Гёйгёль", /\b(goygol|goy gol|1860)\b/, "Гёйгёль", 40.59, 46.33, "https://en.wikipedia.org/wiki/Azerbaijani_wine"],
  ["Tovuz Baltiya", /\btovuz\b/, "Товуз", 40.99, 45.63, AT + "tovuz-baltiya-winery"],
  ["Absheron Sharab", /\babs?heron\b|\babseron\b/, "Апшерон", 40.49, 49.77, AT + "absheron-sharab-winery"],
  ["Hillside", /\bhillside\b/], ["Ivanovka", /\bivanovka\b/], ["Karabakh", /\b(karabakh|qarabag)\b/], ["Agdam", /\b(agh?dam|aqdam)\b/], ["Rubai", /\brubai\b/], ["Mugam", /\bmugam\b/], ["Annenfeld", /\bannenfeld\b/], ["Az-Granata", /\b(granata|agsu)\b/], ["Caspian Coast", /\bcaspian\b/],
];
const COL_T = ["вино", "игристое", "коньяк"], SHAPE = [[48.87, 38.44], [48.42, 38.59], [48.02, 38.82], [48.29, 39.02], [48.1, 39.24], [48.32, 39.4], [48, 39.68], [47.48, 39.5], [46.99, 39.18], [46.55, 38.9], [46.4, 39.17], [46.55, 39.2], [46.38, 39.42], [46.48, 39.51], [46.2, 39.59], [45.86, 39.81], [45.6, 40], [45.97, 40.17], [45.57, 40.42], [45.38, 40.67], [45.59, 40.85], [45.07, 41.08], [45.19, 41.15], [45.02, 41.25], [45.28, 41.45], [45.72, 41.34], [46.28, 41.15], [46.66, 41.25], [46.18, 41.66], [46.25, 41.75], [46.43, 41.89], [46.69, 41.83], [47.06, 41.55], [47.26, 41.32], [47.59, 41.22], [47.86, 41.21], [48.14, 41.48], [48.39, 41.6], [48.57, 41.84], [49.05, 41.37], [49.17, 41.12], [49.46, 40.8], [49.78, 40.58], [50.18, 40.5], [50.37, 40.28], [49.79, 40.29], [49.48, 40.09], [49.32, 39.61], [49.36, 39.35], [49.12, 39], [48.96, 39.08], [48.87, 38.44]];
const NAX = [[44.82, 39.65], [45.03, 39.77], [45.29, 39.57], [45.61, 39.55], [45.78, 39.55], [45.8, 39.35], [46.05, 39.02], [46.11, 38.88], [45.58, 38.97], [45.14, 39.25], [44.82, 39.65]];
const mx = (lon) => (lon - 44.6) * 60, my = (lat) => (42.05 - lat) * 78;
function collection() {
  const out = BRANDS_AZ.map(([n, rx, reg, lat, lon, src]) => ({ n, rx, reg, lat, lon, src, items: new Map() }));
  for (const p of CAT.products) if (COL_T.includes(p.t) && p.v >= 350) { const name = norm(p.n), b = out.find((x) => x.rx.test(name)); if (b && !b.items.has(p.g)) b.items.set(p.g, p); }
  const tasted = new Set(S.tastings.map((t) => BY.get(t.pid)?.g).filter(Boolean)), bar = new Set(S.bar.map((b) => BY.get(b.pid)?.g).filter(Boolean));
  for (const b of out) { b.list = [...b.items.values()].sort((x, y) => y.c - x.c); b.got = b.list.filter((p) => S.col.includes(p.g) || tasted.has(p.g) || bar.has(p.g)); }
  return out.filter((b) => b.list.length);
}
function openCollection() {
  openSheet(() => {
    const L = collection(), all = L.reduce((a, b) => a + b.list.length, 0), got = L.reduce((a, b) => a + b.got.length, 0);
    const path = (r) => "M" + r.map(([x, y]) => `${mx(x).toFixed(1)} ${my(y).toFixed(1)}`).join("L") + "Z";
    return `<h2>Местная коллекция</h2><div class="stats"><div class="stat"><b>${got}</b><span>пробовал</span></div><div class="stat"><b>${all}</b><span>всего</span></div><div class="stat"><b>${L.filter((b) => b.got.length).length}/${L.length}</b><span>марок</span></div></div>
      <svg class="azmap" viewBox="0 0 360 290" role="img" aria-label="Карта виноделен"><path d="${path(SHAPE)}${path(NAX)}"/>${L.filter((b) => b.lat).map((b) => `<g class="${b.got.length ? "on" : ""}" onclick="openBrand('${b.n}')"><circle cx="${mx(b.lon)}" cy="${my(b.lat)}" r="18" fill="transparent" stroke="none"/><circle cx="${mx(b.lon)}" cy="${my(b.lat)}" r="7"/><text x="${mx(b.lon)}" y="${my(b.lat) + (b.reg === "Исмаиллы" ? 22 : -12)}">${esc(b.reg)}</text></g>`).join("")}</svg>
      ${L.map((b) => `<button class="item" onclick="openBrand('${b.n}')"><div class="thumb">${pic(b.list[0].img, 120)}</div><div class="grow"><div class="nm">${esc(b.n)}</div><div class="muted small">${b.reg ? b.reg + " · " : ""}${b.got.length} из ${b.list.length}</div><div class="track" style="margin:6px 0 0"><div class="fill" style="width:${b.got.length / b.list.length * 100}%"></div></div></div></button>`).join("")}
      <p class="small muted">Вино, игристое и коньяк из магазинов Баку. Бутылки из бара и дневника засчитываю сам. Точки на карте приблизительные, по районам.</p>`;
  });
}
function openBrand(n) {
  openSheet(() => { const b = collection().find((x) => x.n === n); if (!b) return "";
    return `<h2>${esc(n)}</h2><div class="muted">${b.reg ? `${b.reg} · <a class="acc" target="_blank" rel="noopener" href="${esc(b.src)}">источник</a>` : "Где делают, в источниках не нашёл"}</div><div style="margin-top:12px">${b.list.map((p) => { const on = b.got.includes(p), auto = on && !S.col.includes(p.g); return row(p, auto ? `<span class="good small">пробовал</span>` : `<button class="pill ${on ? "onp" : ""}" onclick="toggleCol('${p.g}')">${on ? "Пробовал ✓" : "Пробовал?"}</button>`); }).join("")}</div>`; });
}
function toggleCol(g) { S.col = S.col.includes(g) ? S.col.filter((x) => x !== g) : [...S.col, g]; save(); if (S.col.includes(g)) sound("pop"); repaint(); }

// ---------- ЗВУКИ (делаются на месте, без файлов) ----------
let AC = null;
function sound(kind) {
  if (S.mute) return;
  try {
    AC ||= new AudioContext(); if (AC.state === "suspended") AC.resume(); const t0 = AC.currentTime;
    const tone = (f, at, dur, vol, type = "sine", to) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0 + at); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + at + dur); g.gain.setValueAtTime(vol, t0 + at); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur); o.connect(g).connect(AC.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02); };
    const noise = (at, dur, vol, freq) => { const n = AC.createBufferSource(), b = AC.createBuffer(1, AC.sampleRate * dur, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const f = AC.createBiquadFilter(), g = AC.createGain(); f.type = "bandpass"; f.frequency.value = freq; g.gain.value = vol; n.buffer = b; n.connect(f).connect(g).connect(AC.destination); n.start(t0 + at); };
    if (kind === "ice") [0, 0.07, 0.17, 0.22].forEach((a, i) => { tone(2600 + i * 420, a, 0.12, 0.07, "triangle"); tone(4100 + i * 300, a, 0.07, 0.03); });
    else if (kind === "clink") { tone(2350, 0, 0.9, 0.1); tone(3520, 0, 0.6, 0.06); tone(5200, 0.01, 0.35, 0.03); }
    else if (kind === "shake") for (let i = 0; i < 8; i++) noise(i * 0.13, 0.09, 0.28, i % 2 ? 2600 : 3600);
    else if (kind === "pop") { tone(180, 0, 0.09, 0.3, "sine", 900); noise(0, 0.05, 0.3, 1400); }
    else if (kind === "bell") { tone(1175, 0, 0.7, 0.12); tone(1568, 0.16, 0.8, 0.1); }
    else if (kind === "grump") { tone(150, 0, 0.18, 0.15, "sawtooth", 100); tone(120, 0.2, 0.25, 0.13, "sawtooth", 80); }
  } catch (e) { /* звука не будет */ }
}

// ---------- ЖИВОЙ ИГОРЬ ----------
const costume = () => (S.wear === "none" ? "" : WEAR[S.wear] ? S.wear : autoCostume());
function autoCostume(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate(), x = m * 100 + day;
  if (x >= 1215 || x <= 108) return "santa"; if (x >= 317 && x <= 325) return "papakha"; if (x >= 1029 && x <= 1101) return "pumpkin"; if (x === 214) return "love"; if (m >= 7 && m <= 8) return "straw";
  return d.getDay() >= 5 && d.getHours() >= 19 || d.getDay() === 6 ? "shades" : "";
}
const WEAR = {
  santa: `<path d="M50 63C51 33 70 9 101 8c33-1 57 17 67 57l4 16c-8-12-16-20-24-24Q100 40 50 63z" fill="#d8432f"/><path d="M149 55c-3-14-12-25-26-31" stroke="#a82c1c" stroke-width="3.500" stroke-linecap="round" fill="none" opacity=".6"/><path d="M50 64Q100 43 150 64" stroke="#fff" stroke-width="17" stroke-linecap="round" fill="none"/><circle cx="171" cy="82" r="11" fill="#fff"/>`,
  papakha: `<path d="M46 65C36 26 58 6 100 6s64 20 54 59Q100 44 46 65z" fill="#2c2019"/><path d="M53 50q7-8 14-2t14-2 14-1 14 1 14 2 14 3 10 0M52 34q7-8 14-1t14-1 14 0 14 0 14 1 14 1 12 0M66 18q7-7 14-1t14 0 14 0 14 1 12 0" stroke="#4d392c" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  pumpkin: `<path d="M48 64c-5-34 14-48 52-48s57 14 52 48Q100 44 48 64z" fill="#e8842a"/><path d="M80 19q-11 16-8 36M100 16v36M120 19q11 16 8 36" stroke="#b85f14" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M96 18q2-12 12-14" stroke="#4c7a35" stroke-width="7" fill="none" stroke-linecap="round"/>`,
  straw: `<ellipse cx="100" cy="52" rx="82" ry="13" fill="#e0bf72"/><path d="M58 50q0-38 42-38t42 38z" fill="#ecd08c"/><path d="M57 44h86v9H57z" fill="#d8432f"/>`,
  shades: `<path d="M60 82h34q2 22-16 23-18-1-18-23zM106 82h34q0 22-18 23-18-1-16-23zM92 84q8-5 16 0M60 84l-10-4M140 84l10-4" fill="#14181a" stroke="#14181a" stroke-width="4" stroke-linejoin="round"/><path d="M67 87l9 8M113 87l9 8" stroke="#fff" stroke-width="3" opacity=".45" stroke-linecap="round"/>`,
  love: `<path d="M100 40s-16-10-16-21a8.500 8.500 0 0 1 16-4 8.500 8.500 0 0 1 16 4c0 11-16 21-16 21z" fill="#e0475b"/>`,
};
const WATER_SVG = `<g class="gl"><path d="M150 144h34l-4 50q-1 6-7 6h-12q-6 0-7-6z" fill="#ffffff26" stroke="#fff" stroke-width="3"/><path d="M152 156h30l-3 37q-1 5-6 5h-12q-5 0-6-5z" fill="#8fd0f2" opacity=".85"/></g>`;
const GLASS_SVG = `<g class="gl"><path d="M150 148h36l-6 46q-1 6-7 6h-10q-6 0-7-6z" fill="#ffffff26" stroke="#fff" stroke-width="3"/><path d="M153 166h30l-4 27q-1 4-5 4h-12q-4 0-5-4z" fill="#f4a63a"/><rect x="158" y="160" width="11" height="11" rx="2" fill="#ffffff90" transform="rotate(12 163 165)"/></g>`;
function mood() { const u = sumUnits(864e5), h = new Date().getHours(); return lastNight() ? "sleepy" : u >= HARD ? "grump" : h >= 2 && h < 6 ? "sleepy" : ""; }
function man(extra = "") { // костюм и настроение поверх базового портрета
  const w = costume();
  return MAN.replace('class="man"', `class="man ${mood()}"`).replace("</svg>", (w ? WEAR[w] : "") + extra + "</svg>");
}
// моргает скриптом: CSS-анимацию телефон выключает при экономии заряда
function blink(twice = Math.random() < 0.2) {
  const all = document.querySelectorAll(".man"); all.forEach((m) => m.classList.add("blink"));
  setTimeout(() => { all.forEach((m) => m.classList.remove("blink")); if (twice) setTimeout(() => blink(false), 130); }, 140);
}
(function blinkLoop() { setTimeout(() => { if (!document.hidden) blink(); blinkLoop(); }, 2200 + Math.random() * 3200); })();
let pokes = 0, pokeT = 0;
function poke() {
  pokes = Date.now() - pokeT < 1200 ? pokes + 1 : 0; pokeT = Date.now();
  if (pokes >= 4) { askNow = null; sayIt(TALK.poke[Math.min(TALK.poke.length - 1, pokes - 4)]); sound("grump"); const m = $("igor"); m.classList.remove("shakeit"); void m.offsetWidth; m.classList.add("shakeit"); return; }
  sound(mood() === "grump" ? "grump" : "ice"); speak();
}
function cheer(line) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelector(".cheer")?.remove(); const d = document.createElement("div"); d.className = "cheer";
  const g = mood() === "grump"; d.innerHTML = `${man(GLASS_SVG)}<span>${esc(line || (g ? "Может, хватит на сегодня?" : cheerLine()))}</span>`;
  document.body.append(d); setTimeout(() => sound(g ? "grump" : "clink"), 450); setTimeout(() => d.remove(), 2100);
}
function toggleMute() { S.mute = !S.mute; save(); if (!S.mute) sound("ice"); renderMe(); }
