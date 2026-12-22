// Экран бара для телевизора. Язык нарочно старый: в телевизорах стоят браузеры многолетней давности.
(function () {
  "use strict";
  var HOME = location.origin + location.pathname.replace(/tv(\.html)?$/, ""), ABC = "23456789abcdefghjkmnpqrstuvwxyz";
  var TOPIC = /^igor-[a-f0-9]{24}$/, OWN = /^own-[a-z0-9]{4,20}$/, HEX = /^#[0-9a-f]{6}$/i, PER = 8;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var base = [], menu = [], topic = "", orders = {}, page = 0, offset = 0, es = null, code = "", queue = [], readyT = 0, wake = null;
  var SAY = ["Лёд кончается быстрее, чем стыд. Следите за льдом.", "Наводи камеру, жми «Хочу этот» и жди. Проще, чем в ЗАГСе.", "Кто выбирал музыку, тот и моет бокалы.", "Тост должен быть короче, чем тает лёд.", "Между бокалами вода. Это не совет, это закон физики.", "Я бармен, а не психолог. Но слушаю дешевле.",
    "Домой на такси. Машина постоит, права жалко.", "Бокал подпишите. Через час их будет двадцать, и все ничьи.", "Кто сказал «мне чуть-чуть», обычно уходит последним.", "Закуска тоже участник вечеринки. Уважайте закуску.", "Соседа с дрелью позвали? Правильно, пусть лучше сидит тут.", "Воду предлагаю молча, но настойчиво.",
    "Лимон смотрит на всех кисло. Не обращайте внимания.", "Пустой бокал это не пессимизм. Это заказ.", "Телефон бывшим не давать, с телефона бывшим не писать.", "Танцуете отлично. Или это телевизор трясётся.", "Nuş olsun! Это «на здоровье», если кто приехал.", "Коктейль дня тот, который уже у вас в руке."];
  var NY = ["Оливье ещё цел? Подозрительно.", "Шампанское держим подальше от люстры.", "Желание загадывайте короткое. Полночь длится минуту.", "Мандарины считаю. Пока сходится."];
  var MAN = '<svg viewBox="0 0 200 220"><path d="M18 220c2-44 34-62 82-62s80 18 82 62z" fill="#0f1714"/><path d="M72 160l28 60 28-60-28-8z" fill="#f3f1e8"/><path d="M100 176l-21-11v22zM100 176l21-11v22z" fill="#d8432f"/><circle cx="100" cy="176" r="5" fill="#a82c1c"/><path d="M84 140h32v22q-16 12-32 0z" fill="#d99a72"/><ellipse cx="50" cy="98" rx="9" ry="13" fill="#d99a72"/><ellipse cx="150" cy="98" rx="9" ry="13" fill="#d99a72"/><path d="M50 88c0-42 22-62 50-62s50 20 50 62c0 40-20 64-50 64S50 128 50 88z" fill="#efb58b"/><path d="M74 38q20-10 40 0" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".4"/><path d="M66 76q12-9 25-2M109 74q13-7 25 2" stroke="#3a1f12" stroke-width="7" stroke-linecap="round" fill="none"/><circle cx="80" cy="92" r="6.500" fill="#20130c"/><circle cx="120" cy="92" r="6.500" fill="#20130c"/><circle cx="82" cy="90" r="2" fill="#fff"/><circle cx="122" cy="90" r="2" fill="#fff"/><g class="lid"><rect x="71" y="83" width="18" height="18" rx="9" fill="#efb58b"/><rect x="111" y="83" width="18" height="18" rx="9" fill="#efb58b"/></g><path d="M100 94q-11 16 0 19 11-3 0-19z" fill="#e29a70"/><path d="M86 133q14 9 28 0" stroke="#8d3f2b" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M100 118c9-9 22-8 30 0 7 7 16 5 20-5 3 17-9 26-24 23-11-2-18-7-26-10-8 3-15 8-26 10-15 3-27-6-24-23 4 10 13 12 20 5 8-8 21-9 30 0z" fill="#3a1f12"/>';
  var HAT = '<path d="M50 63C51 33 70 9 101 8c33-1 57 17 67 57l4 16c-8-12-16-20-24-24Q100 40 50 63z" fill="#d8432f"/><path d="M50 64Q100 43 150 64" stroke="#fff" stroke-width="17" stroke-linecap="round" fill="none"/><circle cx="171" cy="82" r="11" fill="#fff"/>';

  // время бакинское и по серверу: часы телевизора часто врут
  function now() { return Date.now() + offset; }
  function baku() { return new Date(now() + 4 * 36e5); }
  function season() { var d = baku(), m = d.getUTCMonth(), x = d.getUTCDate(); return (m === 11 && x >= 15) || (m === 0 && x <= 8); }
  function newYearAt() { return Date.UTC(baku().getUTCFullYear() + 1, 0, 1) - 4 * 36e5; }
  function two(n) { return (n < 10 ? "0" : "") + n; }

  function fit() { document.documentElement.style.fontSize = Math.min(innerWidth / 100, innerHeight / 56.25) + "px"; }
  addEventListener("resize", fit); fit();

  function newCode() { var a = new Uint8Array(8), s = ""; crypto.getRandomValues(a); for (var i = 0; i < 8; i++) s += ABC[a[i] % ABC.length]; return s; }
  try { code = localStorage.getItem("igor.tv") || ""; } catch (e) { /* память закрыта, код будет новый */ }
  if (!/^[2-9a-hj-km-np-z]{8}$/.test(code)) { code = newCode(); try { localStorage.setItem("igor.tv", code); } catch (e) { /* не страшно */ } }
  $("code").textContent = code.slice(0, 4) + "-" + code.slice(4);
  $("link-qr").innerHTML = qrSvg(HOME + "#tv=" + code);
  $("guest-qr").innerHTML = qrSvg(HOME + "#t=" + code);

  function show(on) { $("link").hidden = on; $("bar").hidden = !on; }
  function decode(m) { // то же, что menuList в more.js: число рецептов, биты, адрес заказов, свои коктейли
    var x = String(m).split("."), un = function (t) { return atob(t.replace(/-/g, "+").replace(/_/g, "/")); };
    if (+x[0] !== base.length || !x[1]) return null;
    var b = un(x[1]), ids = base.map(function (c) { return c.id; }).sort(), on = {}, own = [];
    ids.forEach(function (id, i) { if (b.charCodeAt(i >> 3) >> (i & 7) & 1) on[id] = 1; });
    if (x[3]) { try { own = JSON.parse(decodeURIComponent(escape(un(x[3])))).filter(function (o) { return OWN.test(o[0]) && Array.isArray(o[2]); }).slice(0, 8).map(function (o) { return { id: o[0], n: String(o[1]).slice(0, 60), img: "", ing: o[2].slice(0, 15).map(function (t) { return { en: String(t).slice(0, 60) }; }) }; }); } catch (e) { own = []; } }
    topic = TOPIC.test(x[2] || "") ? x[2] : "";
    var cl = function (c) { return c.cl == null ? (c.ru ? 1 : 0) : c.cl; };
    return own.concat(base.filter(function (c) { return on[c.id]; }).sort(function (p, q) { return cl(q) - cl(p); }));
  }
  function card(c) {
    var ing = c.ing.filter(function (i) { return i.kind !== "basic"; }).map(function (i) { return i.ru || i.en; }).join(", ");
    return '<div class="c">' + (c.img ? '<img src="' + esc(c.img) + '/small" alt="">' : "") + "<div><b>" + esc(c.n) + "</b><span>" + esc(ing) + "</span></div></div>";
  }
  function drawCards() { var pages = Math.max(1, Math.ceil(menu.length / PER)); page %= pages; $("cards").innerHTML = menu.slice(page * PER, page * PER + PER).map(card).join(""); }
  function turn() { if (menu.length <= PER) return; $("cards").style.opacity = 0; setTimeout(function () { page++; drawCards(); $("cards").style.opacity = 1; }, 520); }
  function nameOf(id) { for (var i = 0; i < menu.length; i++) if (menu[i].id === id) return menu[i].n; for (i = 0; i < base.length; i++) if (base[i].id === id) return base[i].n; return ""; }
  function drawOrders() {
    var l = Object.keys(orders).map(function (k) { return orders[k]; }).filter(function (o) { return !o.done && o.c && o.tp === topic && now() - o.at < 3 * 36e5; }).sort(function (a, b) { return a.at - b.at; });
    $("o-h").textContent = l.length > 4 ? "Заказы, всего " + l.length : "Заказы";
    $("orders").innerHTML = l.slice(0, 4).map(function (o) { return '<div class="o' + (now() - o.at < 15e3 ? " new" : "") + '"><b>' + esc(o.who) + '</b><span class="muted">' + esc(nameOf(o.c)) + "</span></div>"; }).join("") || '<p class="muted">Пока тихо. Кто первый?</p>';
  }
  function bell() { try { var A = window.AudioContext || window.webkitAudioContext, a = bell.a || (bell.a = new A()); [1175, 1568].forEach(function (f, i) { var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * 0.16; o.frequency.value = f; g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.9); }); } catch (e) { /* без звука */ } }
  function readyNext() { if (readyT || !queue.length) return; $("ready").textContent = queue.shift(); $("ready").className = "on"; bell(); readyT = setTimeout(function () { $("ready").className = ""; readyT = setTimeout(function () { readyT = 0; readyNext(); }, 700); }, 9000); }

  function applyMenu(d) {
    $("msg").textContent = "";
    var l = decode(d.m); if (!l) { $("msg").textContent = "Меню из другой версии. Обнови Игоря в телефоне и эту страницу."; show(false); return; }
    if (!l.length) return;
    menu = l; if (Array.isArray(d.l)) ["bg", "card", "text", "muted", "accent", "top", "low"].forEach(function (k, i) { if (HEX.test(d.l[i])) document.documentElement.style.setProperty("--" + k, d.l[i]); });
    drawCards(); show(true); listen(); drawOrders();
    try { if (navigator.wakeLock && !wake) navigator.wakeLock.request("screen").then(function (w) { wake = w; }).catch(function () {}); } catch (e) { /* экран погаснет как обычно */ }
  }
  var heard = "", seen = {}, menuAt = 0; // после переподключения серверы присылают всё за 12 часов заново
  function listen() { // одна связь на меню, заказы и ответы бармена
    var want = "igor-tv-" + code + (topic ? "," + topic + "," + topic + "-b" : ""); if (want === heard) return;
    heard = want; if (es) es.close();
    es = relayListen(want, "12h", function (m) {
      var d = m.d, live = now() - m.at < 6e4;
      if (m.topic === "igor-tv-" + code) {
        if (m.at < menuAt - 15e3) return; menuAt = Math.max(menuAt, m.at); // отставший сервер прислал старое
        if (d.off) { topic = ""; menu = []; show(false); listen(); } else if (typeof d.m === "string") applyMenu(d); return;
      }
      if (typeof d.k !== "string") return; var k = d.k.slice(0, 20), o = orders[k] || (orders[k] = { at: m.at, who: "", c: "", tp: "" });
      if (m.topic.slice(-2) === "-b") { o.done = 1; if (live && d.ok === true && nameOf(o.c)) { queue.push(o.who + ", забирай: " + nameOf(o.c)); readyNext(); } }
      else if (typeof d.c === "string") { o.c = d.c.slice(0, 40); o.who = String(d.n || "Гость").slice(0, 20); o.at = m.at; o.tp = m.topic; if (live && !o.done) bell(); }
      drawOrders();
    }, seen);
  }

  function tick() {
    var d = baku(), left = newYearAt() - now(), day = d.getUTCMonth() * 100 + d.getUTCDate(), s = Math.ceil(left / 1000);
    $("clock").textContent = two(d.getUTCHours()) + ":" + two(d.getUTCMinutes());
    var c = "";
    if (day === 1131) c = "До Нового года <b>" + two(Math.floor(s / 3600)) + ":" + two(Math.floor(s / 60) % 60) + ":" + two(s % 60) + "</b>";
    else if (day >= 1115) { var n = 32 - d.getUTCDate(); c = "До Нового года <b>" + n + "</b> " + (n % 10 === 1 && n !== 11 ? "день" : n % 10 >= 2 && n % 10 <= 4 && (n < 12 || n > 14) ? "дня" : "дней"); }
    if ($("count").innerHTML !== c) $("count").innerHTML = c;
    var first = day === 1 && d.getUTCHours() === 0 && d.getUTCMinutes() < 5, last = s > 0 && s <= 60;
    if (last) { $("big-n").textContent = s; $("big-n").style.fontSize = ""; $("big-t").textContent = "Наливай!"; } else if (first) { $("big-n").textContent = d.getUTCFullYear(); $("big-n").style.fontSize = "18rem"; $("big-t").textContent = "С Новым годом! Вода, оливье, объятия."; }
    $("big").className = last || first ? "on" : "";
  }
  function say() { var l = season() ? SAY.concat(NY) : SAY; $("say").textContent = l[Math.floor(Math.random() * l.length)]; }
  function blink() { var i = $("igor"); i.classList.add("blink"); setTimeout(function () { i.classList.remove("blink"); }, 140); setTimeout(blink, 2200 + Math.random() * 3200); }

  fetch("data/cocktails.json").then(function (r) { var t = Date.parse(r.headers.get("date") || ""); if (t) offset = t - Date.now(); return r.json(); }).then(function (j) {
    base = j; $("igor").insertAdjacentHTML("afterbegin", MAN + (season() ? HAT : "") + "</svg>");
    if (season()) { var s = ""; for (var i = 0; i < 40; i++) s += '<i style="left:' + (i * 37 + 11) % 100 + "%;animation-duration:" + (9 + i * 7 % 9) + "s;animation-delay:-" + i * 13 % 17 + 's"></i>'; $("snow").innerHTML = s; }
    say(); tick(); blink(); listen(); setInterval(tick, 500); setInterval(say, 20000); setInterval(turn, 14000); setInterval(drawOrders, 5000);
  }).catch(function () { $("msg").textContent = "Нет интернета. Проверь сеть и обнови страницу."; });
  addEventListener("keydown", function (e) { if (e.keyCode === 13) turn(); }); // кнопка OK листает меню
})();
