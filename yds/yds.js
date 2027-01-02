// ATÖLYE ve ANA MENÜ (yds/OKU.md). app.js'ten sonra yüklenir; çizimler yds/cizim.js'tedir.
//  * Kelimeler çalışma sırasıyla bölümlere ayrılır: "Gün gün" düzeninde gün, "Kendi hızımda" düzeninde durak. Bölümler 's:bolum'dadır.
//  * İkinci bir tekrar sistemi YOKTUR: aralıklar ve aşamalar WordProgress'indir. Burada yalnızca kararlar ve günün sayıları tutulur.
//  * Kelime kararı ('w:<kelime>'): k = zaten biliyordu (7 gün sonra bir kez sorulur) · b = o soruda da bilindi, bitti · l = öğrenilecek · o = öğrenildi
//  * Her karar önce cihaza (yds_v1_<uid>), sonra sunucuya (yds_state) yazılır; son yazılan kazanır.
(() => {
'use strict';
const PACKET = 100, TURN = 30;   // PACKET: metinlerin ve eski günlerin boyu
const MIN_DAY = 10;   // günde sorulacak bundan az kelime kaldıysa (çoğuna "Biliyorum" denmişse) oyun bilinenlerle tamamlanır
const SIZES = [20, 30, 40, 50];   // günün kelimeleri bu parçalarla çalışılır; son seçenek "Hepsi"
// Planın bölümleri yalnızca bu uzunluktaki liste için bilinir (sıra liste dosyasından gelir); başka listede başlık yazılmaz
const PARTS = { total: 11287, list: [{ from: 1, name: 'Çıkmış sınavlardaki kelimeler', source: 'çıkmış sınavlardan', note: 'En sık çıkandan başlar.' }, { from: 70, name: 'Derslerde geçen kelimeler', source: 'derslerden', note: 'Çıkmış sınavlarda rastlanmayanlar.' }, { from: 84, name: 'Yedek kelimeler', source: 'yedek listeden', note: 'Yetişmezse sorun değil.' }] };
const REVIEW_MAX = 300;       // günde en çok bu kadar tekrar; kalan borç gibi gösterilmez, sonraki günlere kalır
const CHECK_DAYS = 7, CHECK_MAX = 40;
const MIN_SAMPLE = 30;
const FINAL_DAYS = 7;         // sınavdan önceki 7 gün yeni kelime açılmaz (28 Mart için 21-27 Mart)
const FEW = 30;               // haftaya bundan az kelime öğrenerek girene o hafta da yeni kelime açılır: tekrar edecek kelimesi yoktur
const DAY = 86400000;
const num = (n) => Number(n).toLocaleString('tr-TR');
const $ = (id) => document.getElementById(id);
const svg = (d) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  photo: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  left: '<path d="M15 6l-6 6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  days: '<path d="M8 2v4M16 2v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  anchor: '<path d="M12 6v16M19 13a7 7 0 0 1-14 0M9 11h6"/><circle cx="12" cy="4" r="2"/>',
  form: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8.500h.01M12 8.500h4M8 12h.01M12 12h4M8 15.500h.01M12 15.500h4"/>',
  sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11"/>'
};
const CHEV = svg(ICON.chev).replace('<svg', '<svg class="hs-chev"');
const hash = (t) => {      // api/_levels.js ile aynı özet
  let h = 2166136261;
  for (const b of new TextEncoder().encode(t)) h = Math.imul(h ^ b, 16777619) >>> 0;
  return h.toString(36).padStart(7, '0');
};
const addDays = (day, n) => { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

// ---------------------------------------------------------------------------------------------- Kayıt ve eşitleme
// En iyi sonuçlar ve açılan kilitler: iki cihazda yazılanın yenisi değil büyüğü kalır (kilitte 1 = hepsi açık). Sunucuda da aynıdır.
const topOf = (item, v) => (!/^s:(quiz|den|par|kilit):/.test(item) || typeof v !== 'number' ? -1 : item.startsWith('s:kilit:') && v === 1 ? 100 : v);

const Store = {
  uid: null, items: {}, dirty: {}, since: 0, pulled: false, timer: null, sendAt: 0, more: false, busy: false, pullAt: 0,
  get key() { return 'yds_v1_' + this.uid; },
  raw: null, late: false,          // raw: cihaza son yazılan metin; late: bu dokunuşun yazması sırada
  open(uid) {
    if (this.late) this.write();   // hesap değişmeden öncekinin kaydı yazılır
    this.uid = uid; this.raw = null;
    const o = uid ? LocalQueue.read(this.key) : {}, obj = (x) => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
    this.items = obj(o.items); this.dirty = obj(o.dirty); this.since = Number(o.since) || 0; this.pulled = !!o.pulled;
    this.pullAt = 0; this.fresh = '';
  },
  foreign: false,
  fresh: '',                       // hesaptaki kayıtların bu cihaza en son alındığı gün: kendiliğinden yazılanlar (replan) ondan önce yazılmaz
  // Bir cevap iki üç kayıt birden yazar; aylar sonra her yazma bütün kaydı çevirdiği için dokunuş ağırlaşıyordu.
  // Mikro görev aynı dokunuşun sonunda, ekran çizilmeden çalışır: kayıp aralığı açılmaz.
  soon() { if (!this.late) { this.late = true; queueMicrotask(() => { if (this.late) this.write(); }); } },
  write() {
    this.late = false;
    if (!this.uid) return;
    // Aynı hesap iki sekmede açıksa ötekinin gönderilmemiş kararları silinmesin (yenisi kazanır). Metin bizim yazdığımızsa bakmaya gerek yoktur
    let raw = null;
    try { raw = localStorage.getItem(this.key); } catch (e) { /* kapalı */ }
    const o = raw !== null && raw === this.raw ? {} : LocalQueue.read(this.key);
    Object.keys(o.dirty || {}).forEach(n => { const x = (o.items || {})[n], mine = this.items[n]; if (x && (!mine || (topOf(n, x.v) < 0 || topOf(n, mine.v) < 0 ? x.at > mine.at : topOf(n, x.v) > topOf(n, mine.v)))) { this.items[n] = x; this.dirty[n] = 1; } });
    try { const text = JSON.stringify({ items: this.items, dirty: this.dirty, since: this.since, pulled: this.pulled }); if (text !== raw) localStorage.setItem(this.key, text); this.raw = text; } catch (e) { /* depolama dolu: bellek + sunucu çalışır */ } },
  get(item) { const x = this.items[item]; return x ? x.v : undefined; },
  // İnternetsiz verilen son hafta kararı: bu cihaz eski kalmış olabilir, hesabın kaydı alınmadan gönderilmez
  weakWeek(n = 's:sonhafta') { const x = this.items[n]; return !!this.dirty[n] && !!x && !!x.weak; },
  // from: zayıf kayıt (yalnızca karta bakıldı). Tarihi geriye yazılır, hesaptaki her gerçek karar onu yener
  set(item, v, from = 0) {
    if (!this.uid) return;
    // Öteki sekme bu arada yazdıysa önce onunkiler alınır (günün sayacı eksik saymasın)
    if (!this.late) { let other = false; try { other = localStorage.getItem(this.key) !== this.raw; } catch (e) { /* kapalı */ } if (other) this.write(); }
    const old = this.items[item];
    this.items[item] = { v, at: from ? (old ? old.at + 1 : from) : Math.max(Date.now(), old ? old.at + 1 : 0) };
    if (from) this.items[item].weak = 1;   // eski kayıt varken tarih küçük kalmaz: zayıflık tarihten anlaşılmaz
    this.dirty[item] = 1;
    this.soon();
    if (this.sendAt > Date.now() - 1000 && this.sendAt <= Date.now() + 2500) return;   // kurulmuş gönderim ertelenmez (art arda karar)
    clearTimeout(this.timer);
    this.sendAt = Date.now() + 2500;
    this.timer = setTimeout(() => this.push(), 2500);
  },
  async push(keepalive = false) {
    clearTimeout(this.timer); this.sendAt = 0;
    const uid = this.uid, hold = this.fresh !== YdsTab.today() && this.weakWeek(), names = Object.keys(this.dirty).filter(n => !hold || n !== 's:sonhafta').slice(0, keepalive ? 150 : 400);
    if (this.busy && !keepalive) this.more = true;   // istek yoldayken "hemen gönder" dendi: biter bitmez sürer
    if (!uid || !names.length || (this.busy && !keepalive) || !AuthStore.user || AuthStore.user.id !== uid) return;
    const sent = names.map(n => [n, this.items[n].v, this.items[n].at]);
    this.busy = true;
    let ok = false;
    try {
      const r = await apiFetch('/api/words', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'yds', items: sent }), keepalive, signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined });   // yanıtsız istek sonrakileri tutmasın
      ok = r.ok;
    } catch (e) { /* bağlantı yok: cihazda bekler */ }
    this.busy = false;
    if (this.uid !== uid) return;
    if (!ok) { this.again(); return; }   // sunucu dönünce kendiliğinden gider
    sent.forEach(([n, , at]) => { if (this.items[n] && this.items[n].at === at) delete this.dirty[n]; });
    this.write();
    const soon = this.more || !this.sendAt;
    this.more = false;
    if (Object.keys(this.dirty).length && soon) { clearTimeout(this.timer); this.sendAt = Date.now() + 300; this.timer = setTimeout(() => this.push(), 300); }
  },
  again() { clearTimeout(this.timer); this.sendAt = 0; if (Object.keys(this.dirty).length) this.timer = setTimeout(() => this.push(), 30000); },
  async pull() {
    const uid = this.uid;
    if (!uid) return null;
    this.pullAt = Date.now();
    let j = null;
    try { const r = await apiFetch(`/api/words?yds=1&since=${this.since}`); j = r.ok ? await r.json() : null; } catch (e) { /* bağlantı yok */ }
    if (this.uid !== uid) return null;
    if (!j || !j.success || !Array.isArray(j.items)) { this.again(); return null; }
    const first = !this.since;
    j.items.forEach(([n, v, at]) => {
      if (!first && /^[wd]:/.test(n) && (!this.items[n] || at > this.items[n].at)) this.foreign = true;   // öteki cihazda çalışılmış
      const mine = this.items[n], a = topOf(n, v), b = mine ? topOf(n, mine.v) : -1;
      if (mine && a >= 0 && b >= 0 && a !== b) {
        if (a > b) { this.items[n] = { v, at: Math.max(at, mine.at) }; delete this.dirty[n]; } else { mine.at = Math.max(at, mine.at); this.dirty[n] = 1; }
      } else if (!mine || at > mine.at) { this.items[n] = { v, at }; delete this.dirty[n]; }
    });
    if (this.foreign && this.weakWeek()) { this.items['s:sonhafta'] = { v: null, at: this.items['s:sonhafta'].at + 1 }; delete this.dirty['s:sonhafta']; }   // öteki cihazda çalışılmış: karar tam kayıtla yeniden verilir (silinirse write() cihazdaki kopyadan geri alır)
    this.fresh = YdsTab.today();
    this.since = j.since; this.pulled = true; YdsTab.cutBy = null;
    this.write();
    if (Object.keys(this.dirty).length) this.push();
    return Number(j.list) || 0;
  }
};

