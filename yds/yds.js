// YDS SEKMESİ — kişisel sınav hazırlığı (yds/OKU.md). app.js'ten sonra yüklenir ve uygulamaya dışarıdan bağlanır:
// bu klasör ve index.html'deki iki satır silinirse uygulama eskisi gibi çalışır.
//  * İkinci bir tekrar sistemi YOKTUR: aralıklar ve aşamalar WordProgress'indir. Burada yalnızca kararlar ve günün sayıları tutulur.
//  * Kelime kararı ('w:<kelime>'): k = "Biliyorum" (7 gün sonra bir kez sorulur) · b = o soruda da bilindi, bitti · l = öğrenilecek · o = öğrenildi
//  * Her karar önce cihaza (yds_v1_<uid>), sonra sunucuya (yds_state) yazılır; son yazılan kazanır.
(() => {
'use strict';
const PACKET = 100, GOALS = [60, 30], TURN = 30;
const MIN_DAY = 10;   // günde sorulacak bundan az kelime kaldıysa (çoğuna "Biliyorum" denmişse) oyun bilinenlerle tamamlanır
const SIZES = [20, 30, 40, 50];   // günün kelimeleri bu parçalarla çalışılır; son seçenek "Hepsi"
// Planın bölümleri yalnızca bu uzunluktaki liste için bilinir (sıra liste dosyasından gelir); başka listede başlık yazılmaz
const PARTS = { total: 11287, list: [{ from: 1, name: 'Çıkmış sınavlardaki kelimeler', source: 'çıkmış sınavlardan', note: 'En sık çıkandan başlar.' }, { from: 70, name: 'Derslerde geçen kelimeler', source: 'derslerden', note: 'Çıkmış sınavlarda rastlanmayanlar.' }, { from: 84, name: 'Yedek kelimeler', source: 'yedek listeden', note: 'Yetişmezse sorun değil.' }] };
const REVIEW_MAX = 300;       // günde en çok bu kadar tekrar; kalan borç gibi gösterilmez, sonraki günlere kalır
const CHECK_DAYS = 7, CHECK_MAX = 40;
const DUE_HIGH = 300, DUE_OK = 200;   // hedefi 30'a indirme / yeniden 60'a çıkarma önerisi için bekleyen tekrar sayısı
const LOW = 0.7, HIGH = 0.85, MIN_SAMPLE = 30;
const FINAL_DAYS = 7;         // sınavdan önceki 7 gün yeni kelime açılmaz (28 Mart için 21-27 Mart)
const DAY = 86400000;
const num = (n) => Number(n).toLocaleString('tr-TR');
const $ = (id) => document.getElementById(id);
const svg = (d) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  left: '<path d="M15 6l-6 6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  gear: '<path d="M12.220 2h-.440a2 2 0 0 0-2 2v.180a2 2 0 0 1-1 1.730l-.430.250a2 2 0 0 1-2 0l-.150-.080a2 2 0 0 0-2.730.730l-.220.380a2 2 0 0 0 .730 2.730l.150.100a2 2 0 0 1 1 1.720v.510a2 2 0 0 1-1 1.740l-.150.090a2 2 0 0 0-.730 2.730l.220.380a2 2 0 0 0 2.730.730l.150-.080a2 2 0 0 1 2 0l.430.250a2 2 0 0 1 1 1.730V20a2 2 0 0 0 2 2h.440a2 2 0 0 0 2-2v-.180a2 2 0 0 1 1-1.730l.430-.250a2 2 0 0 1 2 0l.150.080a2 2 0 0 0 2.730-.730l.220-.390a2 2 0 0 0-.730-2.730l-.150-.080a2 2 0 0 1-1-1.740v-.500a2 2 0 0 1 1-1.740l.150-.090a2 2 0 0 0 .730-2.730l-.220-.380a2 2 0 0 0-2.730-.730l-.150.080a2 2 0 0 1-2 0l-.430-.250a2 2 0 0 1-1-1.730V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  book: '<path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  form: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8.500h.01M12 8.500h4M8 12h.01M12 12h4M8 15.500h.01M12 15.500h4"/>',
  quiz: '<circle cx="12" cy="12" r="10"/><path d="M9.100 9a3 3 0 0 1 5.800 1c0 2-3 3-3 3M12 17h.01"/>',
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
const Store = {
  uid: null, items: {}, dirty: {}, since: 0, pulled: false, timer: null, busy: false, pullAt: 0,
  get key() { return 'yds_v1_' + this.uid; },
  open(uid) {
    this.uid = uid;
    const o = uid ? LocalQueue.read(this.key) : {}, obj = (x) => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
    this.items = obj(o.items); this.dirty = obj(o.dirty); this.since = Number(o.since) || 0; this.pulled = !!o.pulled;
    this.pullAt = 0;
  },
  write() { try { localStorage.setItem(this.key, JSON.stringify({ items: this.items, dirty: this.dirty, since: this.since, pulled: this.pulled })); } catch (e) { /* depolama dolu: bellek + sunucu çalışır */ } },
  get(item) { const x = this.items[item]; return x ? x.v : undefined; },
  set(item, v) {
    if (!this.uid) return;
    const old = this.items[item];
    this.items[item] = { v, at: Math.max(Date.now(), old ? old.at + 1 : 0) };
    this.dirty[item] = 1;
    this.write();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push(), 2500);
  },
  async push(keepalive = false) {
    clearTimeout(this.timer);
    const uid = this.uid, names = Object.keys(this.dirty).slice(0, keepalive ? 150 : 400);
    if (!uid || !names.length || (this.busy && !keepalive) || !AuthStore.user || AuthStore.user.id !== uid) return;
    const sent = names.map(n => [n, this.items[n].v, this.items[n].at]);
    this.busy = true;
    let ok = false;
    try {
      const r = await apiFetch('/api/words', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'yds', items: sent }), keepalive });
      ok = r.ok;
    } catch (e) { /* bağlantı yok: cihazda bekler */ }
    this.busy = false;
    if (!ok || this.uid !== uid) return;
    sent.forEach(([n, , at]) => { if (this.items[n] && this.items[n].at === at) delete this.dirty[n]; });
    this.write();
    if (Object.keys(this.dirty).length) this.timer = setTimeout(() => this.push(), 300);
  },
  async pull() {
    const uid = this.uid;
    if (!uid) return null;
    this.pullAt = Date.now();
    let j = null;
    try { const r = await apiFetch(`/api/words?yds=1&since=${this.since}`); j = r.ok ? await r.json() : null; } catch (e) { /* bağlantı yok */ }
    if (!j || !j.success || !Array.isArray(j.items) || this.uid !== uid) return null;
    j.items.forEach(([n, v, at]) => { const mine = this.items[n]; if (!mine || at > mine.at) { this.items[n] = { v, at }; delete this.dirty[n]; } });
    this.since = j.since; this.pulled = true;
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
  async read() { try { const db = await this.db(); return await new Promise((ok) => { const q = db.transaction('liste').objectStore('liste').get('son'); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); }); } catch (e) { return null; } },
  async write(v) { try { const db = await this.db(); db.transaction('liste', 'readwrite').objectStore('liste').put(v, 'son'); } catch (e) { /* yoksay */ } }
};

