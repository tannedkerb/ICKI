// Оформление, гардероб Игоря, Новый год и желаемая цена.

// ---------- оформление: цвета выбирает хозяин ----------
// [название, фон, карточка, карточка светлее, линия, текст, приглушённый, акцент, верх и низ портрета, светлая]
const LOOKS = {
  green: ["Зелёный бар", "#0d1210", "#161d1a", "#202a25", "#2c3832", "#f3f1e8", "#95a29a", "#f4a63a", "#1f4535", "#12261e"],
  black: ["Чёрная", "#000000", "#121212", "#1e1e1e", "#2c2c2c", "#f5f5f5", "#9a9a9a", "#f5f5f5", "#2b2b2b", "#141414"],
  wine: ["Бордо", "#140b0e", "#211318", "#2e1b22", "#43282f", "#f7ece8", "#b0949a", "#f08a7a", "#5a1f30", "#2c1019"],
  sea: ["Каспий", "#0a1118", "#121c26", "#1b2835", "#293a4a", "#eaf2f7", "#8da0b0", "#5cc8e8", "#17405c", "#0e2436"],
  plum: ["Слива", "#110d18", "#1c1626", "#282035", "#3a2f4b", "#f2eef8", "#a198b0", "#c9a4ff", "#3f2a63", "#21163a"],
  light: ["Светлая", "#f4f1ea", "#ffffff", "#e9e4d9", "#d8d2c4", "#1b221e", "#626b65", "#a85a00", "#cfe0d4", "#b4cdbd", 1],
};
const HEX = /^#[0-9a-f]{6}$/i;
const lum = (h) => { const f = (i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(1) + 0.7152 * f(3) + 0.0722 * f(5); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const lookNow = () => LOOKS[S.look?.k] || LOOKS.green;
const accentNow = () => (HEX.test(S.look?.a || "") ? S.look.a : lookNow()[7]);
function applyLook() {
  const [, bg, card, card2, line, text, muted, , top, low, light] = lookNow(), a = accentNow(), st = document.documentElement.style;
  const v = { bg, card, card2, line, text, muted, accent: a, "accent-ink": lum(a) > 0.18 ? "#1c1203" : "#ffffff", "bub": light ? "#ffffff" : text, "bub-ink": light ? "#1b221e" : "#14201a", top, low, tip: light ? "#33463b" : "#c3cfc8", good: light ? "#1c7a3a" : "#74cf8c", bad: light ? "#c2361c" : "#ff7a63", "good-ink": light ? "#ffffff" : "#06210e" };
  for (const [k, x] of Object.entries(v)) st.setProperty("--" + k, x);
  st.colorScheme = light ? "light" : "dark";
  document.querySelector('meta[name="theme-color"]').content = bg;
  if (NATIVE) native("paint", { bg, light: !!light }).catch(() => {});
}
function setLook(k) { S.look = { k, a: null }; save(); applyLook(); repaint(); }
function setAccent(a) { S.look = { k: S.look?.k || "green", a: HEX.test(a) ? a : null }; save(); applyLook(); repaint(); }
function openLook() {
  openSheet(() => [`<h2>Оформление</h2><p class="muted small">Нажми на вариант, он включится сразу.</p><div class="looks">${Object.entries(LOOKS).map(([k, l]) => `<button class="lookc ${(S.look?.k || "green") === k ? "on" : ""}" onclick="setLook('${k}')" style="background:${l[1]};color:${l[5]};border-color:${l[4]}">
      <span class="lk-h" style="background:linear-gradient(160deg,${l[8]},${l[9]})"><i style="background:${l[7]}"></i></span><span class="lk-r" style="background:${l[2]}"></span><span class="lk-b" style="background:${l[7]}"></span><b>${l[0]}</b></button>`).join("")}</div>
    <h3>Свой цвет кнопок</h3><div class="card row between"><input type="color" id="acc" value="${accentNow()}" aria-label="Цвет кнопок"><span class="small muted grow">${contrast(accentNow(), lookNow()[1]) < 3 ? "На этом фоне буквы таким цветом читаются плохо." : "Кнопки, цены и значки."}</span>${S.look?.a ? `<button class="chip" onclick="setAccent('')">Как было</button>` : ""}</div>
    <h3>Одежда Игоря</h3><button class="btn ghost wide" onclick="openWardrobe()">Открыть гардероб</button>`, () => { $("acc").onchange = (e) => setAccent(e.target.value); }]);
}

// ---------- гардероб ----------
const OUTFITS = { auto: "По погоде и празднику", none: "Как есть", shades: "Очки", papakha: "Папаха", straw: "Соломенная шляпа", santa: "Колпак", pumpkin: "Тыква", love: "Влюблённый" };
function openWardrobe() {
  openSheet(() => `<h2>Гардероб Игоря</h2><div class="wear">${Object.entries(OUTFITS).map(([k, n]) => `<button class="${(S.wear || "auto") === k ? "on" : ""}" onclick="setWear('${k}')"><span>${MAN.replace("</svg>", (WEAR[k === "auto" ? autoCostume() : k] || "") + "</svg>")}</span>${n}</button>`).join("")}</div>`);
}
const WEAR_SAY = { santa: "Борода не нужна, усов хватит.", papakha: "Вот теперь я уважаемый человек.", shades: "Темно, но красиво.", straw: "Осталось найти море. А, вон оно.", pumpkin: "Света бы сказала, что так лучше.", love: "Кто? Я? Никто не нравится. Отстань.", none: "Лысина тоже аксессуар.", auto: "Сам разберусь, что надеть. Не маленький." };
function setWear(k) { S.wear = k; save(); sound("pop"); toast(WEAR_SAY[k]); repaint(); }

// ---------- Новый год ----------
function newYear(d = new Date()) { // дней до Нового года; null вне сезона
  const y = d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear();
  if (d.getMonth() === 11 && d.getDate() >= 15) return Math.round((new Date(y, 0, 1) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return d.getMonth() === 0 && d.getDate() <= 8 ? 0 : null;
}
function nyCard() {
  const n = newYear(); if (n === null) return "";
  if (!n) return `<div class="card ny"><b>С Новым ${new Date().getFullYear()} годом!</b><div class="small muted">Оливье доедаем, воду пьём, бывшим не пишем.</div></div>`;
  return `<div class="card ny"><b>${n === 1 ? "Новый год сегодня ночью" : `До Нового года ${num(n, "день", "дня", "дней")}`}</b><div class="small muted">Посчитаю бутылки на стол и найду подарок по сегодняшним ценам.</div><div class="btns"><button class="btn" onclick="nyParty()">На стол</button><button class="btn ghost" onclick="openGift()">Подарок</button></div></div>`;
}
function nyParty() { P = { people: 8, hours: 6, rate: 1, tier: "mid", mix: { игристое: 35, вино: 25, крепкое: 25, пиво: 15 } }; openParty(); }
const snow = () => (newYear() === null ? "" : `<span class="snow" aria-hidden="true">${Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 37 + 11) % 100}%;animation-duration:${6 + i * 7 % 6}s;animation-delay:-${i * 13 % 11}s;opacity:${0.3 + i % 4 * 0.15}"></i>`).join("")}</span>`);

// ---------- желаемая цена ----------
function setWant(id) {
  const x = parseFloat(String($("want").value).replace(",", ".")), p = BY.get(id); if (!p) return;
  if (!(x > 0)) { delete S.want[id]; save(); toast("Больше не слежу"); return repaint(); }
  if (x >= p.min) return toast(`Уже от ${azn(p.min)}. Напиши цену ниже`);
  S.want[id] = Math.round(x * 100) / 100; if (!S.fav.includes(id)) S.fav = [id, ...S.fav];
  save(); toast(NATIVE ? `Напишу, когда станет ${azn(x)}` : `Скажу тут, когда станет ${azn(x)}`); repaint();
}
const wantHtml = (p) => `<div class="row" style="margin-top:12px"><input class="num" id="want" type="number" inputmode="decimal" placeholder="₼" value="${S.want[p.id] || ""}" aria-label="Желаемая цена"><button class="btn ghost grow" onclick="setWant('${p.id}')">${S.want[p.id] ? "Изменить цену" : "Скажи, когда будет столько"}</button></div>${S.want[p.id] ? `<p class="small muted" style="margin:8px 0 0">Жду ${azn(S.want[p.id])}, сейчас от ${azn(p.min)}. Чтобы не следить, сотри число и нажми кнопку.</p>` : ""}`;
const wantHit = () => Object.keys(S.want).map((id) => BY.get(id)).find((p) => p && p.min <= S.want[p.id]);
function priceVerdict(p) { // дёшево ли сейчас по сравнению с собственной историей
  const h = p.h || []; if (h.length < 2) return "";
  const now = h[h.length - 1][1], past = h.slice(0, -1), lo = past.reduce((a, x) => (x[1] < a[1] ? x : a)), since = dayOf(h[0][0]);
  if (now < lo[1]) return `<p class="small good" style="margin:0 0 8px">Дешевле ещё не было с ${since}.</p>`;
  if (now > lo[1] * 1.03) return `<p class="small muted" style="margin:0 0 8px">Бывало дешевле: ${azn(lo[1])}, цена от ${dayOf(lo[0])}.</p>`;
  return `<p class="small good" style="margin:0 0 8px">Сейчас почти самая низкая цена с ${since}.</p>`;
}

// ---------- виджет на рабочем столе ----------
function widgetSync() {
  if (!NATIVE || failed || !CAT.products.length) return;
  const real = CAT.products.filter((p) => deal(p)?.real && p.c >= 5).sort((a, b) => b.c - a.c).slice(0, 12), p = real.length ? seeded(real, 3) : null;
  const jokes = [...TALK.ex, ...TALK.life].filter((x) => x.length < 105);
  for (let i = jokes.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [jokes[i], jokes[j]] = [jokes[j], jokes[i]]; }
  native("widget", { jokes: JSON.stringify(jokes.slice(0, 40)), sub: p ? `${p.n}: от ${azn(p.min)}, ${dayOf(CAT.updated * 1000)}` : "" }).catch(() => {});
}