// Yüklenen kelime listesinin cihazdaki kopyası (kişisel değildir)
const ListCopy = {
  db() {
    return new Promise((ok, no) => {
      const r = indexedDB.open('yds_v1', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('liste');
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
  },
  async read(key = 'son') { try { const db = await this.db(); return await new Promise((ok) => { const q = db.transaction('liste').objectStore('liste').get(key); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); }); } catch (e) { return null; } },
  async write(v, key = 'son') { try { const db = await this.db(); db.transaction('liste', 'readwrite').objectStore('liste').put(v, key); } catch (e) { /* yoksay */ } }
};

// ---------------------------------------------------------------------------------------------- Bölümler ve plan
const Art = window.YolArt;
const MODES = { gun: { ad: 'gün', e: 'güne', in: 'günün', In: 'Günün', de: 'günde' }, durak: { ad: 'durak', e: 'durağa', in: 'durağın', In: 'Durağın', de: 'durakta' } };
const STOPS = [[30, 'Sakin', 'Kısa vakti olanlara'], [50, 'Orta', 'Çoğu kişiye uygun'], [75, 'Hızlı', 'Düzenli çalışanlara'], [100, 'Yoğun', 'Sınavı yaklaşanlara']];
const PACE = [30, 40, 50, 75, 100];          // durak sonundaki öneri bu basamaklarda iner ya da çıkar
const LOCKS = [['Quiz', 10], ['Deneme', 20], ['Paragraf', 30]];   // o günde / durakta bu kadar kelime öğrenilince açılır
// On günlük (ya da on duraklık) bölümler: Ana Menü yalnızca içinde bulunulan bölümü gösterir. Adlar süstür; liste bitince yalnızca numara yazar.
const CHAPTER = 10, NAMES = ['Kıyıdan açılış', 'Koylar', 'Kumsal', 'Adalar', 'Mercanlar', 'Martılar', 'Derin sular', 'Yunuslar', 'Kayalıklar', 'Akıntılar', 'Balıkçı köyü', 'Sakin sular', 'Uzak kıyılar', 'Dalgalar', 'Deniz kabukları', 'Rüzgârlı geçit', 'Kuzey yıldızı', 'Açık deniz', 'Ay ışığı', 'Son koy'];
const COUNTDOWN = 30;                        // sınava bu kadar gün kalınca Ana Menü'nün büyük yazısı kalan gündür
const EXTRA = 20;                            // elle eklenen kolay kelimelerin bir güne en çok sığan kadarı
const WEEK = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

const YdsTab = {
  list: null,        // { version, words } — yüklenmemişse null
  order: null,       // özet → { band, i } (sira.json)
  ready: false,
  exams: [],
  textKeys: new WeakMap(),
  texts: null,       // metinler (paragraf.json)
  words: [], all: [], byKey: new Map(), packs: [], builtFrom: null, builtList: null,

  get on() { return !!Store.uid; },
  today(now = Date.now()) { return WordProgress.today(now); },

  // Oturum değişince kayıt açılır
  attach() {
    const uid = AuthStore.user && AuthStore.user.token ? AuthStore.user.id : null;
    // yarım Paragraf ve sorulmuşlar bu oturumundur: sonra giren hesap ötekinin kaldığı yerden sürdürürdü
    if (uid !== Store.uid) { YdsTextGame.half = {}; YdsExamGame.asked = {}; YdsQuizGame.asked = {}; MiniExamGame.last = new Set(); Store.open(uid); this.ready = false; this.list = null; this.next = null; this.words = []; this.all = []; this.builtFrom = null; this.asked = false; this.justDone = this.again = ''; this.view = 0; }
    if (!uid) return;
    if (SynonymMode.late && !currentGameInstance) { SynonymMode.late = false; SynonymMode.load(); }   // oyun açıkken gelen ayar
    if (this.next && !currentGameInstance) { this.list = this.next; this.next = null; this.builtFrom = null; }
    if (!Store.pullAt) this.refresh();
    else if (!this.ready && !this.loading && !this.asking) this.load();
  },
  // Cihazdaki liste sunucu beklenmeden açılır; yenisi varsa arkadan gelir
  async refresh() {
    const first = !this.ready ? this.load(null, true) : null;
    this.asking = true;
    let version = null;
    try { version = await Store.pull(); await first; } finally { this.asking = false; }
    if (this.on) await this.load(version);
    if (version !== null) this.synAccount();
    // Kararlar geldi ama hafıza kaydı eski: beklenirse öteki cihazda biten tekrar ve kartlar burada yeniden sorulurdu
    if (Store.foreign) { Store.foreign = false; await WordProgress.refresh(true); }
    HomeScreen.render();
  },
  // "Eş anlamlısını sor" ayarı yeni telefona da gelsin; hesapta kayıt yoksa bu cihazdaki açık ayar bir kez yazılır
  synAccount() {
    const x = Store.items['s:es'];
    if (x) SynonymMode.take(x.v, x.at); else if (!WordStore.scope && SynonymMode.on) Store.set('s:es', 1, 1);
  },
  // Metinler bölümlerin iç sırasını da belirler: onlarsız açılırsa günün kelimeleri değişir, yarım gün "bitti" görünür. Bu yüzden cihazda kopyası durur;
  // kopya da ağ da yoksa bölümler açılmaz, 10 sn sonra yeniden denenir. Yeni sürüm 5 sn'de inmezse eski kopya kullanılır
  TEXTS: 'yds/paragraf.json?v=1.31',
  loadTexts() {
    if (this.texts) return Promise.resolve();
    return this.textJob = this.textJob || (async () => {
      const copy = await ListCopy.read('metin'), use = (o) => { this.texts = o; this.builtFrom = null; };
      if (copy && copy.url === this.TEXTS) return use(copy.o);
      const net = fetch(this.TEXTS, AbortSignal.timeout ? { signal: AbortSignal.timeout(60000) } : {}).then(r => { this.textBad = r.status === 404; if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(o => { ListCopy.write({ url: this.TEXTS, o }, 'metin'); return o; });
      if (!copy) return use(await net);
      use(await Promise.race([net.catch(() => null), new Promise(ok => setTimeout(ok, 5000, null))]) || copy.o);
    })().catch(() => { /* bağlantı yok */ }).finally(() => { this.textJob = null; });
  },

  // device: yalnızca cihazdaki kopya (yoksa beklenir; önce uygulamanın kelimeleri gösterilip sonra değişmesin)
  async load(version = null, device = false) {
    if (this.loading) { if (version !== null) this.waiting = version; return; }   // sürmekte olan yükleme bitince listeye bakılır
    const uid = Store.uid;
    this.loading = true;
    try {
      if (!this.exams.length) fetch('yds/takvim.json').then(r => r.json()).then(o => { this.exams = o.sinavlar; HomeScreen.render(); }).catch(() => { /* sınav seçilemez, tarih elle girilir */ });
      const texts = this.loadTexts();
      let copy = this.next || this.list || await ListCopy.read();
      if (!copy && !version && !device && !this.order) try {
        const o = await (await fetch('yds/sira.json')).json(), m = new Map();
        Object.keys(o).sort((a, b) => a - b).forEach(b => { for (let i = 0; i < o[b].length; i += 7) m.set(o[b].slice(i, i + 7), { band: Number(b), i: m.size }); });
        this.order = m;
      } catch (e) { /* sıra yalnızca seviyeye göre olur */ }
      if (version !== null && (version || copy) && (!copy || copy.version !== version)) {
        if (!version) copy = null; else copy = await this.download() || copy;
      }
      await texts;
      if (!this.texts && !this.textBad) {   // textBad: sunucu dosyayı vermedi (beklemekle gelmez), metinsiz açılır
        clearTimeout(this.textTimer);
        this.textTimer = setTimeout(() => { if (Store.uid === uid && !this.ready) this.load(version); }, 10000);
        if (!this.needNet) { this.needNet = true; setTimeout(() => HomeScreen.render(), 0); }
        return;
      }
      // Oyunun ortasında liste değişmez: kapanınca attach() uygular
      if (Store.uid === uid && !(device && !copy)) {
        if (this.ready && copy && currentGameInstance) { if (copy !== this.list) this.next = copy; }
        else if (!this.ready || copy !== this.list) { this.list = copy; this.next = null; this.ready = true; this.builtFrom = null; }
      }
    } finally { this.loading = false; }
    const next = this.waiting;
    this.waiting = null;
    if (next !== null && next !== undefined && Store.uid === uid) return this.load(next);
    HomeScreen.render();
  },

  // Listeyi indirir ve cihaza yazar (kişisel değildir: bu cihazdaki öteki hesap da beklemeden açar)
  async download() {
    try {
      const j = await (await apiFetch('/api/words?yds=liste')).json();
      if (!j.success || !j.words.length) return null;
      const copy = { version: j.version, words: j.words };
      ListCopy.write(copy);
      return copy;
    } catch (e) { return null; }
  },

  // Çalışılacak kelimeler (sıralı) + listede olmayıp kararı bulunanlar (liste değişse de tekrarı sürsün)
  build() {
    const lib = WordStore.words || [];
    if (this.builtFrom === lib && this.builtList === this.list) { this.cut(); return; }
    const libBy = new Map();
    lib.forEach(w => { const k = WordProgress.key(w); if (k && w.tr && !libBy.has(k)) libBy.set(k, w); });
    let base;
    if (this.list) {
      base = this.list.words.map(x => {
        const own = libBy.get(x.en.toLowerCase());
        const w = { id: own ? own.id : 'yds:' + x.en.toLowerCase(), en: x.en, tr: x.tr, ipa: own ? own.ipa : '', ydsLevel: x.lv, synonyms: x.syn || [], antonyms: x.ant || [], sentences: x.s ? [x.s] : null, isLibrary: false };
        // Zorlu işareti uygulamadaki kelimeyle ortaktır
        if (own) Object.defineProperty(w, 'wrongCount', { get: () => own.wrongCount, set: (v) => { own.wrongCount = v; }, enumerable: true });
        else w.wrongCount = 0;
        return w;
      });
      base = this.arrange(base);
    } else {
      const at = (w, k) => { const o = this.order && this.order.get(hash(k)); return o ? [o.band, o.i] : [(Number(w.ydsLevel) || 1) + 0.9, 0]; };
      const lv = (b) => b === 3.4 || b === 4.5 ? 4 : Math.floor(b);
      base = [...libBy].map(([k, w]) => ({ w, a: at(w, k) })).sort((x, y) => x.a[0] - y.a[0] || x.a[1] - y.a[1] || (x.w.en < y.w.en ? -1 : 1))
        .map(({ w, a }) => { const c = Object.create(w); Object.defineProperty(c, 'ydsLevel', { value: lv(a[0]), enumerable: true }); return c; });
      base.forEach(c => { const p = Object.getPrototypeOf(c); Object.defineProperty(c, 'wrongCount', { get: () => p.wrongCount, set: (v) => { p.wrongCount = v; } }); });
      this.textEnd = [];
    }
    this.words = base;
    const have = new Set(base.map(w => WordProgress.key(w)));
    const extra = [...libBy].filter(([k]) => !have.has(k) && Store.get('w:' + k)).map(([, w]) => w);
    this.all = [...base, ...extra];
    this.byKey = new Map(this.all.map(w => [WordProgress.key(w), w]));
    this.builtFrom = lib; this.builtList = this.list;
    this.cutBy = null;
    this.cut();
  },

  // Her yüzlüğün iki metni vardır: birincinin kelimeleri ilk elliye, ikincininkiler ikinci elliye, kendi ellisinin başına alınır.
  // Yüzlüğün kelimeleri değişmez, yalnızca içindeki sıra değişir. textEnd[elli] = metnin son kelimesinden sonraki yer.
  arrange(base) {
    this.textEnd = [];
    if (!this.texts) return base;
    const out = [];
    for (let i = 0; i < base.length; i += PACKET) {
      const block = base.slice(i, i + PACKET), g = this.texts.gun[i / PACKET + 1], half = PACKET / 2;
      if (!g || block.length < PACKET) { out.push(...block); continue; }
      const used = [g, g.d].map(t => (t ? this.keysIn(t) : new Set())), key = (w) => WordProgress.key(w);
      const one = block.filter(w => used[0].has(key(w))).slice(0, half), two = block.filter(w => used[1].has(key(w)) && !one.includes(w)).slice(0, half), rest = block.filter(w => !one.includes(w) && !two.includes(w));
      out.push(...one, ...rest.slice(0, half - one.length), ...two, ...rest.slice(half - one.length));
      this.textEnd[i / half] = i + Math.max(1, one.length); this.textEnd[i / half + 1] = i + half + Math.max(1, two.length);
    }
    return out;
  },
  // Metindeki kelimelerin listedeki yazılışları
  keysIn(text) {
    const known = this.textKeys.get(text);   // liste her yenilendiğinde bütün metinler yeniden taranmasın; metin dosyası değişirse nesneler de değişir
    if (known) return known;
    const s = new Set(), low = text.p.flat().map(x => x[0]).join(' ').toLowerCase(), { f } = this.texts;
    (low.match(/[a-z]+/g) || []).forEach(k => this.lemmas(k).forEach(x => s.add(x)));
    this.phrases = this.phrases || Object.keys(f).filter(k => k.includes(' '));
    this.phrases.forEach(k => { if (low.includes(k)) s.add(String([].concat(f[k])[0]).toLowerCase()); });
    this.textKeys.set(text, s);
    return s;
  },
  // "studies" → study, "carried" → carry … Önce elle yazılmış tablo, sonra düzenli ekler
  lemmas(k) {
    const { w, f } = this.texts, own = f[k] || w[k], out = own ? [String([].concat(own)[0]).toLowerCase()] : [];
    out.push(k);
    if (own) return out;
    const cut = (n, add = '') => { if (k.length - n > 1) out.push(k.slice(0, -n) + add); };
    if (/ies$|ied$/.test(k)) cut(3, 'y');
    if (/s$/.test(k) && !/ss$/.test(k)) cut(1);
    if (/es$|ed$|er$/.test(k)) { cut(2); cut(1); }
    if (/ing$/.test(k)) { cut(3); cut(3, 'e'); }
    if (/(.)\1(ed|ing)$/.test(k)) out.push(k.replace(/(.)\1(ed|ing)$/, '$1'));
    if (/ly$/.test(k)) cut(2);
    return out;
  },

  // --- Çalışma düzeni: 'gun' (sınava göre plan) ya da 'durak' (tarihsiz). Sorulmamış eski kullanıcıda gün sırası sürer.
  get mode() { const m = Store.get('s:duzen'); return MODES[m] ? m : Store.get('s:gun') || Store.get('s:paket') ? 'gun' : 'durak'; },
  get W() { return MODES[this.mode]; },
  // Bölümler: s:bolum = [[ilk kelimenin yeri, boy], …]; her satır bir sonrakine kadar o boyda bölünür. Geçmiş bölümler boy değişince kaymaz.
  // Üçüncü değer (atlanan düzey) olan satır, ileride çalışılmış tek bir bölümdür: boy ya da düzey değişse de içi olduğu gibi kalır (split).
  get runs() {
    const r = Store.get('s:bolum');
    return Array.isArray(r) && r.length && r[0][0] === 0 && r.every((x, i) => x[1] >= 30 && x[1] <= 100 && (!i || x[0] > r[i - 1][0])) ? r : [[0, this.mode === 'gun' ? PACKET : 50]];
  },
  // Çok kolay kelimeler (düzeyin en az iki basamak altı) sorulmaz: hemen alttaki düzeyde sınavda çıkan kelimeler vardır, o sorulur. Sorulmayanlar bölümün boyuna da sayılmaz (kelimelerin yeri değişmez, sınırlar onları atlayarak çizilir).
  // s:kolay = [[ilk kelimenin yeri, düzey], …]: her düzey yalnızca o yerden sonrasına uygulanır; başlanmış ve biten bölümler oynamaz.
  // Düzey düşürülünce önceden atlananlar, sonraki bölümlerin en çok yarısını doldurarak geri gelir. s:ek:<kelime> = elle eklendiği bölüm.
  // s:geri:<kelime> = geri gelen kelimenin ilk çalışıldığı bölüm (settle): listedeki eski yerine, bitmiş bir günün içine dönmesin.
  get easy() { const k = Store.get('s:kolay'); return Array.isArray(k) && k.every(x => Array.isArray(x) && x[0] >= 0 && x[1] >= 1 && x[1] <= 5) ? k : []; },
  extra(w) { return Store.get('s:ek:' + WordProgress.key(w)); },
  cut() {
    const runs = this.runs, segs = this.easy, by = JSON.stringify([runs, segs]) + this.words.length;
    if (this.cutBy === by) return;
    this.cutBy = by; this.packs = []; this.dayOf = new Map(); this.posOf = new Map();
    const words = this.words, own = [], lv = (w) => Number(w.ydsLevel) || 5;
    let level = 0, seg = 0, skipped = [], back = [];
    const homes = new Map();
    words.forEach((w, k) => { const id = Store.get('s:geri:' + WordProgress.key(w)); if (id && !this.extra(w)) { if (!homes.has(id)) homes.set(id, []); homes.get(id).push([w, k]); } });
    const homed = new Set([...homes.values()].flat().map(x => x[1]));
    runs.forEach(([from, size, kept], i) => {
      const last = i + 1 === runs.length, end = last ? words.length : Math.min(words.length, runs[i + 1][0]);
      for (let at = from; at < end || (last && (back.length || seg < segs.length));) {
        for (; seg < segs.length && segs[seg][0] <= at; seg++) {
          level = segs[seg][1] - 1;   // bundan kolay olanlar atlanır
          const all = [...back, ...skipped].sort((x, y) => x[1] - y[1]);
          back = all.filter(([w]) => lv(w) >= level); skipped = all.filter(([w]) => lv(w) < level);
        }
        const twin = this.packs.filter(p => p.from === at).length, id = (size === PACKET && at % PACKET === 0 ? String(at / PACKET + 1) : `${at}-${at + size}`) + (twin ? `-${twin}` : '');   // kilit ve sonuç kayıtlarının adı. Yüzlük günler eski adıyla (gün numarası) durur
        const held = at < end ? kept : undefined, mine = homes.get(id) || [], room = (at < end ? Math.floor(size / 2) : size) - mine.length, easy = held === undefined ? level : held;
        homes.delete(id);
        const stop = seg < segs.length ? Math.min(end, segs[seg][0]) : end, list = [...mine, ...(held === undefined ? back.splice(0, Math.max(0, room)) : [])].sort((x, y) => x[1] - y[1]);
        let k = at;
        for (; k < stop && list.length < size; k++) {
          const w = words[k];
          if (homed.has(k)) continue;
          if (this.extra(w)) own.push([w, k]); else if (lv(w) < easy && !this.state(w)) (lv(w) < level ? skipped : back).push([w, k]); else list.push([w, k]);
        }
        if (list.length) this.packs.push({ from: at, to: k, size, words: list, id, easy });
        else if (k === at) break;
        at = k;
      }
    });
    const now = Math.min(this.packs.length, Math.max(1, Number(Store.get('s:gun')) || 1)) - 1;
    // Adı değişmiş (boyu değişince yeniden bölünmüş) bölümün kelimesi, listede aynı yere düşen bölüme gider; bitmiş bölüme eklenmesin
    const put = (id, x) => { const n = String(id).includes('-') ? parseInt(id, 10) : (id - 1) * PACKET, p = this.packs.find(q => q.id === id) || this.packs.find(q => q.from <= n && n < q.to) || this.packs[now]; if (p) p.words.push(x); };
    homes.forEach((l, id) => l.forEach(x => put(id, x)));
    own.forEach(x => put(this.extra(x[0]), x));
    this.packs.forEach((p, i) => p.words.forEach(([w, k]) => { const key = WordProgress.key(w); this.dayOf.set(key, i + 1); this.posOf.set(key, k); }));
  },
  // Bu kural yalnızca düzeyini karşılamada seçenlere uygulanır (s:kolay varsa). Daha önce başlamış hesapta düzey ya da ölçüm değişse de hiçbir kelime ayrılmaz;
  // isteyen Ben → Seviyem'deki anahtarla açar (kullanıcı kararı: kendi çalışması değişmesin).
  // Düzey seçimi: başlanmamış ilk bölümden sonrasına uygulanır. Kelime silinmez; ilerleme ve geçmiş günler değişmez.
  setEasy(level) {
    this.build();
    const c = this.packs[this.cur - 1], o = c && this.dayStats(this.cur), from = !c ? 0 : o.wait || o.known || o.learned ? c.to : c.from;
    if (c) { const next = this.split(from, this.packSize, true); if (next) Store.set('s:bolum', next); else if (!Store.get('s:bolum')) Store.set('s:bolum', this.runs); }
    Store.set('s:kolay', [...this.easy.filter(x => x[0] < from), [from, level]]);
    this.build();
    Store.push();
  },
  // Sorulmayan kolay kelimeler + eklenip daha bakılmamış olanlar (geri alınabilsin)
  easyWords() { this.build(); return this.words.filter(w => (!this.dayOf.has(WordProgress.key(w)) || this.extra(w)) && this.isFree(w)).sort((a, b) => (a.en.toLowerCase() < b.en.toLowerCase() ? -1 : 1)); },
  // Kolay kelimeyi çalışmaya ekler ya da geri alır. Çalışılan bölüme girer; orada çok birikirse sonrakine.
  addEasy(w, on) {
    let no = 0;
    if (on) {
      const n = {};
      for (const k in Store.items) if (k.startsWith('s:ek:') && Store.items[k].v) n[Store.items[k].v] = (n[Store.items[k].v] || 0) + 1;
      for (let i = this.cur; i <= this.lastDay && !no; i++) { const o = this.dayStats(i); if ((o.free || o.wait) && !((n[this.id(i)] || 0) >= EXTRA)) no = i; }
      no = no || this.cur;
    }
    Store.set('s:ek:' + WordProgress.key(w), on ? this.id(no) : 0);
    this.cutBy = null; this.build();
  },
  // On günlük bölüm: { k, from, to, name, whole }
  chapter(no) {
    const k = Math.ceil(no / CHAPTER), from = (k - 1) * CHAPTER + 1, to = Math.min(this.lastDay, k * CHAPTER);
    return { k, from, to, name: NAMES[k - 1] || '' };
  },
  id(no) { return (this.packs[no - 1] || {}).id || String(no); },
  get packSize() { const r = this.runs.filter(x => x.length < 3); return r[r.length - 1][1]; },
  // Bölümlerin `from`dan sonrası yeni boyda; ileride çalışılmış bölümler kendi yerinde ve boyunda kalır. held: yalnızca böyle bölüm varsa döner
  split(from, size, held = false) {
    const out = [...this.runs.filter(r => r[0] < from), [from, size]];
    const later = this.packs.filter((p, i) => i >= this.cur - 1 && p.from >= from && p.to > p.from && p.words.some(([w]) => this.state(w)));   // başka yerde cevaplanmış tek kelime bölümü tutmaz: günlük sayı uygulanmazdı
    if (held && !later.length) return null;
    later.forEach(p => {
      if (out[out.length - 1][0] === p.from) out.pop();
      out.push([p.from, p.size, p.easy]);
      if (p.to < this.words.length) out.push([p.to, size]);
    });
    return out;
  },
  // Yeni boy: başlanmış bölüm olduğu gibi kalır, sonrakiler yeniden bölünür. Kelime ve öğrenilenler değişmez.
  resize(size) {
    this.build();
    const cur = this.packs[this.cur - 1];
    if (!cur || (this.packSize === size && cur.size === size)) return;
    const o = this.dayStats(this.cur), begun = o.wait || o.known || o.learned, from = begun ? cur.to : cur.from;
    if (from >= this.words.length) return;
    Store.set('s:bolum', this.split(from, size));
    this.cut();
  },

  // --- Sınav planı: kalan çıkmış sınav kelimeleri, sınavdan önceki yeni kelime günlerine bölünür
  get plan0() { const p = Store.get('s:plan'); return p && typeof p === 'object' ? p : {}; },
  calc(exam, off = this.plan0.off || [], size = 0) {
    this.build();
    const day = Exams.day(), left = between(day, exam), open = this.openWeek(exam, day), known = this.list && this.words.length === PARTS.total, until = known ? (PARTS.list[1].from - 1) * PACKET : this.words.length;
    let days = 0;
    for (let i = 0; i < left - (open ? 0 : FINAL_DAYS); i++) if (!off.includes(new Date(Date.parse(addDays(day, i))).getUTCDay())) days++;
    if (open) days = Math.max(1, days);
    const rest = this.words.slice(0, until).filter(w => this.dayOf.has(WordProgress.key(w)) && (this.state(w) === 'l' || this.isFree(w))).length;
    let slots = rest;   // bitmemiş günlerde önceden çalışılmış kelime de yer tutar (boya sayılır)
    for (let i = this.cur; i <= this.lastDay && this.packs[i - 1].from < until; i++) {
      const l = this.dayWords(i);
      if (l.some(w => this.state(w) === 'l' || this.isFree(w))) slots += l.filter(w => !this.state(w) && !this.isFree(w)).length;
    }
    const per = size || (open ? 30 : 0) || Math.min(100, Math.max(30, Math.ceil(slots / Math.max(1, days) / 5) * 5)), total = Math.min(slots, per * days);
    return { left, days, open, rest, per, total, short: total < slots, used: Math.min(days, Math.ceil(slots / per)), past: known };
  },
  // Çalışılamayan gün suçlanmaz: kalan kelimeler kalan günlere yeniden bölünür (günde bir kez; sayıyı kendisi seçende dokunulmaz)
  replan() {
    const p = this.plan0, x = Exams.mine(), today = this.today();
    if (Store.fresh !== today || this.mode !== 'gun' || !p.auto || p.at === today || !x || !this.words.length || this.openWeek(x.sinav)) return;
    const c = this.calc(x.sinav);
    const late = c.days > 0 && c.short, moved = c.days && c.rest && (c.per > this.packSize || this.packSize - c.per >= 10);
    Store.set('s:plan', { ...p, at: today, late });
    if (moved) this.resize(c.per);
    if (moved || (late && !p.late)) Store.set('s:yenisayi', [today, this.packSize, late && !p.late ? 1 : 0, moved ? 1 : 0]);   // o gün Ana Menü'de bir satırla söylenir
  },
  restDay() { return this.mode === 'gun' && (this.plan0.off || []).includes(new Date().getDay()); },
  choose(mode, { exam, size, start = 0, auto = false, off = [] } = {}) {
    const first = !Store.get('s:duzen') && !Store.get('s:gun') && !this.all.some(w => this.state(w));
    if (first) Store.set('s:bolum', start ? [[0, start], [start, size || 50]] : [[0, size || 50]]);   // start: yalnızca ilk bölümün boyu
    if (!Store.get('s:bolum')) Store.set('s:bolum', this.runs);
    // Durağın boyu, araya giren sınav planının günlük sayısıyla değişmesin: dönünce kendi seçtiği boy geri gelir
    if (mode === 'gun' && !first && this.mode === 'durak') Store.set('s:durakboy', this.packSize);
    if (mode === 'durak' && this.mode === 'gun' && !size) size = Store.get('s:durakboy') || 0;
    Store.set('s:duzen', mode);
    if (exam) Store.set('s:sinav', exam);
    if (mode === 'gun') Store.set('s:plan', { auto, off, at: this.today(), n: auto ? 0 : size || this.packSize, late: true });   // n: kendi seçtiği sayı; durak boyu değişse de kalır · late: yetişmediği plan sayfasında söylendi
    if (!first && size) this.resize(size);
    this.view = 0; this.cutBy = null; this.build();
    Store.push();
  },

  // Seçilen düzey; hiç seçilmediyse Seviyemi Bul'un ölçtüğü
  get level() { const k = this.easy; return k.length ? k[k.length - 1][1] : LevelFocus.level; },

  state(w) { return Store.get('w:' + WordProgress.key(w)) || ''; },
  // Atlanıp geri gelen kelime ilk kez çalışılınca bulunduğu bölüme yazılır
  settle(w) {
    const k = WordProgress.key(w), p = this.packs[this.dayOf.get(k) - 1];
    if (p && !Store.get('w:' + k) && !this.extra(w) && !Store.get('s:geri:' + k) && (p.to === p.from || this.posOf.get(k) < p.from)) Store.set('s:geri:' + k, p.id);
  },
  decide(w, v, at) { const k = WordProgress.key(w); if (v) this.settle(w); Store.set('w:' + k, v, at); if (v && v !== 'l') this.touched(k); },
  // Bir kelime tamamlanınca: kilit eşiği ve bölümün bitişi
  touched(key) {
    const no = this.dayOf.get(key);
    if (!no) return;
    const o = this.dayStats(no), id = this.id(no);
    this.opened(no, o);
    if (o.free || o.wait || Store.get('s:bitti:' + id)) return;
    Store.set('s:bitti:' + id, 1);
    Store.set('s:bugunbitti', [this.today(), id]);
    // Yeri hiç yazılmamış kullanıcıda çalışılan bölüm "ilk bitmemiş"tir: biten bölümde kalsın, kutlama ve "sıradakine geç" gelsin
    if (!Store.get('s:gun') && Store.get('s:duzen')) Store.set('s:gun', no);
    if (no === this.cur) this.justDone = id;
  },

  // --- Günün sayıları (cihaz başına yazılır, okurken toplanır)
  count(field, by = 1, now = Date.now()) {
    const item = `d:${this.today(now)}:${StudyDays.device() || 'cihaz'}`, o = { e: 0, o: 0, t: 0, d: 0, ...(Store.get(item) || {}) };
    o[field] = Math.max(0, o[field] + by);
    Store.set(item, o);
  },
  days(from) {
    const out = { e: 0, o: 0, t: 0, d: 0 };
    for (const k in Store.items) if (k.startsWith('d:') && k.slice(2, 12) >= from && k.slice(2, 12) <= this.today()) { const v = Store.items[k].v || {}; for (const f in out) out[f] += Number(v[f]) || 0; }
    return out;
  },

  get lastDay() { return this.packs.length; },
  dayWords(no) { const p = this.packs[no - 1]; return p ? p.words.map(x => x[0]) : []; },
  // Henüz bakılmamış ve karar verilmemiş kelime
  isFree(w) { if (this.state(w)) return false; const p = WordProgress.get(w); return !(p && p.stage >= 1); },
  // Bitmemiş ilk bölüm; from'dan sonrakiler önce gelir, geride bırakılan sona kalır
  nextDay(from = 1) {
    const open = (a, b) => { for (let no = a; no <= b; no++) if (this.dayWords(no).some(w => this.state(w) === 'l' || this.isFree(w))) return no; return 0; };
    return open(from, this.lastDay) || open(1, from - 1);
  },
  started(o) { return o.wait || o.known || o.learned; },   // resize'ın ölçüsü: bu gün eski boyunda kalır
  dayStats(no) {
    const o = { total: 0, free: 0, known: 0, wait: 0, learned: 0, begun: false };
    this.dayWords(no).forEach(w => {
      const s = this.state(w);
      o.total++;
      if (s) o.begun = true;
      if (s === 'l') o.wait++; else if (s === 'k' || s === 'b' || (!s && WordProgress.stageOf(w) >= 2)) o.known++; else if (this.isFree(w)) o.free++; else o.learned++;
    });
    return o;
  },
  part(no) { const p = this.packs[no - 1]; return p && this.list && this.words.length === PARTS.total ? PARTS.list.filter(x => (x.from - 1) * PACKET <= p.from).pop() : null; },

  // Çalışılan bölüm (takvimden bağımsız, hesapta durur) ve o an bakılan bölüm (yalnızca ekranda)
  get cur() {
    const no = Number(Store.get('s:gun')) || Number((Store.get('s:paket') || {}).no) || this.nextDay() || 1;
    return Math.min(Math.max(1, no), this.lastDay || 1);
  },
  view: 0,
  get no() { return this.view >= 1 && this.view <= this.lastDay ? this.view : this.cur; },
  look(no) { this.view = no === this.cur ? 0 : no; },
  go2(no) { Store.set('s:gun', no); this.view = 0; },

  // --- Kilitler: 10 / 20 / 30 kelime öğrenilince açılır, bir kez açılan kapanmaz (kelime sonradan unutulsa da). Dönen: açılmış sayılan kelime sayısı
  opened(no, o = this.dayStats(no)) {
    const item = 's:kilit:' + this.id(no), rec = Number(Store.get(item)) || 0;
    if (rec === 1) return 100;                    // eski kayıt: hepsi açık
    const n = o.known + o.learned, all = o.total && n >= o.total, now = all ? 1 : LOCKS.filter(x => n >= x[1]).map(x => x[1]).pop() || 0;
    if (all || now > rec) Store.set(item, now);
    return all ? 100 : Math.max(rec, now);
  },
  lockLeft(ad, no, o = this.dayStats(no)) {
    const need = Math.min(o.total, LOCKS.find(x => x[0] === ad)[1]);
    return this.opened(no, o) >= need ? 0 : Math.max(1, need - o.known - o.learned);
  },

  // --- Parça: bölümün kelimelerinden seçilen kadarı. Kartlarla başlar, bir oyunla tamamlanır.
  get size() { const n = Store.get('s:boy'); return n === 0 || SIZES.includes(n) ? n : SIZES[0]; },   // 0 = Hepsi
  // Önce yarım kalanlar, sonra yeniler: metinde geçenler önde; başlangıç seviyesinde kolaylar önde
  dayLeft(no) {
    const wait = [], free = [];
    this.dayWords(no).forEach(w => { if (this.state(w) === 'l') wait.push(w); else if (this.isFree(w)) free.push([w, this.posOf.get(WordProgress.key(w))]); });
    const easy = this.mode === 'durak' && this.level <= 2, inText = (at) => at < (this.textEnd[Math.floor(at / 50)] || 0);
    const rank = ([w, at]) => (inText(at) ? 0 : 10) + (easy ? Number(w.ydsLevel) || 5 : 0);
    return [...wait, ...free.sort((a, b) => rank(a) - rank(b) || a[1] - b[1]).map(x => x[0])];
  },
  portion(no) {
    const keys = new Set(Store.get('s:parca:' + this.id(no)) || []), words = this.dayWords(no).filter(w => keys.has(WordProgress.key(w)));
    const free = words.filter(w => this.isFree(w)), wait = words.filter(w => this.state(w) === 'l');
    const fresh = words.filter(w => this.isFree(w) || (this.state(w) === 'l' && WordProgress.stageOf(w) < 1)), ready = wait.filter(w => WordProgress.stageOf(w) >= 1);
    return { words, free, fresh, ready, learned: words.filter(w => this.state(w) === 'o').length, step: fresh.length ? 'kart' : ready.length ? 'oyun' : '' };
  },
  start(no = this.no, n = this.partSize(this.dayLeft(no).length)) {
    const left = this.dayLeft(no);
    if (no === this.cur) Store.set('s:atla', this.today());      // yeni kelimeye başlayan, bugünkü hatırlamayı sonraya bırakmıştır
    Store.set('s:parca:' + this.id(no), left.slice(0, n).map(w => WordProgress.key(w)));
    this.go(no);
    if (!currentGameInstance) HomeScreen.render();
  },

  // Sınavdan önceki son hafta: yalnızca tekrar. Haftaya FEW'den az kelimeyle girene yeni kelime açık kalır
  finalWeek(day = Exams.day()) { const x = this.mode === 'gun' ? Exams.mine() : null; if (!x) return false; const n = between(day, x.sinav); return n >= 0 && n <= FINAL_DAYS && !this.openWeek(x.sinav, day); },
  openWeek(exam, day = Exams.day()) {
    const n = between(day, exam), s = Store.get('s:sonhafta');
    if (n < 0 || n > FINAL_DAYS) return false;
    if (Array.isArray(s) && s[0] === exam) return !!s[1];
    return this.all.filter(w => this.state(w) !== 'l' && !this.isFree(w)).length < FEW;
  },
  // Karar haftanın ilk açılışında bir kez yazılır: hafta içinde 30'a ulaşınca kelimeler kapanmasın. Hesabın kaydı alınmadan yazılmaz (bkz. replan)
  keepWeek() {
    const x = this.mode === 'gun' ? Exams.mine() : null, n = x ? between(Exams.day(), x.sinav) : -1, s = Store.get('s:sonhafta');
    if (n < 0 || n > FINAL_DAYS || !this.words.length || (Array.isArray(s) && s[0] === x.sinav)) return;
    const open = this.openWeek(x.sinav);
    if (Store.fresh === this.today()) Store.set('s:sonhafta', [x.sinav, open ? 1 : 0]);
    // İnternetsiz açılış: yalnızca "açık" kararı, zayıf kayıtla yazılır (hesaptaki gerçek karar onu yener); yoksa 30. kelimede kapanırdı
    else if (open && Store.pulled) Store.set('s:sonhafta', [x.sinav, 1], 1);
  },

  // Günün planı: ekrandaki her şey ve sıradaki adım buradan çıkar
  plan(now = Date.now()) {
    this.build();
    const today = this.today(now), d = new Date(now);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    const final = this.finalWeek(), n = this.days(today);
    const checks = [], due = [], learn = [];
    let done = 0;   // bölümlerdeki "öğrenildi" sayılarının toplamı (zaten bilinenler dahil)
    this.all.forEach(w => {
      const s = this.state(w), p = WordProgress.get(w);
      if (s !== 'l' && !this.isFree(w)) done++;
      if (s === 'l') { learn.push(w); return; }
      if (s === 'k') { if (addDays(this.today(Store.items['w:' + WordProgress.key(w)].at), CHECK_DAYS) <= today) checks.push(w); return; }
      if (s === 'b' || this.isFree(w)) return;   // sırası gelmemiş kelime tekrar olarak sorulmaz
      if (p && p.seen && p.seen < start && p.due > 0 && p.due < end) due.push(w);
    });
    due.sort((a, b) => WordProgress.get(a).due - WordProgress.get(b).due);
    const room = Math.max(0, REVIEW_MAX - n.t), c = checks.slice(0, Math.min(room, Math.max(CHECK_MAX, room - due.length)));   // yer varsa hepsi: yazan sayı gerçekten sorulandır
    const reviews = [...due.slice(0, room - c.length), ...c];
    return { no: this.cur, n, final, reviews, dueTotal: due.length, checks: c, learn, done, skipped: Store.get('s:atla') === today };
  },
  // Son 7 günün hatırlama başarısı; az sayıda cevapla yüzde söylenmez
  rate(now = Date.now()) { const s = this.days(addDays(this.today(now), -6)); return { n: s.t, r: s.t >= MIN_SAMPLE ? s.d / s.t : null }; },
  // En çok zorlanılanlar: çok unutulan, aşaması düşük, uzun süredir görülmeyen
  weakest(words, n) {
    const f = (w) => WordProgress.get(w) || { lapses: 0, wrong: 0, stage: 0, seen: 0 };
    return words.filter(w => !this.isFree(w)).sort((a, b) => { const x = f(a), y = f(b); return y.lapses + y.wrong - x.lapses - x.wrong || x.stage - y.stage || x.seen - y.seen; }).slice(0, n);
  },

  // Liman: son yanlışlar öne. Yanlışı olan > görülmüş > aşaması düşük > çok kaçırılan; yanlışlıda en son, yanlışsızda en eski görülen
  harbourWords(words, n) {
    const f = (w) => WordProgress.get(w) || { lapses: 0, wrong: 0, stage: 0, seen: 0 };
    return words.filter(w => !this.isFree(w)).sort((a, b) => { const x = f(a), y = f(b); return (y.wrong > 0) - (x.wrong > 0) || !x.seen - !y.seen || x.stage - y.stage || (y.lapses + y.wrong) - (x.lapses + x.wrong) || (x.wrong ? y.seen - x.seen : x.seen - y.seen); }).slice(0, n);
  },

  // --- Her cevap buradan geçer (WordProgress.record sarılıdır); tekrar kuralı değişmez, yalnızca sayılır
  recorded(word, ok, skill, seen, due, now, fresh = false) {
    if (!Store.uid) return;
    const at = WordStore.scope, key = WordProgress.key(word);
    // Başka bölümden başlatılan parça, ilk kelimesine bakılınca (ya da cevaplanınca) çalışılan bölüm olur; açıp çıkmak yeri değiştirmez
    // from: oyun açıldığındaki bölüm. Oyun açıkken öteki cihaz ilerlediyse eski oyunun cevabı onu geri almaz
    if (at && at.move && at.move !== at.from && at.move !== this.cur) { this.go2(at.move); Store.set('s:atla', this.today()); }
    if (fresh && skill === 'card' && ok && at && at.looks) { this.decide(word, 'l', 1); return; }   // yalnızca bakıldı: öteki cihazda öğrenilmişse onu geri almaz
    const w = 'w:' + key, s = Store.get(w), cap = WordProgress.SKILL_CAP[skill];
    if (fresh && at && at.day && !['card', 'again', 'practice'].includes(skill)) {   // karta bakmadan oyunda tanışılan kelime
      if (!ok) this.decide(word, 'l'); else if (cap > 0) { this.settle(word); Store.set(w, 'o'); this.count('o', 1, now); this.touched(key); }
      return;
    }
    // Parçada kaçan kelime oyunun sonunda bilinince de öğrenilmiş sayılır; hafıza aşaması ilerlemez, yakında yeniden sorulur
    const part = skill === 'practice' && ok && s === 'l' && at && at.part;
    if (!part && (skill === 'card' || skill === 'again' || skill === 'practice')) return;
    if (s === 'k') {
      if (!ok || cap > 0) { Store.set(w, ok ? 'b' : 'l'); this.count('t', 1, now); if (ok) this.count('d', 1, now); }
      return;
    }
    if (s === 'l') { if (ok && (cap > 0 || part)) { Store.set(w, 'o'); this.count('o', 1, now); this.touched(key); } return; }
    if (s === 'b' || this.isFree(word) || (!s && !this.byKey.has(key))) return;
    const d = new Date(now), start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    if (seen > 0 && seen < start && due > 0 && due < start + DAY + 3600000) { this.count('t', 1, now); if (ok) this.count('d', 1, now); }
  },

  // free: elle seçilen bölümler. Sırası gelmemiş ya da "Biliyorum" denmiş kelimede doğru cevap yalnızca alıştırmadır; plan ve 7 gün yoklaması yerinde kalır
  scope(words, free = false) {
    // Sözlük'te olup listede olmayan kelime (kişisel, sonradan eklenen) havuza katılır: katılmazsa favori ya da zorlu olarak sorulup
    // cevabı yazılmıyordu. Fotoğraf listesinin kendi kelimeleri Sözlük'te değildir, onlara kayıt yazılmaz.
    const other = words.filter(w => !this.byKey.has(WordProgress.key(w))), mine = other.length && new Set(WordStore.words), extra = other.filter(w => mine.has(w));
    return { words, all: extra.length ? [...this.all, ...extra] : this.all, from: this.cur, skillOf: (w, skill) => {
      const known = this.state(w) === 'k';
      if (known && (free || skill === 'card' || skill === 'again')) return 'practice';
      if (free && this.isFree(w)) return 'practice';
      return known && skill !== 'practice' ? 'known' : skill;
    } };
  },
  open(id, words, opts = {}, free = false) { if (words.length) launchGame(id, { ...opts, words, scope: this.scope(words, free) }); },
  page(id, opts = {}) {
    if (!this.ready) return showToast('Kelimeler hazırlanıyor, biraz sonra yeniden deneyin.', 'info');   // sıra bilinmeden düzey ya da plan yazılmasın
    launchGame(id, { ...opts, scope: this.scope(this.all.length ? this.all : WordStore.getAllWords()) });
  },

  // Sırası gelen iş; Ana Menü, Atölye ve sarı düğme aynı yerden okur
  now(p = this.plan(), no = this.no) {
    const day = this.dayStats(no), left = day.free + day.wait, q = this.portion(no), here = no === this.cur;
    const kind = here && p.reviews.length && !p.skipped ? 'tekrar' : !left ? 'tamam' : p.final && q.step !== 'oyun' ? 'son' : q.step || 'sec';
    return { kind, no, day, left, q, here, p };
  },
  // Hatırlamadan sonra ne geleceği; bölüm bittiyse yeni kelimesi kalmamıştır, sıradaki bölüm söylenir
  after(s) {
    const W = this.W, n = s.left ? 0 : this.nextDay(s.no);
    return s.left ? `Ardından ${s.no}. ${W.in} yeni kelimeleri gelir.` : n ? `Ardından ${n}. ${W.e} geçebilirsiniz.` : 'Günün yeni kelimeleri bitti.';
  },
  go(no = this.no) {
    const s = this.now(this.plan(), no);
    if (s.kind === 'tekrar') this.review(s.p);
    else if (s.kind === 'kart') { const scope = this.scope(s.q.fresh); scope.looks = true; scope.move = no; launchGame('yds-kart', { words: s.q.fresh, game: no, scope }); }
    else if (s.kind === 'oyun') this.play('multiple-choice', true, no);
    else if (s.kind === 'son') this.lastWeek();
    else if (s.kind === 'sec') this.start(no);
    else if (s.kind === 'tamam' && s.here) { const next = !s.p.final && this.nextDay(no); if (next) { this.go2(next); HomeScreen.render(); } else this.lastWeek(); }
    else if (s.kind === 'tamam') this.dayCards(no);
  },
  review(p = this.plan()) { this.open('yds-tekrar', p.reviews.slice(0, TURN), { title: 'Hatırlama' }); },
  lastWeek() {
    // Az önce sorulanlar ve son 3 günde bilinenler sona kalır, en eski sorulan önce: art arda günlerde aynı kelimeler gelmez
    const now = Date.now(), from = addDays(this.today(), -2), fresh = (w) => { const p = WordProgress.get(w); return !!p && (now - p.seen < 30 * 60000 || (p.streak > 0 && this.today(p.seen) >= from)); };
    const late = this.all.filter(w => !this.isFree(w) && fresh(w)).sort((a, b) => WordProgress.get(a).seen - WordProgress.get(b).seen);
    const words = [...this.weakest(this.all.filter(w => !fresh(w)), TURN), ...late].slice(0, TURN);
    if (words.length < 4) return showToast('Önce birkaç kelime öğrenin.', 'info');
    this.open('yds-tekrar', words, { title: 'Hatırlama' });
  },

  // Pekiştirme: süren parça varsa onun kelimeleri (sarı düğme parçayı tamamlar), yoksa bölümün çalışılmış kelimeleri
  play(id, exact = false, no = this.no) {
    const q = this.portion(no), g = this.GAMES.find(x => x[0] === id), known = (w) => ['k', 'b'].includes(this.state(w));
    if (id === 'flashcards') return this.dayCards(no);
    const seen = this.dayWords(no).filter(w => !this.isFree(w) && !known(w) && (this.state(w) !== 'l' || WordProgress.stageOf(w) >= 1));
    // Pekiştirin kutuları ne durumda olunursa olsun bölümün bütün kelimelerini sorar (kalan birkaç kelimeye takılmaz)
    const rest = this.finalWeek() ? [] : this.dayWords(no).filter(w => WordProgress.stageOf(w) < 1 && !known(w)), whole = [...new Set([...q.ready, ...rest, ...seen])];
    if (!exact || !q.ready.length) return this.dayGame(id, no, whole, g);
    // Parçada çok az kelime kaldıysa bölümün öteki çalışılmış kelimeleri araya girer: tek kelime üst üste sorulmaz
    const min = id === 'matching' ? g[3] : MIN_DAY, words = [...new Set([...q.ready, ...seen, ...this.dayWords(no).filter(known), ...this.all.filter(w => this.state(w) === 'o')])].slice(0, Math.max(min, q.ready.length));
    if (words.length < g[3]) return showToast(`${g[1]} için en az ${g[3]} kelime gerekiyor. Başka bir oyun seçin.`, 'info');
    const scope = this.scope(words, true);
    scope.part = true; scope.left = () => q.ready.filter(w => this.state(w) === 'l'); scope.move = no;
    launchGame(id, { words, scope });
  },
  // Önce kartına bakılıp tamamlanmayanlar, sonra hiç bakılmayanlar, en sonda öğrenilenler. Yeni kelimeyi bilen öğrenmiş sayılır, bilemeyen onu öğrenileceklere ekler.
  dayGame(id, no, words, g) {
    // "Eş anlamlısını sor" açıksa bölümün eş anlamlısı olan kelimeleri, eş anlamlısıyla sorulur
    const last = this.finalWeek(), syn = SynonymMode.on && SYN_GAMES.includes(id) ? [...new Set([...words, ...this.dayWords(no)])].filter(w => synonymsOf(w).length && !(last && this.isFree(w))) : [];
    const useSyn = syn.length >= Math.max(6, g[3]);
    if (useSyn) words = syn;
    else if (SynonymMode.on) showToast('Bu bölümde eş anlamlısı olan kelime az; oyun Türkçe anlamı soruyor.', 'info');
    if (words.length < MIN_DAY && !useSyn) words = [...new Set([...words, ...this.dayWords(no).filter(w => !this.isFree(w)), ...this.all.filter(w => this.state(w) === 'o')])].slice(0, MIN_DAY);
    if (words.length < g[3]) return showToast(this.finalWeek() ? 'Sınav haftasında yeni kelime açılmıyor; burada baktığınız kelime yok.' : `${g[1]} için en az ${g[3]} kelime gerekiyor. Başka bir oyun seçin.`, 'info');
    const scope = this.scope(words, true), skillOf = scope.skillOf;
    scope.day = true; scope.syn = useSyn;
    scope.skillOf = (w, skill) => (this.isFree(w) ? skill : skillOf(w, skill));
    // Eş anlamlısı sorulurken önce çalışılmış kelimeler gelir: hiç görülmemiş kelimenin eş anlamlısı tahminle bulunurdu
    scope.rank = useSyn ? (w) => (this.state(w) === 'l' ? 0 : this.isFree(w) ? 1 : 0.5) : (w) => (WordProgress.stageOf(w) < 1 ? 1 : this.state(w) === 'l' ? 0 : 2);
    launchGame(id, { words, scope });
  },
  // Kartlar: ne durumda olunursa olsun ayar ekranı çıkmadan bölümün BÜTÜN kartları açılır; bakılmayanlar önce, bilinenler sonda.
  // Soru sormaz, parçayı tamamlamaz; anlamına bakılan yeni kelime öğrenilecekler arasına girer, öteki oyunlar da onu sorar.
  dayCards(no) {
    const q = this.portion(no), mine = new Set(q.fresh), known = (w) => ['k', 'b'].includes(this.state(w)), rank = (w) => (mine.has(w) ? 0 : known(w) ? 3 : WordProgress.stageOf(w) < 1 ? 1 : 2);
    const last = this.finalWeek(), words = this.dayWords(no).filter(w => !last || !this.isFree(w)).map((w, i) => [rank(w), i, w]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
    if (!words.length) return showToast(`${no}. günde tekrar edilecek kart yok. Sınav haftasında yeni kelime açılmıyor.`, 'info');
    const scope = this.scope(words, true), skillOf = scope.skillOf;
    scope.looks = true;
    scope.skillOf = (w, skill) => (skill === 'card' && this.isFree(w) ? skill : skillOf(w, skill));
    if (q.fresh.length) scope.move = no;
    launchGame('yds-kart', { words, scope });
  },
  // Kendi seçtiklerinde Ağaç da listeyi bitirir ("Sıradaki ağaç"); zamanı gelen önce
  playOwn(game, pool) {
    const words = this.playWords(pool), free = ['gunler', 'favori'].includes(pool), now = Date.now();
    if (game !== 'matching' || !words.length) return this.open(game, words, {}, free);
    // Sıra: zamanı gelen, öteki, son bir günde sorulan (yeniden açınca aynıları gelmesin). 1,5'in altında kalmalı: ScopeTour.sorted bu turda sorulanı 1,5'e koyar
    const rank = (w) => { const p = WordProgress.get(w); return !p || !p.seen ? 0.5 : p.due > 0 && p.due <= now ? 0 : now - p.seen < DAY ? 1 : 0.5; };
    launchGame(game, { words, scope: { ...this.scope(words, free), whole: true, rank } });
  },
  // Kendi seçtiğim kelimeler: bugün öğrenilenler, bütün öğrenilenler ("öğrenildi" sayısıyla aynı) ya da seçilen bölümler
  playWords(pool = this.pool) {
    if (pool === 'gunler') return this.daysWords(this.myDays());
    if (pool === 'favori') return this.favWords();
    if (pool === 'zorlu') return [...new Map(WordStore.getDifficultWords().map(w => [WordProgress.key(w), w]))].map(([k, w]) => this.byKey.get(k) || w);
    const today = this.today();
    return this.all.filter(w => {
      if (this.state(w) === 'l' || this.isFree(w)) return false;
      const x = Store.items['w:' + WordProgress.key(w)], g = WordProgress.get(w);
      return pool === 'hepsi' || (x && x.v ? this.today(x.at) : g && this.today(g.seen)) === today;
    });
  },
  pool: 'bugun',
  // Yıldızlı kelimeler; sınav haftasında yeni kelime açılmaz
  favWords() {
    const by = new Map(Dictionary.fav().map(w => [WordProgress.key(w), w]));
    const last = this.finalWeek();
    return [...by].map(([k, w]) => this.byKey.get(k) || w).filter(w => !(last && this.isFree(w)));
  },
  // Seçilen bölümler kelimeleriyle durur: numaralar boy değişince kayar, ilk kelimenin yeri kaymaz
  myDays() { const d = Store.get('s:gunler'); return (Array.isArray(d) ? d : []).filter(no => no >= 1 && no <= this.lastDay); },
  daysWords(days, all = !!Store.get('s:gunhepsi')) { const last = this.finalWeek(); return [...new Set(days.flatMap(no => this.dayWords(no)))].filter(w => (all || !['k', 'b'].includes(this.state(w))) && !(last && this.isFree(w))); },   // sınav haftasında yeni kelime açılmaz
  daysText(days) {   // 1, 3-5, 60
    const out = [];
    days.forEach(no => { const l = out[out.length - 1]; if (l && l[1] === no - 1) l[1] = no; else out.push([no, no]); });
    const t = out.map(([a, b]) => a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a}-${b}`);
    return t.length > 5 ? `${t.slice(0, 4).join(', ')} ve diğerleri` : t.join(', ');
  },
  // [oyun, ad, ne yapılır, gereken en az kelime, kısa ad, ne kazandırır]
  GAMES: [['flashcards', 'Kelime Kartları', 'Karta dokunun, anlamını görün. Ok ile sıradaki karta geçin.', 1, 'Kartlar', 'Kelimelerle tanıştırır. Öğrenilmiş sayılması için sonra bir oyun oynayın.', 'Karta dokunun, anlamını görün'],
    ['multiple-choice', 'Çoktan Seçmeli', 'Kelimenin anlamını dört şıktan seçin.', 4, 'Şıklar', 'Anlamı tanımaya alıştırır.', 'Dört anlamdan doğrusunu seçin'],
    ['fill-blanks', 'Boşluk Doldurma', 'Cümledeki boşluğa uyan kelimeyi bulun.', 4, 'Boşluk', 'Kelimeyi cümle içinde kullanmayı öğretir; sınavda da böyle sorulur.', 'Cümleye uyan kelimeyi bulun'],
    ['matching', 'Kelime Ağacı', 'Önce kelimeye, sonra anlamına dokunun. Her doğru eşleşme ağaca bir yaprak ekler.', 6, 'Ağaç', 'Çok kelimeyi kısa sürede tekrar ettirir.', 'Kelimeyi anlamıyla eşleştirin'],
    ['time-attack', 'İnfilak', 'Bomba patlamadan kelimenin anlamını seçin. Bilirseniz bomba sıradakine geçer; cevabı hep siz verirsiniz.', 4, 'İnfilak', 'Kelimeyi çabuk hatırlamaya alıştırır.', 'Bomba patlamadan anlamı seçin']],
  TESTS: { Quiz: ['Öğrendiğiniz kelimelerden 10 karışık soru. Dinleme de var.', 'Nerede zorlandığınızı gösterir.', '10 karışık soru, dinleme de var'],
    Deneme: ['20 soruyu 20 dakikada çözün. Doğrular ve yanlışlar en sonda gösterilir.', 'Sınav düzenine ve süreye alıştırır.', '20 dakikada 20 soru çözün'],
    Paragraf: ['Kısa bir metin okuyup 4 soru cevaplayın. Bilmediğiniz kelimeye dokununca anlamı çıkar.', 'Kelimeleri okurken tanımanızı sağlar.', 'Metni okuyun, 4 soruyu cevaplayın'] },
  // Sözlük → "Favorileri çalış" / "Zorlu kelimeleri çalış": aynı pencere, o liste seçili açılır
  playFavs(pool = 'favori') {
    if (!this.ready) return showToast('Kelimeler hazırlanıyor, biraz sonra yeniden deneyin.', 'info');
    this.build();
    if (pool === 'favori' && !this.favWords().length) return showToast('Sınav haftasında yeni kelime açılmıyor. Favorilerinizde daha önce çalıştığınız kelime yok.', 'info');
    this.pool = pool;
    this.sheet('play');
  },
  // Kelime seçerek oynama (Ben → Kendi seçtiğim kelimeler)
  gamesHtml() {
    this.build();
    const days = this.myDays(), n = { gunler: this.playWords('gunler').length, bugun: this.playWords('bugun').length, hepsi: this.playWords('hepsi').length, favori: this.playWords('favori').length, zorlu: this.playWords('zorlu').length };
    // Bugün henüz kelime öğrenilmediyse önceki günlerin kelimeleri gelir
    if (['gunler', 'favori', 'zorlu'].includes(this.pool) && !n[this.pool]) this.pool = 'bugun';
    const pool = this.pool === 'bugun' && n.bugun < 4 && n.hepsi > n.bugun ? 'hepsi' : this.pool, count = n[pool];
    const off = this.GAMES.filter(g => count < g[3]), tab = (id, name) => `<button type="button" data-yds="pool" data-pool="${id}" aria-pressed="${pool === id}" ${n[id] ? '' : 'disabled'}>${name}<b>${num(n[id])}</b></button>`;
    const hard = this.all.filter(w => WordProgress.isStubborn(WordProgress.get(w))).length, twins = TwinPairs.ready(WordStore.getWords());
    return `<section class="yds-play">
      ${n.hepsi ? `<div class="yds-pool" role="group" aria-label="Hangi kelimelerle?">${tab('bugun', 'Bugün öğrendiklerim')}${tab('hepsi', 'Bütün öğrendiklerim')}</div>` : ''}
      ${n.favori || n.zorlu ? `<div class="yds-pool">${n.favori ? tab('favori', 'Favorilerim') : ''}${n.zorlu ? tab('zorlu', 'Zorlu kelimelerim') : ''}</div>` : ''}
      <div class="yds-pool"><button type="button" class="yds-gun" data-yds="choose" aria-pressed="${pool === 'gunler'}"><span>${n.gunler ? `Seçtiklerim: ${this.daysText(days)}. ${this.W.ad}<b>${num(n.gunler)}</b>` : `İstediğim ${this.mode === 'gun' ? 'günleri' : 'durakları'} seç`}</span>${CHEV}</button></div>
      ${pool === 'zorlu' ? '<p class="hs-sub">Art arda iki kez doğru bildiğiniz kelime bu listeden çıkar.</p>' : ''}
      <div class="raf bes">${this.GAMES.map(([id, name, , min, ad]) => `<button type="button" data-yds="play" data-game="${id}" data-pool="${pool}" aria-label="${name}" ${count < min ? 'disabled' : ''}>${Art.game(id)}<b>${ad}</b></button>`).join('')}</div>
      ${off.length ? `<p class="hs-sub">${!count ? `İlk kelimelerinizi öğrenince ya da ${this.W.ad} seçince açılır.` : `${[4, 6].map(k => [off.filter(g => g[3] === k).map(g => g[4]).join(', '), k]).filter(x => x[0]).map(([a, k]) => `${a} için en az ${k}`).join('; ')} kelime gerekiyor.`}</p>` : ''}
      ${hard && pool === 'zorlu' ? `<button type="button" class="hs-item" data-yds="stubborn"><span class="hs-t"><b>En çok unuttuklarım</b><small>${num(Math.min(hard, StubbornReviewGame.SIZE))} kelime, önce hatırlatılır, sonra sorulur</small></span>${CHEV}</button>` : ''}
      ${twins ? `<button type="button" class="hs-item" data-yds="twins"><span class="hs-t"><b>Birbirine benzeyenler</b><small>Yazımı yakın kelimeleri ayırın</small></span>${CHEV}</button>` : ''}</section>`;
  },

  // ------------------------------------------------------------------------------------------ Paragraf, Deneme, Quiz
  // Bölüme düşen metinler: elli kelimeye bir metin; metnin kelimeleri hangi bölümde bitiyorsa oradadır. İlki Paragraf'ın, ikincisi Deneme'nin
  // Çok kolay kelimeler atlanınca bir güne ikiden çok metin düşer: sığmayan metin sıradaki günlere kayar, hiçbiri kaybolmaz
  textsOf(no) {
    if (!this.texts || !this.list) return [];
    if (this.shared?.packs !== this.packs || this.shared.texts !== this.texts) {
      const wait = [], days = this.packs.map(p => {
        for (let h = Math.floor(p.from / 50); h * 50 < p.to; h++) {
          const end = this.textEnd[h], g = this.texts.gun[Math.floor(h / 2) + 1], t = g && (h % 2 ? g.d : g);
          if (t && end && end - 1 >= p.from && end <= p.to) wait.push(t);
        }
        return wait.splice(0, 2);
      });
      this.shared = { packs: this.packs, texts: this.texts, days };
    }
    return this.shared.days[no - 1] || [];
  },
  textOf(no) { return this.textsOf(no)[0] || null; },
  examText(no) { return this.textsOf(no)[1] || null; },
  nextText(no) { for (let i = no + 1; i <= Math.min(this.lastDay, no + 6); i++) if (this.textOf(i)) return i; return 0; },
  learnedOf(no) { return this.dayWords(no).filter(w => this.state(w) !== 'l' && !this.isFree(w)); },
  best(ad, no) { const v = Store.get({ Quiz: 's:quiz:', Deneme: 's:den:', Paragraf: 's:par:' }[ad] + this.id(no)); return typeof v === 'number' ? v : null; },
  // Rafın altındaki yazı: kilitliyse kalan kelime, çözüldüyse en iyi sonuç, değilse soru sayısı
  examNote(ad, no, o) {
    if (ad === 'Paragraf' && !this.textOf(no)) { const n = this.nextText(no); return n ? `${n}. ${this.W.de}` : 'Hazırlanıyor'; }
    const left = this.lockLeft(ad, no, o);
    if (left) return `${left} kelime kaldı`;
    const best = this.best(ad, no), n = ad === 'Quiz' ? Math.min(YdsQuizGame.WORDS, o.total) : ad === 'Deneme' ? 20 : 4;
    return best === null ? `${n} soru` : `${best} / ${n}`;
  },
  exam(ad, no = this.no) {
    if (ad === 'Paragraf' && !this.textOf(no)) { const n = this.nextText(no); return showToast(n ? `Bu ${this.W.in} metni yok. Sıradaki metin ${n}. ${this.W.de}.` : 'Paragraf hazırlanıyor.', 'info'); }
    if (this.lockLeft(ad, no)) return this.sheet('kilit', no, ad);
    if (this.intro(ad)) return this.sheet('oyun', no, ad);
    const id = this.id(no), title = `${no}. ${this.W.ad}`;
    if (ad === 'Paragraf') this.open('yds-paragraf', this.dayWords(no), { no, id, title, text: this.textOf(no) });
    else if (ad === 'Deneme') this.open('yds-deneme', this.dayWords(no), { no, id, title, pool: this.learnedOf(no), text: this.examText(no) }, true);
    else this.open('yds-quiz', this.dayWords(no), { no, id, title, pool: this.learnedOf(no) }, true);
  },
  // Sınav haftasında yeni kelime açılmadığı için kilit de açılamaz: Quiz, Deneme ve Paragraf en son açık olan günden gelir
  examDay(ad, no) {
    if (!this.finalWeek() || (this.lockLeft(ad, no) === 0 && (ad !== 'Paragraf' || this.textOf(no)))) return no;
    for (let i = no - 1; i > 0; i--) if (this.lockLeft(ad, i) === 0 && (ad !== 'Paragraf' || this.textOf(i))) return i;
    return no;
  },
  // Sıradaki çözülmemiş ve açık olan sınav: Quiz → Deneme → Paragraf (after: az önce bitenden sonrakiler). Yoksa bağlantı çıkmaz.
  nextExam(no, after = '') {
    const list = LOCKS.map(x => x[0]);
    return list.slice(list.indexOf(after) + 1).find(ad => (ad !== 'Paragraf' || this.textOf(no)) && !this.lockLeft(ad, no) && this.best(ad, no) === null) || '';
  },
  // Sonuç ekranının altındaki tek bağlantı; limandaki deneme bölümün denemesi değildir
  addNextExam(root, no, id, after) {
    const ad = String(id) === String(this.id(no)) && this.nextExam(no, after), foot = root && root.querySelector('.ls-foot');
    if (!ad || !foot) return;
    foot.insertAdjacentHTML('beforeend', `<button type="button" class="wk-link" id="yds-sonra">Sırada ${ad} var, ${this.examNote(ad, no, this.dayStats(no))}</button>`);
    $('yds-sonra').addEventListener('click', () => this.toExam(ad, no));
  },
  // again: sınavdan sonra dönülecek bölüm sonu sayfası (orada tempo sorusu cevapsız kaldı)
  toExam(ad, no, again = this.again) { this.again = ''; closeGame(); setTimeout(() => { this.exam(ad, no); this.again = again || ''; }, 0); },
  // Kilitli kutuda: aynı sınavın açık ve çözülmemiş olduğu en yakın önceki bölüm
  openExam(ad, no) {
    for (let i = no - 1; i > 0; i--) if ((ad !== 'Paragraf' || this.textOf(i)) && !this.lockLeft(ad, i) && this.best(ad, i) === null) return i;
    return 0;
  },
  // Oyuna ilk dokunuşta kısa anlatım; sonra doğrudan açılır
  intro(id) { return !Store.get('s:bilgi:' + id); },

  // ------------------------------------------------------------------------------------------ Limanlar
  // En son biten ve uğranmamış liman: { k, from, to, id } ya da null
  harbour() {
    const o = this.dayStats(this.cur), k = Math.floor((this.cur - (o.free + o.wait ? 1 : 0)) / CHAPTER);
    if (k < 1) return null;
    const h = this.harbourAt(k);
    return Store.get('s:liman:' + h.id) === undefined && this.learnedIn(h).length >= 20 && h.whole ? h : null;
  },
  harbourAt(k) {
    const every = CHAPTER, from = (k - 1) * every + 1, to = k * every;
    return { k, from, to, id: this.id(to), whole: Array.from({ length: every }, (_, i) => Store.get('s:bitti:' + this.id(from + i))).every(Boolean) };
  },
  learnedIn(h) { const out = []; for (let no = h.from; no <= h.to; no++) out.push(...this.learnedOf(no)); return out; },

  // ------------------------------------------------------------------------------------------ Ekranlar
  waitHtml(text, late) { return `<p class="hs-lead yol-bekle${late ? ' late' : ''}">${text}</p>`; },
  // Yeniden çizilince odak aynı düğmede kalsın
  paint(box, html, step) {
    if (box.lastHtml === html && box.firstChild) return;
    const f = box.contains(document.activeElement) ? document.activeElement.dataset : null, same = f && f.yds ? `[data-yds="${f.yds}"]${f.by ? `[data-by="${f.by}"]` : ''}${f.size ? `[data-size="${f.size}"]` : ''}` : '';
    box.innerHTML = box.lastHtml = html;
    if (same) box.querySelector(same)?.focus({ preventScroll: true });
    else if (f && f.odak !== undefined) focusText(box.querySelector('h1'));
    if (box.shown && box.shown !== step && !(f && (f.by || f.size))) TapGuard.arm(box);
    box.shown = step;
  },
  row(act, icon, title, sub) { return `<button type="button" class="hs-item" data-yds="${act}">${svg(ICON[icon])}<span class="hs-t"><b>${title}</b><small>${sub}</small></span>${CHEV}</button>`; },

  // Ana Menü
  home() {
    const box = $('yol');
    if (!box) return;
    if (AuthStore.wordState !== 'hazir') return this.paint(box, '', '');   // durum yazısı ekranın üstündedir (#words-state)
    if (!this.ready) return this.paint(box, this.waitHtml(this.needNet ? 'Bağlantı bekleniyor. Gelince kelimeler kendiliğinden açılır.' : 'Kelimeler hazırlanıyor. İlk açılışta biraz sürebilir.', true), 'bekle');
    this.keepWeek();
    this.replan();
    const p = this.plan();
    if (!this.all.length || !WordStore.words.length) return this.paint(box, '', 'bos');
    // Hatırlama sırada: cümleler şimdiden iner, dokununca beklenmez
    if (p.reviews.length && !SentenceBank.map && !this.early) { this.early = true; setTimeout(() => SentenceBank.load(), 400); }
    const no = this.cur, s = this.now(p, no), W = this.W, gun = this.mode === 'gun', x = gun ? Exams.mine() : null, days = x ? between(Exams.day(), x.sinav) : 0;
    const done = s.day.known + s.day.learned, f = s.day.total ? done / s.day.total : 0, port = this.harbour();
    let art;
    const c = this.chapter(no), len = c.to - c.from + 1, rest = c.to - no, soon = x && days <= COUNTDOWN;
    if (gun) art = Art.route((no - c.from + f) / len, `${no}. gün`, [5, 8].filter(d => d < len).map(d => [(d - 1) / len, c.from + d - 1]));
    else art = Art.stops(no, f, this.lastDay);
    const top = soon ? `<p>${escapeHtml(Exams.name(x))}, ${Exams.weekday(x.sinav)}</p><h1>${days ? `${num(days)} gün kaldı` : 'Sınav bugün'}</h1>` : c.name ? `<p>${c.k}. bölüm</p><h1>${c.name}</h1>` : `<h1>${c.k}. bölüm</h1>`;
    // Bölümün sonu; sınav yaklaşana kadar tarihi de burada yazar
    const tight = soon && gun && rest * 7 / Math.max(1, 7 - (this.plan0.off || []).length) > Math.max(0, days - 1 - (this.openWeek(x.sinav) ? 0 : FINAL_DAYS));   // bölüm, yeni kelimenin kesildiği son haftadan önce bitmiyor: iki sayı çelişmesin
    const end = tight ? '' : `<p class="yol-son">${gun ? (rest ? `Fenere ${rest} gün kaldı.` : 'Bölümün son günü.') : rest ? `Bölümün sonuna ${rest} durak kaldı.` : 'Bölümün son durağı.'}${x && !soon ? ` Sınavınız ${Exams.short(x.sinav)}'${Exams.on(x.sinav)}.` : ''}${gun && Exams.gone() ? ' Sınavınız geçti, yenisini Ben bölümünden seçebilirsiniz.' : ''}</p>`;
    const fresh = Store.get('s:yenisayi'), told = gun && fresh && fresh[0] === this.today() && fresh[1] === this.packSize ? `<p class="yol-son">${fresh[3] === 0 ? '' : `Sınava kalan güne göre yeni sayınız ${this.started(s.day) && this.packSize !== s.day.total ? `${num(fresh[1])}, sıradaki günden başlar` : `günde ${num(fresh[1])} kelime`}. `}${fresh[2] ? 'Sınava kadar bütün kelimeler yetişmeyebilir; sınavda en çok çıkanlar önce gelir.' : ''}</p>` : end;
    const go = (t) => `<button type="button" class="hs-go" id="hs-start" data-yds="home">${t}</button>`, link = (act, t) => `<button type="button" class="yds-link" data-yds="${act}">${t}</button>`;
    const bar = `<p class="yol-sira"><b>${no}. ${W.ad}</b><span>${num(done)} / ${num(s.day.total)}</span></p><div class="yds-bar" aria-hidden="true"><b style="width:${f * 100}%"></b></div>`;
    const word = (n) => `${num(n)} kelime`;
    const off = this.restDay() && !p.n.o && !p.n.t ? '<p class="yol-alt">Bugün dinlenme gününüz. İsterseniz yine de çalışabilirsiniz.</p>' : '';   // o gün hiç çalışılmadıysa
    // Bugün biten gün, gün sonu sayfasından dönülünce de sıradakine başlanana kadar yazar. Hatırlama beklerken "gün bitti" denmez, kelimeleri bitti denir
    const last = Store.get('s:bugunbitti'), had = last ? this.packs.findIndex(d => String(d.id) === String(last[1])) + 1 : 0;
    const bitti = had && (had === no ? !s.left : !s.day.begun) && this.doneToday(had, p) ? `${had}. gün${p.reviews.length ? 'ün kelimeleri' : ''} bitti` : '';
    let body;
    if (s.kind === 'tekrar') body = `<h2>${p.n.t ? 'Hatırlamaya devam' : p.reviews.length > TURN ? 'Önce hatırlama' : 'Önce kısa bir hatırlama'}</h2>${off || `<p class="yol-alt">${p.final ? 'Sınav haftasında yalnızca öğrendikleriniz sorulur' : bitti || (p.n.t ? `Bugün ${num(p.n.t)} eski kelime soruldu` : this.after(s).slice(0, -1))}</p>`}${go(this.askText(p))}${link('skip', 'Şimdilik geç')}${gun && Exams.gone() ? '<p class="yol-son">Sınavınız geçti, yenisini Ben bölümünden seçebilirsiniz.</p>' : ''}`;
    else if (s.kind === 'son') body = `<h2>Son hafta: yalnızca tekrar</h2><p class="yol-alt">Yeni kelime açılmıyor, öğrendikleriniz tazeleniyor</p>${go('Öğrendiklerimi hatırla')}`;
    else if (s.kind === 'tamam') { const n = !p.final && this.nextDay(no); body = bar + (bitti ? `<h2>${bitti}</h2>${n && !p.reviews.length ? '<p class="yol-alt">İsterseniz sıradaki güne şimdiden geçebilirsiniz.</p>' : ''}` : '') + go(n ? `${n}. ${W.e} geç` : 'Öğrendiklerimi hatırla') + (n ? told : ''); }
    else body = (bitti && s.kind === 'sec' ? `<h2>${bitti}</h2>${p.reviews.length ? '' : '<p class="yol-alt">İsterseniz sıradaki güne şimdiden başlayabilirsiniz.</p>'}` : '') + bar + off + (s.kind === 'oyun' || (s.kind === 'kart' && s.q.free.length < s.q.words.length) ? `<p class="yol-alt">${this.partText(s.q)}</p>` : '')
      + go(s.kind === 'sec' ? (gun ? `${no}. güne ${done ? 'devam et' : 'başla'}` : `${word(this.partSize(s.left))}ye başla`) : gun ? `${no}. güne devam et` : 'Kaldığım yerden devam et') + told;
    const rows = [
      port ? this.row('harbour', 'anchor', `${port.k}. liman`, `${port.from}. - ${port.to}. ${W.ad} için toparlanma`) : '',
      s.kind !== 'tekrar' && p.reviews.length ? this.row('review', 'repeat', 'Eski kelimeleri hatırlayın', word(Math.min(p.reviews.length, TURN))) : '',
      !gun ? this.row('setup', 'days', 'Sınav planı kurun', 'İsterseniz gün gün ilerleyin') : ''].filter(Boolean).slice(0, 2).join('');
    this.paint(box, `<div class="yol ${gun ? 'gun' : 'durak'}"><div class="yol-ust">${art}<div class="yol-yazi">${top}</div></div><div class="yol-panel">${body}${rows ? `<div class="yol-satir">${rows}</div>` : ''}</div></div>`, s.kind + no);
  },
  // Gün düzeninde, bölüm bugün bitti mi: ertesi gün yazmaz; son haftada hatırlama beklerken de yazmaz
  doneToday(no, p) { const b = Store.get('s:bugunbitti'); return !(p.final && p.reviews.length) && this.mode === 'gun' && !!b && b[0] === this.today() && String(b[1]) === String(this.id(no)); },
  // Bugün hatırlamaya başlanmışsa "daha": biten tur sayılmamış gibi görünmesin. Bekleyenin toplamı yazılmaz
  askText(p) { const n = `${num(Math.min(p.reviews.length, TURN))} kelime`; return p.n.t ? `${n} daha hatırlayın` : `${n}yi hatırlayın`; },
  // Kartlarına bakılan kelime oyunla tamamlanır: sayaç 0'da durunca nedeni yazsın
  partText(q) { return q.fresh.length ? `Bakacağınız ${num(q.fresh.length)} kart kaldı.` : q.learned ? `Bu turda ${num(q.ready.length)} kelime kaldı. Oyunla tamamlayın.` : `${num(q.ready.length)} kelimeye baktınız. Bir oyunla tamamlayın.`; },
  // Sona 10'dan az kelime kalacaksa bu parçaya katılır (65 = 20 + 20 + 25): az kelimelik parça bilinenlerle 10'a tamamlanıyor, aynı gün yeniden soruluyordu
  partSize(left) { return this.size && left - this.size >= MIN_DAY ? this.size : left; },

  // Atölye
  panelHtml(s) {
    const { kind, no, day, left, q, here, p } = s, W = this.W, done = day.known + day.learned, word = (n) => `${num(n)} kelime`;
    const text = (t) => `<p class="yds-met">${t}</p>`, go = (t) => `<button type="button" class="hs-go" data-yds="go">${t}</button>`, link = (act, t) => `<button type="button" class="yds-link" data-yds="${act}">${t}</button>`;
    const change = link('drop', 'Sayıyı değiştir');
    let body = '';
    if (kind === 'tekrar') body = text(p.n.t ? `Bugün ${num(p.n.t)} eski kelime soruldu.${p.final ? '' : ` ${this.after(s)}`}` : p.final ? 'Sınav haftasında yalnızca öğrendikleriniz sorulur.' : `${p.reviews.length > TURN ? 'Önce hatırlama' : 'Önce kısa bir hatırlama'}. ${this.after(s)}`) + go(this.askText(p)) + link('skip', 'Şimdilik geç');
    else if (kind === 'tamam') { const next = !p.final && this.nextDay(no); body = here ? go(next ? `${next}. ${W.e} geç` : 'Öğrendiklerimi hatırla') : go('Yeniden çalış'); }
    else if (kind === 'son') body = text('Sınav haftasında yeni kelime açılmıyor. Öğrendiklerinizi tazeleyin.') + go('Öğrendiklerimi hatırla');
    else if (kind === 'kart') body = text(this.partText(q)) + go(q.free.length < q.words.length ? 'Kaldığım yerden devam et' : `${word(q.words.length)}ye başla`) + change;
    else if (kind === 'oyun') body = text(this.partText(q)) + go('Şıklarla tamamla') + change;
    else {
      const sizes = SIZES.filter(n => left - n >= MIN_DAY), n = this.partSize(left), size = sizes.includes(n) ? n : 0, cards = this.dayLeft(no).slice(0, n).some(w => WordProgress.stageOf(w) < 1);
      body = `${sizes.length ? `<div class="yds-sizes" role="group" aria-label="Kaç kelime çalışalım?">${[...sizes, 0].map(k => `<button type="button" data-yds="size" data-size="${k}" aria-pressed="${k === size}">${k || 'Hepsi'}</button>`).join('')}</div>` : ''}${go(cards ? `${word(n)}ye başla` : `${word(n)}yi oyunla tamamla`)}`;
    }
    return `<div class="yds-panel">
      <div class="yds-gun-sec"><button type="button" data-yds="step" data-by="-1" aria-label="Önceki ${W.ad}" ${no > 1 ? '' : 'disabled'}>${svg(ICON.left)}</button>
        <button type="button" class="ad" data-yds="grid" aria-haspopup="dialog" aria-label="${no}. ${W.ad}, listeyi aç"><h1>${no}. ${W.ad}</h1></button>
        <button type="button" data-yds="step" data-by="1" aria-label="Sonraki ${W.ad}" ${no < this.lastDay ? '' : 'disabled'}>${svg(ICON.chev)}</button></div>
      <div class="yds-bar" aria-hidden="true"><b style="width:${day.total ? done / day.total * 100 : 0}%"></b></div>
      <p class="yds-count"><span>${num(done)} öğrenildi</span><span>${p.final && day.free ? '' : left ? `Kalan ${num(left)}` : `${W.ad === 'gün' ? 'Gün' : 'Durak'} tamam`}</span></p>
      ${body}${here ? '' : link('back', `${this.cur}. ${W.e} dön`)}</div>`;
  },
  shelf(day, now) {
    return `<div class="raf uc">${LOCKS.map(([ad]) => { const no = this.examDay(ad, day), o = no === day ? now : this.dayStats(no), none = ad === 'Paragraf' && !this.textOf(no), left = !none && this.lockLeft(ad, no, o), note = this.examNote(ad, no, o), best = !left && !none && this.best(ad, no) !== null;
      return `<button type="button" data-yds="exam" data-name="${ad}" class="${none ? 'yok' : left ? 'kilitli' : ''}" aria-label="${ad}, ${left ? `kilitli, ${note}` : best ? `en iyi sonucunuz ${note}` : note}">${Art.exam(ad, !!left)}<b>${ad}</b><small class="${best ? 'en' : ''}">${note}</small></button>`; }).join('')}</div>`;
  },
  render() {
    const box = $('yds-page');
    if (!box || box.hidden) return;
    if (AuthStore.wordState !== 'hazir') return this.paint(box, '<h1 class="hs-big">Atölye</h1>', '');
    if (!this.ready) return this.paint(box, `<h1 class="hs-big">Atölye</h1>${this.waitHtml(this.needNet ? 'Bağlantı bekleniyor. Gelince kelimeler kendiliğinden açılır.' : 'Kelimeler hazırlanıyor. İlk açılışta biraz sürebilir.', true)}`, '');
    this.keepWeek();
    this.replan();
    const p = this.plan();
    if (!this.all.length || !WordStore.words.length) return this.paint(box, `<h1 class="hs-big">Atölye</h1>${this.waitHtml('Kelimelere ulaşılamadı. Bağlantınız gelince burada görünecek.')}`, '');
    const s = this.now(p), o = s.day, left = LOCKS.filter(([ad]) => this.lockLeft(ad, s.no, o)).length;
    this.paint(box, `${this.panelHtml(s)}
      <div class="yds-head"><h2>Pekiştirin</h2><button type="button" class="yds-link" data-yds="how">Nasıl çalışır?</button></div><p class="yds-ne">${p.final ? 'Çalıştıklarınızı' : `${this.W.In} kelimelerini`} oyunla tekrar edin</p>
      <div class="raf bes">${this.GAMES.map(([id, name, , , ad]) => `<button type="button" data-yds="game" data-game="${id}" aria-label="${name}">${Art.game(id)}<b>${ad}</b></button>`).join('')}</div>
      <div class="yds-head"><h2>Sınava hazırlanın</h2></div><p class="yds-ne">${p.final && left ? (left === LOCKS.length ? 'Sınav haftasında yeni kelime açılmıyor' : 'Açık olanlarla kendinizi deneyin') : left ? 'Kelime öğrendikçe sırayla açılır' : `${this.W.In} kelimeleriyle kendinizi deneyin`}</p>
      ${this.shelf(s.no, o)}${this.photoOn ? `<div class="yds-foto">${this.row('photo', 'photo', 'Fotoğraftan kelimeler', 'Kitaptaki tabloyu ya da metni çalışın')}</div>` : ''}`, s.kind + s.no);
  },
  // Ben: çalışma düzeni ve ayarlar
  me() {
    const box = $('yds-ben');
    if (!box) return;
    if (!this.ready) return this.paint(box, '', '');
    this.build();      // önce kurulur: Ben'deyken yenileyince başka bölüm çizilmeden buraya gelinir
    if (!this.all.length) return this.paint(box, '', '');
    const m = this.mode, gun = m === 'gun', x = gun ? Exams.mine() : Exams.chosen(), off = this.plan0.off || [];
    const pick = (id, t, s) => `<button type="button" role="radio" class="duzen" data-yds="mode" data-mode="${id}" aria-checked="${m === id}"><i aria-hidden="true"></i><span><b>${t}</b><small>${s}</small></span></button>`;
    const row = (act, t, v = '') => `<button type="button" class="hs-item" data-yds="${act}"><span class="hs-t"><b>${t}</b></span><span class="yds-val">${v}</span>${CHEV}</button>`;
    const sw = (act, t, s, on) => `<div class="hs-row"><label for="yds-${act}">${t}<small>${s}</small></label><input type="checkbox" role="switch" class="hs-switch" id="yds-${act}" data-switch="${act}" ${on ? 'checked' : ''}></div>`;
    this.paint(box, `<h2 class="hs-h">Çalışma düzenim</h2><div role="radiogroup" aria-label="Çalışma düzenim" class="duzenler">${pick('gun', 'Gün gün', 'Sınava göre plan')}${pick('durak', 'Kendi hızımda', 'Tarih yok, durak durak')}</div>
      <p class="hs-sub">Değiştirince öğrendiğiniz kelimeler silinmez.</p>
      ${row('setup', 'Sınavım', x ? Exams.short(x.sinav) : 'Seçilmedi')}
      ${gun ? row('pace', off.length ? `Haftada ${7 - off.length} gün` : 'Her gün', `${this.packSize} kelime`) : row('pace', 'Bir durakta', `${this.packSize} kelime`)}
      ${row('play-mine', 'Kendi seçtiğim kelimeler')}
      <h2 class="hs-h">Kelimeler nasıl gelsin?</h2>
      ${this.easyWords().length ? row('easy', 'Kolay kelimeler') : ''}
      ${sw('syn', 'Eş anlamlısını sor', 'Atölye\'deki Şıklar, Boşluk, Ağaç ve İnfilak yalnızca eş anlamlısı olanları sorar', SynonymMode.on)}`, m);
  },

  // Bölüm listesi: dokununca o gün / durak açılır
  gridHtml() {
    let last = null, out = '', any = false;
    for (let no = 1; no <= this.lastDay; no++) {
      const par = !!this.textOf(no), solved = this.best('Deneme', no) !== null && (!par || this.best('Paragraf', no) !== null);   // yalnızca okur: lockLeft burada çağrılmaz (kilit kaydı yazar)
      any = any || solved;
      const part = this.part(no), o = this.dayStats(no), now = no === this.no, ok = !o.free && !o.wait, begun = !ok && o.begun;
      if (part !== last || no === 1) out += `${no > 1 ? '</div>' : ''}${part ? `<h3>${part.name}</h3>` : ''}<div class="yds-grid">`;
      last = part;
      out += `<button type="button" class="${ok ? 'd' : begun ? 'n' : ''}" data-yds="show" data-day="${no}" aria-label="${no}. ${this.W.ad}, ${ok ? 'bitti' : begun ? 'başlandı' : 'açılmadı'}${solved ? `, ${par ? 'Deneme ve Paragraf' : 'Deneme'} çözüldü` : ''}" ${solved ? 'data-s' : ''} ${now ? 'aria-current="true"' : ''}>${no}</button>`;
    }
    return `<button type="button" class="yds-link sol" id="yds-sheet-close">‹ Atölye</button><h2 id="yds-sheet-title">${this.mode === 'gun' ? 'Günler' : 'Duraklar'}</h2>
      <button type="button" class="hs-item" data-view="day" data-day="${this.no}"><span class="hs-t"><b>${this.no}. ${this.W.in} kelimeleri</b></span>${CHEV}</button>
      <p class="yds-key"><span><i class="d"></i>Bitti</span><span><i class="n"></i>Başlandı</span><span><i></i>Açılmadı</span>${any ? '<span><i class="s"></i>Deneme ve Paragraf çözüldü</span>' : ''}</p>${out}</div>`;
  },
  dayText(no, o = this.dayStats(no)) {
    return o.free === o.total ? `${num(o.total)} yeni kelime` : o.free || o.wait ? `${num(o.known + o.learned)} öğrenildi, kalan ${num(o.free + o.wait)}` : `${num(o.known)} kelimeyi biliyordunuz, ${num(o.learned)} kelime öğrendiniz`;
  },
  dayHtml(no) {
    this.fixed = {};
    const names = { k: 'Biliyorsunuz', b: 'Biliyorsunuz', l: 'Öğrenilecek', o: 'Öğrendiniz' }, words = this.dayWords(no);
    return `<button type="button" class="yds-link sol" data-view="grid">‹ ${this.mode === 'gun' ? 'Günler' : 'Duraklar'}</button><h2 id="yds-sheet-title">${no}. ${this.W.ad}</h2><p class="hs-sub" id="yds-day-sum" aria-live="polite">${this.dayText(no)}</p>
      ${words.some(w => ['k', 'b'].includes(this.state(w))) ? '<p class="hs-sub">"Biliyorsunuz" yazan bir kelimeyi unuttuysanız yazıya dokunun; öğrenilecekler arasına girer.</p>' : ''}
      <ul class="yds-words">${words.map(w => { const s = this.state(w), t = names[s] || ''; return `<li><div><b lang="en">${escapeHtml(w.en)}</b><span>${trHtml(w.tr)}</span></div>${s === 'k' || s === 'b' ? `<button type="button" data-yds="fix" data-day="${no}" data-word="${escapeHtml(WordProgress.key(w))}" aria-label="${escapeHtml(w.en)}: ${t}, değiştir">${t}</button>` : t ? `<small>${t}</small>` : ''}</li>`; }).join('')}</ul>`;
  },
  // İstenen bölümleri seçme: dokununca işaretlenir, "Bunlarla çalış" ile oyunların kelimeleri olur
  pickHtml() {
    let last = null, out = '';
    for (let no = 1; no <= this.lastDay; no++) {
      const part = this.part(no), begun = this.dayStats(no).begun;
      if (part !== last || no === 1) out += `${no > 1 ? '</div>' : ''}${part ? `<h3>${part.name}</h3>` : ''}<div class="yds-pick">`;
      last = part;
      out += `<button type="button" data-yds="pick" data-day="${no}" aria-pressed="${this.picked.has(no)}" aria-label="${no}. ${this.W.ad}${begun ? ', başladınız' : ''}" ${begun ? 'class="d"' : ''}>${no}</button>`;
    }
    return `<button type="button" class="yds-link sol" data-view="play">‹ Kendi seçtiğim kelimeler</button><h2 id="yds-sheet-title">${this.mode === 'gun' ? 'Günleri' : 'Durakları'} seçin</h2>
      <p class="hs-sub">Altı çizili olanlara daha önce başladınız. Sırası gelmemiş olanı çalışmak ilerlemenizi değiştirmez.</p>
      <div class="hs-row"><label for="yds-all"><b>Zaten bildiklerim de gelsin</b></label><input type="checkbox" role="switch" class="hs-switch" id="yds-all" ${Store.get('s:gunhepsi') ? 'checked' : ''}></div>
      ${out}</div><div class="yds-foot"><p id="yds-pick-sum" aria-live="polite"></p><button type="button" class="yds-link" data-yds="unpick">Temizle</button><button type="button" class="hs-go" data-yds="picked">Bunlarla çalış</button></div>`;
  },
  drawPick() {
    const days = [...this.picked], n = this.daysWords(days).length;
    $('yds-pick-sum').textContent = days.length ? `${num(days.length)} ${this.W.ad}, ${num(n)} kelime` : 'Henüz seçmediniz.';
    document.querySelector('#yds-sheet [data-yds="picked"]').disabled = !n;
    document.querySelector('#yds-sheet [data-yds="unpick"]').hidden = !days.length;
    document.querySelectorAll('#yds-sheet [data-yds="pick"]').forEach(b => b.setAttribute('aria-pressed', this.picked.has(Number(b.dataset.day))));
  },
  useDays(days) {
    Store.set('s:gunler', days.slice().sort((a, b) => a - b));
    this.pool = 'gunler';
    this.sheet('play');
  },
  // Pencereden iş açma: kapanan pencerenin geçmiş kaydı geri alındıktan sonra
  leave(fn) {
    window.addEventListener('popstate', () => setTimeout(fn, 0), { once: true });
    $('yds-sheet').close();
  },
  introHtml(id, no) {
    const g = this.GAMES.find(x => x[0] === id), t = this.TESTS[id];
    // "Eş anlamlısını sor" açıkken anlatım da onu söyler
    const ne = g && SynonymMode.on && id !== 'flashcards' ? (id === 'fill-blanks' ? 'Cümledeki kelimenin eş anlamlısını bulun.' : g[2].replace('anlamını', 'eş anlamlısını').replace('anlamına', 'eş anlamlısına')) : g && g[2];
    return `<div class="bilgi">${g ? Art.game(id) : Art.exam(id)}<h2 id="yds-sheet-title">${g ? g[1] : id}</h2><p id="yds-anlat">${g ? ne : t[0]}</p><p class="soluk" id="yds-anlat-2">${g ? g[5] : t[1]}</p>
      <button type="button" class="hs-go" aria-describedby="yds-anlat yds-anlat-2" data-yds="intro" data-id="${id}" data-day="${no}">Başla</button></div>`;
  },
  lockHtml(ad, no) {
    const last = this.finalWeek(), prev = last ? 0 : this.openExam(ad, no), o = this.dayStats(no), left = this.lockLeft(ad, no, o), done = Math.min(30, o.known + o.learned), W = 320, at = (n) => 14 + n / 30 * (W - 46);
    return `<div class="kilit"><div class="kilit-bas">${Art.exam(ad)}<div><h2 id="yds-sheet-title">${ad}</h2><p>${this.TESTS[ad][0].split('. ')[0].replace(/\.?$/, '.')}</p></div></div>
      <h3>${last ? 'Sınav haftasında yeni kelime açılmıyor' : `${left} kelime daha öğrenince açılır`}</h3>
      <svg class="kilit-yol" viewBox="0 0 ${W} 96" role="img" aria-label="${LOCKS.map(([a, n]) => `${a} ${n} kelimede, ${this.lockLeft(a, no, o) ? 'kilitli' : 'açık'}`).join('; ')}"><path d="M14 24H${at(30)}" stroke="#2f5f8c" stroke-width="10" stroke-linecap="round"/>${done ? `<path d="M14 24H${at(done)}" stroke="#fff" stroke-width="10" stroke-linecap="round"/>` : ''}
        ${LOCKS.map(([a, n]) => { const x = at(n), ok = !this.lockLeft(a, no, o); return `<circle cx="${x}" cy="24" r="16" fill="${ok ? '#fff' : '#1f4468'}" stroke="${ok ? '#fff' : '#8fb2d4'}" stroke-width="3"/><text x="${x}" y="29.500" text-anchor="middle" font-size="15" font-weight="700" fill="${ok ? '#17324d' : '#fff'}">${n}</text><text x="${x - (n === 30 ? 6 : 0)}" y="66" text-anchor="middle" font-size="15.500" font-weight="700" fill="#fff">${a}</text><text x="${x - (n === 30 ? 6 : 0)}" y="86" text-anchor="middle" font-size="14.500" fill="#cfdeee">${ok ? 'Açık' : 'Kilitli'}</text>`; }).join('')}</svg>
      ${last ? '' : `<div class="raf dort">${this.GAMES.slice(1).map(([id, name, , , a]) => `<button type="button" data-yds="lockgame" data-game="${id}" data-day="${no}" aria-label="${name}">${Art.game(id)}<b>${a}</b></button>`).join('')}</div>`}
      ${last ? '<button type="button" class="hs-go" id="yds-sheet-close">Tamam</button>' : `<button type="button" class="hs-go" data-yds="lockgo" data-day="${no}" data-n="${left}">${left} kelimeye başla</button>`}${prev ? `<button type="button" class="yds-link" data-yds="lockexam" data-name="${ad}" data-day="${prev}">${prev}. ${this.W.in} ${{ Quiz: "Quiz'i", Deneme: 'Denemesi', Paragraf: 'Paragrafı' }[ad]} açık, onu çözün</button>` : ''}</div>`;
  },

  sheet(view, no = 0, id = '') {
    const box = $('yds-sheet').firstElementChild, close = '<button type="button" class="hs-go" id="yds-sheet-close">Tamam</button>', tall = ['day', 'pick', 'grid'].includes(view);
    this.build();
    $('yds-sheet').classList.toggle('yds-tam', tall);
    if (tall) { box.innerHTML = view === 'day' ? this.dayHtml(no) : view === 'pick' ? this.pickHtml() : this.gridHtml(); no = no || this.no; }
    else if (view === 'oyun') box.innerHTML = this.introHtml(id, no || this.no);
    else if (view === 'kilit') box.innerHTML = this.lockHtml(id, no || this.no);
    else box.innerHTML = `<h2 id="yds-sheet-title">Kendi seçtiğim kelimeler</h2><p class="hs-sub">Kelimeleri seçin, sonra bir oyuna dokunun.</p>${this.gamesHtml()}${close}`;
    if (view === 'pick') { this.drawPick(); $('yds-all').addEventListener('change', (e) => { Store.set('s:gunhepsi', e.target.checked ? 1 : 0); this.drawPick(); }); }
    const d = $('yds-sheet'), again = d.open;
    if (again || view === 'oyun') TapGuard.arm(box);      // "Başla" dokunulan yere gelir: çift dokunuş anlatımı atlayıp oyunu açmasın
    Sheet.open(d);
    d.scrollTop = 0;
    // Kilitli kutuda önce açıklama okunsun: odak düğmede değil başlıkta (anlatımda "Başla"da kalır: Enter oyunu açar, açıklama ona bağlıdır)
    if (view === 'kilit') focusText($('yds-sheet-title'));
    else if (again) d.querySelector('button')?.focus({ preventScroll: true });
    if (view === 'grid') { const at = d.querySelector(`.yds-grid [data-day="${no}"]`); if (at && no > 25) at.scrollIntoView({ block: 'center' }); }
  },

  click(e) {
    const b = e.target.closest('[data-yds]');
    if (!b) return;
    const act = b.dataset.yds, again = () => HomeScreen.render(), day = Number(b.dataset.day) || 0;
    // İlk soruyu geri tuşuyla kapatan yeni üye çalışmaya başlarken soruyu yeniden görür; düzey seçimi atlanmaz
    if (this.unanswered && ['home', 'go', 'game', 'lockgo', 'lockgame'].includes(act)) { const q = () => this.page('yds-giris', { step: 'soru' }); if ($('yds-sheet').open) this.leave(q); else q(); }
    else if (act === 'home') { this.view = 0; this.go(this.cur); }
    else if (act === 'go') this.go();
    else if (act === 'grid') this.sheet('grid');
    else if (act === 'how') this.page('yds-nasil');
    else if (act === 'game') { if (this.intro(b.dataset.game)) this.sheet('oyun', this.no, b.dataset.game); else this.play(b.dataset.game); }
    else if (act === 'intro') { const id = b.dataset.id; Store.set('s:bilgi:' + id, 1); this.leave(() => (this.TESTS[id] ? this.exam(id, day) : this.play(id, false, day))); }
    else if (act === 'lockgame') this.leave(() => { Store.set('s:bilgi:' + b.dataset.game, 1); this.play(b.dataset.game, false, day); });
    else if (act === 'lockexam') this.leave(() => this.exam(b.dataset.name, day));
    else if (act === 'lockgo') this.leave(() => { const q = this.portion(day); if (q.step) this.go(day); else this.start(day, Number(b.dataset.n)); });
    else if (act === 'step') { this.look(Math.min(this.lastDay, Math.max(1, this.no + Number(b.dataset.by)))); again(); }
    else if (act === 'show') { this.look(day); $('yds-sheet').close(); again(); }
    else if (act === 'back') { this.view = 0; again(); }
    else if (act === 'size') { Store.set('s:boy', Number(b.dataset.size)); again(); }
    else if (act === 'drop') { Store.set('s:parca:' + this.id(this.no), []); again(); }
    else if (act === 'skip') { Store.set('s:atla', this.today()); again(); }
    else if (act === 'review') this.review();
    else if (act === 'harbour') { const h = this.harbour(); if (h) this.page('yds-liman', { k: h.k }); }
    else if (act === 'exam') this.exam(b.dataset.name, this.examDay(b.dataset.name, this.no));
    else if (act === 'setup') this.page('yds-giris', { step: 'sinav' });
    else if (act === 'pace') this.page('yds-giris', { step: this.mode === 'gun' ? 'sayi' : 'boy' });
    else if (act === 'mode') {
      if (b.dataset.mode === this.mode && Store.get('s:duzen')) return;
      if (b.dataset.mode === 'gun') this.page('yds-giris', { step: 'donus' });
      else { this.choose('durak'); again(); showToast(`${this.cur}. duraktan devam ediyorsunuz.`, 'success'); }
    }
    else if (act === 'easy') this.page('yds-kolay');
    else if (act === 'play-mine') this.sheet('play');
    else if (act === 'photo') this.photo();
    else if (act === 'stubborn') this.leave(() => { this.page('yds-inatci'); this.backTo(); });
    else if (act === 'twins') this.leave(() => { launchGame('twin-bridge'); this.backTo(); });
    else if (act === 'play') { const { game, pool } = b.dataset; this.leave(() => { this.playOwn(game, pool); this.backTo(); }); }
    else if (act === 'choose') { this.picked = new Set(this.myDays()); this.sheet('pick'); }
    else if (act === 'pool') { this.pool = b.dataset.pool; this.sheet('play'); $('yds-sheet').querySelector(`[data-pool="${this.pool}"]`)?.focus({ preventScroll: true }); }
    else if (act === 'pick') { if (!this.picked.delete(day)) this.picked.add(day); this.drawPick(); }
    else if (act === 'unpick') { this.picked.clear(); this.drawPick(); $('yds-all').focus({ preventScroll: true }); }
    else if (act === 'picked') this.useDays([...this.picked]);
    else if (act === 'fix') {   // unutulan ya da yanlışlıkla bilinen kelime; pencere açıkken yeniden dokununca eski hâline döner
      const w = this.byKey.get(b.dataset.word);
      if (!w) return;
      const back = this.fixed[b.dataset.word];
      if (back) delete this.fixed[b.dataset.word]; else this.fixed[b.dataset.word] = this.state(w);
      this.decide(w, back || 'l');
      b.textContent = back ? 'Biliyorsunuz' : 'Öğrenilecek';
      b.setAttribute('aria-label', `${w.en}: ${b.textContent}, değiştir`);
      $('yds-day-sum').textContent = this.dayText(day);
      again();
    }
  },

  // Çalışma düzeni bir kez sorulur: kelimeler ve hesabın kaydı geldikten sonra, Ana Menü açıkken. Cevapsız kapatılırsa sonraki açılışta yeniden sorulur.
  get unanswered() { return this.asked && !Store.get('s:duzen') && !Store.get('s:gun') && !this.all.some(w => this.state(w)); },
  ask() {
    if (this.asked || !this.ready || !Store.pulled || Store.get('s:duzen') || !AuthStore.user || AuthStore.user.is_admin || AuthStore.wordState !== 'hazir' || AuthStore.degraded) return;
    if (HomeScreen.page !== 'bugun' || currentGameInstance || Welcome.open || document.querySelector('dialog[open], .modal-backdrop:not(.hidden)') || BackButton.own) return;
    this.build();
    if (this.all.length < Welcome.MIN_WORDS) return;
    this.asked = true;
    this.page('yds-giris', { step: 'soru' });
  },
  // Fotoğraftan kelimeler (yds/foto.js): yalnızca yöneticinin açtığı hesapta görünür; kodu ve okuyucusu dokununca iner
  FOTO: 'yds/foto.js?v=1.5', FOTO_GOZ: 'yds/foto-goz.js?v=1.2',
  get photoOn() { return Store.get('s:foto') === 1; },
  photo(list = '') {
    const open = () => { if (!currentGameInstance && this.photoOn) this.page('yds-foto', { list }); };
    if (window.Foto) return open();
    if (this.photoJob) return;
    this.photoJob = new Promise((ok, no) => { const s = document.createElement('script'); s.src = this.FOTO; s.onload = ok; s.onerror = () => { s.remove(); no(); }; document.head.append(s); })
      .then(open, () => showToast('Açılamadı. Bağlantınızı kontrol edip yeniden deneyin.', 'warning')).finally(() => { this.photoJob = null; });
  },
  backToFoto(id) { this.fromFoto = currentGameInstance ? id : ''; },
  // "Kendi seçtiğim kelimeler"den açılan oyun kapanınca aynı pencereye dönülür
  backTo() { this.from = currentGameInstance ? HomeScreen.page : ''; },
  reopen() {
    const page = this.from, uid = Store.uid, foto = this.fromFoto;
    if (foto && !currentGameInstance) { this.fromFoto = ''; if (!this.justDone) setTimeout(() => { if (!currentGameInstance && !Sheet.anyOpen() && Store.uid === uid) this.photo(foto); }, 0); return; }
    if (!page || currentGameInstance) return;
    this.from = '';
    if (this.justDone) return;   // bölüm bitti: kutlama sayfası gelir
    const open = () => { if (!currentGameInstance && !Sheet.anyOpen() && HomeScreen.page === page && AuthStore.user && Store.uid === uid) this.sheet('play'); };
    // Oyunun geçmiş kaydı geri alınmadan pencere açılırsa geri tuşu bir kez boşa gider
    setTimeout(() => { if (BackButton.own) window.addEventListener('popstate', () => setTimeout(open, 0), { once: true }); else open(); }, 0);
  },
  // Bölüm bitince (oyun kapandıktan sonra) kutlama sayfası
  celebrate() {
    this.reopen();
    if (this.again && this.again !== this.id(this.cur)) this.again = '';
    if (this.again && !currentGameInstance && (HomeScreen.page === 'yds' || HomeScreen.page === 'bugun')) setTimeout(() => {
      if (!this.again || currentGameInstance || Sheet.anyOpen()) return;
      this.again = '';
      this.page('yds-bitti', { no: this.cur });
    }, 0);
    if (!this.justDone || currentGameInstance) return;
    const no = this.packs.findIndex(p => p.id === this.justDone) + 1;
    this.justDone = '';
    if (no) setTimeout(() => { if (!currentGameInstance && !Sheet.anyOpen()) this.page('yds-bitti', { no }); }, 0);
  },

  setup() {
    if (!$('yds-page') || !$('yol') || !$('yds-ben')) return false;
    [$('yds-page'), $('yol'), $('yds-ben')].forEach(el => el.addEventListener('click', (e) => this.click(e)));
    $('yds-ben').addEventListener('change', (e) => {
      const k = e.target.dataset.switch;
      if (k === 'syn') { SynonymMode.set(e.target.checked); Store.set('s:es', e.target.checked ? 1 : 0); }
      $('yds-ben').lastHtml = null;
    });
    $('yds-sheet').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b && b.dataset.view) this.sheet(b.dataset.view, Number(b.dataset.day) || 0);
      else if (b && b.dataset.yds) this.click(e);
      else if (e.target.id === 'yds-sheet' || (b && b.id === 'yds-sheet-close')) $('yds-sheet').close();
    });
    return true;
  }
};
// ---------------------------------------------------------------------------------------------- Sınavlar
// Tarihler yalnızca yds/takvim.json'dadır (oradaki "rol" ve "not" kişisel nottur, ekranda gösterilmez). Kalan gün Türkiye saatine göre hesaplanır.
const Exams = {
  day(now = Date.now()) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now)); },
  parts(d) { return new Date(d + 'T12:00:00Z'); },
  short(d) { return this.parts(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', timeZone: 'UTC' }); },
  weekday(d) { return this.parts(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'UTC' }); },
  suffix(d) { return ['09', '10', '12'].includes(d.slice(5, 7)) ? (d.slice(5, 7) === '12' ? 'a' : 'e') : 'a'; },   // 28 Mart'a, 21 Eylül'e
  on(d) { return ['ta', 'ta', 'ta', 'da', 'ta', 'da', 'da', 'ta', 'de', 'de', 'da', 'ta'][Number(d.slice(5, 7)) - 1]; },          // 28 Mart'ta, 21 Eylül'de
  name(x) { return String(x.ad).replace(/\/\d+$/, ''); },
  past(x, day = this.day()) { return x.sinav < day; },
  range([a, b]) { return a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))}-${this.short(b)}` : `${this.short(a)} - ${this.short(b)}`; },
  open(day = this.day()) { return YdsTab.exams.filter(x => !this.past(x, day)).sort((a, b) => (a.sinav < b.sinav ? -1 : 1)); },
  // Seçilen sınav: takvimdeki ya da elle girilen tarih ('tarih:2027-05-02'). Geçtiyse ya da seçilmediyse sıradaki YDS
  target(day = this.day()) {
    const id = String(Store.get('s:sinav') || '');
    if (id.startsWith('tarih:') && id.slice(6) >= day) return { id, ad: 'Sınavım', sinav: id.slice(6) };
    const open = this.open(day);
    return open.find(x => x.id === id) || open.find(x => /^YDS/.test(x.ad)) || open[0] || null;
  },
  // Kişinin kendi seçtiği, tarihi geçmemiş sınav; seçmediyse null
  chosen() { const x = Store.get('s:sinav') ? this.target() : null; return x && x.id === Store.get('s:sinav') ? x : null; },
  // Planın sınavı: seçtiği sınav geçtiyse null (sıradaki sınav onun adına seçilmez); hiç seçmediyse sıradaki YDS
  mine() { return Store.get('s:sinav') ? this.chosen() : this.target(); },
  gone() { const id = String(Store.get('s:sinav') || ''); return !!id && !this.chosen() && (id.startsWith('tarih:') || YdsTab.exams.length > 0); },
  // Başvuru bilgisi: açıksa son gün, açılmadıysa aralık
  apply(x, day = this.day()) {
    if (!x.basvuru) return '';
    const [a, b] = x.basvuru;
    return day < a ? `Başvuru ${this.range(x.basvuru)}` : day <= b ? `Başvuru açık, son gün ${this.short(b)}` : x.gec && day <= x.gec ? `Geç başvuru günü ${this.short(x.gec)}` : 'Başvuru süresi bitti';
  }
};

// ---------------------------------------------------------------------------------------------- Tam ekran sayfalar
class YolPage extends MqScreen {
  init(opts) { this.cls = 'ys'; this.open(opts || {}); }
  // art: üstteki çizim · title: büyük yazı · body · foot: alttaki düğmeler · back: geri oku
  show({ art, title, over = '', body, foot = '', back = true, cls = '' }) {
    if (!this.frame(2, `<div class="ys-kay ${cls}">${art ? `<div class="ys-ust">${art}<div class="ys-bas">${back ? this.exitHtml() : ''}${over ? `<p>${over}</p>` : ''}<h1>${title}</h1></div></div>` : `<div class="ys-duz">${this.exitHtml()}<h1>${title}</h1></div>`}
      <div class="ys-ic">${body}</div></div>${foot ? `<div class="ys-alt">${foot}</div>` : ''}`)) return;
    this.root.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => this.act(b.dataset.do, b)));
  }
  main(act, t) { return `<button type="button" class="wk-main" data-do="${act}">${t}</button>`; }
  link(act, t) { return `<button type="button" class="wk-link" data-do="${act}">${t}</button>`; }
  act() {}
  destroy() {}
}

// Giriş sorusu, sınav seçimi, plan ve sayılar. Ben bölümünden de aynı sayfalar açılır (opts.step).
class YdsSetupPage extends YolPage {
  open({ step }) {
    this.trail = [];
    this.fresh = !Store.get('s:duzen') && !Store.get('s:gun') && !YdsTab.all.some(w => YdsTab.state(w));
    this.exam = null; this.size = 0; this.off = YdsTab.plan0.off || [];
    this.mode = Store.get('s:duzen') || (YdsTab.mode === 'gun' || this.fresh ? 'gun' : 'durak');
    if (step === 'sayi') { this.exam = Exams.mine(); this.size = YdsTab.plan0.auto ? 0 : YdsTab.packSize; if (!this.exam) step = 'sinav'; }   // sınavı geçti: önce yenisi seçilir
    this.was = this.picks();   // dokunulmadan kaydedilirse hiçbir şey yazılmaz
    this.go(step);
  }
  picks() { return String([this.size, ...[...this.off].sort()]); }
  // Planı süren kişi seçili sınavına yeniden dokundu
  same() { return YdsTab.mode === 'gun' && !!Store.get('s:plan') && this.exam.id === Exams.chosen()?.id; }
  // Kendi hızında'dayken aynı sınava dokunanın kendi seçtiği sayı kalır (donus gibi)
  eski() { return YdsTab.mode === 'durak' && !!Store.get('s:plan') && this.exam.id === Exams.chosen()?.id && !YdsTab.plan0.auto ? YdsTab.plan0.n || 0 : 0; }
  go(step, back = false) { if (!back && this.step) this.trail.push(this.step); this.step = step; this[step](); }
  onBack() { if (!this.trail.length) return false; this.go(this.trail.pop(), true); return true; }
  leave() { if (!this.onBack()) closeGame(); }
  choices(list, now) { return `<div role="radiogroup">${list.map(([id, t, s]) => `<button type="button" role="radio" class="ys-kutu" data-do="pick" data-id="${id}" aria-checked="${id === now}"><b>${t}</b><span>${s}</span></button>`).join('')}</div>`; }
  mark(id) { this.root.querySelectorAll('[role="radio"]').forEach(b => b.setAttribute('aria-checked', b.dataset.id === String(id))); }

  soru() {
    this.show({ art: Art.shore(), back: false, title: 'Nasıl çalışmak istersiniz?', body: `${this.choices([['gun', 'Sınava hazırlanıyorum', 'Sınavınızı seçin, günlük planınız hazır gelsin'], ['durak', 'Kendi hızımda', 'Tarih yok, durak durak ilerleyin']], this.mode)}
      <p class="soluk">Kararınızı sonradan Ben bölümünden değiştirebilirsiniz.${this.fresh ? '' : ' Öğrendiğiniz kelimeler aynen kalır.'}</p>${Welcome.mailed ? '<p class="soluk">Doğrulama bağlantısını <b class="ys-adres">' + escapeHtml(Welcome.mailed) + '</b> adresine gönderdik. Uygun olduğunuzda onaylayın.</p>' : ''}`, foot: this.main('soru', 'Devam') });
  }
  // Ben → Seviyem: kişi kendisi seçer, isteyen sorularla ölçer
  duzey() {
    this.shown = this.shown || YdsTab.level;   // dokunulmadan kaydedilirse öteki cihazda seçilen düzey geri alınmaz
    this.pickLevel = this.pickLevel || this.shown;
    this.show({ art: Art.shore(), title: 'Hangi düzeydesiniz?', body: `${this.choices(Welcome.LEVELS.map(([t, s], i) => [String(i + 1), t, s]), String(this.pickLevel))}
      ${YdsTab.easy.length ? `<p class="soluk">Çok kolay kelimeler size sorulmaz; Kolay kelimeler sayfasında durur.${YdsTab.dayStats(YdsTab.cur).begun ? ` Değişiklik sıradaki ${YdsTab.mode === 'gun' ? 'günden' : 'duraktan'} başlar.` : ''}</p>`
        : `<div class="hs-row"><label for="ys-kolaysiz">Çok kolay kelimeler sorulmasın<small>Açıp kaydederseniz kapatılamaz${YdsTab.mode === 'gun' && YdsTab.plan0.auto ? '; günlük sayınız azalabilir' : ''}</small></label><input type="checkbox" role="switch" class="hs-switch" id="ys-kolaysiz"></div>`}
      <button type="button" class="hs-item" data-do="olc"><span class="hs-t"><b>Sorularla ölçmek istiyorum</b></span>${CHEV}</button>`, foot: this.main('duzey', 'Kaydet') });
  }
  // Gün gün düzene dönen kişinin sınavı ve kendi seçtiği sayı durur; yeniden sorulmaz (sınav Ben'den değişir). Sınavı geçmişse sorulur
  donus() {
    const x = YdsTab.mode !== 'gun' && Store.get('s:plan') ? Exams.chosen() : null;
    if (this.step === 'donus') this.step = '';     // kendisi sayfa değildir: geri tuşu buraya dönmez
    if (x) { this.exam = x; this.size = YdsTab.plan0.auto ? 0 : YdsTab.plan0.n || YdsTab.packSize; }
    this.go(x ? 'plan' : 'sinav');
  }
  sinav() {
    const day = Exams.day(), all = Exams.open(day).filter(x => between(day, x.sinav) > 0), list = this.more ? all : all.slice(0, 5), t = Store.get('s:sinav');
    this.show({ art: Art.shore(), title: 'Hangi sınava hazırlanıyorsunuz?', body: `<div class="ys-liste">${list.map(x => `<button type="button" class="hs-item" data-do="exam" data-id="${escapeHtml(x.id)}"><span class="hs-t"><b>${Exams.weekday(x.sinav)}</b><small>${escapeHtml(Exams.name(x))}, ${num(between(day, x.sinav))} gün var. ${Exams.apply(x, day)}</small></span>${x.id === t ? svg(ICON.ok) : CHEV}</button>`).join('')}
      ${all.length > list.length ? '<button type="button" class="hs-item" data-do="more"><span class="hs-t"><b>Daha sonrakiler</b></span></button>' : ''}</div>
      <label class="ys-tarih" for="ys-date"><b>Başka bir tarih</b><input type="date" id="ys-date" min="${addDays(day, 1)}" max="${addDays(day, 1000)}"></label><p class="soluk" id="ys-hata" role="alert"></p>
      <p class="soluk">Başvurudan önce tarihi ÖSYM'den kontrol edin.</p>` });
    $('ys-date').addEventListener('change', (e) => {
      const d = e.target.value;
      if (!/^\d{4}-\d\d-\d\d$/.test(d) || d <= day) { $('ys-hata').textContent = 'Bugünden sonraki bir tarih seçin.'; return; }
      this.exam = { id: 'tarih:' + d, sinav: d, ad: 'Sınavım' }; this.size = this.eski(); if (this.same()) this.done('Planınız aynen sürüyor.'); else this.go('plan');
    });
  }
  plan() {
    const c = YdsTab.calc(this.exam.sinav, this.off, this.size), when = Exams.short(this.exam.sinav), now = YdsTab.packSize, keep = !this.fresh && YdsTab.mode === 'gun' && now !== c.per && c.days > 0;
    const row = (a, b) => `<p class="ys-satir"><span>${a}</span><b>${b}</b></p>`;
    this.c = c;
    this.show({ art: Art.shore(), over: `${when}'${Exams.suffix(this.exam.sinav)}`, title: `${num(c.left)} gün var`, body: c.days ? `<p class="soluk ys-kucuk">Size düşen</p><p class="ys-dev"><b>${c.per}</b> kelime, ${this.off.length ? `haftada ${7 - this.off.length} gün` : 'her gün'}</p>
        <p>${!c.rest ? 'Sınav kelimelerinin hepsini öğrendiniz.' : c.short ? `Bu sürede bütün kelimeler yetişmez. ${c.past ? 'Sınavda en çok çıkanlarla' : 'En sık kullanılanlarla'} başlıyoruz.` : `${c.past ? 'Çıkmış sınavlardaki kelimeler' : 'Kelimeler'} ${num(c.used)} güne bölündü.`}</p>
        ${c.open ? '' : row('Yalnızca tekrar', `Son ${FINAL_DAYS} gün`)}
        <button type="button" class="hs-item" data-do="num"><span class="hs-t"><b>Sayıyı ve günleri kendim seçeyim</b>${keep || this.off.length || !c.rest || c.short || c.open ? '' : '<small>Her gün çalışamayacaksanız</small>'}</span>${CHEV}</button>
        ${keep ? `<button type="button" class="hs-item" data-do="keep"><span class="hs-t"><b>Günlük sayım aynı kalsın</b><small>Günde ${now} kelime</small></span>${CHEV}</button>` : ''}`
      : `<p class="ys-dev kisa"><b>Yalnızca tekrar</b></p><p>Sınavınıza bir haftadan az kaldı. Yeni kelime açılmaz, öğrendikleriniz sorulur.</p>`, foot: this.main('plan', !this.fresh && YdsTab.mode === 'gun' && Store.get('s:plan') ? 'Kaydet' : 'Planı başlat') });
  }
  sayi() {
    const best = YdsTab.calc(this.exam.sinav, this.off).per, order = [1, 2, 3, 4, 5, 6, 0], n = this.size || (!this.trail.length && this.picks() === this.was ? YdsTab.packSize : best), c = YdsTab.calc(this.exam.sinav, this.off, n), list = [...new Set([30, 50, 75, 100, best, n])].sort((a, b) => a - b);
    const oto = !this.trail.length && YdsTab.plan0.auto === false && c.days > 0;   // elle seçen önerilene buradan döner
    const son = !c.days && !c.open && c.left <= FINAL_DAYS;   // yeni kelime günü kalmadı: "yetişmez" ve "yeni sayı başlar" yazılmaz
    this.show({ art: Art.shore(), title: 'Günde kaç kelime?', body: `<div class="ys-sayi" role="radiogroup" aria-label="Günde kaç kelime?">${list.map(k => `<button type="button" role="radio" data-do="size" data-tap-free data-id="${k}" aria-checked="${k === n}">${k}</button>`).join('')}</div>
      <p>${son ? 'Son hafta: yeni kelime açılmaz, öğrendikleriniz sorulur.' : c.short ? 'Bu hızla sınava kadar bütün kelimeler yetişmez.' : this.off.length ? `Kelimeler ${num(c.used)} çalışma gününde biter.` : `Bu hızla kelimeler ${num(c.used)} günde biter.`}${oto || !c.days ? '' : c.short && n === best ? ` ${c.past ? 'Sınavda en çok çıkanlar' : 'En sık kullanılanlar'} önce gelir.` : ` Bu günlerle önerilen: ${best} kelime.`}</p>
      ${oto ? `<button type="button" class="hs-item" data-do="auto"><span class="hs-t"><b>Sayıyı uygulama ayarlasın</b><small>Önerilen: ${best} kelime. Sınava kalan güne göre yenilenir.</small></span>${CHEV}</button>` : ''}
      <h2>Hangi günler çalışırsınız?</h2><div class="ys-gunler">${order.map(d => `<button type="button" data-do="wd" data-tap-free data-id="${d}" aria-pressed="${!this.off.includes(d)}">${WEEK[d]}</button>`).join('')}</div>
      <p class="soluk">${oto ? '' : 'Seçmediğiniz günler dinlenme günüdür. '}${this.fresh || son ? '' : `Yeni sayı ${YdsTab.started(YdsTab.dayStats(YdsTab.cur)) ? 'sıradaki' : 'bu'} günden başlar.`}</p>`, foot: this.main('sayi', 'Kaydet') });
  }
  boy() {
    const now = YdsTab.packSize;
    this.show({ art: Art.shore(), title: 'Bir durakta kaç kelime olsun?', body: `<div role="radiogroup">${STOPS.map(([n, t, s]) => `<button type="button" role="radio" class="ys-boy" data-do="stop" data-id="${n}" aria-checked="${n === (this.size || now)}"><b>${n}</b><span><b>${t}</b><small>${s}</small></span></button>`).join('')}</div>
      <p class="soluk">${STOPS.some(x => x[0] === now) ? '' : `Şu an ${now} kelime. `}Bir durağı bir günde bitirmek zorunda değilsiniz.${YdsTab.dayStats(YdsTab.cur).begun ? ' Yeni sayı sıradaki duraktan başlar.' : ''}</p>`, foot: this.main('boy', 'Kaydet') });
  }

  // Yeni üye düzeyini susamurunun sayfasında seçer. Sınava hazırlanan sonra sınavını seçer; düzen en sonda yazılır: yarıda kapanırsa sonraki açılışta yeniden sorulur
  welcome() {
    const gun = this.mode === 'gun';
    closeGame();
    Welcome.begin(Store.uid, {
      onPick: (level) => { YdsTab.setEasy(level); if (!gun) YdsTab.choose('durak', { size: 50, start: level === 1 ? 30 : 0 }); },   // yeni başlayanın ertesi günkü tekrarı ağır olmasın
      onBack: () => YdsTab.page('yds-giris', { step: 'soru' }),
      onDone: gun ? () => YdsTab.page('yds-giris', { step: 'sinav' }) : null
    });
  }
  done(text) { closeGame(); if (text) showToast(text, 'success'); HomeScreen.render(); }
  act(a, b) {
    const id = b.dataset.id;
    if (a === 'pick') { if (this.step === 'soru') this.mode = id; else this.pickLevel = Number(id); this.mark(id); }
    else if (a === 'soru') { if (this.fresh) this.welcome(); else if (this.mode === 'gun') {
        this.donus();
      } else { YdsTab.choose('durak'); this.done(); } }
    else if (a === 'duzey') {
      if (!this.pickLevel) { if ($('ys-kolaysiz')?.checked) showToast('Önce düzeyinizi seçin.'); else closeGame(); return; }
      const on = !!YdsTab.easy.length || !!$('ys-kolaysiz')?.checked;
      if (this.pickLevel === this.shown && on === !!YdsTab.easy.length) { this.done(); return; }
      Welcome.setLevel(Store.uid, this.pickLevel);
      const d = YdsTab.dayStats(YdsTab.cur), begun = d.wait || d.known || d.learned;
      if (on) YdsTab.setEasy(this.pickLevel);
      // Başlanmış bölüm eski düzeyinde kalır: yenisinin nerede başlayacağı yazsın. Kolayları ayırmayan hesapta sıra değişmez, yazılmaz
      const no = on && begun ? YdsTab.packs.findIndex((p, i) => i >= YdsTab.cur && p.easy === this.pickLevel - 1) + 1 : 0;
      this.done(no ? `Düzeyiniz kaydedildi. Yeni kelimeler ${no}. ${YdsTab.mode === 'gun' ? 'günde' : 'durakta'} başlar.` : 'Düzeyiniz kaydedildi.');
    }
    else if (a === 'olc') { closeGame(); launchGame('level-test'); }
    else if (a === 'more') { this.more = true; this.sinav(); }
    else if (a === 'exam') { this.exam = Exams.open().find(x => x.id === id); this.size = this.eski(); if (this.same()) this.done('Planınız aynen sürüyor.'); else this.go('plan'); }
    else if (a === 'num') this.go('sayi');
    else if (a === 'keep') { YdsTab.choose('gun', { exam: this.exam.id, off: this.off }); this.done(); }
    else if (a === 'plan') { YdsTab.choose('gun', { exam: this.exam.id, size: this.c.days ? this.c.per : 0, auto: !this.size || (YdsTab.plan0.auto !== false && this.size === YdsTab.calc(this.exam.sinav, this.off).per), off: this.off }); HomeScreen.go('bugun'); const d = YdsTab.dayStats(YdsTab.cur); this.done(!YdsTab.finalWeek() && YdsTab.started(d) && d.free + d.wait && YdsTab.packs[YdsTab.cur - 1].size !== YdsTab.packSize ? 'Planınız kaydedildi. Yeni sayı sıradaki günden başlar.' : ''); }
    else if (a === 'size' || a === 'stop') { this.size = Number(id); if (a === 'size') this.sayi(); else this.mark(id); }
    else if (a === 'wd') { const d = Number(id), off = this.off.includes(d) ? this.off.filter(x => x !== d) : [...this.off, d]; if (off.length < 7) { this.off = off; this.sayi(); } }
    else if (a === 'auto') { this.size = 0; this.act('sayi', b); }
    else if (a === 'sayi') {
      if (!this.trail.length && this.picks() === this.was) { this.done('Planınız aynen sürüyor.'); return; }
      if (this.trail.length) { this.trail.pop(); this.step = ''; this.go('plan'); this.trail = this.trail.filter(Boolean); return; }
      const best = YdsTab.calc(this.exam.sinav, this.off).per, n = this.size || best, auto = !this.size || (YdsTab.plan0.auto && (n === YdsTab.packSize || n === best));   // önerilene dokunan otomatik kalır
      YdsTab.choose('gun', { size: n, auto, off: this.off });
      const d = YdsTab.dayStats(YdsTab.cur);
      this.done(`Planınız kaydedildi.${!YdsTab.finalWeek() && YdsTab.started(d) && d.free + d.wait && YdsTab.packs[YdsTab.cur - 1].size !== YdsTab.packSize ? ` Yeni sayı sıradaki günden başlar.` : ''}`);
    }
    else if (a === 'boy') { if (this.size) { YdsTab.resize(this.size); Store.push(); } this.done(this.size ? 'Kaydedildi.' : ''); }
  }
}

// Gün / durak tamamlandı: ne kadarı zaten biliniyordu, ne kadarı yeni; durakta tempo önerisi. On günlük bölüm de bittiyse yerine bölüm sonu gelir (bir kez).
class YdsDonePage extends YolPage {
  open({ no }) {
    const T = YdsTab, W = T.W, words = T.dayWords(no), o = T.dayStats(no), next = T.finalWeek() ? 0 : T.nextDay(no), bad = words.filter(w => { const p = WordProgress.get(w); return p && p.wrong > 0; }).length, size = T.packSize, at = PACE.indexOf(size);
    this.next = next; this.was = no;
    const line = (n, t) => `<p class="ys-iki"><b>${num(n)}</b><span>${t}</span></p>`, c = T.chapter(no), days = Array.from({ length: c.to - c.from + 1 }, (_, i) => T.dayStats(c.from + i));
    if (days.every(d => !d.free && !d.wait) && !Store.get('s:bolumsonu:' + c.k)) return this.chapterEnd(c, days, line, no);
    // İlk durağı 30 olan yeni başlayana sorulmaz: sıradaki zaten 50, "40 olsun mu, 50 kalsın" küçültme gibi görünüp büyütürdü.
    // Öneri yalnızca kendi hızında çalışana: çok kaçırdıysa küçülür, neredeyse hiç kaçırmadıysa büyür. Karar kullanıcınındır.
    const share = words.length ? bad / words.length : 0, to = T.mode !== 'durak' || at < 0 || !next || words.length < size * .8 ? 0 : share >= .35 && at > 0 ? PACE[at - 1] : share <= .08 && o.learned >= 20 && at < PACE.length - 1 ? PACE[at + 1] : 0;
    this.to = to;
    const body = to && to < size ? line(words.length - bad, 'kelime aklınızda kaldı') + line(bad, 'kelime tekrar istiyor') : (o.known ? line(o.known, 'kelimeyi zaten biliyordunuz') : '') + (o.learned ? line(o.learned, 'yeni kelime öğrendiniz') : '');
    this.show({ art: Art.done(), cls: to ? 'buyuk sikisik' : 'buyuk', back: false, title: `${no}. ${W.ad}<br>tamamlandı`, body: `${body}${to ? `<h2>Sıradaki durak ${to} kelime olsun mu?</h2><p class="soluk">${to < size ? 'Tekrara daha çok yer kalır.' : 'Çok az kelime kaçırdınız, biraz daha hızlı gidebilirsiniz.'}</p>` : '<p class="soluk">Öğrendikleriniz yarından başlayarak yeniden sorulacak.</p>'}${this.examRow(no)}`,
      foot: to ? this.main('resize', `${to} kelimeyle devam et`) + this.link('next', `${size} kalsın`) : (next ? this.main('next', `${next}. ${W.e} geç`) + this.link('home', 'Ana Menü') : this.main('home', 'Ana Menü')) });
  }
  examRow(no) {
    const T = YdsTab, ad = this.exam = T.nextExam(no);
    this.no = no;
    return ad ? `<div class="yol-satir">${T.row('', 'form', `Kendinizi deneyin: ${ad}`, `${no}. ${T.W.in} ${ad === 'Paragraf' ? 'metni ve 4 soru' : `kelimelerinden ${T.examNote(ad, no, T.dayStats(no))}`}`).replace('data-yds=""', 'data-do="exam"')}</div>` : '';
  }
  chapterEnd(c, days, line, no) {
    const T = YdsTab, sum = (f) => days.reduce((n, d) => n + d[f], 0), next = this.next ? T.chapter(this.next) : null, on = next && next.k !== c.k, port = c.to === c.k * CHAPTER && T.harbour();
    Store.set('s:bolumsonu:' + c.k, 1);
    this.show({ art: Art.done(), cls: 'buyuk bolum', back: false, title: `${c.k}. bölüm<br>tamamlandı`, body: `<div class="${sum('learned') > 999 ? 'ys-genis' : ''}">${sum('learned') ? line(sum('learned'), 'yeni kelime öğrendiniz') : line(sum('known'), 'kelimeyi zaten biliyordunuz')}${line(days.length, `${T.W.ad} tamamladınız`)}</div>
      <p class="soluk">${on ? `Sırada ${next.k}. bölüm var${next.name ? `: ${next.name}` : ''}. ` : ''}Öğrendikleriniz arada yeniden sorulacak.${port ? ` İsterseniz Ana Menü'den limana uğrayın: en çok zorlandığınız ${Math.min(30, T.learnedIn(port).length)} kelime ve 20 soruluk deneme.` : ''}</p>${port ? '' : this.examRow(no)}`,
      foot: (this.next ? this.main('next', on ? `${next.k}. bölüme geç` : `${this.next}. ${T.W.e} geç`) : this.main('home', 'Ana Menü')) + (port && this.next ? this.link('home', 'Ana Menü') : '') + (this.next && T.easy.length && T.level > 2 ? this.link('lower', 'Zor geldi, düzeyimi düşüreyim') : '') });
  }
  // Sayfa açık kalmışken öteki cihaz ilerlediyse bulunulan bölüm geri alınmaz
  move() { if (this.next && YdsTab.cur === this.was) YdsTab.go2(this.next); }
  act(a) {
    if (a === 'resize') { YdsTab.resize(this.to); this.move(); Store.push(); closeGame(); }
    else if (a === 'exam') YdsTab.toExam(this.exam, this.no, this.to ? YdsTab.id(this.no) : '');
    else if (a === 'next') { this.move(); closeGame(); }
    else if (a === 'lower') { const lv = YdsTab.level - 1; Welcome.setLevel(Store.uid, lv); this.move(); YdsTab.setEasy(lv); closeGame(); showToast('Düzeyinizi bir basamak düşürdük. Daha kolay kelimeler de gelecek.', 'success'); }
    else { this.move(); HomeScreen.go('bugun'); closeGame(); }
  }
}

// Liman: yeni kelime yok; en çok zorlanılan 30 kelime ve o bölümlerin kelimelerinden 20 soruluk deneme. İsteğe bağlıdır.
class YdsHarbourPage extends YolPage {
  open({ k }) {
    const T = YdsTab, h = this.h = T.harbourAt(k), W = T.W, pool = this.pool = T.learnedIn(h), s = Store.get('s:limantur') === h.id ? 1 : 0;   // kelime turu bitti: yenileyince de deneme sırada kalır
    this.words = T.harbourWords(pool, 30);
    const li = (icon, t, ok) => `<li>${svg(ICON[ok ? 'ok' : icon])}<span>${t}</span></li>`;
    this.show({ art: Art.harbour(), cls: 'buyuk', title: `${k}. liman`, over: `${h.from}. - ${h.to}. ${W.ad}`, body: `<h2>Yeni kelime yok, toparlanma var</h2><ul class="ys-madde">${li('repeat', `Bu bölümde en çok zorlandığınız ${this.words.length} kelime`, s > 0)}${li('form', 'Bu bölümün kelimelerinden 20 soruluk deneme')}</ul>`,
      foot: (s ? this.main('exam', 'Denemeye başla') : this.main('words', `${this.words.length} kelimeye başla`)) + this.link('skip', s ? 'Denemeyi çözmeden bitir' : 'Şimdilik geç') });
  }
  act(a) {
    const T = YdsTab, h = this.h;
    if (a === 'words') { closeGame(); setTimeout(() => T.open('yds-tekrar', this.words, { title: `${h.k}. liman`, done: () => { Store.set('s:limantur', h.id); Store.push(); }, then: () => T.page('yds-liman', { k: h.k }) }), 0); }
    else if (a === 'exam') { closeGame(); setTimeout(() => T.open('yds-deneme', this.pool, { no: h.to, id: 'liman-' + h.id, done: () => Store.set('s:liman:' + h.id, 1), title: `${h.k}. liman`, pool: this.pool, text: null }, true), 0); }
    else { if (Store.get('s:limantur') === h.id) { Store.set('s:liman:' + h.id, 1); Store.push(); } closeGame(); }   // "Şimdilik geç" bir şey yazmaz: satır sıradaki limana kadar durur
  }
}

// Kolay kelimeler: düzeye göre çok kolay olduğu için sorulmayanlar. Emin olunmayan çalışmaya eklenir. Toplam sayı yazılmaz.
class YdsEasyPage extends YolPage {
  open() {
    this.words = YdsTab.easyWords();
    this.show({ title: 'Kolay kelimeler', cls: 'uzun', body: `<p class="soluk">Düzeyinize göre çok kolay oldukları için sorulmuyorlar. Emin olmadığınızı çalışmanıza ekleyin.</p>
      <input type="search" class="ys-ara" id="ys-ara" placeholder="Kelime ara" aria-label="Kolay kelimelerde ara" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
      <div id="ys-kolay"></div>`, foot: this.main('look', 'Kartlarla göz at') });
    const box = $('ys-kolay'), page = this.root.querySelector('.ys-kay');
    if (!box) return;
    $('ys-ara').addEventListener('input', () => this.draw());
    page.addEventListener('scroll', () => { if (page.scrollTop + page.clientHeight > page.scrollHeight - 600) this.more(); }, { passive: true });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-word]'), w = b && YdsTab.byKey.get(b.dataset.word);
      if (!w) return;
      const on = b.getAttribute('aria-pressed') !== 'true';
      YdsTab.addEasy(w, on);
      b.setAttribute('aria-pressed', on); b.textContent = on ? 'Eklendi' : 'Ekle';
      b.setAttribute('aria-label', `${w.en}: ${b.textContent}`);
    });
    this.draw();
  }
  draw() {
    const q = $('ys-ara').value.trim(), en = q.toLowerCase(), tr = q.toLocaleLowerCase('tr');
    // Tam karşılığı olan önce, sonra o harflerle başlayanlar; sözcüğün ortasındaki harfler sayılmaz ("ev" yazınca "cevap" gelmez)
    const rank = (w) => { const t = String(w.tr).toLocaleLowerCase('tr'); return w.en.toLowerCase() === en || meaningSet(w.tr).has(tr) ? 0 : w.en.toLowerCase().startsWith(en) ? 1 : t.split(/[^\p{L}]+/u).some(x => x.startsWith(tr)) || (q.includes(' ') && t.includes(tr)) ? 2 : 3; };
    this.list = !q ? this.words : this.words.map(w => [rank(w), w]).filter(x => x[0] < 3).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    this.at = 0;
    $('ys-kolay').innerHTML = this.list.length ? '' : '<p class="soluk">Bu yazışla kolay kelime yok.</p>';
    this.more();
  }
  more() {
    const part = this.list.slice(this.at, this.at + 40);
    if (!part.length) return;
    this.at += part.length;
    $('ys-kolay').insertAdjacentHTML('beforeend', part.map(w => { const on = !!YdsTab.extra(w), t = on ? 'Eklendi' : 'Ekle';
      return `<div class="ys-kolay"><div><b lang="en">${escapeHtml(w.en)}</b><span>${trHtml(w.tr)}</span></div><button type="button" data-tap-free data-word="${escapeHtml(WordProgress.key(w))}" aria-pressed="${on}" aria-label="${escapeHtml(w.en)}: ${t}">${t}</button></div>`; }).join(''));
  }
  // Yirmişer yirmişer gezilir; bakmak hiçbir şey kaydetmez
  act(a) {
    const T = YdsTab, list = this.words.filter(w => !T.extra(w));
    if (a !== 'look' || !list.length) return;
    const from = T.easyAt >= list.length ? 0 : T.easyAt || 0, words = list.slice(from, from + 20);
    T.easyAt = from + words.length;
    closeGame();
    setTimeout(() => launchGame('yds-kart', { words, look: true, scope: T.scope(words, true) }), 0);
  }
  destroy() { Store.push(); }
}

