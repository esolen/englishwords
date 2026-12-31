// Fotoğraftaki tabloyu bulur ve hücreleri okunacak hâle getirir. Saf hesap: DOM yok, ağ yok, dosya yok.
// Ayrı iş parçacığında çalışır (yds/foto.js); fotoğraf cihazdan çıkmaz.
(function (root) {
'use strict';

// Her noktanın çevresinin (2r+1 kare) ortalaması: sütun toplamları satır satır kayar, süre r'ye bağlı değildir
function blur(g, W, H, r) {
  const out = new Float32Array(W * H), col = new Float64Array(W);
  for (let y = 0; y < Math.min(r, H); y++) for (let x = 0, i = y * W; x < W; x++, i++) col[x] += g[i];
  for (let y = 0; y < H; y++) {
    if (y + r < H) for (let x = 0, i = (y + r) * W; x < W; x++, i++) col[x] += g[i];
    if (y - r - 1 >= 0) for (let x = 0, i = (y - r - 1) * W; x < W; x++, i++) col[x] -= g[i];
    const h = Math.min(H, y + r + 1) - Math.max(0, y - r); let sum = 0;
    for (let x = 0; x < Math.min(r, W); x++) sum += col[x];
    for (let x = 0, i = y * W; x < W; x++, i++) {
      if (x + r < W) sum += col[x + r];
      if (x - r - 1 >= 0) sum -= col[x - r - 1];
      out[i] = sum / (h * (Math.min(W, x + r + 1) - Math.max(0, x - r)));
    }
  }
  return out;
}

// Çevresinden koyu olan noktalar (gölgeli ve eğik fotoğrafta da çalışır)
function dark(g, W, H, r, gap) {
  const b = blur(g, W, H, 1), m = blur(b, W, H, r), out = new Uint8Array(W * H);
  for (let i = 0; i < out.length; i++) out[i] = b[i] < m[i] - gap ? 1 : 0;
  return out;
}
// Yalnızca kesintisiz en az n nokta süren çizgiler kalır
function runs(b, W, H, n, down) {
  const out = new Uint8Array(W * H), A = down ? W : H, B = down ? H : W, step = down ? W : 1;
  for (let a = 0; a < A; a++) {
    const base = down ? a : a * W;
    for (let i = 0, from = -1; i <= B; i++) {
      if (i < B && b[base + i * step]) { if (from < 0) from = i; } else if (from >= 0) { if (i - from >= n) for (let k = from; k < i; k++) out[base + k * step] = 1; from = -1; }
    }
  }
  return out;
}
function grow(b, W, H, rx, ry) {
  const pass = (src, A, B, base, step, r) => {
    const out = new Uint8Array(W * H);
    for (let a = 0; a < A; a++) {
      const o = a * base; let n = 0;
      for (let i = 0; i < Math.min(r, B); i++) n += src[o + i * step];
      for (let i = 0; i < B; i++) { if (i + r < B) n += src[o + (i + r) * step]; if (i - r - 1 >= 0) n -= src[o + (i - r - 1) * step]; out[o + i * step] = n > 0 ? 1 : 0; }
    }
    return out;
  };
  return pass(pass(b, H, W, W, 1, rx), W, H, 1, W, ry);
}
// Bağlı bölgeler: { label, list: [{ x, y, w, h, a }] } (label 1'den başlar)
function regions(b, W, H) {
  const lab = new Int32Array(W * H), up = [0];
  const find = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    if (!b[i]) continue;
    const l = x ? lab[i - 1] : 0, t = y ? lab[i - W] : 0;
    if (l && t) { const p = find(l), q = find(t); lab[i] = Math.min(p, q); if (p !== q) up[Math.max(p, q)] = Math.min(p, q); }
    else if (l || t) lab[i] = l || t;
    else { lab[i] = up.length; up.push(up.length); }
  }
  const id = new Int32Array(up.length), list = [];
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    if (!lab[i]) continue;
    const r = find(lab[i]);
    if (!id[r]) { id[r] = list.length + 1; list.push({ x, y, x1: x, y1: y, a: 0 }); }
    const o = list[id[r] - 1]; lab[i] = id[r];
    if (x < o.x) o.x = x; if (x > o.x1) o.x1 = x; o.y1 = y; o.a++;
  }
  list.forEach(o => { o.w = o.x1 - o.x + 1; o.h = o.y1 - o.y + 1; });
  return { label: lab, list };
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

// Çizgili tabloların hücreleri: [{ x, y, w, h }]
function findCells(g, W, H) {
  const u = Math.max(W, H) / 3000, n = (v) => Math.max(3, Math.round(v * u)), b = dark(g, W, H, n(20), 7);
  const lines = (down) => {
    const L = down ? grow(runs(b, W, H, n(30), true), W, H, n(2), n(12)) : grow(runs(b, W, H, n(45), false), W, H, n(30), n(2));
    const r = regions(L, W, H), keep = r.list.map(o => (down ? o.h > n(150) : o.w > W * .1));   // harf gövdeleri çizgi sayılmasın
    for (let i = 0; i < L.length; i++) if (L[i] && !keep[r.label[i] - 1]) L[i] = 0;
    return L;
  };
  const a = lines(false), v = lines(true), free = new Uint8Array(W * H);
  for (let i = 0; i < free.length; i++) free[i] = a[i] || v[i] ? 0 : 1;
  return regions(free, W, H).list.filter(o => o.w > W * .04 && o.w < W * .85 && o.h > n(26) && o.h < H * .25 && o.a > .6 * o.w * o.h && o.x > 0 && o.y > 0 && o.x1 < W - 1 && o.y1 < H - 1)
    .map(({ x, y, w, h }) => ({ x, y, w, h }));
}

// Hücreler → tablolar: [{ cols: sütun sayısı, rows: [[hücre, hücre, …], …] }]. Bulunamayan hücre (null yerine) komşularından tahmin edilir (guess)
function tables(cells, W, H) {
  const mh = median(cells.map(c => c.h)), up = cells.map((_, i) => i), find = (i) => (up[i] === i ? i : (up[i] = find(up[i]))), join = (i, j) => { up[find(i)] = find(j); };
  const over = (a, b, k, l) => Math.min(a[k] + a[l], b[k] + b[l]) - Math.max(a[k], b[k]);
  cells.forEach((a, i) => cells.forEach((b, j) => {
    if (i === j) return;
    const gx = b.x - (a.x + a.w), gy = b.y - (a.y + a.h);
    if (gx > -a.w * .1 && gx < W * .012 && over(a, b, 'y', 'h') > .5 * Math.min(a.h, b.h)) join(i, j);
    if (gy > -a.h * .4 && gy < mh * 2.4 && over(a, b, 'x', 'w') > .75 * Math.max(a.w, b.w)) join(i, j);
  }));
  const sets = new Map();
  cells.forEach((c, i) => { const k = find(i); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(c); });
  const out = [];
  sets.forEach(set => {
    if (set.length < 4) return;
    // Sütunlar: sol kenarı birbirine yakın hücreler (eğik fotoğrafta kenar yavaşça kayar)
    const cols = [];
    [...set].sort((a, b) => a.x - b.x).forEach(c => { const l = cols[cols.length - 1]; if (l && c.x - l[l.length - 1].x < W * .03 && c.x - l[0].x < W * .08) l.push(c); else cols.push([c]); });
    const real = cols.filter(c => c.length >= Math.max(2, set.length / cols.length * .3)).map(c => c.sort((a, b) => a.y - b.y));
    if (!real.length) return;
    // Satırlar en dolu sütundan kurulur; ötekiler orta hizasına göre yerleşir
    const mid = (c) => c.y + c.h / 2, rows = [], base = real.reduce((a, b) => (b.length > a.length ? b : a));
    const shift = real.map(c => median(c.map(o => { const m = base.reduce((a, b) => (Math.abs(mid(b) - mid(o)) < Math.abs(mid(a) - mid(o)) ? b : a)); return mid(o) - mid(m); })));
    base.forEach(c => rows.push({ y: mid(c), h: c.h, c: [] }));
    real.forEach((col, k) => col.forEach(c => {
      const y = mid(c) - shift[k];
      let r = rows.filter(o => !o.c[k]).reduce((a, b) => (!a || Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a), null);
      if (!r || Math.abs(r.y - y) > Math.max(r.h, c.h) * .5) { r = { y, h: c.h, c: [] }; rows.push(r); }
      r.c[k] = c;
    }));
    rows.sort((a, b) => a.y - b.y);
    // İki satırın arası boş kaldıysa oradaki satır hiç bulunamamıştır
    for (let i = rows.length - 1; i > 0; i--) {
      const a = rows[i - 1], b = rows[i], room = (b.y - b.h / 2) - (a.y + a.h / 2), k = Math.round(room / mh);
      if (room > mh * .7 && k <= 3) for (let j = Math.max(1, k); j > 0; j--) rows.splice(i, 0, { y: a.y + a.h / 2 + room * (j - .5) / Math.max(1, k), h: room / Math.max(1, k) * .92, c: [], guess: true });
    }
    rows.forEach((r, i) => real.forEach((col, k) => {
      if (r.c[k]) return;
      const near = rows.map((o, j) => [Math.abs(j - i), o.c[k]]).filter(x => x[1] && !x[1].guess).sort((p, q) => p[0] - q[0]).slice(0, 2).map(x => x[1]);
      const x = near.reduce((s, c) => s + c.x, 0) / near.length, w = median(near.map(c => c.w)), any = r.c.find(c => c && !c.guess), h = any ? any.h : r.h;
      r.c[k] = { x: Math.round(x), y: Math.round(r.y + shift[k] - h / 2), w: Math.round(w), h: Math.round(h), guess: true };
    }));
    out.push({ cols: real.length, y: rows[0].y, x: real[0][0].x, rows: rows.map(r => r.c) });
  });
  // Okuma sırası: yan yana duran tabloların önce soldaki
  return out.sort((a, b) => (Math.abs(a.y - b.y) < H * .05 ? a.x - b.x : a.y - b.y));
}

// Hücrenin yazısı: ekran izi ve gölge atılır, boş yerler kırpılır. { w, h, d } (d: gri), yazı yoksa null
function clean(g, W, H, c) {
  const u = Math.max(W, H) / 3000, m = Math.round(6 * u), x0 = Math.max(0, c.x + m), y0 = Math.max(0, c.y + Math.round(3 * u)), w = Math.min(W, c.x + c.w - m) - x0, h = Math.min(H, c.y + c.h - Math.round(3 * u)) - y0;
  if (w < 12 || h < 12) return null;
  const s0 = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s0[y * w + x] = g[(y0 + y) * W + x0 + x];
  const s = blur(blur(s0, w, h, 1), w, h, 1), hist = new Uint32Array(256);
  for (const v of s) hist[Math.max(0, Math.min(255, Math.round(v)))]++;
  let bg = 0; for (let n = 0; bg < 256 && (n += hist[bg]) < s.length / 2; bg++);
  const d = s.map(v => Math.max(0, bg - v)), sorted = new Uint32Array(257); let ink = 0;
  d.forEach(v => sorted[Math.min(256, Math.round(v))]++);
  for (let n = 0, i = 256; i >= 0; i--) { n += sorted[i]; if (n > d.length * .007) { ink = i; break; } }
  if (ink < 14) return null;                                       // düz zemin: yazı yok
  const b = new Uint8Array(w * h);
  for (let i = 0; i < b.length; i++) b[i] = d[i] > ink * .5 ? 1 : 0;
  let a = null;
  regions(grow(b, w, h, Math.max(1, Math.round(7 * u)), Math.max(1, Math.round(2 * u))), w, h).list.forEach(o => {
    if (o.h < 9 * u && o.w > 60 * u || (o.y <= 1 || o.y1 >= h - 2) && o.h < 14 * u || o.w < 10 * u || o.h < 8 * u || (o.x <= 1 || o.x1 >= w - 2) && o.w < 20 * u && o.h > h * .7) return;   // çizgi artığı
    a = a ? [Math.min(a[0], o.x), Math.min(a[1], o.y), Math.max(a[2], o.x1), Math.max(a[3], o.y1)] : [o.x, o.y, o.x1, o.y1];
  });
  if (!a) return null;
  const p = Math.round(4 * u) + 1, ax = Math.max(0, a[0] - p), ay = Math.max(0, a[1] - p), aw = Math.min(w - 1, a[2] + p) - ax + 1, ah = Math.min(h - 1, a[3] + p) - ay + 1, pad = 24, out = new Uint8Array((aw + 2 * pad) * (ah + 2 * pad)).fill(255);
  for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) out[(y + pad) * (aw + 2 * pad) + x + pad] = 255 - Math.min(235, d[(ay + y) * w + ax + x] / ink * 235);
  return { w: aw + 2 * pad, h: ah + 2 * pad, d: out };
}