// ---------------------------------------------------------------------------------------------- Sekme
const YdsTab = {
  list: null,        // { version, words } — yüklenmemişse null
  order: null,       // özet → { band, i } (sira.json)
  ready: false,
  exams: [],
  texts: null,       // günlerin metinleri (paragraf.json)
  words: [], all: [], byKey: new Map(), builtFrom: null, builtList: null,

  get on() { return Store.get('s:acik') === 1; },
  today(now = Date.now()) { return WordProgress.today(now); },

  // Oturum değişince kayıt açılır. Sekmesi kapalı kullanıcıda cihaz başına yalnızca bir kez sorulur (başka cihazda açmış olabilir).
  attach() {
    const uid = AuthStore.user && AuthStore.user.token ? AuthStore.user.id : null;
    if (uid !== Store.uid) { Store.open(uid); this.ready = false; this.list = null; this.next = null; this.words = []; this.all = []; this.builtFrom = null; }
    if (!uid) return;
    if (this.next && !currentGameInstance) { this.list = this.next; this.next = null; this.builtFrom = null; }
    if (!Store.pullAt && (this.on || !Store.pulled)) this.refresh();
    else if (this.on && !this.ready && !this.loading && !this.asking) this.load();
  },
  // Cihazdaki liste sunucu beklenmeden açılır; yenisi varsa arkadan gelir
  async refresh() {
    const first = this.on && !this.ready ? this.load(null, true) : null;
    this.asking = true;
    let version = null;
    try { version = await Store.pull(); await first; } finally { this.asking = false; }
    if (this.on) await this.load(version);
    HomeScreen.render();
  },

  // device: yalnızca cihazdaki kopya (yoksa beklenir; önce uygulamanın kelimeleri gösterilip sonra değişmesin)
  async load(version = null, device = false) {
    if (this.loading) { if (version !== null) this.waiting = version; return; }   // sürmekte olan yükleme bitince listeye bakılır
    const uid = Store.uid;
    this.loading = true;
    try {
      if (!this.exams.length) fetch('yds/takvim.json').then(r => r.json()).then(o => { this.exams = o.sinavlar; HomeScreen.render(); }).catch(() => { /* kart çıkmaz */ });
      if (!this.texts) fetch('yds/paragraf.json?v=1.23').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(o => { this.texts = o; HomeScreen.render(); }).catch(() => { /* sonraki açılışta yeniden denenir */ });
      let copy = this.next || this.list || await ListCopy.read();
      if (!copy && !version && !device && !this.order) try {
        const o = await (await fetch('yds/sira.json')).json(), m = new Map();
        Object.keys(o).sort((a, b) => a - b).forEach(b => { for (let i = 0; i < o[b].length; i += 7) m.set(o[b].slice(i, i + 7), { band: Number(b), i: m.size }); });
        this.order = m;
      } catch (e) { /* sıra yalnızca seviyeye göre olur */ }
      if (version !== null && (version || copy) && (!copy || copy.version !== version)) {
        if (!version) copy = null; else copy = await this.download() || copy;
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
    if (this.builtFrom === lib && this.builtList === this.list) return;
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
    } else {
      const at = (w, k) => { const o = this.order && this.order.get(hash(k)); return o ? [o.band, o.i] : [(Number(w.ydsLevel) || 1) + 0.9, 0]; };
      const lv = (b) => b === 3.4 || b === 4.5 ? 4 : Math.floor(b);
      base = [...libBy].map(([k, w]) => ({ w, a: at(w, k) })).sort((x, y) => x.a[0] - y.a[0] || x.a[1] - y.a[1] || (x.w.en < y.w.en ? -1 : 1))
        .map(({ w, a }) => { const c = Object.create(w); Object.defineProperty(c, 'ydsLevel', { value: lv(a[0]), enumerable: true }); return c; });
      base.forEach(c => { const p = Object.getPrototypeOf(c); Object.defineProperty(c, 'wrongCount', { get: () => p.wrongCount, set: (v) => { p.wrongCount = v; } }); });
    }
    this.words = base;
    const have = new Set(base.map(w => WordProgress.key(w)));
    const extra = [...libBy].filter(([k]) => !have.has(k) && Store.get('w:' + k)).map(([, w]) => w);
    this.all = [...base, ...extra];
    this.byKey = new Map(this.all.map(w => [WordProgress.key(w), w]));
    this.dayOf = new Map(base.map((w, i) => [WordProgress.key(w), Math.floor(i / PACKET) + 1]));
    this.builtFrom = lib; this.builtList = this.list;
  },

  state(w) { return Store.get('w:' + WordProgress.key(w)) || ''; },
  decide(w, v) { const k = WordProgress.key(w); Store.set('w:' + k, v); if (v && v !== 'l') this.unlocked(this.dayOf.get(k)); },

  // --- Günün sayıları (cihaz başına yazılır, okurken toplanır)
  count(field, by = 1, now = Date.now()) {
    const item = `d:${this.today(now)}:${StudyDays.device() || 'cihaz'}`, o = { e: 0, o: 0, t: 0, d: 0, ...(Store.get(item) || {}) };
    o[field] = Math.max(0, o[field] + by);
    Store.set(item, o);
  },
  days(from) {
    const out = { e: 0, o: 0, t: 0, d: 0 };
    for (const k in Store.items) if (k.startsWith('d:') && k.slice(2, 12) >= from) { const v = Store.items[k].v || {}; for (const f in out) out[f] += Number(v[f]) || 0; }
    return out;
  },

  get goal() { const g = Store.get('s:hedef'); return GOALS.includes(g) ? g : GOALS[0]; },

  // --- Gün gün plan: N. gün = listenin N. yüzlüğü. Sıra ve gün numarası kelimelere göre değişmez, kaymaz.
  get lastDay() { return Math.ceil(this.words.length / PACKET); },
  dayWords(no) { return this.words.slice((no - 1) * PACKET, no * PACKET); },
  // Henüz bakılmamış ve karar verilmemiş kelime
  isFree(w) { if (this.state(w)) return false; const p = WordProgress.get(w); return !(p && p.stage >= 1); },
  // Bitmemiş ilk gün; from'dan sonrakiler önce gelir, geride bırakılan gün sona kalır
  nextDay(from = 1) {
    const open = (a, b) => { for (let i = a; i < b; i++) if (this.state(this.words[i]) === 'l' || this.isFree(this.words[i])) return Math.floor(i / PACKET) + 1; return 0; };
    const at = (from - 1) * PACKET;
    return open(at, this.words.length) || open(0, at);
  },
  dayStats(no) {
    const o = { total: 0, free: 0, known: 0, wait: 0, learned: 0 };
    this.dayWords(no).forEach(w => {
      const s = this.state(w);
      o.total++;
      if (s === 'l') o.wait++; else if (s === 'k' || s === 'b' || (!s && WordProgress.stageOf(w) >= 2)) o.known++; else if (this.isFree(w)) o.free++; else o.learned++;
    });
    return o;
  },
  part(no) { return this.list && this.words.length === PARTS.total ? PARTS.list.filter(x => x.from <= no).pop() : null; },

  // Çalışılan gün (takvimden bağımsız, hesapta durur) ve o an bakılan gün (yalnızca ekranda)
  get cur() {
    const no = Number(Store.get('s:gun')) || Number((Store.get('s:paket') || {}).no) || this.nextDay() || 1;
    return Math.min(Math.max(1, no), this.lastDay || 1);
  },
  view: 0,
  get no() { return this.view >= 1 && this.view <= this.lastDay ? this.view : this.cur; },
  look(no) { this.view = no === this.cur ? 0 : no; },
  // Günün bütün kelimeleri öğrenilince Paragraf, Deneme ve Quiz o gün için kalıcı olarak açılır (kelime sonradan unutulsa da)
  unlocked(no) {
    if (!no) return false;
    if (Store.get('s:kilit:' + no)) return true;
    const o = this.dayStats(no);
    if (!o.total || o.free || o.wait) return false;
    Store.set('s:kilit:' + no, 1);
    return true;
  },

  // --- Parça: günün kelimelerinden seçilen kadarı. Doğrudan kartlarla başlar, sonra bir oyunla tamamlanır. Bildiklerini ayırmak isteğe bağlıdır (sort).
  get size() { const n = Store.get('s:boy'); return n === 0 || SIZES.includes(n) ? n : SIZES[0]; },   // 0 = Hepsi
  dayLeft(no) { const wait = [], free = []; this.dayWords(no).forEach(w => { if (this.state(w) === 'l') wait.push(w); else if (this.isFree(w)) free.push(w); }); return [...wait, ...free]; },
  portion(no) {
    const keys = new Set(Store.get('s:parca:' + no) || []), words = this.dayWords(no).filter(w => keys.has(WordProgress.key(w)));
    const free = words.filter(w => this.isFree(w)), wait = words.filter(w => this.state(w) === 'l'), fresh = words.filter(w => this.isFree(w) || (this.state(w) === 'l' && WordProgress.stageOf(w) < 1)), ready = wait.filter(w => WordProgress.stageOf(w) >= 1);
    return { words, free, fresh, ready, learned: words.filter(w => this.state(w) === 'o').length, step: fresh.length ? 'kart' : ready.length ? 'oyun' : '' };
  },
  start(no = this.no, sort = false) {
    const left = this.dayLeft(no), n = this.size || left.length;
    Store.set('s:gun', no);
    Store.set('s:atla', this.today());      // parçayı seçen, bugünkü hatırlamayı sonraya bırakmıştır
    this.view = 0;
    Store.set('s:parca:' + no, left.slice(0, n).map(w => WordProgress.key(w)));
    if (sort) this.sort(); else this.go();
    if (!currentGameInstance) HomeScreen.render();
  },

  // İsteğe bağlı: bilinen kelimeler kartlardan önce ayrılır, kartları gelmez
  sort() {
    const s = this.now();
    if (s.kind === 'sec') return this.start(s.no, true);
    if (!s.here) { Store.set('s:gun', s.no); Store.set('s:atla', this.today()); this.view = 0; }
    this.open('yds-eleme', s.q.free);
  },

  // Sınavdan önceki son hafta: yalnızca tekrar
  finalWeek(day = Exams.day()) { const x = Exams.target(); if (!x) return false; const n = between(day, x.sinav); return n >= 0 && n <= FINAL_DAYS; },

  // Günün planı: ekrandaki her şey ve sıradaki adım buradan çıkar
  plan(now = Date.now()) {
    this.build();
    const today = this.today(now), d = new Date(now);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    const final = this.finalWeek(), n = this.days(today), goal = this.goal;
    const checks = [], due = [], learn = [];
    let learned = 0, done = 0;   // done: günlerin panelindeki "öğrenildi" sayılarının toplamı (Biliyorum dahil)
    this.all.forEach(w => {
      const s = this.state(w), p = WordProgress.get(w);
      if (s !== 'l' && !this.isFree(w)) done++;
      if (s === 'l') { learn.push(w); return; }
      if (s === 'k') { if (addDays(this.today(Store.items['w:' + WordProgress.key(w)].at), CHECK_DAYS) <= today) checks.push(w); return; }
      if (s === 'b' || this.isFree(w)) return;   // sırası gelmemiş kelime tekrar olarak sorulmaz
      if (s === 'o' || (p && p.stage >= 2)) learned++;
      if (p && p.seen && p.seen < start && p.due > 0 && p.due < end) due.push(w);
    });
    due.sort((a, b) => WordProgress.get(a).due - WordProgress.get(b).due);
    const room = Math.max(0, REVIEW_MAX - n.t), c = checks.slice(0, Math.min(room, Math.max(CHECK_MAX, room - due.length)));   // yer varsa hepsi: yazan sayı gerçekten sorulandır
    const reviews = [...due.slice(0, room - c.length), ...c];
    return { no: this.cur, n, goal, final, reviews, dueTotal: due.length, checks: c, learn, learned, done, skipped: Store.get('s:atla') === today };
  },

  // Son 7 günün tekrar başarısı; az sayıda cevapla yüzde söylenmez
  rate(now = Date.now()) { const s = this.days(addDays(this.today(now), -6)); return { n: s.t, r: s.t >= MIN_SAMPLE ? s.d / s.t : null }; },
  advice(p) {
    if (p.final || (Store.get('s:oneri') || '') > this.today()) return null;
    const { r } = this.rate();
    if (p.goal === 60 && r !== null && r < LOW) return { goal: 30, text: `Son 7 günde tekrar başarınız %${Math.round(r * 100)}. Yeni kelime hedefini 30'a indirirseniz öğrendikleriniz daha iyi yerleşir.` };
    if (p.goal === 60 && p.dueTotal > DUE_HIGH) return { goal: 30, text: 'Tekrar edilecek kelimeler çoğaldı. Yeni kelime hedefini 30\'a indirirseniz tekrarlara yer açılır.' };
    if (p.goal === 30 && r !== null && r >= HIGH && p.dueTotal <= DUE_OK) return { goal: 60, text: `Son 7 günde tekrar başarınız %${Math.round(r * 100)}. Hedefi yeniden 60'a çıkarabilirsiniz.` };
    return null;
  },

  // --- Her cevap buradan geçer (WordProgress.record sarılıdır); tekrar kuralı değişmez, yalnızca sayılır
  recorded(word, ok, skill, seen, due, now, fresh = false) {
    if (!Store.uid || !this.on) return;
    if (fresh && skill === 'card' && ok && WordStore.scope && WordStore.scope.looks) { this.decide(word, 'l'); return; }
    const w = 'w:' + WordProgress.key(word), s = Store.get(w), cap = WordProgress.SKILL_CAP[skill];
    if (fresh && WordStore.scope && WordStore.scope.day && !['card', 'again', 'practice'].includes(skill)) {   // karta bakmadan oyunda tanışılan kelime
      if (!ok) this.decide(word, 'l'); else if (cap > 0) { Store.set(w, 'o'); this.count('o', 1, now); this.unlocked(this.dayOf.get(WordProgress.key(word))); }
      return;
    }
    // Parçada kaçan kelime oyunun sonunda bilinince de öğrenilmiş sayılır; hafıza aşaması ilerlemez, yakında yeniden sorulur
    const part = skill === 'practice' && ok && s === 'l' && WordStore.scope && WordStore.scope.part;
    if (!part && (skill === 'card' || skill === 'again' || skill === 'practice')) return;
    if (s === 'k') {
      if (!ok || cap > 0) { Store.set(w, ok ? 'b' : 'l'); this.count('t', 1, now); if (ok) this.count('d', 1, now); }
      return;
    }
    if (s === 'l') { if (ok && (cap > 0 || part)) { Store.set(w, 'o'); this.count('o', 1, now); this.unlocked(this.dayOf.get(WordProgress.key(word))); } return; }
    if (s === 'b' || this.isFree(word) || (!s && !this.byKey.has(WordProgress.key(word)))) return;
    const d = new Date(now), start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    if (seen > 0 && seen < start && due > 0 && due < start + DAY + 3600000) { this.count('t', 1, now); if (ok) this.count('d', 1, now); }
  },

  // free: elle seçilen günler. Sırası gelmemiş ya da "Biliyorum" denmiş kelimede doğru cevap yalnızca alıştırmadır; plan ve 7 gün yoklaması yerinde kalır
  scope(words, free = false) {
    return { words, all: this.all, skillOf: (w, skill) => {
      const known = this.state(w) === 'k';
      if (known && (free || skill === 'card' || skill === 'again')) return 'practice';
      if (free && this.isFree(w)) return 'practice';
      return known && skill !== 'practice' ? 'known' : skill;
    } };
  },
  open(id, words, opts = {}, free = false) { if (words.length) launchGame(id, { ...opts, words, scope: this.scope(words, free) }); },

  // Panelde sırası gelen iş; ekran ve sarı düğme aynı yerden okur
  now(p = this.plan()) {
    const no = this.no, day = this.dayStats(no), left = day.free + day.wait, q = this.portion(no), here = no === this.cur;
    const kind = here && p.reviews.length && !p.skipped ? 'tekrar' : !left ? 'tamam' : p.final && q.step !== 'oyun' ? 'son' : q.step || 'sec';
    return { kind, no, day, left, q, here, p };
  },
  go() {
    const s = this.now();
    if (s.kind === 'kart' && !s.here) { Store.set('s:gun', s.no); Store.set('s:atla', this.today()); this.view = 0; }
    if (s.kind === 'tekrar') this.review(s.p);
    else if (s.kind === 'kart') { const scope = this.scope(s.q.fresh); scope.looks = true; launchGame('yds-kart', { words: s.q.fresh, scope }); }
    else if (s.kind === 'oyun') this.play('multiple-choice', true);
    else if (s.kind === 'sec') this.start(s.no);
    else if (s.kind === 'tamam' && s.here) { const next = this.nextDay(s.no); if (next) { Store.set('s:gun', next); this.view = 0; HomeScreen.render(); } }
    else if (s.kind === 'tamam') this.dayCards(s.no);
  },
  review(p = this.plan()) { this.open('yds-tekrar', p.reviews.slice(0, TURN), { title: 'Tekrar' }); },

  // Pekiştirme: süren parça varsa onun kelimeleri (oyun parçayı tamamlar), yoksa günün çalışılmış kelimeleri
  play(id, exact = false) {
    const no = this.no, q = this.portion(no), g = this.GAMES.find(x => x[0] === id), known = (w) => ['k', 'b'].includes(this.state(w));
    const seen = this.dayWords(no).filter(w => !this.isFree(w) && !known(w) && (this.state(w) !== 'l' || WordProgress.stageOf(w) >= 1));
    if (id === 'flashcards') return this.dayCards(no);
    // Pekiştirin kutuları ne durumda olunursa olsun günün bütün kelimelerini sorar (kalan birkaç kelimeye takılmaz); parçayı yalnızca sarı düğme tamamlar
    const rest = this.finalWeek() ? [] : this.dayWords(no).filter(w => WordProgress.stageOf(w) < 1 && !known(w)), whole = [...new Set([...q.ready, ...rest, ...seen])];
    if (!exact || !q.ready.length) return this.dayGame(id, no, whole, g);
    // Parçada çok az kelime kaldıysa günün öteki çalışılmış kelimeleri araya girer: tek kelime üst üste sorulmaz
    const min = id === 'matching' ? g[3] : MIN_DAY, words = [...new Set([...q.ready, ...seen, ...this.dayWords(no).filter(known), ...this.all.filter(w => this.state(w) === 'o')])].slice(0, Math.max(min, q.ready.length));
    if (words.length < g[3]) return showToast(`${g[1]} için en az ${g[3]} kelime gerekiyor. Başka bir oyun seçin.`, 'info');
    const scope = this.scope(words, true);
    scope.part = true; scope.left = () => q.ready.filter(w => this.state(w) === 'l'); Store.set('s:gun', no); this.view = 0;
    launchGame(id, { words, scope });
  },
  // Önce kartına bakılıp tamamlanmayanlar, sonra hiç bakılmayanlar, en sonda öğrenilenler. Yeni kelimeyi bilen öğrenmiş sayılır, bilemeyen onu öğrenileceklere ekler.
  dayGame(id, no, words, g) {
    if (words.length < MIN_DAY) words = [...new Set([...words, ...this.dayWords(no).filter(w => !this.isFree(w)), ...this.all.filter(w => this.state(w) === 'o')])].slice(0, MIN_DAY);
    if (words.length < g[3]) return showToast(this.finalWeek() ? 'Sınav haftasında yeni kelime açılmıyor; bu günde baktığınız kelime yok.' : `${g[1]} için en az ${g[3]} kelime gerekiyor. Başka bir oyun seçin.`, 'info');
    const scope = this.scope(words, true), skillOf = scope.skillOf;
    scope.day = true;
    scope.skillOf = (w, skill) => (this.isFree(w) ? skill : skillOf(w, skill));
    scope.rank = (w) => (WordProgress.stageOf(w) < 1 ? 1 : this.state(w) === 'l' ? 0 : 2);
    launchGame(id, { words, scope });
  },
  // Kartlar kutusu: ne durumda olunursa olsun ayar ekranı çıkmadan günün BÜTÜN kartları açılır; bakılmayanlar önce, bilinenler sonda.
  // Soru sormaz, parçayı tamamlamaz; anlamına bakılan yeni kelime öğrenilecekler arasına girer, öteki oyunlar da onu sorar.
  dayCards(no) {
    const q = this.portion(no), mine = new Set(q.fresh), known = (w) => ['k', 'b'].includes(this.state(w)), rank = (w) => (mine.has(w) ? 0 : known(w) ? 3 : WordProgress.stageOf(w) < 1 ? 1 : 2);
    const words = this.dayWords(no).filter(w => !this.finalWeek() || !this.isFree(w)).map((w, i) => [rank(w), i, w]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
    if (!words.length) return showToast('Sınav haftasında yeni kelime açılmıyor; bu günde baktığınız kelime yok.', 'info');
    const scope = this.scope(words, true), skillOf = scope.skillOf;
    scope.looks = true;
    scope.skillOf = (w, skill) => (skill === 'card' && this.isFree(w) ? skill : skillOf(w, skill));
    if (q.fresh.length && no !== this.cur) { Store.set('s:gun', no); Store.set('s:atla', this.today()); this.view = 0; }
    launchGame('yds-kart', { words, scope });
  },
  // Oyunların kelimeleri: yalnızca öğrenilmiş ya da kartına bakılmış olanlar (oyun yeni kelime açmaz, bilinenleri sormaz)
  playWords(pool = this.pool) {
    if (pool === 'gunler') return this.daysWords(this.myDays());
    const today = this.today();
    return this.all.filter(w => {
      const x = Store.items['w:' + WordProgress.key(w)], v = x ? x.v : '', g = WordProgress.get(w);
      if (!g || !g.seen || !(['l', 'o'].includes(v) || (!v && g.stage >= 1))) return false;   // kararsız: YDS dışında (derste, oyunda) öğrenilmiş
      return pool === 'hepsi' || (v === 'o' ? this.today(x.at) : this.today(g.seen)) === today;
    });
  },
  pool: 'bugun',
  // Seçilen günler (liste kısalırsa olmayan gün düşer) ve kelimeleri; "Biliyorum" denenler yalnızca istenirse
  myDays() { const d = Store.get('s:gunler'); return (Array.isArray(d) ? d : []).filter(no => no >= 1 && no <= this.lastDay); },
  daysWords(days, all = !!Store.get('s:gunhepsi')) { return [...new Set(days.flatMap(no => this.dayWords(no)))].filter(w => all || !['k', 'b'].includes(this.state(w))); },
  daysText(days) {   // 1, 3-5, 60
    const out = [];
    days.forEach(no => { const l = out[out.length - 1]; if (l && l[1] === no - 1) l[1] = no; else out.push([no, no]); });
    const t = out.map(([a, b]) => a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a}-${b}`);
    return t.length > 5 ? `${t.slice(0, 4).join(', ')} ve diğerleri` : t.join(', ');
  },
  // [oyun, ad, simge, gereken en az kelime, ana sayfadaki kısa ad]
  GAMES: [['flashcards', 'Kelime Kartları', 'layers', 1, 'Kartlar'], ['multiple-choice', 'Çoktan Seçmeli', 'list-checks', 4, 'Şıklar'], ['fill-blanks', 'Boşluk Doldurma', 'text-cursor-input', 4, 'Boşluk'],
    ['matching', 'Kelime Ağacı', 'tree-deciduous', 6, 'Ağaç'], ['time-attack', 'Zamana Karşı', 'hourglass', 4, 'Süre']],
  // Dişli → "Kendi seçtiğim kelimelerle": gün dışında kelime seçerek oynama
  gamesHtml() {
    this.build();
    const days = this.myDays(), n = { gunler: this.playWords('gunler').length, bugun: this.playWords('bugun').length, hepsi: this.playWords('hepsi').length };
    // Bugün henüz kelime öğrenilmediyse önceki günlerin kelimeleri gelir
    if (this.pool === 'gunler' && !n.gunler) this.pool = 'bugun';
    const pool = this.pool === 'bugun' && n.bugun < 4 && n.hepsi > n.bugun ? 'hepsi' : this.pool, count = n[pool];
    const off = this.GAMES.filter(g => count < g[3]), tab = (id, name) => `<button type="button" data-yds="pool" data-pool="${id}" aria-pressed="${pool === id}" ${n[id] ? '' : 'disabled'}>${name}<b>${num(n[id])}</b></button>`;
    return `<section class="yds-play">
      ${n.hepsi ? `<div class="yds-pool" role="group" aria-label="Hangi kelimelerle?">${tab('bugun', 'Bugün öğrendiklerim')}${tab('hepsi', 'Bütün öğrendiklerim')}</div>` : ''}
      <div class="yds-pool"><button type="button" class="yds-gun" data-yds="choose" aria-pressed="${pool === 'gunler'}"><span>${n.gunler ? `Seçtiğim günler: ${this.daysText(days)}<b>${num(n.gunler)}</b>` : 'İstediğim günleri seç'}</span>${CHEV}</button></div>
      <div class="yds-games">${this.GAMES.map(([id, name, icon, min]) => `<button type="button" data-yds="play" data-game="${id}" data-pool="${pool}" ${count < min ? 'disabled' : ''}><i data-lucide="${icon}" aria-hidden="true"></i><span>${name}</span></button>`).join('')}</div>
      ${off.length ? `<p class="hs-sub">${!count ? 'İlk kelimelerinizi öğrenince ya da gün seçince açılır.' : `${off.map(g => g[1]).join(', ')} için en az ${off[0][3]} kelime gerekiyor.`}</p>` : ''}</section>`;
  },

  // ------------------------------------------------------------------------------------------ Ekran
  exams3: [['Paragraf', 'book'], ['Deneme', 'form'], ['Quiz', 'quiz']],
  textOf(no) { return (this.texts && this.texts.gun[no]) || null; },
  examText(no) { return (this.textOf(no) || {}).d || null; },   // denemenin kendi metni
  // Kutunun altındaki yazı: hazır olmayan "Hazırlanıyor", çözülen günün en iyi sonucu
  examNote(ad, no) {
    if (ad === 'Quiz') { const n = Math.min(YdsQuizGame.WORDS, this.dayWords(no).length), best = Store.get('s:quiz:' + no); return typeof best === 'number' ? `${best} / ${n}` : `${n} soru`; }
    const t = ad === 'Paragraf' ? this.textOf(no) : ad === 'Deneme' ? this.examText(no) : null;
    if (!t) return 'Hazırlanıyor';
    const exam = ad === 'Deneme', best = Store.get((exam ? 's:den:' : 's:par:') + no), n = t.q.length + (exam ? YdsExamGame.WORDS : 0);
    return typeof best === 'number' ? `${best} / ${n}` : `${n} soru`;
  },
  exam(ad) {
    const no = this.no;
    if (!this.unlocked(no)) showToast(`${ad}, ${no}. günün bütün kelimeleri öğrenilince açılır.`, 'info');
    else if (ad === 'Paragraf' && this.textOf(no)) this.open('yds-paragraf', this.dayWords(no), { no });
    else if (ad === 'Deneme' && this.examText(no)) this.open('yds-deneme', this.dayWords(no), { no }, true);
    else if (ad === 'Quiz') this.open('yds-quiz', this.dayWords(no), { no }, true);
    else showToast(`${ad} hazırlanıyor.`, 'info');
  },
  panelHtml(s) {
    const { kind, no, day, left, q, here, p } = s, done = day.known + day.learned, all = !left, word = (n) => `${num(n)} kelime`;
    const text = (t) => `<p class="yds-met">${t}</p>`, go = (t) => `<button type="button" class="hs-go" data-yds="go">${t}</button>`, link = (act, t) => `<button type="button" class="yds-link" data-yds="${act}">${t}</button>`;
    const change = link('drop', 'Sayıyı değiştir'), sort = link('sort', 'Bildiklerimi ayır');
    let body = '';
    if (kind === 'tekrar') body = text(p.n.t ? `${word(p.reviews.length)} daha var.${p.final ? '' : ' Bitince yeni kelimelere geçersiniz.'}` : `Önce ${num(p.reviews.length)} eski kelimeyi hatırlayın. Unutulmadan yeniden bakılan kelime kalıcı olur.`) + go(p.n.t ? 'Hatırlamaya devam et' : 'Hatırlamaya başla') + link('skip', 'Şimdilik geç');
    else if (kind === 'tamam') { const next = this.nextDay(no); body = here ? (next ? go(`${next}. güne geç`) : text('Listedeki bütün kelimeler bitti. Tekrar zamanı gelenler burada görünecek.')) : text('Bu günü bitirdiniz.') + go('Yeniden çalış'); }
    else if (kind === 'son') body = text('Sınav haftasında yeni kelime açılmıyor. Öğrendiklerinizi aşağıdaki oyunlarla tazeleyebilirsiniz.');
    else if (kind === 'kart') body = text(`Bakacağınız ${num(q.fresh.length)} kart kaldı.`) + go(q.fresh.length < q.words.length ? 'Kaldığım yerden devam et' : 'Kartlara başla') + `<div class="yds-iki">${q.free.length ? sort : ''}${change}</div>`;
    else if (kind === 'oyun') body = text(q.learned ? `Bu parçada ${word(q.ready.length)} kaldı. Bir oyunla daha tamamlayın.` : `${num(q.ready.length)} kelimeye baktınız. Tamamlamak için aşağıdan bir oyun seçin.`) + go('Şıklarla tamamla') + change;
    else {
      const sizes = SIZES.filter(n => n < left), size = sizes.includes(this.size) ? this.size : 0;
      body = `${sizes.length ? `<p class="yds-ask" id="yds-ask">Kaç kelime çalışalım?</p><div class="yds-sizes" role="group" aria-labelledby="yds-ask">${[...sizes, 0].map(n => `<button type="button" data-yds="size" data-size="${n}" aria-pressed="${n === size}">${n || 'Hepsi'}</button>`).join('')}</div>` : ''}${go(`${num(size || left)} kelimeye başla`)}${day.free ? sort : ''}`;
    }
    return `<div class="hs-hero yds-panel">
      <div class="yds-gun-sec"><button type="button" data-yds="step" data-by="-1" aria-label="Önceki gün" ${no > 1 ? '' : 'disabled'}>${svg(ICON.left)}</button>
        <button type="button" class="ad" data-yds="grid" aria-haspopup="dialog"><h2>${no}. gün</h2>${svg(ICON.down)}</button>
        <button type="button" data-yds="step" data-by="1" aria-label="Sonraki gün" ${no < this.lastDay ? '' : 'disabled'}>${svg(ICON.chev)}</button></div>
      <div class="yds-bar" aria-hidden="true"><b style="width:${day.total ? done / day.total * 100 : 0}%"></b></div>
      <p class="yds-count"><b>${num(done)} öğrenildi</b><span>${all ? `${num(day.total)} kelimenin hepsi` : `Kalan ${num(left)}`}</span></p>
      ${body}${here ? '' : link('back', `${this.cur}. güne dön`)}</div>`;
  },

  render() {
    const box = $('yds-page');
    if (!box || box.hidden) return;
    const wait = (text, late) => { box.innerHTML = `<h1 class="hs-big">YDS</h1><p class="hs-lead${late ? ' late' : ''}">${text}</p>`; this.shownStep = ''; };
    if (!this.ready || AuthStore.wordState === 'yukleniyor') return wait('Kelimeler hazırlanıyor…', true);
    const p = this.plan();
    if (!this.all.length) return wait('Kelimelere ulaşılamadı. Bağlantınız gelince burada görünecek.');
    const x = Exams.target(), days = x ? between(Exams.day(), x.sinav) : 0, s = this.now(p), open = this.unlocked(s.no);
    // Yeniden çizilince odak aynı düğmede kalsın
    const f = box.contains(document.activeElement) ? document.activeElement.dataset : null, same = f && f.yds ? `[data-yds="${f.yds}"]${f.by ? `[data-by="${f.by}"]` : ''}${f.size ? `[data-size="${f.size}"]` : ''}` : '';
    box.innerHTML = `
      <div class="yds-top"><h1>${x ? (days ? `Sınava ${num(days)} gün` : 'Sınav bugün') : 'YDS'}</h1><button type="button" data-yds="info" aria-label="İlerlemem ve ayarlar" aria-haspopup="dialog">${svg(ICON.gear)}</button></div>
      ${this.panelHtml(s)}
      <div class="yds-head"><h2>Pekiştirin</h2></div>
      <div class="yds-row bes${s.kind === 'oyun' ? ' vur' : ''}">${this.GAMES.map(([id, name, icon, , ad]) => `<button type="button" data-yds="game" data-game="${id}" aria-label="${name}"><i data-lucide="${icon}" aria-hidden="true"></i><span>${ad}</span></button>`).join('')}</div>
      <div class="yds-head"><h2>Sınava hazırlanın</h2>${open ? '' : `<span>Kalan ${num(s.left)} kelime</span>`}</div>
      <div class="yds-row uc${open ? '' : ' kilitli'}">${this.exams3.map(([ad, icon]) => `<button type="button" data-yds="exam" data-name="${ad}" ${open ? '' : `aria-label="${ad}, kilitli"`}>${svg(ICON[open ? icon : 'lock'])}<span>${ad}</span>${open ? `<small>${this.examNote(ad, s.no)}</small>` : ''}</button>`).join('')}</div>`;
    if (window.lucide) lucide.createIcons();
    if (same) box.querySelector(same)?.focus({ preventScroll: true });
    const step = s.kind + s.no;
    if (this.shownStep && this.shownStep !== step && !(f && f.by)) TapGuard.arm(box);
    this.shownStep = step;
  },

  // Ayrıntılar ana sayfada durmaz; hepsi aynı pencerede açılır (geri tuşu pencereyi kapatır)
  dayText(no, p, o = this.dayStats(no)) {
    const now = no === p.no ? 'Şu an çalıştığınız gün' : '', left = o.free ? (o.free === o.total && !now ? `${num(o.total)} kelime` : `${num(o.free)} yeni kelime kaldı`) : o.wait ? `${num(o.wait)} kelime öğrenilecek` : `${num(o.known)} bildiğiniz, ${num(o.learned)} yeni kelime`;
    return now ? `${now}, ${left}` : left;
  },
  daysHtml(p) {
    let last = null, out = '';
    for (let no = 1; no <= this.lastDay; no++) {
      const part = this.part(no), o = this.dayStats(no), now = no === p.no, ok = !o.free && !o.wait;
      if (part && part !== last) out += `${last ? '</ol>' : ''}<h3>${part.name}</h3><p class="hs-sub">${part.note}</p><ol class="yds-days">`;
      else if (no === 1) out += '<ol class="yds-days">';
      last = part;
      out += `<li><button type="button" class="${ok ? 'd' : now ? 'n' : ''}" data-view="day" data-day="${no}" ${now ? 'aria-current="date"' : ''}><i aria-hidden="true">${ok ? svg(ICON.ok) : no}</i><span class="hs-t"><b>${no}. gün</b><small>${this.dayText(no, p, o)}</small></span>${CHEV}</button></li>`;
    }
    return `<button type="button" class="yds-link sol" data-view="info">‹ İlerlemem ve ayarlar</button><h2 id="yds-sheet-title">Gün gün plan</h2>
      <p class="hs-sub">Her gün ${PACKET} kelime. Ara verirseniz yeni kelimeler birikmez, kaldığınız günden devam edersiniz.</p>${out}</ol>`;
  },
  dayHtml(no, p) {
    this.fixed = {};
    const o = this.dayStats(no), names = { k: 'Biliyorsunuz', b: 'Biliyorsunuz', l: 'Öğrenilecek', o: 'Öğrendiniz' };
    return `<button type="button" class="yds-link sol" data-view="days" data-day="${no}">‹ Gün gün plan</button><h2 id="yds-sheet-title">${no}. gün</h2><p class="hs-sub" id="yds-day-sum" aria-live="polite">${this.dayText(no, p, o)}</p>
      ${this.dayWords(no).some(w => ['k', 'b'].includes(this.state(w))) ? '<p class="hs-sub">Yanlışlıkla "Biliyorum" dediyseniz "Biliyorsunuz" yazısına dokunun; kelime öğrenilecekler arasına girer.</p>' : ''}
      <button type="button" class="hs-go" data-yds="show" data-day="${no}">Bu güne git</button>
      <ul class="yds-words">${this.dayWords(no).map(w => { const s = this.state(w), t = names[s] || ''; return `<li><div><b lang="en">${escapeHtml(w.en)}</b><span>${trHtml(w.tr)}</span></div>${s === 'k' || s === 'b' ? `<button type="button" data-yds="fix" data-day="${no}" data-word="${escapeHtml(WordProgress.key(w))}" aria-label="${escapeHtml(w.en)}: ${t}, değiştir">${t}</button>` : t ? `<small>${t}</small>` : ''}</li>`; }).join('')}</ul>`;
  },
  // Gün seçimi: panelde gösterilecek günü değiştirir
  gridHtml() {
    let last = null, out = '';
    for (let no = 1; no <= this.lastDay; no++) {
      const part = this.part(no), o = this.dayStats(no), now = no === this.no, ok = !o.free && !o.wait, begun = !ok && o.free < o.total;
      if (part !== last || no === 1) out += `${no > 1 ? '</div>' : ''}${part ? `<h3>${part.name}</h3>` : ''}<div class="yds-grid">`;
      last = part;
      out += `<button type="button" class="${ok ? 'd' : begun ? 'n' : ''}" data-yds="show" data-day="${no}" aria-label="${no}. gün, ${ok ? 'bitti' : begun ? 'başlandı' : 'açılmadı'}" ${now ? 'aria-current="true"' : ''}>${no}</button>`;
    }
    return `<button type="button" class="yds-link sol" id="yds-sheet-close">‹ YDS</button><h2 id="yds-sheet-title">Gün seçin</h2>
      <p class="yds-key"><span><i class="d"></i>Bitti</span><span><i class="n"></i>Başlandı</span><span><i></i>Açılmadı</span></p>${out}</div>`;
  },
  // İstenen günleri seçme: dokununca işaretlenir, "Bu günlerle çalış" ile oyunların kelimeleri olur
  pickHtml() {
    let last = null, out = '';
    for (let no = 1; no <= this.lastDay; no++) {
      const part = this.part(no), o = this.dayStats(no);
      if (part !== last || no === 1) out += `${no > 1 ? '</div>' : ''}${part ? `<h3>${part.name}</h3>` : ''}<div class="yds-pick">`;
      last = part;
      out += `<button type="button" data-yds="pick" data-day="${no}" aria-pressed="${this.picked.has(no)}" aria-label="${no}. gün${o.free < o.total ? ', başladınız' : ''}" ${o.free < o.total ? 'class="d"' : ''}>${no}</button>`;
    }
    return `<button type="button" class="yds-link sol" data-view="play">‹ Kendi seçtiğim kelimeler</button><h2 id="yds-sheet-title">Günleri seçin</h2>
      <p class="hs-sub">Çalışmak istediğiniz günlere dokunun. Altı çizili günlere daha önce başladınız. Sırası gelmemiş günleri çalışmak planınızı değiştirmez.</p>
      <div class="hs-row"><label for="yds-all"><b>"Biliyorum" dediklerim de gelsin</b></label><input type="checkbox" role="switch" class="hs-switch" id="yds-all" ${Store.get('s:gunhepsi') ? 'checked' : ''}></div>
      ${out}</div><div class="yds-foot"><p id="yds-pick-sum" aria-live="polite"></p><button type="button" class="yds-link" data-yds="unpick">Temizle</button><button type="button" class="hs-go" data-yds="picked">Bu günlerle çalış</button></div>`;
  },
  drawPick() {
    const days = [...this.picked], n = this.daysWords(days).length;
    $('yds-pick-sum').textContent = days.length ? `${num(days.length)} gün, ${num(n)} kelime` : 'Henüz gün seçmediniz.';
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

  sheet(view, no = 0) {
    const box = $('yds-sheet').firstElementChild, back = '<button type="button" class="yds-link sol" data-view="info">‹ İlerlemem ve ayarlar</button>', close = '<button type="button" class="hs-go" id="yds-sheet-close">Tamam</button>';
    const tall = ['days', 'day', 'pick', 'grid'].includes(view);
    $('yds-sheet').classList.toggle('yds-tam', tall);
    if (tall) { const p = this.plan(); box.innerHTML = view === 'day' ? this.dayHtml(no, p) : view === 'pick' ? this.pickHtml() : view === 'grid' ? this.gridHtml() : this.daysHtml(p); no = no || (view === 'grid' ? this.no : p.no); }
    else if (view === 'play') {
      box.innerHTML = `${back}<h2 id="yds-sheet-title">Kendi seçtiğim kelimeler</h2><p class="hs-sub">Kelimeleri seçin, sonra bir oyuna dokunun.</p>${this.gamesHtml()}${close}`;
      if (window.lucide) lucide.createIcons();
    }
    else if (view === 'exam') { Exams.drawList(); box.insertAdjacentHTML('afterbegin', back); }
    else {
      const p = this.plan(), x = Exams.target(), tip = this.advice(p), { r } = this.rate(), row = (view, name, val = '') => `<button type="button" class="hs-item" data-view="${view}"><span class="hs-t"><b>${name}</b></span><span class="yds-val">${val}</span>${CHEV}</button>`;
      box.innerHTML = view === 'how' ? `${back}<h2 id="yds-sheet-title">Bu bölüm nasıl çalışır?</h2>
        <dl class="yds-how"><dt>Günler</dt><dd>Kelimeler çalışma sırasıyla ${PACKET}'erli günlere bölünmüştür. İstediğiniz güne geçebilirsiniz; geride bıraktığınız gün kaybolmaz.</dd>
        <dt>Parçalar</dt><dd>Günün kelimelerini 20, 30, 40, 50 ya da hepsi olarak çalışırsınız. Önce kartlara bakar, sonra bir oyunla tamamlarsınız. İsterseniz başta bildiklerinizi ayırırsınız; onların kartı gelmez.</dd>
        <dt>Tamamlama</dt><dd>Parça, kelimeler oyunlardan birinde bilinince tamamlanır. Yanlış bilinen kelime oyunun sonunda yeniden sorulur. Parça sürmüyorken Pekiştirin'deki oyunlar günün bütün kelimelerini sorar.</dd>
        <dt>"Biliyorum" dedikleriniz</dt><dd>Tamamlanmış sayılır ve bir hafta sonra bir kez sorulur; bilemezseniz öğrenilecekler arasına girer.</dd>
        <dt>Kilitler</dt><dd>Günün bütün kelimeleri tamamlanınca Paragraf, Deneme ve Quiz o gün için açılır ve açık kalır.</dd>
        <dt>Hatırlama</dt><dd>Öğrendiğiniz kelime ertesi gün, sonra giderek uzayan aralıklarla yeniden sorulur. Yanlış bilinen kelime daha sık gelir.</dd>
        <dt>Son hafta</dt><dd>Sınavdan önceki ${FINAL_DAYS} gün yeni kelime gelmez, yalnızca bildikleriniz tazelenir.</dd></dl>`
        : `<h2 id="yds-sheet-title">İlerlemem ve ayarlar</h2>
        <p class="yds-total"><b>${num(p.done)}</b> kelime öğrenildi</p>
        <p class="hs-sub">${r === null ? 'Ne kadarını hatırladığınız birkaç günlük çalışmadan sonra burada yazacak.' : `Son 7 günde sorulan kelimelerin %${Math.round(r * 100)} kadarını hatırladınız.`}</p>
        ${tip ? `<div class="yds-tip"><p>${tip.text}</p><div><button type="button" data-yds="goal" data-goal="${tip.goal}">Hedefi ${tip.goal} yap</button><button type="button" data-yds="keep">${p.goal}'${p.goal === 30 ? 'da' : 'ta'} kalsın</button></div></div>` : ''}
        ${p.reviews.length ? `<button type="button" class="hs-item" data-yds="review"><span class="hs-t"><b>Eski kelimeleri hatırla</b></span><span class="yds-val">${num(p.reviews.length)}</span>${CHEV}</button>` : ''}
        ${row('days', 'Gün gün plan', `${p.no}. gün`)}
        ${row('play', 'Kendi seçtiğim kelimeler')}
        ${p.final ? '' : `<div class="hs-row"><label for="yds-goal"><b>Günlük hedefim</b><small>Bugün ${num(p.n.o)} kelime öğrendiniz</small></label><select id="yds-goal">${GOALS.map(g => `<option value="${g}" ${g === p.goal ? 'selected' : ''}>${g}</option>`).join('')}</select></div>`}
        ${row('exam', 'Sınav tarihim', x ? Exams.short(x.sinav) : '')}
        ${row('how', 'Bu bölüm nasıl çalışır?')}
        <button type="button" class="hs-item" data-yds="copy"><span class="hs-t"><b>Bugünün özetini kopyala</b></span></button>`;
      box.insertAdjacentHTML('beforeend', close);
      $('yds-goal')?.addEventListener('change', (e) => { Store.set('s:hedef', Number(e.target.value)); this.sheet('info'); });
    }
    if (view === 'pick') { this.drawPick(); $('yds-all').addEventListener('change', (e) => { Store.set('s:gunhepsi', e.target.checked ? 1 : 0); this.drawPick(); }); }
    const d = $('yds-sheet'), again = d.open;
    if (again) TapGuard.arm(box);
    Sheet.open(d);
    d.scrollTop = 0;
    if (again) d.querySelector('button')?.focus({ preventScroll: true });
    if (view === 'days' || view === 'grid') { const at = d.querySelector(`[data-day="${no}"]`); if (at && no > (view === 'grid' ? 25 : 4)) at.scrollIntoView({ block: 'center' }); }
  },

  summary() {
    const n = this.days(this.today()), p = this.plan(), day = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    return [`YDS özeti, ${day}`, `Ayrılan: ${n.e}`, `Öğrenilen: ${n.o}${p.final ? '' : ` / ${p.goal}`}`, `Tekrar: ${n.t}`, `Tekrar başarısı: ${n.t ? '%' + Math.round(n.d / n.t * 100) : 'bugün tekrar yapılmadı'}`].join('\n');
  },
  async copy() {
    const text = this.summary();
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const t = document.createElement('textarea');
      t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select();
      try { ok = document.execCommand('copy'); } catch (err) { /* yoksay */ }
      t.remove();
    }
    showToast(ok ? 'Özet kopyalandı.' : 'Kopyalanamadı. Yeniden deneyin.', ok ? 'success' : 'warning');
  },

  click(e) {
    const b = e.target.closest('[data-yds]');
    if (!b) return;
    const act = b.dataset.yds, again = () => HomeScreen.render();
    if (act === 'go') this.go();
    else if (act === 'info' || act === 'grid') this.sheet(act);
    else if (act === 'game') this.play(b.dataset.game);
    else if (act === 'step') { this.look(Math.min(this.lastDay, Math.max(1, this.no + Number(b.dataset.by)))); again(); }
    else if (act === 'show') { this.look(Number(b.dataset.day)); $('yds-sheet').close(); again(); }
    else if (act === 'back') { this.view = 0; again(); }
    else if (act === 'size') { Store.set('s:boy', Number(b.dataset.size)); again(); }
    else if (act === 'drop') { Store.set('s:parca:' + this.no, []); again(); }
    else if (act === 'sort') this.sort();
    else if (act === 'skip') { Store.set('s:atla', this.today()); again(); }
    else if (act === 'review') this.leave(() => this.review());
    else if (act === 'exam') this.exam(b.dataset.name);
    else if (act === 'play') { const { game, pool } = b.dataset; this.leave(() => this.open(game, this.playWords(pool), {}, pool === 'gunler')); }
    else if (act === 'choose') { this.picked = new Set(this.myDays()); this.sheet('pick'); }
    else if (act === 'pool') { this.pool = b.dataset.pool; this.sheet('play'); $('yds-sheet').querySelector(`[data-pool="${this.pool}"]`)?.focus({ preventScroll: true }); }
    else if (act === 'pick') { const no = Number(b.dataset.day); if (!this.picked.delete(no)) this.picked.add(no); this.drawPick(); }
    else if (act === 'unpick') { this.picked.clear(); this.drawPick(); $('yds-sheet-close').focus({ preventScroll: true }); }
    else if (act === 'picked') this.useDays([...this.picked]);
    else if (act === 'fix') {   // yanlışlıkla "Biliyorum" denen kelime; pencere açıkken yeniden dokununca eski hâline döner
      const w = this.byKey.get(b.dataset.word);
      if (!w) return;
      const back = this.fixed[b.dataset.word], no = Number(b.dataset.day);
      if (back) delete this.fixed[b.dataset.word]; else this.fixed[b.dataset.word] = this.state(w);
      this.decide(w, back || 'l');
      b.textContent = back ? 'Biliyorsunuz' : 'Öğrenilecek';
      b.setAttribute('aria-label', `${w.en}: ${b.textContent}, değiştir`);
      $('yds-day-sum').textContent = this.dayText(no, this.plan());
      again();
    }
    else if (act === 'copy') this.copy();
    else if (act === 'goal') { Store.set('s:hedef', Number(b.dataset.goal)); Store.set('s:oneri', addDays(this.today(), 3)); this.sheet('info'); }
    else if (act === 'keep') { Store.set('s:oneri', addDays(this.today(), 7)); this.sheet('info'); }
  },

  // Sekme, ana ekran kartı ve ayar satırı buradan eklenir / kaldırılır. Kapatmak hiçbir kaydı silmez.
  mount() {
    const on = !!Store.uid && this.on, nav = $('app-nav'), has = HomeScreen.PAGES.includes('yds');
    const t = $('yds-toggle');
    if (t) t.checked = on;
    // Düğme kapalıyken menüde hiç durmaz
    if (nav) {
      nav.classList.toggle('yds-six', on);
      if (on && !this.tab.isConnected) nav.children[0].after(this.tab);
      if (!on) this.tab.remove();
      else if (HomeScreen.page === 'yds') this.tab.setAttribute('aria-current', 'page'); else this.tab.removeAttribute('aria-current');
    }
    if (on && !has) HomeScreen.PAGES.push('yds');
    if (!on && has) { HomeScreen.PAGES.splice(HomeScreen.PAGES.indexOf('yds'), 1); if (HomeScreen.page === 'yds') HomeScreen.show('bugun'); }
    if (on && !has && history.state && history.state.sayfa === 'yds' && HomeScreen.page === 'bugun' && !document.body.classList.contains('in-game')) HomeScreen.show('yds');   // sayfa bu sekmedeyken yenilendi
  },
  setup() {
    const nav = $('app-nav'), me = $('hs-goal') && $('hs-goal').closest('.hs-row'), home = document.querySelector('.hs-page[data-page="bugun"]');
    if (!nav || !me || !home) return false;
    const holder = document.createElement('div');
    holder.innerHTML = `<button type="button" data-page="yds" id="yds-tab"><span class="hs-pill">${svg(ICON.target)}</span>YDS</button>`;
    this.tab = holder.firstChild;
    this.tab.addEventListener('click', () => HomeScreen.go('yds'));
    home.insertAdjacentHTML('afterend', '<div class="hs-page yds" data-page="yds" id="yds-page" hidden></div>');
    $('yds-page').addEventListener('click', (e) => this.click(e));
    home.insertAdjacentHTML('beforeend', '<button type="button" class="yds-exam" id="yds-exam" aria-haspopup="dialog" hidden></button>');
    $('yds-exam').addEventListener('click', () => Exams.openList());
    me.insertAdjacentHTML('afterend', '<div class="hs-row"><label for="yds-toggle">YDS sekmesini göster<small>Gün gün kelime çalışması ve sınav takvimi</small></label><input type="checkbox" role="switch" class="hs-switch" id="yds-toggle"></div>');
    $('yds-toggle').addEventListener('change', (e) => {
      Store.set('s:acik', e.target.checked ? 1 : 0);
      if (this.on) this.refresh();
      HomeScreen.render();
    });
    document.body.insertAdjacentHTML('beforeend', '<dialog id="yds-sheet" class="hs-sheet" aria-labelledby="yds-sheet-title"><div></div></dialog>');
    $('app-authenticated-container')?.appendChild($('yds-sheet'));
    $('yds-sheet').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b && b.dataset.view) this.sheet(b.dataset.view, Number(b.dataset.day) || 0);
      else if (b && b.dataset.yds) this.click(e);
      else if (e.target.id === 'yds-sheet' || (b && b.id === 'yds-sheet-close')) $('yds-sheet').close();
      else if (b && b.dataset.target) { const own = !!$('yds-sheet').querySelector('[data-view]'); Store.set('s:sinav', b.dataset.target); if (own) this.sheet('exam'); else Exams.drawList(); HomeScreen.render(); }
    });
    return true;
  }
};

// ---------------------------------------------------------------------------------------------- Sınav Takvimi
// Tarihler yalnızca yds/takvim.json'dadır. Kalan gün Türkiye saatine göre hesaplanır.
const Exams = {
  day(now = Date.now()) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now)); },
  parts(d) { return new Date(d + 'T12:00:00Z'); },
  short(d) { return this.parts(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', timeZone: 'UTC' }); },
  long(d) { return this.parts(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); },
  suffix(d) { return ['09', '10'].includes(d.slice(5, 7)) ? 'e' : 'a'; },   // 28 Mart'a, 21 Eylül'e
  range([a, b]) { return a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))}-${this.short(b)}` : `${this.short(a)} - ${this.short(b)}`; },
  past(x, day = this.day()) { return x.sinav < day; },
  // Elle seçilen hedef; geçtiyse ya da seçilmediyse ana hedef, sonra yedekler, sonra sıradaki sınav
  target(day = this.day()) {
    const open = YdsTab.exams.filter(x => !this.past(x, day)), mine = open.find(x => x.id === Store.get('s:sinav'));
    return mine || ['ana', 'yedek1', 'yedek2'].map(r => open.find(x => x.rol === r)).find(Boolean) || open.find(x => x.rol !== 'girme') || null;
  },
  // Başvuru durumu: { tur: 'acik' | 'gelecek' | 'gec' | 'bitti', gun, metin, acil }
  apply(x, day = this.day()) {
    const [a, b] = x.basvuru, when = (n) => n === 0 ? 'bugün' : n === 1 ? 'yarın' : `${n} gün sonra`;
    if (day < a) return { tur: 'gelecek', gun: between(day, a), at: a, metin: `Başvuru ${when(between(day, a))} açılıyor (${this.range(x.basvuru)})` };
    if (day <= b) { const n = between(day, b); return { tur: 'acik', gun: n, at: b, acil: n < 3, metin: `Başvuru açık, son gün: ${this.short(b)} (${n ? `${n} gün kaldı` : 'bugün'})` }; }
    if (x.gec && day <= x.gec) { const n = between(day, x.gec); return { tur: 'gec', gun: n, at: x.gec, acil: n < 3, metin: `Geç başvuru günü: ${this.short(x.gec)} (${n ? `${n} gün kaldı` : 'bugün'})` }; }
    return { tur: 'bitti', metin: 'Başvuru süresi bitti' };
  },
  // Öne çıkan başvuru: önce açık olan, yoksa en yakın açılacak. "Girmeyeceğim" denen sınav öne çıkmaz.
  nearest(day = this.day()) {
    const all = YdsTab.exams.filter(x => x.rol !== 'girme' && !this.past(x, day)).map(x => ({ x, a: this.apply(x, day) })).filter(o => o.a.tur !== 'bitti');
    const rank = { acik: 0, gec: 1, gelecek: 1 };
    return all.sort((p, q) => rank[p.a.tur] - rank[q.a.tur] || (p.a.at < q.a.at ? -1 : 1))[0] || null;
  },

  render() {
    const card = $('yds-exam');
    if (!card) return;
    const on = YdsTab.on && !!Store.uid, x = on ? this.target() : null;
    card.hidden = !on || !YdsTab.exams.length;
    if (card.hidden) return;
    const day = this.day(), n = this.nearest(day), left = x ? between(day, x.sinav) : 0;
    card.innerHTML = `<span class="yds-exam-top"><span><small>${x ? 'Hedef sınavınız' : 'Sınav takvimi'}</small><b>${x ? `${escapeHtml(x.ad.replace(/^YDS\/1$/, 'YDS'))} – ${this.long(x.sinav)}` : 'Takvimdeki sınavlar bitti'}</b></span>
        ${x ? `<strong>${left ? `${left}<small> gün</small>` : 'Bugün'}</strong>` : ''}</span>
      ${n ? `<span class="yds-exam-app ${n.a.acil ? 'acil' : ''}"><b>${escapeHtml(n.x.ad)}:</b> ${n.a.metin}</span>` : ''}
      <span class="yds-exam-note">Başvurudan önce ÖSYM'den kontrol edin.</span>`;
  },

  openList() { $('yds-sheet').classList.remove('yds-tam'); this.drawList(); Sheet.open($('yds-sheet')); },
  drawList() {
    const day = this.day(), t = this.target(day), all = YdsTab.exams.slice().sort((a, b) => this.past(a, day) - this.past(b, day) || (a.sinav < b.sinav ? -1 : 1));
    $('yds-sheet').firstElementChild.innerHTML = `<h2 id="yds-sheet-title">Sınav takvimi</h2>
      <ul class="yds-list">${all.map(x => {
        const past = this.past(x, day), a = this.apply(x, day), big = ['ana', 'yedek1', 'yedek2'].includes(x.rol), mine = t && t.id === x.id;
        return `<li class="${past ? 'gecti' : big || mine ? 'one' : ''}">
          <div><b>${escapeHtml(x.ad)}</b> <em>${escapeHtml(x.not)}</em></div>
          <p><strong>${this.long(x.sinav)}</strong>${past ? ' · geçti' : ` · ${between(day, x.sinav) || 'bugün'}${between(day, x.sinav) ? ' gün kaldı' : ''}`}</p>
          <p>${past ? `Sonuç: ${x.sonuc === x.sinav ? 'aynı gün' : this.short(x.sonuc)}` : `Başvuru: ${this.range(x.basvuru)}${x.gec ? ` (geç başvuru ${this.short(x.gec)})` : ''} · Sonuç: ${x.sonuc === x.sinav ? 'aynı gün' : this.short(x.sonuc)}`}</p>
          ${!past && a.tur !== 'gelecek' ? `<p class="${a.acil ? 'acil' : ''}">${a.metin}</p>` : ''}
          ${past ? '' : mine ? '<span class="yds-mine">Hedef sınavınız</span>' : `<button type="button" data-target="${escapeHtml(x.id)}">Hedefim bu olsun</button>`}</li>`;
      }).join('')}</ul>
      <p class="hs-sub">Başvurudan önce ÖSYM'den kontrol edin.</p>
      <button type="button" class="hs-go" id="yds-sheet-close">Tamam</button>`;
  }
};

// ---------------------------------------------------------------------------------------------- Oyunlar
// Eleme: ekran bir kez kurulur, yalnızca kelime değişir (hızlı dokunuşu çift dokunuş koruması engellemesin)
class YdsSortGame extends MqScreen {
  init(opts) {
    this.cls = 'yds-sort';
    this.words = opts.words.slice();
    this.i = 0;
    this.keyHandler = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || this.done) return;
      const k = String(e.key).toLowerCase();
      if (k === 'arrowleft') this.answer(false); else if (k === 'arrowright') this.answer(true); else if (k === 'b') this.undo(); else if (k === 's') this.speak(); else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', this.keyHandler);
    if (!this.frame(2, `<div class="mq-up"><div class="mq-top">${this.exitHtml()}<div class="mq-bar" aria-hidden="true"><i id="yds-bar"></i></div><span class="mq-no" id="yds-no"></span></div>
        <div class="yds-word"><h1 lang="en" id="yds-en"></h1><button type="button" class="mq-round" id="yds-say" aria-label="Dinle">${this.icon('sound')}</button></div></div>
      <p class="yds-rule">Anlamını hemen söyleyebiliyorsanız "Biliyorum" deyin. Emin değilseniz "Bilmiyorum".</p>
      <div class="yds-two"><button type="button" id="yds-hayir">Bilmiyorum</button><button type="button" id="yds-evet">Biliyorum</button></div>
      <button type="button" class="yds-undo" id="yds-geri">Geri al</button>`)) return;
    this.on('yds-hayir', () => this.answer(false));
    this.on('yds-evet', () => this.answer(true));
    this.on('yds-geri', () => this.undo());
    this.on('yds-say', () => this.speak());
    this.draw();
  }
  speak() { const w = this.words[this.i]; if (w) AudioService.speak(w.en); }
  draw() {
    const w = this.words[this.i], h = $('yds-en');
    h.textContent = w.en;
    let f = 46; h.style.fontSize = f + 'px';
    while (f > 22 && (h.scrollWidth > h.clientWidth + 1 || h.scrollHeight > 190)) h.style.fontSize = `${f -= 2}px`;
    $('yds-no').textContent = `${this.i + 1}/${this.words.length}`;
    $('yds-bar').style.transform = `scaleX(${this.i / this.words.length})`;
    $('yds-geri').disabled = !this.i;
    this.say(w.en);
    this.at = performance.now();
  }
  answer(yes) {
    if (this.done || performance.now() - this.at < 180) return;    // yeni kelime görülmeden gelen ikinci dokunuş
    const w = this.words[this.i];
    YdsTab.decide(w, yes ? 'k' : 'l');
    YdsTab.count('e');
    this.i++;
    if (this.i >= this.words.length) this.end(); else this.draw();
  }
  undo() {
    if (this.done || !this.i) return;
    this.i--;
    YdsTab.decide(this.words[this.i], '');
    YdsTab.count('e', -1);
    this.draw();
  }
  end() {
    this.done = true;
    Store.push();
    // Yarıda bırakılıp dönülse de parçanın tamamı sayılır
    const q = YdsTab.portion(YdsTab.no), n = q.fresh.length + q.ready.length, known = q.words.length - n - q.learned;
    this.frame(2, `<div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>Ayırma bitti</h1></div></div>
      <div class="mq-page"><p class="mq-big">${n}</p><p class="mq-sum">${n ? 'kelime öğreneceksiniz.' : 'öğrenilecek kelime çıktı; parça tamamlandı.'}${known ? ` ${known} kelimeyi biliyorsunuz; onlar 7 gün sonra bir kez sorulacak.` : ''}</p></div>
      <button type="button" class="mq-main" id="yds-next">${q.fresh.length ? 'Kartlara geç' : 'Devam et'}</button>`);
    this.on('yds-next', () => { if (q.fresh.length) YdsTab.go(); else closeGame(); });
  }
  destroy() { this.done = true; window.removeEventListener('keydown', this.keyHandler); Store.push(); }
}

// Öğrenme kartları: Kelime Kartları'nın kendisi; ayar ekranı atlanır, bitince YDS ekranında oyun seçilir
class YdsCardsGame extends FlashcardsGame {
  constructor(words, opts) { super(words || [], opts || { skipSetup: true }); this.skipSetup = true; }
  init(opts) { if (opts && opts.words) this.sourceWords = opts.words.slice(); super.init(); }
  pickDir(w) { return w && WordProgress.stageOf(w) < 1 ? 'en-tr' : super.pickDir(w); }           // ilk tanışma her zaman İngilizceden
  restart(words, opts) {
    if (!words && opts && !opts.skipSetup) return this.renderSetup();   // sondaki "Ayarlar": yalnızca yön ve ses
    this.destroy(); currentGameInstance = new YdsCardsGame(words || this.sourceWords); currentGameInstance.init();
  }
  renderComplete() {
    super.renderComplete();
    ['fc-home', 'fc-new-deck'].forEach(id => $(id)?.remove());
    const foot = document.querySelector('#wk .ls-foot');
    if (!foot) return;
    [...document.querySelectorAll('#wk .wk-end .wk-note')].filter(e => /^(Bakılmayan|Bütün kelimeler)/.test(e.textContent)).forEach(e => e.remove());   // tur sayacı bu destede tutulmaz
    const rest = this.sourceWords.filter(w => YdsTab.state(w) === 'l' || YdsTab.isFree(w)), skipped = rest.filter(w => WordProgress.stageOf(w) < 1).length;
    if (skipped) document.querySelector('#wk .wk-end p')?.insertAdjacentHTML('afterend', `<p class="wk-note" id="yds-skip">Çevirmediğiniz ${skipped} kelimenin kartı yeniden gelecek.</p>`);
    foot.insertAdjacentHTML('beforeend', `<button type="button" class="wk-main" id="yds-next">${skipped ? 'Devam et' : 'Oyun seç'}</button>`);
    $('yds-next').addEventListener('click', () => closeGame());
  }
}

// Tekrar ve deneme soruları: Günlük Tekrar'ın kendisi, verilen kelimelerle
class YdsReviewGame extends ReviewCenterGame {
  constructor(words) { super(words && words.length ? words : WordStore.getWords()); }
  init(opts) { this.title = (opts && opts.title) || 'Tekrar'; super.init(); }
  _headHtml(t) { return super._headHtml(t === 'Günlük tekrar' ? this.title : t); }
  _restart(words) { this.destroy(); currentGameInstance = new YdsReviewGame(words); currentGameInstance.init({ title: this.title }); }
  renderEnd() {
    super.renderEnd();
    const home = $('review-home-btn'), again = $('review-retry-btn'), fresh = $('review-new-btn');
    if (!home) return;
    if (fresh) (fresh.closest('.ls-links') || fresh).remove();
    home.textContent = 'Devam et'; home.className = 'wk-main';
    if (again) { again.className = 'wk-dark'; home.parentNode.insertBefore(home, again); }
  }
}

// Paragraf: metni oku (kelimeye dokununca anlamı), 4 soru, cevabın geçtiği cümle, sonunda metnin Türkçesi.
// Kelime ilerlemesi YAZMAZ; günün en iyi sonucu hesapta durur (s:par:<gün>).
class YdsTextGame extends MqScreen {
  init(opts) {
    this.cls = 'yp';
    this.no = opts.no;
    this.text = YdsTab.textOf(this.no);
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
    this.read();
  }

  // ---- Metin: her kelime (ya da öbek) dokunulabilir
  wordsHtml(s) {
    const { w, f } = YdsTab.texts, phrases = Object.keys(f).sort((a, b) => b.length - a.length).join('|');
    return escapeHtml(s).replace(new RegExp(`&[^;]+;|\\b(?:${phrases})\\b|\\p{L}+`, 'giu'), (m, at, all) => {
      const k = m.toLowerCase();
      if (m[0] === '&' || (/\d/.test(all[at - 1] || '') && k.length < 3)) return m;   // 19th, 1840s
      return `<span class="yp-w" data-k="${k}">${m}</span>`;
    });
  }
  meaning(k) {
    const { w, f } = YdsTab.texts, h = [].concat(f[k] || w[k] || k), low = h[0].toLowerCase();
    if (h[1]) return { en: h[0], tr: h[1] };
    const hit = YdsTab.byKey.get(low) || WordStore.getDistractorPool().find(x => String(x.en || '').toLowerCase() === low);
    return { en: h[0], tr: hit ? hit.tr : '' };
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
    const m = this.meaning(k);
    box.className = 'yp-word';
    box.innerHTML = `<b lang="en">${escapeHtml(m.en)}</b><div>${m.tr ? Meanings.html(m.tr) : 'Anlamı listenizde yok.'}</div><button type="button" id="yp-say" aria-label="Dinle">${this.icon('sound')}</button>`;
    this.on('yp-say', () => AudioService.speak(m.en));
    const page = $('yp-text'), el = page.querySelector('.yp-w.on');
    if (this.asking || this.done) {
      page.classList.add('acik');
      const over = el.getBoundingClientRect().bottom + 8 - box.getBoundingClientRect().top;
      if (over > 0) page.scrollTop += over;
    }
    this.say(`${m.en}: ${m.tr}`);
  }

  read() {
    this.asking = this.done = false;
    if (!this.frame(2, `<div class="mq-top">${this.exitHtml()}<h1>Paragraf</h1><span class="mq-no">${this.no}. gün</span></div>
      <div class="yp-text" id="yp-text" lang="en" tabindex="0"><h2>${escapeHtml(this.text.t)}</h2>${this.textHtml()}</div>
      <div class="yp-word bos" id="yp-word" aria-live="polite"></div>
      <button type="button" class="mq-main" id="yp-go">Sorulara geç</button>`)) return;
    this.bindText();
    this.showWord(null);
    this.on('yp-go', () => this.start());
  }
  start() { this.i = 0; this.right = 0; this.missed = []; this.ask(); }

  ask() {
    const [, stem, opts] = this.text.q[this.i];
    this.asking = true; this.done = false;
    this.options = shuffleArray(opts.map((text, k) => ({ text, ok: k === 0 })));
    this.frame(2, `<div class="mq-top">${this.exitHtml()}<h1>Paragraf</h1><span class="mq-no" aria-label="Soru ${this.i + 1} / ${this.text.q.length}">${this.i + 1}/${this.text.q.length}</span></div>
      <div class="yp-kap"><div class="yp-text" id="yp-text" lang="en" tabindex="0">${this.textHtml()}</div><div class="yp-word bos" id="yp-word" aria-live="polite"></div></div>
      <h2 class="yp-ask" lang="en">${escapeHtml(stem).replace('----', '<span class="yp-gap" role="img" aria-label="boşluk"></span>')}</h2>
      <div class="mq-opts" id="yp-opts" lang="en">${this.options.map((o, k) => `<button type="button" class="mq-opt" data-k="${k}"><em aria-hidden="true">${'ABCD'[k]}</em><span>${escapeHtml(o.text)}</span></button>`).join('')}</div>`);
    this.bindText();
    this.root.querySelectorAll('.mq-opt').forEach(b => b.addEventListener('click', () => this.answer(Number(b.dataset.k))));
  }
  answer(k) {
    if (!this.asking) return;
    this.asking = false; this.done = true;
    const [kind, , , at, note] = this.text.q[this.i], ok = this.options[k].ok, tr = this.text.p.flat()[at][1];
    if (ok) this.right++; else this.missed.push(this.i);
    this._mark('yp-opts', this.options, k);
    this.root.querySelectorAll('.mq-opt.dim').forEach(b => b.remove());
    $('yp-text').innerHTML = this.textHtml(at);
    this.showWord(null);
    // Ayrıntı sorusunda cümlenin Türkçesi nedeni zaten söyler; ötekilerde kısa açıklama
    $('yp-opts').insertAdjacentHTML('beforebegin', `<div class="yp-why"><b>${ok ? 'Doğru' : 'Yanlış'}. Cevap boyalı cümlede.</b><p>${kind === 'Ayrıntı' ? trHtml(tr) : trHtml(note)}</p></div>`);
    this.root.insertAdjacentHTML('beforeend', `<button type="button" class="mq-main" id="yp-next">Devam</button>`);
    TapGuard.arm(this.root);
    this.on('yp-next', () => { if (++this.i < this.text.q.length) this.ask(); else this.end(); });
    this.say(`${ok ? 'Doğru' : 'Yanlış'}. ${kind === 'Ayrıntı' ? tr : note}`);
    const box = $('yp-text'), iz = box.querySelector('.iz');
    box.scrollTop = Math.max(0, iz.offsetTop - Math.max(8, (box.clientHeight - iz.offsetHeight) / 2));
    this.fade();
  }

  end() {
    const n = this.text.q.length, key = 's:par:' + this.no, best = Store.get(key);
    if (typeof best !== 'number' || this.right > best) { Store.set(key, this.right); Store.push(); }
    this.frame(2, `<div class="mq-top">${this.exitHtml()}<h1>Paragraf bitti</h1></div>
      <div class="mq-page"><p class="mq-big">${this.right}/${n}</p><p class="mq-sum">${this.missed.length ? `Bir daha bakılacak soru türü: ${[...new Set(this.missed.map(i => this.text.q[i][0].toLocaleLowerCase('tr')))].join(', ')}.` : 'Soruların hepsini bildiniz.'}</p>
        <h2>Metnin Türkçesi</h2><div class="yp-iki">${this.text.p.flat().map(([en, tr]) => `<div><p lang="en">${escapeHtml(en)}</p><p>${trHtml(tr)}</p></div>`).join('')}</div></div>
      <div class="ls-foot"><button type="button" class="wk-main" id="yp-home">Bitir</button><button type="button" class="wk-dark" id="yp-again">Yeniden çöz</button></div>`);
    this.on('yp-home', () => closeGame());
    this.on('yp-again', () => this.read());
  }
  destroy() { this.asking = false; window.removeEventListener('keydown', this.keyHandler); }
}

// Deneme: günün kelimelerinden 16 cümle sorusu + denemeye özel metinden 4 soru, süreli. Süre, seçim, çıkışta sorma ve cevapların
// tek seferde yazılması MiniExamGame'dendir. Doğru ve yanlış yalnızca sonda görünür; en iyi sonuç hesapta durur (s:den:<gün>).
class YdsExamGame extends MiniExamGame {
  static WORDS = 16;
  static asked = {};   // gün → bu oturumda sorulan kelimeler: yeni denemede önce sorulmamışlar gelir

  init(opts) {
    this.cls = 'me yp de';
    this.no = opts.no;
    this.text = YdsTab.examText(this.no);
    this.form = this.review = false;
    this.frame(2, `${this._headHtml('Deneme')}<div class="ls-state"><p>Sorular hazırlanıyor…</p></div>`);
    SentenceBank.load().then(() => { if (this.phase === 'loading') this._start(); });
  }

  _start() {
    if (!this._owner()) { closeGame(); return; }
    const W = YdsExamGame.WORDS, key = (w) => WordProgress.key(w), all = YdsExamGame.asked;
    const pool = uniqueWords(YdsTab.dayWords(this.no)).filter(w => { const s = SentenceBank.get(w); return s && (s.distractors || []).length > 2; });
    if (pool.length < W) {
      this.frame(2, `${this._headHtml('Deneme')}<div class="ls-state"><p>Cümleler yüklenemedi. Bağlantınızı denetleyip yeniden deneyin.</p></div><button type="button" class="mq-main" id="me-home-btn">Geri dön</button>`);
      this.on('me-home-btn', () => closeGame());
      return;
    }
    let fresh = pool.filter(w => !(all[this.no] || new Set()).has(key(w)));
    if (fresh.length < W) { all[this.no] = new Set(); fresh = pool; }
    const words = shuffleArray(fresh).slice(0, W);
    all[this.no] = new Set([...(all[this.no] || []), ...words.map(key)]);
    this.questions = [...words.map(w => this._build(w)), ...this.text.q.map(([kind, stem, opts, at, note]) => ({ kind, stem, at, note, answer: opts[0], options: shuffleArray(opts), choice: null }))];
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
    const right = this.questions.filter(q => this._right(q)).length, key = 's:den:' + this.no, best = Store.get(key);
    this.timeUp = timeUp;
    if (this._owner() && (typeof best !== 'number' || right > best)) { Store.set(key, right); Store.push(); }
    this._result();
  }
  _result() {
    this.review = false;
    const all = this.questions, right = (list) => list.filter(q => this._right(q)).length, blank = all.filter(q => q.choice === null).length, wrong = all.length - right(all) - blank;
    const words = all.filter(q => q.word), text = all.filter(q => !q.word), rows = all.map((q, i) => ({ q, i })).filter(x => !this._right(x.q)), part = (name, list) => `<div><span>${name}</span><b>${right(list)}/${list.length}</b></div>`;
    this.frame(2, `${this._headHtml(this.timeUp ? 'Süre doldu' : 'Deneme bitti')}
      <div class="mq-page"><p class="mq-big" id="me-score">${right(all)} / ${all.length}</p>
        <p class="mq-sum">${[wrong ? `${wrong} yanlış` : '', blank ? `${blank} boş` : ''].filter(Boolean).join(', ') || 'Soruların hepsini bildiniz'}. Süreniz ${Math.max(1, Math.round(this.usedMs / 60000))} dakika.</p>
        <h2>Bölümlere göre</h2><div class="de-liste">${part('Kelime soruları', words)}${part('Paragraf soruları', text)}</div>
        ${rows.length ? `<h2>Yanlış ve boşlar</h2><div class="de-liste no">${rows.map(({ q, i }) => `<div><b>${i + 1}</b><span>${q.word ? `<b lang="en">${escapeHtml(q.word.en)}</b>${trHtml(q.word.tr)}` : `<b>Paragraf</b>${q.kind}`}</span></div>`).join('')}</div>` : ''}</div>
      <div class="ls-foot"><button type="button" class="wk-main" id="de-review">Cevapları incele</button><button type="button" class="wk-dark" id="me-home-btn">Bitir</button></div>`);
    this.on('de-review', () => this._review());
    this.on('me-home-btn', () => closeGame());
  }
  _review() {
    this.review = true;
    const missed = this.questions.filter(q => q.word && !this._right(q)).map(q => q.word), lines = this.text.p.flat();
    const row = (q, i) => {
      const kind = q.choice === null ? 'Boş' : this._right(q) ? 'Doğru' : 'Yanlış', mine = kind === 'Yanlış' ? `<p class="me-res-mine">Seçtiğiniz: <span lang="en">${escapeHtml(q.options[q.choice])}</span></p>` : '';
      return `<li class="me-res"><p class="me-res-head">${kind === 'Boş' ? '' : this.icon(kind === 'Doğru' ? 'ok' : 'x')}<b>${kind}</b><span>Soru ${i + 1}</span></p>
        ${q.word ? `<p class="me-res-sent" lang="en">${escapeHtml(q.before)}<b>${escapeHtml(FillBlanksGame.prototype._cased(q.answer, q.before))}</b>${escapeHtml(q.after)}</p><p class="me-res-tr">${escapeHtml(q.tr)}</p><p class="me-res-mean"><b lang="en">${escapeHtml(q.word.en)}</b> = ${trHtml(q.word.tr)}</p>${mine}`
          : `<p class="me-res-sent" lang="en">${escapeHtml(q.stem)}</p><p class="me-res-mean">Doğrusu: <b lang="en">${escapeHtml(q.answer)}</b></p>${mine}<p class="me-res-mean" lang="en">${escapeHtml(lines[q.at][0])}</p><p class="me-res-tr">${trHtml(lines[q.at][1])}</p>${q.note && q.kind !== 'Ayrıntı' ? `<p class="me-res-mean">${trHtml(q.note)}</p>` : ''}`}</li>`;
    };
    this.frame(2, `${this._headHtml('Cevaplar')}<div class="mq-page"><ol class="me-list">${this.questions.map(row).join('')}</ol>
        <h2>Metnin Türkçesi</h2><div class="yp-iki">${lines.map(([en, tr]) => `<div><p lang="en">${escapeHtml(en)}</p><p>${trHtml(tr)}</p></div>`).join('')}</div></div>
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
  static SAME = new Set('accept affect aid aisle aloud alter ant arc ascent aunt ball band bare base bean bear beat bee berry birth blue board bored bow brake bread break build bury buy cache capital cash cell cent cereal chilly choose cite close clothes coarse complement content cord core corps council counsel course creek current dear desert dessert die discrete due dye effect except eye fair fare feat find flour flower flu for foul four fur gate gene great guest hair hall hay heal hear herd hire hole horse hour idle in invalid isle key knot know lane lead leak least lessen lesson lie live loan mail main male manner meat medal meet mind minute mist morning muscle naval need new night no none nose not object one or ore pain pair palate pale past patience pause peace pear peer personal pie piece plain plane pole poll pray presence present prey principal principle profit prophet rain raise read real record red refuse reign rein right ring rite road role roll root rough route sail sale sauce scene scent sea see seem seize sell serial sew sight site so soar sole some son sort soul source stair stake stare steak steal steel storey story straight strait suite sum sun sweet symbol tail tale tear team tense their there throne through tide to toe too two use vein waist wait war warn waste wave way weak wear weather week weigh weight whether which whole wind wine witch wood would wrap write'.split(' '));

  init(opts) {
    this.cls = 'yp qz';
    this.no = opts.no;
    this.keyHandler = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !this.root) return;
      const k = String(e.key).toLowerCase(), i = k.length !== 1 ? -1 : '1234'.includes(k) ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
      if (k === 'enter' && !(document.activeElement && document.activeElement.matches('button'))) this.root.querySelector('.mq-main, .wk-main')?.click();
      else if (k === 'r') $('qz-say')?.click();
      else if (this.asking && i >= 0) this.answer(i);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', this.keyHandler);
    this.frame(2, `${this.topHtml('Quiz')}<div class="ls-state"><p class="late">Sorular hazırlanıyor…</p></div>`);
    SentenceBank.load().then(() => { if (!this.gone) this.start(); });
  }
  topHtml(title) { return `<div class="mq-top">${this.exitHtml()}<h1>${title}</h1>${this.items ? '' : `<span class="mq-no">${this.no}. gün</span>`}</div>`; }

  canHear() {
    if (!('speechSynthesis' in window)) return false;
    const v = window.speechSynthesis.getVoices();   // liste geç gelebilir: boşsa engel sayılmaz
    return !v.length || v.some(x => /^en/i.test(x.lang));
  }
  start() {
    const Q = YdsQuizGame, key = (w) => WordProgress.key(w), all = uniqueWords(YdsTab.dayWords(this.no)), size = Math.min(Q.WORDS, all.length);
    let fresh = all.filter(w => !(Q.asked[this.no] || new Set()).has(key(w)));
    if (fresh.length < size) { Q.asked[this.no] = new Set(); fresh = all; }
    const pool = shuffleArray(fresh), take = (n, ok) => { const out = []; for (let i = 0; i < pool.length && out.length < n;) if (ok(pool[i])) out.push(...pool.splice(i, 1)); else i++; return out; };
    const sent = (w) => { const s = SentenceBank.get(w); return !!s && (s.distractors || []).length > 2; };
    const heard = (w) => /^[a-z]+(?:[ -][a-z]+)*$/i.test(w.en) && !Q.SAME.has(w.en.toLowerCase());
    const pick = { ses: this.canHear() ? take(Q.KINDS.ses[2], heard) : [], cumle: take(Q.KINDS.cumle[2], sent), ing: take(Q.KINDS.ing[2], () => true) };
    pick.anlam = take(size - pick.ses.length - pick.cumle.length - pick.ing.length, () => true);
    this.items = shuffleArray(Object.entries(pick).flatMap(([kind, list]) => list.map(w => this.build(kind, w, all))));
    Q.asked[this.no] = new Set([...(Q.asked[this.no] || []), ...this.items.map(q => key(q.word))]);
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
    const body = kind === 'ses' ? `<button type="button" class="qz-dinle" id="qz-say" data-tap-free aria-label="Dinle">${this.icon('sound')}</button><p class="qz-ip">Yeniden dinlemek için dokunun</p><button type="button" class="qz-yok" id="qz-mute">Şu an dinleyemiyorum</button>`
      : kind === 'cumle' ? `<p class="qz-cum" lang="en">${escapeHtml(q.s.text).replace('_', '<span class="yp-gap" role="img" aria-label="boşluk"></span>')}</p>`
        : `<p class="qz-soz"${kind === 'anlam' ? ' lang="en"' : ''}>${kind === 'anlam' ? escapeHtml(word.en) : trHtml(askTr(word))}</p>`;
    if (!this.frame(2, `${this.topHtml('Quiz')}${this.stripHtml()}
      <div class="qz-kart" id="qz-card"><h2>${YdsQuizGame.KINDS[kind][1]}</h2><div class="qz-orta">${body}</div></div>
      <div class="mq-opts" id="qz-opts"${tr ? '' : ' lang="en"'}>${q.options.map((o, k) => `<button type="button" class="mq-opt" data-k="${k}"><em aria-hidden="true">${'ABCD'[k]}</em><span>${tr ? trHtml(o.text) : escapeHtml(o.text)}</span></button>`).join('')}</div>`)) return;
    this.root.querySelectorAll('.mq-opt').forEach(b => b.addEventListener('click', () => this.answer(Number(b.dataset.k))));
    this.fitCard();
    if (kind === 'ses') {
      this.on('qz-say', () => AudioService.speak(word.en));
      this.on('qz-mute', () => this.mute());
      AudioService.speak(word.en);
    }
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
    const [game, skill] = q.kind === 'cumle' ? ['fill-blanks', 'context'] : ['multiple-choice', q.kind === 'ing' ? 'recall' : 'recognition'];
    if (q.right) WordStore.recordSuccess(q.word.id, game, skill);
    else { WordStore.recordMistake(q.word.id, game, skill); if (o.word && q.kind !== 'cumle') Confused.add(q.word, o.word); }
    this._mark('qz-opts', q.options, k);
    this.root.querySelector('.qz-serit').outerHTML = this.stripHtml();
    this.say(`${q.right ? 'Doğru' : 'Yanlış'}. ${q.word.en}: ${q.word.tr}`);
    if (q.right && (q.kind === 'anlam' || q.kind === 'ing')) { this.timer = setTimeout(() => this.next(), YdsQuizGame.NEXT); return; }
    // Yanlışta, cümlede ve dinlemede cevap kartta açılır; "Devam" beklenir
    this.root.querySelectorAll('.mq-opt.dim').forEach(b => b.remove());
    const w = q.word, mine = !q.right && o.word;
    $('qz-card').innerHTML = `<h2>${q.right ? 'Doğru' : 'Yanlış'}</h2><div class="qz-orta ac">
      ${q.s ? `<p class="qz-cum" lang="en">${SentenceBank.filled(q.s)}</p><p class="qz-tr">${trHtml(q.s.tr)}</p>` : ''}
      <div class="qz-bas"><b lang="en">${escapeHtml(w.en)}</b><button type="button" id="qz-say" aria-label="Dinle">${this.icon('sound')}</button></div>${Meanings.html(w.tr)}
      ${mine ? `<p class="qz-sec">Seçtiğiniz: <b lang="en">${escapeHtml(o.word.en)}</b> = ${trHtml(o.word.tr)}</p>` : ''}</div>`;
    this.root.insertAdjacentHTML('beforeend', '<button type="button" class="mq-main" id="qz-next">Devam</button>');
    TapGuard.arm(this.root);
    this.on('qz-say', () => AudioService.speak(w.en));
    this.on('qz-next', () => this.next());
    this.fitCard();
  }
  next() { clearTimeout(this.timer); if (this.gone) return; if (++this.i < this.items.length) this.ask(); else this.end(); }

  // Yazı kesilmez: önce karttaki yazı biraz küçülür; cevap açıkken kartta da yazan şıklar kalkar; sonra ikisi de küçülür, yine sığmazsa kart kayar
  fitCard() {
    const card = $('qz-card'), opts = $('qz-opts'), box = card.querySelector('.qz-orta');
    opts.classList.remove('mq-enter');
    const over = () => box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1;
    let k = 1, f = parseFloat(getComputedStyle(opts).fontSize);
    const small = (min) => { while (over() && k > min) { k -= 0.04; card.style.setProperty('--k', k); } };
    small(0.82);
    if (over() && card.querySelector('.qz-sec')) opts.querySelector('.wrong')?.remove();
    if (over() && !this.asking) opts.querySelector('.correct')?.remove();
    while (over() && f > 14.5) { f -= 0.5; opts.style.fontSize = `${f}px`; }
    small(0.68);
  }

  end() {
    const n = this.items.length, right = this.items.filter(q => q.right).length, missed = this.items.filter(q => !q.right).map(q => q.word), key = 's:quiz:' + this.no, best = Store.get(key);
    if (typeof best !== 'number' || right > best) { Store.set(key, right); Store.push(); }
    WordProgress.flush();
    const rows = Object.entries(YdsQuizGame.KINDS).map(([kind, [name]]) => {
      const list = this.items.filter(q => q.kind === kind), r = list.filter(q => q.right).length;
      return list.length ? `<div><span>${name}</span><span class="qz-nok" aria-hidden="true">${list.map((_, i) => `<i class="${i < r ? 'd' : ''}"></i>`).join('')}</span><b>${r}/${list.length}</b></div>` : '';
    }).join('');
    const m = missed.length, study = m === 1 ? 'Bu kelimeyi çalış' : m === 2 ? 'Bu ikisini çalış' : `Bu ${m} kelimeyi çalış`;
    if (!this.frame(2, `${this.topHtml('Quiz bitti')}
      <div class="mq-page"><p class="mq-big" id="qz-score">${right} / ${n}</p><p class="mq-sum">${this.no}. günün kelimelerinden</p>
        <h2>Nasıl sorulunca bildiniz?</h2><div class="de-liste qz-tur">${rows}</div>
        ${m ? `<h2>Bir daha bakalım</h2><div class="de-liste no">${missed.map((w, i) => `<div><span><b lang="en">${escapeHtml(w.en)}</b>${trHtml(w.tr)}</span><button type="button" class="qz-kucuk" data-i="${i}" data-tap-free aria-label="Dinle: ${escapeHtml(w.en)}">${this.icon('sound')}</button></div>`).join('')}</div>` : ''}</div>
      <div class="ls-foot">${m ? `<button type="button" class="wk-main" id="qz-study">${study}</button>` : ''}<button type="button" class="${m ? 'wk-dark' : 'wk-main'}" id="qz-home">Bitir</button></div>`)) return;
    this.root.querySelectorAll('.qz-kucuk').forEach(b => b.addEventListener('click', () => AudioService.speak(missed[b.dataset.i].en)));
    this.on('qz-study', () => { this.destroy(); currentGameInstance = new FlashcardsGame(missed, { skipSetup: true }); currentGameInstance.init(); });
    this.on('qz-home', () => closeGame());
  }
  destroy() { this.gone = true; this.asking = false; clearTimeout(this.timer); window.removeEventListener('keydown', this.keyHandler); if (window.speechSynthesis) window.speechSynthesis.cancel(); }
}
Object.assign(GAMES, { 'yds-quiz': YdsQuizGame, 'yds-paragraf': YdsTextGame, 'yds-deneme': YdsExamGame, 'yds-eleme': YdsSortGame, 'yds-kart': YdsCardsGame, 'yds-tekrar': YdsReviewGame });

// ---------------------------------------------------------------------------------------------- Uygulamaya bağlanma
const safe = (fn) => { try { return fn(); } catch (e) { console.warn('YDS sekmesi:', e); } };   // sekmedeki bir hata uygulamayı durdurmasın

const homeRender = HomeScreen.render;
HomeScreen.render = function () {
  homeRender.apply(this, arguments);
  if (document.body.classList.contains('in-game') || !$('yds-page')) return;
  safe(() => { YdsTab.attach(); YdsTab.mount(); Exams.render(); if (this.page === 'yds') YdsTab.render(); });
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
  let total = 0;
  try {
    const d = await (await apiFetch('/api/words?yds=liste')).json();
    total = (d.words || []).length;
  } catch (e) { /* aşağıda söylenir */ }
  if (!total) { out.textContent = 'Önce listeyi yükleyin.'; return; }
  try { await panel.libraryReady(); } catch (e) { out.textContent = e.message; return; }   // yedek dosyası tam listeden yazılır
  const old = panel.library;
  panel.dialog('Kelimeleri değiştir', `
    <p>Kütüphanedeki <b>${num(old.length)}</b> kelime silinecek, yerine listedeki <b>${num(total)}</b> kelime gelecek. Bütün kullanıcılar için geçerli.</p>
    <p class="admin-note">Silinmeden önce eski liste <b>eski-kelimeler.json</b> olarak iner; dosyayı saklayın. İlerleme kayıtları silinmez.</p>
    <p class="admin-note">Onaylamak için <b>DEĞİŞTİR</b> yazın:</p><input id="yds-confirm" class="admin-input" autocomplete="off">`, async (dlg) => {
    if (!/^de[ğg][iıİI]şt[iıİI]r$/i.test(dlg.querySelector('#yds-confirm').value.trim())) throw new Error('Onay için DEĞİŞTİR yazın.');
    if (old.length) panel.saveJson('eski-kelimeler.json', { format: 1, entries: old.map(w => ({ en: w.english, tr: w.turkish, syn: w.synonyms || [], ant: w.antonyms || [], core: true })) });
    const r = await panel.call('yds_list', { step: 'replace', total });
    showToast(`${num(r.total)} kelime yüklendi.`, 'success');
    await panel.renderLibrary(true);
    if ($('yds-file-status')) $('yds-file-status').textContent = `${num(r.removed)} eski kelime kaldırıldı, ${num(r.total)} kelime geldi.`;
    if (AuthStore.fetchUserWords) AuthStore.fetchUserWords();
  }, 'Değiştir', true);
}

// Yönetim paneli → Kütüphane: YDS listesini yükleme.
const adminLibrary = AdminPanel.renderLibrary;
AdminPanel.renderLibrary = async function () {
  const r = await adminLibrary.apply(this, arguments);
  const last = $('lib-import-status') && $('lib-import-status').closest('.admin-section');
  if (last && !$('yds-file')) {
    last.insertAdjacentHTML('afterend', `<div class="admin-section"><h5>YDS sekmesinin listesi</h5>
      <p class="admin-note">Dosya yüklemek yalnızca YDS sekmesini değiştirir; kütüphanedeki kelimeler aynı kalır. Yeni dosya eskisinin yerine geçer, ilerleme silinmez.</p>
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
        await this.call('yds_list', { step: 'finish', total: j.words.length });
        say(`${num(j.words.length)} kelime yüklendi. YDS sekmesine alınıyor…`);
        // Bu oturumda ve bu cihazda hemen hazır olsun
        const copy = await YdsTab.download();
        if (copy && YdsTab.on) await YdsTab.load(copy.version);
        say(`${num(j.words.length)} kelime yüklendi. ${copy ? 'YDS sekmesinde hazır.' : 'YDS sekmesi bir sonraki açılışta bu listeyi kullanır.'}`);
      } catch (err) { say(`Yüklenemedi: ${err.message} Eski liste kullanılmaya devam ediyor.`); }
      e.target.disabled = false; e.target.value = '';
    });
  }
  return r;
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden) Store.push(true);
  else if (Store.uid && YdsTab.on) { if (Date.now() - Store.pullAt > 10 * 60000 && !currentGameInstance) YdsTab.refresh(); else HomeScreen.render(); }
});
window.addEventListener('online', () => Store.push());

window.YdsTab = YdsTab;
Object.assign(YdsTab, { Store, Exams });
safe(() => YdsTab.setup());
})();