class YdsHowPage extends YolPage {
  open() {
    const T = YdsTab, row = (art, t, s) => `<div class="ys-oyun">${art}<div><b>${t}</b><span>${s}</span></div></div>`, g = (x) => row(Art.game(x[0]), x[4], x[6]);
    this.show({ title: 'Nasıl çalışır?', cls: 'uzun', body: `<h2>Önce kelimelere bakın</h2>${g(T.GAMES[0])}<h2>Sonra oyunla pekiştirin</h2>${T.GAMES.slice(1).map(g).join('')}
      <p class="soluk">Bir kelimeyi oyunda bilince öğrenilmiş sayılır.</p><h2>Öğrendikçe kendinizi deneyin</h2>${LOCKS.map(([ad, n]) => row(Art.exam(ad), `${ad}, ${n} kelimede açılır`, T.TESTS[ad][2])).join('')}
      <h2>Unutmadan hatırlayın</h2><p class="soluk">Öğrendiğiniz kelime ertesi gün, sonra giderek uzayan aralıklarla yeniden sorulur.</p>` });
  }
}

// ---------------------------------------------------------------------------------------------- Oyunlar
// Öğrenme kartları: Kelime Kartları'nın kendisi; ayar ekranı atlanır, bitince YDS ekranında oyun seçilir
class YdsCardsGame extends FlashcardsGame {
  constructor(words, opts) { super(words || [], opts || { skipSetup: true }); this.skipSetup = true; }
  init(opts) { if (opts && opts.words) { this.sourceWords = opts.words.slice(); this.game = opts.game || 0; this.look = opts.look || false; } super.init(); }
  pickDir(w) { return w && WordProgress.stageOf(w) < 1 ? 'en-tr' : super.pickDir(w); }           // ilk tanışma her zaman İngilizceden
  restart(words, opts) {
    if (opts && !opts.skipSetup) return this.renderSetup();   // sondaki "Ayarlar": yalnızca yön ve ses
    const { game, look } = this; this.destroy(); currentGameInstance = new YdsCardsGame(words || this.sourceWords); Object.assign(currentGameInstance, { game, look }); currentGameInstance.init();
  }
  renderFoot() {
    super.renderFoot();
    if (this.entry && this.entry.word.foto) $('fc-star-btn')?.remove();   // Sözlük'te olmayan kelime Favoriler'de de görünmezdi
  }
  renderComplete() {
    super.renderComplete();
    ['fc-home', 'fc-new-deck'].forEach(id => $(id)?.remove());
    const foot = document.querySelector('#wk .ls-foot');
    if (!foot) return;
    [...document.querySelectorAll('#wk .wk-end .wk-note')].filter(e => /^(Bakılmayan|Bütün kelimeler)/.test(e.textContent)).forEach(e => e.remove());   // tur sayacı bu destede tutulmaz
    if (this.look === 'foto') {   // fotoğraftan gelen liste: plandan ayrıdır (yeni kelime sayılmaz), kapanınca listeye dönülür
      [...document.querySelectorAll('#wk .wk-end *')].filter(e => !e.children.length && e.textContent.trim() === 'Yeni tanıştığınız').forEach(e => e.parentNode.remove());
      foot.insertAdjacentHTML('beforeend', '<button type="button" class="wk-main" id="yds-next">Listeye dön</button>');
      $('yds-next').addEventListener('click', () => closeGame());
      return;
    }
    if (this.look) {
      foot.insertAdjacentHTML('beforeend', '<button type="button" class="wk-main" id="yds-next">Kolay kelimelere dön</button>');
      $('yds-next').addEventListener('click', () => { closeGame(); setTimeout(() => YdsTab.page('yds-kolay'), 0); });
      return;
    }
    const rest = this.sourceWords.filter(w => YdsTab.state(w) === 'l' || YdsTab.isFree(w)), skipped = rest.filter(w => WordProgress.stageOf(w) < 1).length;
    if (skipped) document.querySelector('#wk .wk-end p')?.insertAdjacentHTML('afterend', `<p class="wk-note" id="yds-skip">Çevirmediğiniz ${skipped} kelimenin kartı yeniden gelecek.</p>`);
    foot.insertAdjacentHTML('beforeend', `<button type="button" class="wk-main" id="yds-next">${skipped ? 'Devam et' : this.game ? 'Şıklarla tamamla' : 'Bitir'}</button>`);
    $('yds-next').addEventListener('click', () => { const no = this.game; closeGame(); if (no) setTimeout(() => YdsTab.go(no), 0); });
  }
}

