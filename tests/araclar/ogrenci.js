// Öğrenci telefonu: bir ajanın uygulamayı gerçek bir kullanıcı gibi, GÖREREK ve dokunarak kullanması için.
// Önce:  OGRENCI=1 [KELIME_LISTESI=/yol/liste.json] node tests/araclar/gez-sunucusu.js
// Sonra: node tests/araclar/ogrenci.js            (ADRES, KAPI, CIKTI, GENISLIK, YUKSEKLIK, YAZI ile değişir; YAZI=130: telefonda yazı boyu %130)
// Komut: curl -s localhost:12390 -d '{"dokun":"Başla"}'   → ekrandaki yazı, düğmeler, ekran görüntüsünün yolu
//   {"bak":1}  {"dokun":"yazı"}  {"dokunNo":3}  {"xy":[200,400]}  {"yaz":["#kutu","metin"]}  {"tus":"Enter"}  {"kaydir":400}
//   {"geri":1}  {"bekle":1500}  {"gun":1} (takvimi ileri alır, sayfayı yeniler)  {"yenile":1}  {"olc":".secici"} (boy, yazı boyu)
//   {"hazirGun":[40,300]} (düzeyi ve planı seçilmiş hesapta takvimi 40. güne alır, 1-39. günleri çalışılmış yapar, 300 kelimenin tekrarı bekler)
//   {"internet":0} (keser; 1 = açar)
//   {"boy":[360,640]}  Birden çok adım: {"adimlar":[{...},{...}]}
// Yalnızca localhost açılır; canlı siteye ASLA bağlanmaz.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ADRES = process.env.ADRES || 'http://localhost:12300/', KAPI = +(process.env.KAPI || 12390);
if (!/^(localhost|127\.0\.0\.1)$/.test(new URL(ADRES).hostname)) { console.error('Yalnızca yerel sunucu.'); process.exit(1); }
const CIKTI = process.env.CIKTI || path.join(__dirname, '../.cikti/ogrenci');
fs.mkdirSync(CIKTI, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: +(process.env.GENISLIK || 390), height: +(process.env.YUKSEKLIK || 760) }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
  await c.addInitScript(() => {
    const D = Date, kay = () => Number(localStorage.getItem('__gun') || 0) * 86400000;
    const F = function (...a) { return new.target ? (a.length ? new D(...a) : new D(D.now() + kay())) : new D(D.now() + kay()).toString(); };
    F.prototype = D.prototype; F.UTC = D.UTC; F.parse = D.parse; F.now = () => D.now() + kay(); window.Date = F;
  });
  if (process.env.YAZI) await c.addInitScript((y) => { const s = new CSSStyleSheet(); s.replaceSync(`:root{font-size:${y}% !important}`); document.adoptedStyleSheets = [s]; }, +process.env.YAZI);
  const p = await c.newPage(), hatalar = [];
  p.setDefaultTimeout(4000);
  p.on('pageerror', e => hatalar.push('HATA ' + e.message)); p.on('console', m => { if (m.type() === 'error') hatalar.push(m.text().slice(0, 200)); });
  await p.goto(ADRES);
  let n = 0;
  const SEC = 'button, a[href], input, select, summary, [role=button], [role=tab], label';
  const liste = () => p.evaluate((SEC) => {
    document.querySelectorAll('[data-ogr]').forEach(e => e.removeAttribute('data-ogr'));
    const ust = (e) => { const r = e.getBoundingClientRect(), x = Math.min(innerWidth - 1, Math.max(0, r.x + r.width / 2)), y = r.y + r.height / 2; if (r.width < 2 || y < 0 || y > innerHeight) return false; const t = document.elementFromPoint(x, y); return !!t && (e.contains(t) || t.contains(e)); };
    let i = 0;
    return [...document.querySelectorAll(SEC)].filter(ust).map(e => { e.dataset.ogr = ++i; const r = e.getBoundingClientRect(); return `${i}. ${(e.innerText || e.getAttribute('aria-label') || e.placeholder || e.id || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 90)}${e.id ? ' #' + e.id : ''} [${Math.round(r.width)}x${Math.round(r.height)}]${e.disabled ? ' KAPALI' : ''}`; });
  }, SEC);
  const yazi = () => p.evaluate(() => {
    const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t; (t = w.nextNode());) { const s = t.textContent.trim(), e = t.parentElement; if (!s || /^(SCRIPT|STYLE)$/.test(e.tagName)) continue; const g = document.createRange(); g.selectNodeContents(t); const r = g.getBoundingClientRect(); if (r.width < 2 || r.bottom < 0 || r.top > innerHeight || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; const k = document.elementFromPoint(r.x + r.width / 2, Math.min(innerHeight - 1, Math.max(0, r.y + r.height / 2))); if (k && !(k.contains(e) || e.contains(k))) continue; out.push(`${s} {${Math.round(parseFloat(getComputedStyle(e).fontSize))}}`); }
    return out.join(' | ').slice(0, 3000);
  });
  const adim = async (k) => {
    if (k.boy) await p.setViewportSize({ width: k.boy[0], height: k.boy[1] });
    if (k.internet !== undefined) await c.setOffline(!Number(k.internet));
    if (k.yaz) await p.fill(k.yaz[0], k.yaz[1]);
    if (k.dokun) { const l = p.locator(SEC).filter({ hasText: k.dokun }).filter({ visible: true }); const tam = p.getByRole('button', { name: k.dokun, exact: true }).filter({ visible: true }); const e = ((await tam.count()) ? tam : l).first(); await e.tap({ timeout: 5000 }).catch(async h => { const r = await e.boundingBox({ timeout: 2000 }); if (!r) throw h; await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); console.log('dokun: ortasına basıldı:', k.dokun); }); }
    if (k.dokunNo) await p.locator(`[data-ogr="${k.dokunNo}"]`).tap();
    if (k.xy) await p.touchscreen.tap(...k.xy);
    if (k.tus) await p.keyboard.press(k.tus);
    if (k.kaydir) { await p.mouse.move(195, 400); await p.mouse.wheel(0, k.kaydir); }
    if (k.geri) await p.goBack().catch(() => 0);
    if (k.yenile) await p.reload();
    if (k.hazirGun) return p.evaluate(HAZIR, k.hazirGun).then(async o => { await p.reload(); await p.waitForTimeout(1500); return o; });
    if (k.gun) { await p.evaluate(g => localStorage.setItem('__gun', Number(localStorage.getItem('__gun') || 0) + g), k.gun); await p.reload(); }
    await p.waitForTimeout(k.bekle || 700);
    if (k.olc) return p.evaluate(s => [...document.querySelectorAll(s)].slice(0, 20).map(e => { const r = e.getBoundingClientRect(), y = getComputedStyle(e); return { yazi: e.textContent.trim().slice(0, 50), en: Math.round(r.width), boy: Math.round(r.height), ust: Math.round(r.y), punto: y.fontSize, renk: y.color }; }), k.olc);
  };
  // Sayfanın içinde çalışır; kayıtlar sunucuya uygulamanın uçlarından gider
  const HAZIR = async ([no, bekleyen]) => {
    const T = YdsTab, G = 86400000, now = Date.now() + (no - 1) * G, dun = now - G;
    if (!T.ready || no < 2 || no > T.packs.length) throw new Error('hazirGun: önce düzey ve plan seçilmeli; gün en az 2, en çok ' + T.packs.length);
    const kelimeler = [...new Set(Array.from({ length: no - 1 }, (_, i) => T.dayWords(i + 1).map(w => WordProgress.key(w))).flat())], aralik = [0, 1, 3, 7, 21];
    const ilerleme = kelimeler.map((word, i) => {
      const stage = 1 + Math.min(3, Math.floor(i * 7919 % 100 / 30)), gec = i * 7919 % kelimeler.length < bekleyen, ara = aralik[stage];
      return { word, stage, interval: ara, due: gec ? now - 3600000 : now + G * (1 + i % 7), streak: 2, lapses: 0, correct: stage + 1, wrong: 0, seen: gec ? now - G * (ara + 1) : dun, advDay: WordProgress.today(dun), base: 0, bad: false };
    });
    const karar = kelimeler.map(k => ['w:' + k, 'o', dun]);
    for (let g = 1; g < no; g++) karar.push(['s:bitti:' + T.id(g), 1, dun], ['s:kilit:' + T.id(g), 1, dun]);
    for (let b = 1; b * 10 < no; b++) karar.push(['s:bolumsonu:' + b, 1, dun]);
    karar.push(['s:gun', no, dun]);
    const yolla = async (liste, boy, govde) => { for (let i = 0; i < liste.length; i += boy) { const r = await apiFetch('/api/words', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde(liste.slice(i, i + boy))) }); if (!r.ok) throw new Error('hazirGun: sunucu ' + r.status + ' ' + (await r.text()).slice(0, 120)); } };
    await yolla(ilerleme, 300, items => ({ action: 'progress', items, days: [] }));
    await yolla(karar, 400, items => ({ action: 'yds', items }));
    localStorage.setItem('__gun', Number(localStorage.getItem('__gun') || 0) + no - 1);
    return { gun: no, calisilmis: kelimeler.length, bekleyen: Math.min(bekleyen, kelimeler.length) };
  };
  http.createServer((q, r) => {
    let raw = ''; q.on('data', d => { raw += d; }); q.on('end', async () => {
      const cevap = {};
      try { const k = JSON.parse(raw || '{}'); for (const a of k.adimlar || [k]) { const o = await adim(a); if (o) cevap.olcum = o; } } catch (e) { cevap.sorun = String(e.message).split('\n')[0]; }
      try { const f = path.join(CIKTI, String(++n).padStart(4, '0') + '.png'); await p.screenshot({ path: f }); Object.assign(cevap, { goruntu: f, yazi: await yazi(), dugmeler: await liste() }); } catch (e) { cevap.sorun = String(e.message).split('\n')[0]; }
      if (hatalar.length) cevap.hatalar = hatalar.splice(0);
      r.setHeader('Content-Type', 'application/json; charset=utf-8'); r.end(JSON.stringify(cevap, null, 1) + '\n');
    });
  }).listen(KAPI, '127.0.0.1', () => console.log('HAZIR ' + KAPI));
})();
