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
await check("отступы", () => js("const v = getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top'); return [parseInt(v) > 0, v, document.querySelector('.top').getBoundingClientRect().height]"));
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
  sh(`adb shell am start -n az.igor.bar/.MainActivity --es p ${p}`); await nap(4000); shot("product");
  return js("return document.getElementById('sheet').classList.contains('on') && document.getElementById('sheet').innerText.includes(CAT.products[1].n)");
});
await check("кнопка назад", async () => { sh("adb shell input keyevent BACK"); await nap(1500); return js("return !document.getElementById('sheet').classList.contains('on')"); });
await check("назад на главной не ломает", async () => { sh("adb shell input keyevent BACK"); await nap(1500); sh("adb shell am start -n az.igor.bar/.MainActivity"); await nap(2000); return js("return CAT.products.length > 0"); });
for (const t of ["catalog", "bar", "cocktails", "me"]) { await js(`showTab('${t}')`); await nap(2500); shot(t); }
await check("моргание", () => js("showTab('home'); await new Promise(r=>setTimeout(r,500)); let n=0; const m=document.querySelector('#igor .man'); const o=new MutationObserver(()=>{ if(m.classList.contains('blink')) n++; }); o.observe(m,{attributes:true}); await new Promise(r=>setTimeout(r,9000)); return [n>0,n]"));
await check("поделиться", async () => { await js("share('t','Привет','')"); await nap(2500); const w = sh("adb shell dumpsys activity activities | grep -i -m3 resumed"); shot("share"); sh("adb shell input keyevent BACK"); await nap(1000); return [/chooser|intentresolver/i.test(w), w.trim().slice(0, 120)]; });
await check("без сети", async () => {
  sh("adb shell svc wifi disable; adb shell svc data disable"); await nap(3000); cdp("Page.reload"); await nap(15000);
  const r = await js("await ready; return [!failed && CAT.products.length > 5000, CAT.products.length]"); shot("offline"); sh("adb shell svc wifi enable; adb shell svc data enable"); return r;
});
await check("ошибок в скриптах нет", async () => [errs.length === 0, errs.slice(0, 3)]);
writeFileSync("shots/report.txt", out.join("\n"));
process.exit(bad ? 1 : 0);