// Tekrar ve deneme soruları: Günlük Tekrar'ın kendisi, verilen kelimelerle
class YdsReviewGame extends ReviewCenterGame {
  constructor(words) { super(words && words.length ? words : WordStore.getWords()); }
  init(opts) { this.title = (opts && opts.title) || 'Hatırlama'; this.then = opts && opts.then; this.finished = opts && opts.done; super.init(); }
  _headHtml(t) { return super._headHtml(t === 'Günlük tekrar' ? this.title : t); }
  _restart(words) { this.destroy(); currentGameInstance = new YdsReviewGame(words); currentGameInstance.init({ title: this.title, then: this.then, done: this.finished }); }
  renderEnd() {
    super.renderEnd();
    if (this.finished) this.finished();
    const home = $('review-home-btn'), again = $('review-retry-btn'), fresh = $('review-new-btn');
    if (!home) return;
    if (fresh) (fresh.closest('.ls-links') || fresh).remove();
    home.textContent = 'Devam et'; home.className = 'wk-main';
    if (again) { again.className = 'wk-dark'; home.parentNode.insertBefore(home, again); }
    if (this.then) { const next = this.then; home.addEventListener('click', () => setTimeout(next, 0)); }
  }
}

// Paragraf: metni oku (kelimeye dokununca anlamı), 4 soru, cevabın geçtiği cümle, sonunda metnin Türkçesi.
// Kelime ilerlemesi YAZMAZ; günün en iyi sonucu hesapta durur (s:par:<gün>).
const gapped = (stem) => escapeHtml(stem).replace('----', '<span class="yp-gap" role="img" aria-label="boşluk"></span>');
class YdsTextGame extends MqScreen {
  static half = {};   // yarıda bırakılan paragraf kaldığı sorudan sürer (bu oturumda)
  init(opts) {
    this.cls = 'yp';
    this.no = opts.no; this.id = opts.id; this.unit = opts.title;
    this.text = opts.text;
    this.right = 0;
    this.keyHandler = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = String(e.key).toLowerCase(), i = '1234'.includes(k) ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
      if (k === 'enter' && !(document.activeElement && document.activeElement.matches('button'))) this.root.querySelector('.mq-main, .wk-main')?.click();
      else if (this.asking && k.length === 1 && i >= 0) this.answer(i);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', this.keyHandler);
    const half = YdsTextGame.half[this.id];
    if (half) { Object.assign(this, half); this.ask(); } else this.read();
  }

