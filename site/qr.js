"use strict";
// QR-код прямо на телефоне, без внешних сервисов: байтовый режим, коррекция M. qrSvg(text) → <svg>
const qrSvg = (() => {
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];
  const BLK = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];
  const raw = (v) => { let r = (16 * v + 128) * v + 64; if (v > 1) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v > 6) r -= 36; } return r; };
  const cap = (v) => Math.floor(raw(v) / 8) - ECC[v] * BLK[v];
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
  function divisor(n) { const r = Array(n).fill(0); r[n - 1] = 1; let root = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = mul(r[j], root); if (j + 1 < n) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; }
  function rem(data, div) { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => (r[i] ^= mul(c, f))); } return r; }
  const bit = (x, i) => ((x >>> i) & 1) !== 0;

  function make(text) {
    const data = [...new TextEncoder().encode(text)];
    let v = 1; while (v <= 40 && 4 + (v < 10 ? 8 : 16) + data.length * 8 > cap(v) * 8) v++;
    if (v > 40) return null;
    const bb = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bb.push((x >>> i) & 1); };
    put(4, 4); put(data.length, v < 10 ? 8 : 16); data.forEach((b) => put(b, 8));
    put(0, Math.min(4, cap(v) * 8 - bb.length)); put(0, (8 - (bb.length % 8)) % 8);
    for (let p = 0xec; bb.length < cap(v) * 8; p ^= 0xec ^ 0x11) put(p, 8);
    const cw = []; for (let i = 0; i < bb.length; i += 8) cw.push(parseInt(bb.slice(i, i + 8).join(""), 2));
    // блоки и чередование
    const total = Math.floor(raw(v) / 8), nb = BLK[v], el = ECC[v], short = nb - (total % nb), sl = Math.floor(total / nb), blocks = [], div = divisor(el);
    for (let i = 0, k = 0; i < nb; i++) { const d = cw.slice(k, (k += sl - el + (i < short ? 0 : 1))); const e = rem(d, div); if (i < short) d.push(0); blocks.push(d.concat(e)); }
    const all = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== sl - el || j >= short) all.push(b[i]); });
    // поле
    const n = v * 4 + 17, M = Array.from({ length: n }, () => Array(n).fill(false)), F = Array.from({ length: n }, () => Array(n).fill(false));
    const set = (x, y, d) => { M[y][x] = d; F[y][x] = true; };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4); } };
    finder(3, 3); finder(n - 4, 3); finder(3, n - 4);
    const al = []; if (v > 1) { const c = Math.floor(v / 7) + 2, step = Math.floor((v * 8 + c * 3 + 5) / (c * 4 - 4)) * 2; al.push(6); for (let p = n - 7; al.length < c; p -= step) al.splice(1, 0, p); }
    al.forEach((x, i) => al.forEach((y, j) => { const l = al.length - 1; if ((!i && !j) || (!i && j === l) || (i === l && !j)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
    const format = (mask) => {
      const d = (0 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((d << 10) | r) ^ 0x5412;
      for (let i = 0; i <= 5; i++) set(8, i, bit(b, i)); set(8, 7, bit(b, 6)); set(8, 8, bit(b, 7)); set(7, 8, bit(b, 8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bit(b, i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(b, i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(b, i)); set(8, n - 8, true);
    };
    format(0);
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, bit(b, i)); set(c, a, bit(b, i)); } }
    let i = 0;
    for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = right - j, up = ((right + 1) & 2) === 0, y = up ? n - 1 - k : k; if (!F[y][x] && i < all.length * 8) { M[y][x] = bit(all[i >>> 3], 7 - (i & 7)); i++; } } }
    const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
    const flip = (m) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && MASK[m](x, y) === 0) M[y][x] = !M[y][x]; };
    const score = () => {
      let s = 0, dark = 0;
      for (const t of [0, 1]) for (let a = 0; a < n; a++) { let run = 0, last = null, h = ""; for (let b = 0; b < n; b++) { const c = t ? M[b][a] : M[a][b]; h += c ? 1 : 0; if (c === last) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { run = 1; last = c; } } for (let k = h.indexOf("1011101"); k >= 0; k = h.indexOf("1011101", k + 1)) if (h.slice(Math.max(0, k - 4), k) === "0000" || h.slice(k + 7, k + 11) === "0000") s += 40; }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (M[y][x]) dark++; if (x < n - 1 && y < n - 1 && M[y][x] === M[y][x + 1] && M[y][x] === M[y + 1][x] && M[y][x] === M[y + 1][x + 1]) s += 3; }
      return s + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
    };
    let best = 0, low = Infinity; for (let m = 0; m < 8; m++) { flip(m); format(m); const s = score(); if (s < low) { low = s; best = m; } flip(m); }
    flip(best); format(best);
    return M;
  }
  const svg = (text) => {
    const M = make(text); if (!M) return ""; const n = M.length; let d = "";
    M.forEach((r, y) => r.forEach((c, x) => { if (c) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
    return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR-код ссылки"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#000" d="${d}"/></svg>`;
  };
  svg.make = make;
  return svg;
})();
