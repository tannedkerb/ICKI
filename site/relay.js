// Связь хозяина, гостей и телевизора через открытые серверы ntfy: случайный адрес знает только тот, у кого ссылка; сообщения хранятся там 12 часов.
// Всё идёт сразу через три сервера: один из адресов ntfy.sh из Азербайджана не отвечает, и запрос туда просто висит.
// Язык нарочно старый: этот же файл работает в телевизорах.
var RELAYS = ["https://ntfy.sh/", "https://ntfy.hostux.net/", "https://ntfy.adminforge.de/"];
function relayId() { var a = new Uint8Array(6), s = ""; crypto.getRandomValues(a); for (var i = 0; i < 6; i++) s += ("0" + a[i].toString(16)).slice(-2); return s; }
function relayFetch(url, opt, ms) {
  var c = window.AbortController ? new AbortController() : null; if (c) opt.signal = c.signal;
  return new Promise(function (ok, no) {
    var t = setTimeout(function () { if (c) c.abort(); no(new Error("долго")); }, ms);
    fetch(url, opt).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (x) { clearTimeout(t); ok(x); }).catch(function (e) { clearTimeout(t); no(e); });
  });
}
function relayParse(m) { // чужое и битое отбрасываем; номер ставит отправитель, он одинаковый на всех серверах
  try { if (typeof m === "string") m = JSON.parse(m); var d = JSON.parse(m.message); if (m.event !== "message" || !d || typeof d !== "object") return null; return { id: typeof d.i === "string" ? d.i.slice(0, 20) : String(m.id), at: m.time * 1000, topic: m.topic, d: d }; } catch (e) { return null; }
}
function relaySend(topic, obj) { // готово, когда принял хотя бы один
  var o = { i: relayId() }, k; for (k in obj) o[k] = obj[k];
  var body = JSON.stringify(o), left = RELAYS.length;
  return new Promise(function (ok, no) { RELAYS.forEach(function (u) { relayFetch(u + topic, { method: "POST", body: body }, 12000).then(ok, function (e) { if (!--left) no(e); }); }); });
}
function relayRead(topic) { // всё за 12 часов по порядку; отставшим серверам после первого ответа даём секунду
  return new Promise(function (ok, no) {
    var all = {}, any = 0, left = RELAYS.length, good = 0, over = 0;
    function end() { if (over) return; over = 1; if (good) ok(Object.keys(all).map(function (k) { return all[k]; }).sort(function (a, b) { return a.at - b.at; })); else no(new Error("нет связи")); }
    RELAYS.forEach(function (u) {
      relayFetch(u + topic + "/json?poll=1&since=12h", {}, 10000).then(function (x) { good = 1; x.split("\n").forEach(function (s) { var m = s && relayParse(s); if (m) { any = 1; if (!all[m.id] || m.at < all[m.id].at) all[m.id] = m; } }); if (any) setTimeout(end, 1000); }).catch(function () { /* другой ответит */ }).then(function () { if (!--left) end(); });
    });
  });
}
function relayListen(topics, since, fn, seen) { // каждое сообщение отдаёт один раз
  var off = 0, all = []; seen = seen || {};
  RELAYS.forEach(function (u, n) {
    (function open() {
      if (off) return; var es = all[n] = new EventSource(u + topics + "/sse?since=" + since);
      es.onmessage = function (e) { var m = relayParse(e.data); if (off || !m || seen[m.id]) return; seen[m.id] = 1; fn(m); };
      es.onerror = function () { if (es.readyState === 2) setTimeout(open, 20000); }; // сервер отказал: браузер сам больше не пробует
    })();
  });
  return { close: function () { off = 1; all.forEach(function (e) { e.close(); }); } };
}