  // ---- Metin: her kelime (ya da öbek) dokunulabilir
  // o: yalnızca burada bakılan tablo (gün sırasını etkilemez). "left [side]": yalnızca "side"dan önceki "left"
  static marks() {
    const T = YdsTab.texts;
    if (this.kept?.of === T) return this.kept;   // her cümlede baştan kurulunca zayıf telefonda metin geç açılıyordu
    const { f, o = {} } = T, own = Object.keys(o), near = new Map();
    const phrases = [...Object.keys(f), ...own].sort((a, b) => b.length - a.length).map(k => k.replace(/ \[(.+)\]$/, '(?= $1\\b)')).join('|');
    own.forEach(x => { const m = x.match(/^(.+) \[(.+)\]$/); if (m) near.set(m[1], [...(near.get(m[1]) || []), [x, m[2]]]); });
    return (this.kept = { of: T, near, re: new RegExp(`&[^;]+;|\\b(?:${phrases})\\b|\\p{L}+`, 'giu') });
  }
  wordsHtml(s) {
    const { re, near } = YdsTextGame.marks();
    return escapeHtml(s).replace(re, (m, at, all) => {
      const k = m.toLowerCase();
      if (m[0] === '&' || (k === 's' && /['’;]/.test(all[at - 1] || '')) || (/\d/.test(all[at - 1] || '') && k.length < 3)) return m;   // 19th, 1840s
      const next = near.has(k) && all.slice(at + k.length + 1).toLowerCase(), hit = next && near.get(k).find(([, c]) => next.startsWith(c) && !/^[\p{L}\d]/u.test(next.slice(c.length)));
      return `<span class="yp-w" data-k="${hit ? hit[0] : k}">${m}</span>`;
    });
  }
  meaning(k) {
    const { w, f, o = {} } = YdsTab.texts, h = [].concat(o[k] || f[k] || w[k] || k);
    if (h[1]) return { en: h[0], tr: h[1] };
    for (const low of o[k] ? [h[0].toLowerCase()] : YdsTab.lemmas(k)) { const hit = YdsTab.byKey.get(low) || WordStore.getDistractorPool().find(x => String(x.en || '').toLowerCase() === low); if (hit) return { en: hit.en, tr: hit.tr }; }
    return { en: h[0], tr: '' };
  }
  textHtml(hit = -1) {
    let i = -1;
    return this.text.p.map(p => `<p>${p.map(([en]) => `<span class="yp-s${++i === hit ? ' iz' : ''}">${this.wordsHtml(en)}</span>`).join(' ')}</p>`).join('');
  }
  // Parmak iki kelimenin arasına gelse de en yakın kelime seçilir
  nearest(e, box) {
    const own = e.target.closest('.yp-w');
    if (own) return own;
    let best = null, d = 14;
    box.querySelectorAll('.yp-w').forEach(el => { for (const r of el.getClientRects()) { const n = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (n < d) { d = n; best = el; } } });
    return best;
  }
  bindText() {
    const box = $('yp-text');
    box.addEventListener('click', (e) => {
      const el = this.nearest(e, box), on = box.querySelector('.yp-w.on');
      if (on) on.classList.remove('on');
      if (el && el !== on) { el.classList.add('on'); this.showWord(el.dataset.k); } else this.showWord(null);
    });
    box.addEventListener('scroll', () => this.fade(), { passive: true });
    this.fade();
  }
  fade() { const b = $('yp-text'); if (b) b.classList.toggle('alt', b.scrollTop + b.clientHeight < b.scrollHeight - 4); }
  showWord(k) {
    const box = $('yp-word');
    if (!k) { $('yp-text').classList.remove('acik'); box.className = 'yp-word bos'; box.innerHTML = this.asking || this.done ? '' : '<p>Bilmediğiniz kelimeye dokunun, anlamı burada görünür.</p>'; return; }
    const m = this.meaning(k), page = $('yp-text'), el = page.querySelector('.yp-w.on');
    // Kelime sorusunda sorulan kelimenin (öbeğin) anlamı cevaba kadar söylenmez
    const q = this.asking && this.text.q[this.i], asked = q && q[0] === 'Kelime' && ` ${(q[1].split('"')[1] || '').toLowerCase()} `, own = ` ${el.textContent.toLowerCase()} `;
    const hide = !!asked && (asked.includes(own) || own.includes(asked));
    box.className = 'yp-word';
    box.innerHTML = `<b lang="en">${escapeHtml(m.en)}</b><div>${hide ? 'Anlamı cevaptan sonra.' : m.tr ? Meanings.html(m.tr) : 'Anlamı listenizde yok.'}</div><button type="button" id="yp-say" aria-label="Dinle">${this.icon('sound')}</button>`;
    this.on('yp-say', () => AudioService.speak(m.en));
    if (this.asking || this.done) {
      page.classList.add('acik');
      const over = el.getBoundingClientRect().bottom + 8 - box.getBoundingClientRect().top;
      if (over > 0) page.scrollTop += over;
    }
    this.say(hide ? `${m.en}: anlamı cevaptan sonra açılır` : `${m.en}: ${m.tr}`);
  }

  read() {
    this.asking = this.done = false;
    if (!this.frame(2, `<div class="mq-top">${this.exitHtml()}<h1>Paragraf</h1><span class="mq-no">${this.unit}</span></div>
      <div class="yp-text" id="yp-text" lang="en" tabindex="0"><h2>${escapeHtml(this.text.t)}</h2>${this.textHtml()}</div>
      <div class="yp-word bos" id="yp-word" aria-live="polite"></div>
      <button type="button" class="mq-main" id="yp-go">Sorulara geç</button>`)) return;
    this.bindText();
    this.showWord(null);
    this.on('yp-go', () => this.start());
  }
  start() { this.i = 0; this.right = 0; this.missed = []; this.picks = {}; this.ask(); }

  ask() {
    const [, stem, opts] = this.text.q[this.i];
    this.asking = true; this.done = false;
    this.options = shuffleArray(opts.map((text, k) => ({ text, ok: k === 0 })));
    this.frame(2, `<div class="mq-top">${this.exitHtml()}<h1>Paragraf</h1><span class="mq-no" aria-label="Soru ${this.i + 1} / ${this.text.q.length}">${this.i + 1}/${this.text.q.length}</span></div>
      <div class="yp-kap"><div class="yp-text" id="yp-text" lang="en" tabindex="0">${this.textHtml()}</div><div class="yp-word bos" id="yp-word" aria-live="polite"></div></div>
      <h2 class="yp-ask" lang="en">${gapped(stem)}</h2>
      <div class="mq-opts" id="yp-opts" lang="en">${this.options.map((o, k) => `<button type="button" class="mq-opt" data-k="${k}"><em aria-hidden="true">${'ABCD'[k]}</em><span>${escapeHtml(o.text)}</span></button>`).join('')}</div>`);
    this.bindText();
    this.root.querySelectorAll('.mq-opt').forEach(b => b.addEventListener('click', () => this.answer(Number(b.dataset.k))));
  }
  answer(k) {
    if (!this.asking) return;
    this.asking = false; this.done = true;
    const [kind, , , at, note] = this.text.q[this.i], ok = this.options[k].ok, tr = this.text.p.flat()[at][1];
    if (ok) this.right++; else { this.missed.push(this.i); this.picks[this.i] = this.options[k].text; }
    this._mark('yp-opts', this.options, k);
    this.root.querySelectorAll('.mq-opt.dim').forEach(b => b.remove());
    $('yp-text').innerHTML = this.textHtml(at);
    this.showWord(null);
    // Ayrıntı sorusunda cümlenin Türkçesi nedeni zaten söyler; ötekilerde kısa açıklama
    $('yp-opts').insertAdjacentHTML('beforebegin', `<div class="yp-why"><b>${ok ? 'Doğru' : 'Yanlış'}. Cevap boyalı cümlede.</b><p>${kind === 'Ayrıntı' ? trHtml(tr) : trHtml(note)}</p></div>`);
    this.root.insertAdjacentHTML('beforeend', `<button type="button" class="mq-main" id="yp-next">Devam</button>`);
    TapGuard.arm(this.root);
    this.on('yp-next', () => { if (++this.i < this.text.q.length) this.ask(); else this.end(); });
    YdsTextGame.half[this.id] = { i: this.i + 1, right: this.right, missed: this.missed.slice(), picks: { ...this.picks } };
    if (this.i + 1 >= this.text.q.length) delete YdsTextGame.half[this.id];
    this.say(`${ok ? 'Doğru' : 'Yanlış'}. ${kind === 'Ayrıntı' ? tr : note}`);
    const box = $('yp-text'), iz = box.querySelector('.iz');
    box.scrollTop = Math.max(0, iz.offsetTop - Math.max(8, (box.clientHeight - iz.offsetHeight) / 2));
    this.fade();
  }

  end() {
    delete YdsTextGame.half[this.id];
    const n = this.text.q.length, key = 's:par:' + this.id, best = Store.get(key);
    if (typeof best !== 'number' || this.right > best) { Store.set(key, this.right); Store.push(); }
    this.frame(2, `<div class="mq-top">${this.exitHtml()}<h1>Paragraf bitti</h1></div>
      <div class="mq-page"><p class="mq-big">${this.right}/${n}</p>${this.missed.length ? `<h2>Bir daha bakalım</h2><div class="yp-iki yp-kac">${this.missed.map(i => { const [kind, stem, opts, at, note] = this.text.q[i], mine = this.picks[i]; return `<div><small>${kind}</small><p lang="en">${gapped(stem)}</p><p>Doğrusu: <b lang="en">${escapeHtml(opts[0])}</b></p>${mine ? `<p class="soluk">Seçtiğiniz: <span lang="en">${escapeHtml(mine)}</span></p>` : ''}<p>${trHtml(kind === 'Ayrıntı' ? this.text.p.flat()[at][1] : note)}</p></div>`; }).join('')}</div>` : '<p class="mq-sum">Soruların hepsini bildiniz.</p>'}
        <h2>Metnin Türkçesi</h2><div class="yp-iki">${this.text.p.flat().map(([en, tr]) => `<div><p lang="en">${escapeHtml(en)}</p><p>${trHtml(tr)}</p></div>`).join('')}</div></div>
      <div class="ls-foot"><button type="button" class="wk-main" id="yp-home">Bitir</button><button type="button" class="wk-dark" id="yp-again">Yeniden çöz</button></div>`);
    this.on('yp-home', () => closeGame());
    this.on('yp-again', () => this.read());
  }
  destroy() { this.asking = false; window.removeEventListener('keydown', this.keyHandler); }
}

// Quiz ve Deneme'nin seçimi: sorulmamışlar (fresh) önce. Tura yetmiyorlarsa eksik ötekilerden (rest; en son turdakiler en sona)
// tamamlanır ve yeni döngü başlar. asked[id] sorulma sırasını tutar: sondaki n tanesi en son turdur.
function freshFirst(asked, id, list, n) {
  const seen = asked[id] || new Set(), key = (w) => WordProgress.key(w), fresh = list.filter(w => !seen.has(key(w)));
  if (fresh.length >= n) return { fresh, rest: [] };
  const last = new Set([...seen].slice(-n));
  delete asked[id];
  return { fresh, rest: shuffleArray(list.filter(w => seen.has(key(w)))).sort((a, b) => last.has(key(a)) - last.has(key(b))) };
}

// Deneme: günün kelimelerinden 16 cümle sorusu + denemeye özel metinden 4 soru, süreli. Süre, seçim, çıkışta sorma ve cevapların
// tek seferde yazılması MiniExamGame'dendir. Doğru ve yanlış yalnızca sonda görünür; en iyi sonuç hesapta durur (s:den:<gün>).
class YdsExamGame extends MiniExamGame {
  static WORDS = 16;
  static TOTAL = 20;
  static asked = {};   // bölüm → bu oturumda sorulan kelimeler: yeni denemede önce sorulmamışlar gelir

  init(opts) {
    this.cls = 'me yp de';
    this.no = opts.no; this.id = opts.id;
    this.text = opts.text; this.pool = opts.pool || []; this.finished = opts.done;   // liman: ancak bitince uğranmış sayılır
    this.form = this.review = false;
    this.frame(2, `${this._headHtml('Deneme')}<div class="ls-state"><p>Sorular hazırlanıyor…</p></div>`);
    SentenceBank.load().then(() => { if (this.phase === 'loading') this._start(); });
  }

  _start() {
    if (!this._owner()) { closeGame(); return; }
    const W = this.text ? YdsExamGame.WORDS : YdsExamGame.TOTAL, key = (w) => WordProgress.key(w), all = YdsExamGame.asked;
    const has = (w) => { const s = SentenceBank.get(w); return s && (s.distractors || []).length > 2; };
    // Yalnızca öğrenilmiş kelimeler; cümlesi olan yetmezse önce başka bölümlerde öğrenilenler, sonra bölümün kendisi
    let pool = uniqueWords(this.pool).filter(has);
    if (pool.length < W) pool = uniqueWords([...pool, ...shuffleArray(YdsTab.playWords('hepsi')), ...YdsTab.dayWords(this.no)]).filter(has).slice(0, W);
    if (pool.length < W) {
      this.frame(2, `${this._headHtml('Deneme')}<div class="ls-state"><p>Cümleler yüklenemedi. Bağlantınızı denetleyip yeniden deneyin.</p></div><button type="button" class="mq-main" id="me-home-btn">Geri dön</button>`);
      this.on('me-home-btn', () => closeGame());
      return;
    }
    const { fresh, rest } = freshFirst(all, this.id, pool, W);
    // Quiz'de az önce cümlesi sorulan kelime sona kalır: aynı soru aynı şıklarla ikinci kez gelmesin
    const quiz = YdsQuizGame.asked[this.id] || new Set(), line = [...shuffleArray(fresh), ...rest].sort((a, b) => quiz.has(key(a)) - quiz.has(key(b))), used = new Set();
    // Boşluğa aynı sözcük gelen iki kayıttan ("contribute" / "contribute to") biri sorulur
    const one = line.filter(w => { const a = normEn(SentenceBank.get(w).answer); return !used.has(a) && used.add(a); }), words = shuffleArray([...one, ...line.filter(w => !one.includes(w))].slice(0, W));
    all[this.id] = new Set([...(all[this.id] || []), ...words.map(key)]);
    this.questions = [...words.map(w => this._build(w)), ...(this.text ? this.text.q : []).map(([kind, stem, opts, at, note]) => ({ kind, stem, at, note, answer: opts[0], options: shuffleArray(opts), choice: null }))];
    this.phase = 'exam';
    this.startTime = Date.now();
    this.endTime = this.startTime + this.questions.length * MiniExamGame.MINUTE;
    this._showScore(false);
    this._frame();
    this._paint();
    window.addEventListener('keydown', this.keyHandler);
    window.addEventListener('pagehide', this.hideHandler);
    document.addEventListener('visibilitychange', this.tickHandler);
    this.ticker = setInterval(this.tickHandler, 250);
  }

  _frame() {
    if (!this.frame(2, `
      <div class="me-top">${this.exitHtml()}
        <div class="me-clock"><b id="me-timer" class="me-timer"></b><span id="me-warn" class="me-warn" hidden>Son 1 dakika</span></div>
        <span class="mq-no" id="me-no"></span></div>
      <div class="de-ic" id="de-body"></div>
      <div class="de-alt" id="de-nav"><button type="button" class="wk-dark" id="me-prev" data-tap-fast aria-label="Önceki soru">${svg(ICON.left)}</button><button type="button" class="wk-dark" id="de-form">Optik form</button><button type="button" class="wk-dark" id="me-next" data-tap-fast aria-label="Sonraki soru">${svg(ICON.chev)}</button></div>
      <div class="de-alt iki" id="de-end" hidden><button type="button" class="wk-dark" id="de-back">Sorulara dön</button><button type="button" class="wk-main" id="me-finish">Denemeyi bitir</button></div>
      <div id="me-confirm" class="me-confirm" role="dialog" aria-modal="true" aria-labelledby="me-confirm-text" hidden><div>
        <p id="me-confirm-text"></p><button type="button" id="me-yes" class="wk-main">Evet, bitir</button><button type="button" id="me-cancel" class="wk-dark">Vazgeç</button></div></div>`)) return;
    this.on('me-prev', () => this._go(this.index - 1));
    this.on('me-next', () => (this.index === this.questions.length - 1 ? this._sheet(true) : this._go(this.index + 1)));
    this.on('de-form', () => this._sheet(true));
    this.on('de-back', () => this._sheet(false));
    this.on('me-finish', () => (this.questions.some(q => q.choice === null) ? this._ask() : this._finish()));
    this.on('me-cancel', () => this._closeAsk());
    this.on('me-yes', () => (this.leaving ? closeGame() : this._finish()));
    $('de-body').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (e.detail) b.blur();
      if (b.dataset.q) { this.index = Number(b.dataset.q); this._sheet(false); } else this._choose(Number(b.dataset.index));
    });
    this._tick();
  }

  // Optik form açılır ya da kapanır. Düğmelerin yeri değiştiği için çift dokunuş koruması yeniden kurulur
  _sheet(on) {
    if (this._tick() || this.confirming) return;
    this.form = on;
    this._paint();
    TapGuard.arm(this.root);
  }
  _go(i) { if (!this.form) super._go(i); }
  _choose(i) { if (!this.form) super._choose(i); }
  _flag() {}
  _fitQuestion() {}

  _paint() {
    const box = $('de-body'), n = this.questions.length, q = this.questions[this.index], no = $('me-no');
    if (!box) return;
    $('de-nav').hidden = this.form;
    $('de-end').hidden = !this.form;
    if (this.form) {
      const full = this.questions.filter(x => x.choice !== null).length, blank = this.questions.map((x, i) => (x.choice === null ? i + 1 : 0)).filter(Boolean);
      no.textContent = `${full} / ${n} dolu`;
      no.removeAttribute('aria-label');
      box.innerHTML = `<div class="de-form" style="--k:${Math.ceil(n / 2)}">${this.questions.map((x, i) => `<button type="button" data-q="${i}" aria-label="${i + 1}. soru: ${x.choice === null ? 'boş' : 'ABCD'[x.choice]}"><b>${i + 1}</b>${[0, 1, 2, 3].map(k => `<i class="${k === x.choice ? 'd' : ''}">${'ABCD'[k]}</i>`).join('')}</button>`).join('')}</div>
        <p class="de-bos">${!blank.length ? 'Boş soru yok.' : blank.length > 5 ? `${blank.length} soru boş. Soruya dönmek için üstüne dokunun.` : `${blank.length > 1 ? `${blank.slice(0, -1).map(x => x + '.').join(', ')} ve ` : ''}${blank[blank.length - 1]}. soru boş.`}</p>`;
      return;
    }
    no.textContent = `${this.index + 1} / ${n}`;
    no.setAttribute('aria-label', `Soru ${this.index + 1} / ${n}`);
    const gap = '<span class="yp-gap" role="img" aria-label="boşluk"></span>', old = $('yp-text'), top = old ? old.scrollTop : 0;
    box.innerHTML = `${q.word ? `<div class="de-kart"><b>${this.index + 1}</b><p lang="en">${escapeHtml(q.before)}${gap}${escapeHtml(q.after)}</p></div>`
      : `<div class="yp-kap"><div class="yp-text" id="yp-text" lang="en" tabindex="0">${this.text.p.map(p => `<p>${p.map(([en]) => escapeHtml(en)).join(' ')}</p>`).join('')}</div></div><h2 class="yp-ask" lang="en">${this.index + 1}. ${escapeHtml(q.stem).replace('----', gap)}</h2>`}
      <div class="mq-opts" id="me-options" lang="en">${q.options.map((text, i) => `<button type="button" class="mq-opt" data-index="${i}"><em aria-hidden="true">${'ABCD'[i]}</em><span>${trHtml(text)}</span></button>`).join('')}</div>`;
    const page = $('yp-text');
    if (page) {   // soru değişince metin okunan yerde kalır
      const fade = () => page.classList.toggle('alt', page.scrollTop + page.clientHeight < page.scrollHeight - 4);
      page.scrollTop = top; page.addEventListener('scroll', fade, { passive: true }); fade();
    }
    $('me-prev').disabled = this.index === 0;
    this._marks();
  }
  _marks() {
    const q = this.questions[this.index];
    document.querySelectorAll('#me-options button').forEach((b, i) => { b.classList.toggle('me-secili', i === q.choice); b.setAttribute('aria-pressed', i === q.choice); });
  }

  // Geri tuşu: formdan soruya, incelemeden sonuca; soruda (cevap varsa) sorar
  onBack() {
    if (!this.confirming && this.phase === 'exam' && this.form) { this._sheet(false); return true; }
    if (this.review) { this._result(); return true; }
    return super.onBack();
  }
  leave() { if (this.review) this._result(); else super.leave(); }

  _clock(sec) { return super._clock(sec).padStart(5, '0'); }

  // Metin soruları kelime ilerlemesine yazılmaz
  _commit() {
    const all = this.questions;
    this.questions = all.filter(q => q.word);
    try { super._commit(); } finally { this.questions = all; }
  }

  _renderResult(timeUp) {
    const right = this.questions.filter(q => this._right(q)).length, key = 's:den:' + this.id, best = Store.get(key);
    this.timeUp = timeUp;
    if (this._owner() && this.finished) this.finished();
    if (this._owner() && (typeof best !== 'number' || right > best)) { Store.set(key, right); Store.push(); }
    this._result();
  }
  // Metin sorusu: kelime sorusunda sorulan kelime de yazar
  aboutHtml(q) { const m = q.kind === 'Kelime' && q.stem.match(/"([^"]+)"/); return m ? `<b lang="en">${escapeHtml(m[1])}</b>Paragraf, kelime sorusu` : `<b>Paragraf</b>${q.kind}`; }
  _result() {
    this.review = false;
    const all = this.questions, right = (list) => list.filter(q => this._right(q)).length, blank = all.filter(q => q.choice === null).length, wrong = all.length - right(all) - blank;
    const words = all.filter(q => q.word), text = all.filter(q => !q.word), rows = all.map((q, i) => ({ q, i })).filter(x => !this._right(x.q)), part = (name, list) => `<div><span>${name}</span><b>${right(list)}/${list.length}</b></div>`;
    this.frame(2, `${this._headHtml(this.timeUp ? 'Süre doldu' : 'Deneme bitti')}
      <div class="mq-page"><p class="mq-big" id="me-score">${right(all)} / ${all.length}</p>
        <p class="mq-sum">${[wrong ? `${wrong} yanlış` : '', blank ? `${blank} boş` : ''].filter(Boolean).join(', ') || 'Soruların hepsini bildiniz'}. ${Math.max(1, Math.round(this.usedMs / 60000))} dakikada çözdünüz.</p>
        <h2>Bölümlere göre</h2><div class="de-liste">${part('Kelime soruları', words)}${text.length ? part('Paragraf soruları', text) : ''}</div>
        ${rows.length ? `<h2>Yanlış ve boşlar</h2><div class="de-liste no">${rows.map(({ q, i }) => `<div><b>${i + 1}</b><span>${q.word ? `<b lang="en">${escapeHtml(q.word.en)}</b>${trHtml(q.word.tr)}` : this.aboutHtml(q)}</span></div>`).join('')}</div>` : ''}</div>
      <div class="ls-foot"><button type="button" class="wk-main" id="de-review">Cevapları incele</button><button type="button" class="wk-dark" id="me-home-btn">Bitir</button></div>`);
    this.on('de-review', () => this._review());
    YdsTab.addNextExam(this.root, this.no, this.id, 'Deneme');
    this.on('me-home-btn', () => closeGame());
  }
  _review() {
    this.review = true;
    const missed = this.questions.filter(q => q.word && !this._right(q)).map(q => q.word), lines = this.text ? this.text.p.flat() : [], byEn = new Map(WordStore.getAllWords().map(w => [WordProgress.key(w), w]));
    const row = (q, i) => {
      const kind = q.choice === null ? 'Boş' : this._right(q) ? 'Doğru' : 'Yanlış', mine = kind === 'Yanlış' ? `<p class="me-res-mine">Seçtiğiniz: <span lang="en">${escapeHtml(q.options[q.choice])}</span>${q.word && byEn.get(normEn(q.options[q.choice])) ? ` = ${trHtml(byEn.get(normEn(q.options[q.choice])).tr)}` : ''}</p>` : '';
      return `<li class="me-res"><p class="me-res-head">${kind === 'Boş' ? '' : this.icon(kind === 'Doğru' ? 'ok' : 'x')}<b>${kind}</b><span>Soru ${i + 1}</span></p>
        ${q.word ? `<p class="me-res-sent" lang="en">${escapeHtml(q.before)}<b>${escapeHtml(FillBlanksGame.prototype._cased(q.answer, q.before))}</b>${escapeHtml(q.after)}</p><p class="me-res-tr">${escapeHtml(q.tr)}</p><p class="me-res-mean"><b lang="en">${escapeHtml(q.word.en)}</b> = ${trHtml(q.word.tr)}</p>${mine}`
          : `<p class="me-res-sent" lang="en">${escapeHtml(q.stem)}</p><p class="me-res-mean">Doğrusu: <b lang="en">${escapeHtml(q.answer)}</b></p>${mine}<p class="me-res-mean" lang="en">${escapeHtml(lines[q.at][0])}</p><p class="me-res-tr">${trHtml(lines[q.at][1])}</p>${q.note && q.kind !== 'Ayrıntı' ? `<p class="me-res-mean">${trHtml(q.note)}</p>` : ''}`}</li>`;
    };
    this.frame(2, `${this._headHtml('Cevaplar')}<div class="mq-page"><ol class="me-list">${this.questions.map(row).join('')}</ol>
        ${lines.length ? `<h2>Metnin Türkçesi</h2><div class="yp-iki">${lines.map(([en, tr]) => `<div><p lang="en">${escapeHtml(en)}</p><p>${trHtml(tr)}</p></div>`).join('')}</div>` : ''}</div>
      <div class="ls-foot">${missed.length ? '<button type="button" class="wk-main" id="de-study">Kaçırdıklarımı çalış</button>' : ''}<button type="button" class="${missed.length ? 'wk-dark' : 'wk-main'}" id="me-home-btn">Bitir</button></div>`);
    this.on('de-study', () => { this.destroy(); currentGameInstance = new FlashcardsGame(missed, { skipSetup: true }); currentGameInstance.init(); });
    this.on('me-home-btn', () => closeGame());
  }
}
// Quiz: günün kelimelerinden 10 karışık soru (anlamı, İngilizcesi, cümle içinde, dinleyince). Cevap hemen görünür ve o anda yazılır;
// sonda hangi türde zorlanıldığı ve kaçan kelimeler çıkar. En iyi sonuç hesapta durur (s:quiz:<gün>).
class YdsQuizGame extends MqScreen {
  static WORDS = 10;
  static KINDS = { anlam: ['Anlamı', 'Bu kelimenin anlamı hangisi?', 3], ing: ['İngilizcesi', 'Bunun İngilizcesi hangisi?', 2], cumle: ['Cümle içinde', 'Boşluğa hangisi gelir?', 3], ses: ['Dinleyince', 'Duyduğunuz kelimenin anlamı hangisi?', 2] };
  static NEXT = 1000;   // anlam ve İngilizce sorusunda doğru cevaptan sonra kendiliğinden ilerler
  static asked = {};    // gün → bu oturumda sorulanlar: yeni quizde önce sorulmamışlar gelir
  // Okunuşu başka bir kelimeyle aynı olan ya da iki türlü okunanlar yalnızca dinleyerek sorulmaz (soru havuzu değildir)
  static SAME = new Set('accept ad add affect aid aisle allot aloud alter ant arc ascent aunt ball band bare barren base bean bear beat bee berry bin birth blue board bored bow brake bread break build bury buy cache capital cash ceiling cell cellar censor cent cereal chilly choose cite clause close clothes coarse complement content cord core corps council counsel course creek cruise cue current cypress dam dear descent desert dessert die discrete draught due dye effect ewe except eye fair fairy fare feat ferry fete find flare flee floe flour flower flu for foul four fur gate gene great guest guise hair hall halve hay heal hear heir herd heroine hire hole holy horse hostel hostile hour idle in invalid isle jeans key knot know lane lapse lead leak least lessen lesson lie live loan magnate mail main male manner marry martial meat medal meet mind miner minor minute mist morning muscle naval need new night no none nose not object one or ore owe pact pain pair palate pale past patience pause pea peace peak pear peer perish personal pie piece plain plane pole poll populace populous pray presence present prey principal principle profit prophet queue rain raise read real record red refuse reign rein right ring rite road role roll root rough rout route sail sale sauce scene scent sea see seem seize sell sensor serial sew sheer sight site sleight so soar sole some son sort soul source stair stake stare steak steal steel steppe storey story straight strait suite sum sun sweet symbol tail tale taut team tear teem tense their there throne through tide to toe too two use vary vein waist wait war warn waste wave way weak wear weather week weigh weight whether which whole wholly wind wine witch wood would wrap wrapper write wry'.split(' '));

