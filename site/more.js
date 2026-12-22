"use strict";
// Магазины рядом, бюджет, меню для гостей, режим готовки, закуски. Грузится перед app.js, общие помощники — там.

// ---------- МАГАЗИНЫ: где и до скольки ----------
const NEAR = 2, LOC_KEY = "barbaku.loc"; // километров пешком; место хранится только на телефоне
let LOC = null, shopSort = "cheap";
try { const l = JSON.parse(localStorage.getItem(LOC_KEY)); if (l && Date.now() - l.at < 30 * 60e3) LOC = l; } catch (e) { /* спросим заново */ }
function locate() {
  if (LOC && Date.now() - LOC.at < 10 * 60e3) return Promise.resolve(LOC);
  if (!navigator.geolocation) { toast("Телефон не даёт узнать место"); return Promise.resolve(LOC); }
  toast("Узнаю, где ты…");
  return new Promise((res) => navigator.geolocation.getCurrentPosition((p) => {
    LOC = { lat: p.coords.latitude, lon: p.coords.longitude, at: Date.now() };
    try { localStorage.setItem(LOC_KEY, JSON.stringify(LOC)); } catch (e) { /* не страшно */ }
    res(LOC);
  }, (e) => { toast(e.code === 1 ? "Разреши доступ к месту в настройках" : "Не получилось узнать место"); res(LOC); }, { timeout: 12000, maximumAge: 300000 }));
}
function between(p, q) { // километры по прямой
  const r = Math.PI / 180, a = Math.sin((q[0] - p[0]) * r / 2) ** 2 + Math.cos(p[0] * r) * Math.cos(q[0] * r) * Math.sin((q[1] - p[1]) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}
const kmTo = (ll) => (LOC && ll ? between([LOC.lat, LOC.lon], ll) : null);
const branch = (v) => (v.br?.length && LOC ? v.br.reduce((a, b) => (kmTo(b) < kmTo(a) ? b : a)) : null); // ближайший филиал сети
const place = (vi) => { const v = CAT.venues[vi]; return v?.br ? branch(v) : v?.ll; };
const km = (vi) => kmTo(place(vi));
const kmText = (d) => (d < 1 ? `${Math.max(50, Math.round(d * 20) * 50)} м` : `${fmt(Math.round(d * 10) / 10)} км`);
const openNow = (vi, now) => hoursNow(CAT.venues[vi]?.hr, now);
function hoursNow(hr, now = Date.now()) { // время бакинское (UTC+4), даже если телефон в другом поясе
  if (!hr) return null;
  const d = new Date(now + 4 * 36e5), W = 10080, m = ((d.getUTCDay() + 6) % 7) * 1440 + d.getUTCHours() * 60 + d.getUTCMinutes();
  const hm = (x) => `${String(Math.floor((x % 1440) / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
  for (const [a, b] of hr) for (const t of [m, m + W]) if (a <= t && t < b) return { on: true, text: b - a >= W ? "круглосуточно" : `открыто до ${hm(b)}`, left: b - t };
  const next = Math.min(...hr.map(([a]) => (a > m ? a : a + W)));
  return { on: false, text: `закрыто до ${hm(next)}${Math.floor(next / 1440) - Math.floor(m / 1440) > 1 ? " (" + ["пн", "вт", "ср", "чт", "пт", "сб", "вс"][Math.floor(next / 1440) % 7] + ")" : ""}` };
}
function shopLine(vi, short) { const d = km(vi), o = openNow(vi); return [short ? CAT.venues[vi].name : "", d !== null ? kmText(d) : "", !short && o ? o.text : ""].filter(Boolean).join(" · "); }
const mapHref = (ll) => `https://www.google.com/maps/search/?api=1&query=${ll[0]},${ll[1]}`;
function shopHref(vi, at) { const v = CAT.venues[vi]; return v.slug === "neptun.az" ? "https://neptun.az/" : `https://wolt.com/az/aze/baku/venue/${encodeURIComponent((v.br && (at || branch(v))?.[2]) || v.slug)}`; }
function shopRow(vi, price, orig, at) { // at: конкретный филиал сети
  const v = CAT.venues[vi], o = openNow(vi), ll = at || place(vi), d = kmTo(ll);
  const sub = [v.br ? (v.slug === "neptun.az" ? "цена на сайте" : `сеть, ${v.br.length} ${plural(v.br.length, "филиал", "филиала", "филиалов")}`) : "", d !== null ? kmText(d) : "", o ? `<span class="${o.on ? (o.left < 60 ? "acc" : "good") : "bad"}">${o.text}</span>` : ""];
  return linkRow(shopHref(vi, at), v.name, sub, price, orig, ll);
}
function linkRow(href, name, parts, price, orig, ll) {
  const sub = parts.filter(Boolean).join(" · ");
  return `<div class="shop"><a class="go" href="${href}" target="_blank" rel="noopener"><span>${esc(name)}${sub ? `<br><span class="small muted">${sub}</span>` : ""}</span><span><b>${azn(price)}</b>${orig ? `<s>${azn(orig)}</s>` : ""}</span></a>
    ${ll ? `<a class="map" href="${mapHref(ll)}" target="_blank" rel="noopener" aria-label="На карте">${ic("pin")}</a>` : ""}</div>`;
}
const shopChips = (show) => (show ? `<div class="chips wrap">${[["cheap", "Дешевле"], ["near", "Рядом"], ["open", "Открыто сейчас"]].map(([k, n]) => `<button class="chip ${shopSort === k ? "on" : ""}" onclick="setShopSort('${k}')">${n}</button>`).join("")}</div>` : "");
async function setShopSort(k) { if (k === "near" && !(await locate())) return; shopSort = k; repaint(); }
function sortShops(o) {
  if (o.length < 2) return o;
  if (shopSort === "near") return [...o].filter((x) => (km(x[0]) ?? 99) <= NEAR).sort((a, b) => km(a[0]) - km(b[0]));
  if (shopSort === "open") return o.filter((x) => openNow(x[0])?.on);
  return o;
}
async function askNear() { if (!F.near && !(await locate())) return; F.near = !F.near; repaint(); }

// ---------- БЮДЖЕТ ----------
// повод → что покупаем: [типы, доля бюджета, подпись, сколько одинаковых максимум, от мл, до мл]
const OCC = {
  two: ["Вечер вдвоём", [[["вино", "игристое"], 1, 1, 700, 800]]],
  party: ["Компания", [[["виски", "водка", "джин", "ром", "текила"], 0.6, 1, 500, 1000], [["пиво"], 0.4, 12, 330, 1000]]],
  gift: ["Подарок", [[["виски", "коньяк", "игристое", "ром"], 1, 1, 500, 1000]]],
  mix: ["На коктейли", [[["джин", "ром", "водка", "текила"], 0.6, 1, 500, 1000], [["вермут", "ликёр"], 0.4, 1, 500, 1000]]],
  beer: ["Пиво", [[["пиво"], 1, 24, 330, 1000]]],
};
let B = { sum: 30, occ: "two" };
const saving = (p) => { const r = restAvg(p); return r ? (r - p.min) / r : 0; };
function budgetOptions(shops = 4) {
  const slots = OCC[B.occ][1], used = new Set(), out = [];
  for (let i = 0; i < 5; i++) {
    let left = B.sum, ok = true; const picks = [];
    slots.forEach(([types, share, max, lo, hi], k) => {
      if (!ok) return;
      const lim = k === slots.length - 1 ? left : B.sum * share, multi = max > 1;
      const pool = CAT.products.filter((p) => types.includes(p.t) && p.img && p.c >= shops && p.v >= lo && p.v <= hi && !used.has(p.g) && p.min <= lim && (multi || p.min >= lim * 0.55))
        // выгода против остальных магазинов + распространённость + насколько бюджет использован
        .map((p) => [p, saving(p) * 1.5 + Math.log10(p.c) * 0.5 + (multi ? 0.1 * Math.log2(Math.max(1, p.c)) : p.min / lim)]).sort((a, b) => b[1] - a[1]);
      if (!pool.length) { ok = false; return; }
      const p = (k === 0 && pool.find(([x]) => !out.some((o) => o[0].p.t === x.t)) && i < 3 ? pool.find(([x]) => !out.some((o) => o[0].p.t === x.t)) : pool[0])[0];
      const n = Math.max(1, Math.min(max, Math.floor(lim / p.min)));
      used.add(p.g); picks.push({ p, n }); left -= p.min * n;
    });
    if (ok) out.push(picks); else break;
  }
  return out.length || shops < 3 ? out : budgetOptions(2); // редкие товары — только если распространённых нет
}
let budgetShown = [];
function openBudget() {
  openSheet(() => {
    budgetShown = budgetOptions();
    return [`<h2>Что взять на ${azn(B.sum)}</h2><div class="sum" id="b-sum">${azn(B.sum)}</div><input type="range" id="b-range" min="5" max="200" step="5" value="${B.sum}" aria-label="Бюджет">
      <h3>Повод</h3><div class="chips wrap">${Object.entries(OCC).map(([k, o]) => `<button class="chip ${B.occ === k ? "on" : ""}" onclick="B.occ='${k}';repaint()">${o[0]}</button>`).join("")}</div>
      ${budgetShown.map((ps, i) => `<div class="opt">${ps.map(({ p, n }) => row(p, n > 1 ? `<b class="big-n" style="font-size:20px">${n}</b>` : "", undefined, [vol(p.v), azn(p.min) + (n > 1 ? ` × ${n}` : ""), saving(p) >= 0.05 ? `<span class="good">дешевле среднего на ${Math.round(saving(p) * 100)}%</span>` : "", `${p.c} ${plural(p.c, "магазин", "магазина", "магазинов")}`].filter(Boolean).join(" · "))).join("")}
        <div class="row between"><b>${azn(ps.reduce((a, x) => a + x.p.min * x.n, 0))}</b><button class="pill" onclick="budgetShown[${i}].forEach((x)=>toList(x.p.id,x.n,true));toast('В списке')">В список</button></div></div>`).join("") || `<div class="empty">${ic("wallet")}На эти деньги ничего подходящего нет. Добавь немного или смени повод.</div>`}
      <p class="small muted">Беру то, что есть в нескольких магазинах, и смотрю, где цена сильнее всего ниже средней. Вкус не оцениваю.</p>`, () => {
      $("b-range").oninput = () => { $("b-sum").textContent = azn(+$("b-range").value); };
      $("b-range").onchange = () => { B.sum = +$("b-range").value; repaint(); };
    }];
  });
}

// ---------- МЕНЮ ДЛЯ ГОСТЕЙ ----------
// в ссылке: число рецептов + по биту на коктейль, поэтому она короткая и бутылки хозяина не выдаёт
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (t) => atob(t.replace(/-/g, "+").replace(/_/g, "/"));
function menuCode(list) {
  const bytes = new Uint8Array(Math.ceil(BASE.length / 8)), ids = BASE.map((c) => c.id).sort();
  for (const c of list) { const i = ids.indexOf(c.id); if (i >= 0) bytes[i >> 3] |= 1 << (i & 7); }
  const own = list.filter((c) => c.own).slice(0, 8).map((c) => [c.id, c.n, c.ing.map((i) => i.ru || i.en)]);
  return [BASE.length, b64(bytes), S.q?.topic || "", own.length ? b64(new TextEncoder().encode(JSON.stringify(own))) : ""].join(".").replace(/\.+$/, "");
}
let guestOwn = [];
function menuList(code) {
  const [n, data, , own] = String(code).split("."); if (+n !== BASE.length || !data) return null;
  try {
    const b = unb64(data), ids = BASE.map((c) => c.id).sort(), on = new Set(ids.filter((_, i) => b.charCodeAt(i >> 3) >> (i & 7) & 1));
    guestOwn = own ? JSON.parse(new TextDecoder().decode(Uint8Array.from(unb64(own), (x) => x.charCodeAt(0)))).filter((x) => OWN_ID.test(x[0]) && Array.isArray(x[2])).slice(0, 8).map(([id, name, ing]) => ({ id, n: String(name).slice(0, 60), own: 1, img: "", glass: "", alc: "", ing: ing.slice(0, 15).map((t) => ({ en: String(t).slice(0, 60), kind: "buy" })) })) : [];
    return guestOwn.concat(BASE.filter((c) => on.has(c.id)).sort((x, y) => classic(y) - classic(x)));
  } catch (e) { return null; }
}
let gMode = "can";
function guestSets() {
  const can = COCK.filter(canMake);
  return { can: ["Всё, что могу", can], classic: ["Только классика", can.filter(classic)], fav: ["Мои избранные", COCK.filter((c) => S.cfav.includes(c.id))], own: ["Мои рецепты", COCK.filter((c) => c.own)] };
}
function openGuests() {
  openSheet(() => {
    const sets = guestSets(), list = sets[gMode][1];
    const head = `<h2>Меню для гостей</h2><p class="muted small">Гость наводит камеру на код и видит фото и состав коктейлей. Ставить ничего не нужно.</p><div class="chips wrap">${Object.entries(sets).map(([k, [n, l]]) => `<button class="chip ${gMode === k ? "on" : ""}" onclick="gMode='${k}';repaint()">${n} (${l.length})</button>`).join("")}</div>`;
    if (!list.length) return `${head}<div class="empty">${ic("qr")}${gMode === "fav" ? "В избранном пока пусто." : "Поставь бутылки в «Мой бар», тогда будет что показать."}</div>`;
    const url = `${HOME_URL}#g=${menuCode(list)}`;
    return [`${head}${qrSvg(url)}<div class="btns"><button class="btn" id="g-share">Отправить ссылку</button><button class="btn ghost" id="g-look">Посмотреть как гость</button></div><button class="btn ghost wide" onclick="openTv()">${tvOn() ? "Телевизор подключён" : "Показать на телевизоре"}</button>
      ${S.q ? `<button class="btn ghost wide" onclick="openOrders()">Заказы (${S.q.list.length})</button>` : `<button class="btn ghost wide" onclick="ordersOn()">Принимать заказы в приложение</button><p class="small muted">Заказы идут через открытые серверы ntfy: туда уходит имя гостя и коктейль, хранится 12 часов.</p>`}
      <p class="small muted">Меню — снимок на сейчас: кончится бутылка, покажи код заново. Твои бутылки и записи гость не видит.</p>`, () => {
      $("g-share").onclick = () => share("Меню бара", `Что налить? ${list.length} ${plural(list.length, "коктейль", "коктейля", "коктейлей")}`, url);
      $("g-look").onclick = () => openMenu(menuCode(list));
    }];
  });
}
let gTopic = "";
function openMenu(code) {
  const list = menuList(code), t = String(code).split(".")[2] || ""; gTopic = TOPIC.test(t) ? t : "";
  openSheet(() => list?.length ? `<h2>Меню бара</h2><p class="muted small">Выбери коктейль и отправь заказ хозяину.</p><div class="grid">${list.map((c) => `<button class="pcard" onclick="openGuestCocktail('${c.id}')"><div class="ph dark"><img loading="lazy" src="${esc(cimg(c, true))}" alt=""></div><div class="info"><div class="nm"><b>${esc(c.n)}</b></div><div class="sub">${esc(c.ing.filter((i) => i.kind !== "basic").map((i) => i.ru || i.en).join(", "))}</div></div></button>`).join("")}</div>`
    : `<h2>Меню бара</h2><div class="empty">${ic("qr")}Эта ссылка устарела или повреждена. Попроси хозяина показать код ещё раз.</div>`);
}
function openGuestCocktail(id) {
  const c = guestOwn.find((x) => x.id === id) || BASE.find((x) => x.id === id), u = cocktailUnits(c), topic = gTopic;
  openSheet(() => [`<div class="hero dark"><img src="${esc(cimg(c))}" alt=""></div><h2>${esc(c.n)}</h2><div class="muted">${esc([c.glass, c.alc === "Non alcoholic" ? "без алкоголя" : u ? `≈ ${fmt(u)} ${plural(Math.round(u), "порция", "порции", "порций")} спирта` : ""].filter(Boolean).join(" · "))}</div>
    <h3>Из чего</h3><div class="card">${c.ing.map((i) => `<div class="ing"><span>${esc(cap(i.ru || i.en))}</span></div>`).join("")}</div>${topic ? `<div class="form"><input id="g-name" maxlength="20" placeholder="Как тебя зовут" value="${esc(localStorage.getItem("barbaku.guest") || "")}"></div><p class="small muted">Имя и заказ уйдут хозяину через открытые серверы ntfy.</p>` : ""}<button class="btn wide" id="g-want">Хочу этот</button>`, () => {
    $("g-want").onclick = () => topic ? guestOrder(c, topic) : share(c.n, `Налей мне ${c.n}, пожалуйста`);
  }]);
}

// ---------- ГОТОВКА ПО ШАГАМ ----------
let cookI = 0, wake = null;
function cookSeconds(t) { // время берём из рецепта; если его там нет, таймер на 15 секунд только для встряхивания и перемешивания
  const s = t.match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*(секунд|сек|минут|мин)/i);
  if (s && !/часов|час |недел|дней|ноч/i.test(t)) { const n = +(s[2] || s[1]) * (/мин/i.test(s[3]) ? 60 : 1); if (n <= 1800) return n; }
  return /встрях|перемеш|мешайте|взбе|взбивайте/i.test(t) && !/выбросьте/i.test(t) ? 15 : 0;
}
function openCook(id) {
  const c = COCK.find((x) => x.id === id), steps = stepsOf(c); cookI = 0;
  const hold = async () => { try { wake = await navigator.wakeLock?.request("screen"); } catch (e) { /* экран просто погаснет как обычно */ } };
  const back2 = () => { if (document.visibilityState === "visible" && $("cook")) hold(); };
  openSheet(() => {
    $("sheet").classList.add("full");
    const total = steps.length + 1, i = cookI, t = i ? steps[i - 1] : "", sec = i ? cookSeconds(t) : 0;
    return [`<div class="cook" id="cook"><b>${esc(c.n)}${portions > 1 ? ` × ${portions}` : ""}</b><div class="prog">${Array.from({ length: total }, (_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</div>
      <div class="txt">${i ? esc(t) : `Достань${c.ing.map((x) => `<div class="ing"><span>${esc(cap(x.ru || x.en))}</span><span class="m">${esc(measure(x.m || "", portions))}</span></div>`).join("")}${c.glass ? `<div class="ing"><span class="muted">Бокал: ${esc(c.glass)}</span></div>` : ""}`}</div>
      ${sec ? `<div class="tm" id="tm"><b id="tm-n">${clock(sec)}</b><button class="btn" id="tm-go">Старт</button></div>` : ""}
      <div class="nav"><button class="btn ghost" id="ck-prev">Назад</button><button class="btn" id="ck-next">${i + 1 === total ? "Готово" : "Дальше"}</button></div></div>`, () => {
      let timer = null;
      hold(); document.addEventListener("visibilitychange", back2);
      onLeave = () => { clearInterval(timer); document.removeEventListener("visibilitychange", back2); wake?.release().catch(() => {}); wake = null; };
      $("ck-prev").onclick = () => { if (cookI) { cookI--; paint(); } else back(); };
      $("ck-next").onclick = () => { if (cookI + 1 < total) { cookI++; paint(); } else { back(); setTimeout(() => cheer("Готово!"), 350); } };
      if (sec) $("tm-go").onclick = () => {
        if (timer) { clearInterval(timer); timer = null; $("tm").classList.remove("run"); $("tm-n").textContent = clock(sec); $("tm-go").textContent = "Старт"; return; }
        const end = Date.now() + sec * 1000; $("tm").classList.add("run"); $("tm-go").textContent = "Стоп"; navigator.vibrate?.(30); sound("shake");
        timer = setInterval(() => {
          const left = Math.ceil((end - Date.now()) / 1000);
          $("tm-n").textContent = clock(Math.max(0, left));
          if (left <= 0) { clearInterval(timer); timer = null; $("tm").classList.remove("run"); $("tm-go").textContent = "Ещё раз"; navigator.vibrate?.([200, 100, 200]); sound("bell"); }
        }, 200);
      };
    }];
  });
}
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// ---------- ЗАКУСКИ: только то, что прямо написано в Википедии ----------
// [название, пояснение, источник (язык:статья), статья с фото (если другая)]
const WF = "en:Wine and food pairing";
const SNACKS = {
  красное: [["Баранина", "бордо и риоха с ней — классика", WF, "en:Lamb and mutton"], ["Шашлык", "чаще всего к нему берут красное", "en:Shashlik"], ["Чеддер", "твёрдый сыр смягчает танины", WF, "en:Cheddar cheese"]],
  белое: [["Рыба", "белое к рыбе — классическое правило", WF, "en:Fish as food"], ["Мидии с картошкой", "к ним сухое белое, красное не берут", "en:Moules-frites"]],
  портвейн: [["Стилтон", "голубой сыр, традиционно с портвейном", "en:Stilton cheese"]],
  раки: [["Мезе", "набор маленьких закусок", "en:Meze"], ["Морепродукты и рыба на гриле", "вместе с мезе", "en:Rakı", "en:Seafood"], ["Белый сыр и дыня", "", "en:Rakı", "en:Beyaz peynir"]],
  водка: [["Солёные огурцы и грибы", "", "ru:Водка", "en:Pickled cucumber"], ["Борщ и щи", "", "ru:Водка", "ru:Борщ"], ["Закуски", "холодный стол перед горячим", "ru:Закуска"]],
  коньяк: [["Шоколад и кофе", "французское правило трёх «С»: chocolat, café, cigare", "ru:Коньяк", "ru:Шоколад"], ["Лимон", "российский обычай, «а ля Николя»", "ru:Коньяк", "ru:Лимон"]],
  чача: [["Соленья", "так пьют в Восточной Грузии", "ru:Чача (напиток)", "en:Pickling"], ["Сладкое", "так пьют в Западной Грузии", "ru:Чача (напиток)", "en:Churchkhela"]],
  вермут: [["Оливки, сыр, крекеры", "обычные закуски к аперитиву", "en:Apéritif and digestif", "en:Olive"], ["Паштет и киш", "", "en:Apéritif and digestif", "en:Quiche"]],
  виски: [["Хаггис с репой и картошкой", "шотландская традиция, с глотком скотча", "en:Haggis"]],
  текила: [["Сангрита", "острый безалкогольный напиток, подают к текиле", "en:Sangrita"], ["Соль и лайм", "", "en:Tequila", "ru:Лайм"]],
  пиво: [["Крендели", "", "en:Pretzel"], ["Эдамаме", "японская закуска к пиву", "en:Edamame"], ["Хлеб, сыр и пикули", "обед пахаря из английского паба", "en:Ploughman's lunch"], ["Гауда кубиками", "", "en:Gouda cheese"]],
};
function snackKey(p) {
  const n = norm(p.n);
  if (/\b(port|porto)\b|портвейн/.test(n) && p.t === "вино") return "портвейн";
  if (/\b(chacha|caca|чача)\b/.test(n)) return "чача";
  if (p.t === "вино") return p.wc === "розовое" ? null : p.wc;
  return p.t;
}
const wikiSum = new Map();
const summary = (ref) => { if (!wikiSum.has(ref)) { const [l, t] = [ref.slice(0, 2), ref.slice(3)]; wikiSum.set(ref, getJson(`https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, "_"))}`).catch(() => { wikiSum.delete(ref); return {}; })); } return wikiSum.get(ref); };
async function loadSnacks(p) {
  const list = wineInfo(p) ? null : SNACKS[snackKey(p)], box = $("snacks"); if (!list || !box) return; // вину советует wine.js
  box.innerHTML = `<h3>Чем закусить</h3><div class="card">${list.map(([n, why, src]) => `<div class="snack"><div class="thumb">${noimg}</div><div class="grow"><b>${esc(n)}</b>${why ? `<div class="small muted">${esc(why)}</div>` : ""}<a target="_blank" rel="noopener" href="https://${src.slice(0, 2)}.wikipedia.org/wiki/${encodeURIComponent(src.slice(3).replace(/ /g, "_"))}">Википедия${src[0] === "e" ? " (англ.)" : ""}</a></div></div>`).join("")}</div>`;
  list.forEach(async ([, , src, ph], i) => {
    const t = (await summary(ph || src)).thumbnail?.source; if (!t) return;
    const el = box.querySelectorAll(".thumb")[i]; if (el && box.isConnected) el.innerHTML = `<img src="${esc(t)}" alt="" onerror="this.outerHTML=noimg">`;
  });
}
