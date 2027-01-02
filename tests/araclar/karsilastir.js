// Yayından önce: canlıdaki sürüm ile yeni sürüm aynı sorularla yan yana oynanır, ekranlar karşılaştırılır. "Bu değişiklik neyi bozdu?" sorusunun ölçümü.
// Kullanım: node tests/araclar/karsilastir.js http://localhost:ESKI http://localhost:YENI [360x640]
//   İki sunucu da gez-sunucusu.js'tir (eskisi `git worktree` ile canlıdaki commit'ten açılır; aynı KELIME_LISTESI verilir).
// Çıktı: (1) yalnızca bir sürümde değişen ekranlar, (2) KAYMA: cevap anında yerinden oynayan şık/soru, (3) TAŞMA: kesilen yazı. 2 ve 3'te yeni sürümde fazlası varsa kod 1.
const { chromium } = require('playwright');
const [ESKI, YENI, boy = '360x640'] = process.argv.slice(2);
const SAHNE = {
  'Ana Menü': () => { HomeScreen.go('bugun'); }, 'Atölye': () => { HomeScreen.go('yds'); }, 'Sözlük': () => { HomeScreen.go('kelimeler'); },
  'İstatistik': () => { HomeScreen.go('istatistik'); }, 'Ben': () => { HomeScreen.go('ben'); },
  'Şıklar': () => { YdsTab.play('multiple-choice'); }, 'Şıklar TR→EN': () => { QuizSettings.direction = 'tr-to-en'; launchGame('multiple-choice', { scope: { words: UZUN, all: UZUN } }); if (currentGameInstance.start) currentGameInstance.start(); },
  'Şıklar uzun anlam': () => { QuizSettings.direction = 'en-to-tr'; launchGame('multiple-choice', { scope: { words: UZUN, all: UZUN } }); if (currentGameInstance.start) currentGameInstance.start(); },
  'Boşluk Doldurma': () => { YdsTab.play('fill-blanks'); }, 'Kelime Ağacı': () => { YdsTab.play('matching'); }, 'İnfilak': () => { YdsTab.play('time-attack'); },
  'Hatırlama': () => { launchGame('review-center'); }, 'Hatırlama uzun': () => { launchGame('review-center'); currentGameInstance.destroy(); currentGameInstance = new ReviewCenterGame(UZUN.slice(0, 12)); currentGameInstance.init(); },
  'Quiz': () => { YdsTab.exam('Quiz'); }, 'Deneme': () => { YdsTab.exam('Deneme'); }, 'Paragraf': () => { YdsTab.exam('Paragraf'); },
  'Kelime Kartları': () => { YdsTab.play('flashcards'); }, 'Seviyemi Bul': () => { launchGame('level-test'); }, 'Zorlu Kelimeler': () => { GAMES['difficult-words'] ? launchGame('difficult-words') : YdsTab.playFavs('zorlu'); }, 'Benzeyenler': () => { launchGame('twin-bridge'); },
};
const GRUP = 4;   // sahneler dört sayfaya bölünür: aynı anda çalışır, toplam ~1,5 dk
async function gez(b, kok, w, h) {
  const l = await Promise.all([...Array(GRUP).keys()].map(g => sayfa(b, kok, w, h, g)));
  return { out: Object.assign({}, ...l.map(x => x.out)), hata: l.flatMap(x => x.hata) };
}
async function sayfa(b, kok, w, h, grup) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'reduce' })).newPage(), hata = [], out = {};
  p.on('pageerror', e => hata.push(e.message));
  await p.addInitScript(() => { let s = 7; window.__tohum = (n) => { s = n; }; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; });
  await p.route(u => u.pathname.startsWith('/api/'), t => t.request().method() === 'POST' ? t.abort() : t.continue());   // sayfalar aynı hesapta: birbirinin ilerlemesini değiştirmesin
  await p.goto(kok + '/?ekran=bugun');
  await p.waitForFunction(() => window.YdsTab && YdsTab.ready && AuthStore.wordState === 'hazir' && YdsTab.all.length > 50, null, { timeout: 60000 });
  await p.evaluate(async () => {
    const T = YdsTab, D = T.dayWords(1); T.build();
    D.slice(0, 40).forEach((w, i) => { WordStore.recordSuccess(w.id, 'multiple-choice', 'recognition'); T.decide(w, 'o'); if (i % 5 === 0) WordStore.recordMistake(w.id, 'multiple-choice', 'recognition'); });
    const t = Date.now() - 6e4; D.slice(0, 30).forEach((w, i) => { const r = WordProgress.map.get(WordProgress.key(w)); if (r) r.due = t + i; });   // hepsi sırayla: an an okunan saat Hatırlama'nın sırasını oynatıyordu
    window.UZUN = T.all.slice().sort((a, b) => b.tr.length - a.tr.length || (a.en < b.en ? -1 : 1)).slice(0, 40);
    ['Quiz', 'Deneme', 'Paragraf', 'multiple-choice', 'fill-blanks', 'matching', 'time-attack', 'flashcards', 'review-center'].forEach(x => T.Store.set('s:bilgi:' + x, 1));
    await document.fonts.ready; await SentenceBank.load();
  });
  const bak = () => p.evaluate(() => {
    const kok = document.querySelector('dialog[open]') || (currentGameInstance && document.getElementById('game-stage')) || document.body, L = [], tas = [];
    for (const e of kok.querySelectorAll('h1,h2,h3,p,button,span,b,small,li,a')) {
      if (e.closest('.mq-sr,[aria-hidden=true],svg') || !e.checkVisibility({ visibilityProperty: true })) continue;
      const own = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()), r = e.getBoundingClientRect(); if (!r.width || (!own && e.tagName !== 'BUTTON') || r.top > innerHeight * 3) continue;
      L.push(`${e.tagName} ${e.textContent.replace(/\s+/g, ' ').trim().slice(0, 60)} @${[r.left, r.top, r.width, r.height].map(Math.round).join()}`);
      if (own && (r.left < -1 || r.right > innerWidth + 1 || (/hidden|clip/.test(getComputedStyle(e).overflow) && e.scrollWidth > e.clientWidth + 1))) tas.push(e.textContent.trim().slice(0, 40));
    }
    return { L, tas };
  });
  let n = 0;
  for (const [ad, ac] of Object.entries(SAHNE)) {
    if (n++ % GRUP !== grup) continue;
    if (process.env.SAHNE && !process.env.SAHNE.split(',').includes(ad)) continue;   // tek sahneyi yinelemek için: SAHNE='Hatırlama'
    const k = out[ad] = { kare: [], kayma: [], tasma: new Set() };
    try {
      await p.evaluate(() => { if (currentGameInstance) closeGame(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); }); await p.waitForTimeout(250);
      await p.evaluate(`__tohum(${100 + n}); (${ac})()`); await p.waitForTimeout(900);
      const git = () => p.evaluate(() => { const g = document.querySelector('dialog[open] [data-yds=intro], .mq-main:not([disabled]), #rv-start, #quiz-start, #ta-start, #lt-start, #fc-start, #diff-main-btn') || (document.querySelector('#fc-turn-btn') && [...document.querySelectorAll('#wk button')].filter(e => /Sonraki|Sıradaki/.test(e.getAttribute('aria-label') || ''))[0]); if (document.getElementById('fc-turn-btn')) document.getElementById('fc-turn-btn').click(); if (g && !document.querySelector('.mq-opt:not([disabled])')) { g.click(); return true; } return false; });
      for (let i = 0; i < 7; i++) {
        const o = await bak(); k.kare.push(o.L); o.tas.forEach(t => k.tasma.add(t));
        const kay = await p.evaluate((i) => {
          const s = [...document.querySelectorAll('#game-stage .mq-opt, #game-stage [data-opt]')].filter(e => e.checkVisibility()); if (!s.length) return null;
          const izle = [...s, ...document.querySelectorAll('#game-stage .mq-word, #game-stage .mc-env, #game-stage .qz-kart')], yer = izle.map(e => e.getBoundingClientRect().top), yazi = s.map(e => e.textContent).join();
          s[i % s.length].click();
          return new Promise(r => setTimeout(() => { const d = izle.map((e, j) => e.isConnected && e.checkVisibility() ? Math.abs(e.getBoundingClientRect().top - yer[j]) : 0); r([Math.round(Math.max(...d)), yazi.slice(0, 50)]); }, 160));
        }, i);
        if (kay) { if (kay[0] > 3) k.kayma.push(kay); await p.waitForTimeout(120); const c = await bak(); k.kare.push(c.L); c.tas.forEach(t => k.tasma.add(t)); await p.waitForTimeout(1200); if (await git()) await p.waitForTimeout(600); }
        else if (await git()) await p.waitForTimeout(1300);
        else break;
      }
    } catch (e) { k.hata = e.message.split('\n')[0]; }
  }
  await p.context().close(); return { out, hata };
}
(async () => {
  const b = await chromium.launch(); let kotu = 0;
  await Promise.all(boy.split(',').map(async x => {
    const [w, h] = x.split('x').map(Number), [e, y] = await Promise.all([gez(b, ESKI, w, h), gez(b, YENI, w, h)]), R = [`== ${x}`];
    if (y.hata.length) { kotu++; R.push('SAYFA HATASI ' + [...new Set(y.hata)].join(' | ')); }
    for (const ad of Object.keys(SAHNE)) {
      const E = e.out[ad], Y = y.out[ad], fark = []; if (!E || !Y) continue;
      Y.kare.forEach((k, i) => { const a = E.kare[i] || []; const eks = a.filter(s => !k.includes(s)), art = k.filter(s => !a.includes(s)); if (eks.length + art.length) fark.push([i, eks.slice(0, 3), art.slice(0, 3)]); });
      if (E.kare.length !== Y.kare.length) fark.push([`kare ${E.kare.length} → ${Y.kare.length}`, [], []]);
      const tas = [...Y.tasma].filter(t => !E.tasma.has(t)); if (Y.kayma.length > E.kayma.length || tas.length || (Y.hata && !E.hata)) kotu++;
      R.push(`${fark.length ? 'FARKLI' : 'AYNI  '} ${ad} (${Y.kare.length} kare) kayma ${E.kayma.length} → ${Y.kayma.length}, taşma ${E.tasma.size} → ${Y.tasma.size}${Y.hata ? ' HATA ' + Y.hata : ''}${E.hata ? ' (eskide hata ' + E.hata + ')' : ''}`);
      if (Y.kayma.length || E.kayma.length) R.push('   kayan (yeni | eski): ' + JSON.stringify(Y.kayma.slice(0, 3)) + ' | ' + JSON.stringify(E.kayma.slice(0, 3))); if (tas.length) R.push('   taşan: ' + tas.slice(0, 3).join(' | '));
      if (fark.length) R.push('   ' + JSON.stringify(fark[0]).slice(0, 600));
    }
    console.log(R.join('\n'));
  }));
  await b.close(); process.exit(kotu ? 1 : 0);
})();