  init(opts) {
    this.cls = 'yp qz';
    this.no = opts.no; this.id = opts.id; this.unit = opts.title; this.pool = opts.pool || [];
    this.keyHandler = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !this.root) return;
      const k = String(e.key).toLowerCase(), i = k.length !== 1 ? -1 : '1234'.includes(k) ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
      if (k === 'enter' && !(document.activeElement && document.activeElement.matches('button'))) this.root.querySelector('.mq-main, .wk-main')?.click();
      else if (k === 'r') $('qz-say')?.click();
      else if (k === 'h') this.hint();
      else if (this.asking && i >= 0) this.answer(i);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', this.keyHandler);
    this.frame(2, `${this.topHtml('Quiz')}<div class="ls-state"><p class="late">Sorular hazırlanıyor…</p></div>`);
    SentenceBank.load().then(() => { if (!this.gone) this.start(); });
  }
  topHtml(title) { return `<div class="mq-top">${this.exitHtml()}<h1>${title}</h1>${this.items ? '' : `<span class="mq-no">${this.unit}</span>`}</div>`; }

  canHear() {
    if (!('speechSynthesis' in window)) return false;
    const v = window.speechSynthesis.getVoices();   // liste geç gelebilir: boşsa engel sayılmaz
    return !v.length || v.some(x => /^en/i.test(x.lang));
  }
  start() {
    const Q = YdsQuizGame, key = (w) => WordProgress.key(w), all = uniqueWords([...this.pool, ...YdsTab.dayWords(this.no)]), own = uniqueWords(this.pool), size = Math.min(Q.WORDS, own.length);
    const { fresh, rest } = freshFirst(Q.asked, this.id, own, size);
    const pool = [...shuffleArray(fresh), ...rest], take = (n, ok) => { const out = []; for (let i = 0; i < pool.length && out.length < n;) if (ok(pool[i])) out.push(...pool.splice(i, 1)); else i++; return out; };
    const sent = (w) => { const s = SentenceBank.get(w); return !!s && (s.distractors || []).length > 2; };
    const heard = (w) => /^[a-z]+(?:[ -][a-z]+)*$/i.test(w.en) && !Q.SAME.has(w.en.toLowerCase());
    const pick = { ses: this.canHear() ? take(Q.KINDS.ses[2], heard) : [], cumle: take(Q.KINDS.cumle[2], sent), ing: take(Q.KINDS.ing[2], () => true) };
    pick.anlam = take(size - pick.ses.length - pick.cumle.length - pick.ing.length, () => true);
    this.items = shuffleArray(Object.entries(pick).flatMap(([kind, list]) => list.map(w => this.build(kind, w, all))));
    Q.asked[this.id] = new Set([...(Q.asked[this.id] || []), ...this.items.map(q => key(q.word))]);
    this.i = 0;
    this.ask();
  }
  build(kind, word, all) {
    if (kind === 'cumle') {
      const s = SentenceBank.get(word);
      return { kind, word, s, options: shuffleArray([{ text: s.answer, word, ok: true }, ...s.distractors.slice(0, 3).map(text => ({ text, word: YdsTab.byKey.get(normEn(text)) }))]) };
    }
    const tr = kind !== 'ing', text = (w) => (tr ? askTr(w) : w.en);
    return { kind, word, options: shuffleArray([{ text: text(word), word, ok: true }, ...pickDistractorWords(all, word, 3, tr ? 'tr' : 'en').map(w => ({ text: text(w), word: w }))]) };
  }

