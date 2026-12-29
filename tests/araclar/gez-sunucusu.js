// Uygulamayı GÖREREK incelemek için deneme sunucusu: kendi geçici veritabanı, uydurma kelimeler, girişi yapılmış hesap.
// Kullanım: node tests/araclar/gez-sunucusu.js   (tests/ içinde npm ci ve yerel PostgreSQL gerekir; bkz. AGENTS.md "Test / doğrulama")
//   http://localhost:12300/?ekran=bugun        bugun (Ana Menü) | yds (Atölye) | kelimeler | istatistik | ben
//   http://localhost:12300/?ekran=oyun:flashcards   bir oyunu açar (kimlikler: app.js GAMES)
//   http://localhost:12300/?ekran=giris        giriş ekranı (oturumsuz)
// OGRENCI=1: oturum açılmaz, yeni üyeye çalışma düzeni sorulur (üyelikten başlayarak denemek için; bkz. ogrenci.js).
// KELIME_LISTESI=/yol/liste.json: uydurma kelimeler yerine bu yds-1 listesi kütüphane olur. Dosya repoya KONMAZ.
// Canlı siteye ve canlı veritabanına ASLA bağlanmaz. Kapatınca (Ctrl+C) geçici veritabanı silinir.
const http = require('http'), path = require('path'), { spawn, execFileSync } = require('child_process');
const HOST = process.env.PGHOST || '/tmp', PGPORT = process.env.PGPORT || '5433', USER = process.env.PGUSER || 'postgres';
if (!/^(\/|localhost$|127\.0\.0\.1$)/.test(HOST)) { console.error('Yalnızca yerel veritabanı kullanılabilir: ' + HOST); process.exit(1); }
const KAPI = +(process.env.PORT || 12300), IC = KAPI + 1, DB = 'ewgez_' + KAPI, ROOT = 'http://localhost:' + IC;
require('fs').mkdirSync(path.join(__dirname, '../.cikti'), { recursive: true });   // sunucu.js e-postaları buraya yazar
const env = { ...process.env, PGHOST: HOST, PGPORT, PGUSER: USER };
const sql = (q) => execFileSync('psql', ['-d', 'postgres', '-qc', q], { env, stdio: ['ignore', 'ignore', 'pipe'] });
sql(`DROP DATABASE IF EXISTS ${DB}`); sql(`CREATE DATABASE ${DB}`);
const pw = process.env.PGPASSWORD ? ':' + process.env.PGPASSWORD : '';
const ic = spawn(process.execPath, [path.join(__dirname, '../sunucu.js')], { stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...env, PORT: String(IC), ADMIN_USERNAME: 'yonetici', DATABASE_URL: `postgres://${USER}${pw}@localhost:${PGPORT}/${DB}?host=${HOST}` } });
let bitti = false;
const kapat = (kod = 0) => { if (bitti) return; bitti = true; ic.once('exit', sil); ic.kill() || sil(); function sil() { try { sql(`DROP DATABASE IF EXISTS ${DB}`); } catch (e) { /* kapanırken */ } process.exit(kod); } };
process.on('SIGINT', () => kapat()); process.on('SIGTERM', () => kapat());

const post = async (yol, veri, token = '') => (await fetch(ROOT + '/api/' + yol, { method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(veri) })).json();

