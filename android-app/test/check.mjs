// Проверка приложения на эмуляторе через отладку WebView
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const sh = (c) => execSync(c, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (n) => execSync(`adb exec-out screencap -p > shots/${n}.png`, { shell: "/bin/bash" });
const pages = await (await fetch("http://localhost:9222/json")).json();
const ws = new WebSocket(pages.find((p) => p.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const wait = new Map(), errs = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else if (m.method === "Runtime.exceptionThrown") errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
const cdp = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async (expression) => { const r = await Promise.race([cdp("Runtime.evaluate", { expression: `(async()=>{${expression}})()`, awaitPromise: true, returnByValue: true, userGesture: true }), nap(40000).then(() => ({ result: { exceptionDetails: { text: "таймаут" } } }))]); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500)); return r.result.result.value; };
await cdp("Runtime.enable");
let bad = 0; const out = [];
const check = async (name, fn) => { try { const v = await fn(); const ok = v === true || (Array.isArray(v) && v[0] === true); if (!ok) bad++; out.push(`${ok ? "OK " : "BAD"} ${name} ${JSON.stringify(v)}`); } catch (e) { bad++; out.push(`BAD ${name} ${e.message}`); } console.log(out.at(-1)); };
await check("каталог", () => js("await ready; return [NATIVE && !failed && CAT.products.length > 5000, CAT.products.length, COCK.length]"));
await check("каталог с сайта", () => js("return [!!(await (await caches.open('app-data')).match('data/catalog.json'))]"));
await check("версия", () => js("const i = await native('info'); return [i.code >= 1, i]"));
await check("отступы", () => js("const v = getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top'); return [/px$/.test(v), v, document.querySelector('.top').getBoundingClientRect().height]"));
await check("без service worker", () => js("return (await navigator.serviceWorker.getRegistrations()).length === 0"));
await check("ссылка на сайт", () => js("return HOME_URL.startsWith('https://tannedkerb')"));
shot("home");
await js("S.bar=[{id:'a1',pid:CAT.products[0].id,n:CAT.products[0].n,t:CAT.products[0].t,v:CAT.products[0].v,img:CAT.products[0].img,level:'full',at:Date.now()}]; S.ig={last:1}; save();");
await check("копия", async () => { await js("await nativeBackup(false)"); await nap(1500); const l = sh("adb shell ls /sdcard/Download/Igor"); return [/igor-.*json/.test(l), l.trim()]; });
await check("разрешение на уведомления", async () => { sh("adb shell pm grant az.igor.bar android.permission.POST_NOTIFICATIONS"); const r = await js("return (await native('askNotify')).granted"); return r === true; });
await check("подешевело", async () => {
  await js("const p = CAT.products[1]; await native('watch', { json: JSON.stringify([{ id: p.id, n: p.n, min: p.min * 2 }]), on: true }); await native('checkNow');");
  for (let i = 0; i < 20; i++) { await nap(2000); if (/дешевле/.test(sh("adb shell dumpsys notification --noredact"))) return true; }
  return [false, sh("adb shell dumpsys notification --noredact | grep -i igor | head -5 || true")];
});
sh("adb shell cmd statusbar expand-notifications"); await nap(2000); shot("note"); sh("adb shell cmd statusbar collapse"); await nap(800);
await check("открытие из уведомления", async () => {
  const p = await js("return CAT.products[1].id"); sh("adb shell input keyevent HOME"); await nap(1500);
  sh(`adb shell am start -n az.igor.bar/.MainActivity --es open p=${p}`); await nap(4000); shot("product");
  return js("return document.getElementById('sheet').classList.contains('on') && document.getElementById('sheet').innerText.includes(CAT.products[1].n)");
});
await check("кнопка назад", async () => { sh("adb shell input keyevent BACK"); await nap(1500); return js("return !document.getElementById('sheet').classList.contains('on')"); });
await check("назад на главной не ломает", async () => { sh("adb shell input keyevent BACK"); await nap(1500); sh("adb shell am start -n az.igor.bar/.MainActivity"); await nap(2000); return js("return CAT.products.length > 0"); });
await check("желаемая цена", async () => {
  await js("const p = CAT.products[2]; await native('watch', { json: JSON.stringify([{ id: p.id, n: p.n, min: p.min + 5, want: p.min + 1 }]), on: true }); await native('checkNow');");
  for (let i = 0; i < 15; i++) { await nap(2000); if (/Дождались/.test(sh("adb shell dumpsys notification --noredact"))) return true; }
  return false;
});
await check("Игорь пишет первым", async () => {
  await js("const t = Date.now(); await native('notes', { json: JSON.stringify([{ id: 't1', at: t + 9000, title: 'Доставай из морозилки!', text: 'Проверка', open: 'cold', ch: 'cold' }, { id: 't2', at: t + 864e5, title: 'Завтра', text: 'Рано', open: 'home', ch: 'igor' }]) });");
  const alarm = sh("adb shell dumpsys alarm | grep -m4 -A2 'az.igor.bar' || true"); sh("adb shell input keyevent HOME");
  for (let i = 0; i < 12; i++) {
    await nap(2000); const d = sh("adb shell dumpsys notification --noredact"); if (!/Доставай из морозилки/.test(d)) continue;
    const x = sh("adb shell run-as az.igor.bar cat shared_prefs/igor.xml"); shot("cold"); return [!/Завтра/.test(d) && /t2/.test(x) && !/t1/.test(x), (i + 1) * 2, alarm.slice(0, 200)];
  }
  return [false, alarm.slice(0, 400)];
});
await check("открытие морозилки из уведомления", async () => { sh("adb shell am start -n az.igor.bar/.MainActivity --es open cold"); await nap(4000); shot("freezer"); return js("return document.getElementById('sheet').innerText.includes('Морозилка')"); });
await check("уведомление, когда Игорь на экране", async () => {
  const id = await js("closeAll(); await new Promise(r=>setTimeout(r,600)); openWine(); await new Promise(r=>setTimeout(r,900)); return CAT.products[3].id");
  sh(`adb shell am start -n az.igor.bar/.MainActivity --es open p=${id}`); await nap(4000); shot("front-product");
  const a = await js("return !document.hidden && document.getElementById('sheet').classList.contains('on') && document.getElementById('sheet').innerText.includes(CAT.products[3].n)");
  await js("await native('notes', { json: JSON.stringify([{ id: 't3', at: Date.now() + 3000, title: 'Проверка нажатия', text: 'Проверка', open: 'cold', ch: 'cold' }]) });");
  for (let i = 0; i < 12 && !/Проверка нажатия/.test(sh("adb shell dumpsys notification --noredact")); i++) await nap(2000);
  sh("adb shell cmd statusbar expand-notifications"); await nap(2500); shot("front-shade");
  sh("adb shell uiautomator dump /sdcard/u.xml"); const m = sh("adb shell cat /sdcard/u.xml").match(/text="Проверка нажатия"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  if (!m) return [false, a, "уведомления нет в шторке"];
  sh(`adb shell input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`); await nap(4000); shot("front-cold");
  const b = await js("return document.getElementById('sheet').innerText.includes('Морозилка')"); await js("closeAll()");
  return [a && b, a, b];
});
await check("список на две недели", async () => js("S.wr = true; S.frz = [{ id: 'z', n: 'Пиво', risk: 1, at: Date.now(), end: Date.now() + 6e5 }]; const l = notesPlan(); S.frz = []; closeAll(); return [l.length > 3 && l.every((n) => n.title && n.text && n.at > Date.now()) && l.filter((n) => n.ch === 'igor').every((n) => { const h = new Date(n.at).getHours(); return h >= 10 && h < 23; }), l.map((n) => n.id)]"));
await check("цвет полос", () => js("await native('paint', { bg: '#0d1210', light: false }); return true"));
await check("виджет", async () => {
  await js("widgetSync(); await new Promise(r=>setTimeout(r,800))");
  const x = sh("adb shell run-as az.igor.bar cat shared_prefs/igor.xml"), d = sh("adb shell dumpsys appwidget | grep -c IgorWidget || true");
  return [/jokes/.test(x) && +d > 0, d.trim()];
});
for (const t of ["catalog", "bar", "cocktails", "me"]) { await js(`showTab('${t}')`); await nap(2500); shot(t); }
await check("моргание", () => js("showTab('home'); await new Promise(r=>setTimeout(r,500)); let n=0; const m=document.querySelector('#igor .man'); const o=new MutationObserver(()=>{ if(m.classList.contains('blink')) n++; }); o.observe(m,{attributes:true}); await new Promise(r=>setTimeout(r,9000)); return [n>0,n]"));
await check("картинка виджета", async () => { await js("setLook('light')"); await nap(1200); shot("light"); await js("setLook('green')"); return true; });
await check("поделиться", async () => { await js("share('t','Привет','')"); await nap(2500); const w = sh("adb shell dumpsys activity activities | grep -i -m3 resumed"); shot("share"); sh("adb shell input keyevent BACK"); await nap(1000); return [/chooser|intentresolver/i.test(w), w.trim().slice(0, 120)]; });
await check("без сети", async () => {
  sh("adb shell svc wifi disable; adb shell svc data disable"); await nap(3000); cdp("Page.reload"); await nap(15000);
  const r = await js("await ready; return [!failed && CAT.products.length > 5000, CAT.products.length]"); shot("offline"); sh("adb shell svc wifi enable; adb shell svc data enable"); return r;
});
await check("обновление кода: запуск и откат", async () => {
  const r = (c) => sh(`adb shell "run-as az.igor.bar sh -c '${c}'"`);
  const boot = async () => { sh("adb shell am force-stop az.igor.bar"); sh("adb shell am start -n az.igor.bar/.MainActivity"); await nap(9000); return sh("adb shell run-as az.igor.bar cat shared_prefs/igor-ota.xml"); };
  const put = (v, html) => { execSync("rm -rf /tmp/ota && mkdir -p /tmp/ota && cp -r www /tmp/ota/w && cd /tmp/ota/w && tar cf /tmp/ota/w.tar ."); if (html) { writeFileSync("/tmp/ota/w/index.html", html); execSync("cd /tmp/ota/w && tar cf /tmp/ota/w.tar ."); }
    sh("adb push /tmp/ota/w.tar /data/local/tmp/w.tar"); sh("adb shell chmod 644 /data/local/tmp/w.tar"); sh("adb shell am force-stop az.igor.bar");
    r(`mkdir -p files/ota/${v}`); r(`tar xf /data/local/tmp/w.tar -C files/ota/${v}`);
    writeFileSync("/tmp/ota/p.xml", `<?xml version="1.0" encoding="utf-8" standalone="yes" ?><map><long name="code" value="2" /><string name="next">${v}</string></map>`);
    sh("adb push /tmp/ota/p.xml /data/local/tmp/p.xml"); sh("adb shell chmod 644 /data/local/tmp/p.xml"); r("cp /data/local/tmp/p.xml shared_prefs/igor-ota.xml"); };
  put("aaaaaaaaaaaa"); const good = await boot(); shot("ota");
  put("bbbbbbbbbbbb", "<h1>broken</h1>"); await boot(); await boot(); const back = await boot(); shot("rollback");
  return [/name="now">aaaaaaaaaaaa/.test(good) && /name="tries" value="0"/.test(good) && /name="bad">bbbbbbbbbbbb/.test(back) && !/name="now">bbbb/.test(back), good.slice(-260), back.slice(-260)];
});
await check("ошибок в скриптах нет", async () => [errs.length === 0, errs.slice(0, 3)]);
writeFileSync("shots/report.txt", out.join("\n"));
process.exit(bad ? 1 : 0);