// Düz metin için: gölge ve ekran izi giderilmiş sayfa
function flat(g, W, H) {
  const u = Math.max(W, H) / 3000, bg = blur(g, W, H, Math.round(45 * u)), s = blur(g, W, H, 1), out = new Uint8Array(W * H);
  for (let i = 0; i < out.length; i++) {
    // Koyu zeminde açık yazı da olabilir: çevresinden farkı alınır
    out[i] = Math.max(0, Math.min(255, s[i] / Math.max(24, bg[i]) * 225));
  }
  return out;
}
function gray(rgba) { const g = new Uint8Array(rgba.length >> 2); for (let i = 0, k = 0; k < g.length; i += 4, k++) g[k] = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8; return g; }

// Sayfanın duruşu, küçük bir kopyada: { skew: kaç derece eğik, box: yazının durduğu yer (0-1 arası [sol, üst, sağ, alt]) ya da null }
function pose(g, W, H) {
  const k = Math.max(1, Math.round(Math.max(W, H) / 900)), w = Math.floor(W / k), h = Math.floor(H / k), s = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let n = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) n += g[(y * k + j) * W + x * k + i]; s[y * w + x] = n / (k * k); }
  const m = blur(s, w, h, 9), xs = [], ys = [], T = 24, tw = Math.ceil(w / T), th = Math.ceil(h / T), tile = new Float32Array(tw * th);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (s[i] < m[i] - 14) { xs.push(x); ys.push(y); tile[Math.floor(y / T) * tw + Math.floor(x / T)]++; }
  if (xs.length < 400) return { skew: 0, box: null };
  // Satırlar ve çizgiler yatayken noktalar aynı sıralarda toplanır: en çok toplandığı açı sayfanın eğimidir
  const score = (deg) => { const t = Math.tan(deg * Math.PI / 180), n = new Float64Array(h + 2 * w + 2); for (let i = 0; i < xs.length; i++) n[Math.round(ys[i] - xs[i] * t) + w]++; let q = 0; for (const v of n) q += v * v; return q; };
  let best = 0, top = score(0); const flat = top;
  for (let a = -15; a <= 15; a++) { const q = score(a); if (q > top) { top = q; best = a; } }
  for (let a = best - .75, e = best + .75; a <= e; a += .25) { const q = score(a); if (q > top) { top = q; best = a; } }
  // Yazılı karelerin durduğu yer (yan yana duran sütunların hepsi; tek tük lekeler değil)
  const on = new Uint8Array(tw * th).map((_, i) => (tile[i] > T * T * .04 ? 1 : 0)), r = regions(grow(on, tw, th, 1, 1), tw, th).list.sort((a, b) => b.a - a.a).filter((x, i, l) => x.a >= l[0].a * .1).reduce((a, b) => (a ? { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) } : b), null);
  return { skew: top > flat * 1.2 ? best : 0, box: r ? [r.x / tw, r.y / th, (r.x1 + 1) / tw, (r.y1 + 1) / th] : null };
}