  stripHtml() {
    return `<ol class="qz-serit">${this.items.map((q, k) => { const s = q.right === undefined ? '' : q.right ? 'd' : 'y'; return `<li class="${s || (k === this.i ? 'su' : '')}" aria-label="${k + 1}. soru${s ? (q.right ? ': doğru' : ': yanlış') : k === this.i ? ', şimdi' : ''}">${s ? this.icon(q.right ? 'ok' : 'x') : k + 1}</li>`; }).join('')}</ol>`;
  }
  ask() {
    const q = this.items[this.i], { kind, word } = q, tr = kind === 'anlam' || kind === 'ses';
    this.asking = true;
    const body = kind === 'ses' ? `<button type="button" class="qz-dinle" id="qz-say" data-tap-free aria-label="Dinle">${this.icon('sound')}</button><p class="qz-ip">Dinlemek için dokunun</p><button type="button" class="qz-yok" id="qz-mute">Şu an dinleyemiyorum</button>`
      : kind === 'cumle' ? `<p class="qz-cum" lang="en">${gapHtml(q.s.text, '<span class="yp-gap" role="img" aria-label="boşluk"></span>')}</p>${q.s.tr && LevelFocus.rung() < 3 ? '<button type="button" class="qz-yok" id="qz-hint">Türkçesini göster</button>' : ''}`
        : `<p class="qz-soz"${kind === 'anlam' ? ' lang="en"' : ''}>${kind === 'anlam' ? escapeHtml(word.en) : trHtml(askTr(word))}</p>`;
    if (!this.frame(2, `${this.topHtml('Quiz')}${this.stripHtml()}
      <div class="qz-kart" id="qz-card"><h2>${YdsQuizGame.KINDS[kind][1]}</h2><div class="qz-orta">${body}</div></div>
      <div class="mq-opts" id="qz-opts"${tr ? '' : ' lang="en"'}>${q.options.map((o, k) => `<button type="button" class="mq-opt" data-k="${k}"><em aria-hidden="true">${'ABCD'[k]}</em><span>${tr ? trHtml(o.text) : escapeHtml(o.text)}</span></button>`).join('')}</div>`)) return;
    this.root.querySelectorAll('.mq-opt').forEach(b => b.addEventListener('click', () => this.answer(Number(b.dataset.k))));
    this.on('qz-hint', () => this.hint());
    this.fitCard();
    if (kind === 'ses') {
      this.on('qz-say', () => AudioService.speak(word.en));
      this.on('qz-mute', () => this.mute());   // ses kendiliğinden çalmaz (kullanıcı isteği)
    }
  }
  // Başlangıç düzeyinde cümlenin Türkçesi istenince açılır; açılan soru "hatırlama" sayılır (Hatırlama ve Boşluk Doldurma'daki gibi)
  hint() {
    const q = this.items && this.items[this.i], b = $('qz-hint');
    if (!b || !this.asking) return;
    q.hinted = true;
    b.outerHTML = `<p class="qz-tr" id="qz-hint-tr">${trHtml(q.s.tr)}</p>`;
    focusText($('qz-hint-tr'));
    this.fitCard();
  }
  // Dinleme soruları bu quizde yazılı sorulur; şıklar aynı kalır
  mute() {
    if (!this.asking) return;
    window.speechSynthesis && window.speechSynthesis.cancel();
    this.items.forEach(q => { if (q.kind === 'ses' && q.right === undefined) q.kind = 'anlam'; });
    this.ask();
  }