(async () => {
  for (let i = 0; ; i++) { try { await fetch(ROOT + '/'); break; } catch (e) { if (i > 60) { console.error('Sunucu açılmadı'); return kapat(1); } await new Promise(r => setTimeout(r, 250)); } }
  await post('auth/register', { username: 'yonetici', password: 'Yonetim2026', email: 'y@example.com' });
  const y = await post('auth/login', { username: 'yonetici', password: 'Yonetim2026' });
  const liste = process.env.KELIME_LISTESI ? JSON.parse(require('fs').readFileSync(process.env.KELIME_LISTESI, 'utf8')).words : null;
  if (liste) {
    await post('admin', { action: 'yds_list', step: 'start' }, y.token);
    for (let i = 0; i < liste.length; i += 500) await post('admin', { action: 'yds_list', step: 'add', from: i, words: liste.slice(i, i + 500) }, y.token);
    await post('admin', { action: 'yds_list', step: 'finish', total: liste.length }, y.token);
    const r = await post('admin', { action: 'yds_list', step: 'replace', total: liste.length }, y.token);
    console.log('liste', JSON.stringify(r).slice(0, 200));
  }
  if (process.env.OGRENCI) {
    await fetch(ROOT + '/__karsilama?v=1');
    http.createServer((req, res) => {
      if (req.url.startsWith('/sw.js')) { res.statusCode = 404; return res.end(); }
      const p = http.request(ROOT + req.url, { method: req.method, headers: req.headers }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
      p.on('error', () => { res.statusCode = 502; res.end(); }); req.pipe(p);
    }).listen(KAPI, '127.0.0.1', () => console.log(`HAZIR (öğrenci) http://localhost:${KAPI}/`));
    return;
  }
  const kelimeler = liste ? [] : require('../ornek-sozluk').entries.filter(e => e.core).slice(0, 700).map(e => ({ english: e.en, turkish: e.tr, synonyms: e.syn, antonyms: e.ant }));
  for (let i = 0; i < kelimeler.length; i += 400) await post('admin', { action: 'library_import', entries: kelimeler.slice(i, i + 400) }, y.token);
  await post('auth/register', { username: 'gezgin', password: 'Deneme12345', email: 'g@example.com' });
  // Her sayfa açılışında yeni oturum: ölçüm aracı "Çıkış yap"a da basar, öteki sayfaların oturumu kapanmasın.
  const oturumAc = async () => {
    const g = await post('auth/login', { username: 'gezgin', password: 'Deneme12345' });
    return g.user && g.user.token ? g.user : { ...(g.user || {}), token: g.token };
  };
  const ilk = await oturumAc();
  if (!ilk.id || !ilk.token) { console.error('Deneme hesabına girilemedi'); return kapat(1); }

  // Yalnızca index.html'e küçük bir başlangıç betiği eklenir; uygulamanın dosyaları değişmez.
  const ek = (oturum) => `<script>(function(){var e=new URLSearchParams(location.search).get('ekran')||'bugun';
if(e==='giris'){localStorage.removeItem('wordplay_user_session_v1');return;}
localStorage.setItem('wordplay_user_session_v1',${JSON.stringify(JSON.stringify(oturum)).replace(/</g, '\\u003c')});
var t=setInterval(function(){if(typeof AuthStore==='undefined'||AuthStore.wordState!=='hazir'||AuthStore._loading)return;clearInterval(t);
if(e.indexOf('oyun:')===0)launchGame(e.slice(5));else HomeScreen.go(e);document.documentElement.dataset.gezHazir='1';},50);})();</script>`;
  http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/sw.js') { res.statusCode = 404; return res.end(); }   // eski kopya incelenmesin
    const p = http.request(ROOT + req.url, { method: req.method, headers: { ...req.headers, host: 'localhost:' + IC } }, r => {
      if (u.pathname !== '/') { res.writeHead(r.statusCode, r.headers); return r.pipe(res); }
      let s = ''; r.setEncoding('utf8'); r.on('data', d => { s += d; });
      r.on('end', async () => { const oturum = await oturumAc().catch(() => ilk); res.writeHead(r.statusCode, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(s.replace(/<head>/i, m => m + ek(oturum.token ? oturum : ilk))); });
    });
    p.on('error', () => { res.statusCode = 502; res.end(); }); req.pipe(p);
  }).listen(KAPI, '127.0.0.1', () => console.log(`HAZIR http://localhost:${KAPI}/?ekran=bugun`));
})().catch(e => { console.error(e); kapat(1); });