// Fotoğrafın tamamı → { tables: [{ rows: [[{ cell, img }]] }], page, skew, box }
function look(rgba, W, H, whole) {
  let g = gray(rgba);
  const m = median(Array.from({ length: 4000 }, (_, i) => g[Math.floor(i * g.length / 4000)]));
  if (m < 95) g = g.map(v => 255 - v);                              // koyu ekran: açık zemine çevrilir
  const t = tables(findCells(g, W, H), W, H).map(o => ({ cols: o.cols, rows: o.rows.map(r => r.map(c => ({ cell: c, img: clean(g, W, H, c) }))) }));
  return { ...pose(g, W, H), tables: t, page: t.length && !whole ? null : flat(g, W, H) };   // sayfanın tamamı yalnızca tablo yokken okunur
}

const api = { look, pose, findCells, tables, clean, flat, gray };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) root.onmessage = (e) => {
  try { const r = look(new Uint8ClampedArray(e.data.data), e.data.w, e.data.h, e.data.whole), buf = r.page ? [r.page.buffer] : []; r.tables.forEach(t => t.rows.forEach(x => x.forEach(c => c.img && buf.push(c.img.d.buffer)))); root.postMessage(r, buf); } catch (err) { root.postMessage({ error: String(err && err.message || err) }); }
};
else root.FotoGoz = api;
})(typeof self !== 'undefined' ? self : globalThis);