  answer(k) {
    const q = this.items[this.i], o = q.options[k];
    if (!this.asking || !o) return;
    this.asking = false;
    q.right = !!o.ok;
    const [game, skill] = q.kind === 'cumle' ? ['fill-blanks', q.hinted ? 'recall' : 'context'] : ['multiple-choice', q.kind === 'ing' ? 'recall' : 'recognition'];
    if (q.right) WordStore.recordSuccess(q.word.id, game, skill);
    else { WordStore.recordMistake(q.word.id, game, skill); if (o.word && q.kind !== 'cumle') Confused.add(q.word, o.word); }
    this._mark('qz-opts', q.options, k);
    this.root.querySelector('.qz-serit').outerHTML = this.stripHtml();
    this.say(`${q.right ? 'Doğru' : 'Yanlış'}. ${q.word.en}: ${q.word.tr}`);
    if (q.right && (q.kind === 'anlam' || q.kind === 'ing')) { this.timer = setTimeout(() => this.next(), YdsQuizGame.NEXT); return; }
    // Yanlışta, cümlede ve dinlemede cevap kartta açılır; "Devam" beklenir
    this.root.querySelectorAll('.mq-opt.dim').forEach(b => b.remove());
    const w = q.word, mine = !q.right;
    $('qz-card').innerHTML = `<h2>${q.right ? 'Doğru' : 'Yanlış'}</h2><div class="qz-orta ac">
      ${q.s ? `<p class="qz-cum" lang="en">${SentenceBank.filled(q.s)}</p><p class="qz-tr">${trHtml(q.s.tr)}</p>` : ''}
      <div class="qz-bas"><b lang="en">${escapeHtml(w.en)}</b><button type="button" id="qz-say" aria-label="Dinle">${this.icon('sound')}</button></div>${Meanings.html(w.tr)}
      ${mine ? `<p class="qz-sec">Seçtiğiniz: <b lang="en">${escapeHtml(o.word ? o.word.en : o.text)}</b>${o.word ? ` = ${trHtml(o.word.tr)}` : ''}</p>` : ''}</div>`;
    this.root.insertAdjacentHTML('beforeend', '<button type="button" class="mq-main" id="qz-next">Devam</button>');
    TapGuard.arm(this.root);
    this.on('qz-say', () => AudioService.speak(w.en));
    this.on('qz-next', () => this.next());
    this.fitCard();
  }
  next() { clearTimeout(this.timer); if (this.gone) return; if (++this.i < this.items.length) this.ask(); else this.end(); }

  // Yazı kesilmez: önce karttaki yazı biraz küçülür; cevap açıkken kartta da yazan şıklar kalkar; sonra ikisi de küçülür, yine sığmazsa kart kayar
  fitCard() {
    const card = $('qz-card'), opts = $('qz-opts'), box = card && card.querySelector('.qz-orta');
    if (!box) return;      // sonuç ekranı
    opts.classList.remove('mq-enter');
    const over = () => box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1;
    let k = 1, f = parseFloat(getComputedStyle(opts).fontSize);
    // Sözcük harften bölünmez: satırına sığmayanın yalnızca kendi yazısı küçülür
    box.querySelectorAll('.qz-soz, .qz-bas b, .qz-cum, .qz-tr, .qz-sec, .mn').forEach(el => {
      el.style.removeProperty('--n');
      for (let n = 1; el.scrollWidth > el.clientWidth + 1 && n > 0.4;) { n -= 0.03; el.style.setProperty('--n', n); }
    });
    const small = (min) => { while (over() && k > min) { k -= 0.04; card.style.setProperty('--k', k); } };
    small(0.82);
    if (over() && card.querySelector('.qz-sec')) opts.querySelector('.wrong')?.remove();
    if (over() && !this.asking) opts.querySelector('.correct')?.remove();
    while (over() && f > 14.5) { f -= 0.5; opts.style.fontSize = `${f}px`; }
    small(0.68);
  }

  end() {
    const n = this.items.length, right = this.items.filter(q => q.right).length, missed = this.items.filter(q => !q.right).map(q => q.word), key = 's:quiz:' + this.id, best = Store.get(key);
    if (typeof best !== 'number' || right > best) { Store.set(key, right); Store.push(); }
    WordProgress.flush();
    const rows = Object.entries(YdsQuizGame.KINDS).map(([kind, [name]]) => {
      const list = this.items.filter(q => q.kind === kind), r = list.filter(q => q.right).length;
      return list.length ? `<div><span>${name}</span><span class="qz-nok" aria-hidden="true">${list.map((_, i) => `<i class="${i < r ? 'd' : ''}"></i>`).join('')}</span><b>${r}/${list.length}</b></div>` : '';
    }).join('');
    const m = missed.length, study = m === 1 ? 'Bu kelimeyi çalış' : m === 2 ? 'Bu ikisini çalış' : `Bu ${m} kelimeyi çalış`;
    if (!this.frame(2, `${this.topHtml('Quiz bitti')}
      <div class="mq-page"><p class="mq-big" id="qz-score">${right} / ${n}</p><p class="mq-sum">${this.unit}, öğrendiğiniz kelimelerden</p>
        <h2>Nasıl sorulunca bildiniz?</h2><div class="de-liste qz-tur">${rows}</div>
        ${m ? `<h2>Bir daha bakalım</h2><div class="de-liste no">${missed.map((w, i) => `<div><span><b lang="en">${escapeHtml(w.en)}</b>${trHtml(w.tr)}</span><button type="button" class="qz-kucuk" data-i="${i}" data-tap-free aria-label="Dinle: ${escapeHtml(w.en)}">${this.icon('sound')}</button></div>`).join('')}</div>` : ''}</div>
      <div class="ls-foot">${m ? `<button type="button" class="wk-main" id="qz-study">${study}</button>` : ''}<button type="button" class="${m ? 'wk-dark' : 'wk-main'}" id="qz-home">Bitir</button></div>`)) return;
    this.root.querySelectorAll('.qz-kucuk').forEach(b => b.addEventListener('click', () => AudioService.speak(missed[b.dataset.i].en)));
    this.on('qz-study', () => { this.destroy(); currentGameInstance = new FlashcardsGame(missed, { skipSetup: true }); currentGameInstance.init(); });
    this.on('qz-home', () => closeGame());
    YdsTab.addNextExam(this.root, this.no, this.id, 'Quiz');
  }
  destroy() { this.gone = true; this.asking = false; clearTimeout(this.timer); window.removeEventListener('keydown', this.keyHandler); if (window.speechSynthesis) window.speechSynthesis.cancel(); }
}
Object.assign(GAMES, { 'yds-quiz': YdsQuizGame, 'yds-paragraf': YdsTextGame, 'yds-deneme': YdsExamGame, 'yds-kart': YdsCardsGame, 'yds-tekrar': YdsReviewGame,
  'yds-giris': YdsSetupPage, 'yds-bitti': YdsDonePage, 'yds-liman': YdsHarbourPage, 'yds-nasil': YdsHowPage, 'yds-kolay': YdsEasyPage, 'yds-inatci': StubbornReviewGame });

// ---------------------------------------------------------------------------------------------- Uygulamaya bağlanma
const safe = (fn) => { try { return fn(); } catch (e) { console.warn('Atölye:', e); } };   // sekmedeki bir hata uygulamayı durdurmasın

const homeRender = HomeScreen.render;
HomeScreen.render = function () {
  homeRender.apply(this, arguments);
  if (document.body.classList.contains('in-game') || !$('yds-page')) return;
  safe(() => { YdsTab.attach(); if (this.page === 'yds') YdsTab.render(); else if (this.page === 'bugun') YdsTab.home(); else if (this.page === 'ben') YdsTab.me(); YdsTab.celebrate(); YdsTab.ask(); });
};

const record = WordProgress.record;
WordProgress.record = function (word, correct, gameType, skillOverride, now = Date.now()) {
  const p = this.get(word), seen = p ? p.seen : 0, due = p ? p.due : 0, fresh = YdsTab.isFree(word);
  const out = record.call(this, word, correct, gameType, skillOverride, now);
  if (out) safe(() => YdsTab.recorded(word, correct, this.skillFor(gameType, skillOverride), seen, due, now, fresh));
  return out;
};

// Ortak kütüphaneyi yüklenen listeyle değiştirir. Önce eski liste yedek dosyası olarak iner ("Sözlükten içe aktar" ile geri yüklenebilir).
async function replaceLibrary(panel) {
  const out = $('yds-file-status');
  let words = [];
  try { words = (await (await apiFetch('/api/words?yds=liste')).json()).words || []; } catch (e) { /* aşağıda söylenir */ }
  const total = words.length;
  if (!total) { out.textContent = 'Önce listeyi yükleyin.'; return; }
  try { await panel.libraryReady(); } catch (e) { out.textContent = e.message; return; }   // yedek dosyası tam listeden yazılır
  const old = panel.library, inList = new Set(words.map(w => w.en.toLowerCase())), extra = old.filter(w => !inList.has(String(w.english || '').trim().toLowerCase())).length;
  panel.dialog('Kelimeleri değiştir', `
    <p>Kütüphanedeki <b>${num(old.length)}</b> kelime silinecek, yerine listedeki <b>${num(total)}</b> kelime gelecek. Bütün kullanıcılar için geçerli.</p>
    ${extra ? `<p>Listede olmayan <b>${num(extra)}</b> kelime (panelden ekledikleriniz de) tamamen gider.</p>` : ''}
    <p class="admin-note">Panelde yazdığınız örnek cümle ve okunuşlar silinir, seviyeler listedekilerle değişir. Yedek dosyasında yazılı kalırlar ama yüklenince kendiliğinden geri gelmezler.</p>
    <p class="admin-note">Silinmeden önce eski liste <b>eski-kelimeler.json</b> olarak iner; dosyayı saklayın. İlerleme kayıtları silinmez.</p>
    <p class="admin-note">Onaylamak için <b>DEĞİŞTİR</b> yazın:</p><input id="yds-confirm" class="admin-input" autocomplete="off">`, async (dlg) => {
    if (!/^de[ğg][iıİI]şt[iıİI]r$/i.test(dlg.querySelector('#yds-confirm').value.trim())) throw new Error('Onay için DEĞİŞTİR yazın.');
    if (old.length) panel.saveJson('eski-kelimeler.json', { format: 1, entries: old.map(w => ({ en: w.english, tr: w.turkish, syn: w.synonyms || [], ant: w.antonyms || [], core: true, okunus: w.pronunciation || '', ornek: [w.example_en || '', w.example_tr || ''], seviye: Number(w.yds_level) || 0 })) });
    const r = await panel.call('yds_list', { step: 'replace', total });
    showToast(`${num(r.total)} kelime yüklendi.`, 'success');
    await panel.renderLibrary(true);
    if ($('yds-file-status')) $('yds-file-status').textContent = `${num(r.removed)} eski kelime kaldırıldı, ${num(r.total)} kelime geldi.`;
    if (AuthStore.fetchUserWords) AuthStore.fetchUserWords();
  }, 'Değiştir', true);
}

// Dosya yayındaki listeden ne kadar farklı? moved = ikisinde de olup sırası (yani günü) değişebilecek kelimeler
function listDiff(old, now) {
  const key = (w) => String((w && w.en) || '').trim().toLowerCase(), at = new Map(now.map((w, i) => [key(w), i])), was = new Set(old.map(key));
  const body = (w) => JSON.stringify([w.tr, w.lv, w.s || null, w.syn || [], w.ant || []]);
  let gone = 0, moved = 0, changed = 0;
  old.forEach((w, i) => {
    const n = now[i] && key(now[i]) === key(w) ? i : at.get(key(w));   // aynı başlık iki kez varsa kendi yerine bakılır
    if (n === undefined) { gone++; return; }
    if (n !== i) moved++;
    if (body(now[n]) !== body(w)) changed++;
  });
  return { gone, moved, changed, added: now.filter(w => !was.has(key(w))).length };
}
// Yayınlamadan önce sorar: gün sınırları listenin sırasına bağlıdır, yanlış dosya herkesin günlerini kaydırırdı. true = yayınla
function askList(panel, old, now) {
  const { gone, moved, changed, added } = listDiff(old, now), risky = gone > 0 || moved > 0, li = (n, t) => (n ? `<li><b>${num(n)}</b> ${t}</li>` : '');
  return new Promise((done) => {
    const dlg = panel.dialog('Çalışma listesini yayınla', `
      <p>Yayındaki listede <b>${num(old.length)}</b>, dosyada <b>${num(now.length)}</b> kelime var. Bütün kullanıcılar için geçerli.</p>
      <ul>${li(gone, 'kelime listeden çıkacak')}${li(added, 'yeni kelime gelecek')}${li(moved, 'kelimenin sırası değişecek: bitirilmiş günler yarım görünebilir')}${li(changed, 'kelimenin anlamı, cümlesi, düzeyi ya da eş / zıt anlamlısı dosyadakiyle değişecek (panelde düzelttikleriniz de)')}</ul>${gone + moved + changed + added ? '' : '<p>Dosya yayındaki listeyle aynı.</p>'}
      <p class="admin-note">Önce yayındaki liste <b>calisma-listesi-yedek.json</b> olarak iner; aynı yerden yüklerseniz her şey eski hâline döner. İlerleme silinmez.</p>
      ${risky ? '<p class="admin-note">Onaylamak için <b>YAYINLA</b> yazın:</p><input id="yds-list-confirm" class="admin-input" autocomplete="off">' : ''}`, async (d) => {
      if (risky && !/^yay[ıiIİ]nla$/i.test(d.querySelector('#yds-list-confirm').value.trim())) throw new Error('Onay için YAYINLA yazın.');
      panel.saveJson('calisma-listesi-yedek.json', { format: 'yds-1', words: old });
      done(true);
    }, 'Yayınla', risky);
    dlg.onClosed = () => done(false);
  });
}

// Yönetim paneli → Kütüphane: YDS listesini yükleme.
const adminLibrary = AdminPanel.renderLibrary;
AdminPanel.renderLibrary = async function () {
  const r = await adminLibrary.apply(this, arguments);
  const last = $('lib-import-status') && $('lib-import-status').closest('.admin-section');
  if (last && !$('yds-file')) {
    last.insertAdjacentHTML('afterend', `<div class="admin-section"><h5>Çalışma listesi</h5>
      <p class="admin-note">Dosya yüklemek yalnızca Ana Menü ve Atölye'nin listesini değiştirir; kütüphanedeki kelimeler aynı kalır. Yeni dosya eskisinin yerine geçer, ilerleme silinmez.</p>
      <input type="file" id="yds-file" class="admin-input mt-2" accept=".json,application/json"><div id="yds-file-status" class="admin-import-status" role="status"></div>
      <button type="button" id="yds-replace" class="admin-btn danger mt-2">Uygulamanın kelimelerini bu listeyle değiştir</button></div>`);
    $('yds-replace').addEventListener('click', () => replaceLibrary(this));
    $('yds-file').addEventListener('change', async (e) => {
      const file = e.target.files[0], out = $('yds-file-status'), say = (t) => { if (out) out.textContent = t; };
      if (!file) return;
      e.target.disabled = true;
      try {
        let j = null;
        try { j = JSON.parse(await file.text()); } catch (err) { /* aşağıda söylenir */ }
        if (!j || j.format !== 'yds-1' || !Array.isArray(j.words) || !j.words.length) throw new Error('Bu dosya YDS listesi değil.');
        const live = await (await apiFetch('/api/words?yds=liste')).json();
        if (!live.success) throw new Error('Yayındaki liste okunamadı.');
        if (live.words.length && !await askList(this, live.words, j.words)) { say('Vazgeçildi. Liste değişmedi.'); return; }
        say('Yükleniyor…');
        await this.call('yds_list', { step: 'start' });
        // Aynı anda üç paket. Biri hata verirse ötekiler de bitmeden dönülmez (geç kalan paket sonraki denemeye karışmasın).
        let at = 0, sent = 0, fail = null;
        const lane = async () => {
          while (at < j.words.length && !fail) {
            const part = j.words.slice(at, at + 400), from = at;
            at += 400;
            try { await this.call('yds_list', { step: 'add', from, words: part }); } catch (err) { fail = fail || err; return; }
            sent += part.length; say(`Yükleniyor… ${sent} / ${j.words.length}`);
          }
        };
        await Promise.all([lane(), lane(), lane()]);
        if (fail) throw fail;
        try { await this.call('yds_list', { step: 'finish', total: j.words.length }); } catch (err) {
          // Yanıt yolda kaybolmuş olabilir: liste yayına girdi mi, sunucuya sorulur
          let seen = null;
          try { seen = await (await apiFetch('/api/words?yds=liste')).json(); } catch (e2) { /* aşağıda söylenir */ }
          if (!seen || !seen.success) { const x = new Error('Bağlantı koptu. Listenin yayına girip girmediği bilinmiyor; panele yeniden girip bakın.'); x.unknown = true; throw x; }
          if (seen.version === live.version) throw err;
        }
        say(`${num(j.words.length)} kelime yüklendi. Atölye'ye alınıyor…`);
        // Bu oturumda ve bu cihazda hemen hazır olsun
        const copy = await YdsTab.download();
        if (copy) await YdsTab.load(copy.version);
        say(`${num(j.words.length)} kelime yüklendi. ${copy ? 'Atölye\'de hazır.' : 'Atölye bir sonraki açılışta bu listeyi kullanır.'}`);
      } catch (err) { say(err.unknown ? err.message : `Yüklenemedi: ${err.message} Eski liste kullanılmaya devam ediyor.`); }
      finally { e.target.disabled = false; e.target.value = ''; }
    });
  }
  return r;
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden) Store.push(true);
  else if (Store.uid) { lookAgain(); HomeScreen.render(); }   // ekran beklemeden çizilir, gelenler sonradan eklenir
});
// Gece yarısı ekranda açık duran sayfa yeni günle çizilir; yoksa düğme yazandan başka işi açıyordu
let drawnDay = YdsTab.today();
setInterval(() => {
  const day = YdsTab.today();
  if (day === drawnDay || document.hidden || currentGameInstance || document.querySelector('dialog[open]')) return;
  drawnDay = day;
  if (Store.uid) { lookAgain(); HomeScreen.render(); }
}, 30000);
// Öteki cihazda çalışılmış olabilir: sayfaya dönünce (yan yana duran pencerede de) hesaptaki kayıtlar yeniden alınır, en çok dakikada bir.
// Oyun açıkken de alınır: yoksa oyundan çıkınca ekran eski kalıyor, öteki cihazda biten iş yeniden soruluyordu. Açık oyunun soruları değişmez
function lookAgain() {
  if (Store.uid && currentGameInstance && currentGameInstance.sync) currentGameInstance.sync();   // Fotoğraftan kelimeler: oyun değil, sayfadır
  if (!Store.uid || YdsTab.asking || Date.now() - Store.pullAt < 60000) return false;
  YdsTab.refresh();
  return true;
}
window.addEventListener('focus', () => { if (!document.hidden) lookAgain(); });
window.addEventListener('online', () => { Store.push(); lookAgain(); });

window.YdsTab = YdsTab;
Object.assign(YdsTab, { Store, Exams, ListCopy, YolPage, Art });
safe(() => YdsTab.setup());
})();
