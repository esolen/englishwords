/**
 * İngilizce Kelime Dünyası - Temel Veri ve Servis Katmanı
 * app.js
 */

// 1. WordStore - Tamamen Boş Başlayan ve Neon DB Destekli Kelime Deposu
const WordStore = {
  words: [],
  studyList: new Set(), // Kullanıcının seçtiği özel kelimeler (english lowercase)
  useOnlyStudyList: false, // "Sadece Seçtiğim Kelimelerle Çalış" Filtresi
  useOnlyDifficult: false, // "Sadece Zorlu Kelimelerle Çalış" Filtresi
  DIFFICULT_THRESHOLD: 1,
  FILTER_STORAGE_KEY: 'wordplay_filters_v1',

  // Bir kelime "zorlu" mu? (yanlış sayısı eşiğin üstünde)
  isDifficultWord(word) {
    return !!word && (word.wrongCount || 0) >= this.DIFFICULT_THRESHOLD;
  },

  // Aktif filtreleri (özel liste ve/veya zorlu liste) uygulanmış kelime havuzu.
  // Hiçbir filtre yoksa tüm geçerli kelimeler döner.
  getWords() {
    // Bozuk/eksik alanlı kayıtları ayıkla (arayüz çökmesin)
    const list = (this.words || []).filter(w => w && w.en != null && String(w.en).trim() !== '' && w.tr != null);

    if (!this.useOnlyStudyList && !this.useOnlyDifficult) return list;

    return list.filter(w => {
      const inStudy = this.useOnlyStudyList && this.studyList.has(String(w.en).toLowerCase());
      const isDifficult = this.useOnlyDifficult && this.isDifficultWord(w);
      // İkisi birlikte aktifse birleşim (union); tek aktifse o filtre.
      if (this.useOnlyStudyList && this.useOnlyDifficult) return inStudy || isDifficult;
      if (this.useOnlyStudyList) return inStudy;
      return isDifficult;
    });
  },

  // Ana kelime listesi ASLA filtrelenmiş listeyle ezilmez; aktif havuz her
  // çağrıda kutucukların O ANKİ durumuna göre dinamik hesaplanır.
  // Kesin kural:
  //   A) İkisi de kapalı -> tüm kelimeler (5230)
  //   B) Yalnız zorlu    -> zorlu kelimeler
  //   C) Yalnız özel     -> özel liste
  //   D) İkisi açık      -> birleşim (union)
  getActiveWordPool() {
    this.syncFiltersFromDOM();
    return this.getWords();
  },

  // Kutucukların gerçek (checked) durumunu okuyup state bayraklarını senkronlar.
  // Böylece state ile DOM hiçbir zaman ayrışmaz (ID uyuşmazlığı/dış değişiklik
  // olsa bile havuz daima kutucuğun o anki durumuna göre hesaplanır).
  syncFiltersFromDOM() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const studyEl = document.getElementById('custom-study-filter-toggle');
    const hardEl = document.getElementById('custom-difficult-filter-toggle');
    if (studyEl) this.useOnlyStudyList = studyEl.checked === true;
    if (hardEl) this.useOnlyDifficult = hardEl.checked === true;
  },

  // Filtreler HESABA özeldir: aynı telefonda açılan başka hesap öncekinin seçimini almaz.
  get filterKey() { return `${this.FILTER_STORAGE_KEY}_${AuthStore.user ? AuthStore.user.id : 'guest'}`; },

  // Filtre durumunu localStorage'a yazar (çevrimdışı/yeniden yükleme tutarlılığı).
  persistFilters() {
    try {
      localStorage.setItem(this.filterKey, JSON.stringify({
        studyList: this.useOnlyStudyList === true,
        difficult: this.useOnlyDifficult === true
      }));
    } catch (e) { /* yoksay */ }
  },

  // localStorage'daki filtre durumunu okur (yoksa null döner).
  loadPersistedFilters() {
    try {
      const raw = localStorage.getItem(this.filterKey);
      if (!raw) return null;
      const o = JSON.parse(raw);
      return { studyList: o.studyList === true, difficult: o.difficult === true };
    } catch (e) { return null; }
  },

  // Hesap değişince (keep=false: çıkışta hepsi kapanır, kayıt silinmez) state ve anahtarlar birlikte yenilenir.
  // Kutular da eşitlenir: syncFiltersFromDOM kutuyu esas alır.
  applyUserFilters(keep = true) {
    const f = (keep && this.loadPersistedFilters()) || {};
    this.useOnlyStudyList = f.studyList === true;
    this.useOnlyDifficult = f.difficult === true;
    if (keep) SynonymMode.load(); else SynonymMode.on = false;
    const set = (id, on) => { const el = document.getElementById(id); if (el) el.checked = on; };
    set('custom-study-filter-toggle', this.useOnlyStudyList);
    set('custom-difficult-filter-toggle', this.useOnlyDifficult);
    set('synonym-mode-toggle', SynonymMode.on);
    applySynonymModeToDashboard();
  },

  // Eski sürüm bu ayarları cihaz geneline yazıyordu: açık oturum varsa bir kez ona taşınır, eskisi silinir
  migrateFilters() {
    try {
      const uid = AuthStore.user && AuthStore.user.id;
      [this.FILTER_STORAGE_KEY, SynonymMode.KEY].forEach(k => {
        const old = localStorage.getItem(k);
        if (old === null) return;
        if (uid && localStorage.getItem(`${k}_${uid}`) === null) localStorage.setItem(`${k}_${uid}`, old);
        localStorage.removeItem(k);
      });
    } catch (e) { /* yoksay */ }
  },

  // Tek bir filtreyi ayarlar: state + localStorage senkron güncellenir.
  // Filtre değiştiğinde modül içi (oyun) önbelleği geçersiz kılınır ki bir
  // sonraki soru doğrudan yeni havuzdan çekilsin.
  setFilter(name, on) {
    const next = on === true;
    if (name === 'study') this.useOnlyStudyList = next;
    else if (name === 'difficult') this.useOnlyDifficult = next;
    else return;
    this.persistFilters();
    if (typeof resetModuleCaches === 'function') resetModuleCaches();
    this.notifyUpdate();
  },

  // Çeldirici/soru üretimi için filtrelerden bağımsız tam geçerli kelime havuzu.
  getDistractorPool() {
    return (this.words || []).filter(w => w && w.en != null && String(w.en).trim() !== '' && w.tr != null);
  },

  // Çeldirici (yanlış şık) üretimi için havuz: önce aktif filtredeki kelimeler,
  // ardından havuz yetmezse genel kelime havuzuyla tamamlanır. Soru kelimesi her
  // zaman aktif filtreden gelir; yalnızca çeldiriciler bu havuzdan tamamlanabilir.
  getQuizDistractorPool() {
    const filtered = this.getWords();
    const seen = new Set(filtered.map(w => String(w.id)));
    const extra = this.getDistractorPool().filter(w => !seen.has(String(w.id)));
    return [...filtered, ...extra];
  },

  getAllWords() {
    return this.words || [];
  },

  setWords(newWords) {
    // Bozuk/eksik alanlı kayıtlar arayüzü çökertmesin: yalnızca geçerli kelimeleri sakla
    const arr = Array.isArray(newWords) ? newWords : [];
    this.words = arr.filter(w => w && w.en != null && String(w.en).trim() !== '');
    this.notifyUpdate();
  },

  setStudyList(list) {
    this.studyList = new Set((list || []).map(w => w.toLowerCase()));
    this.notifyUpdate();
  },

  isInStudyList(wordEn) {
    if (!wordEn) return false;
    return this.studyList.has(wordEn.toLowerCase());
  },

  toggleStudyList(wordEn) {
    if (!wordEn) return false;
    const lower = wordEn.toLowerCase();
    const isAdded = !this.studyList.has(lower);
    if (isAdded) {
      this.studyList.add(lower);
    } else {
      this.studyList.delete(lower);
    }
    this.notifyUpdate();

    // Neon DB Asenkron Eşitleme
    if (AuthStore && AuthStore.user && AuthStore.user.id) {
      AuthStore.syncStudyListWord(lower, isAdded ? 'add' : 'remove');
    }
    return isAdded;
  },

  getDifficultWords() {
    // Filtrelerden bağımsız: tüm geçerli kelimeler arasından zorlu olanlar
    return this.getDistractorPool().filter(w => this.isDifficultWord(w));
  },

  // gameType: oyun kimliği (ör. 'hangman'); skill: isteğe bağlı beceri (WordProgress.SKILL_CAP)
  // İlk tanışma: hiç görülmemiş kelimeyi bilememek hata sayılmaz. İlerlemesi yazılır (az sonra yine sorulur) ama Zorlu listesine
  // girmez; ikinci karşılaşmadaki yanlış girer. Önce öğretip sonra soran yerler (ders, İkizler) { taught: true } gönderir.
  firstMiss: '',
  recordMistake(wordId, gameType = 'general', skill = '', { taught = false } = {}) {
    this.firstMiss = '';
    const words = this.getDistractorPool();
    const word = words.find(w => String(w.id) === String(wordId) || w.en.toLowerCase() === String(wordId).toLowerCase());
    if (word) {
      const p = WordProgress.get(word), first = !taught && !(p && p.seen) && !(word.wrongCount > 0);
      WordProgress.record(word, false, gameType, skill);
      if (first) { this.firstMiss = WordProgress.key(word); return; }
      word.wrongCount = (word.wrongCount || 0) + 1;
      this.notifyUpdate();
      if (AuthStore && AuthStore.user && AuthStore.user.id) {
        AuthStore.syncWrongWord(word.en, 'add');
        AuthStore.recordStatToBackend(gameType, 0, [word.en]);
      }
    }
  },

  // Zorlu listeden çıkış artık TEK şanslı doğruyla olmaz: şans payı yüksek oyunlar
  // (Doğru/Yanlış) ve Telaffuz zorlu kelimeyi çıkarmaz; diğer oyunlarda üst üste
  // 2 doğru cevap (WordProgress.streak) gerekir. "Bunu Öğrendim" butonu her zaman çıkarır.
  recordSuccess(wordId, gameType = 'general', skill = '') {
    const words = this.getDistractorPool();
    const word = words.find(w => String(w.id) === String(wordId) || w.en.toLowerCase() === String(wordId).toLowerCase());
    if (!word) return;
    WordProgress.record(word, true, gameType, skill);
    if (word.wrongCount > 0) {
      const s = WordProgress.skillFor(gameType, skill);
      const p = WordProgress.get(word);
      if (WordProgress.SKILL_CAP[s] > 0 && p && p.streak >= 2) {
        word.wrongCount = 0;
        this.notifyUpdate();
        if (AuthStore && AuthStore.user && AuthStore.user.id) {
          AuthStore.syncWrongWord(word.en, 'remove');
        }
      }
    }
  },

  clearMistakes(wordId) {
    const words = this.getDistractorPool();
    const word = words.find(w => String(w.id) === String(wordId) || w.en.toLowerCase() === String(wordId).toLowerCase());
    if (word) {
      word.wrongCount = 0;
      this.notifyUpdate();
      if (AuthStore && AuthStore.user && AuthStore.user.id) {
        AuthStore.syncWrongWord(word.en, 'remove');
      }
    }
  },

  // "Bunu Öğrendim" — kelimeyi Zorlu Kelimeler listesinden kalıcı olarak çıkarır
  // (yerel durum + ListSync kuyruğu + Neon PostgreSQL). Yalnızca zorlu kelimeler için çağrılır.
  learnHardWord(word) {
    if (!word || !word.en) return false;
    const en = String(word.en);
    const lower = en.toLowerCase();
    const target = this.getDistractorPool().find(
      w => String(w.id) === String(word.id) || String(w.en).toLowerCase() === lower
    );
    if (!target || !this.isDifficultWord(target)) return false;

    target.wrongCount = 0;

    this.notifyUpdate();
    if (AuthStore && AuthStore.user && AuthStore.user.id) {
      AuthStore.syncWrongWord(en, 'remove');
    }
    return true;
  },

  owner: null,   // bellekteki listenin sahibi (uid)

  notifyUpdate() {
    try {
      if (typeof updateHeaderBadges === 'function') {
        updateHeaderBadges();
      }
    } catch (err) {
      console.warn('Arayüz güncelleme uyarısı (kelime verisi korunuyor):', err);
    }
    if (typeof AuthStore !== 'undefined') AuthStore.renderWordState();
  }
};

// 3. AudioService - Web Speech API ve Web Audio API
// ============================================================================
// KELİME HAFIZA MOTORU (WordProgress) — kullanıcıya özel aralıklı tekrar
// ----------------------------------------------------------------------------
// Her kelimenin bir "yolculuğu" vardır (anahtar: english, küçük harf). YDS'ye göre:
//   0 Yeni · 1 Tanıdık 🥉 · 2 Biliyor 🥈 · 3 Bağlamda 🥇 · 4 Usta 🏆
// YDS'de yazma/telaffuz yoktur; en üst beceri kelimeyi CÜMLE İÇİNDE (bağlamda) tanımaktır.
// Kurallar:
//  * Oyun türü (beceri) bir kelimeyi en fazla belirli bir aşamaya taşıyabilir:
//      guess → ilerletmez · self (Kartlar "Biliyorum") → 1
//      recognition (EN→TR şık) → 2 · recall (TR→EN şık) → 2
//      context (YDS formatı: cümlede boşluk / çeviri / eş anlamlı) → 4
//  * Aynı gün içinde bir kelime en fazla 1 aşama atlar (farklı günlerde tekrar şartı);
//    yalnızca Yeni → Tanıdık geçişi aynı gün içinde serbesttir.
//  * Doğru cevap kelimeyi aşamasının aralığı kadar ileriye planlar (1/3/7/21 gün). Kelime
//    sorulan becerinin tavanındaysa zamanında yapılan her doğruda aralık ikiye katlanır (en fazla 120 gün).
//  * Yanlış cevap bir aşama düşürür (en az Tanıdık) ve kelimeyi 10 dakika sonra tekrar getirir.
// Hesaplama istemcide yapılır; kayıtlar toplu olarak POST /api/words {action:'progress'} ile
// kullanıcının kendi word_progress satırlarına yazılır. Kütüphane kelimeleri değişmez.
// ============================================================================
// "Yeni kelimeler seviyemden": oyunlarda YENİ kelimelerin çoğu kullanıcının Kolaydan Zora seviyesinden gelir.
//  * Yalnızca seviyesi bilinen kullanıcıda çalışır (Seviyemi Bul testini çözmüş ya da 2. seviyeye ulaşmış); yoksa anahtar gizlidir.
//  * Yalnızca SIRAYI etkiler: hiçbir kelime havuzdan çıkmaz; tekrar zamanı gelenler ve zorlular eskisi gibi gelir.
//  * Özel / Zorlu filtresi açıkken devre dışıdır: kullanıcı kelimelerini zaten kendi seçmiştir.
const LevelFocus = {
  MIX: { 0: 0.7, 1: 0.2, '-1': 0.1 },     // kendi seviyesi, bir üstü, bir altı
  level: 0,                               // 0 = bilinmiyor
  on: true,

  get _key() { return `level_focus_v1_${AuthStore.user ? AuthStore.user.id : 'guest'}`; },

  update(level, ready) {
    const n = Math.min(5, Math.max(1, Number(level) || 1));
    this.level = ready || n > 1 ? n : 0;
    if (AuthStore.user && AuthStore.wordState === 'hazir') OfflineCopy.note(AuthStore.user.id, [['level', { level: n, ready: !!ready }]]);
    try { this.on = localStorage.getItem(this._key) !== '0'; } catch (e) { this.on = true; }
    this.render();
  },

  set(on) {
    this.on = !!on;
    try { localStorage.setItem(this._key, this.on ? '1' : '0'); } catch (e) { /* yoksay */ }
    this.render();
  },

  reset() { this.level = 0; this.render(); },

  // Oyunların kullanacağı seviye; 0 ise eski düzen (bütün seviyelerden karışık)
  current() { return this.on && !WordStore.useOnlyStudyList && !WordStore.useOnlyDifficult ? this.level : 0; },

  // Seviyesi ölçülmemiş ve henüz az kelime görmüş kullanıcı: ilk kelimeler en kolaylardan gelsin.
  // Bu bir seviye bilgisi değildir (current() 0 kalır); 100 kelimeden sonra eski düzen sürer.
  NEWCOMER: 100,
  newcomer() { return !this.level && !WordStore.useOnlyStudyList && !WordStore.useOnlyDifficult && WordProgress.map.size < this.NEWCOMER; },

  render() {
    const box = document.getElementById('level-focus-box'), t = document.getElementById('level-focus-toggle'), b = document.getElementById('level-focus-badge');
    if (box) box.classList.toggle('hidden', !this.level);
    if (t) t.checked = this.on;
    if (b) b.textContent = `Seviye ${this.level || 1}`;
  },

  // Karışık listeyi seviyeye göre yeniden dizer. Yakın üç seviye MIX oranında çekilir; onlar bitince diğerleri en yakından başlar.
  arrange(list) {
    const L = this.current() || (this.newcomer() ? 1 : 0);
    if (!L) return list;
    const by = [1, 2, 3, 4, 5].map(n => list.filter(w => (Number(w.ydsLevel) || 1) === n));
    const near = Object.keys(this.MIX).map(d => ({ words: by[L + Number(d) - 1] || [], share: this.MIX[d], i: 0 }));
    const out = [];
    for (;;) {
      const open = near.filter(x => x.i < x.words.length);
      if (!open.length) break;
      let r = Math.random() * open.reduce((a, x) => a + x.share, 0), k = 0;
      while (k < open.length - 1 && (r -= open[k].share) > 0) k++;
      out.push(open[k].words[open[k].i++]);
    }
    [2, 3, 4].forEach(d => [L + d, L - d].forEach(n => { if (by[n - 1]) out.push(...by[n - 1]); }));
    return out;
  }
};

// Günlük yeni kelime hedefi: ayar ve bugün ilk kez görülen kelime sayısı bu cihazda, kullanıcıya özel durur.
//  * Sayaç yalnızca WordProgress.record içinde artar; sınır yalnızca WordProgress.order'da uygulanır.
//  * Özel / Zorlu filtresi açıkken sınır yoktur (kelimeyi kullanıcı seçmiştir), sayaç yine işler.
const DailyGoal = {
  OPTIONS: [10, 20, 30, 50, 0],   // 0 = sınırsız
  DEFAULT: 30,

  _uid() { return AuthStore && AuthStore.user ? AuthStore.user.id : null; },

  get goal() {
    try {
      const v = localStorage.getItem('daily_goal_v1_' + this._uid());
      if (v !== null && this.OPTIONS.includes(Number(v))) return Number(v);
    } catch (e) { /* depolama kapalı: varsayılan */ }
    return this.DEFAULT;
  },

  set(n) {
    if (!this._uid() || !this.OPTIONS.includes(n)) return;
    try { localStorage.setItem('daily_goal_v1_' + this._uid(), String(n)); } catch (e) { /* yoksay */ }
    this.render();
  },

  // Bugün ilk kez görülen kelime sayısı; kayıt yoksa, bozuksa ya da başka güne aitse 0
  count(now = Date.now()) {
    if (!this._uid()) return 0;
    try {
      const o = JSON.parse(localStorage.getItem('daily_new_v1_' + this._uid()) || 'null');
      return o && o.day === WordProgress.today(now) && o.count > 0 ? Math.floor(o.count) : 0;
    } catch (e) { return 0; }
  },

  add(now = Date.now()) {
    if (!this._uid()) return;
    try { localStorage.setItem('daily_new_v1_' + this._uid(), JSON.stringify({ day: WordProgress.today(now), count: this.count(now) + 1 })); } catch (e) { /* yoksay */ }
    this.render();
  },

  limited() { return this.goal > 0 && !WordStore.useOnlyStudyList && !WordStore.useOnlyDifficult; },
  left() { return this.limited() ? Math.max(0, this.goal - this.count()) : Infinity; },
  text() { return `Bugün ${this.count()}${this.goal ? '/' + this.goal : ''} yeni`; },

  render() {
    const el = document.getElementById('review-daily-line');
    if (el) el.textContent = this._uid() ? this.text() : '';
  }
};

// Gün gün çalışma (İstatistik bölümü): cevap, ilk kez görülen ve aşama atlayan kelime sayısı. Cihazda study_days_v1_<uid> =
// { mine: {gün: {answers, fresh, moved, sent}}, others: {gün: {…}} }. Sunucuya cihaz başına gider (en büyük değer kalır), cihazlar toplanır. Geçmiş tahmin edilmez.
const StudyDays = {
  key: (uid) => 'study_days_v1_' + uid,
  read(uid) {
    const o = LocalQueue.read(this.key(uid)), obj = (x) => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
    return { mine: obj(o.mine), others: obj(o.others) };
  },
  edit(uid, change) {
    const old = WordProgress.today(Date.now() - 35 * 86400000);
    LocalQueue.edit(this.key(uid), (o) => {
      Object.assign(o, this.read(uid));
      change(o);
      Object.keys(o.mine).forEach(d => { if (d < old) delete o.mine[d]; });
    });
  },
  device() {
    try {
      let id = localStorage.getItem('study_device_v1');
      if (!/^[a-z0-9]{6,16}$/.test(id || '')) { id = Array.from({ length: 12 }, () => Math.floor(Math.random() * 36).toString(36)).join(''); localStorage.setItem('study_device_v1', id); }
      return id;
    } catch (e) { return ''; }
  },
  add(uid, now, fresh, moved) {
    const day = WordProgress.today(now);
    this.edit(uid, (o) => {
      const d = o.mine[day] || (o.mine[day] = { answers: 0, fresh: 0, moved: 0, sent: 0 });
      d.answers++; if (fresh) d.fresh++; if (moved) d.moved++;
    });
  },
  pending(uid) {
    const device = this.device();
    return !device ? [] : Object.entries(this.read(uid).mine).filter(([, d]) => d.answers > (d.sent || 0)).slice(-10)
      .map(([day, d]) => ({ day, device, answers: d.answers, fresh: d.fresh, moved: d.moved }));
  },
  sent(uid, list) { if (list.length) this.edit(uid, (o) => list.forEach(x => { if (o.mine[x.day]) o.mine[x.day].sent = Math.max(o.mine[x.day].sent || 0, x.answers); })); },
  // Sunucudaki satırlar: bu cihazınki yalnızca büyükse alınır, öbür cihazlar toplanır. null = okunamadı, eldeki kalır.
  load(uid, rows) {
    if (!uid || !Array.isArray(rows)) return;
    const me = this.device();
    this.edit(uid, (o) => {
      o.others = {};
      rows.forEach(r => {
        const n = { answers: Number(r.answers) || 0, fresh: Number(r.fresh) || 0, moved: Number(r.moved) || 0 };
        if (r.device === me) { if (!o.mine[r.day] || o.mine[r.day].answers < n.answers) o.mine[r.day] = { ...n, sent: n.answers }; return; }
        const d = o.others[r.day] || (o.others[r.day] = { answers: 0, fresh: 0, moved: 0 });
        d.answers += n.answers; d.fresh += n.fresh; d.moved += n.moved;
      });
    });
  },
  // Son 7 gün, bugün en sonda (yerel gün)
  week(uid, now = Date.now()) {
    const { mine, others } = this.read(uid), d = new Date(now);
    return [6, 5, 4, 3, 2, 1, 0].map(i => {
      const day = WordProgress.today(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i, 12).getTime()), a = mine[day] || {}, b = others[day] || {};
      return { day, answers: (a.answers || 0) + (b.answers || 0), fresh: (a.fresh || 0) + (b.fresh || 0), moved: (a.moved || 0) + (b.moved || 0) };
    });
  }
};

// Karıştırılan kelime çiftleri: şıklı bir soruda doğru kelime yerine seçilen kelime. Yalnızca bu cihazda,
// kullanıcıya özel durur; çiftin yönü yoktur. { '["a","b"]': { n: kaç kez, at: son zaman } }
const Confused = {
  MAX: 200,
  SHOW_AT: 2,   // bir kez yanlış basmak karıştırmak sayılmaz

  _key() { return AuthStore && AuthStore.user ? 'confused_v1_' + AuthStore.user.id : ''; },

  _read() {
    try {
      const o = JSON.parse(localStorage.getItem(this._key()) || '{}');
      return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    } catch (e) { return {}; }
  },

  add(asked, chosen, now = Date.now()) {
    const a = WordProgress.key(asked), b = WordProgress.key(chosen);
    if (!this._key() || !a || !b || a === b || WordStore.firstMiss === a) return;   // ilk tanışmadaki tahmin karıştırma sayılmaz
    const o = this._read(), id = JSON.stringify([a, b].sort());
    o[id] = { n: (Number(o[id] && o[id].n) || 0) + 1, at: now };
    // Dolunca en az karıştırılan, eşitlikte en eski atılır (yeni eklenen kalır)
    const others = Object.keys(o).filter(k => k !== id)
      .sort((x, y) => ((o[x] && o[x].n) || 0) - ((o[y] && o[y].n) || 0) || ((o[x] && o[x].at) || 0) - ((o[y] && o[y].at) || 0));
    others.slice(0, Math.max(0, others.length + 1 - this.MAX)).forEach(k => delete o[k]);
    try { localStorage.setItem(this._key(), JSON.stringify(o)); } catch (e) { /* depolama dolu/kapalı: kayıt atlanır */ }
  },

  // İkizler Köprüsü'nde ikisi de ilk seferde ayırt edildi: karıştırma sayısı bir azalır
  ease(x, y) {
    const o = this._read(), id = JSON.stringify([WordProgress.key(x), WordProgress.key(y)].sort());
    if (!this._key() || !o[id]) return;
    if (o[id].n > 1) o[id].n--; else delete o[id];
    try { localStorage.setItem(this._key(), JSON.stringify(o)); } catch (e) { /* yoksay */ }
  },

  // Bu kelimeyle en çok karıştırılan, kullanıcının hâlâ görebildiği kelime (yoksa null)
  partner(word) {
    const k = WordProgress.key(word);
    const found = [];
    Object.entries(this._read()).forEach(([id, v]) => {
      if (!v || !(v.n >= this.SHOW_AT)) return;
      let pair;
      try { pair = JSON.parse(id); } catch (e) { return; }
      if (Array.isArray(pair) && pair.includes(k)) found.push({ other: pair[0] === k ? pair[1] : pair[0], n: v.n, at: v.at || 0 });
    });
    if (!found.length) return null;
    const byKey = new Map(WordStore.getDistractorPool().map(w => [WordProgress.key(w), w]));
    const best = found.sort((x, y) => y.n - x.n || y.at - x.at).find(f => byKey.has(f.other));
    return best ? byKey.get(best.other) : null;
  }
};

const WordProgress = {
  STAGE_NAMES: ['Yeni', 'Tanıdık', 'Biliyor', 'Bağlamda', 'Usta'],
  STAGE_COLORS: ['#475569', '#b45309', '#94a3b8', '#eab308', '#a855f7'],
  STAGE_ICONS: ['⚪', '🥉', '🥈', '🥇', '🏆'],
  INTERVALS: [0, 1, 3, 7, 21],          // gün (aşama başına)
  MAX_INTERVAL: 120,
  RELEARN_MS: 10 * 60 * 1000,           // yanlış → 10 dk sonra tekrar
  RECENT_MS: 30 * 60 * 1000,            // son 30 dk görülen, zamanı gelmedikçe tekrar sorulmaz
  NEW_PER_SESSION_RATIO: 0.4,           // oturumda yeni kelime payı (tekrarlar önce)
  BACKLOG_LIMIT: 50,                    // geciken tekrar bunu aşınca
  BACKLOG_NEW_RATIO: 0.1,               // yeni kelime payı buna iner
  SKILL_CAP: { guess: 0, practice: 0, self: 1, recognition: 2, recall: 2, context: 4 },
  GAME_SKILL: {
    'flashcards': 'self',
    'difficult-words': 'self',
    'multiple-choice': 'recognition',  // TR→EN sorularda oyun 'recall' gönderir
    'review-center': 'recognition',    // soru başına 'recognition' / 'recall'
    'matching': 'recognition',
    'fill-blanks': 'recall',           // cümle içinde ipucusuz soruda oyun 'context' gönderir
    'word-bomb': 'recognition',
    'time-attack': 'recognition',      // Türkçe→İngilizce sorularda 'recall'
    'night-courier': 'recognition',    // Zamana Karşı · Gece Kuryesi (TR→EN'de 'recall')
    'word-arena': 'recognition',
    'word-wheel': 'recall',            // harflerden kurma; ipuçlu bulunan 'practice'
    'twin-bridge': 'self',             // iki şık: şans yüksek, en çok "Tanıdık"
    'lessons': 'recognition'           // cümle ve TR→EN sorularda 'recall'
  },

  map: new Map(),
  dirty: new Map(),        // gönderilmeyi bekleyenler: kelime → { rec, base, bad }
  sending: new Map(),      // şu an yolda olanlar
  busy: false,
  loadedAt: 0,
  REFRESH_MS: 10 * 60000,
  flushTimer: null,

  key(word) {
    return String((word && (word.en != null ? word.en : word.english)) || '').trim().toLowerCase();
  },

  today(ts = Date.now()) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  get(word) {
    return this.map.get(this.key(word)) || null;
  },

  stageOf(word) {
    const p = this.get(word);
    return p ? p.stage : 0;
  },

  _clean(v) {
    return {
      stage: Math.min(4, Math.max(0, Number(v.stage) || 0)),
      interval: Number(v.interval) || 0,
      due: Number(v.due) || 0,
      streak: Number(v.streak) || 0,
      lapses: Number(v.lapses) || 0,
      correct: Number(v.correct) || 0,
      wrong: Number(v.wrong) || 0,
      seen: Number(v.seen) || 0,
      advDay: String(v.advDay || '')
    };
  },

  // Sunucudaki ilerleme + bu cihazda henüz gönderilememiş kayıtlar.
  // obj null ise sunucu ilerlemeyi okuyamamıştır: eldeki korunur, birazdan yeniden istenir.
  load(obj, { offline = false } = {}) {
    const uid = this._uid(), old = this.map;
    if (obj && typeof obj === 'object') {
      this.map = new Map();
      Object.entries(obj).forEach(([k, v]) => { if (k && v) this.map.set(k, this._clean(v)); });
      // İstek yoldayken verilen cevaplar geri gitmesin
      old.forEach((p, k) => { const srv = this.map.get(k); if (!srv || p.seen > srv.seen) this.map.set(k, p); });
      this.loadedAt = offline ? 0 : Date.now();   // cihaz kopyası taze sayılmaz
    } else {
      this.loadedAt = 0;
      setTimeout(() => this.refresh(), 15000);
    }
    if (!uid) return;
    const sent = [];
    Object.entries(LocalQueue.read('progress_pending_v1_' + uid)).forEach(([k, q]) => {
      if (!q || !q.rec || !(q.rec.seen > 0)) { sent.push(k); return; }
      const srv = this.map.get(k);
      if (this.dirty.has(k) || this.sending.has(k)) return;
      if (obj && obj[k] && Number(obj[k].seen) === q.rec.seen) { sent.push(k); return; }   // ulaşmış, yanıtı kaybolmuş
      const rec = this._clean(q.rec);
      this.dirty.set(k, { rec: { ...rec }, base: Number(q.base) || 0, bad: !!q.bad });
      if (!srv || srv.seen <= rec.seen) this.map.set(k, rec);
    });
    if (sent.length) this._stash(uid, o => sent.forEach(k => delete o[k]));
    if (this.dirty.size || StudyDays.pending(uid).length) this.scheduleFlush(300);
  },

  // Sunucu ilerlemeyi okuyamadıysa cihaz kopyasındaki (sunucunun onayladığı) kayıtlarla boşluk doldurulur
  seed(obj) {
    Object.entries(obj || {}).forEach(([k, v]) => {
      const p = this.map.get(k);
      if (k && v && (!p || p.seen < v.seen)) this.map.set(k, this._clean(v));
    });
  },

  // Yalnızca belleği boşaltır; gönderilememiş kayıtlar o kullanıcının cihaz kuyruğunda kalır
  reset() {
    this.map = new Map();
    this.dirty.clear();
    this.sending.clear();
    this.busy = false;
    this.loadedAt = 0;
    clearTimeout(this.flushTimer);
    LevelFocus.reset();
  },

  _blank() {
    return { stage: 0, interval: 0, due: 0, streak: 0, lapses: 0, correct: 0, wrong: 0, seen: 0, advDay: '' };
  },

  skillFor(gameType, skillOverride) {
    if (skillOverride && this.SKILL_CAP[skillOverride] !== undefined) return skillOverride;
    return this.GAME_SKILL[gameType] || 'recognition';
  },

  // Bir cevabı kelimenin yolculuğuna işler. Dönen değer: { stage, advanced, dropped }
  record(word, correct, gameType, skillOverride, now = Date.now()) {
    const k = this.key(word);
    if (!k) return null;
    const skill = this.skillFor(gameType, skillOverride);
    const cap = this.SKILL_CAP[skill];
    const p = this.map.get(k) || this._blank();
    const before = p.stage;
    const queued = this.dirty.get(k) || this.sending.get(k);
    const base = queued ? queued.base : p.seen;
    const bad = !!(queued && queued.bad) || (!correct && (cap > 0 || skill === 'guess'));
    const first = !p.seen;
    if (first) DailyGoal.add(now);      // ilk kez görülen kelime: günlük hedefe sayılır
    p.seen = Math.max(now, p.seen + 1);   // her kayıt öncekinden yeni olmalı (kuyruk ve çakışma buna bakar)
    let advanced = false;
    let dropped = false;

    if (correct) {
      p.correct++;
      if (cap > 0) {
        p.streak++;
        const today = this.today(now);
        const canAdvance = p.stage < cap && (p.stage === 0 || p.advDay !== today);
        if (canAdvance) {
          p.stage++;
          p.advDay = today;
          p.interval = this.INTERVALS[p.stage];
          advanced = true;
        } else if (cap >= 2 && p.stage >= cap && p.due > 0 && p.due <= now && p.advDay !== today) {
          // Bu becerinin tavanındaki kelime: zamanında yapılan her doğru aralığı ikiye katlar
          // (yoksa "Biliyor" kelimeler sonsuza dek 3 günde bir sorulur ve tekrar yükü birikir)
          p.interval = Math.min(this.MAX_INTERVAL, Math.max(this.INTERVALS[p.stage], p.interval * 2));
        } else if (!p.interval) {
          p.interval = this.INTERVALS[Math.max(1, p.stage)];
        }
        p.due = now + p.interval * 86400000;
      }
      // guess/practice: yalnızca "görüldü" işaretlenir, plan değişmez
    } else {
      p.wrong++;
      if (cap > 0 || skill === 'guess') {
        p.streak = 0;
        if (p.stage > 0) {
          p.lapses++;
          p.stage = Math.max(1, p.stage - 1);
          dropped = p.stage < before;
          // Düşüş aynı gün hemen geri alınamasın: yeniden yükselmek için başka bir gün gerekir
          p.advDay = this.today(now);
        }
        p.interval = this.INTERVALS[p.stage] || 0;
        p.due = now + this.RELEARN_MS;
      }
    }

    this.map.set(k, p);
    const entry = { rec: { ...p }, base, bad };
    this.dirty.set(k, entry);
    if (this._uid()) { this._stash(this._uid(), o => { o[k] = entry; }); StudyDays.add(this._uid(), now, first, advanced && !first); }
    this.scheduleFlush();
    return { stage: p.stage, advanced, dropped };
  },

  // İnatçı: defalarca unutulmuş, henüz oturmamış kelime (üst üste 3 doğruyla ya da "Bağlamda" aşamasıyla çıkar)
  isStubborn(p) {
    return !!p && p.lapses >= 4 && p.stage < 3 && p.streak < 3;
  },

  // Çok birikmiş tekrar borç gibi görünmesin: sınırı aşınca tam sayı yazılmaz
  dueText(n) { return n > this.BACKLOG_LIMIT ? `${this.BACKLOG_LIMIT}+` : Number(n).toLocaleString('tr-TR'); },

  isDue(p, now = Date.now()) {
    return !!p && p.seen > 0 && p.due > 0 && p.due <= now;
  },

  // Aktif havuz için özet: zamanı gelen tekrar, yeni, aşama dağılımı
  summary(pool, now = Date.now()) {
    const stages = [0, 0, 0, 0, 0];
    let due = 0;
    let fresh = 0;
    const seen = new Set();   // aynı İngilizce kelimenin iki kaydı tek kelime sayılır
    (pool || []).forEach(w => {
      const k = this.key(w);
      if (seen.has(k)) return;
      seen.add(k);
      const p = this.get(w);
      if (!p || !p.seen) { fresh++; stages[0]++; return; }
      stages[p.stage]++;
      if (this.isDue(p, now)) due++;
    });
    return { due, fresh, stages, total: seen.size };
  },

  // 7 günlük tekrar görünümü: bugün (gecikenler dahil) + sonraki 6 gün, yerel güne göre. pool'da aynı kelime bir kez olmalı.
  week(pool, now = Date.now()) {
    const d = new Date(now);
    const ends = [1, 2, 3, 4, 5, 6, 7].map(i => new Date(d.getFullYear(), d.getMonth(), d.getDate() + i).getTime());   // gün sonları (gece yarısı)
    const counts = [0, 0, 0, 0, 0, 0, 0];
    pool.forEach(w => {   // havuzda aynı İngilizce kelime bir kez
      const p = this.get(w);
      if (!p || !p.seen || !(p.due > 0)) return;
      const i = ends.findIndex(end => p.due < end);
      if (i >= 0) counts[i]++;
    });
    return counts;
  },

  // Oyunlar için kelime sırası: önce zamanı gelen tekrarlar (en çok geciken önce),
  // sonra yeni kelimeler ve beceriye uygun aşamadaki kelimeler; son 30 dk'da görülenler
  // (zamanı gelmedikçe) en sona atılır. "Sadece Zorlu" açıkken zorlu kelimeler öne alınır.
  // size = turda gerçekten sorulacak yaklaşık kelime sayısı; paylar bunun üzerinden hesaplanır.
  // Dönen sıra: ilk size kelime (tur karışımı) → kalan görülmüş kelimeler → günlük hedefi aşan yeniler.
  order(pool, { gameType = '', skill = '', limit = 20, size = 0 } = {}) {
    const arr = Array.isArray(pool) ? pool.filter(Boolean) : [];
    if (arr.length === 0) return [];
    const now = Date.now();
    const s = this.skillFor(gameType, skill);
    const cap = this.SKILL_CAP[s];
    const due = [], fit = [], rest = [], recent = [];
    let fresh = [];
    shuffleArray(arr).forEach(w => {
      const p = this.get(w);
      if (!p || !p.seen) { fresh.push(w); return; }
      if (this.isDue(p, now)) { due.push(w); return; }
      if (now - p.seen < this.RECENT_MS) { recent.push(w); return; }
      // Beceriye uygun: bu oyunun ilerletebileceği aşamadaki kelimeler
      if (cap > 0 && p.stage < cap && p.stage >= Math.max(1, Math.min(2, cap - 1))) fit.push(w);
      else rest.push(w);
    });
    fresh = LevelFocus.arrange(fresh);
    due.sort((a, b) => this.get(a).due - this.get(b).due);
    rest.sort((a, b) => this.get(a).seen - this.get(b).seen); // en uzun süredir görülmeyen önce

    const n = Math.min(limit, arr.length);
    const head = Math.min(size > 0 ? size : Math.min(limit, 50), n);
    const filtered = WordStore.useOnlyStudyList || WordStore.useOnlyDifficult;
    const ratio = !filtered && due.length > this.BACKLOG_LIMIT ? this.BACKLOG_NEW_RATIO : this.NEW_PER_SESSION_RATIO;
    let allowed = DailyGoal.left();   // bu turda verilebilecek yeni (sınır yoksa Infinity)
    const out = [];
    const take = (list, max) => { while (out.length < max && list.length) out.push(list.shift()); };
    const takeNew = (k) => {
      const got = fresh.splice(0, Math.max(0, Math.min(k, allowed, head - out.length)));
      allowed -= got.length;
      out.push(...got);
    };
    // Tekrarlar en fazla oturumun %60'ı; kalan yer yeni + uygun kelimelere
    take(due, Math.ceil(head * 0.6));
    takeNew(Math.max(1, Math.round(head * ratio)));
    take(fit, head);
    take(due, head);
    takeNew(head);      // boş kalan yer: hedeften kalan kadar yeni
    take(rest, head);
    take(recent, head);
    const mixed = shuffleArray(out);
    // Turun devamı: önce görülmüş kelimeler, en sonda hedefi aşan yeniler (görülmüş kelime bitmeden gelmez)
    const room = () => n - mixed.length;
    mixed.push(...shuffleArray([...due, ...fit, ...rest].slice(0, room())));
    mixed.push(...shuffleArray(recent.slice(0, room())));
    mixed.push(...fresh.slice(0, room()));
    if (WordStore.useOnlyDifficult) {
      return [...mixed.filter(w => (w.wrongCount || 0) > 0), ...mixed.filter(w => !((w.wrongCount || 0) > 0))];
    }
    return mixed;
  },

  scheduleFlush(delay = 2500) {
    clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => this.flush(), delay);
  },

  // --- Bekleyen kayıtların cihazdaki kopyası (kullanıcıya özel) ------------------
  // Her cevap önce buraya yazılır, sunucu onaylayınca silinir: bağlantı kopsa ya da sekme kapansa da kaybolmaz.
  // { kelime: { rec, base, bad } } — base: cevaptan önce bildiğimiz sunucu kaydının "seen" değeri (çakışma tespiti),
  // bad: o kayıttan beri yanlış yapıldı mı.
  _uid() { return AuthStore && AuthStore.user && AuthStore.user.token ? AuthStore.user.id : null; },
  _stash(uid, change) { return LocalQueue.edit('progress_pending_v1_' + uid, change); },

  async flush(keepalive = false) {
    clearTimeout(this.flushTimer);
    const uid = this._uid();
    const days = uid ? StudyDays.pending(uid) : [];
    if (!uid || (this.dirty.size === 0 && !days.length) || (this.busy && !keepalive)) return;
    const batch = Array.from(this.dirty).slice(0, keepalive ? 150 : 300);
    batch.forEach(([k, q]) => { this.dirty.delete(k); this.sending.set(k, q); });
    if (!keepalive) this.busy = true;
    let data = null;
    try {
      const resp = await apiFetch('/api/words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'progress', items: batch.map(([k, q]) => ({ word: k, ...q.rec, base: q.base, bad: q.bad })), days }),
        keepalive,
        signal: requestTimeout()
      });
      if (resp.ok) data = await resp.json().catch(() => ({}));
    } catch (e) { /* aşağıda yeniden sıraya alınır */ }
    if (!keepalive) this.busy = false;
    if (data && data.days_saved) StudyDays.sent(uid, days);
    // Onaylanan kayıtlar cihaz kopyasına da işlenir (yalnızca değişenler yazılır)
    if (data && this._uid() === uid) {
      const changed = new Map((data.merged || []).map(m => [m.word, m]));
      OfflineCopy.note(uid, batch.map(([k, q]) => ['p:' + k, { rec: changed.has(k) ? this._clean(changed.get(k)) : q.rec }]));
    }
    if (data) this._stash(uid, o => batch.forEach(([k, q]) => { if (o[k] && o[k].rec.seen <= q.rec.seen) delete o[k]; }));
    // Bu arada oturum kapandı/değiştiyse belleğe dokunma: kayıtlar o kullanıcının cihaz kuyruğunda durur
    if (this._uid() !== uid) return;
    const merged = new Map(((data && data.merged) || []).map(m => [m.word, m]));
    batch.forEach(([k, q]) => {
      if (this.sending.get(k) === q) this.sending.delete(k);
      const newer = this.dirty.get(k);
      if (data) {
        if (newer) { newer.base = q.rec.seen; this._stash(uid, o => { if (o[k]) o[k].base = newer.base; }); }
        else if (merged.has(k)) this.map.set(k, this._clean(merged.get(k)));   // başka cihazla birleştirildi
      } else if (!newer) this.dirty.set(k, q);
    });
    if (this.dirty.size > 0 && !keepalive) this.scheduleFlush(data ? 500 : 15000);
  },

  // Uygulama uzun süre açık kaldıysa başka cihazdaki ilerlemeyi al (kelimeler yeniden indirilmez)
  async refresh() {
    const uid = this._uid();
    if (!uid || this.refreshing || Date.now() - this.loadedAt < this.REFRESH_MS) return;
    this.refreshing = true;
    const since = Date.now();
    try {
      const resp = await apiFetch('/api/words?progress=1', { signal: requestTimeout() });
      const data = resp.ok ? await resp.json() : null;
      if (data && data.progress && this._uid() === uid) {
        this.load(data.progress);
        StudyDays.load(uid, data.days);
        OfflineCopy.saveProgress(uid, data.progress, since);
        updateHeaderBadges();
      }
    } catch (e) { /* bağlantı yok: sonraki görünür olmada yeniden denenir */ }
    this.refreshing = false;
  }
};

// Yanıt gelmeyen istek kuyruğu kilitlemesin
function requestTimeout(ms = 20000) {
  return typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined;
}

// localStorage'da { anahtar: değer } nesnesi. Oku-değiştir-yaz: iki sekme birbirinin kaydını silmesin.
const LocalQueue = {
  read(key) {
    try { const o = JSON.parse(localStorage.getItem(key) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; }
  },
  edit(key, change) {
    const o = this.read(key);
    change(o);
    try { if (Object.keys(o).length) localStorage.setItem(key, JSON.stringify(o)); else localStorage.removeItem(key); } catch (e) { /* depolama dolu/kapalı: bellekteki kuyruk çalışır */ }
    return o;
  }
};

// İnternetsiz açılış için kullanıcıya özel cihaz kopyası (IndexedDB; kelime listesi localStorage'a sığmaz).
// Yalnızca SUNUCUNUN bildiği veriyi tutar; gönderilmemiş cevap/işaretler kendi kuyruklarında durur ve açılışta üstüne uygulanır.
//   kopya[uid]  : ham kelime listesi, zorlu/yıldızlı listeler, seviye
//   harita[uid] : son çekilen ilerleme haritası
//   ek[uid, ad] : sonradan sunucunun onayladığı tekil değişiklikler ('p:kelime', 'study:kelime', 'wrong:kelime', 'level')
// IndexedDB yoksa ya da hata verirse sessizce devre dışı kalır. İşlemler çağrıldıkları sırayla çalışır.
const OfflineCopy = {
  NAME: 'wordplay_offline_v1',
  db: null,
  chain: Promise.resolve(),

  _open() {
    if (!this.db) this.db = new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), 3000);   // bazı tarayıcılarda açılış yanıtsız kalabiliyor
      const done = (db) => { clearTimeout(timer); resolve(db); };
      try {
        const req = indexedDB.open(this.NAME, 1);
        req.onupgradeneeded = () => ['kopya', 'harita', 'ek'].forEach(n => req.result.createObjectStore(n));
        req.onsuccess = () => { req.result.onversionchange = () => { req.result.close(); this.db = null; }; done(req.result); };
        req.onerror = () => done(null);
      } catch (e) { done(null); }
    });
    return this.db;
  },

  _run(mode, body) {
    const job = this.chain.then(() => this._open()).then(db => db && new Promise((resolve) => {
      const tx = db.transaction(['kopya', 'harita', 'ek'], mode), out = {};
      tx.oncomplete = () => resolve(out);
      tx.onerror = tx.onabort = () => resolve(null);
      body(tx, out);
    })).catch(() => null);
    this.chain = job;
    return job;
  },

  // Yazma anında oturum hâlâ bu kullanıcının mı? (çıkıştan ya da başka sekmedeki çıkıştan sonra kopya geri gelmesin)
  _alive(uid) {
    try { return String(JSON.parse(localStorage.getItem(AuthStore.USER_STORAGE_KEY)).id) === String(uid); } catch (e) { return false; }
  },

  _range(uid) { return IDBKeyRange.bound([String(uid)], [String(uid), []]); },

  // "since"ten eski ekler artık ana kopyanın içinde
  _prune(tx, uid, match, since) {
    const req = tx.objectStore('ek').openCursor(this._range(uid));
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return;
      if (match(c.key[1]) && c.value.at < since) c.delete();
      c.continue();
    };
  },

  save(uid, copy, progress, since) {
    return this._run('readwrite', (tx) => {
      if (!this._alive(uid)) return;
      tx.objectStore('kopya').put(copy, String(uid));
      if (progress) tx.objectStore('harita').put(progress, String(uid));
      this._prune(tx, uid, k => progress || !k.startsWith('p:'), since);
    });
  },

  saveProgress(uid, progress, since) {
    return this._run('readwrite', (tx) => {
      if (!this._alive(uid)) return;
      tx.objectStore('harita').put(progress, String(uid));
      this._prune(tx, uid, k => k.startsWith('p:'), since);
    });
  },

  note(uid, entries) {
    if (!uid || !entries.length) return Promise.resolve();
    return this._run('readwrite', (tx) => {
      if (!this._alive(uid)) return;
      entries.forEach(([k, v]) => tx.objectStore('ek').put({ ...v, at: Date.now() }, [String(uid), k]));
    });
  },

  // { words, wrong, study, progress, level, ready } ya da null (kopya yok)
  async read(uid) {
    const out = await this._run('readonly', (tx, o) => {
      const get = (store, name) => { const r = tx.objectStore(store).get(String(uid)); r.onsuccess = () => { o[name] = r.result; }; };
      get('kopya', 'copy');
      get('harita', 'progress');
      o.extra = [];
      const req = tx.objectStore('ek').openCursor(this._range(uid));
      req.onsuccess = () => { const c = req.result; if (c) { o.extra.push([c.key[1], c.value]); c.continue(); } };
    });
    if (!out || !out.copy || !Array.isArray(out.copy.words)) return null;
    const c = out.copy, progress = { ...(out.progress || {}) };
    const lists = { wrong: new Set(c.wrong || []), study: new Set(c.study || []) };
    let level = c.level, ready = c.ready;
    out.extra.forEach(([k, v]) => {
      const i = k.indexOf(':'), kind = k.slice(0, i), word = k.slice(i + 1);
      if (kind === 'p') { if (v.rec && (!progress[word] || v.rec.seen >= progress[word].seen)) progress[word] = v.rec; }
      else if (lists[kind]) { if (v.on) lists[kind].add(word); else lists[kind].delete(word); }
      else if (k === 'level') { level = v.level; ready = v.ready; }
    });
    return { words: c.words, wrong: [...lists.wrong], study: [...lists.study], progress, level, ready };
  },

  remove(uid) {
    if (!uid) return Promise.resolve();
    return this._run('readwrite', (tx) => {
      tx.objectStore('kopya').delete(String(uid));
      tx.objectStore('harita').delete(String(uid));
      tx.objectStore('ek').delete(this._range(uid));
    });
  }
};

// Yıldız (study) ve zorlu (wrong) işaretlerinin gönderim kuyruğu. Kelime başına SON işlem geçerlidir;
// sunucu onaylayana kadar cihazda durur, sırayla gönderilir.
const ListSync = {
  URL: { study: { add: '/api/study-list/add', remove: '/api/study-list/remove' }, wrong: { add: '/api/words/wrong', remove: '/api/statistics/remove-wrong' } },
  mem: {},          // depolama kapalıysa yedek
  running: null,
  timer: null,

  _key(uid) { return 'list_pending_v1_' + uid; },
  recent: new Map(),   // bu oturumda onaylanan işlemler: yoldaki (eski) liste yanıtı bunları geri almasın
  applyRecent(uid, kind, since, change) {
    const prefix = uid + '|' + kind + ':';
    this.recent.forEach((v, k) => { if (v.at >= since && k.startsWith(prefix)) change(k.slice(prefix.length), v.on); });
  },

  done: new Set(),  // gönderilmiş işlemler: cihazdan silinemezse (depolama hatası) yeniden gönderilmesin
  pending(uid = WordProgress._uid()) {
    if (!uid) return {};
    const all = { ...LocalQueue.read(this._key(uid)), ...(this.mem[uid] || {}) };
    Object.keys(all).forEach(k => { if (!all[k] || this.done.has(all[k].t)) delete all[k]; });
    return all;
  },

  put(kind, word, op) {
    const uid = WordProgress._uid(), w = String(word || '').trim().toLowerCase();
    if (!uid || !w) return;
    const item = { op, t: Date.now() + Math.random() };
    (this.mem[uid] = this.mem[uid] || {})[kind + ':' + w] = item;
    LocalQueue.edit(this._key(uid), o => { o[kind + ':' + w] = item; });
    this.flush();
  },

  flush() {
    if (!this.running) this.running = this._run().finally(() => { this.running = null; });
    return this.running;
  },

  async _run() {
    clearTimeout(this.timer);
    const uid = WordProgress._uid();
    for (;;) {
      if (!uid || WordProgress._uid() !== uid) return;
      const next = Object.entries(this.pending(uid))[0];
      if (!next) return;
      const [k, item] = next, i = k.indexOf(':'), url = (this.URL[k.slice(0, i)] || {})[item.op], word = k.slice(i + 1);
      let done = !url;
      if (url) {
        try {
          const resp = await apiFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, signal: requestTimeout(),
            body: JSON.stringify({ word, english: word, action: item.op }) });
          if (resp.ok) {
            this.recent.set(uid + '|' + k, { on: item.op === 'add', at: Date.now() });
            OfflineCopy.note(uid, [[k, { on: item.op === 'add' }]]);
          }
          done = resp.ok || resp.status === 400;   // 400: geçersiz kayıt, tekrar denemek anlamsız
        } catch (e) { /* bağlantı yok */ }
      }
      if (!done) { this.timer = setTimeout(() => this.flush(), 15000); return; }
      const drop = o => { if (o && o[k] && o[k].t === item.t) delete o[k]; };
      this.done.add(item.t);
      drop(this.mem[uid]);
      LocalQueue.edit(this._key(uid), drop);
    }
  },

  // Sunucudan gelen listelerin üstüne henüz gönderilememiş işlemleri uygula
  apply(kind, change) {
    Object.entries(this.pending()).forEach(([k, item]) => { if (k.startsWith(kind + ':')) change(k.slice(kind.length + 1), item.op === 'add'); });
  }
};

// Kolaydan Zora'nın gönderilmeyi bekleyen ders ve seviye sonuçları (cihazda, kullanıcıya özel, sırayla).
// Açılışta, bağlantı dönünce ve ders ekranlarında gönderilir; aynı anda tek gönderim çalışır (çift çağrı kayıt düşürmesin).
const LessonQueue = {
  _job: null, _jobUid: null, _last: null,
  key: (uid) => `lesson_pending_v1_${uid}`,
  list(uid) { try { const a = JSON.parse(localStorage.getItem(this.key(uid)) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } },
  _save(uid, a) { try { if (a.length) localStorage.setItem(this.key(uid), JSON.stringify(a.slice(-20))); else localStorage.removeItem(this.key(uid)); } catch (e) { /* yoksay */ } },
  push(uid, item) { this._last = null; this._save(uid, [...this.list(uid), item]); },

  // Sırada bekleyen, sunucunun henüz bilmediği seviye (yoksa 0)
  level(uid) { const a = this.list(uid).filter(x => x && x.action === 'set_level'); return a.length ? Number(a[a.length - 1].level_number) || 0 : 0; },

  // Sıra boşsa ve son gönderim başarılıysa onun yanıtı
  sentAlready(uid) { return !this.list(uid).length && this._last && this._last.uid === uid ? this._last.data : null; },

  // Hepsi giderse son yanıtı, gitmezse (ya da sıra boşsa) null döndürür
  async send(uid) {
    while (this._job) {
      const same = this._jobUid === uid, res = await this._job;
      if (same && (res || this.list(uid).length === 0)) return res;
      if (same) return null;                 // az önce denendi, bağlantı yok
    }
    if (!uid || !this.list(uid).length) return null;
    this._jobUid = uid;
    this._job = this._run(uid);
    try { return await this._job; } finally { this._job = null; }
  },

  async _run(uid) {
    let last = null;
    for (let list = this.list(uid); list.length; list = this.list(uid)) {
      if (!AuthStore.user || AuthStore.user.id !== uid) return null;      // yalnızca sahibinin oturumunda
      try {
        const resp = await apiFetch('/api/lessons', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(list[0]), signal: requestTimeout(20000) });
        if (resp.status !== 400) {      // 400: sunucunun hiç kabul etmeyeceği kayıt; sırayı tıkamasın diye atlanır
          const data = resp.ok ? await resp.json() : null;
          if (!data || data.success !== true) return null;
          last = data;
        }
      } catch (e) { return null; }
      this._save(uid, this.list(uid).slice(1));
    }
    if (last) this._last = { uid, data: last };
    return last;
  }
};

// Sayfa gizlenirken/kapatılırken bekleyenleri gönder; geri gelince ve bağlantı dönünce yeniden dene
if (typeof document !== 'undefined') {
  window.addEventListener('pagehide', () => { clearTimeout(AuthStore._retryTimer); AuthStore._retryTimer = null; });
  window.addEventListener('pageshow', () => AuthStore._watch());
  const resumeSync = () => { WordProgress.flush(); ListSync.flush(); if (AuthStore.user) LessonQueue.send(AuthStore.user.id); WordProgress.refresh(); AuthStore.reconnect(); DailyGoal.render(); };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') WordProgress.flush(true);
    else resumeSync();
  });
  window.addEventListener('online', resumeSync);
  window.addEventListener('focus', resumeSync);
}

const AudioService = {
  sfxEnabled: true,
  audioCtx: null,

  init() {
    const initAudio = () => {
      if (!this.audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          this.audioCtx = new AudioContextClass();
        }
      }
      document.removeEventListener('click', initAudio);
      document.removeEventListener('keydown', initAudio);
    };
    document.addEventListener('click', initAudio);
    document.addEventListener('keydown', initAudio);
  },

  playSfx(type) {
    if (!this.sfxEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!this.audioCtx) this.audioCtx = new AudioContextClass();
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }

      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      if (type === 'correct') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880, now + 0.1);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (type === 'wrong') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.linearRampToValueAtTime(110, now + 0.25);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === 'click') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.05);
      } else if (type === 'pop') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(700, now + 0.08);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (type === 'win') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.1);
        osc.frequency.setValueAtTime(783.99, now + 0.2);
        osc.frequency.setValueAtTime(1046.50, now + 0.3);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        osc.start(now);
        osc.stop(now + 0.6);
      }
    } catch (e) {
      console.warn('Ses efekti hatası:', e);
    }
  },

  speak(text, lang = 'en-US') {
    if (!('speechSynthesis' in window)) {
      showToast('Tarayıcınız sesli okumayı desteklemiyor.', 'warning');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.9;

    const voices = window.speechSynthesis.getVoices();
    const englishVoice = voices.find(v => v.lang.startsWith('en'));
    if (englishVoice) {
      utterance.voice = englishVoice;
    }

    window.speechSynthesis.speak(utterance);
  },

  getSpeechRecognizer() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return null;

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;
    return recognition;
  }
};

// 4. Toast Bildirim Sistemi
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  const colors = {
    info: 'bg-slate-800 text-brand-300 border-brand-500/40',
    success: 'bg-slate-800 text-emerald-400 border-emerald-500/40',
    warning: 'bg-slate-800 text-amber-400 border-amber-500/40',
    error: 'bg-slate-800 text-rose-400 border-rose-500/40'
  };

  toast.className = `pointer-events-auto flex items-center space-x-2 px-4 py-2.5 rounded-xl border shadow-xl text-xs sm:text-sm font-medium transition-all duration-300 transform translate-y-2 opacity-0 ${colors[type] || colors.info}`;
  toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  });

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// 4.1. Güvenli HTML kaçışı ve tek kelimelik İngilizce havuz filtreleri
// Tüm /api çağrıları bu yardımcıyla yapılır: oturum anahtarını (Bearer) ekler.
// Sunucu 401 dönerse (oturum geçersiz/süresi dolmuş) kullanıcı giriş ekranına alınır.
async function apiFetch(url, options = {}) {
  const headers = Object.assign({}, options.headers || {});
  const token = AuthStore && AuthStore.user && AuthStore.user.token;
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const resp = await fetch(url, Object.assign({}, options, { headers }));
  // Eski oturumun geç gelen 401'i yeni oturumu kapatmasın
  if (resp.status === 401 && !String(url).startsWith('/api/auth/') && AuthStore.user && AuthStore.user.token === token) {
    AuthStore.sessionExpired();
  }
  return resp;
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}


// 5. ANA EKRAN (HomeScreen): beş bölüm, ana menü, sıradaki iş, kelime listesi
// Bölümler: bugun / oyunlar / kelimeler / istatistik / ben. Bugün'de tek ana düğme durur; neyi açacağını durum belirler.
const HomeScreen = {
  PAGES: ['bugun', 'oyunlar', 'kelimeler', 'istatistik', 'ben'],
  LIST_STEP: 60,
  page: 'bugun',
  list: 'hepsi',
  query: '',
  shown: 60,

  el(id) { return document.getElementById(id); },
  num(n) { return Number(n).toLocaleString('tr-TR'); },

  init() {
    document.querySelectorAll('#app-nav button').forEach(b => b.addEventListener('click', () => this.go(b.dataset.page)));
    const on = (id, fn, type = 'click') => { const e = this.el(id); if (e) e.addEventListener(type, fn); };
    on('hs-start', () => { if (this.startGame) launchGame(this.startGame, this.startOpts); else this.openPool(); });
    on('hs-cards', () => launchGame('flashcards'));
    on('hs-bomb', () => launchGame('word-bomb'));
    on('hs-lesson', () => launchGame('step-by-step-lessons', { lesson: true }));
    on('hs-review', () => launchGame('review-center'));
    on('hs-find-level', () => launchGame('level-test'));
    on('level-test-btn', () => launchGame('level-test'));
    on('nav-difficult-btn', () => launchGame('difficult-words'));
    on('hs-pool', () => this.openPool());
    on('hs-pool-note', () => this.openPool());
    on('pool-sheet-close', () => this.closePool());
    on('pool-sheet', (e) => { if (e.target.id === 'pool-sheet') this.closePool(); });   // perdeye dokunma
    on('word-sheet', (e) => {
      const btn = e.target.closest('button');
      if (e.target.id === 'word-sheet' || (btn && btn.id === 'word-sheet-close')) { this.closePool(); return; }
      if (!btn) return;
      if (btn.dataset.do === 'dinle') { AudioService.speak(this.wordOpen); return; }
      toggleStudyListHandler(this.wordOpen);
      btn.setAttribute('aria-pressed', String(WordStore.isInStudyList(this.wordOpen)));
    });
    on('hs-goal', (e) => { DailyGoal.set(Number(e.target.value)); this.render(); }, 'change');
    on('sfx-toggle', (e) => { AudioService.sfxEnabled = e.target.checked; AudioService.playSfx('click'); }, 'change');
    on('words-more', () => { this.shown += 100; this.renderWords(); });
    let wait = null;
    on('filter-words-input', (e) => {
      clearTimeout(wait);
      wait = setTimeout(() => { this.query = e.target.value; this.shown = this.LIST_STEP; this.renderWords(); }, 200);
    }, 'input');
    document.querySelectorAll('.hs-seg button').forEach(b => b.addEventListener('click', () => this.showList(b.dataset.list)));
    on('words-list', (e) => {
      const btn = e.target.closest('button[data-do]'), row = btn && btn.closest('[data-en]');
      if (!row) return;
      if (btn.dataset.do === 'dinle') { AudioService.speak(row.dataset.en); return; }
      if (btn.dataset.do === 'ac') { this.openWord(row.dataset.en); return; }
      toggleStudyListHandler(row.dataset.en);
      // Liste yeniden çizildi: klavyeyle çalışan aynı düğmede kalsın
      const again = [...document.querySelectorAll('#words-list [data-en]')].find(r => r.dataset.en === row.dataset.en);
      if (again) again.querySelector('[data-do="yildiz"]').focus({ preventScroll: true });
    });
    if (window.lucide) window.lucide.createIcons();
    const st = history.state;
    this.show(st && this.PAGES.includes(st.sayfa) ? st.sayfa : 'bugun');
  },

  // Menüden geçiş. Bugün dışındaki bölümler için geçmişte tek kayıt durur: telefonun geri tuşu önce Bugün'e döner.
  go(page) {
    if (!this.PAGES.includes(page)) return;
    const there = !!(history.state && history.state.sayfa);
    if (page !== 'bugun') { if (there) history.replaceState({ sayfa: page }, ''); else history.pushState({ sayfa: page }, ''); }
    else if (there && !BackButton.own) { BackButton.own = true; history.back(); }
    this.show(page);
    window.scrollTo(0, 0);
  },

  show(page) {
    this.page = page;
    this.closePool();
    if (page !== 'oyunlar' && DashboardLayoutUI.editing) DashboardLayoutUI.toggleEditing();
    document.querySelectorAll('.hs-page').forEach(p => { p.hidden = p.dataset.page !== page; });
    document.querySelectorAll('#app-nav button').forEach(b => {
      if (b.dataset.page === page) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    this.render();
  },

  showList(list) {
    this.list = list;
    this.shown = this.LIST_STEP;
    this.render();
  },

  openPool() {
    const d = this.el('pool-sheet');
    if (d && !d.open) d.showModal();
  },
  closePool() {
    ['pool-sheet', 'word-sheet'].forEach(id => { const d = this.el(id); if (d && d.open) d.close(); });
  },

  // Kelime kartı: yalnızca gösterir, hiçbir şey kaydetmez. Cümle dosyası ilk açılışta iner; yoksa cümle bölümü çıkmaz.
  openWord(en) {
    const d = this.el('word-sheet'), w = WordStore.getDistractorPool().find(x => x.en === en);
    if (!d || !w) return;
    this.wordOpen = w.en;
    this.el('word-sheet-en').textContent = w.en;
    this.el('word-sheet-tr').textContent = w.tr;
    d.querySelector('[data-do="yildiz"]').setAttribute('aria-pressed', String(WordStore.isInStudyList(w.en)));
    const box = this.el('word-sheet-sent');
    box.innerHTML = '';
    if (!d.open) d.showModal();
    SentenceBank.load().then(() => {
      const s = this.wordOpen === w.en && d.open ? SentenceBank.get(w) : null;
      if (s) box.innerHTML = `<h3>Örnek cümle</h3><p lang="en">${SentenceBank.filled(s)}</p><p class="hs-sub">${escapeHtml(s.tr)}</p>`;
    });
  },

  poolText() {
    const s = WordStore.useOnlyStudyList, h = WordStore.useOnlyDifficult;
    const base = s && h ? 'Seçtiğim ve zorlu kelimeler' : s ? 'Seçtiğim kelimeler' : h ? 'Zorlu kelimeler' : 'Bütün kelimelerim';
    return SynonymMode.on ? `${base}, eş anlamlısıyla` : base;
  },

  // Sayılar ve görünen bölüm. Oyun açıkken çalışmaz; oyun kapanınca closeGame yeniden çağırır.
  render() {
    if (document.body.classList.contains('in-game')) return;
    const words = WordStore.getWords(), all = WordStore.getAllWords();
    const set = (id, v) => { const e = this.el(id); if (e) e.textContent = v; };
    const hard = WordStore.getDifficultWords().length, study = WordStore.studyList ? WordStore.studyList.size : 0;
    const syn = words.filter(w => synonymsOf(w).length > 0).length;
    set('total-words-badge', this.num(all.length));
    ['study-list-count-badge', 'study-list-count-badge-inline'].forEach(id => set(id, study));
    ['difficult-count-badge', 'difficult-filter-count-badge'].forEach(id => set(id, hard));
    set('synonym-count-badge', syn);
    set('hs-pool-text', this.poolText());
    const n = SynonymMode.on ? syn : words.length;
    set('pool-now', n ? `Şu an ${this.num(n)} kelimeyle çalışıyorsunuz.`
      : WordStore.useOnlyStudyList || WordStore.useOnlyDifficult ? 'Bu seçimde hiç kelime yok. Kelimeler bölümünde yıldıza basarak kelime seçebilirsiniz.'
      : all.length ? 'Eş anlamlısı kayıtlı kelime yok; oyunlar Türkçe anlamı sorar.' : '');
    DailyGoal.render();
    // İkizler ve Çark görülmüş kelimelerle kurulur; yeni kullanıcı boş ekrana girmeden bunu bilsin
    const st = WordProgress.summary(all), early = st.total - st.fresh < 20;
    document.querySelectorAll('.hs-tile small[data-text]').forEach(e => { e.textContent = early ? 'Birkaç dersten sonra açılır' : e.dataset.text; });
    const due = WordProgress.summary(words).due;
    set('review-due-count', `${WordProgress.dueText(due)} tekrar`);
    const dueEl = this.el('review-due-count');
    if (dueEl) dueEl.hidden = !due;
    if (this.page === 'bugun') this.renderToday(words, all, due);
    else if (this.page === 'kelimeler') this.renderWords();
    else if (this.page === 'istatistik') this.renderStats(all, due);
    else if (this.page === 'ben') this.renderMe();
  },

  renderToday(words, all, due) {
    const box = this.el('hs-today');
    if (!box) return;
    box.hidden = all.length === 0;         // yükleniyor / ulaşılamadı / boş kütüphane kutuları konuşur
    this.el('hs-h1-empty').hidden = !box.hidden;
    if (box.hidden) return;

    const user = AuthStore.user;
    this.el('hs-hello').textContent = user ? `Merhaba ${user.username}` : '';
    const seen = (s => s.total - s.fresh)(WordProgress.summary(all));
    const filtered = WordStore.useOnlyStudyList || WordStore.useOnlyDifficult || SynonymMode.on;
    // Ders eş anlamlı sormaz ve sunucu ister: bu durumlarda Bugün onu önermez
    const lesson = !SynonymMode.on && !['ag', 'sunucu'].includes(AuthStore.degraded);
    const pool = WordProgress.summary(words);
    const goalDone = DailyGoal.left() === 0;
    const whole = !filtered && pool.total >= 10;      // "10 kelime" yalnızca gerçekten 10 kelime varsa yazılır

    // title yalnızca sabit metin ve sayı içerir (kullanıcı verisi HTML'e girmez)
    const half = lesson && words.length ? StepByStepLessonsGame.openLesson() : null;
    // Görülenlerin hepsi bugün öğrenildiyse "tekrar bitti" demek yanlış olur
    const doneTitle = seen === DailyGoal.count() ? `İlk ${this.num(seen)} kelimeniz tamam` : 'Bekleyen tekrarınız yok';
    let title, sub, go, start, nextTitle = '', next = [];
    if (!words.length) {
      title = 'Bu seçimde kelime yok'; sub = 'Kelime seçiminizi değiştirince devam edebilirsiniz.';
      go = 'Seçimi değiştir'; start = '';
    } else if (half) {
      title = 'Dersiniz yarım kaldı'; sub = half.phase === 'quiz' ? 'Kartlar bitti, sıra sorularda.' : 'Kelime kartlarında kalmıştınız.';
      go = 'Kaldığım yerden devam et'; start = 'step-by-step-lessons';
      if (due) { nextTitle = 'Dersten sonra'; next = ['hs-review']; }
    } else if (!seen) {
      title = whole && lesson ? 'İlk 10 kelimenizi öğrenelim' : 'İlk kelimelerinizi öğrenelim';
      if (lesson) {
        sub = 'Kartlarla tanışın, sonra sorularla deneyin.'; go = 'İlk dersi başlat'; start = 'step-by-step-lessons';
        if (whole) sub = 'Kartlarla tanışın, sonra 10 soruyla deneyin.';
        if (!LevelFocus.level) { nextTitle = 'İsterseniz önce'; next = ['hs-find-level']; }
      } else { sub = 'Kartı çevirin, anlamına bakın.'; go = 'Kartlarla başla'; start = 'flashcards'; }
    } else if (due) {
      const many = due > WordProgress.BACKLOG_LIMIT;
      title = many ? 'Tekrar zamanı geldi' : `<span class="hs-num">${this.num(due)} kelime</span> tekrar bekliyor`;
      sub = many ? 'Kısa turlarla ilerleyebilirsiniz, hepsini bugün bitirmeniz gerekmiyor.' : 'Şimdi tekrar ederseniz unutmazsınız.';
      go = 'Tekrara başla'; start = 'review-center';
      nextTitle = 'Tekrardan sonra'; next = ['hs-lesson', 'hs-cards'];
    } else if (!goalDone && pool.fresh) {
      title = doneTitle; sub = seen === DailyGoal.count() ? 'Zamanı gelince tekrar karşınıza çıkacaklar.' : 'Sırada yeni kelimeler var.';
      go = lesson ? 'Sıradaki derse başla' : 'Yeni kelime öğren'; start = lesson ? 'step-by-step-lessons' : 'flashcards';
      nextTitle = 'Ya da'; next = lesson ? ['hs-cards', 'hs-bomb'] : ['hs-bomb'];
    } else {
      title = doneTitle; sub = goalDone ? 'Bugünkü yeni kelime hedefiniz de tamam.' : 'Dilerseniz yine de çalışabilirsiniz.';
      go = 'Yine de çalış'; start = 'review-center';
      nextTitle = 'Ya da'; next = ['hs-lesson', 'hs-bomb'];
    }
    if (!lesson) next = next.filter(id => id !== 'hs-lesson');
    this.startGame = start;
    this.startOpts = start !== 'step-by-step-lessons' ? undefined : half ? { resume: true } : { lesson: true };
    this.el('hs-review-sub').textContent = `${WordProgress.dueText(due)} kelime bekliyor`;
    this.el('hs-title').innerHTML = title;
    this.el('hs-sub').textContent = sub;
    this.el('hs-start').textContent = go;
    this.el('hs-next').hidden = !next.length;
    this.el('hs-next-title').textContent = nextTitle;
    ['hs-review', 'hs-lesson', 'hs-cards', 'hs-bomb', 'hs-find-level'].forEach(id => { this.el(id).hidden = !next.includes(id); });
    this.el('hs-lesson-tail').textContent = whole ? ', sıradaki 10 kelime' : ', sıradaki ders';
    const n = DailyGoal.count();
    this.el('hs-cards-sub').textContent = !DailyGoal.limited() ? (filtered ? 'Çevirin, anlamına bakın' : `Bugün ${n} yeni kelime`)
      : n >= DailyGoal.goal ? 'Bugünkü yeni kelime hedefi tamam' : n ? `Bugün ${n} / ${DailyGoal.goal} yeni kelime` : `Bugünkü hedef ${DailyGoal.goal} yeni kelime`;
    // Kelime havuzu düğmesi: ilk kez girende yalnızca bir seçim açıksa görünür
    this.el('hs-pool-note').hidden = !seen && !filtered;
    this.el('hs-pool-note-text').textContent = this.poolText();
  },

  // today: bugünün sırası (0 = gelecek 7 gün, 6 = geçen 7 gün)
  weekHtml(counts, label, today = 0) {
    const max = Math.max(1, ...counts), now = new Date();
    const day = (i, weekday) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i - today).toLocaleDateString('tr-TR', { weekday });
    return `<div class="hs-week" role="img" aria-label="${label}: ${counts.map((n, i) => `${i !== today ? day(i, 'long') : 'Bugün'} ${n}`).join(', ')}">
      ${counts.map((n, i) => `<div class="${i !== today ? '' : 'now'}"><span>${this.num(n)}</span><i style="height:${n ? Math.max(6, Math.round(n / max * 44)) : 0}px"></i></div>`).join('')}
      ${counts.map((_, i) => `<small class="${i !== today ? '' : 'now'}">${i !== today ? day(i, 'short') : 'Bugün'}</small>`).join('')}</div>`;
  },

  // Haftanın tek cümlelik özeti. Sayılar gerçektir; az çalışılan hafta suçlanmaz, kayıt yoksa tahmin yazılmaz.
  weekText(days, seen, due) {
    const n = days.filter(d => d.answers).length, sum = (f) => days.reduce((a, d) => a + d[f], 0), fresh = sum('fresh'), moved = sum('moved');
    const next = due ? ` ${due > WordProgress.BACKLOG_LIMIT ? 'Bazı kelimelerin' : this.num(due) + ' kelimenin'} tekrar zamanı geldi, dilerseniz oradan devam edebilirsiniz.` : '';
    if (!seen) return 'Hoş geldiniz. Çalıştıkça haftanızın özetini burada bulacaksınız.';
    if (!n) return `Çalıştıkça haftanızın özetini burada bulacaksınız.${next}`;
    const parts = [fresh && `${this.num(fresh)} yeni kelimeyle tanıştınız`, moved && `${this.num(moved)} kelime hafızanıza biraz daha yerleşti`].filter(Boolean);
    const text = parts.join(', ');
    return `Son 7 günde ${n === 7 ? 'her gün' : n + ' gün'} çalıştınız.${text ? ` ${text}.` : ''}${n <= 2 ? next : ''}`;
  },

  renderStats(all, due) {
    const sum = WordProgress.summary(all), seen = sum.total - sum.fresh, days = StudyDays.week(AuthStore.user ? AuthStore.user.id : 0);
    const total = (f) => this.num(days.reduce((a, d) => a + d[f], 0)), any = days.some(d => d.answers);
    this.el('hs-week-text').textContent = this.weekText(days, seen, due);
    this.el('hs-past').hidden = !any;
    if (any) {
      this.el('hs-past-week').innerHTML = this.weekHtml(days.map(d => d.answers), 'Cevap sayıları', 6);
      this.el('hs-past-sum').innerHTML = [[days.filter(d => d.answers).length, 'çalışılan gün'], [total('fresh'), 'yeni kelime'], [total('moved'), 'ilerleyen kelime']].map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('');
    }
    this.el('hs-progress').hidden = !seen;
    if (seen) {
      this.el('hs-stages').innerHTML = sum.stages.map((n, i) => `<div><b>${this.num(n)}</b><span>${WordProgress.STAGE_NAMES[i]}</span></div>`).join('');
      this.el('hs-week').innerHTML = this.weekHtml(WordProgress.week(uniqueWords(WordStore.getWords())), 'Tekrar sayıları');
    }
  },

  renderMe() {
    this.el('hs-level').textContent = LevelFocus.level ? `Seviyem: ${LevelFocus.level}` : 'Seviyem: henüz ölçülmedi';
    this.el('hs-level-sub').textContent = LevelFocus.level ? 'Seviyemi yeniden ölç' : 'Seviyemi bul';
    this.el('hs-goal').innerHTML = DailyGoal.OPTIONS.map(n => `<option value="${n}" ${n === DailyGoal.goal ? 'selected' : ''}>${n || 'Sınırsız'}</option>`).join('');
    this.el('sfx-toggle').checked = AudioService.sfxEnabled;
  },

  renderWords() {
    const ul = this.el('words-list');
    if (!ul || this.page !== 'kelimeler') return;
    document.querySelectorAll('.hs-seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.list === this.list)));
    let words = this.list === 'zorlu' ? WordStore.getDifficultWords() : WordStore.getDistractorPool();
    this.el('nav-difficult-btn').hidden = !(this.list === 'zorlu' && words.length);
    if (this.list === 'secilen') words = words.filter(w => WordStore.isInStudyList(w.en));
    const q = foldTr(this.query.trim());
    if (q) words = words.filter(w => foldTr(w.en).includes(q) || foldTr(w.tr).includes(q));
    const order = new Intl.Collator('en');
    words = words.slice().sort((a, b) => order.compare(a.en, b.en));
    const empty = AuthStore.wordState !== 'hazir' || !WordStore.getAllWords().length ? ''
      : q ? 'Aradığınız kelime bulunamadı.'
      : this.list === 'secilen' ? 'Henüz kelime seçmediniz. Yıldızına bastığınız kelimeler burada toplanır.' : 'Zorlu kelimeniz yok. Zorlandığınız kelimeler burada toplanır.';
    ul.innerHTML = words.length ? words.slice(0, this.shown).map(w => {
      const stage = WordProgress.stageOf(w), fav = WordStore.isInStudyList(w.en), name = escapeHtml(w.en);
      return `<li data-en="${name}">
        <button type="button" class="hs-word" data-do="ac" aria-haspopup="dialog"><b lang="en">${name}</b>${w.ipa ? ` <i>[${escapeHtml(w.ipa)}]</i>` : ''}${stage ? ` <em>${WordProgress.STAGE_NAMES[stage]}</em>` : ''}<span>${escapeHtml(w.tr)}</span></button>
        <button type="button" data-do="yildiz" aria-pressed="${fav}" aria-label="${name}: seçtiklerim"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.200l2.700 5.500 6.100.900-4.400 4.300 1 6-5.400-2.800-5.400 2.800 1-6L3.200 9.600l6.100-.900z"/></svg></button>
        <button type="button" data-do="dinle" aria-label="${name}: dinle"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 010 6"/></svg></button>
      </li>`;
    }).join('') : (empty ? `<li class="hs-none">${empty}</li>` : '');
    const more = this.el('words-more'), rest = words.length - this.shown;
    more.hidden = rest <= 0;
    more.textContent = `Daha fazla göster (${this.num(Math.max(0, rest))} kelime daha)`;
  }
};

function updateHeaderBadges() { HomeScreen.render(); }

function toggleStudyListHandler(wordEn) {
  const isAdded = WordStore.toggleStudyList(wordEn);
  AudioService.playSfx('pop');
  showToast(isAdded ? `"${wordEn}" özel çalışma listenize eklendi! ⭐` : `"${wordEn}" özel listenizden çıkarıldı.`, 'info');
  updateHeaderBadges();
}

// --- "Bunu Öğrendim (Zorlu Listesinden Çıkar)" butonu (YALNIZCA zorlu kelimeler) ---
// Gösterilen/cevaplanan kelime kullanıcının Zorlu Kelimeler listesindeyse true döner.
function isWordInHardList(word) {
  if (!word) return false;
  const en = String(word.en != null ? word.en : (word.english != null ? word.english : '')).trim().toLowerCase();
  if (!en) return false;
  const found = WordStore.getDistractorPool().find(w => String(w.en).toLowerCase() === en);
  return !!(found && WordStore.isDifficultWord(found));
}

// Zorlu kelime ise şık "Bunu Öğrendim" butonu HTML'i döner; değilse boş string.
function hardWordLearnButtonHtml(word, extraClass = '') {
  if (!isWordInHardList(word)) return '';
  const en = String(word.en != null ? word.en : (word.english != null ? word.english : ''));
  return `
    <button type="button" class="learned-hard-btn ${extraClass}" data-word="${escapeHtml(en)}" onclick="learnHardWordHandler(this)" title="Bu kelimeyi Zorlu Kelimeler listesinden kalıcı olarak çıkar">
      <i data-lucide="check-circle-2" class="w-4 h-4"></i>
      <span>Bunu Öğrendim (Zorlu Listesinden Çıkar)</span>
    </button>`;
}

// Buton tıklaması: kelimeyi kalıcı olarak zorlu listesinden çıkarır.
function learnHardWordHandler(btnEl) {
  const en = btnEl && btnEl.getAttribute ? btnEl.getAttribute('data-word') : '';
  if (!en) return;
  const word = WordStore.getDistractorPool().find(w => String(w.en).toLowerCase() === String(en).toLowerCase());
  if (!word) return;
  const removed = WordStore.learnHardWord(word);
  if (removed) {
    AudioService.playSfx('win');
    showToast('Kelime zorlu listesinden çıkarıldı! ✅', 'success');
    if (btnEl && btnEl.style) btnEl.style.display = 'none';
    updateHeaderBadges();
  }
}

// 7. Modalları Yönetme
function setupModals() {
  WordStore.migrateFilters();
  // Kelimeleri yalnızca yönetici ekler; kütüphane boşsa kullanıcı yeniden deneyebilir
  const emptyRetry = document.getElementById('empty-retry-btn');
  if (emptyRetry) emptyRetry.addEventListener('click', () => AuthStore.fetchUserWords());

  // Özel Çalışma Havuzu Toggle Switch Dinleyicisi
  const studyToggle = document.getElementById('custom-study-filter-toggle');
  if (studyToggle) {
    studyToggle.addEventListener('change', (e) => {
      // State + localStorage senkron güncellenir; modül önbelleği sıfırlanır.
      WordStore.setFilter('study', e.target.checked);
      const filteredCount = WordStore.getWords().length;
      if (WordStore.useOnlyStudyList) {
        showToast(`Özel Çalışma Havuzu Aktif! (${filteredCount} kelime)`, 'success');
      } else {
        showToast(`Tüm kelime havuzuna dönüldü. (${filteredCount} kelime)`, 'info');
      }
      updateHeaderBadges();
    });
  }

  // Zorlu Kelimeler Çalışma Havuzu Toggle Switch Dinleyicisi
  const difficultToggle = document.getElementById('custom-difficult-filter-toggle');
  if (difficultToggle) {
    difficultToggle.addEventListener('change', (e) => {
      // State + localStorage senkron güncellenir; modül önbelleği sıfırlanır.
      WordStore.setFilter('difficult', e.target.checked);
      const filteredCount = WordStore.getWords().length;
      if (WordStore.useOnlyDifficult) {
        showToast(`Zorlu Kelimeler Havuzu Aktif! (${filteredCount} kelime)`, 'success');
      } else {
        showToast(`Tüm kelime havuzuna dönüldü. (${filteredCount} kelime)`, 'info');
      }
      updateHeaderBadges();
    });
  }

  // "Eş Anlamlılarla Çalış" anahtarı: açıkken yalnızca uygun oyunlar görünür ve eş anlamlı sorulur;
  // kapalıyken eş anlamlılar yalnızca Kelime Kartları'nda görünür.
  const synToggle = document.getElementById('synonym-mode-toggle');
  if (synToggle) {
    synToggle.addEventListener('change', (e) => {
      SynonymMode.set(e.target.checked);
      applySynonymModeToDashboard();
      const n = WordStore.getWords().filter(w => synonymsOf(w).length > 0).length;
      if (SynonymMode.on) {
        showToast(n ? `Eş anlamlı modu açık: ${n} kelime. Yalnızca uygun oyunlar gösteriliyor.`
                    : 'Eş anlamlı modu açık, ama aktif havuzda eş anlamlısı kayıtlı kelime yok; oyunlar normal sorar.', n ? 'success' : 'warning');
      } else {
        showToast('Eş anlamlı modu kapandı; tüm oyunlar geri geldi. Eş anlamlılar yalnızca Kelime Kartları\'nda görünür.', 'info');
      }
      updateHeaderBadges();
      AudioService.playSfx('click');
    });
  }

  const focusToggle = document.getElementById('level-focus-toggle');
  if (focusToggle) focusToggle.addEventListener('change', (e) => {
    LevelFocus.set(e.target.checked);
    showToast(LevelFocus.on ? `Oyunlarda yeni kelimelerin çoğu Seviye ${LevelFocus.level} kelimelerinden gelecek.` : 'Oyunlarda yeni kelimeler bütün seviyelerden karışık gelecek.', 'info');
    AudioService.playSfx('click');
  });
}

// ============================================================================
// DASHBOARD KART DÜZENİ (SIRALAMA + KİLİT) — Düzenleme modu, drag & drop, kalıcı hafıza
// ============================================================================
const DashboardLayoutUI = {
  editing: false,
  dragEl: null,
  touchEl: null,

  grid() { return document.getElementById('game-modules-grid'); },

  cards() {
    const g = this.grid();
    return g ? Array.from(g.querySelectorAll('.game-card[data-game]')) : [];
  },

  gameIdOf(card) { return card ? (card.getAttribute('data-game') || '') : ''; },

  // Kaydedilmiş sırayı uygula; bilinmeyen kartlar sona eklenir
  applyOrder() {
    const cards = this.cards();
    const byId = new Map(cards.map(c => [this.gameIdOf(c), c]));
    const ordered = [];
    (DashboardLayout.order || []).forEach(id => {
      if (byId.has(id)) {
        ordered.push(byId.get(id));
        byId.delete(id);
      }
    });
    byId.forEach(c => ordered.push(c)); // yeni/kaydedilmemiş kartlar sona
    ordered.forEach(c => c.parentNode.appendChild(c));   // her oyun kendi bölümünde kalır
  },

  captureOrder() {
    DashboardLayout.order = this.cards().map(c => this.gameIdOf(c));
    DashboardLayout.save();
  },

  // Her karta kilit düğmesi ekle (yoksa)
  ensureLockButtons() {
    this.cards().forEach(card => {
      if (card.querySelector(':scope > .card-lock-btn')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card-lock-btn';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (!this.editing) return;
        const id = this.gameIdOf(card);
        const locked = DashboardLayout.toggleLock(id);
        this.refreshCardState(card);
        AudioService.playSfx('click');
        showToast(locked ? `${this.cardTitle(card)} yerine kilitlendi.` : `${this.cardTitle(card)} kilidi açıldı.`, 'info');
      });
      card.appendChild(btn);
    });
  },

  cardTitle(card) {
    const h = card.querySelector('.game-name');
    return h ? h.textContent.trim() : (this.gameIdOf(card));
  },

  refreshCardState(card) {
    const id = this.gameIdOf(card);
    const locked = DashboardLayout.isLocked(id);
    card.classList.toggle('card-locked', locked);
    card.classList.toggle('card-draggable', this.editing && !locked);
    card.setAttribute('draggable', this.editing && !locked ? 'true' : 'false');
    const btn = card.querySelector(':scope > .card-lock-btn');
    if (btn) {
      btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="${locked ? 'M8 11V8a4 4 0 018 0v3' : 'M8 11V8a4 4 0 017.500-2'}"/></svg>`;
      btn.setAttribute('aria-label', `${this.cardTitle(card)}: yerine kilitle`);
      btn.setAttribute('aria-pressed', String(locked));
      btn.classList.toggle('locked', locked);
    }
  },

  refreshAll() {
    this.cards().forEach(c => this.refreshCardState(c));
  },

  setEditing(on) {
    this.editing = on;
    document.body.classList.toggle('dashboard-editing', on);
    const toggle = document.getElementById('dashboard-edit-toggle');
    if (toggle) { toggle.textContent = on ? 'Bitti' : 'Sırala'; toggle.setAttribute('aria-pressed', String(on)); }
    const resetBtn = document.getElementById('dashboard-reset-layout');
    if (resetBtn) resetBtn.classList.toggle('hidden', !on);
    const hint = document.getElementById('dashboard-edit-hint');
    if (hint) hint.classList.toggle('hidden', !on);
    this.refreshAll();
  },

  toggleEditing() {
    this.setEditing(!this.editing);
    if (!this.editing) { this.captureOrder(); showToast('Sıra kaydedildi.', 'success'); }
  },

  resetLayout() {
    DashboardLayout.reset();
    // DOM sırasını varsayılana döndür: data-game sırasına göre yeniden diz
    const g = this.grid();
    if (g) {
      const cards = this.cards();
      cards.sort((a, b) => {
        const ai = DEFAULT_CARD_ORDER.indexOf(this.gameIdOf(a));
        const bi = DEFAULT_CARD_ORDER.indexOf(this.gameIdOf(b));
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      });
      cards.forEach(c => c.parentNode.appendChild(c));
    }
    this.refreshAll();
    showToast('İlk sıraya dönüldü.', 'info');
  },

  // --- Sürükleme (HTML5 DnD) ---
  onDragStart(e) {
    if (!this.editing) return;
    const card = e.target.closest('.game-card[data-game]');
    if (!card || DashboardLayout.isLocked(this.gameIdOf(card))) {
      e.preventDefault();
      return;
    }
    this.dragEl = card;
    card.classList.add('dragging');
    try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', this.gameIdOf(card)); } catch (err) {}
  },

  onDragOver(e) {
    if (!this.editing || !this.dragEl) return;
    e.preventDefault();
    try { e.dataTransfer.dropEffect = 'move'; } catch (err) {}
    const target = e.target.closest('.game-card[data-game]');
    this.cards().forEach(c => c.classList.remove('drag-over'));
    if (target && target !== this.dragEl && target.parentNode === this.dragEl.parentNode && !DashboardLayout.isLocked(this.gameIdOf(target))) {
      target.classList.add('drag-over');
    }
  },

  onDrop(e) {
    if (!this.editing || !this.dragEl) return;
    e.preventDefault();
    const target = e.target.closest('.game-card[data-game]');
    if (target && target !== this.dragEl && target.parentNode === this.dragEl.parentNode && !DashboardLayout.isLocked(this.gameIdOf(target))) {
      this.moveCard(this.dragEl, target);
      this.captureOrder();
    }
    this.cleanupDrag();
  },

  onDragEnd() { this.cleanupDrag(); },

  cleanupDrag() {
    this.cards().forEach(c => c.classList.remove('drag-over', 'dragging'));
    this.dragEl = null;
  },

  // dragging kartını target konumuna taşı (grid sırası içinde)
  moveCard(dragging, target) {
    if (!dragging || !target || dragging === target || dragging.parentNode !== target.parentNode) return;   // bölümler arası taşınmaz
    const cards = this.cards();
    const fromIdx = cards.indexOf(dragging);
    const toIdx = cards.indexOf(target);
    if (fromIdx === -1 || toIdx === -1) return;
    if (fromIdx < toIdx) {
      target.parentNode.insertBefore(dragging, target.nextSibling);
    } else {
      target.parentNode.insertBefore(dragging, target);
    }
    dragging.classList.add('drag-settled');
    setTimeout(() => dragging.classList.remove('drag-settled'), 300);
  },

  // --- Dokunmatik (touch) sürükleme ---
  onTouchStart(e) {
    if (!this.editing) return;
    const card = e.target.closest('.game-card[data-game]');
    if (!card || DashboardLayout.isLocked(this.gameIdOf(card))) return;
    if (e.target.closest('.card-lock-btn')) return;
    this.touchEl = card;
    card.classList.add('dragging');
  },

  onTouchMove(e) {
    if (!this.editing || !this.touchEl) return;
    const t = e.touches[0];
    if (!t) return;
    e.preventDefault();
    const el = document.elementFromPoint(t.clientX, t.clientY);
    const target = el ? el.closest('.game-card[data-game]') : null;
    this.cards().forEach(c => c.classList.remove('drag-over'));
    if (target && target !== this.touchEl && target.parentNode === this.touchEl.parentNode && !DashboardLayout.isLocked(this.gameIdOf(target))) {
      target.classList.add('drag-over');
    }
  },

  onTouchEnd(e) {
    if (!this.editing || !this.touchEl) return;
    const t = (e.changedTouches && e.changedTouches[0]) || null;
    let target = null;
    if (t) {
      const el = document.elementFromPoint(t.clientX, t.clientY);
      target = el ? el.closest('.game-card[data-game]') : null;
    }
    if (target && target !== this.touchEl && target.parentNode === this.touchEl.parentNode && !DashboardLayout.isLocked(this.gameIdOf(target))) {
      this.moveCard(this.touchEl, target);
      this.captureOrder();
    }
    this.touchEl.classList.remove('dragging');
    this.cards().forEach(c => c.classList.remove('drag-over'));
    this.touchEl = null;
  },

  // --- Kurulum ---
  init() {
    const g = this.grid();
    if (!g) return;
    DashboardLayout.load();
    this.applyOrder();
    this.ensureLockButtons();
    this.setEditing(false);

    document.getElementById('dashboard-edit-toggle').addEventListener('click', () => this.toggleEditing());
    document.getElementById('dashboard-reset-layout').addEventListener('click', () => this.resetLayout());

    g.addEventListener('dragstart', (e) => this.onDragStart(e));
    g.addEventListener('dragover', (e) => this.onDragOver(e));
    g.addEventListener('drop', (e) => this.onDrop(e));
    g.addEventListener('dragend', () => this.onDragEnd());
    g.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: true });
    g.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
    g.addEventListener('touchend', (e) => this.onTouchEnd(e));
    g.addEventListener('touchcancel', () => { if (this.touchEl) { this.touchEl.classList.remove('dragging'); this.touchEl = null; } });
  },
};

// Varsayılan kart sırası (data-game kimlikleri, index.html'deki DOM sırasıyla birebir uyumlu)
const DEFAULT_CARD_ORDER = [
  'step-by-step-lessons', 'flashcards', 'twin-bridge',
  'review-center', 'multiple-choice', 'fill-blanks',
  'matching', 'word-wheel', 'time-attack', 'word-bomb', 'word-arena'
];

// 8. Oyun Yöneticisi (Game Manager)
const GAMES = {};
let currentGameInstance = null;

// Aktif filtre anahtarı değiştiğinde çağrılır: modül içi soru kuyruklarını ve
// önbelleğe alınmış kelime listelerini temizler ki bir sonraki soru doğrudan
// güncel havuzdan çekilsin. Açık bir oyun varsa havuz anlık görüntüsü tazelenir.
function resetModuleCaches() {
  if (!currentGameInstance) return;
  try {
    // Oyun içi soru kuyruğu / önbellek (ör. Kelime Bombası _wordQueue)
    if ('_wordQueue' in currentGameInstance) currentGameInstance._wordQueue = null;

    // Havuz anlık görüntüsünü tutan alanları güncel havuzla tazele (boş havuzla ezme)
    const fresh = WordStore.getWords();
    if (fresh.length === 0) return;
    ['words', 'allWords', 'pool'].forEach(key => {
      if (Array.isArray(currentGameInstance[key])) currentGameInstance[key] = fresh;
    });
  } catch (err) {
    console.warn('Modül önbelleği sıfırlama uyarısı:', err);
  }
}

function setGameHeader(title, subtitle) {
  const titleEl = document.getElementById('active-game-title');
  const subtitleEl = document.getElementById('active-game-subtitle');
  if (titleEl) titleEl.textContent = title;
  if (subtitleEl) subtitleEl.textContent = subtitle;
}

function updateGameScore(score) {
  const scoreDisplay = document.getElementById('game-score-display');
  if (scoreDisplay) scoreDisplay.textContent = score;
}

// "Kelime Bombası" ana ekranda bağımsız bir modül olarak çalışır (eski
// Ekstra Oyunlar Odası kaldırılmıştır).
// opts yalnızca oyunun init'ine geçer (ör. {lesson:true}: haritayı atlayıp doğrudan derse gir)
function launchGame(gameId, opts) {
  // Route Guard: Oturum yoksa oyuna girmeyi engelle
  if (!AuthStore.user || !AuthStore.user.id) {
    AuthStore.showGate();
    showToast('Oyun oynamak için lütfen önce giriş yapın.', 'warning');
    return;
  }

  // Her kategori açılışında kutucukların gerçek durumunu oku (state/DOM senkron).
  WordStore.syncFiltersFromDOM();

  // Seviye testi çalışma filtrelerinden bağımsızdır: bütün kelimelerden sorar
  const words = gameId === 'level-test' ? WordStore.getAllWords() : WordStore.getWords();
  // Eş anlamlı modu açık ama seçili havuzda eş anlamlısı olan kelime yoksa sessizce normal sorma: söyle
  if (SynonymMode.on && SYN_GAMES.includes(gameId) && gameId !== 'flashcards' && words.length && !synonymModeWords(words)) {
    showToast('Seçili kelimelerde eş anlamlısı kayıtlı kelime yok; bu oyun normal (Türkçe anlam) sorularıyla açılıyor.', 'warning');
  }
  if (WordStore.getAllWords().length === 0 && ['yukleniyor', 'ulasilamadi'].includes(AuthStore.wordState)) {
    showToast(AuthStore.wordState === 'yukleniyor' ? 'Kelimeler yükleniyor, birkaç saniye sonra tekrar deneyin.'
      : 'Kelimelere ulaşılamadı. Bağlantınızı kontrol edip "Tekrar dene"ye basın.', 'warning');
    return;
  }
  if (words.length === 0) {
    if (WordStore.useOnlyStudyList) {
      showToast('Henüz kelime seçmediniz. Çalışmak istediğiniz kelimelerin yıldızına basın.', 'warning');
      HomeScreen.showList('hepsi');
      HomeScreen.go('kelimeler');
      return;
    }
    if (WordStore.useOnlyDifficult) {
      showToast('Zorlu kelimeniz yok. Oyunlar bölümünden "Zorlu kelimeler" seçimini kapatabilirsiniz.', 'warning');
      return;
    }
    showToast('Kelimeler henüz hazır değil. Biraz sonra yeniden deneyin.', 'warning');
    return;
  }

  // Oyun gereksinim kontrolleri
  if (gameId === 'matching' && words.length < 6) {
    showToast('Bu oyun için en az 6 kelime gerekiyor. Kelime seçiminizi değiştirin.', 'warning');
    return;
  }

  if (['multiple-choice', 'fill-blanks'].includes(gameId) && words.length < 4) {
    showToast('Bu oyun için en az 4 kelime gerekiyor. Kelime seçiminizi değiştirin.', 'warning');
    return;
  }


  const dashboard = document.getElementById('dashboard-view');
  const playView = document.getElementById('game-play-view');
  dashboard.classList.add('hidden');
  playView.classList.remove('hidden');
  document.body.classList.add('in-game');
  HomeScreen.closePool();

  updateGameScore(0);
  const timerContainer = document.getElementById('game-timer-container');
  if (timerContainer) timerContainer.classList.add('hidden');
  const livesContainer = document.getElementById('game-lives-container');
  if (livesContainer) livesContainer.classList.add('hidden');

  if (currentGameInstance && typeof currentGameInstance.destroy === 'function') {
    currentGameInstance.destroy();
  }

  if (GAMES[gameId]) {
    currentGameInstance = new GAMES[gameId]();
    currentGameInstance.init(opts);
    if (currentGameInstance) BackButton.opened();   // init oyunu kapatmış olabilir
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    showToast('Bu oyun yakında eklenecektir!', 'info');
    closeGame();
  }
}

function closeGame() {
  // Ana menüye dönüldüğünde modül örneğini tamamen bırak: bir sonraki oyun
  // havuzunu doğrudan güncel filtre durumundan yeniden kurar.
  if (currentGameInstance && typeof currentGameInstance.destroy === 'function') {
    currentGameInstance.destroy();
  }
  currentGameInstance = null;
  const dashboard = document.getElementById('dashboard-view');
  const playView = document.getElementById('game-play-view');
  playView.classList.add('hidden');
  dashboard.classList.remove('hidden');
  document.body.classList.remove('in-game');
  updateHeaderBadges();
  if (AuthStore.deferred) AuthStore.reconnect();   // oyun sırasında ertelenen tazeleme
  window.scrollTo({ top: 0, behavior: 'smooth' });
  BackButton.closed();
}

// Telefonun / tarayıcının geri tuşu: oyundayken uygulamadan çıkmaz, ana ekrana döner.
// Oyun açıkken geçmişte tek bir ek kayıt durur; oyun başka yoldan kapanınca o kayıt geri alınır.
const BackButton = {
  own: false,          // bekleyen popstate bizim history.back() çağrımızdan mı?
  armed() { return !!(history.state && history.state.oyun); },
  opened() { if (!this.armed()) history.pushState({ oyun: true }, ''); },
  closed() {
    if (!this.armed() || this.own) return;
    this.own = true;
    history.back();
  },
  popped() {
    if (this.own) {
      this.own = false;
      if (currentGameInstance) this.opened();   // kapanır kapanmaz yeni oyun açıldıysa kaydı yeniden koy
      else if (HomeScreen.page !== 'bugun' && !(history.state && history.state.sayfa)) history.pushState({ sayfa: HomeScreen.page }, '');
    } else if (currentGameInstance && !this.armed()) closeGame();
    else if (!currentGameInstance) HomeScreen.show((history.state && history.state.sayfa) || 'bugun');
  }
};
window.addEventListener('popstate', () => BackButton.popped());

// Yardımcı fonksiyon: Fisher-Yates karıştırma
function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Zorlu kelimeleri havuzun önüne alacak şekilde karıştırır — YALNIZCA
// "Sadece Zorlu Kelimelerle Çalış" filtresi AÇIKKEN. Filtre kapalıyken hiçbir
// yapay ağırlıklandırma/öncelik uygulanmaz; tam havuz eşit ihtimalle karışır.
function prioritizedShuffle(array) {
  const arr = Array.isArray(array) ? array : [];
  if (arr.length === 0) return [];
  if (!WordStore.useOnlyDifficult) return shuffleArray(arr);
  const difficult = arr.filter(w => w && (w.wrongCount || 0) > 0);
  const rest = arr.filter(w => !w || (w.wrongCount || 0) <= 0);
  if (difficult.length === 0 || rest.length === 0) return shuffleArray(arr);
  return [...shuffleArray(difficult), ...shuffleArray(rest)];
}

// Oturum için N kelime seçer. Filtre kapalıyken tam havuzdan EŞİT ihtimalle
// rastgele örnekler (zorlu kelimeler öne alınmaz); "Sadece Zorlu" filtresi
// açıkken zorlu kelimelere öncelik verir. Böylece filtre kapalıyken oyunlar
// yalnızca zorlu kelimeleri sormaz.
function pickSessionWords(pool, count) {
  const arr = Array.isArray(pool) ? pool : [];
  if (arr.length === 0) return [];
  if (WordStore.useOnlyDifficult) return prioritizedShuffle(arr).slice(0, count);
  return getRandomSample(arr, count);
}

// Yardımcı fonksiyon: 5000+ kelimelik büyük havuzdan O(1) maliyetle N adet rastgele örnekleme (Random Sampling)
function getRandomSample(array, count) {
  if (!Array.isArray(array) || array.length <= count) {
    return shuffleArray(array || []);
  }
  const result = [];
  const taken = new Set();
  const len = array.length;
  while (result.length < count && taken.size < len) {
    const idx = Math.floor(Math.random() * len);
    if (!taken.has(idx)) {
      taken.add(idx);
      result.push(array[idx]);
    }
  }
  return result;
}

// ============================================================================
// MODÜL 1: KELİME KARTLARI (FLASHCARDS)
// ============================================================================
// Kelime Kartları ayarları (localStorage'da kalıcı)
const FlashcardSettings = {
  KEY: 'flashcards_settings_v1',
  dir: 'en-tr',        // 'en-tr' | 'tr-en' | 'mixed'
  size: 20,            // 10 | 20 | 30 | 50
  autoSpeak: false,
  mode: 'rastgele',       // aşağıdaki MODES'tan biri
  SIZES: [10, 20, 30, 50],
  // Zorluk modu: deste yalnızca bu seviyelerin (levelOf) kelimelerinden kurulur
  MODES: [
    { id: 'isinma', name: 'Isınma', levels: [1, 2] },
    { id: 'tempo', name: 'Tempo', levels: [3] },
    { id: 'zirve', name: 'Zor', levels: [4, 5] },
    { id: 'rastgele', name: 'Rastgele', levels: [1, 2, 3, 4, 5] }
  ],
  load() {
    try {
      const o = JSON.parse(localStorage.getItem(this.KEY) || '{}') || {};
      if (['en-tr', 'tr-en', 'mixed'].includes(o.dir)) this.dir = o.dir;
      if (this.SIZES.includes(o.size)) this.size = o.size;
      if (typeof o.autoSpeak === 'boolean') this.autoSpeak = o.autoSpeak;
      if (this.MODES.some(m => m.id === o.mode)) this.mode = o.mode;
    } catch (e) { /* yoksay */ }
    return this;
  },
  save() {
    try { localStorage.setItem(this.KEY, JSON.stringify({ dir: this.dir, size: this.size, autoSpeak: this.autoSpeak, mode: this.mode })); } catch (e) { /* yoksay */ }
  }
};

class FlashcardsGame {
  // Kelime Kartları: tam ekran, seviye renginde tek kart. Önce "Cevabı gör", sonra Zorlandım / Biliyorum
  // (düğme, kaydırma ya da ← →). "Zorlandım" denen kart aynı destede birkaç kart sonra tekrar gelir
  // (en çok 3 kez); bu tekrarlar hafıza motorunu ilerletmez. Kelime türü (fiil/isim) GÖSTERİLMEZ.
  constructor(words, opts = {}) {
    this.settings = FlashcardSettings.load();
    this.sourceWords = Array.isArray(words) && words.length ? words.slice() : null;
    this.isRetry = !!this.sourceWords;
    this.skipSetup = !!opts.skipSetup || this.isRetry;
    this.queue = [];               // { word, dir, repeat, res: 'k' | 'h', sentence }
    this.currentIndex = 0;
    this.isFlipped = false;
    this.first = new Map();        // id → ilk karar: 'known' | 'hard'
    this.saved = new Set();        // 'id:known' / 'id:hard': geri dönülünce aynı karar ikinci kez kaydedilmez
    this.learned = new Set();      // ilk seferde zorlanıp tekrarda bilinenler
    this.stageBefore = new Map();  // id → destenin başındaki hafıza aşaması
    this.busy = false;
    this.drag = null;
    this.keyHandler = (e) => this.onKey(e);
    this.reduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
  }

  static MAX_REPEAT = 3;
  static REPEAT_GAP = 4;
  static MAX_TICKS = 24;           // daha uzun destede çizgiler yerine tek çubuk + sayı
  static ICONS = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.500 9.700l5.900-.8z"/>',
    sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11"/>',
    undo: '<path d="M8 6L4 10l4 4"/><path d="M4 10h10a5.500 5.500 0 010 11h-2"/>'
  };

  init() {
    setGameHeader('Kelime Kartları', 'Önce hatırlayın, sonra cevabı görün');
    window.addEventListener('keydown', this.keyHandler);
    // Örnek cümle: inmezse kart cümlesiz çalışır
    SentenceBank.load().then(() => { if (!this.closed) this.fillSentence(); });
    if (this.skipSetup) this.startDeck();
    else this.renderSetup();
  }

  get stage() { return document.getElementById('game-stage'); }
  get root() { return document.getElementById('wk'); }
  get card() { return document.getElementById('wk-card'); }
  get entry() { return this.queue[this.currentIndex]; }
  get knownCount() { let n = 0; this.first.forEach(v => { if (v === 'known') n++; }); return n; }

  icon(name) {
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FlashcardsGame.ICONS[name]}</svg>`;
  }

  // Bütün ekranlar aynı çerçevede: üst çubuk + içerik + alt düğmeler
  frame(middle, right, body, foot) {
    const stage = this.stage;
    if (!stage) return false;
    stage.innerHTML = `
      <div class="wk" id="wk"><div class="wk-in">
        <div class="wk-top">
          <button type="button" class="wk-round" id="wk-exit" aria-label="Menüye dön">${this.icon('back')}</button>
          ${middle}${right}
        </div>
        ${body}
        <div class="wk-foot" id="wk-foot">${foot}</div>
      </div></div>`;
    this.on('wk-exit', () => closeGame());
    return true;
  }

  on(id, fn) {
    const el = document.getElementById(id);
    // Fareyle/dokunarak basılan düğmede odak kalmasın: Boşluk tuşu yine kartı çevirsin
    if (el) el.addEventListener('click', (e) => { if (e.detail) el.blur(); fn(e); });
  }

  // ------------------------------------------------------------- Ayar ekranı
  renderSetup() {
    const s = this.settings;
    const opt = (group, value, label, active, title = '') => `
      <button type="button" class="fc-opt ${active ? 'active' : ''}" aria-pressed="${active}" ${title ? `aria-label="${title}"` : ''} data-group="${group}" data-value="${value}"><b>${label}</b></button>`;
    const now = this.activeMode();
    const mode = (m) => {
      const n = this.modeWords(m).length, l = m.levels;
      return `<button type="button" class="fc-opt fc-mode ${m === now ? 'active' : ''}" aria-pressed="${m === now}" data-group="mode" data-value="${m.id}" ${n ? '' : 'disabled'}>
        <b>${m.name}</b><i>${l.length === 5 ? '' : l.map(x => `<u data-level="${x}"></u>`).join('')}</i>
        <span>${l.length === 5 ? 'Bütün seviyeler' : `Seviye ${l.join('-')}`}</span><span>${n} kelime</span></button>`;
    };
    const ok = this.frame('<h1 class="wk-mid wk-title">Kelime Kartları</h1>', '', `
      <div class="wk-page fc-setup">
        <h2>Mod</h2>
        <div class="fc-opts cols-2">${FlashcardSettings.MODES.map(mode).join('')}</div>
        <h2>Yön</h2>
        <div class="fc-opts cols-3">
          ${opt('dir', 'en-tr', 'İng → Türk', s.dir === 'en-tr', 'İngilizceden Türkçeye')}
          ${opt('dir', 'tr-en', 'Türk → İng', s.dir === 'tr-en', 'Türkçeden İngilizceye')}
          ${opt('dir', 'mixed', 'Karışık', s.dir === 'mixed')}
        </div>
        <h2>Kart sayısı</h2>
        <div class="fc-opts cols-4">
          ${FlashcardSettings.SIZES.map(n => opt('size', n, n, s.size === n)).join('')}
        </div>
        <label class="fc-toggle">
          <input type="checkbox" id="fc-auto-speak" ${s.autoSpeak ? 'checked' : ''}>
          <span>İngilizce kelimeyi kendiliğinden seslendir</span>
        </label>
      </div>`, '<button type="button" id="fc-start" class="wk-main">Başla</button>');
    if (!ok) return;
    const root = this.root;
    root.querySelectorAll('.fc-opt').forEach(b => b.addEventListener('click', () => {
      const g = b.dataset.group;
      root.querySelectorAll(`.fc-opt[data-group="${g}"]`).forEach(x => {
        x.classList.toggle('active', x === b);
        x.setAttribute('aria-pressed', x === b);
      });
      if (g === 'dir') s.dir = b.dataset.value;
      else if (g === 'mode') s.mode = b.dataset.value;
      else s.size = Number(b.dataset.value);
      s.save();
      AudioService.playSfx('click');
    }));
    const auto = document.getElementById('fc-auto-speak');
    auto.addEventListener('change', () => { s.autoSpeak = auto.checked; s.save(); });
    this.on('fc-start', () => this.startDeck());
  }

  pickDir() {
    const d = this.settings.dir;
    if (d === 'mixed') return Math.random() < 0.5 ? 'en-tr' : 'tr-en';
    return d;
  }

  modeWords(mode) { return WordStore.getWords().filter(w => mode.levels.includes(this.levelOf(w))); }

  // Seçili mod; aktif havuzda (ör. Özel filtre) o seviyeden kelime yoksa "Rastgele" (seçim silinmez)
  activeMode() {
    const M = FlashcardSettings.MODES, m = M.find(x => x.id === this.settings.mode);
    return m && this.modeWords(m).length ? m : M[M.length - 1];
  }

  startDeck() {
    // Aynı İngilizce kelime (ör. listede iki kez kayıtlı) bir destede yalnızca bir kez gelir;
    // hafıza motoru da kelimeyi İngilizce yazımıyla tanır.
    const uniqueByEn = (list) => {
      const seen = new Set();
      return list.filter(w => { const k = normEn(w.en); if (!k || seen.has(k)) return false; seen.add(k); return true; });
    };
    const words = this.sourceWords
      ? uniqueByEn(this.sourceWords)
      : uniqueByEn(WordProgress.order(uniqueByEn(this.modeWords(this.activeMode())), { gameType: 'flashcards', limit: this.settings.size }));
    this.queue = words.map(w => ({ word: w, dir: this.pickDir(), repeat: 0 }));
    this.currentIndex = 0;
    this.first.clear();
    this.saved.clear();
    this.learned.clear();
    this.stageBefore = new Map(words.map(w => [String(w.id), WordProgress.stageOf(w)]));
    // Eş anlamlıların Türkçesini göstermek için tüm geçerli kelimeler (filtreden bağımsız)
    this.meaningOf = new Map();
    WordStore.getDistractorPool().forEach(w => {
      const k = normEn(w.en);
      if (k && !this.meaningOf.has(k)) this.meaningOf.set(k, w.tr);
    });
    this.render();
  }

  // -------------------------------------------------------------- Kart çizimi
  levelOf(word) { return Math.min(5, Math.max(1, Number(word.ydsLevel) || 1)); }

  // Yer kaplamasın diye çipte yalnızca İngilizce yazılır; havuzda Türkçesi olan çipe dokununca
  // anlamlarının TAMAMI altında gösterilir (kesme yok).
  synonymsHtml(word) {
    const own = normEn(word.en);
    const clean = (list, max) => {
      const l = (Array.isArray(list) ? list : []).map(x => String(x || '').trim()).filter(x => x && normEn(x) !== own);
      return l.filter((x, i) => l.findIndex(y => normEn(y) === normEn(x)) === i).slice(0, max);
    };
    const chip = (x) => {
      const tr = this.meaningOf && this.meaningOf.get(normEn(x));
      return tr
        ? `<button type="button" class="wk-chip has-tr" data-en="${escapeHtml(x)}" data-tr="${escapeHtml(tr)}">${escapeHtml(x)}</button>`
        : `<span class="wk-chip">${escapeHtml(x)}</span>`;
    };
    const row = (title, list) => list.length ? `<h3>${title}</h3><div class="wk-chips">${list.map(chip).join('')}</div>` : '';
    const html = row('Eş anlamlı', clean(word.synonyms, 5)) + row('Zıt anlamlı', clean(word.antonyms, 3));
    return html ? `<div class="wk-syn">${html}<p id="wk-syn-tr" aria-live="polite"></p></div>` : '';
  }

  // Uzun metin küçülür ama kesilmez
  fit(text, sizes) {
    const n = String(text || '').length;
    return sizes[n > 150 ? 4 : n > 80 ? 3 : n > 44 ? 2 : n > 24 ? 1 : 0];
  }

  ticksHtml() {
    const n = this.queue.length, i = this.currentIndex;
    const label = `aria-label="Kart ${i + 1} / ${n}"`;
    if (n > FlashcardsGame.MAX_TICKS) {
      return `<div class="wk-mid wk-bar" role="img" ${label}><i><b style="width:${(i / n) * 100}%"></b></i><span>${i + 1} / ${n}</span></div>`;
    }
    return `<div class="wk-mid wk-ticks" role="img" ${label}>${this.queue.map((e, j) => `<i class="${j === i ? 'now' : e.res || ''}"></i>`).join('')}</div>`;
  }

  render() {
    if (!this.stage) return;
    if (!this.queue.length) {
      this.frame('<div class="wk-mid"></div>', '', '<div class="wk-page"><h1>Kelime bulunamadı</h1><p>Çalışılacak kelime yok.</p></div>', '');
      return;
    }
    const entry = this.entry, word = entry.word;
    const enFront = entry.dir === 'en-tr';
    this.isFlipped = false;
    this.drag = null;
    updateGameScore(this.knownCount);

    const len = Math.max(6, ...String(word.en).split(/[\s-]+/).map(t => t.length));
    const listen = `<button type="button" class="wk-sound" data-say aria-label="Dinle" title="Dinle (S)">${this.icon('sound')}</button>`;
    const next = [2, 1].map(d => this.queue[this.currentIndex + d]
      ? `<div class="wk-next" data-level="${this.levelOf(this.queue[this.currentIndex + d].word)}" style="--d:${d}"></div>` : '').join('');
    const ok = this.frame(this.ticksHtml(),
      `<button type="button" class="wk-round" id="fc-star-btn" aria-label="Özel listeye ekle ya da çıkar">${this.icon('star')}</button>`, `
      <div class="wk-scene" id="wk-scene">
        ${next}
        <div class="wk-card" id="wk-card" data-level="${this.levelOf(word)}">
          <div class="wk-flip" id="wk-flip">
            <div class="wk-edge wk-shadow" style="--z:-2px"></div><div class="wk-edge" style="--z:0px"></div><div class="wk-edge" style="--z:2px"></div>
            <div class="wk-face wk-front">
              <div class="wk-info"><span>Seviye ${this.levelOf(word)}${entry.repeat ? ' · Tekrar' : ''}</span><span>${WordProgress.STAGE_NAMES[WordProgress.stageOf(word)]}</span></div>
              ${enFront
                ? `<div class="wk-ask"><div class="wk-word" style="--len:${len};--max:${this.fit(word.en, [58, 40, 32, 28, 24])}px">${escapeHtml(word.en)}</div>${word.ipa ? `<div class="wk-ipa">[${escapeHtml(word.ipa)}]</div>` : ''}</div>${listen}`
                : `<div class="wk-ask"><div class="wk-mean" style="font-size:${this.fit(askTr(word), [40, 34, 28, 22, 18])}px">${escapeHtml(askTr(word))}</div></div>`}
            </div>
            <div class="wk-face wk-back" inert>
              <div class="wk-strip"><b>${escapeHtml(word.en)}</b>${listen}</div>
              <div class="wk-body">
                <div class="wk-mean" style="font-size:${this.fit(word.tr, [32, 28, 24, 21, 19])}px">${escapeHtml(word.tr)}</div>
                <div id="wk-sent"></div>
                ${this.synonymsHtml(word)}
                ${hardWordLearnButtonHtml(word)}
              </div>
            </div>
          </div>
          <div class="wk-label wk-label-know">Biliyorum</div>
          <div class="wk-label wk-label-hard">Zorlandım</div>
        </div>
      </div>`, '');
    if (!ok) return;
    if (window.lucide) window.lucide.createIcons();   // "Bunu Öğrendim" düğmesinin simgesi
    this.fillSentence();
    this.renderStar();
    this.renderFoot();
    this.bindCard();
    if (this.settings.autoSpeak && enFront) this.speakSoon(word);
  }

  fillSentence() {
    const box = document.getElementById('wk-sent'), entry = this.entry;
    if (!box || !entry) return;
    if (!entry.sentence) entry.sentence = SentenceBank.get(entry.word);
    const s = entry.sentence;
    if (!s) return;
    box.innerHTML = `<p class="wk-en">${SentenceBank.filled(s)}</p><p class="wk-tr">${escapeHtml(s.tr)}</p>`;
  }

  renderStar() {
    const b = document.getElementById('fc-star-btn');
    if (!b || !this.entry) return;
    const on = WordStore.isInStudyList(this.entry.word.en);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  }

  // Cevap görülmeden "Biliyorum / Zorlandım" denemez
  renderFoot() {
    const foot = document.getElementById('wk-foot');
    if (!foot) return;
    foot.innerHTML = this.isFlipped ? `
      <button type="button" id="mark-unknown-btn" class="wk-dark" title="Zorlandım (←)">Zorlandım</button>
      <button type="button" id="prev-card-btn" class="wk-dark wk-undo" aria-label="Önceki kart" title="Önceki kart (B)" ${this.currentIndex ? '' : 'disabled'}>${this.icon('undo')}</button>
      <button type="button" id="mark-known-btn" class="wk-main" title="Biliyorum (→)">Biliyorum</button>`
      : '<button type="button" id="flip-card-btn" class="wk-main" title="Cevabı gör (Boşluk)">Cevabı gör</button>';
    this.on('flip-card-btn', () => this.flip());
    this.on('mark-known-btn', () => this.answer('known'));
    this.on('mark-unknown-btn', () => this.answer('hard'));
    this.on('prev-card-btn', () => this.back());
  }

  speakSoon(word) {
    clearTimeout(this.speakTimer);
    this.speakTimer = setTimeout(() => { if (this.entry && this.entry.word === word) AudioService.speak(word.en); }, 350);
  }

  bindCard() {
    const card = this.card, word = this.entry.word;
    this.on('fc-star-btn', () => { toggleStudyListHandler(word.en); this.renderStar(); });
    card.querySelectorAll('[data-say]').forEach(b => b.addEventListener('click', (e) => { if (e.detail) b.blur(); AudioService.speak(word.en); }));
    card.querySelectorAll('.wk-chip.has-tr').forEach(b => b.addEventListener('click', () => {
      document.getElementById('wk-syn-tr').textContent = `${b.dataset.en}: ${b.dataset.tr}`;
    }));

    card.addEventListener('pointerdown', (e) => {
      if (this.busy || this.drag || e.button > 0 || e.target.closest('button')) return;
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, far: 0, t: performance.now() };
      card.classList.add('dragging');
      try { card.setPointerCapture(e.pointerId); } catch (err) { /* yoksay */ }
    });
    card.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d) {
        if (e.pointerType !== 'mouse' || this.busy) return;
        const r = card.parentElement.getBoundingClientRect();
        this.tilt((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
        return;
      }
      if (d.id !== e.pointerId) return;
      d.dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      d.far = Math.max(d.far, Math.hypot(d.dx, dy));
      if (this.isFlipped) this.pull(d.dx, dy);
      else this.tilt(d.dx / card.offsetWidth, dy / card.offsetHeight);   // cevap görülmeden kart kaydırılmaz
    });
    const end = (e) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      card.classList.remove('dragging');
      const up = e.type === 'pointerup';   // iptal (sayfa kaydırma, bildirim) cevap sayılmaz
      const fast = Math.abs(d.dx) > 50 && performance.now() - d.t < 250;
      if (up && this.isFlipped && (Math.abs(d.dx) > Math.min(110, card.offsetWidth * 0.3) || fast)) {
        this.answer(d.dx > 0 ? 'known' : 'hard');
        return;
      }
      this.pull(0, 0);
      this.tilt(0, 0);
      if (up && d.far < 8) this.flip();
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
    card.addEventListener('pointerleave', () => { if (!this.drag && !this.busy) this.tilt(0, 0); });
  }

  setVars(vars) {
    const card = this.card;
    if (card) Object.keys(vars).forEach(k => card.style.setProperty(k, vars[k]));
  }

  tilt(x, y) {
    if (this.reduced) return;
    const c = (v) => Math.max(-0.7, Math.min(0.7, v));
    this.setVars({ '--ry': `${(c(x) * 8).toFixed(2)}deg`, '--rx': `${(-c(y) * 6).toFixed(2)}deg` });
  }

  pull(dx, dy) {
    const k = Math.min(1, Math.abs(dx) / 110);
    this.setVars({ '--x': `${dx}px`, '--y': `${dy * 0.2}px`, '--rz': `${dx * 0.045}deg`, '--ry': `${dx * 0.07}deg`,
      '--know': dx > 0 ? k : 0, '--hard': dx < 0 ? k : 0 });
  }

  flip() {
    if (this.busy || !this.card) return;
    this.isFlipped = !this.isFlipped;
    document.getElementById('wk-flip').classList.toggle('flipped', this.isFlipped);
    this.card.querySelector('.wk-front').inert = this.isFlipped;
    this.card.querySelector('.wk-back').inert = !this.isFlipped;
    this.renderFoot();
    AudioService.playSfx('click');
    // Türkçe→İngilizce kartta İngilizce cevap arka yüzdedir: çevrilince seslendir
    if (this.settings.autoSpeak && this.entry.dir === 'tr-en' && this.isFlipped) this.speakSoon(this.entry.word);
  }

  // Bu kelime için mevcut karttan sonra bekleyen tekrar var mı?
  pendingRepeatIndex(id) {
    for (let i = this.currentIndex + 1; i < this.queue.length; i++) {
      if (String(this.queue[i].word.id) === id) return i;
    }
    return -1;
  }

  answer(kind) {
    const entry = this.entry;
    if (this.busy || !entry || !this.isFlipped) return;
    const word = entry.word;
    const id = String(word.id);
    const known = kind === 'known';
    this.busy = true;
    entry.res = known ? 'k' : 'h';

    if (entry.repeat === 0) {
      // Geri dönüp aynı kararı yeniden vermek ikinci kez kaydedilmez
      if (!this.saved.has(`${id}:${kind}`)) {
        this.saved.add(`${id}:${kind}`);
        if (known) WordStore.recordSuccess(word.id, 'flashcards');
        else WordStore.recordMistake(word.id, 'flashcards');
      }
      this.first.set(id, kind);
    }
    if (known) {
      if (entry.repeat === 0) {
        // Geri dönüp kararı değiştirdiyse bekleyen tekrarları kaldır
        let i;
        while ((i = this.pendingRepeatIndex(id)) !== -1) this.queue.splice(i, 1);
      } else {
        // Aynı destedeki tekrar: yalnızca "görüldü" (aynı gün ilerletmez)
        if (!entry.practiced) WordStore.recordSuccess(word.id, 'flashcards', 'practice');
        entry.practiced = true;
        this.learned.add(id);
      }
      AudioService.playSfx('correct');
    } else {
      this.learned.delete(id);
      if (entry.repeat < FlashcardsGame.MAX_REPEAT && this.pendingRepeatIndex(id) === -1) {
        const at = Math.min(this.queue.length, this.currentIndex + 1 + FlashcardsGame.REPEAT_GAP);
        this.queue.splice(at, 0, { word, dir: entry.dir, repeat: entry.repeat + 1 });
      }
      AudioService.playSfx('wrong');
    }
    updateGameScore(this.knownCount);

    const card = this.card;
    const go = () => { this.busy = false; this.advance(); };
    if (!card || this.reduced) { this.flyTimer = setTimeout(go, 120); return; }
    card.classList.remove('dragging');
    this.setVars(known ? { '--know': 1, '--hard': 0 } : { '--hard': 1, '--know': 0 });
    // Kısa bir an kararı göster, sonra kart uçarken arkadakiler öne gelsin
    this.flyTimer = setTimeout(() => {
      const s = known ? 1 : -1;
      this.setVars({ '--x': `${s * 620}px`, '--rz': `${s * 20}deg`, '--ry': `${s * 35}deg` });
      document.querySelectorAll('.wk-next').forEach(n => n.style.setProperty('--d', Number(n.style.getPropertyValue('--d')) - 1));
      this.flyTimer = setTimeout(go, 340);
    }, 140);
  }

  back() {
    if (this.busy || this.currentIndex === 0) return;
    this.currentIndex--;
    AudioService.playSfx('click');
    this.render();
  }

  advance() {
    if (this.currentIndex < this.queue.length - 1) {
      this.currentIndex++;
      this.render();
    } else {
      AudioService.playSfx('win');
      if (WordProgress.flush) WordProgress.flush();
      this.renderComplete();
    }
  }

  onKey(e) {
    // Basılı tutulan tuş ve Ctrl/Alt kısayolları (ör. Alt+← = önceki sayfa) cevap sayılmaz
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !this.card || this.busy) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    const k = String(e.key || '').toLowerCase();
    if (k === ' ' || k === 'enter') {
      if (t && t.closest && t.closest('button')) return;   // klavyeyle seçilmiş düğme kendi işini yapar
      e.preventDefault();
      this.flip();
    } else if (k === 'arrowright') { e.preventDefault(); this.answer('known'); }
    else if (k === 'arrowleft') { e.preventDefault(); this.answer('hard'); }
    else if (k === 's') { if (this.isFlipped || this.entry.dir === 'en-tr') AudioService.speak(this.entry.word.en); }   // cevabı söylemesin
    else if (k === 'b') this.back();
  }

  // ------------------------------------------------------------- Bitiş ekranı
  progressSummary(words) {
    const now = Date.now();
    const end = new Date(); end.setHours(23, 59, 59, 999); end.setDate(end.getDate() + 1);
    let moved = 0, dueSoon = 0;
    words.forEach(w => {
      if (WordProgress.stageOf(w) > (this.stageBefore.get(String(w.id)) || 0)) moved++;
      const p = WordProgress.get(w);
      if (p && p.due > now && p.due <= end.getTime()) dueSoon++;
    });
    return { moved, dueSoon };
  }

  renderComplete() {
    const words = [];
    const seen = new Set();
    this.queue.forEach(e => { const id = String(e.word.id); if (!seen.has(id)) { seen.add(id); words.push(e.word); } });
    const isHard = (w) => this.first.get(String(w.id)) === 'hard';
    const hard = words.filter(isHard);
    const { moved, dueSoon } = this.progressSummary(words);
    const row = (w) => `<div class="wk-row" data-level="${this.levelOf(w)}"><b>${escapeHtml(w.en)}</b><span>${escapeHtml(w.tr)}</span>
      <em>${!isHard(w) ? 'Bildiniz' : this.learned.has(String(w.id)) ? 'Tekrarda bildiniz' : 'Zorlandınız'}</em></div>`;
    const ok = this.frame('<div class="wk-mid"></div>', '<button type="button" id="fc-settings" class="wk-link">Ayarlar</button>', `
      <div class="wk-page wk-end">
        <h1>Deste bitti</h1>
        <p>${words.length} kelimenin ${this.knownCount} tanesini ilk seferde bildiniz.</p>
        <dl><div><dt>Aşama atlayan</dt><dd>${moved}</dd></div><div><dt>Yarına kadar tekrar edilecek</dt><dd>${dueSoon}</dd></div></dl>
        <div class="wk-rows">${hard.map(row).join('')}${words.filter(w => !isHard(w)).map(row).join('')}</div>
        <p class="wk-note">Kartlar bir kelimeyi en çok "${WordProgress.STAGE_NAMES[1]}" aşamasına taşır. Sonrası için test oyunlarını oyna.</p>
      </div>`, hard.length
      ? '<button type="button" id="fc-new-deck" class="wk-dark">Yeni deste</button><button type="button" id="fc-retry-hard" class="wk-main">Zorlandıklarım</button>'
      : '<button type="button" id="fc-new-deck" class="wk-main">Yeni deste</button>');
    if (!ok) return;
    this.on('fc-retry-hard', () => this.restart(shuffleArray(hard.slice()), { skipSetup: true }));
    this.on('fc-new-deck', () => this.restart(null, { skipSetup: true }));
    this.on('fc-settings', () => this.restart(null, {}));
  }

  restart(words, opts) {
    this.destroy();
    currentGameInstance = new FlashcardsGame(words, opts);
    currentGameInstance.init();
  }

  destroy() {
    this.closed = true;
    clearTimeout(this.flyTimer);
    clearTimeout(this.speakTimer);
    window.removeEventListener('keydown', this.keyHandler);
    const root = this.root;
    if (root) root.remove();
  }
}

// ============================================================================
// MODÜL 2: ÇOKTAN SEÇMELİ (MULTIPLE CHOICE)
// ============================================================================
// ============================================================================
// ORTAK AYAR & YARDIMCILAR (Çoktan Seçmeli Test + Eşleştirme + Dashboard)
// ============================================================================

// İngilizce kelime türünü Türkçe etikete çevirir
function posLabelTr(pos) {
  const map = {
    'Verb': 'Fiil', 'Noun': 'İsim', 'Adj': 'Sıfat', 'Adv': 'Zarf',
    'Phrasal Verb': 'Deyimsel Fiil', 'Conjunction': 'Bağlaç', 'Preposition': 'Edat'
  };
  return map[pos] || (pos ? String(pos) : 'Kelime');
}

// Kelime türünü belirle: DB alanı varsa onu normalize et, yoksa ek/kök sezgisiyle tespit et
function resolveWordPos(word) {
  if (!word) return '';
  const raw = String(word.partOfSpeech || word.part_of_speech || word.pos || '').trim();
  if (raw) {
    const lower = raw.toLowerCase();
    if (lower.includes('phrasal')) return 'Phrasal Verb';
    if (lower.startsWith('verb') || lower === 'fiil') return 'Verb';
    if (lower.startsWith('noun') || lower === 'isim' || lower === 'isim') return 'Noun';
    if (lower.startsWith('adj') || lower === 'sıfat' || lower === 'sifat') return 'Adj';
    if (lower.startsWith('adv') || lower === 'zarf') return 'Adv';
    if (lower.startsWith('conj') || lower === 'bağlaç' || lower === 'baglac') return 'Conjunction';
    if (lower.startsWith('prep') || lower === 'edat') return 'Preposition';
    return raw;
  }
  const en = String(word.en || '').toLowerCase();
  const tr = String(word.tr || '').trim();
  const firstTr = tr.split(',')[0].trim();
  if (/\s/.test(en)) return 'Phrasal Verb';
  if (/(tion|sion|ment|ness|ity|ance|ence|ship|hood|ism|ist|age|ure|ology)$/.test(en)) return 'Noun';
  if (/(ous|ful|ive|able|ible|al|ic|ish|less|ant|ent)$/.test(en)) return 'Adj';
  if (/ly$/.test(en) && en.length > 4) return 'Adv';
  if (/(mak|mek)$/.test(firstTr)) return 'Verb';
  return 'Noun';
}

// --- Çok anlamlı kelimeler ---
// Veritabanında bir kelimenin anlamları virgülle/noktalı virgülle girilir:
// "doğru, kesin; tam" → {doğru, kesin, tam}. Ekranda HER ZAMAN tamamı gösterilir;
// bu küme yalnızca karşılaştırma içindir (iki kelime ortak bir anlam taşıyor mu?).
function meaningSet(tr) {
  return new Set(String(tr == null ? '' : tr)
    .split(/[,;\/]/)
    .map(x => x.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr'))
    .filter(Boolean));
}
function meaningsOverlap(a, b) {
  for (const x of a) if (b.has(x)) return true;
  return false;
}
// SORU ve ŞIKLARDA kullanılacak Türkçe metin: "(çoğul: diagnoses) teşhis" gibi parantezler İngilizce kelimeyi yazıp
// cevabı ele verir; yalnızca o İngilizce sözcük "…" olur, anlamlar aynen kalır. Açıklamalarda her zaman w.tr gösterilir.
function askTr(w) {
  const tr = String((w && w.tr) || '');
  if (!tr.includes('(')) return tr;
  const stems = String(w.en || '').toLowerCase().split(/[^a-z']+/).filter(x => x.length > 2 && !/^(for|from|with|into|upon|the)$/.test(x));
  const own = (x) => stems.some(s => x === s || (x.startsWith(s) && /^(s|es|d|ed|ing)$/.test(x.slice(s.length))) || (s.endsWith('y') && x === s.slice(0, -1) + 'ies'));
  return tr.replace(/\([^)]*\)/g, m => m
    .replace(/(çoğul|tekil):\s*[a-z][a-z' -]*/gi, '$1: …')
    .replace(/[a-zA-Z']+(?![a-zA-ZçğıöşüÇĞİÖŞÜâîû])/g, x => (own(x.toLowerCase()) ? '…' : x)));
}
// Aramada Türkçe harf farkı sayılmaz: "vazgecmek" = "vazgeçmek", "ISIK" = "ışık", "hâl" = "hal"
const foldTr = (s) => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
const normEn = (s) => String(s == null ? '' : s).trim().toLowerCase();

// Bir kelime, doğru cevapla karıştırılmadan çeldirici olabilir mi?
// - Aynı İngilizce kelime (ör. kütüphane + kendi kopyası) olamaz.
// - Doğru kelimeyle ORTAK bir Türkçe anlamı olan kelime olamaz; aksi halde soruda
//   iki doğru cevap olur (ör. "abundant = bol" sorusunda "plentiful = bol, çok").
function isSafeDistractor(w, correctWord, correctMeanings) {
  if (!w || String(w.id) === String(correctWord.id)) return false;
  if (!normEn(w.en) || !String(w.tr || '').trim()) return false;
  if (normEn(w.en) === normEn(correctWord.en)) return false;
  return !meaningsOverlap(meaningSet(w.tr), correctMeanings);
}

// Aynı türden çeldirici tercih eden akıllı şık seçici.
// Verilen havuz yetmezse tüm kelimelerden tamamlar; böylece şık sayısı eksik kalmaz.
function pickDistractorWords(pool, correctWord, count, side) {
  const targetPos = resolveWordPos(correctWord);
  const correctMeanings = meaningSet(correctWord.tr);
  const textOf = (w) => side === 'tr' ? String(w.tr || '').trim().toLocaleLowerCase('tr') : normEn(w.en);
  const seen = new Set([textOf(correctWord)]);
  const usedMeanings = new Set(correctMeanings);
  const samePos = [];
  const otherPos = [];
  const consider = (list) => {
    (list || []).forEach(w => {
      if (!isSafeDistractor(w, correctWord, correctMeanings)) return;
      const key = textOf(w);
      if (!key || seen.has(key)) return;
      seen.add(key);
      (resolveWordPos(w) === targetPos ? samePos : otherPos).push(w);
    });
  };
  consider(pool);
  if (samePos.length + otherPos.length < count) consider(WordStore.getAllWords());
  // Çeldiriciler birbirleriyle de anlam paylaşmasın (aynı anlamlı iki yanlış şık olmasın)
  const out = [];
  for (const w of [...shuffleArray(samePos), ...shuffleArray(otherPos)]) {
    const ms = meaningSet(w.tr);
    if (meaningsOverlap(ms, usedMeanings)) continue;
    ms.forEach(m => usedMeanings.add(m));
    out.push(w);
    if (out.length === count) break;
  }
  if (out.length < count) {
    for (const w of [...samePos, ...otherPos]) {
      if (out.length === count) break;
      if (!out.includes(w)) out.push(w);
    }
  }
  return out;
}

// --- "Eş Anlamlılarla Çalış" modu ---
// Kapalıyken eş/zıt anlamlılar YALNIZCA Kelime Kartları'nda görünür. Açıkken ana ekranda yalnızca bu
// moda uygun oyunlar (SYN_GAMES) gösterilir; Çoktan Seçmeli, Günlük Tekrar, Zamana Karşı (klasik) ve Kelime Bombası
// kelimenin Türkçesi yerine İngilizce eş anlamlısını sorar ve yalnızca eş anlamlısı kayıtlı kelimeleri kullanır.
const SYN_GAMES = ['flashcards', 'multiple-choice', 'review-center', 'fill-blanks', 'time-attack', 'word-bomb', 'matching', 'word-arena'];
const SynonymMode = {
  KEY: 'synonym_mode_v1',
  on: false,
  get key() { return `${this.KEY}_${AuthStore.user ? AuthStore.user.id : 'guest'}`; },   // hesaba özel
  load() { try { this.on = localStorage.getItem(this.key) === '1'; } catch (e) { this.on = false; } return this; },
  set(v) { this.on = !!v; try { localStorage.setItem(this.key, this.on ? '1' : '0'); } catch (e) { /* yoksay */ } }
};

function synonymsOf(word) {
  const own = normEn(word && word.en);
  const out = [];
  for (const x of (word && Array.isArray(word.synonyms) ? word.synonyms : [])) {
    const v = String(x || '').trim();
    if (v && normEn(v) !== own && !out.some(o => normEn(o) === normEn(v))) out.push(v);
  }
  return out;
}

// Mod açıksa oyunun kelime havuzu: yalnızca eş anlamlısı olanlar. Mod kapalıysa ya da hiç yoksa null.
function synonymModeWords(words) {
  if (!SynonymMode.on) return null;
  const list = (words || []).filter(w => synonymsOf(w).length > 0);
  return list.length ? list : null;
}

// Ana ekran: mod açıkken uygun olmayan oyun kartlarını gizle (kategori sekmelerinden bağımsız sınıf).
function applySynonymModeToDashboard() {
  const on = SynonymMode.on;
  document.querySelectorAll('#game-modules-grid .game-card').forEach(card => {
    card.classList.toggle('syn-hidden', on && !SYN_GAMES.includes(card.getAttribute('data-game') || ''));
  });
  const grid = document.getElementById('game-modules-grid');
  let banner = document.getElementById('synonym-mode-banner');
  if (on && grid && !banner) {
    banner = document.createElement('div');
    banner.id = 'synonym-mode-banner';
    banner.className = 'syn-banner';
    banner.innerHTML = `<span>Oyunlar kelimenin eş anlamlısını soruyor. Buna uygun olmayan oyunlar gizli.</span>
      <button type="button" id="synonym-mode-off">Kapat</button>`;
    grid.parentNode.insertBefore(banner, grid);
    banner.querySelector('#synonym-mode-off').addEventListener('click', () => {
      const t = document.getElementById('synonym-mode-toggle');
      if (t) { t.checked = false; t.dispatchEvent(new Event('change')); }
    });
  } else if (!on && banner) {
    banner.remove();
  }
}

// "hamper ≈ ?" sorusu: doğru şık kelimenin eş anlamlılarından biri; çeldiriciler İngilizce kelimeler.
// Çeldirici; kelimenin/doğru cevabın eş veya zıt anlamlısı olamaz, onlarla ortak Türkçe anlam taşıyamaz
// (iki doğru şık olmasın) ve çeldiriciler birbirleriyle de anlam paylaşmaz.
function buildSynonymQuestion(word, count = 4) {
  const syns = synonymsOf(word);
  if (!syns.length) return null;
  const all = WordStore.getAllWords();
  const byEn = new Map();
  all.forEach(w => { const k = normEn(w.en); if (k && !byEn.has(k)) byEn.set(k, w); });
  const known = syns.filter(x => byEn.has(normEn(x)));
  const correct = shuffleArray(known.length && Math.random() < 0.7 ? known.slice() : syns.slice())[0];
  const correctWord = byEn.get(normEn(correct)) || null;
  const banned = new Set([normEn(word.en), ...syns.map(normEn),
    ...(Array.isArray(word.antonyms) ? word.antonyms : []).map(normEn)]);
  const avoid = meaningSet(word.tr);
  if (correctWord) meaningSet(correctWord.tr).forEach(m => avoid.add(m));
  // Şıklar aynı "biçimde" olsun (tek kelime / kalıp / parantezli) ki biçim cevabı ele vermesin
  const shape = (t) => (/\s/.test(t.trim()) ? 'm' : 's') + (/[()\/]/.test(t) ? 'p' : '');
  const want = shape(correct);
  // Tür tahmini YALNIZCA iç sıralama için (ekranda gösterilmez): fiil şıkkın yanında zarf olmasın
  const wantPos = resolveWordPos(correctWord || word);
  const same = [], other = [];
  for (const w of shuffleArray(all.slice())) {
    const k = normEn(w.en);
    if (!k || banned.has(k) || !String(w.tr || '').trim()) continue;
    const ws = synonymsOf(w).map(normEn);
    if (ws.includes(normEn(word.en)) || ws.includes(normEn(correct))) continue;
    if (Array.isArray(w.antonyms) && w.antonyms.map(normEn).includes(normEn(word.en))) continue;
    if (meaningsOverlap(meaningSet(w.tr), avoid)) continue;
    banned.add(k);
    (shape(w.en) === want && resolveWordPos(w) === wantPos ? same : other).push(w);
    if (same.length >= 40) break;
  }
  const used = new Set(avoid), picked = [];
  for (const w of [...same, ...other]) {
    const ms = meaningSet(w.tr);
    if (meaningsOverlap(ms, used)) continue;
    ms.forEach(m => used.add(m));
    picked.push(w);
    if (picked.length === count - 1) break;
  }
  if (picked.length < count - 1) return null;
  const options = shuffleArray([
    { text: correct, correct: true, isCorrect: true, tr: correctWord ? correctWord.tr : '' },
    ...picked.map(w => ({ text: w.en, correct: false, isCorrect: false, tr: w.tr, word: w }))
  ]);
  return { word, correct, correctTr: correctWord ? correctWord.tr : '', options };
}

// Cevaptan sonra gösterilen açıklama (anlamların TAMAMI)
function synonymExplainText(q) {
  return `${q.word.en} ≈ ${q.correct}${q.correctTr ? ` (${q.correctTr})` : ''} · ${q.word.en} = ${q.word.tr}`;
}

// --- Çoktan Seçmeli Test Ayarları (localStorage'da kalıcı) ---
const QuizSettings = {
  KEY: 'mc_quiz_settings_v1',
  direction: 'en-to-tr', // 'en-to-tr' | 'tr-to-en' | 'mixed'
  shortcutsEnabled: true,
  size: 15,
  mode: 'rastgele',         // FlashcardSettings.MODES'tan biri
  SIZES: [10, 15, 25],
  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (raw) {
        const o = JSON.parse(raw) || {};
        if (['en-to-tr', 'tr-to-en', 'mixed'].includes(o.direction)) this.direction = o.direction;
        if (typeof o.shortcutsEnabled === 'boolean') this.shortcutsEnabled = o.shortcutsEnabled;
        if (this.SIZES.includes(o.size)) this.size = o.size;
        if (FlashcardSettings.MODES.some(m => m.id === o.mode)) this.mode = o.mode;
      }
    } catch (e) { /* yoksay */ }
    return this;
  },
  save() {
    try {
      localStorage.setItem(this.KEY, JSON.stringify({
        direction: this.direction,
        shortcutsEnabled: this.shortcutsEnabled,
        size: this.size,
        mode: this.mode
      }));
    } catch (e) { /* yoksay */ }
  }
};

// --- Dashboard Kart Düzeni (sıralama + kilit) (localStorage'da kalıcı) ---
const DashboardLayout = {
  ORDER_KEY: 'dashboard_card_order',
  LOCK_KEY: 'dashboard_locked_cards',
  order: [],
  locked: new Set(),
  load() {
    try {
      const o = JSON.parse(localStorage.getItem(this.ORDER_KEY) || '[]');
      if (Array.isArray(o)) this.order = o.filter(x => typeof x === 'string');
    } catch (e) { this.order = []; }
    try {
      const l = JSON.parse(localStorage.getItem(this.LOCK_KEY) || '[]');
      if (Array.isArray(l)) this.locked = new Set(l.filter(x => typeof x === 'string'));
    } catch (e) { this.locked = new Set(); }
    return this;
  },
  save() {
    try { localStorage.setItem(this.ORDER_KEY, JSON.stringify(this.order)); } catch (e) { /* yoksay */ }
    try { localStorage.setItem(this.LOCK_KEY, JSON.stringify([...this.locked])); } catch (e) { /* yoksay */ }
  },
  isLocked(gameId) { return this.locked.has(gameId); },
  toggleLock(gameId) {
    if (this.locked.has(gameId)) this.locked.delete(gameId);
    else this.locked.add(gameId);
    this.save();
    return this.locked.has(gameId);
  },
  reset() {
    this.order = [];
    this.locked = new Set();
    this.save();
  }
};

// ============================================================================
// MODÜL 2: ÇOKTAN SEÇMELİ (MULTIPLE CHOICE)
// ============================================================================
// 3D soru kartı: fareyle hafif eğilme (dokunmatikte ve azaltılmış harekette yok)
// Aynı İngilizce kelimenin iki kaydı (kütüphane + kullanıcının kendi eklediği) turda bir kez sorulsun
function uniqueWords(list) {
  const seen = new Set();
  return list.filter(w => { const k = WordProgress.key(w); if (!k || seen.has(k)) return false; seen.add(k); return true; });
}

function attachCardTilt(scene, card, reduced) {
  if (!scene || !card || reduced) return;
  scene.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = scene.getBoundingClientRect();
    card.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width - 0.5) * 10).toFixed(2)}deg`);
    card.style.setProperty('--rx', `${((0.5 - (e.clientY - r.top) / r.height) * 8).toFixed(2)}deg`);
  });
  scene.addEventListener('pointerleave', () => { card.style.setProperty('--ry', '0deg'); card.style.setProperty('--rx', '0deg'); });
}

// Soru kartı ekranın üstünde kaldıysa ona geri kaydır (yapışkan başlığın altında kalacak şekilde)
function keepSceneVisible(scene, reduced) {
  if (!scene) return;
  const top = scene.getBoundingClientRect().top;
  if (top < 60) window.scrollBy({ top: top - 72, behavior: reduced ? 'auto' : 'smooth' });
}

// Çoktan Seçmeli (2D, tam ekran): üst yarı seviyenin rengi + soru, alt yarı koyu zeminde dört şık.
//  * Doğruda satır seviye rengine dolar, kendiliğinden ilerler. Yanlışta doğrusu, cümle ve seçilenin anlamı gösterilir, "Devam" beklenir.
//  * Doğru/yanlış renkle değil işaret + yazıyla anlatılır (kırmızı/yeşil seviye renkleriyle karışır).
class MultipleChoiceGame {
  static OPTION_COUNT = 4;
  static CORRECT_DELAY = 1250;      // doğru cevapta dolan satır bu kadar görünür
  static SYN_CORRECT_DELAY = 1900;  // eş anlamlı modunda açıklamayı okumaya zaman
  static WRONG_DELAY = 650;         // yanlışta önce şıklar işaretlenir, sonra açıklama gelir
  static ICONS = {
    ok: '<path d="M4 12.500l5.500 5.500L20 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>'
  };

  constructor() {
    this.settings = QuizSettings.load();
    const all = WordStore.getWords();
    // Eş Anlamlılarla Çalış: yalnızca eş anlamlısı olan kelimeler, soru "≈ ?" biçiminde
    const synWords = synonymModeWords(all);
    this.synMode = !!synWords;
    this.pool = synWords || all;      // aktif havuz (modla süzülmemiş)
    this.allWords = this.pool;
    // Oturum geçmişi: önceki testlerde görülen kelimeler (tekrar sormamak için)
    this.seenSessionWordIds = new Set();
    this.retryOnly = false;
    this.words = [];
    this.timeoutIds = [];
    this.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this._resetSessionState();
    this.phase = 'setup';
    this._bindKeyboard();
  }

  _resetSessionState() {
    this._clearTimeouts();
    this.currentIndex = 0;
    this.score = 0;
    this.streak = 0;
    this.maxCombo = 0;
    this.correctCount = 0;
    this.wrongCount = 0;
    this.wrongWords = [];
    this.answers = [];
    this.locked = false;
    this.awaitingContinue = false;
    this.answered = null;
    this.currentQuestion = null;
    this.phase = 'play';
  }

  // Görülmemiş kelimelerden hafıza motoru sırasıyla seçer. Havuz bir testi doldurmaya
  // yetmezse döngü baştan başlar ve eksik kısım tamamlanır. Aynı İngilizce kelime bir testte bir kez sorulur.
  _pickNewWords(count) {
    const selected = [], usedEn = new Set();
    const take = (pool) => {
      if (!pool.length) return;
      for (const w of WordProgress.order(pool, { gameType: 'multiple-choice', limit: count * 3, size: count - selected.length })) {
        if (selected.length >= count) return;
        const k = normEn(w.en);
        if (usedEn.has(k)) continue;
        usedEn.add(k); selected.push(w);
      }
    };
    take(this.allWords.filter(w => !this.seenSessionWordIds.has(String(w.id))));
    if (selected.length < count && this.seenSessionWordIds.size) {
      this.seenSessionWordIds.clear();
      take(this.allWords.filter(w => !usedEn.has(normEn(w.en))));
    }
    selected.forEach(w => this.seenSessionWordIds.add(String(w.id)));
    return selected;
  }

  _bindKeyboard() {
    this.keyboardHandler = (e) => this.onPhysicalKey(e);
    window.addEventListener('keydown', this.keyboardHandler);
  }

  onPhysicalKey(e) {
    if (this.phase !== 'play') return;
    // Ctrl+R (yenile), Ctrl+C (kopyala) gibi tarayıcı kısayollarını asla engelleme
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const key = String(e.key || '').toLowerCase();
    const enter = key === 'enter' || key === ' ';
    // Basılı tutulan tuş sonraki soruları cevaplamasın / açıklamayı atlatmasın
    if (e.repeat) { if (enter) e.preventDefault(); return; }
    if (this.awaitingContinue) {
      const other = e.target && e.target.closest && e.target.closest('button');
      if (enter && other && other.id !== 'mc3d-continue') return;   // odaktaki düğme (dinle, yıldız) kendi işini yapsın
      if (enter || key === 'arrowright') { e.preventDefault(); this._advance(); }
      else if (key === 'r' && this.settings.shortcutsEnabled) { e.preventDefault(); this.speakCurrent(); }
      return;
    }
    if (!this.settings.shortcutsEnabled || this.locked) return;
    const idxMap = { a: 0, b: 1, c: 2, d: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
    if (key in idxMap) {
      e.preventDefault();
      this.answerByIndex(idxMap[key]);
    } else if (key === 'r') {
      e.preventDefault();
      this.speakCurrent();
    }
  }

  init() {
    setGameHeader('Çoktan Seçmeli', this.synMode ? 'Eş anlamlısını 4 şık arasından bulun' : '4 şık arasından doğru karşılığı seçin');
    // Açıklamadaki örnek cümle: inmezse oyun cümlesiz çalışır
    SentenceBank.load().then(() => this._fillSentence());
    this.renderSetup();
  }

  // EN→TR soruları tanıma, TR→EN soruları hatırlama becerisi sayılır (hafıza motoru); eş anlamlı = tanıma.
  // Tekrar turu alıştırmadır: kelimeyi az önce gördü, aşamayı ilerletmez ve Zorlu listesinden çıkarmaz.
  _skillForCurrent() {
    if (this.retryOnly) return 'practice';
    return this.currentDir === 'tr-to-en' ? 'recall' : 'recognition';
  }

  _resolveDirection() {
    if (this.settings.direction === 'mixed') {
      return Math.random() < 0.5 ? 'en-to-tr' : 'tr-to-en';
    }
    return this.settings.direction;
  }

  _buildQuestion(word) {
    if (this.synMode) {
      const sq = buildSynonymQuestion(word, MultipleChoiceGame.OPTION_COUNT);
      if (sq) { this.currentDir = 'syn'; return { word, isEnToTr: true, syn: sq, options: sq.options }; }
    }
    const dir = this._resolveDirection();
    this.currentDir = dir;
    const isEnToTr = dir === 'en-to-tr';
    const side = isEnToTr ? 'tr' : 'en';
    // Soru kelimesi aktif filtreden gelir; çeldiriciler gerekirse genel havuzdan tamamlanır.
    const distractors = pickDistractorWords(
      WordStore.getQuizDistractorPool(), word, MultipleChoiceGame.OPTION_COUNT - 1, side
    );
    const options = shuffleArray([
      { text: isEnToTr ? askTr(word) : word.en, isCorrect: true, word },
      ...distractors.map(w => ({ text: isEnToTr ? askTr(w) : w.en, isCorrect: false, word: w }))
    ]);
    return { word, isEnToTr, options };
  }

  // Soru YALNIZCA burada üretilir. render() mevcut soruyu çizer; yıldız/ayar değişikliği şıkları değiştirmez.
  _ensureQuestion() {
    const word = this.words[this.currentIndex];
    if (!this.currentQuestion || this.currentQuestion.word !== word) {
      this.currentQuestion = this._buildQuestion(word);
      this.answered = null;
    }
    return this.currentQuestion;
  }

  // ---------------------------------------------------------------- Çerçeve
  get root() { return document.getElementById('mq'); }

  icon(name) {
    const d = MultipleChoiceGame.ICONS[name] || FlashcardsGame.ICONS[name];
    return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  }

  levelOf(word) { return Math.min(5, Math.max(1, Number(word && word.ydsLevel) || 1)); }

  // Çerçeve bir kez kurulur, yalnızca içi değişir (ekran okuyucunun canlı bölgesi kalıcı olmalı)
  frame(level, html) {
    const stage = document.getElementById('game-stage');
    if (!stage) return false;
    if (!this.root) stage.innerHTML = '<div class="wk mq"><div class="mq-in" id="mq"></div><p class="mq-sr" id="mq-live" aria-live="polite"></p></div>';
    const root = this.root, before = root.dataset.level;
    root.dataset.level = level;
    root.innerHTML = html;
    this.on('mq-exit', () => closeGame());
    // Seviye rengi soru değişince aniden değil, yumuşak geçer
    const up = root.querySelector('.mq-up');
    if (up && up.animate && before && before !== String(level) && !this.reducedMotion) {
      up.animate([{ backgroundColor: MultipleChoiceGame.colorOf(before) }, {}], { duration: 240, easing: 'cubic-bezier(.2,0,0,1)' });
    }
    return true;
  }

  static colorOf(level) {
    const el = document.createElement('i');
    el.dataset.level = level;
    const host = document.querySelector('.wk');
    if (!host) return 'transparent';
    host.appendChild(el);
    const c = getComputedStyle(el).getPropertyValue('--c').trim();
    el.remove();
    return c || 'transparent';
  }

  on(id, fn) {
    const el = document.getElementById(id);
    // Fareyle/dokunarak basılan düğmede odak kalmasın: Enter yine "Devam" desin
    if (el) el.addEventListener('click', (e) => { if (e.detail) el.blur(); fn(e); });
  }

  say(text) { const el = document.getElementById('mq-live'); if (el) el.textContent = text; }

  exitHtml() { return `<button type="button" class="mq-round" id="mq-exit" aria-label="Menüye dön">${this.icon('back')}</button>`; }

  // ------------------------------------------------------------- Ayar ekranı
  modeWords(mode) { return this.pool.filter(w => mode.levels.includes(this.levelOf(w))); }

  // Seçili mod; aktif havuzda (ör. Özel filtre) o seviyeden kelime yoksa "Rastgele" (seçim silinmez)
  activeMode() {
    const M = FlashcardSettings.MODES, m = M.find(x => x.id === this.settings.mode);
    return m && this.modeWords(m).length ? m : M[M.length - 1];
  }

  renderSetup() {
    this.phase = 'setup';
    const s = this.settings, now = this.activeMode();
    const mouse = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
    const opt = (group, value, label, on, extra = '', off = false) =>
      `<button type="button" class="${on ? 'on' : ''}" aria-pressed="${on}" data-group="${group}" data-value="${value}" ${off ? 'disabled' : ''}>${label}${extra}</button>`;
    const range = (m) => m.levels.length === 5 ? 'Bütün seviyeler' : `Seviye ${m.levels.join('-')}`;
    if (!this.frame(2, `
      <div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>Çoktan Seçmeli</h1></div></div>
      <div class="mq-page">
        <h2>Mod</h2>
        <div class="mq-modes">${FlashcardSettings.MODES.map(m => opt('mode', m.id, m.name, m === now, `<span>${range(m)}</span>`, !this.modeWords(m).length)).join('')}</div>
        ${this.synMode ? '<p class="mq-note">Eş Anlamlılarla Çalış açık: her soruda kelimenin eş anlamlısı sorulur.</p>' : `
        <h2>Yön</h2>
        <div class="mq-seg">${[['en-to-tr', 'İng → Türk'], ['tr-to-en', 'Türk → İng'], ['mixed', 'Karışık']].map(([v, l]) => opt('dir', v, l, s.direction === v)).join('')}</div>`}
        <h2>Soru sayısı</h2>
        <div class="mq-seg">${QuizSettings.SIZES.map(n => opt('size', n, n, s.size === n)).join('')}</div>
        ${mouse ? `<label class="mq-check"><input type="checkbox" id="quiz-shortcuts-toggle" ${s.shortcutsEnabled ? 'checked' : ''}><span>Klavyeyle cevapla (1-4, dinlemek için R)</span></label>` : ''}
      </div>
      <button type="button" class="mq-main" id="quiz-start">Başla</button>`)) return;
    this.root.querySelectorAll('[data-group]').forEach(btn => btn.addEventListener('click', () => {
      const g = btn.dataset.group, v = btn.dataset.value;
      this.root.querySelectorAll(`[data-group="${g}"]`).forEach(x => { x.classList.toggle('on', x === btn); x.setAttribute('aria-pressed', x === btn); });
      if (g === 'mode') s.mode = v; else if (g === 'dir') s.direction = v; else s.size = Number(v);
      s.save();
      AudioService.playSfx('click');
    }));
    const keys = document.getElementById('quiz-shortcuts-toggle');
    if (keys) keys.addEventListener('change', () => { s.shortcutsEnabled = keys.checked; s.save(); });
    this.on('quiz-start', () => this.start());
  }

  start() {
    this.allWords = this.modeWords(this.activeMode());
    this._startNewTest();
  }

  // ------------------------------------------------------------------- Soru
  // Soru YALNIZCA burada üretilir. render() mevcut soruyu çizer; yıldız değişikliği şıkları değiştirmez.
  _ensureQuestion() {
    const word = this.words[this.currentIndex];
    if (!this.currentQuestion || this.currentQuestion.word !== word) {
      this.currentQuestion = this._buildQuestion(word);
      this.answered = null;
    }
    return this.currentQuestion;
  }

  _topHtml() {
    const n = this.words.length, i = this.currentIndex + 1;
    return `<div class="mq-top">${this.exitHtml()}
      <div class="mq-bar" aria-hidden="true"><i style="transform:scaleX(${i / n})"></i></div>
      <span class="mq-no" aria-label="Soru ${i} / ${n}">${i}/${n}</span>
      <button type="button" class="mq-round" id="quiz-star-btn">${this.icon('star')}</button></div>`;
  }

  _listenHtml() { return `<button type="button" class="mq-round" id="quiz-listen-btn" aria-label="Dinle">${this.icon('sound')}</button>`; }

  render() {
    if (!this.words.length) {
      this.frame(2, `<div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>Kelime bulunamadı</h1></div></div><div class="mq-page"><p class="mq-note">Bu test için uygun kelime yok.</p></div>`);
      return;
    }
    this.phase = 'play';
    const q = this._ensureQuestion(), w = q.word, en = q.isEnToTr;
    const ask = q.syn ? 'Eş anlamlısı hangisi?' : en ? 'Türkçesi hangisi?' : 'İngilizcesi hangisi?';
    const optLang = q.syn || !en ? 'lang="en"' : '';
    updateGameScore(this.score);
    if (!this.frame(this.levelOf(w), `
      <div class="mq-up">${this._topHtml()}
        <div class="mq-word">
          <h1 ${en ? 'lang="en"' : ''}>${escapeHtml(en ? w.en : askTr(w))}</h1>
          ${en && w.ipa ? `<p class="mq-ipa">[${escapeHtml(w.ipa)}]</p>` : ''}
          <div class="mq-ask" id="mq-ask"><span>Seviye ${this.levelOf(w)} · ${this.retryOnly ? 'Tekrar · ' : ''}${ask}</span>${en ? this._listenHtml() : ''}</div>
        </div>
      </div>
      <div class="mq-opts" id="quiz-options-container">
        ${q.options.map((o, i) => `<button type="button" class="mq-opt" data-correct="${!!o.isCorrect}" data-index="${i}"><em>${i + 1}</em><span ${optLang}>${escapeHtml(o.text)}</span></button>`).join('')}
      </div>`)) return;
    this._bindTop();
    this.root.querySelectorAll('.mq-opt').forEach(btn => btn.addEventListener('click', () => this._handleAnswer(btn)));
    this.fit();
    document.getElementById('quiz-options-container').classList.add('mq-enter');
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (this.phase === 'play') this.fit(); });
  }

  _bindTop() {
    const w = this.currentQuestion.word, star = document.getElementById('quiz-star-btn');
    const paint = () => {
      const on = WordStore.isInStudyList(w.en);
      star.classList.toggle('on', on);
      star.setAttribute('aria-pressed', on);
      star.setAttribute('aria-label', 'Özel listemde');
    };
    paint();
    this.on('quiz-star-btn', () => {
      const added = WordStore.toggleStudyList(w.en);
      showToast(added ? `"${w.en}" özel listenize eklendi! ⭐` : `"${w.en}" özel listenizden çıkarıldı.`, 'info');
      paint();   // yalnızca yıldız güncellenir: soru ve şıklar AYNI kalır
    });
    this.on('quiz-listen-btn', () => this.speakCurrent());
  }

  // Yazılar sığana kadar küçülür: önce soru, sonra alttaki metin. Kesilmez; en küçükte de sığmazsa kendi içinde kayar.
  fit() {
    const root = this.root, h = root && root.querySelector('.mq-word h1');
    if (!h) return;
    const word = root.querySelector('.mq-word'), low = root.querySelector('.mq-opts, .mq-why');
    if (low) low.classList.remove('mq-enter');   // giriş hareketi ölçümü bozar (satırlar aşağıdayken taşmış görünür)
    const n = h.textContent.length;
    const wide = () => h.scrollWidth > h.clientWidth + 1;
    const over = () => wide() || word.scrollHeight > word.clientHeight + 1 || (low && low.scrollHeight > low.clientHeight + 1);
    let f = h.lang ? (n > 14 ? 46 : 60) : (n > 90 ? 26 : n > 40 ? 30 : 38);
    let t = low ? parseFloat(getComputedStyle(low).fontSize) : 0;
    const set = () => { h.style.fontSize = `${f}px`; if (low) low.style.fontSize = `${t}px`; };
    set();
    while (over() && (f > 26 || (wide() && f > 14))) { f -= 2; set(); }
    while (low && over() && t > 15) { t -= 1; set(); }
    while (over() && f > 18) { f -= 1; set(); }
  }

  speakCurrent() {
    const q = this.currentQuestion;
    if (!q || (!q.isEnToTr && !this.answered)) return;   // TR→EN'de ses cevabı verir
    AudioService.speak(q.word.en);
  }

  answerByIndex(idx) {
    const btn = document.querySelectorAll('#quiz-options-container .mq-opt')[idx];
    if (btn) this._handleAnswer(btn);
  }

  _handleAnswer(btn) {
    if (this.locked || this.phase !== 'play') return;
    const q = this.currentQuestion, word = q.word;
    this.locked = true;
    const index = Number(btn.dataset.index);
    const isCorrect = !!(q.options[index] && q.options[index].isCorrect);
    this.answered = { isCorrect, index };
    this.answers.push({ word, isCorrect });

    if (isCorrect) {
      this.score += 10 * (1 + Math.min(4, Math.floor(this.streak / 3)));
      this.streak++;
      this.maxCombo = Math.max(this.maxCombo, this.streak);
      this.correctCount++;
      AudioService.playSfx('correct');
      WordStore.recordSuccess(word.id, 'multiple-choice', this._skillForCurrent());
    } else {
      this.streak = 0;
      this.wrongCount++;
      AudioService.playSfx('wrong');
      this.wrongWords.push(word);
      // Zorlu Kelimeler istatistiği: kelime başına bir kez, anında (tekrar turunda ikinci kez yazılmaz)
      if (!this.retryOnly) {
        WordStore.recordMistake(word.id, 'multiple-choice', this._skillForCurrent());
        if (!q.syn && q.options[index]) Confused.add(word, q.options[index].word);
      }
    }
    updateGameScore(this.score);

    const list = document.getElementById('quiz-options-container');
    list.classList.remove('mq-enter');
    list.querySelectorAll('.mq-opt').forEach((b, i) => {
      const right = q.options[i].isCorrect;
      b.classList.add(right ? 'correct' : i === index ? 'wrong' : 'dim');
      if (right || i === index) b.querySelector('em').innerHTML = this.icon(right ? 'ok' : 'x');
    });
    this.say(isCorrect ? 'Doğru' : `Yanlış. Doğrusu: ${q.syn ? q.syn.correct : q.isEnToTr ? word.tr : word.en}`);

    if (isCorrect) {
      if (q.syn) {
        document.getElementById('mq-ask').outerHTML = `<p id="quiz-syn-note" class="mq-ask">${escapeHtml(synonymExplainText(q.syn))}</p>`;
        this.fit();
      }
      this._setTimeout(() => this._advance(), q.syn ? MultipleChoiceGame.SYN_CORRECT_DELAY : MultipleChoiceGame.CORRECT_DELAY);
    } else {
      this._setTimeout(() => this._explain(), MultipleChoiceGame.WRONG_DELAY);
    }
  }

  // Yanlıştan sonra: doğrusu (anlamların TAMAMI), örnek cümle, seçilen şıkkın anlamı. "Devam" beklenir.
  _explain() {
    if (this.phase !== 'play' || !this.answered) return;
    const q = this.currentQuestion, w = q.word, chosen = q.options[this.answered.index];
    const cw = chosen && chosen.word;
    const label = '<small>Doğrusu</small>';
    const right = q.syn
      ? `<div class="mq-right">${label}<span lang="en">${escapeHtml(q.syn.correct)}</span></div>`
      : `<div class="mq-right">${q.isEnToTr ? label : ''}${escapeHtml(w.tr)}</div>`;
    this.frame(this.levelOf(w), `
      <div class="mq-up">${this._topHtml()}
        <div class="mq-word">
          ${q.isEnToTr ? '' : '<p class="mq-over">Doğrusu</p>'}
          <div class="mq-line"><h1 lang="en">${escapeHtml(w.en)}</h1>${this._listenHtml()}</div>
          ${right}
        </div>
      </div>
      <div class="mq-why" id="mc3d-back">
        ${q.syn ? `<p id="quiz-syn-note">${escapeHtml(synonymExplainText(q.syn))}</p>` : '<div id="mq-sent"></div>'}
        <div class="mq-chosen">${this.icon('x')}<div><strong>Yanlış. Seçtiğiniz:</strong><span>${escapeHtml(cw ? cw.en : chosen.text)}${cw ? ` = ${escapeHtml(cw.tr)}` : ''}</span></div></div>
      </div>
      <button type="button" class="mq-main" id="mc3d-continue">Devam</button>`);
    this._bindTop();
    this.awaitingContinue = true;
    this._fillSentence();
    if (window.lucide) window.lucide.createIcons();
    this.fit();
    document.getElementById('mc3d-back').classList.add('mq-enter');
    const go = document.getElementById('mc3d-continue');
    go.addEventListener('click', () => this._advance());
    go.focus({ preventScroll: true });
  }

  _fillSentence() {
    const box = document.getElementById('mq-sent');
    if (!box || box.innerHTML || this.phase !== 'play') return;
    const s = SentenceBank.get(this.currentQuestion.word);
    if (!s) return;
    const [a, b] = s.text.split('_');
    box.innerHTML = `<p lang="en">${escapeHtml(a)}<b>${escapeHtml(FillBlanksGame.prototype._cased(s.answer, a))}</b>${escapeHtml(b)}</p><p>${escapeHtml(s.tr)}</p>`;
    this.fit();
  }

  _advance() {
    if (this.phase !== 'play' || !this.answered) return;
    this._clearTimeouts();
    this.awaitingContinue = false;
    this.locked = false;
    this.answered = null;
    if (this.currentIndex >= this.words.length - 1) { AudioService.playSfx('win'); this.renderComplete(); return; }
    this.currentIndex++;
    this.render();
  }

  _setTimeout(fn, ms) {
    const id = setTimeout(fn, ms);
    this.timeoutIds.push(id);
    return id;
  }

  _clearTimeouts() {
    (this.timeoutIds || []).forEach(id => clearTimeout(id));
    this.timeoutIds = [];
  }

  _startNewTest() {
    this.retryOnly = false;
    this._resetSessionState();
    this.words = this._pickNewWords(this.settings.size);
    this.render();
  }

  _retryWrongs() {
    if (!this.wrongWords.length) return;
    const retryWords = shuffleArray([...this.wrongWords]);
    this._resetSessionState();
    this.words = retryWords;
    this.retryOnly = true;
    this.render();
  }

  // ------------------------------------------------------------------ Sonuç
  renderComplete() {
    this.phase = 'done';
    this.locked = false;
    const total = this.answers.length, wrong = this.wrongWords;
    if (!this.frame(2, `
      <div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>${this.retryOnly ? 'Tekrar bitti' : 'Test bitti'}</h1></div>
        <div class="mq-word"><p class="mq-big">${this.correctCount}/${total}</p>
          <p class="mq-sum">${this.retryOnly ? 'Bu kez bildiğiniz kelime' : 'İlk seferde bildiğiniz kelime'}<br>Puan ${this.score} · En uzun seri ${this.maxCombo}</p></div>
      </div>
      <div class="mq-page">
        ${wrong.length ? `<h2>Bir daha bakalım</h2>${wrong.map(w => `
          <div class="mq-miss"><div><b lang="en">${escapeHtml(w.en)}</b><span>${escapeHtml(w.tr)}</span></div>
            <button type="button" class="mq-round quiz-wrong-speak" data-word="${escapeHtml(w.en)}" aria-label="${escapeHtml(w.en)}: dinle">${this.icon('sound')}</button></div>`).join('')}
          ${this.retryOnly ? '' : '<p class="mq-note">Bu kelimeler Zorlu Kelimeler listene eklendi.</p>'}`
        : '<p class="mq-note">Hepsini bildiniz.</p>'}
      </div>
      ${wrong.length ? '<button type="button" class="mq-main two" id="quiz-retry-btn">Yanlışları tekrar et</button>' : ''}
      <button type="button" class="mq-main" id="quiz-next-test-btn">Yeni test</button>`)) return;
    this.on('quiz-next-test-btn', () => this._startNewTest());
    this.on('quiz-retry-btn', () => this._retryWrongs());
    this.root.querySelectorAll('.quiz-wrong-speak').forEach(b => b.addEventListener('click', () => AudioService.speak(b.dataset.word)));
  }

  destroy() {
    this.phase = 'destroyed';
    this._clearTimeouts();
    if (this.keyboardHandler) {
      window.removeEventListener('keydown', this.keyboardHandler);
      this.keyboardHandler = null;
    }
  }
}
// ============================================================================
// MODÜL 3: ZORLU KELİMELER (DIFFICULT WORDS SPECIAL FILTER)
// ============================================================================
class DifficultWordsGame {
  constructor() {
    this.words = WordStore.getDifficultWords();
    this.currentIndex = 0;
    this.isFlipped = false;
  }

  init() {
    setGameHeader('Zorlu Kelimeler Modu', 'Zorlandığınız kelimeler burada toplanır');
    this.render();
  }

  render() {
    const stage = document.getElementById('game-stage');
    if (!stage) return;
    this.words = WordStore.getDifficultWords();

    if (this.words.length === 0) {
      stage.innerHTML = `
        <div class="text-center p-8 max-w-md animate-pop">
          <div class="w-20 h-20 rounded-3xl bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center mb-4 border border-emerald-500/30 shadow-lg shadow-emerald-500/20">
            <i data-lucide="party-popper" class="w-10 h-10"></i>
          </div>
          <h3 class="text-2xl font-bold font-display text-white mb-2">Harika! Tüm zorlu kelimeleri öğrendiniz. 🎉</h3>
          <p class="text-slate-400 text-sm mb-6">Zorlu kelimeler havuzunuzdaki tüm kelimeleri başarıyla tamamladınız. Artık yeni oyunlar oynayarak kelime dağarcığınızı pekiştirebilirsiniz.</p>
          <button onclick="closeGame()" class="px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-sm shadow-lg shadow-brand-600/30 transition transform active:scale-95">
            Oyunlar Menüsüne Dön
          </button>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
      return;
    }

    if (this.currentIndex >= this.words.length) {
      this.currentIndex = 0;
    }

    const word = this.words[this.currentIndex];

    stage.innerHTML = `
      <div class="w-full max-w-lg flex flex-col items-center">
        <!-- Uyarı Bannerı -->
        <div class="w-full p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between mb-4">
          <div class="flex items-center gap-2 text-rose-400 text-xs font-semibold">
            <i data-lucide="flame" class="w-4 h-4"></i>
            <span>Zorlu Kelime (${this.currentIndex + 1} / ${this.words.length})</span>
          </div>
          <span class="text-[11px] bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded-full font-mono">${word.wrongCount} Yanlış Yapıldı</span>
        </div>

        <!-- 3D Kırmızı Kart -->
        <div class="flashcard-wrapper transition-all duration-300 ${this.isFlipped ? 'flipped' : ''}" id="diff-card-element">
          <div class="flashcard-inner">
            <!-- Ön Yüz: Flexbox Düzeni -->
            <div class="flashcard-face bg-gradient-to-br from-slate-900 via-rose-950/40 to-slate-900 border-rose-500/40 flex flex-col justify-between items-center p-6 w-full h-full">
              <!-- Üst Başlık & Tip Rozeti -->
              <div class="w-full flex items-center justify-between pb-2 border-b border-rose-500/20">
                <span class="text-xs uppercase tracking-widest text-rose-400 font-bold flex items-center gap-1">
                  <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> İngilizce
                </span>
                <span class="text-[11px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">Zorlu</span>
              </div>

              <!-- Orta İçerik: Kelime & Okunuş -->
              <div class="my-auto text-center py-4">
                <h2 class="text-3xl sm:text-4xl font-extrabold text-white mb-2 font-display tracking-tight">${escapeHtml(word.en)}</h2>
                <p class="text-base font-mono text-slate-400">${word.ipa ? `[${word.ipa}]` : ''}</p>
              </div>

              <!-- Alt Kısım: Ses & Çevir İpucu -->
              <div class="w-full pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                <button id="diff-listen-btn" class="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 transition flex items-center gap-1.5 font-medium" title="Sesli Oku">
                  <i data-lucide="volume-2" class="w-4 h-4 text-rose-400"></i> Dinle
                </button>
                <span class="text-slate-400 flex items-center gap-1">
                  <i data-lucide="rotate-cw" class="w-3.5 h-3.5"></i> Çevirmek için tıkla
                </span>
              </div>
            </div>

            <!-- Arka Yüz: Flexbox Düzeni (Türkçe Anlam) -->
            <div class="flashcard-face bg-gradient-to-br from-rose-950 via-rose-900 to-red-950 border-rose-400/60 flex flex-col justify-between items-center p-6 w-full h-full" style="transform: rotateY(180deg)">
              <!-- Üst Başlık -->
              <div class="w-full flex items-center justify-between pb-2 border-b border-rose-400/20">
                <span class="text-xs uppercase tracking-widest text-rose-200 font-bold flex items-center gap-1">
                  <i data-lucide="languages" class="w-3.5 h-3.5"></i> Türkçe Karşılığı
                </span>
                <span class="text-[11px] px-2 py-0.5 rounded-full bg-rose-900/60 text-rose-200 border border-rose-400/30">Anlam</span>
              </div>

              <!-- Orta İçerik: Türkçe Anlam -->
              <div class="my-auto text-center py-6 px-3">
                <h2 class="text-3xl sm:text-4xl font-extrabold text-white font-display leading-tight">${escapeHtml(word.tr)}</h2>
              </div>

              <!-- Alt Kısım: Geri Çevir İpucu -->
              <div class="w-full pt-3 border-t border-rose-800/60 flex items-center justify-between text-xs text-rose-200">
                <span class="flex items-center gap-1 text-rose-300">
                  <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i> Geri çevir
                </span>
                <span class="text-[11px] text-rose-200/80">Aşağıdan listeden çıkarabilirsiniz</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 1. Bağımsız Satır: Öğrendim / Listeden Çıkar Butonu (Metinlerin Altında Bağımsız Blok) -->
        <div class="w-full max-w-md mt-6 flex justify-center">
          <button id="diff-mastered-btn" class="w-full py-3 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold shadow-xl shadow-emerald-600/30 transition transform active:scale-95 flex items-center justify-center gap-2 border border-emerald-400/40">
            <i data-lucide="check-circle-2" class="w-5 h-5 text-white"></i>
            <span>Öğrendim / Listeden Çıkar</span>
          </button>
        </div>

        <!-- 2. Bağımsız Satır: Sabit ve Temiz Alt Gezinme Çubuğu (< Önceki, > Sonraki) -->
        <div class="w-full max-w-md flex items-center justify-between gap-4 mt-4 pt-3 border-t border-slate-800/90">
          <button id="diff-prev-btn" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-semibold transition border border-slate-700 flex items-center gap-2 shadow-sm" ${this.currentIndex === 0 ? 'disabled style="opacity: 0.4"' : ''}>
            <i data-lucide="chevron-left" class="w-4 h-4"></i> Önceki
          </button>

          <span class="text-xs text-slate-400 font-mono font-medium">${this.currentIndex + 1} / ${this.words.length}</span>

          <button id="diff-next-btn" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-semibold transition border border-slate-700 flex items-center gap-2 shadow-sm" ${this.currentIndex === this.words.length - 1 ? 'disabled style="opacity: 0.4"' : ''}>
            Sonraki <i data-lucide="chevron-right" class="w-4 h-4"></i>
          </button>
        </div>
      </div>
    `;

    if (window.lucide) window.lucide.createIcons();
    this.bindEvents(word);
  }

  bindEvents(word) {
    const card = document.getElementById('diff-card-element');
    const listenBtn = document.getElementById('diff-listen-btn');
    const prevBtn = document.getElementById('diff-prev-btn');
    const nextBtn = document.getElementById('diff-next-btn');
    const masteredBtn = document.getElementById('diff-mastered-btn');

    if (card) {
      card.addEventListener('click', (e) => {
        if (e.target.closest('#diff-listen-btn')) return;
        this.isFlipped = !this.isFlipped;
        card.classList.toggle('flipped', this.isFlipped);
        AudioService.playSfx('click');
      });
    }

    if (listenBtn) {
      listenBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        AudioService.speak(word.en);
      });
    }

    if (prevBtn && this.currentIndex > 0) {
      prevBtn.addEventListener('click', () => {
        this.currentIndex--;
        this.isFlipped = false;
        AudioService.playSfx('click');
        this.render();
      });
    }

    if (nextBtn && this.currentIndex < this.words.length - 1) {
      nextBtn.addEventListener('click', () => {
        this.currentIndex++;
        this.isFlipped = false;
        AudioService.playSfx('click');
        this.render();
      });
    }

    const handleLearnWord = async (e) => {
      if (e) e.stopPropagation();
      // 1. Şık kaybolma efekti (fade-out animasyonu)
      if (card) {
        card.style.opacity = '0';
        card.style.transform = 'scale(0.9)';
      }

      AudioService.playSfx('win');
      // 2. Neon PostgreSQL'den, yerel durumdan ve localStorage yedeğinden anlık sil
      WordStore.learnHardWord(word);
      showToast(`"${word.en}" zorlu kelimelerden silindi! 🎉`, 'success');
      updateHeaderBadges();

      setTimeout(() => {
        this.isFlipped = false;
        this.render();
      }, 350);
    };

    if (masteredBtn) {
      masteredBtn.addEventListener('click', handleLearnWord);
    }
  }

  destroy() {}
}



// ============================================================================
// MODÜL 5: KELİME KULESİ (EŞLEŞTİRME) — 3D sahne + oyun
// Sahne yalnızca çizer: add() / wrong() / finish(); oyun mantığını sahneye taşımayın.
// ============================================================================
class TowerScene3D {
  static FLOOR = 0.46;

  constructor(T, wrap, total, reducedMotion) {
    this.T = T;
    this.wrap = wrap;
    this.total = total;
    this.still = !!reducedMotion;
    this.disposables = [];
    this.floors = [];
    this.t = 0;
    this.shake = 0;
    this.red = 0;
    this.done = false;
    this.viewH = 2.4;          // kameranın gösterdiği yükseklik (kule uzadıkça büyür)
    const r = this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.toneMapping = T.ACESFilmicToneMapping;
    r.outputColorSpace = T.SRGBColorSpace;
    r.domElement.className = 'mt3d-canvas';
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(30, 0.5, 0.1, 80);
    this._light();
    this._build();
    this.attach(wrap);
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    this.last = performance.now();
    const loop = (now) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      r.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(loop);
  }

  // Aynı tuval bitiş ekranına taşınabilir
  attach(wrap) { this.wrap = wrap; wrap.appendChild(this.renderer.domElement); this.resize(); }

  _keep(o) { this.disposables.push(o); return o; }

  _light() {
    const T = this.T, env = new T.Scene();
    env.background = new T.Color(0x312e55);
    const geo = new T.BoxGeometry(1, 1, 1), mats = [];
    [[0xffffff, 7, [0, 7, 3], [6, 0.2, 3]], [0xc4b5fd, 5, [-7, 1, 3], [0.2, 6, 2]], [0x7dd3fc, 5, [7, 1, 2], [0.2, 6, 2]]].forEach(([c, k, p, s]) => {
      const m = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) });
      mats.push(m);
      const b = new T.Mesh(geo, m);
      b.position.set(...p); b.scale.set(...s);
      env.add(b);
    });
    const pm = new T.PMREMGenerator(this.renderer);
    this.scene.environment = this._keep(pm.fromScene(env, 0.03)).texture;
    pm.dispose(); geo.dispose(); mats.forEach(m => m.dispose());
    const key = new T.DirectionalLight(0xffffff, 1.7);
    key.position.set(-3, 6, 6);
    this.scene.add(key);
    this.alarm = new T.PointLight(0xff2244, 0, 14, 1.2);
    this.alarm.position.set(0, 2, 3);
    this.scene.add(this.alarm);
  }

  _build() {
    const T = this.T;
    this.tower = new T.Group();
    this.scene.add(this.tower);
    const stone = this._keep(new T.MeshStandardMaterial({ color: 0x475569, metalness: 0.35, roughness: 0.6 }));
    const base = new T.Mesh(this._keep(new T.CylinderGeometry(1.25, 1.4, 0.24, 48)), stone);
    base.position.y = -0.12;
    const ring = new T.Mesh(this._keep(new T.TorusGeometry(1.27, 0.035, 10, 64)), this._keep(new T.MeshBasicMaterial({ color: 0xa78bfa })));
    ring.rotation.x = Math.PI / 2;
    this.tower.add(base, ring);
    // Işıklı pencereler
    const c = document.createElement('canvas');
    c.width = 128; c.height = 48;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 48);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = ['#fff3c4', '#fde68a', '#fff7dd', '#fcd34d', '#fff3c4'][i];
      g.fillRect(9 + i * 23, 11, 15, 25);
    }
    this.winTex = this._keep(new T.CanvasTexture(c));
    this.winTex.colorSpace = T.SRGBColorSpace;
    const H = TowerScene3D.FLOOR;
    this.floorGeo = this._keep(new T.BoxGeometry(1.28, H - 0.07, 1.28));
    this.slabGeo = this._keep(new T.BoxGeometry(1.42, 0.07, 1.42));
    this.slabMat = this._keep(new T.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.28 }));
    // Çatı ve fener (kule bitince belirir)
    this.gold = this._keep(new T.MeshStandardMaterial({ color: 0xfcd34d, metalness: 0.55, roughness: 0.3, emissive: 0xf59e0b, emissiveIntensity: 0.55 }));
    this.roof = new T.Group();
    const cone = new T.Mesh(this._keep(new T.ConeGeometry(0.92, 0.8, 4)), this.gold);
    cone.position.y = 0.4; cone.rotation.y = Math.PI / 4;
    const ball = new T.Mesh(this._keep(new T.OctahedronGeometry(0.19)), this._keep(new T.MeshBasicMaterial({ color: 0xfffbeb })));
    ball.position.y = 1.02;
    this.star = ball;
    this.roof.add(cone, ball);
    this.roof.visible = false;
    this.tower.add(this.roof);
    // Parçacıklar: toz ve havai fişek
    const N = this.N = 150;
    this.p = { pos: new Float32Array(N * 3).fill(99), vel: new Float32Array(N * 3), col: new Float32Array(N * 3), life: new Float32Array(N), next: 0 };
    const pg = this._keep(new T.BufferGeometry());
    pg.setAttribute('position', new T.BufferAttribute(this.p.pos, 3));
    pg.setAttribute('color', new T.BufferAttribute(this.p.col, 3));
    this.points = new T.Points(pg, this._keep(new T.PointsMaterial({ size: 0.1, vertexColors: true, transparent: true, depthWrite: false })));
    this.points.frustumCulled = false;
    this.scene.add(this.points);
  }

  resize() {
    const w = this.wrap.clientWidth || 160, h = this.wrap.clientHeight || 300;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _spray(n, y, colors, speed, up) {
    if (this.still) return;
    const T = this.T, c = new T.Color();
    for (let i = 0; i < n; i++) {
      const k = this.p.next = (this.p.next + 1) % this.N, j = k * 3, a = Math.random() * Math.PI * 2, s = speed * (0.5 + Math.random() * 0.7);
      const spread = up ? 0.75 : 0;
      this.p.pos[j] = Math.cos(a) * spread; this.p.pos[j + 1] = y; this.p.pos[j + 2] = Math.sin(a) * spread;
      this.p.vel[j] = Math.cos(a) * s; this.p.vel[j + 1] = up ? 0.4 + Math.random() : (Math.random() * 2 - 0.7) * speed; this.p.vel[j + 2] = Math.sin(a) * s;
      c.set(colors[i % colors.length]);
      this.p.col[j] = c.r; this.p.col[j + 1] = c.g; this.p.col[j + 2] = c.b;
      this.p.life[k] = 0.6 + Math.random() * 0.6;
    }
  }

  get height() { return this.floors.length * TowerScene3D.FLOOR; }

  add() {
    const T = this.T, i = this.floors.length;
    if (i >= this.total) return;
    const hue = 0.74 - 0.3 * (i / Math.max(1, this.total - 1));   // mordan camgöbeğine
    const color = new T.Color().setHSL(hue, 0.68, 0.5);
    const mat = this._keep(new T.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.3, emissive: 0xffffff, emissiveMap: this.winTex, emissiveIntensity: 1.1 }));
    const f = new T.Group();
    const body = new T.Mesh(this.floorGeo, mat), slab = new T.Mesh(this.slabGeo, this.slabMat);
    body.position.y = (TowerScene3D.FLOOR - 0.07) / 2;
    slab.position.y = TowerScene3D.FLOOR - 0.035;
    f.add(body, slab);
    f.rotation.y = i * 0.13;
    const y = i * TowerScene3D.FLOOR;
    f.userData = { y, t: this.still ? 1 : 0, landed: this.still };
    f.position.y = this.still ? y : y + 3;
    this.floors.push(f);
    this.tower.add(f);
  }

  wrong() { this.shake = 1; this.red = 1; }

  finish() {
    this.done = true;
    this.roof.visible = true;
    this.roof.position.y = this.height;
    this.roof.scale.setScalar(this.still ? 1 : 0.01);
    this.nextBoom = 0.35;
  }

  update(dt) {
    this.t += dt;
    for (const f of this.floors) {
      const u = f.userData;
      if (u.t >= 1) continue;
      u.t = Math.min(1, u.t + dt / 0.55);
      const q = Math.min(1, u.t / 0.6);
      f.position.y = u.y + 3 * (1 - q * q);
      if (q >= 1) {
        if (!u.landed) { u.landed = true; this._spray(16, u.y + 0.05, ['#e2e8f0', '#c4b5fd', '#94a3b8'], 1.5, true); }
        const s = Math.sin((u.t - 0.6) / 0.4 * Math.PI);        // yere oturunca basılıp toparlanır
        f.scale.set(1 + s * 0.13, 1 - s * 0.22, 1 + s * 0.13);
      }
      if (u.t >= 1) f.scale.setScalar(1);
    }
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.red = Math.max(0, this.red - dt * 1.4);
    this.alarm.intensity = this.red * 60;
    this.alarm.position.y = this.height * 0.6 + 0.5;
    this.tower.rotation.z = this.still ? 0 : Math.sin(this.t * 26) * this.shake * 0.07;
    this.tower.rotation.y = this.still ? 0.6 : this.done ? this.tower.rotation.y + dt * 0.7 : 0.6 + Math.sin(this.t * 0.35) * 0.5;
    if (this.done) {
      const s = this.roof.scale.x;
      this.roof.scale.setScalar(s + (1 - s) * (1 - Math.pow(0.003, dt)));
      this.star.rotation.y += dt * 2;
      this.nextBoom -= dt;
      if (this.nextBoom <= 0) {
        this.nextBoom = 0.75;
        const cs = [['#fbbf24', '#fff7dd'], ['#a78bfa', '#f0abfc'], ['#38bdf8', '#a5f3fc'], ['#34d399', '#d1fae5']][Math.floor(Math.random() * 4)];
        this._spray(34, this.height + 0.6 + Math.random() * 0.9, cs, 2.2, false);
      }
    }
    // Kamera: kule uzadıkça geri çekilir; tepesinde yeni kat için pay kalır
    const want = Math.max(2.6, this.height + (this.done ? 2.1 : 1.3));
    this.viewH += (want - this.viewH) * (this.still ? 1 : 1 - Math.pow(0.02, dt));
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    const d = Math.max(this.viewH / 2 / half, 2.95 / 2 / half / this.camera.aspect) + 1.1;
    const mid = half * d - 0.62;                 // taban her zaman tuvalin altına oturur
    this.camera.position.set(0, mid + d * 0.13, d);
    this.camera.lookAt(0, mid, 0);
    for (let i = 0; i < this.N; i++) {
      const j = i * 3;
      if (this.p.life[i] <= 0) { this.p.pos[j] = 99; continue; }
      this.p.life[i] -= dt;
      this.p.vel[j + 1] -= 2.4 * dt;
      for (let c = 0; c < 3; c++) this.p.pos[j + c] += this.p.vel[j + c] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.disposables.forEach(o => { try { o.dispose(); } catch (e) { /* yoksay */ } });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

// Kelime Kulesi:
//  * Tahtada en çok 6 çift durur (telefonda kaydırma gerekmez); 2 çift çözülünce yerine 2 yeni çift gelir.
//  * Aynı sütundan ikinci kart seçmek yalnızca seçimi değiştirir, YANLIŞ SAYILMAZ.
//  * Yanlışta süre durur, iki kelimenin de tüm anlamları gösterilir ve "Devam" beklenir; +3 sn ceza (rasgele tıklama
//    rekor kırmasın). Zorlu listesine yalnızca ilk seçilen (sorulan) kelime, turda bir kez yazılır.
//  * Cevabı açıklamada görülen kelimeler ve mecburen doğru olan son çift 'practice' ile kaydedilir (aşama atlatmaz).
//  * Eş anlamlı modunda "kelime ≈ eş anlamlısı" eşleştirilir.
class MatchingGame {
  static DIFFICULTIES = {
    easy:   { key: 'easy',   label: 'Kolay', pairs: 6 },
    medium: { key: 'medium', label: 'Orta',  pairs: 10 },
    hard:   { key: 'hard',   label: 'Zor',   pairs: 14 }
  };
  static BEST_KEY = 'matching_best_times_v1';
  static SOUND_KEY = 'matching_speak_v1';
  static BOARD = 6;
  static PENALTY_MS = 3000;
  static KEYS = { en: ['1', '2', '3', '4', '5', '6'], tr: ['q', 'w', 'e', 'r', 't', 'y'] };

  constructor() {
    const all = WordStore.getWords();
    const syn = synonymModeWords(all);
    this.synMode = !!syn && uniqueWords(syn).length >= MatchingGame.DIFFICULTIES.easy.pairs;
    this.pool = uniqueWords(this.synMode ? syn : all);
    this.difficulty = 'medium';
    this.phase = 'select';     // select | play | explain | ending | result | destroyed
    this.timers = [];
    this.timerId = null;
    this.elapsed = 0;          // birikmiş süre (ceza dahil)
    this.startedAt = null;     // null: sayaç duruyor
    this.saved = null;
    this.score = 0;
    this.scene3d = null;
    this.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    try { this.speakOn = localStorage.getItem(MatchingGame.SOUND_KEY) !== '0'; } catch (e) { this.speakOn = true; }
    this.keyHandler = (e) => this.onKey(e);
    this.visibilityHandler = () => {
      if (this.phase !== 'play') return;
      if (document.hidden) this._pause(); else this._resume();
    };
  }

  init() {
    setGameHeader('Kelime Kulesi', this.synMode ? 'Kelimeyi eş anlamlısıyla eşleştirin, her çiftle kuleye bir kat ekleyin!'
      : 'Kelimeyi anlamıyla eşleştirin, her çiftle kuleye bir kat ekleyin!');
    if (SynonymMode.on && !this.synMode && synonymModeWords(this.pool)) {
      showToast('Seçili kelimelerin 6\'dan azının eş anlamlısı var; bu oyun Türkçe anlamlarla açılıyor.', 'warning');
    }
    window.addEventListener('keydown', this.keyHandler);
    document.addEventListener('visibilitychange', this.visibilityHandler);
    NightCourierGame.loadThree();   // zorluk seçilirken 3D sahne insin
    this.renderDifficultySelect();
  }

  _later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
  _clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; }
  _dispose3D() { if (this.scene3d) { this.scene3d.dispose(); this.scene3d = null; } }

  // --- Süre ---
  ms() { return this.elapsed + (this.startedAt == null ? 0 : Date.now() - this.startedAt); }
  _pause() { this.elapsed = this.ms(); this.startedAt = null; }
  _resume() { if (this.startedAt == null) this.startedAt = Date.now(); }
  static formatTime(ms) {
    const s = Math.floor((ms || 0) / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  // --- Rekor (en kısa süre, zorluk bazlı) ---
  _loadBest() {
    try {
      const obj = JSON.parse(localStorage.getItem(MatchingGame.BEST_KEY) || '{}');
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }
  _bestFor(d) { const v = Number(this._loadBest()[d]); return Number.isFinite(v) && v > 0 ? v : null; }

  // --- Zorluk seçimi ---
  renderDifficultySelect() {
    this._reset();
    this.phase = 'select';
    updateGameScore(0);
    const stage = document.getElementById('game-stage');
    if (!stage) return;
    const available = this.pool.length;
    stage.innerHTML = `
      <div class="mc3d mt3d w-full max-w-2xl flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <h3 class="text-2xl font-bold font-display text-white mb-1">Kuleniz kaç katlı olsun?</h3>
        <p class="text-slate-400 text-sm mb-5 text-center">Her doğru eşleşme bir kat. Havuzunda <b class="text-purple-300">${available}</b> ${this.synMode ? 'eş anlamlısı olan ' : ''}kelime var.</p>
        <div class="mt3d-levels">
          ${Object.values(MatchingGame.DIFFICULTIES).map(d => {
            const best = this._bestFor(d.key), enough = available >= d.pairs;
            return `
            <button class="mc3d-key matching-diff-btn" data-diff="${d.key}" ${enough ? '' : 'disabled'}>
              <span class="mc3d-cap mt3d-level">
                <span class="mt3d-mini" aria-hidden="true">${Array.from({ length: d.pairs }, (_, i) => `<i style="--n:${i / (d.pairs - 1)}"></i>`).join('')}</span>
                <b>${d.label}</b><span>${d.pairs} kat</span>
                <small>${!enough ? `en az ${d.pairs} kelime gerekir` : best ? 'Rekor ' + MatchingGame.formatTime(best) : 'Rekor yok'}</small>
              </span>
            </button>`;
          }).join('')}
        </div>
        <p class="text-xs text-slate-400 mt-5 text-center">Yanlış eşleştirme süreye 3 saniye ekler; doğrusunu görüp devam edersiniz.</p>
      </div>`;
    stage.querySelectorAll('.matching-diff-btn').forEach(btn => btn.addEventListener('click', () => {
      this.difficulty = btn.getAttribute('data-diff');
      AudioService.playSfx('click');
      this.startGame();
    }));
  }

  // --- Çift seçimi ---
  // İki çift aynı turda karışabilir mi? (aynı kelime, ortak anlam ya da birbirinin eş anlamlısı → iki doğru cevap olur)
  _clash(a, b) {
    if (a.key === b.key || meaningsOverlap(a.meanings, b.meanings)) return true;
    if (a.syns.has(b.key) || b.syns.has(a.key)) return true;
    if (!this.synMode) return false;
    const ta = normEn(a.right), tb = normEn(b.right);
    return ta === tb || ta === b.key || tb === a.key || b.syns.has(ta) || a.syns.has(tb);
  }

  _pickPairs(n) {
    const out = [];
    const tryAdd = (w) => {
      if (out.length >= n) return;
      const syns = synonymsOf(w);
      const right = this.synMode ? shuffleArray(syns)[0] : askTr(w);
      if (!right || !w.en) return;
      const p = { word: w, key: normEn(w.en), right, meanings: meaningSet(w.tr), syns: new Set(syns.map(normEn)) };
      if (!out.some(o => this._clash(o, p))) out.push(p);
    };
    const first = WordProgress.order(this.pool, { gameType: 'matching', limit: Math.min(this.pool.length, n * 4), size: n });
    first.forEach(tryAdd);
    if (out.length < n) { const used = new Set(first); shuffleArray(this.pool.filter(w => !used.has(w))).forEach(tryAdd); }
    return out;
  }

  _reset() {
    // Yarıda bırakılan turun puanı kaybolmasın
    if ((this.phase === 'play' || this.phase === 'explain') && this.score > 0) this._save(false);
    this._clearTimers();
    clearInterval(this.timerId);
    this.timerId = null;
    this.startedAt = null;
    this._dispose3D();
  }

  startGame() {
    this._reset();
    const want = MatchingGame.DIFFICULTIES[this.difficulty].pairs;
    const pairs = this._pickPairs(want);
    if (pairs.length < 2) {
      showToast('Seçili kelimelerin anlamları birbirine çok yakın; eşleştirme için başka kelimeler seçin.', 'warning');
      this.renderDifficultySelect();
      return;
    }
    this.total = pairs.length;
    this.fullRound = pairs.length === want;   // eksik turda rekor yazılmaz
    this.queue = pairs;
    this.board = { en: Array(MatchingGame.BOARD).fill(null), tr: Array(MatchingGame.BOARD).fill(null) };
    this.selected = null;
    this.matched = this.moves = this.wrong = this.streak = this.maxStreak = this.score = this.clean = 0;
    this.missed = new Map();
    this.revealed = new Set();
    this.saved = null;
    this.elapsed = 0;
    this.phase = 'play';
    updateGameScore(0);
    this._frame();
    this._refill();
    this._resume();
    this.timerId = setInterval(() => this._clock(), 250);
  }

  _clock() {
    const el = document.getElementById('matching-timer');
    if (el) el.textContent = MatchingGame.formatTime(this.ms());
  }

  _frame() {
    const stage = document.getElementById('game-stage');
    if (!stage) return;
    const slot = (side, i) => `<div class="mt3d-slot" data-side="${side}" data-i="${i}"></div>`;
    const best = this._bestFor(this.difficulty);
    stage.innerHTML = `
      <div class="mc3d mt3d w-full max-w-4xl ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="mt3d-hud">
          <div id="mt-tower" class="mt3d-tower" aria-hidden="true"></div>
          <div class="mt3d-info">
            <span class="mt3d-time"><i data-lucide="timer" class="w-4 h-4"></i><b id="matching-timer">00:00</b><em id="mt-delta"></em></span>
            <span>Kat <b id="mt-count">0 / ${this.total}</b></span>
            <span>Seri <b id="mt-streak">0</b></span>
            ${best ? `<span class="mt3d-best">Rekor ${MatchingGame.formatTime(best)}</span>` : ''}
          </div>
          <div class="mt3d-tools">
            <button id="mt-sound" class="mc3d-chipbtn" aria-pressed="${this.speakOn}"></button>
            <button id="matching-diff-change-btn" class="mc3d-chipbtn">Zorluk</button>
          </div>
        </div>
        <div class="mt3d-play">
          <div class="mt3d-col en" id="en-column">${Array.from({ length: MatchingGame.BOARD }, (_, i) => slot('en', i)).join('')}</div>
          <div class="mt3d-col tr" id="tr-column">${Array.from({ length: MatchingGame.BOARD }, (_, i) => slot('tr', i)).join('')}</div>
          <div id="mt-explain" class="mt3d-explain hidden" role="dialog" aria-live="polite"></div>
        </div>
        <p class="mc3d-kbd mt-3 text-center text-[11px] text-slate-500">Klavye: soldakiler 1-6, sağdakiler Q W E R T Y • yanlıştan sonra Enter</p>
      </div>`;
    this._soundLabel();
    if (window.lucide) window.lucide.createIcons();
    document.getElementById('matching-diff-change-btn').addEventListener('click', () => this.renderDifficultySelect());
    document.getElementById('mt-sound').addEventListener('click', () => {
      this.speakOn = !this.speakOn;
      try { localStorage.setItem(MatchingGame.SOUND_KEY, this.speakOn ? '1' : '0'); } catch (e) { /* yoksay */ }
      this._soundLabel();
    });
    stage.querySelector('.mt3d-play').addEventListener('click', (e) => {
      const slotEl = e.target.closest('.match-card') && e.target.closest('.mt3d-slot');
      if (slotEl) this.select(slotEl.dataset.side, Number(slotEl.dataset.i));
    });
    const wrap = document.getElementById('mt-tower');
    const gen = this.gen = (this.gen || 0) + 1;
    NightCourierGame.loadThree().then(T => {
      if (gen !== this.gen || !wrap.isConnected || this.scene3d || !['play', 'explain', 'ending'].includes(this.phase)) return;
      if (!T) { wrap.classList.add('hidden'); return; }
      try {
        this.scene3d = new TowerScene3D(T, wrap, this.total, this.reducedMotion);
        for (let i = 0; i < this.matched; i++) this.scene3d.add();
        if (this.phase === 'ending') this.scene3d.finish();
      } catch (e) { console.warn('3D kule açılamadı:', e); this.scene3d = null; wrap.classList.add('hidden'); }
    });
  }

  _soundLabel() {
    const b = document.getElementById('mt-sound');
    if (b) { b.textContent = this.speakOn ? 'Ses açık' : 'Ses kapalı'; b.setAttribute('aria-pressed', String(this.speakOn)); }
  }

  _slotEl(side, i) { return document.querySelector(`#game-stage .mt3d-slot[data-side="${side}"][data-i="${i}"]`); }

  // Boş yerlere yeni çiftler (ikişer ikişer: tek çift gelirse eşi hemen belli olur)
  _refill() {
    const free = (side) => this.board[side].map((p, i) => (p ? -1 : i)).filter(i => i >= 0);
    const en = free('en'), tr = free('tr');
    const n = Math.min(this.queue.length, en.length, tr.length);
    if (!n || (n === 1 && this.queue.length > 1)) return;
    const incoming = this.queue.splice(0, n);
    const put = (side, slots) => shuffleArray(slots).slice(0, n).forEach((i, k) => {
      this.board[side][i] = incoming[k];
      this._drawTile(side, i, k);
    });
    put('en', en);
    put('tr', tr);
  }

  _drawTile(side, i, order) {
    const el = this._slotEl(side, i), p = this.board[side][i];
    if (!el || !p) return;
    const text = side === 'en' ? p.word.en : p.right;
    const longest = Math.max(...String(text).split(/[\s\-/]+/).map(x => x.length), 1);
    const size = text.length > 90 ? 'xs' : text.length > 45 ? 'sm' : '';
    el.innerHTML = `
      <button class="mc3d-key match-card-3d match-card ${size}" style="--len:${longest};--d:${order * 45}ms">
        <span class="mc3d-cap"><span class="mc3d-letter mc3d-kbd">${MatchingGame.KEYS[side][i].toUpperCase()}</span><span class="mc3d-text">${escapeHtml(text)}</span></span>
      </button>`;
  }

  // --- Seçim ---
  select(side, i) {
    if (this.phase !== 'play') return;
    const pair = this.board[side][i];
    if (!pair || pair.gone) return;
    const el = this._slotEl(side, i).firstElementChild;
    const s = this.selected;
    const isEnglish = side === 'en' || this.synMode;
    AudioService.playSfx('click');
    if (s && s.side === side) {
      s.el.classList.remove('selected');
      this.selected = null;
      if (s.i === i) return;        // aynı karta ikinci dokunuş: seçimi bırak
    }
    if (this.speakOn && isEnglish) AudioService.speak(side === 'en' ? pair.word.en : pair.right);
    if (!this.selected) {
      this.selected = { side, i, pair, el };
      el.classList.add('selected');
      return;
    }
    this.selected = null;
    this.moves++;
    s.el.classList.remove('selected');
    if (s.pair === pair) this._match(pair, s, { side, i, el });
    else this._miss(s, { side, i, pair, el });
  }

  _match(pair, a, b) {
    const word = pair.word, key = pair.key;
    const forced = this.total > 1 && this.matched === this.total - 1;     // son çift: başka seçenek yoktu
    const known = !this.revealed.has(key);
    WordStore.recordSuccess(word.id, 'matching', forced || !known ? 'practice' : '');
    if (known) this.clean++;
    this.matched++;
    this.streak++;
    this.maxStreak = Math.max(this.maxStreak, this.streak);
    this.score += 10 * (1 + Math.min(4, Math.floor(this.streak / 3)));
    updateGameScore(this.score);
    this._stats();
    AudioService.playSfx('pop');
    const last = this.matched === this.total;
    if (last) {
      this._pause();
      this.phase = 'ending';
      this._clock();
      this._save(true);
    }
    for (const t of [a, b]) {
      this.board[t.side][t.i] = { gone: true };
      t.el.classList.add('correct');
      t.el.disabled = true;
      this._fly(t.el);
    }
    const wait = this.reducedMotion ? 120 : 430;
    this._later(() => {
      for (const t of [a, b]) {
        this.board[t.side][t.i] = null;
        const el = this._slotEl(t.side, t.i);
        if (el) el.innerHTML = '';
      }
      if (this.scene3d) this.scene3d.add();
      if (last) {
        AudioService.playSfx('win');
        this._later(() => { if (this.scene3d) this.scene3d.finish(); }, 600);
        this._later(() => this.renderComplete(), this.reducedMotion ? 300 : 1300);
      } else if (this.board.en.filter(p => !p).length >= 2) this._refill();
    }, wait);
  }

  // Eşleşen kart kuleye uçar
  _fly(el) {
    const target = document.getElementById('mt-tower');
    if (this.reducedMotion || !el.animate || !target || !target.offsetWidth) return;
    const a = el.getBoundingClientRect(), b = target.getBoundingClientRect();
    const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height * 0.3 - a.top - a.height / 2;
    el.style.zIndex = 5;
    el.animate([
      { transform: 'none', opacity: 1 },
      { transform: 'translate3d(0,-10px,60px) scale(1.05)', opacity: 1, offset: 0.3 },
      { transform: `translate3d(${dx}px,${dy}px,0) rotateY(180deg) scale(.15)`, opacity: 0.2 }
    ], { duration: 430, easing: 'ease-in', fill: 'forwards' });
  }

  _miss(first, second) {
    this._pause();
    this.elapsed += MatchingGame.PENALTY_MS;
    this.phase = 'explain';
    this.wrong++;
    this.streak = 0;
    this._clock();
    this._stats();
    AudioService.playSfx('wrong');
    if (this.scene3d) this.scene3d.wrong();
    const asked = first.pair;
    if (!this.missed.has(asked.key)) {
      this.missed.set(asked.key, asked.word);
      WordStore.recordMistake(asked.word.id, 'matching');
    }
    this.revealed.add(asked.key);
    this.revealed.add(second.pair.key);
    const delta = document.getElementById('mt-delta');
    if (delta) { delta.textContent = '+3 sn'; delta.classList.remove('show'); void delta.offsetWidth; delta.classList.add('show'); }
    first.el.classList.add('wrong');
    second.el.classList.add('wrong');
    const row = (p) => `<p class="mt3d-row"><b>${escapeHtml(p.word.en)}</b>${this.synMode ? ` ≈ <b>${escapeHtml(p.right)}</b>` : ''} = ${escapeHtml(p.word.tr)}</p>`;
    const show = () => {
      const box = document.getElementById('mt-explain');
      if (this.phase !== 'explain' || !box) return;
      box.innerHTML = `
        <p class="mt3d-top">Bu ikisi eş değil. Doğruları:</p>
        ${row(first.pair)}${row(second.pair)}
        <button id="mt-continue" class="mc3d-continue">Devam <span>(Enter)</span></button>`;
      box.classList.remove('hidden');
      const btn = document.getElementById('mt-continue');
      btn.addEventListener('click', () => this._continue());
      btn.focus({ preventScroll: true });
    };
    this.bad = [first.el, second.el];
    this._later(show, this.reducedMotion ? 0 : 420);
  }

  _continue() {
    const box = document.getElementById('mt-explain');
    if (this.phase !== 'explain' || !box || box.classList.contains('hidden')) return;
    box.classList.add('hidden');
    (this.bad || []).forEach(el => el.classList.remove('wrong'));
    this.phase = 'play';
    if (!document.hidden) this._resume();
  }

  _stats() {
    const c = document.getElementById('mt-count'), s = document.getElementById('mt-streak');
    if (c) c.textContent = `${this.matched} / ${this.total}`;
    if (s) s.textContent = this.streak;
  }

  onKey(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (this.phase === 'explain') {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._continue(); }
      return;
    }
    if (this.phase !== 'play') return;
    const k = String(e.key).toLowerCase();
    for (const side of ['en', 'tr']) {
      const i = MatchingGame.KEYS[side].indexOf(k);
      if (i >= 0) { e.preventDefault(); this.select(side, i); return; }
    }
  }

  // Skor ve rekor tur başına bir kez yazılır
  _save(finished) {
    if (this.saved) return this.saved;
    const time = this.ms(), prev = this._bestFor(this.difficulty);
    const isRecord = !!finished && this.fullRound && (prev === null || time < prev);
    this.saved = { time, prev, isRecord };
    if (isRecord) {
      const best = this._loadBest();
      best[this.difficulty] = time;
      try { localStorage.setItem(MatchingGame.BEST_KEY, JSON.stringify(best)); } catch (e) { /* yoksay */ }
    }
    try { if (AuthStore && AuthStore.user && AuthStore.user.id) AuthStore.recordStatToBackend('matching', this.score, []); } catch (e) { /* yoksay */ }
    WordProgress.flush();
    return this.saved;
  }

  renderComplete() {
    const stage = document.getElementById('game-stage');
    if (!stage || this.phase !== 'ending') return;
    this.phase = 'result';
    clearInterval(this.timerId);
    const { time, prev, isRecord } = this.saved;
    const missed = Array.from(this.missed.values());
    const acc = Math.round(this.clean / this.total * 100);
    const stat = (label, val, cls) => `<div class="mc3d-stat"><p>${label}</p><b class="${cls}">${val}</b></div>`;
    stage.innerHTML = `
      <div class="mc3d mt3d text-center w-full max-w-lg mx-auto flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div id="mt-final" class="mt3d-final" aria-hidden="true"></div>
        <h3 class="text-2xl font-bold font-display text-white mb-1">${isRecord ? 'Yeni rekor!' : 'Kule tamamlandı!'}</h3>
        <p class="text-slate-400 text-sm mb-4">${this.total} katı ${MatchingGame.formatTime(time)} sürede çıktınız.${prev ? (isRecord ? ` Eski rekorunuz ${MatchingGame.formatTime(prev)}.` : ` Rekorunuz ${MatchingGame.formatTime(prev)}.`) : ''}</p>
        <div class="w-full grid grid-cols-4 gap-2.5 mb-6">
          ${stat('İlk seferde', '%' + acc, 'text-white')}${stat('Yanlış', this.wrong, 'text-rose-300')}
          ${stat('En iyi seri', this.maxStreak, 'text-amber-300')}${stat('Puan', this.score, 'text-emerald-300')}
        </div>
        ${missed.length ? `
          <p class="w-full text-xs text-slate-400 text-left mb-1.5">Karıştırdığın kelimeler (${missed.length})</p>
          <div class="w-full space-y-1.5 max-h-56 overflow-y-auto mb-4 text-left">
            ${missed.map(w => `<div class="px-3 py-2 rounded-lg bg-slate-900/70 border border-rose-500/30 text-sm"><b class="text-rose-300">${escapeHtml(w.en)}</b> <span class="text-slate-300">— ${escapeHtml(w.tr)}</span></div>`).join('')}
          </div>` : '<p class="text-sm text-emerald-300 mb-4">Hiç karıştırmadan bitirdiniz!</p>'}
        <div class="flex items-center justify-center gap-2 flex-wrap">
          ${missed.length ? '<button id="matching-study-btn" class="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm">Karıştırdıklarımı Çalış</button>' : ''}
          <button id="matching-new-btn" class="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm">Yeni Kule</button>
          <button id="matching-diff-btn2" class="px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-semibold text-sm">Zorluk Değiştir</button>
          <button onclick="closeGame()" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700">Menüye Dön</button>
        </div>
      </div>`;
    const final = document.getElementById('mt-final');
    if (this.scene3d) this.scene3d.attach(final);
    else final.classList.add('hidden');
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    on('matching-new-btn', () => this.startGame());
    on('matching-diff-btn2', () => this.renderDifficultySelect());
    on('matching-study-btn', () => {
      this.destroy();
      currentGameInstance = new ReviewCenterGame(missed);
      currentGameInstance.init();
    });
  }

  destroy() {
    this._reset();
    this.phase = 'destroyed';
    window.removeEventListener('keydown', this.keyHandler);
    document.removeEventListener('visibilitychange', this.visibilityHandler);
  }
}

// ============================================================================
// MODÜL 8: BOŞLUK DOLDURMA (FILL IN THE BLANKS)
// ============================================================================
// Cümle bankası: `sentences.json` ({ kelime: [[cümle, çeviri, [3 çeldirici], cevap?], …] }, boşluk "_").
// Cümleler bu uygulama için özgün yazıldı; kelime listesi DEĞİLDİR: soru havuzu her zaman WordStore'dan
// gelir, bankada karşılığı olmayan kelime anlamından sorulur.
const SentenceBank = {
  map: null,
  loading: null,
  load() {
    if (this.map) return Promise.resolve(this.map);
    if (!this.loading) {
      this.loading = fetch('sentences.json')
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(j => { this.map = new Map(Object.entries(j)); return this.map; })
        .catch(e => { console.warn('Cümleler yüklenemedi:', e); this.loading = null; return new Map(); });
    }
    return this.loading;
  },
  // "access (to)" ile "access to" aynı girdidir; parantezin içi ATILMAZ ("aim (at)" ≠ "aim")
  get(word) {
    if (!this.map) return null;
    const k = String((word && word.en) || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const list = this.map.get(k) || this.map.get(k.replace(/[()]/g, ''));
    if (!list || !list.length) return null;
    // 4. alan (isteğe bağlı): kayıt edatlıysa ("accuse of", "abduct by, from") boşluğa gelen sözcük.
    const [text, tr, distractors, answer] = list[Math.floor(Math.random() * list.length)];
    return { text, tr, distractors, answer: answer || (this.map.has(k) ? k : k.replace(/[()]/g, '')) };
  },
  // Boşluğu dolu, kelimesi kalın cümle (HTML)
  filled(s) {
    const [a, b] = s.text.split('_');
    return `${escapeHtml(a)}<b>${escapeHtml(FillBlanksGame.prototype._cased(s.answer, a))}</b>${escapeHtml(b)}`;
  }
};

// Boşluk Doldurma: cümle tahtası (3D) + dört kelime bloğu. Seçilen blok boşluğa uçup oturur.
//  * Cümlesi olan kelime cümle içinde sorulur ('context': Bağlamda/Usta aşamaları yalnızca buradan açılır);
//    Türkçe çeviri ipucu alınırsa 'recall' sayılır. Cümlesi olmayan kelime anlamından sorulur ('recall').
//  * Eş anlamlı modunda cümledeki kelimenin eş anlamlısı sorulur ('recognition').
//  * Cümle sorusunda çeviri okunabilsin diye doğruda da "Devam" beklenir.
class FillBlanksGame {
  static SIZE = 15;
  static REPEAT_GAP = 4;
  static MAX_REPEATS = 2;

  constructor(retryWords = null, { practice = false } = {}) {
    this.retryWords = retryWords && retryWords.length ? retryWords : null;
    this.practice = practice;   // seçim ekranı atlanır ("Yeni Tur")
    this.words = [];
    this.queue = [];
    this.index = 0;
    this.score = 0;
    this.streak = 0;
    this.results = [];
    this.fixed = new Set();
    this.phase = 'loading';
    this.locked = false;
    this.awaitingContinue = false;
    this.q = null;
    this.timers = [];
    this.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.keyHandler = (e) => this._onKey(e);
  }

  get stage() { return document.getElementById('game-stage'); }

  // Eş anlamlı modunda ve belirli kelimelerle açılışta seçim sorulmaz
  init() {
    if (this.retryWords || this.practice || SynonymMode.on) this._startPractice();
    else this._renderMenu();
  }

  // Alıştırma / Mini Deneme seçimi
  _renderMenu() {
    setGameHeader('Boşluk Doldurma', 'Alıştırma ya da mini deneme');
    updateGameScore(0);
    this.phase = 'menu';
    this.timed = true;
    const st = this.stage;
    if (!st) return;
    st.innerHTML = `
      <div class="me-menu">
        <section class="me-choice">
          <h3>Alıştırma</h3>
          <p>Her cevabın doğrusunu hemen görürsünüz; yanlışınız az sonra yeniden sorulur.</p>
          <button type="button" id="fb-practice-btn" class="me-start">Alıştırma</button>
        </section>
        <section class="me-choice exam">
          <h3>Mini Deneme</h3>
          <p>Sınav gibi: cümle soruları art arda; doğrular en sonda gösterilir.</p>
          <div class="me-seg" role="group" aria-label="Süre">
            <button type="button" data-timed="1" class="on" aria-pressed="true">Süreli</button>
            <button type="button" data-timed="0" aria-pressed="false">Süresiz</button>
          </div>
          <p id="fb-exam-why" class="me-why">Cümleler hazırlanıyor…</p>
          <button type="button" id="fb-exam-btn" class="me-start" disabled>Mini Deneme</button>
        </section>
      </div>`;
    document.getElementById('fb-practice-btn').addEventListener('click', () => this._startPractice());
    st.querySelectorAll('.me-seg button').forEach(b => b.addEventListener('click', () => {
      this.timed = b.dataset.timed === '1';
      st.querySelectorAll('.me-seg button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      this._menuNote();
    }));
    document.getElementById('fb-exam-btn').addEventListener('click', () => {
      this.destroy();
      currentGameInstance = new MiniExamGame(this.timed);
      currentGameInstance.init();
    });
    SentenceBank.load().then(() => { if (this.phase === 'menu') this._menuNote(); });
  }

  // Mini Deneme kaç soruluk olacak; açılamıyorsa nedeni
  _menuNote() {
    const why = document.getElementById('fb-exam-why');
    const btn = document.getElementById('fb-exam-btn');
    if (!why || !btn || !SentenceBank.map && SentenceBank.loading) return;
    const n = SentenceBank.map ? Math.min(MiniExamGame.SIZE, MiniExamGame.pool().length) : 0;
    btn.disabled = n < MiniExamGame.MIN;
    why.textContent = !SentenceBank.map ? 'Cümle dosyası indirilemedi. Bağlantınızı kontrol edip bu oyunu yeniden açın.'
      : n < MiniExamGame.MIN ? `Seçili kelimelerinizde cümlesi olan en az ${MiniExamGame.MIN} kelime gerekiyor (şu an ${n}).`
      : `${n} soru · ${this.timed ? `${n} dakika` : 'süre sınırı yok'}`;
  }

  _startPractice() {
    setGameHeader('Boşluk Doldurma', 'Cümledeki boşluğa uyan kelimeyi yerleştir');
    updateGameScore(0);
    this.phase = 'loading';
    if (this.stage) this.stage.innerHTML = '<p class="text-slate-400 text-sm p-8">Cümleler hazırlanıyor…</p>';
    window.addEventListener('keydown', this.keyHandler);
    SentenceBank.load().then(() => {
      if (this.phase !== 'loading') return;   // yüklenirken oyundan çıkıldı
      this.words = this._pick();
      this.queue = this.words.map(word => ({ word, repeat: 0 }));
      if (!this.queue.length) {
        if (this.stage) this.stage.innerHTML = '<p class="text-slate-300 text-sm p-8">Aktif havuzda kelime yok.</p>';
        return;
      }
      this.phase = 'play';
      this.render();
    });
  }

  _unique(list) {
    const seen = new Set();
    return list.filter(w => { const k = WordProgress.key(w); if (!k || seen.has(k)) return false; seen.add(k); return true; });
  }

  // Önce cümlesi olan kelimeler; yetmezse kalan yer anlamdan sorularla dolar
  _pick() {
    if (this.retryWords) return shuffleArray(this._unique(this.retryWords));
    const active = WordStore.getWords();
    const pool = this._unique(synonymModeWords(active) || active);
    const size = FillBlanksGame.SIZE;
    const withSentence = [], without = [];
    pool.forEach(w => (SentenceBank.get(w) ? withSentence : without).push(w));
    const out = WordProgress.order(withSentence, { gameType: 'fill-blanks', skill: 'context', limit: size });
    if (out.length < size) out.push(...WordProgress.order(without, { gameType: 'fill-blanks', limit: size - out.length }));
    return out;
  }

  // Soru yalnızca burada, soru başına bir kez üretilir
  _buildQuestion(entry) {
    const word = entry.word;
    const sentence = SentenceBank.get(word);
    if (SynonymMode.on) {
      const syn = buildSynonymQuestion(word, 4);
      if (syn) return { word, entry, kind: 'syn', syn, sentence, answer: syn.correct, options: syn.options };
    }
    const byEn = new Map(WordStore.getAllWords().map(w => [WordProgress.key(w), w]));
    if (sentence) {
      return { word, entry, kind: 'sentence', sentence, answer: sentence.answer, options: shuffleArray([
        { text: sentence.answer, correct: true, tr: word.tr },
        ...sentence.distractors.map(t => ({ text: t, correct: false, tr: (byEn.get(t) || {}).tr || '' }))
      ]) };
    }
    return { word, entry, kind: 'meaning', answer: word.en, options: shuffleArray([
      { text: word.en, correct: true, tr: word.tr },
      ...pickDistractorWords(WordStore.getQuizDistractorPool(), word, 3, 'en').map(w => ({ text: w.en, correct: false, tr: w.tr, word: w }))
    ]) };
  }

  _sentenceHtml(q) {
    const slot = '<span class="fb3d-slot" id="blank-placeholder" aria-label="boşluk">&nbsp;</span>';
    if (q.kind === 'meaning') return `<p class="fb3d-text tr">${escapeHtml(askTr(q.word))}</p><p class="fb3d-text">${slot}</p>`;
    if (q.kind === 'syn') {
      if (!q.sentence) return `<p class="fb3d-text"><b class="fb3d-mark">${escapeHtml(q.word.en)}</b> ≈ ${slot}</p>`;
      const [a, b] = q.sentence.text.split('_');
      return `<p class="fb3d-text">${escapeHtml(a)}<b class="fb3d-mark">${escapeHtml(this._cased(q.sentence.answer, a))}</b>${escapeHtml(b)}</p>
        <p class="fb3d-text small"><b class="fb3d-mark">${escapeHtml(q.sentence.answer)}</b> ≈ ${slot}</p>`;
    }
    const [a, b] = q.sentence.text.split('_');
    return `<p class="fb3d-text">${escapeHtml(a)}${slot}${escapeHtml(b)}</p>`;
  }

  // Boşluk cümle başındaysa ilk harf büyür
  _cased(text, before) {
    return /(^|[.!?]\s)$/.test(before) ? text.charAt(0).toUpperCase() + text.slice(1) : text;
  }

  render() {
    const st = this.stage;
    if (!st) return;
    const q = this.q = this._buildQuestion(this.queue[this.index]);
    this.locked = false;
    this.awaitingContinue = false;
    this.hintUsed = false;
    const p = WordProgress.get(q.word);
    const stg = WordProgress.stageOf(q.word);
    const label = q.kind === 'syn' ? 'İşaretli kelimenin eş anlamlısı hangisi?' : q.kind === 'sentence' ? 'Boşluğa hangisi gelmeli?' : 'Bu anlama gelen İngilizce kelime hangisi?';
    st.innerHTML = `
      <div class="mc3d fb3d w-full max-w-2xl flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="w-full flex items-center justify-between text-xs text-slate-400 mb-1.5 px-1">
          <span>Soru <b class="text-slate-200">${this.index + 1}</b> / ${this.queue.length}</span>
          <span class="mc3d-streak ${this.streak >= 3 ? 'hot' : ''}">Seri ${this.streak}</span>
        </div>
        <div class="rv3d-bar"><div style="width:${(this.index / this.queue.length) * 100}%;background:#14b8a6"></div></div>
        <div class="fb3d-scene" id="fb3d-scene">
          <div class="fb3d-board ${this.reducedMotion ? '' : 'mc3d-enter'}" id="fb3d-board">
            <div class="flex items-center justify-between gap-2 w-full">
              <span class="mc3d-tag">${q.entry.repeat ? '🔁 Bir daha' : label}</span>
              ${p && p.seen ? `<span class="mc3d-tag">${WordProgress.STAGE_ICONS[stg]} ${WordProgress.STAGE_NAMES[stg]}</span>` : '<span class="mc3d-tag">✨ Yeni kelime</span>'}
            </div>
            <div class="fb3d-body">${this._sentenceHtml(q)}</div>
            <div id="fb3d-info">
              ${q.sentence ? '<button id="fb3d-hint" class="mc3d-listen" title="İpucu (H)"><i data-lucide="lightbulb" class="w-4 h-4"></i> Cümlenin Türkçesi</button>' : ''}
            </div>
          </div>
        </div>
        <div class="mc3d-options fb3d-options" id="blank-options-container">
          ${q.options.map((o, i) => `
            <button class="game-option-btn mc3d-key" data-correct="${o.correct ? 'true' : 'false'}" data-index="${i}">
              <span class="mc3d-cap"><span class="mc3d-letter">${i + 1}</span><span class="mc3d-text">${escapeHtml(o.text)}</span></span>
            </button>`).join('')}
        </div>
        <p class="mc3d-kbd text-[11px] text-slate-500 mt-3 text-center">Klavye: 1-2-3-4 ile seç • H ile ipucu • cevaptan sonra R ile dinle, Enter ile devam</p>
        <div id="fb3d-hard"></div>
      </div>`;
    if (window.lucide) window.lucide.createIcons();
    st.querySelectorAll('#blank-options-container .game-option-btn').forEach(btn => btn.addEventListener('click', () => this._answer(btn)));
    const hint = document.getElementById('fb3d-hint');
    if (hint) hint.addEventListener('click', () => this._hint());
    attachCardTilt(document.getElementById('fb3d-scene'), document.getElementById('fb3d-board'), this.reducedMotion);
  }

  _hint() {
    if (this.locked || this.hintUsed || !this.q || !this.q.sentence) return;
    this.hintUsed = true;
    const info = document.getElementById('fb3d-info');
    if (info) info.innerHTML = `<p class="fb3d-tr">${escapeHtml(this.q.sentence.tr)}</p>`;
  }

  _onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || this.phase !== 'play') return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const key = String(e.key || '').toLowerCase();
    if (this.awaitingContinue) {
      if (key === 'enter' || key === ' ' || key === 'arrowright') { e.preventDefault(); this._advance(); }
      else if (key === 'r') { e.preventDefault(); this._speak(); }
      return;
    }
    if (this.locked) return;
    if (key === 'h') { e.preventDefault(); this._hint(); return; }
    const i = { 1: 0, 2: 1, 3: 2, 4: 3 }[key];
    const btn = i === undefined ? null : document.querySelectorAll('#blank-options-container .game-option-btn')[i];
    if (btn) { e.preventDefault(); this._answer(btn); }
  }

  _speak() {
    const q = this.q;
    if (q) AudioService.speak(q.sentence ? q.sentence.text.replace('_', q.sentence.answer) : q.word.en);
  }

  _later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }

  // Blok, tuşundan boşluğa uçar
  _fly(btn, done) {
    const slot = document.getElementById('blank-placeholder');
    const cap = btn && btn.querySelector('.mc3d-text');
    if (this.reducedMotion || !slot || !cap || !cap.animate) { done(); return; }
    const a = cap.getBoundingClientRect(), b = slot.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'fb3d-fly';
    el.textContent = cap.textContent;
    el.style.left = `${a.left}px`;
    el.style.top = `${a.top}px`;
    document.body.appendChild(el);
    this.flying = el;
    const w = el.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (w.left + w.width / 2), dy = b.top + b.height / 2 - (w.top + w.height / 2);
    el.animate([
      { transform: 'none' },
      { transform: `translate(${dx * 0.6}px, ${dy * 0.6 - 36}px) scale(1.18) rotate(-4deg)`, offset: 0.6 },
      { transform: `translate(${dx}px, ${dy}px) scale(1)` }
    ], { duration: 380, easing: 'ease-in-out', fill: 'forwards' });
    this._later(() => { el.remove(); done(); }, 380);
  }

  _fill(text, cls) {
    const slot = document.getElementById('blank-placeholder');
    if (!slot) return;
    const before = this.q.kind === 'sentence' ? this.q.sentence.text.split('_')[0] : 'x';
    slot.textContent = this._cased(text, before);
    slot.className = `fb3d-slot ${cls}`;
  }

  _answer(btn) {
    if (this.locked || this.phase !== 'play') return;
    this.locked = true;
    const { word, entry, kind } = this.q;
    const correct = btn.getAttribute('data-correct') === 'true';
    const chosen = this.q.options[Number(btn.getAttribute('data-index'))];
    const skill = kind === 'syn' ? 'recognition' : kind === 'sentence' && !this.hintUsed ? 'context' : 'recall';
    const before = WordProgress.stageOf(word);
    if (correct) {
      this.streak++;
      if (entry.repeat) this.fixed.add(WordProgress.key(word));
      else this.score += (kind === 'sentence' ? (this.hintUsed ? 10 : 15) : 10) + Math.min(10, this.streak);
      WordStore.recordSuccess(word.id, 'fill-blanks', entry.repeat ? 'practice' : skill);
    } else {
      this.streak = 0;
      if (!entry.repeat) {
        WordStore.recordMistake(word.id, 'fill-blanks', skill);   // turda kelime başına 1 kez
        // Yalnızca anlam soruları: cümle sorusunun çeldiricileri elle yazılmıştır
        if (kind === 'meaning' && chosen) Confused.add(word, chosen.word);
      }
      if (entry.repeat < FillBlanksGame.MAX_REPEATS) {
        this.queue.splice(Math.min(this.queue.length, this.index + FillBlanksGame.REPEAT_GAP), 0, { word, repeat: entry.repeat + 1 });
      }
    }
    const after = WordProgress.stageOf(word);
    if (!entry.repeat) this.results.push({ word, correct, before, after });
    updateGameScore(this.score);

    const keys = [...document.querySelectorAll('#blank-options-container .game-option-btn')];
    keys.forEach(b => { b.disabled = true; if (b !== btn) b.classList.add('dim'); });
    const right = keys.find(b => b.getAttribute('data-correct') === 'true');
    const finish = () => {
      keys.forEach(b => { b.classList.remove('dim'); b.classList.add(b === right ? 'correct' : b === btn ? 'wrong' : 'dim'); });
      this._fill(this.q.answer, 'ok');
      this._explain(correct, chosen, before, after);
    };
    this._fly(btn, () => {
      AudioService.playSfx(correct ? 'correct' : 'wrong');
      if (correct) { finish(); return; }
      this._fill(chosen.text, 'bad');
      btn.classList.add('wrong');
      this._later(() => { this._fill('\u00a0', ''); this._fly(right, finish); }, this.reducedMotion ? 0 : 480);
    });
  }

  _explain(correct, chosen, before, after) {
    const { word, sentence, syn, entry, kind } = this.q;
    const info = document.getElementById('fb3d-info');
    const board = document.getElementById('fb3d-board');
    if (!info || !board) return;
    board.classList.add(correct ? 'right' : 'bad');
    const move = after > before ? `${WordProgress.STAGE_ICONS[after]} ${WordProgress.STAGE_NAMES[after]} kutusuna geçti`
      : after < before ? `${WordProgress.STAGE_ICONS[after]} ${WordProgress.STAGE_NAMES[after]} kutusuna döndü` : '';
    const again = !correct && entry.repeat < FillBlanksGame.MAX_REPEATS ? 'Bu turda bir daha sorulacak' : '';
    const note = [move, again].filter(Boolean).join(' · ');
    info.innerHTML = `
      ${sentence ? `<p class="fb3d-tr">${escapeHtml(sentence.tr)}</p>` : ''}
      <p class="fb3d-mean">${syn ? escapeHtml(synonymExplainText(syn)) : `<b>${escapeHtml(word.en)}</b> = ${escapeHtml(word.tr)}`}</p>
      ${!correct && chosen.tr ? `<p class="mc3d-back-hint">Seçtiğiniz: <b>${escapeHtml(chosen.text)}</b> = ${escapeHtml(chosen.tr)}</p>` : ''}
      ${note ? `<p class="rv3d-note">${note}</p>` : ''}
      <div class="flex items-center justify-center gap-3 mt-3">
        <button id="fb3d-listen" class="mc3d-listen" title="Dinle (R)"><i data-lucide="volume-2" class="w-4 h-4"></i> Dinle</button>
        <button id="fb3d-continue" class="mc3d-continue ${correct ? 'ok' : ''}">Devam <span>Enter ↵</span></button>
      </div>`;
    if (window.lucide) window.lucide.createIcons();
    const hard = document.getElementById('fb3d-hard');
    if (hard) hard.innerHTML = correct ? hardWordLearnButtonHtml(word) : '';   // yeni yanlış yapılan kelimeye "öğrendim" denmez
    this.awaitingContinue = true;
    document.getElementById('fb3d-listen').addEventListener('click', () => this._speak());
    const cont = document.getElementById('fb3d-continue');
    cont.addEventListener('click', () => this._advance());
    cont.focus({ preventScroll: true });
    keepSceneVisible(document.getElementById('fb3d-scene'), this.reducedMotion);
    // Anlamdan sorulan soruda okunacak yeni bir şey yok: doğruda kendiliğinden ilerler
    if (correct && kind === 'meaning') this._later(() => this._advance(), 1300);
  }

  _advance() {
    if (this.phase !== 'play' || !this.awaitingContinue) return;
    this.awaitingContinue = false;
    this._clearTimers();
    this.index++;
    if (this.index >= this.queue.length) this.renderComplete();
    else { this.render(); keepSceneVisible(document.getElementById('fb3d-scene'), this.reducedMotion); }
  }

  renderComplete() {
    this.phase = 'done';
    const st = this.stage;
    if (!st) return;
    const total = this.results.length;
    const ok = this.results.filter(r => r.correct).length;
    const pct = Math.round((ok / Math.max(1, total)) * 100);
    const missed = this.results.filter(r => !r.correct).map(r => r.word);
    const ctx = this.results.filter(r => r.after > r.before && r.after >= 3).length;
    try { if (AuthStore && AuthStore.user && AuthStore.user.id) AuthStore.recordStatToBackend('fill-blanks', this.score, []); } catch (e) { /* yoksay */ }
    WordProgress.flush();
    AudioService.playSfx(ok === total ? 'win' : 'pop');
    const row = (r) => `
      <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/70 border ${r.correct ? 'border-slate-800' : 'border-rose-500/30'} text-xs">
        <span class="font-bold ${r.correct ? 'text-white' : 'text-rose-300'}">${escapeHtml(r.word.en)}</span>
        <span class="text-slate-400 flex-1 text-center">${escapeHtml(r.word.tr)}</span>
        <span class="whitespace-nowrap">${this.fixed.has(WordProgress.key(r.word)) ? '<span class="text-emerald-300">düzeltildi</span> ' : ''}${WordProgress.STAGE_ICONS[r.before]}${r.after !== r.before ? ` → ${WordProgress.STAGE_ICONS[r.after]}` : ''}</span>
      </div>`;
    const sorted = [...this.results.filter(r => !r.correct), ...this.results.filter(r => r.correct)];
    st.innerHTML = `
      <div class="mc3d fb3d w-full max-w-xl flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="mc3d-medal-scene">
          <div class="mc3d-medal ${pct === 100 ? 'gold' : pct >= 70 ? 'silver' : ''}" style="--pct:${pct}">
            <div class="mc3d-medal-face"><span class="mc3d-medal-pct">%${pct}</span><span class="mc3d-medal-sub">${ok}/${total} doğru</span></div>
          </div>
        </div>
        <h3 class="text-2xl font-extrabold text-white font-display">Boşluklar Doldu</h3>
        <p class="text-slate-400 text-sm mb-4 text-center">Skor ${this.score}${ctx ? ` · <span class="text-teal-300 font-semibold">${ctx} kelime Bağlamda veya Usta kutusuna geçti</span>` : ''}</p>
        <div class="w-full space-y-1.5 max-h-72 overflow-y-auto pr-1 mb-5">${sorted.map(row).join('')}</div>
        <div class="flex flex-wrap items-center justify-center gap-3">
          ${missed.length ? `<button id="blank-retry-btn" class="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm">Kaçırdıklarımı Tekrar Et (${missed.length})</button>` : ''}
          <button id="blank-new-btn" class="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm">Yeni Tur</button>
          <button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700">Menüye Dön</button>
        </div>
      </div>`;
    const retry = document.getElementById('blank-retry-btn');
    if (retry) retry.addEventListener('click', () => this._restart(missed));
    document.getElementById('blank-new-btn').addEventListener('click', () => this._restart(null));
  }

  _restart(words) {
    this.destroy();
    currentGameInstance = new FillBlanksGame(words, { practice: true });
    currentGameInstance.init();
  }

  _clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; }

  destroy() {
    this.phase = 'destroyed';
    this._clearTimers();
    if (this.flying) this.flying.remove();
    window.removeEventListener('keydown', this.keyHandler);
  }
}

// ============================================================================
// MODÜL 8b: YDS MİNİ DENEME (Boşluk Doldurma'nın seçim ekranından)
// ============================================================================
// Sınav gibi: cümle soruları, 4 şık (cümle bankasındaki elle yazılmış çeldiriciler), doğrular en sonda.
// Cevaplar _commit() ile TEK SEFERDE ve yalnızca denemeyi başlatan hesaba kaydedilir: bitişte,
// yarıda çıkışta ve sayfa kapanırken. Boş soru kaydedilmez. Doğru şık DOM'a işaretlenmez.
class MiniExamGame {
  static SIZE = 20;
  static MIN = 5;
  static MINUTE = 60000;   // süreli denemede soru başına
  static WARN_MS = 60000;
  static POINTS = 15;

  static pool() { return uniqueWords(WordStore.getWords()).filter(w => SentenceBank.get(w)); }

  constructor(timed = true) {
    this.timed = timed;
    this.uid = AuthStore.user && AuthStore.user.id;
    this.questions = [];
    this.index = 0;
    this.score = 0;
    this.phase = 'loading';
    this.committed = false;
    this.confirming = false;
    this.startTime = 0;
    this.endTime = 0;
    this.usedMs = 0;
    this.ticker = null;
    this.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.keyHandler = (e) => this._onKey(e);
    this.tickHandler = () => this._tick();
    this.hideHandler = (e) => {
      if (e.persisted || this.phase !== 'exam') return;   // geri dönülebilecek sayfa: deneme sürer
      this._commit();
      WordProgress.flush(true);
    };
  }

  get stage() { return document.getElementById('game-stage'); }

  init() {
    setGameHeader('Mini Deneme', 'Doğrular ve yanlışlar deneme bitince gösterilir');
    updateGameScore(0);
    if (this.stage) this.stage.innerHTML = '<p class="text-slate-400 text-sm p-8">Cümleler hazırlanıyor…</p>';
    SentenceBank.load().then(() => { if (this.phase === 'loading') this._start(); });
  }

  _start() {
    if (!this._owner()) { closeGame(); return; }   // yüklenirken oturum değişti
    const pool = MiniExamGame.pool();
    if (pool.length < MiniExamGame.MIN) {
      if (this.stage) this.stage.innerHTML = '<div class="text-center p-6"><p class="text-slate-300 mb-4">Deneme için yeterli cümleli kelime yok.</p><button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-sm border border-slate-700">Menüye Dön</button></div>';
      return;
    }
    this.questions = WordProgress.order(pool, { gameType: 'fill-blanks', skill: 'context', limit: MiniExamGame.SIZE })
      .map(word => this._build(word));
    this.phase = 'exam';
    this.startTime = Date.now();
    this.endTime = this.timed ? this.startTime + this.questions.length * MiniExamGame.MINUTE : 0;
    this._showScore(false);
    this._frame();
    this._paint();
    window.addEventListener('keydown', this.keyHandler);
    window.addEventListener('pagehide', this.hideHandler);
    document.addEventListener('visibilitychange', this.tickHandler);
    this.ticker = setInterval(this.tickHandler, 250);
  }

  // Cümle ve şık sırası soru başına bir kez belirlenir
  _build(word) {
    const s = SentenceBank.get(word);
    const [before, after = ''] = s.text.split('_');
    return { word, before, after, tr: s.tr, answer: s.answer, options: shuffleArray([s.answer, ...s.distractors]), choice: null, flag: false };
  }

  _showScore(on) {
    const el = document.getElementById('game-score-container');
    if (el) el.style.display = on ? '' : 'none';
  }

  _frame() {
    const st = this.stage;
    if (!st) return;
    st.innerHTML = `
      <div class="mc3d fb3d me w-full max-w-2xl flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="me-top">
          <span>Soru <b id="me-no">1</b> / ${this.questions.length}</span>
          <span id="me-warn" class="me-warn" role="status" hidden>⚠ Son 1 dakika</span>
          <span id="me-timer" class="me-timer">${this.timed ? '' : 'Süresiz'}</span>
        </div>
        <div class="fb3d-scene" id="me-scene">
          <div class="fb3d-board" id="me-board"><div class="fb3d-body"><p class="fb3d-text" id="me-sentence"></p></div></div>
        </div>
        <div class="mc3d-options fb3d-options" id="me-options"></div>
        <div class="me-nav">
          <button type="button" id="me-prev">← Önceki</button>
          <button type="button" id="me-flag" aria-pressed="false">⚑ Sonra bak</button>
          <button type="button" id="me-next">Sonraki →</button>
        </div>
        <div class="me-map" id="me-map" role="group" aria-label="Soru haritası">
          ${this.questions.map((q, i) => `<button type="button" data-q="${i}">${i + 1}</button>`).join('')}
        </div>
        <p class="me-legend">Dolu kutu: cevaplandı · kesik çizgili: boş · ⚑: sonra bak</p>
        <button type="button" id="me-finish" class="me-start">Bitir</button>
        <p class="mc3d-kbd text-[11px] text-slate-500 mt-3 text-center">Klavye: 1-2-3-4 ile seç • ← → ile gez • M ile işaretle</p>
        <div id="me-confirm" class="me-confirm" role="dialog" aria-modal="true" aria-labelledby="me-confirm-text" hidden>
          <div>
            <p id="me-confirm-text"></p>
            <button type="button" id="me-cancel">Vazgeç</button>
            <button type="button" id="me-yes">Evet, bitir</button>
          </div>
        </div>
      </div>`;
    const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
    on('me-prev', () => this._go(this.index - 1));
    on('me-next', () => this._go(this.index + 1));
    on('me-flag', () => this._flag());
    on('me-finish', () => this._ask());
    on('me-cancel', () => this._closeAsk());
    on('me-yes', () => this._finish());
    st.querySelectorAll('#me-map button').forEach(b => b.addEventListener('click', () => {
      this._go(Number(b.dataset.q));
      keepSceneVisible(document.getElementById('me-scene'), this.reducedMotion);
    }));
    attachCardTilt(document.getElementById('me-scene'), document.getElementById('me-board'), this.reducedMotion);
    this._tick();
  }

  // Ekrandaki soru
  _paint() {
    const q = this.questions[this.index];
    const box = document.getElementById('me-options');
    if (!box) return;
    document.getElementById('me-no').textContent = this.index + 1;
    box.innerHTML = q.options.map((text, i) => `
      <button type="button" class="game-option-btn mc3d-key" data-index="${i}">
        <span class="mc3d-cap"><span class="mc3d-letter">${i + 1}</span><span class="mc3d-text">${escapeHtml(text)}</span></span>
      </button>`).join('');
    box.querySelectorAll('button').forEach(b => b.addEventListener('click', () => this._choose(Number(b.dataset.index))));
    document.getElementById('me-prev').disabled = this.index === 0;
    document.getElementById('me-next').disabled = this.index === this.questions.length - 1;
    this._marks();
  }

  // Seçim, işaret ve harita (tuşlar yeniden kurulmaz: odak kalır)
  _marks() {
    const q = this.questions[this.index];
    const picked = q.choice === null ? '' : q.options[q.choice];
    document.getElementById('me-sentence').innerHTML = `${escapeHtml(q.before)}<span class="fb3d-slot ${picked ? 'me-filled' : ''}" id="me-slot" ${picked ? '' : 'aria-label="boşluk"'}>${picked ? escapeHtml(FillBlanksGame.prototype._cased(picked, q.before)) : '&nbsp;'}</span>${escapeHtml(q.after)}`;
    document.querySelectorAll('#me-options button').forEach((b, i) => {
      b.classList.toggle('me-picked', i === q.choice);
      b.setAttribute('aria-pressed', i === q.choice);
    });
    const flag = document.getElementById('me-flag');
    flag.classList.toggle('on', q.flag);
    flag.setAttribute('aria-pressed', q.flag);
    document.querySelectorAll('#me-map button').forEach((b, i) => {
      const x = this.questions[i], done = x.choice !== null, now = i === this.index;
      b.className = [done ? 'done' : '', x.flag ? 'flag' : '', now ? 'now' : ''].join(' ').trim();
      b.setAttribute('aria-label', `Soru ${i + 1}: ${done ? 'cevaplandı' : 'boş'}${x.flag ? ', sonra bak' : ''}`);
      if (now) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
  }

  // Süre dolduysa deneme biter; bu durumda gelen dokunuş/tuş işlenmez
  _tick() {
    if (this.phase !== 'exam') return true;
    // Oturum kapandı ya da başka hesap girdi: bu denemeden hiçbir şey yazılmaz
    if (!this._owner()) { this.committed = true; closeGame(); return true; }
    const now = Date.now();
    if (!this.timed) return false;
    const left = this.endTime - now;
    if (left <= 0) { this._finish(true); return true; }
    const sec = Math.ceil(left / 1000);
    const timer = document.getElementById('me-timer');
    const warn = document.getElementById('me-warn');
    if (timer) { timer.textContent = `⏱ ${this._clock(sec)}`; timer.classList.toggle('low', left <= MiniExamGame.WARN_MS); }
    if (warn) warn.hidden = left > MiniExamGame.WARN_MS;
    return false;
  }

  _clock(sec) { return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }

  _choose(i) {
    if (this._tick() || this.confirming) return;
    const q = this.questions[this.index];
    if (i < 0 || i >= q.options.length) return;
    q.choice = q.choice === i ? null : i;   // aynı şıkka basınca boşalır
    this._marks();
  }

  _go(i) {
    if (this._tick() || this.confirming || i < 0 || i >= this.questions.length) return;
    this.index = i;
    this._paint();
  }

  _flag() {
    if (this._tick() || this.confirming) return;
    const q = this.questions[this.index];
    q.flag = !q.flag;
    this._marks();
  }

  _ask() {
    if (this._tick()) return;
    const blank = this.questions.filter(q => q.choice === null).length;
    const flagged = this.questions.filter(q => q.flag).length;
    const parts = [blank ? `${blank} boş` : '', flagged ? `${flagged} işaretli` : ''].filter(Boolean).join(', ');
    document.getElementById('me-confirm-text').textContent = parts ? `${parts} sorun var. Bitirilsin mi?` : 'Bütün soruları cevapladınız. Bitirilsin mi?';
    this.confirming = true;
    document.getElementById('me-confirm').hidden = false;
    document.getElementById('me-cancel').focus({ preventScroll: true });
  }

  _closeAsk() {
    this.confirming = false;
    const box = document.getElementById('me-confirm');
    if (box) box.hidden = true;
  }

  _onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || this.phase !== 'exam') return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const key = String(e.key || '').toLowerCase();
    if (this.confirming) {
      if (key === 'escape') { e.preventDefault(); this._closeAsk(); }
      return;
    }
    if (['1', '2', '3', '4'].includes(key)) { e.preventDefault(); this._choose(Number(key) - 1); }
    else if (key === 'arrowleft') { e.preventDefault(); this._go(this.index - 1); }
    else if (key === 'arrowright') { e.preventDefault(); this._go(this.index + 1); }
    else if (key === 'm') { e.preventDefault(); this._flag(); }
  }

  _owner() { return !!(AuthStore.user && AuthStore.user.id === this.uid); }

  _right(q) { return q.choice !== null && q.options[q.choice] === q.answer; }

  // Cevapların hafızaya yazıldığı TEK yer (deneme başına bir kez)
  _commit() {
    if (this.committed) return;
    this.committed = true;
    if (!this._owner()) return;
    // Ekran sayaçları ve kelime tablosu her cevapta değil, sonda bir kez yenilenir
    const notify = WordStore.notifyUpdate;
    WordStore.notifyUpdate = () => {};
    try {
      this.questions.forEach(q => {
        if (q.choice === null) return;
        if (this._right(q)) WordStore.recordSuccess(q.word.id, 'fill-blanks', 'context');
        else WordStore.recordMistake(q.word.id, 'fill-blanks', 'context');
      });
    } finally {
      WordStore.notifyUpdate = notify;
    }
    WordStore.notifyUpdate();
  }

  _stopExam() {
    clearInterval(this.ticker);
    window.removeEventListener('keydown', this.keyHandler);
    window.removeEventListener('pagehide', this.hideHandler);
    document.removeEventListener('visibilitychange', this.tickHandler);
    this._showScore(true);
  }

  _finish(timeUp = false) {
    if (this.phase !== 'exam') return;
    this.usedMs = (this.timed ? Math.min(Date.now(), this.endTime) : Date.now()) - this.startTime;
    this._commit();
    this.phase = 'done';
    this.confirming = false;
    this._stopExam();
    this.score = this.questions.filter(q => this._right(q)).length * MiniExamGame.POINTS;
    updateGameScore(this.score);
    if (this._owner()) AuthStore.recordStatToBackend('fill-blanks', this.score, []);
    WordProgress.flush();
    this._renderResult(timeUp);
  }

  _renderResult(timeUp) {
    const st = this.stage;
    if (!st) return;
    const total = this.questions.length;
    const right = this.questions.filter(q => this._right(q)).length;
    const blank = this.questions.filter(q => q.choice === null).length;
    const pct = Math.round((right / total) * 100);
    const missed = this.questions.filter(q => !this._right(q)).map(q => q.word);
    const byEn = new Map(WordStore.getAllWords().map(w => [WordProgress.key(w), w]));
    const row = (q, i) => {
      const kind = q.choice === null ? 'blank' : this._right(q) ? 'ok' : 'bad';
      const chosen = kind === 'bad' ? q.options[q.choice] : '';
      const mean = chosen && byEn.get(chosen);
      return `<li class="me-res ${kind}">
        <p class="me-res-head"><span>Soru ${i + 1}</span><b>${kind === 'ok' ? '✓ Doğru' : kind === 'bad' ? '✗ Yanlış' : '○ Boş'}</b></p>
        <p class="me-res-sent">${escapeHtml(q.before)}<b>${escapeHtml(FillBlanksGame.prototype._cased(q.answer, q.before))}</b>${escapeHtml(q.after)}</p>
        <p class="me-res-tr">${escapeHtml(q.tr)}</p>
        <p class="me-res-mean"><b>${escapeHtml(q.word.en)}</b> = ${escapeHtml(q.word.tr)}</p>
        ${chosen ? `<p class="me-res-mine">Seçtiğiniz: <b>${escapeHtml(chosen)}</b>${mean ? ` = ${escapeHtml(mean.tr)}` : ''}</p>` : ''}
      </li>`;
    };
    const stat = (label, n) => `<div class="mc3d-stat"><p>${label}</p><b class="text-white">${n}</b></div>`;
    AudioService.playSfx(right === total ? 'win' : 'pop');
    st.innerHTML = `
      <div class="mc3d fb3d me w-full max-w-xl flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="mc3d-medal-scene">
          <div class="mc3d-medal ${pct === 100 ? 'gold' : pct >= 70 ? 'silver' : ''}" style="--pct:${pct}">
            <div class="mc3d-medal-face"><span class="mc3d-medal-pct">%${pct}</span><span class="mc3d-medal-sub">${right}/${total} doğru</span></div>
          </div>
        </div>
        <h3 class="text-2xl font-extrabold text-white font-display">${timeUp ? 'Süre Doldu' : 'Deneme Bitti'}</h3>
        <p class="text-slate-400 text-sm mb-3">Kullanılan süre: <b class="text-slate-200">${this._clock(Math.round(this.usedMs / 1000))}</b></p>
        <div class="w-full grid grid-cols-3 gap-2.5 mb-5">${stat('Doğru', right)}${stat('Yanlış', total - right - blank)}${stat('Boş', blank)}</div>
        <ol class="me-list">${this.questions.map(row).join('')}</ol>
        <div class="flex flex-wrap items-center justify-center gap-3">
          ${missed.length ? `<button id="me-study-btn" class="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm">Kaçırdıklarımı Çalış (${missed.length})</button>` : ''}
          <button id="me-again-btn" class="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm">Yeni Deneme</button>
          <button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700">Menüye Dön</button>
        </div>
      </div>`;
    const open = (game) => { this.destroy(); currentGameInstance = game; game.init(); window.scrollTo(0, 0); };
    const study = document.getElementById('me-study-btn');
    if (study) study.addEventListener('click', () => open(new FillBlanksGame(missed)));
    document.getElementById('me-again-btn').addEventListener('click', () => open(new MiniExamGame(this.timed)));
    window.scrollTo(0, 0);
  }

  destroy() {
    if (this.phase === 'exam') { this._commit(); this._stopExam(); }
    this.phase = 'destroyed';
  }
}

GAMES['matching'] = MatchingGame;
GAMES['fill-blanks'] = FillBlanksGame;





// ============================================================================
// MODÜL 12: KELİME BOMBASI — 4 ŞIKLI HIZLI YARIŞ (bağımsız modül)
//  * Kelimeler doğrudan veritabanından dinamik çekilir (WordStore.getWords()).
//    "Sadece Seçtiğin Kelimelerle Çalış" filtresi aktifse yalnızca study-list.
//  * Hedef kartta İngilizce kelime + telaffuz butonu (🔊).
//  * 2x2 ızgarada 4 şık: 1 doğru anlam + 3 rastgele çeldirici.
//  * Fitil biter veya yanlış şık seçilirse can (-1); doğru şık yeşil,
//    seçilen yanlış şık kırmızı vurgulanır.
//  * Yanlış yapılan kelime "Zorlu Kelimeler" listesine kaydedilir
//    (WordStore.recordMistake → /api/words/wrong + /api/statistics/update).
//  * Canlar bitince modern Oyun Sonu / Skor Özet ekranı açılır.
// ============================================================================
// ============================================================================
// KELİME BOMBASI — 3D SAHNE (Three.js, vendor/three-bundle.min.js, yalnızca bu oyunda yüklenir)
// Yalnızca durumu çizer: reset(boss) / fuse(oran, saniye) / cut(i) / defuse() / explode() / hover(i).
// Oyun mantığı WordBombGame'de kalır; WebGL yoksa SVG bomba görünmeye devam eder.
// ============================================================================
class BombScene3D {
  static WIRES = [0xef4444, 0x3b82f6, 0xeab308, 0x22c55e];

  constructor(T, wrap, reducedMotion) {
    this.T = T;
    this.wrap = wrap;
    this.still = !!reducedMotion;
    this.disposables = [];
    this.t = 0;
    this.enterT = 1;
    this.state = 'live';       // live | defused | exploded
    this.ratio = 1;
    this.shake = 0;
    this.tilt = { x: 0, y: 0 };
    this.slow = 0;
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const r = this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2));
    r.toneMapping = T.ACESFilmicToneMapping;
    r.outputColorSpace = T.SRGBColorSpace;
    r.domElement.className = 'bomb-canvas';
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(33, 1.8, 0.1, 60);
    this._environment();
    this._lights();
    this._base();
    this._bomb();
    this._wires();
    this._fuse();
    this._effects();
    wrap.appendChild(r.domElement);
    wrap.classList.add('has3d');
    this.onResize = () => this.resize();
    this.onMove = (e) => {
      if (e.pointerType !== 'mouse' || this.still) return;
      const b = wrap.getBoundingClientRect();
      this.tilt.y = ((e.clientX - b.left) / b.width - 0.5) * 0.7;
      this.tilt.x = ((e.clientY - b.top) / b.height - 0.5) * 0.35;
    };
    this.onLeave = () => { this.tilt.x = this.tilt.y = 0; };
    window.addEventListener('resize', this.onResize);
    wrap.addEventListener('pointermove', this.onMove);
    wrap.addEventListener('pointerleave', this.onLeave);
    this.resize();
    this.last = performance.now();
    const loop = (now) => {
      this.raf = requestAnimationFrame(loop);
      const ms = now - this.last;
      this.last = now;
      // Yavaş cihaz: çözünürlüğü bir kez düşür
      if (ms > 34 && ms < 500 && ++this.slow === 45) { r.setPixelRatio(1); this.resize(); }
      this.update(Math.min(0.05, ms / 1000));
      r.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(loop);
  }

  _keep(o) { this.disposables.push(o); return o; }
  _mat(opts) { return this._keep(new this.T.MeshStandardMaterial(opts)); }
  _mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
    const m = new this.T.Mesh(this._keep(geo), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  _canvasTex(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const tex = this._keep(new this.T.CanvasTexture(c));
    tex.colorSpace = this.T.SRGBColorSpace;
    return { ctx: c.getContext('2d'), tex, w, h };
  }

  // Metalin yansıtacağı basit stüdyo ışıkları
  _environment() {
    const T = this.T, env = new T.Scene();
    env.background = new T.Color(0x3b4a6b);
    const geo = new T.BoxGeometry(1, 1, 1), mats = [];
    [[0xffffff, 9, [0, 7, 3], [6, 0.2, 3]], [0x93c5fd, 5, [-7, 1, 3], [0.2, 5, 3]], [0xfda4af, 5, [7, 1, 2], [0.2, 5, 3]], [0x334155, 1, [0, -6, 0], [12, 0.2, 12]]].forEach(([c, k, p, s]) => {
      const m = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) });
      mats.push(m);
      const b = new T.Mesh(geo, m);
      b.position.set(...p); b.scale.set(...s);
      env.add(b);
    });
    const pm = new T.PMREMGenerator(this.renderer);
    this.scene.environment = this._keep(pm.fromScene(env, 0.03)).texture;
    pm.dispose(); geo.dispose(); mats.forEach(m => m.dispose());
  }

  _lights() {
    const T = this.T;
    const key = new T.DirectionalLight(0xffffff, 1.8);
    key.position.set(-3, 5, 6);
    this.scene.add(key);
    this.sparkLight = new T.PointLight(0xffa53d, 14, 7, 1.6);
    this.scene.add(this.sparkLight);
    this.alarm = new T.PointLight(0xff2222, 0, 9, 1.4);
    this.alarm.position.set(0, 0.6, 3.2);
    this.scene.add(this.alarm);
  }

  _base() {
    const T = this.T, g = this.base = new T.Group();
    this.scene.add(g);
    const dark = this._mat({ color: 0x3f4f6b, metalness: 0.6, roughness: 0.45 });
    const brass = this._mat({ color: 0xd4a24a, metalness: 1, roughness: 0.28 });
    this._mesh(new T.BoxGeometry(4.9, 0.34, 2.5), dark, g, 0, -1.72, 0.25);
    const ring = this._mesh(new T.TorusGeometry(0.86, 0.13, 14, 40), brass, g, 0, -1.42, -0.1);
    ring.rotation.x = Math.PI / 2;
    BombScene3D.WIRES.forEach((c, i) => {
      const x = this._termX(i);
      const post = this._mesh(new T.CylinderGeometry(0.2, 0.24, 0.3, 20), brass, g, x, -1.42, 1);
      post.userData.i = i;
      const { ctx, tex } = this._canvasTex(64, 64);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#fff'; ctx.font = '800 50px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 32, 35);
      this._mesh(new T.PlaneGeometry(0.3, 0.3), this._keep(new T.MeshBasicMaterial({ map: tex })), g, x, -1.72, 1.51);
    });
  }

  _termX(i) { return -1.8 + i * 1.2; }

  _bomb() {
    const T = this.T, g = this.bomb = new T.Group();
    this.scene.add(g);
    this.bodyMat = this._mat({ color: 0x4b5d7a, metalness: 0.72, roughness: 0.3, emissive: 0x000000 });
    this._mesh(new T.SphereGeometry(1.4, 56, 40), this.bodyMat, g);
    const steel = this._mat({ color: 0x94a3b8, metalness: 1, roughness: 0.3 });
    // Sayacın üstünden ve altından geçen iki çelik kuşak + perçinler
    const rivetG = this._keep(new T.SphereGeometry(0.055, 10, 8));
    [0.86, -0.86].forEach(y => {
      const r = Math.sqrt(1.4 * 1.4 - y * y);
      this._mesh(new T.TorusGeometry(r, 0.06, 12, 72), steel, g, 0, y, 0).rotation.x = Math.PI / 2;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, m = new T.Mesh(rivetG, steel);
        m.position.set(Math.cos(a) * (r + 0.05), y, Math.sin(a) * (r + 0.05));
        g.add(m);
      }
    });
    this._mesh(new T.CylinderGeometry(0.34, 0.42, 0.34, 28), steel, g, 0, 1.45, 0);
    // Patron bombasının dikenleri
    this.spikes = new T.Group();
    const spikeG = this._keep(new T.ConeGeometry(0.15, 0.5, 14)), up = new T.Vector3(0, 1, 0);
    [[1, 0.25, 0.25], [-1, 0.25, 0.25], [0.8, 0.85, 0.1], [-0.8, 0.85, 0.1], [0.95, -0.45, 0.2], [-0.95, -0.45, 0.2]].forEach(p => {
      const d = new T.Vector3(...p).normalize(), m = new T.Mesh(spikeG, steel);
      m.position.copy(d).multiplyScalar(1.6);
      m.quaternion.setFromUnitVectors(up, d);
      this.spikes.add(m);
    });
    g.add(this.spikes);
    // Sayaç kutusu
    const box = this._mat({ color: 0x64748b, metalness: 0.6, roughness: 0.4 });
    this._mesh(new T.BoxGeometry(1.75, 0.86, 0.5), box, g, 0, 0.12, 1.22);
    this.lcd = this._canvasTex(256, 112);
    this._mesh(new T.PlaneGeometry(1.5, 0.64), this._keep(new T.MeshBasicMaterial({ map: this.lcd.tex, toneMapped: false })), g, 0, 0.12, 1.475);
    this._drawLcd('00', '#4ade80');
  }

  _drawLcd(text, color) {
    const key = text + color;
    if (this.lcdKey === key) return;
    this.lcdKey = key;
    const { ctx, tex, w, h } = this.lcd;
    ctx.fillStyle = '#03140e'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = color; ctx.shadowBlur = 14;
    ctx.font = `800 ${text.length > 3 ? 50 : 92}px ui-monospace, Menlo, monospace`;
    ctx.fillText(text, w / 2, h / 2 + 5);
    ctx.shadowBlur = 0;
    tex.needsUpdate = true;
  }

  // Her kablo iki yarım borudur; kesilince yarımlar kendi uçlarından sarkar
  _wires() {
    const T = this.T;
    this.wireGroup = new T.Group();
    this.scene.add(this.wireGroup);
    this.wires = BombScene3D.WIRES.map((c, i) => {
      const mat = this._mat({ color: c, metalness: 0.05, roughness: 0.38, emissive: c, emissiveIntensity: 0.12 });
      const a = new T.Vector3(-0.6 + i * 0.4, -0.25, 1.3), b = new T.Vector3(this._termX(i), -1.28, 1);
      const mid = new T.Vector3((a.x + b.x) / 2, -0.72, 1.85);
      const curve = new T.CatmullRomCurve3([a, new T.Vector3(a.x, -0.48, 1.68), mid, new T.Vector3(b.x, -0.95, 1.5), b]);
      const pts = curve.getPoints(40);
      const half = (list, pivot) => {
        const g = new T.Group();
        g.position.copy(pivot);
        const cv = new T.CatmullRomCurve3(list.map(p => p.clone().sub(pivot)));
        g.add(new T.Mesh(this._keep(new T.TubeGeometry(cv, 24, 0.085, 12)), mat));
        this.wireGroup.add(g);
        return g;
      };
      return { mat, top: half(pts.slice(0, 21), a), bottom: half(pts.slice(20), b), mid: pts[20], cut: 0, isCut: false, side: i < 2 ? -1 : 1 };
    });
  }

  _fuse() {
    const T = this.T, V = (x, y, z) => new T.Vector3(x, y, z);
    this.fuseCurve = new T.CatmullRomCurve3([V(0, 1.6, 0), V(0.12, 2.0, 0.05), V(0.75, 2.22, 0.2), V(1.4, 1.95, 0.35), V(2.0, 1.75, 0.35), V(2.5, 2.1, 0.3)]);
    this.fuseSeg = 90;
    const geo = new T.TubeGeometry(this.fuseCurve, this.fuseSeg, 0.075, 10);
    this.fuseMesh = this._mesh(geo, this._mat({ color: 0xd9b98a, roughness: 0.95, metalness: 0 }), this.bomb);
    this.fuseCount = geo.index.count;
  }

  _glow(inner, outer) {
    const { ctx, tex } = this._canvasTex(64, 64);
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, inner); g.addColorStop(0.35, outer); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    return tex;
  }

  _sprite(tex, additive = true) {
    const T = this.T;
    const s = new T.Sprite(this._keep(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending })));
    s.visible = false;
    this.scene.add(s);
    return s;
  }

  _effects() {
    const T = this.T;
    const fire = this._glow('#fffbe6', 'rgba(255,150,40,.75)');
    const smoke = this._glow('rgba(120,120,130,.75)', 'rgba(70,72,84,.45)');
    this.spark = this._sprite(fire);
    // Fitil kıvılcımları
    const N = this.N = 46;
    this.sp = { pos: new Float32Array(N * 3).fill(99), vel: new Float32Array(N * 3), life: new Float32Array(N) };
    const geo = this._keep(new T.BufferGeometry());
    geo.setAttribute('position', new T.BufferAttribute(this.sp.pos, 3));
    this.sparks = new T.Points(geo, this._keep(new T.PointsMaterial({ size: 0.13, map: fire, color: 0xffc46b, transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
    this.sparks.frustumCulled = false;
    this.scene.add(this.sparks);
    // Patlama
    this.flash = this._sprite(fire);
    this.puffs = Array.from({ length: 9 }, () => this._sprite(smoke, false));
    this.debrisN = 44;
    this.debris = new T.InstancedMesh(this._keep(new T.TetrahedronGeometry(0.2)), this._mat({ color: 0x475569, metalness: 0.8, roughness: 0.4, emissive: 0xff5a1f, emissiveIntensity: 0.6 }), this.debrisN);
    this.debris.frustumCulled = false;
    this.debris.visible = false;
    this.scene.add(this.debris);
    this.dummy = new T.Object3D();
    this.shards = [];
  }

  resize() {
    const w = this.wrap.clientWidth || 340, h = this.renderer.domElement.clientHeight || 220;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Sahne (5,2 x 4,6 birim) dar ekranda da tam sığsın
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    this.camDist = Math.max(4.6 / 2 / half, 5.9 / 2 / half / this.camera.aspect) + 1.2;
    this.camera.updateProjectionMatrix();
  }

  reset(boss) {
    this.state = 'live';
    this.enterT = this.still ? 1 : 0;
    this.shake = 0;
    this.bomb.visible = this.wireGroup.visible = true;
    this.bodyMat.color.set(boss ? 0xb3162a : 0x4b5d7a);
    this.bodyMat.emissive.set(0x000000);
    this.spikes.visible = !!boss;
    this.wires.forEach(w => { w.cut = 0; w.isCut = false; w.top.rotation.set(0, 0, 0); w.bottom.rotation.set(0, 0, 0); });
    this.hover(-1);
    this.debris.visible = this.flash.visible = false;
    this.puffs.forEach(p => { p.visible = false; });
  }

  fuse(ratio, sec) {
    this.ratio = ratio;
    this.sec = sec;
    // TubeGeometry yüzleri bombadan uca doğru sıralıdır: kalan kısım kadar çizilir
    this.fuseMesh.geometry.setDrawRange(0, Math.floor((this.fuseCount / this.fuseSeg) * Math.ceil(ratio * this.fuseSeg)));
    if (this.state === 'live') this._drawLcd(String(sec).padStart(2, '0'), sec <= 3 ? '#f87171' : '#4ade80');
  }

  hover(i) { this.wires.forEach((w, k) => { w.mat.emissiveIntensity = k === i ? 0.75 : 0.12; }); }

  cut(i) {
    const w = this.wires[i];
    if (!w) return;
    w.isCut = true;
    for (let k = 0; k < 16; k++) this._emit(w.mid, 2.6);
  }

  defuse() {
    this.state = 'defused';
    this._drawLcd('ETKİSİZ', '#4ade80');
    this.bodyMat.color.set(0x2fa86b);
    this.bodyMat.emissive.set(0x052e1a);
  }

  explode() {
    this.state = 'exploded';
    this.bomb.visible = this.wireGroup.visible = false;
    this.boomT = 0;
    this.shake = this.still ? 0 : 1;
    this.debris.visible = !this.still;
    this.flash.visible = true;
    this.shards = Array.from({ length: this.debrisN }, () => {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 1.6 - 0.6, sp = 3 + Math.random() * 6;
      return { p: [0, 0, 0], v: [Math.cos(a) * sp, u * sp, Math.sin(a) * sp * 0.8 + 1.5], r: Math.random() * 6, s: 0.5 + Math.random() * 1.4 };
    });
    this.puffs.forEach((p, i) => {
      p.visible = true;
      p.userData = { a: (i / this.puffs.length) * Math.PI * 2, d: 0.7 + Math.random() * 0.9, s: 1.6 + Math.random() * 1.3 };
    });
  }

  _emit(at, power) {
    const s = this.sp;
    this.next = ((this.next || 0) + 1) % this.N;
    const i = this.next * 3;
    s.pos[i] = at.x; s.pos[i + 1] = at.y; s.pos[i + 2] = at.z;
    for (let k = 0; k < 3; k++) s.vel[i + k] = (Math.random() - 0.5) * power;
    s.vel[i + 1] += power * 0.3;
    s.life[this.next] = 0.35 + Math.random() * 0.3;
  }

  update(dt) {
    this.t += dt;
    const t = this.t, live = this.state === 'live';
    // Yeni bomba yukarıdan düşüp yuvasına oturur
    this.enterT = Math.min(1, this.enterT + dt / 0.55);
    const e = this.enterT, bounce = e < 0.6 ? 1 - (e / 0.6) ** 2 : Math.sin(((e - 0.6) / 0.4) * Math.PI) * 0.07;
    const danger = live && this.sec <= 3;
    this.bomb.position.y = 0.02 + bounce * 4.2;
    this.wireGroup.visible = this.state !== 'exploded' && e > 0.6;
    const k = 1 - Math.pow(0.002, dt);
    const ty = this.still ? 0 : this.tilt.y + Math.sin(t * 0.9) * 0.05;
    this.bomb.rotation.y += (ty * 0.45 - this.bomb.rotation.y) * k;
    this.bomb.rotation.x += (this.tilt.x * 0.4 - this.bomb.rotation.x) * k;
    this.bomb.scale.setScalar(danger && !this.still ? 1 + Math.max(0, Math.sin(t * 13)) * 0.03 : 1);
    this.alarm.intensity = danger ? 10 + Math.sin(t * 13) * 10 : 0;

    // Fitil ucu
    const burning = live && this.ratio > 0;
    this.spark.visible = burning;
    this.sparkLight.intensity = burning ? 11 + Math.random() * 7 : 0;
    if (burning) {
      const tip = this.fuseCurve.getPoint(Math.max(0.001, this.ratio));
      this.bomb.updateMatrixWorld();
      this.bomb.localToWorld(tip);
      this.spark.position.copy(tip);
      this.sparkLight.position.set(tip.x, tip.y, tip.z + 0.4);
      this.spark.scale.setScalar(0.75 + Math.random() * 0.4);
      if (!this.still) { this._emit(tip, 2.2); this._emit(tip, 2.2); }
    }
    const s = this.sp;
    for (let i = 0; i < this.N; i++) {
      const j = i * 3;
      if (s.life[i] <= 0) { s.pos[j] = 99; continue; }
      s.life[i] -= dt;
      s.vel[j + 1] -= 5 * dt;
      for (let c = 0; c < 3; c++) s.pos[j + c] += s.vel[j + c] * dt;
    }
    this.sparks.geometry.attributes.position.needsUpdate = true;

    this.wires.forEach(w => {
      if (!w.isCut) return;
      w.cut += (1 - w.cut) * k;
      w.top.rotation.set(w.cut * 0.55, 0, -w.side * w.cut * 0.5);
      w.bottom.rotation.set(w.cut * 0.45, 0, -w.side * w.cut * 0.75);
    });

    if (this.state === 'exploded') {
      this.boomT += dt;
      const b = this.boomT;
      this.flash.scale.setScalar(2 + b * 26);
      this.flash.material.opacity = Math.max(0, 1 - b * 2.6);
      this.flash.position.set(0, 0.1, 1.5);
      this.sparkLight.position.set(0, 0.4, 2);
      this.sparkLight.intensity = Math.max(0, 160 * (1 - b * 2));
      this.puffs.forEach(p => {
        const u = p.userData, d = u.d * (0.4 + Math.min(1, b * 1.6));
        p.position.set(Math.cos(u.a) * d * 1.5, 0.1 + Math.sin(u.a) * d + b * 0.35, 0.4);
        p.scale.setScalar(u.s * (0.7 + Math.min(1.4, b * 1.1)));
        p.material.opacity = Math.max(0, 0.75 - b * 0.42);
      });
      this.shards.forEach((q, i) => {
        q.v[1] -= 9 * dt;
        for (let c = 0; c < 3; c++) q.p[c] += q.v[c] * dt;
        this.dummy.position.set(...q.p);
        this.dummy.rotation.set(q.r + b * 7, q.r * 2 + b * 5, 0);
        this.dummy.scale.setScalar(q.s * Math.max(0, 1 - b / 1.7));
        this.dummy.updateMatrix();
        this.debris.setMatrixAt(i, this.dummy.matrix);
      });
      this.debris.instanceMatrix.needsUpdate = true;
    }

    this.shake = Math.max(0, this.shake - dt * 2);
    const q = this.shake * 0.28;
    this.camera.position.set((Math.random() - 0.5) * q, 1.05 + (Math.random() - 0.5) * q, this.camDist);
    this.camera.lookAt(0, 0.28, 0);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.wrap.removeEventListener('pointermove', this.onMove);
    this.wrap.removeEventListener('pointerleave', this.onLeave);
    this.disposables.forEach(o => { try { o.dispose(); } catch (e) { /* yoksay */ } });
    this.debris.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.wrap.classList.remove('has3d');
  }
}

class WordBombGame {
  constructor() {
    // Soru kelimeleri aktif filtreden (özel/zorlu) gelir; çeldiriciler için geniş havuz.
    // Tüm kelimeler (uzun kelimeler ve kalıplar dahil) — eskiden yalnızca 3-10 harfli
    // tek kelimeler sorulduğu için havuzun büyük kısmı hiç gelmiyordu.
    // Aynı İngilizce kelimenin iki kaydı (kütüphane + kendi) tek sayılır.
    this.pool = uniqueWords(WordStore.getWords());
    this.maxLives = 3;
    this.lives = this.maxLives;
    this.score = 0;
    this.correctCount = 0;
    this.wrongCount = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.defused = 0;               // etkisiz hale getirilen bomba sayısı
    this.missed = new Map();        // turda kaçırılan kelimeler (id → kelime)

    this.question = null;   // { word, correct, options:[{text,correct}] }
    this.duration = 15;     // Aktif turun fitil süresi (saniye)
    this.selectedFuseDuration = 15; // Kullanıcının seçtiği merkezi fitil süresi
    this.remaining = 15;
    this.fuseTimer = null;
    this.locked = false;    // Cevap verildikten sonra kilit
    this.finished = false;
    this.keyboardHandler = null;
    this.awaitingContinue = false;
    this.timers = [];
    this.started = false;
    this.saved = null;              // { best, isNewBest } — tur başına bir kez kaydedilir
    this.scene3d = null;
    this.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    // Sekme/uygulama arka plana geçince fitil durur, dönünce kaldığı yerden yanar
    this.visibilityHandler = () => {
      if (document.hidden) {
        if (this.fuseTimer) { this.pausedLeft = Math.max(0, this.fuseEndTime - Date.now()); this.stopFuse(); }
      } else if (this.pausedLeft != null) {
        const left = this.pausedLeft;
        this.pausedLeft = null;
        if (!this.locked && !this.finished) this.startFuse(left);
      }
    };

    // Fitil süresi seçenekleri (rahat süreler)
    this.durationOptions = [
      { sec: 10, label: 'Hızlı', emoji: '⚡', desc: 'Keskin refleks • Zorlu tempo' },
      { sec: 15, label: 'Normal', emoji: '🔥', desc: 'Dengeli • Önerilen' },
      { sec: 20, label: 'Uzun', emoji: '⏳', desc: 'Rahat düşünme payı' },
      { sec: 25, label: 'Rahat', emoji: '🐢', desc: 'En sakin • Acele yok' }
    ];
    this.durations = this.durationOptions.map(o => o.sec);
  }

  init() {
    setGameHeader('Kelime Bombası', 'Fitil bitmeden doğru anlamın kablosunu kesin!');
    this.finished = false;
    this.locked = false;

    if (!this.pool || this.pool.length < 1 || WordStore.getAllWords().length < 4) {
      this.renderNoWords();
      return;
    }

    this.keyboardHandler = (e) => this.onPhysicalKey(e);
    window.addEventListener('keydown', this.keyboardHandler);
    document.addEventListener('visibilitychange', this.visibilityHandler);
    NightCourierGame.loadThree();   // süre seçilirken 3D sahne insin

    this.renderDurationSelect();
  }

  // --- Fitil Süresi Seçim Ekranı ---
  renderDurationSelect() {
    this.stopFuse();
    this.showTopFuse(false);
    updateGameScore(0);
    const livesContainer = document.getElementById('game-lives-container');
    if (livesContainer) livesContainer.classList.add('hidden');

    const stage = this.stage;
    if (!stage) return;
    stage.innerHTML = `
      <div class="w-full max-w-xl flex flex-col items-center text-center animate-pop">
        <div class="w-16 h-16 rounded-2xl bg-rose-500/20 text-rose-400 mx-auto flex items-center justify-center mb-4">
          <i data-lucide="bomb" class="w-8 h-8"></i>
        </div>
        <h3 class="text-2xl font-bold font-display text-white mb-1">Fitil Süresini Seç</h3>
        <p class="text-slate-400 text-sm mb-6">Her bombanın 4 kablosu var, her kabloda bir anlam yazar. Fitil bitmeden doğru kabloyu kes.
          Zorlu kelimeler <span class="text-rose-300 font-semibold">patron bombası</span> olarak gelir ve çift puan verir.</p>

        <div class="w-full grid grid-cols-2 gap-3 sm:gap-4">
          ${this.durationOptions.map(o => `
            <button class="bomb-duration-btn group p-5 rounded-2xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 hover:border-rose-500/60 transition flex flex-col items-center gap-1 shadow-lg" data-duration="${o.sec}">
              <span class="text-3xl leading-none">${o.emoji}</span>
              <span class="text-2xl font-extrabold font-display text-white group-hover:text-rose-300 transition">${o.sec} sn</span>
              <span class="text-xs font-semibold uppercase tracking-widest text-rose-400">${o.label}</span>
              <span class="text-[11px] text-slate-400 mt-1">${o.desc}</span>
            </button>
          `).join('')}
        </div>

        <button onclick="closeGame()" class="mt-6 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700 transition">Menüye Dön</button>
      </div>`;
    if (window.lucide) window.lucide.createIcons();
    stage.querySelectorAll('.bomb-duration-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const sec = parseInt(btn.getAttribute('data-duration'), 10);
        AudioService.playSfx('click');
        this.startGame(sec);
      });
    });
  }

  // --- Seçilen Fitil Süresi ile Oyunu Başlat ---
  startGame(seconds) {
    // Seçilen süreyi merkezi değişkene sayısal olarak ata
    const sec = Number(seconds);
    this.selectedFuseDuration = Number.isFinite(sec) && sec > 0 ? sec : 15;
    this.duration = this.selectedFuseDuration;
    this.remaining = this.selectedFuseDuration;
    this.lives = this.maxLives;
    this.score = 0;
    this.correctCount = 0;
    this.wrongCount = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.defused = 0;
    this.missed = new Map();
    this.repeats = new Map();       // kelime → bu turda kaç kez yeniden soruldu
    this.fixed = new Set();         // patlayıp sonra etkisiz hâle getirilenler
    this.finished = false;
    this.locked = false;
    this.started = true;
    this.saved = null;

    const livesContainer = document.getElementById('game-lives-container');
    if (livesContainer) livesContainer.classList.remove('hidden');
    const livesDisplay = document.getElementById('game-lives-display');
    if (livesDisplay) livesDisplay.textContent = this.lives;

    this.renderFrame();
    this.nextQuestion();
  }

  buildQuestion() {
    // Soru kelimesi: zorlu kelimeler öncelikli bir kuyruktan alınır.
    // Eş Anlamlılarla Çalış açıksa yalnızca eş anlamlısı olan kelimeler ve "≈ ?" sorusu.
    const synPool = synonymModeWords(this.pool);
    if (!this._wordQueue || this._wordQueue.length === 0) {
      this._wordQueue = WordProgress.order(synPool || this.pool, { gameType: 'word-bomb', limit: 300 });
    }
    const word = this._wordQueue.shift();
    if (synPool && word) {
      const sq = buildSynonymQuestion(word, 4);
      if (sq) return { word, correct: sq.correct, options: sq.options, boss: (word.wrongCount || 0) > 0, syn: sq };
    }
    // "Biliyor" ve üstü kelimelerin yarısı Türkçeden İngilizceye sorulur (hatırlama)
    const dir = WordProgress.stageOf(word) >= 2 && Math.random() < 0.5 ? 'tr-en' : 'en-tr';
    const label = (w) => (dir === 'tr-en' ? w.en : askTr(w));
    const correctText = label(word);

    // Çeldiriciler: doğru kelimeyle ortak anlamı olmayan 3 kelime (aynı tür öncelikli)
    const distractors = pickDistractorWords(WordStore.getQuizDistractorPool(), word, 3, dir === 'tr-en' ? 'en' : 'tr');
    if (distractors.length < 3) return null;

    const options = shuffleArray([
      { text: correctText, correct: true, word },
      ...distractors.map(w => ({ text: label(w), correct: false, word: w }))
    ]);

    const boss = (word.wrongCount || 0) > 0;
    return { word, correct: correctText, options, boss, dir };
  }

  nextQuestion() {
    if (this.finished) return;
    if (this.lives <= 0) { this.renderGameOver(); return; }

    const q = this.buildQuestion();
    if (!q) { this.renderNoWords(); return; }

    this.question = q;
    this.locked = false;
    this.awaitingContinue = false;
    // Her yeni soruda süre mutlaka seçilen fitil süresinden başlar
    this.duration = this.selectedFuseDuration;
    this.remaining = this.selectedFuseDuration;

    this.renderQuestion();
    this.startFuse();
  }

  level() { return 1 + Math.floor(this.defused / 8); }

  renderFrame() {
    const stage = this.stage;
    if (!stage) return;
    this._dispose3D();
    const wireX = [40, 120, 200, 280];
    stage.innerHTML = `
      <div class="w-full max-w-lg flex flex-col items-center">
        <div class="w-full flex items-center justify-between text-xs text-slate-400 mb-2 px-1">
          <span>Seviye <b id="bomb-level" class="text-white">1</b> · Bomba <b id="bomb-count" class="text-white">1</b></span>
          <span id="bomb-combo" class="text-amber-300 font-semibold hidden">🔥 Seri <span id="bomb-combo-val">0</span></span>
        </div>

        <!-- Hedef kelime -->
        <div class="w-full text-center mb-1">
          <span id="bomb-ask" class="text-xs font-semibold text-slate-400"></span>
          <span id="bomb-boss-tag" class="hidden text-xs font-bold text-rose-300">· Patron bombası, çift puan</span>
          <div class="flex items-center justify-center gap-2">
            <h3 id="bomb-target-word" class="text-3xl sm:text-4xl font-extrabold text-white font-display break-words">—</h3>
            <button id="bomb-speak-btn" class="p-2 rounded-lg bg-slate-700/70 hover:bg-slate-600 text-brand-300 transition shrink-0" title="Telaffuzu dinle">
              <i data-lucide="volume-2" class="w-5 h-5"></i>
            </button>
          </div>
        </div>

        <!-- Bomba sahnesi: 3D tuval; Three.js/WebGL yoksa bu SVG görünür -->
        <div id="bomb-scene" class="bomb-scene relative w-full">
          <svg viewBox="0 0 320 230" class="w-full h-auto block" aria-hidden="true">
            <defs>
              <radialGradient id="bombBody" cx="38%" cy="35%" r="70%">
                <stop offset="0%" stop-color="#64748b"/><stop offset="45%" stop-color="#1e293b"/><stop offset="100%" stop-color="#020617"/>
              </radialGradient>
              <radialGradient id="bombBodyBoss" cx="38%" cy="35%" r="70%">
                <stop offset="0%" stop-color="#f87171"/><stop offset="45%" stop-color="#7f1d1d"/><stop offset="100%" stop-color="#1c0505"/>
              </radialGradient>
            </defs>
            <g id="bomb-wires">
              ${wireX.map((x, i) => `
                <g class="bomb-wire" data-i="${i}">
                  <path class="bomb-wire-top" d="M${150 + i * 7} 178 C ${150 + i * 7} 192, ${x} 186, ${x} 202" />
                  <path class="bomb-wire-bottom" d="M${x} 202 L ${x} 228" />
                </g>`).join('')}
            </g>
            <g id="bomb-body-group" class="bomb-body-group">
              <circle id="bomb-body" cx="160" cy="118" r="66" fill="url(#bombBody)" />
              <ellipse cx="136" cy="92" rx="16" ry="10" fill="#ffffff" opacity="0.12" />
              <rect x="146" y="46" width="28" height="14" rx="3" fill="#475569" />
              <rect x="112" y="104" width="96" height="34" rx="6" fill="#022c22" stroke="#14532d" stroke-width="2" />
              <text id="bomb-lcd" x="160" y="128" text-anchor="middle" class="bomb-lcd">00</text>
              <text id="bomb-stamp" x="160" y="125" text-anchor="middle" class="bomb-stamp">ETKİSİZ</text>
            </g>
            <path id="bomb-fuse-bg" d="M160 46 C 160 22, 196 12, 222 24 S 262 40, 278 16" class="bomb-fuse-burnt" />
            <path id="bomb-fuse" d="M160 46 C 160 22, 196 12, 222 24 S 262 40, 278 16" class="bomb-fuse" />
            <g id="bomb-spark" class="bomb-spark"><circle r="7" fill="#fbbf24" opacity="0.5"/><circle r="3.5" fill="#fff7ed"/></g>
          </svg>
          <div id="bomb-fx" class="absolute inset-0 pointer-events-none overflow-hidden"></div>
          <div id="bomb-explain" class="bomb-explain hidden"></div>
        </div>

        <!-- Kablolar = şıklar -->
        <div id="bomb-options" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full mt-1"></div>
        <p id="bomb-feedback" class="mt-2 min-h-[1.25rem] text-sm font-semibold text-center"></p>

      </div>`;
    if (window.lucide) window.lucide.createIcons();
    this.showTopFuse(false);
    const fuse = document.getElementById('bomb-fuse');
    this.fuseLen = fuse && fuse.getTotalLength ? fuse.getTotalLength() : 200;
    const speakBtn = document.getElementById('bomb-speak-btn');
    if (speakBtn) speakBtn.addEventListener('click', () => this.speak());
    const wrap = document.getElementById('bomb-scene');
    NightCourierGame.loadThree().then(T => {
      if (!T || !wrap || !wrap.isConnected || this.finished || this.scene3d) return;
      try {
        this.scene3d = new BombScene3D(T, wrap, this.reducedMotion);
        if (this.question) this.scene3d.reset(this.question.boss);
        this.drawFuse(this.remaining / this.duration);
      } catch (e) { console.warn('3D bomba açılamadı, 2D sahne kullanılıyor:', e); this.scene3d = null; }
    });
  }

  _dispose3D() {
    if (this.scene3d) { this.scene3d.dispose(); this.scene3d = null; }
  }

  // Fitil: bombadan uca doğru kalan kısım çizilir, kıvılcım yanan uçta durur
  drawFuse(ratio) {
    const r = Math.max(0, Math.min(1, ratio));
    const fuse = document.getElementById('bomb-fuse');
    const spark = document.getElementById('bomb-spark');
    if (!fuse) return;
    const L = this.fuseLen || 200;
    fuse.style.strokeDasharray = `${r * L} ${L}`;
    if (spark && fuse.getPointAtLength) {
      const pt = fuse.getPointAtLength(r * L);
      spark.setAttribute('transform', `translate(${pt.x} ${pt.y})`);
      spark.style.opacity = r > 0 ? '1' : '0';
    }
    const sec = Math.ceil(r * (this.duration || this.selectedFuseDuration));
    if (this.scene3d) this.scene3d.fuse(r, sec);
    const lcd = document.getElementById('bomb-lcd');
    if (lcd) {
      lcd.textContent = String(sec).padStart(2, '0');
      lcd.classList.toggle('bomb-lcd-danger', sec <= 3);
    }
  }

  static WIRE_COLORS = ['#ef4444', '#3b82f6', '#eab308', '#22c55e'];

  renderQuestion() {
    const stage = this.stage;
    if (!stage || !this.question) return;
    const q = this.question;

    updateGameScore(this.score);
    const livesDisplay = document.getElementById('game-lives-display');
    if (livesDisplay) livesDisplay.textContent = this.lives;

    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('bomb-target-word', q.dir === 'tr-en' ? askTr(q.word) : q.word.en);
    set('bomb-ask', q.syn ? 'Eş anlamlısı hangi kabloda?' : q.dir === 'tr-en' ? 'İngilizcesi hangi kabloda?' : 'Türkçesi hangi kabloda?');
    const target = document.getElementById('bomb-target-word');
    if (target) target.classList.toggle('bomb-target-tr', q.dir === 'tr-en');
    const speakBtn = document.getElementById('bomb-speak-btn');   // TR→EN'de dinletmek cevabı verir
    if (speakBtn) speakBtn.classList.toggle('hidden', q.dir === 'tr-en');
    const explain = document.getElementById('bomb-explain');
    if (explain) { explain.classList.add('hidden'); explain.innerHTML = ''; }
    set('bomb-level', this.level());
    set('bomb-count', this.correctCount + this.wrongCount + 1);
    set('bomb-combo-val', this.combo);
    const comboEl = document.getElementById('bomb-combo');
    if (comboEl) comboEl.classList.toggle('hidden', this.combo < 2);
    const bossTag = document.getElementById('bomb-boss-tag');
    if (bossTag) bossTag.classList.toggle('hidden', !q.boss);
    const body = document.getElementById('bomb-body');
    if (body) body.setAttribute('fill', q.boss ? 'url(#bombBodyBoss)' : 'url(#bombBody)');
    const fb = document.getElementById('bomb-feedback');
    if (fb) { fb.textContent = ''; fb.className = 'mt-2 min-h-[1.25rem] text-sm font-semibold text-center'; }

    // Sahneyi sıfırla: kablolar sağlam, damga gizli, yeni bomba içeri kayar
    const scene = document.getElementById('bomb-scene');
    if (scene) {
      scene.classList.remove('bomb-defused', 'bomb-exploded', 'bomb-enter');
      void scene.offsetWidth;
      scene.classList.add('bomb-enter');
    }
    stage.querySelectorAll('.bomb-wire').forEach((g, i) => {
      g.classList.remove('cut');
      g.style.setProperty('--wire', WordBombGame.WIRE_COLORS[i]);
    });
    const fx = document.getElementById('bomb-fx');
    if (fx) fx.innerHTML = '';

    const opts = document.getElementById('bomb-options');
    if (opts) {
      opts.innerHTML = q.options.map((o, i) => `
        <button class="bomb-option" data-idx="${i}" style="--wire:${WordBombGame.WIRE_COLORS[i]}">
          <span class="bomb-option-key">${i + 1}</span>
          <span class="bomb-option-text">${escapeHtml(o.text)}</span>
        </button>
      `).join('');
      opts.querySelectorAll('.bomb-option').forEach(btn => {
        const i = Number(btn.getAttribute('data-idx'));
        btn.addEventListener('click', () => this.answer(i));
        btn.addEventListener('pointerenter', () => { if (this.scene3d && !this.locked) this.scene3d.hover(i); });
        btn.addEventListener('pointerleave', () => { if (this.scene3d) this.scene3d.hover(-1); });
      });
    }
    if (this.scene3d) this.scene3d.reset(q.boss);
    this.drawFuse(1);
  }

  cutWire(idx) {
    const g = this.stage && this.stage.querySelector(`.bomb-wire[data-i="${idx}"]`);
    if (g) g.classList.add('cut');
    if (this.scene3d) this.scene3d.cut(idx);
  }

  explode() {
    const scene = document.getElementById('bomb-scene');
    const fx = document.getElementById('bomb-fx');
    if (scene) scene.classList.add('bomb-exploded');
    if (this.scene3d) this.scene3d.explode();
    else if (fx) {
      const parts = Array.from({ length: 18 }, () => {
        const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 110;
        const c = ['#f97316', '#fbbf24', '#ef4444', '#fde68a'][Math.floor(Math.random() * 4)];
        return `<span class="bomb-particle" style="--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;background:${c}"></span>`;
      }).join('');
      fx.innerHTML = `<span class="bomb-flash"></span>${parts}`;
    }
    const st = this.stage;
    if (st && !this.reducedMotion) { st.classList.remove('bomb-shake'); void st.offsetWidth; st.classList.add('bomb-shake'); }
  }

  renderNoWords() {
    this.stopFuse();
    this.showTopFuse(false);
    const stage = this.stage;
    if (!stage) return;
    stage.innerHTML = `
      <div class="text-center p-6 max-w-md">
        <div class="w-16 h-16 rounded-2xl bg-amber-500/20 text-amber-400 mx-auto flex items-center justify-center mb-4">
          <i data-lucide="alert-triangle" class="w-8 h-8"></i>
        </div>
        <h3 class="text-xl font-bold font-display text-white mb-2">Yeterli Kelime Yok</h3>
        <p class="text-slate-300 text-sm mb-4">Bu oyun için anlamları farklı en az 4 kelime gerekiyor. Kelime seçiminizi değiştirin.</p>
        <button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700 transition">Menüye Dön</button>
      </div>`;
    if (window.lucide) window.lucide.createIcons();
  }

  // ---------------------------------------------------------------------------
  // Cevap & akış
  // ---------------------------------------------------------------------------
  answer(idx) {
    if (this.locked || this.finished || !this.question) return;
    const opt = this.question.options[idx];
    if (!opt) return;
    this.locked = true;
    this.stopFuse();

    const buttons = this.stage ? this.stage.querySelectorAll('.bomb-option') : [];
    // Doğru şıkkı her durumda yeşil vurgula
    buttons.forEach((btn, i) => {
      btn.disabled = true;
      if (this.question.options[i].correct) btn.classList.add('bomb-option-correct');
    });
    this.cutWire(idx);

    if (opt.correct) {
      const levelBefore = this.level();
      this.correctCount++;
      this.defused++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      const timeBonus = Math.round(Math.max(0, this.remaining) * 2);
      const points = (10 + timeBonus + (Math.min(5, this.combo) * 5)) * (this.question.boss ? 2 : 1);
      this.score += points;
      const id = String(this.question.word.id);
      // Bu turda patlamış kelime: cevabı az önce görüldü, hafızayı ilerletmez
      if (this.missed.has(id)) this.fixed.add(id);
      WordStore.recordSuccess(this.question.word.id, 'word-bomb', this.missed.has(id) ? 'practice' : this.question.dir === 'tr-en' ? 'recall' : '');
      AudioService.playSfx('correct');
      const scene = document.getElementById('bomb-scene');
      if (scene) scene.classList.add('bomb-defused');
      if (this.scene3d) this.scene3d.defuse();
      const fb = document.getElementById('bomb-feedback');
      if (this.level() > levelBefore) {
        this.score += 50 * levelBefore;
        if (fb) { fb.textContent = `Seviye ${this.level()}! +${50 * levelBefore} bonus`; fb.className += ' text-amber-300'; }
        AudioService.playSfx('win');
      } else if (fb) { fb.textContent = `Etkisiz! +${points}`; fb.className += ' text-emerald-400'; }
      updateGameScore(this.score);
      this._later(() => this.nextQuestion(), 900);
    } else {
      if (buttons[idx]) buttons[idx].classList.add('bomb-option-wrong');
      this.registerMiss(opt);
    }
  }

  registerMiss(chosen = null) {
    this.combo = 0;
    this.wrongCount++;
    this.lives = Math.max(0, this.lives - 1);
    const livesDisplay = document.getElementById('game-lives-display');
    if (livesDisplay) livesDisplay.textContent = this.lives;
    // Yanlış yapılan kelimeyi "Zorlu Kelimeler" listesine kaydet (turda kelime başına 1 kez)
    const w = this.question && this.question.word;
    if (w && !this.missed.has(String(w.id))) {
      this.missed.set(String(w.id), w);
      WordStore.recordMistake(w.id, 'word-bomb', this.question.dir === 'tr-en' ? 'recall' : '');
      if (!this.question.syn && chosen) Confused.add(w, chosen.word);   // süre dolunca seçim yok
    }
    // Patlayan kelime 4 bomba sonra geri gelir (en çok 2 kez)
    if (w && this._wordQueue) {
      const n = this.repeats.get(String(w.id)) || 0;
      if (n < 2) { this.repeats.set(String(w.id), n + 1); this._wordQueue.splice(Math.min(3, this._wordQueue.length), 0, w); }
    }
    AudioService.playSfx('wrong');
    this.explode();
    // Önce patlama görünsün, sonra doğru cevap; oyuncu "Devam" diyene kadar beklenir
    this._later(() => this._explain(chosen), this.reducedMotion ? 0 : 700);
  }

  _explain(chosen) {
    const q = this.question;
    const el = document.getElementById('bomb-explain');
    if (!q || !el) return;
    const cw = chosen && !chosen.correct ? chosen.word : null;
    const last = this.lives <= 0;
    el.innerHTML = `
      <p class="bomb-explain-top">${chosen ? 'Yanlış kablo' : 'Süre doldu'} · ${last ? 'canınız bitti' : `${this.lives} can kaldı`}</p>
      <p class="bomb-explain-main">${q.syn ? escapeHtml(synonymExplainText(q.syn)) : `<b>${escapeHtml(q.word.en)}</b> = ${escapeHtml(q.word.tr)}`}</p>
      ${cw ? `<p class="bomb-explain-sub">Kestiğiniz: <b>${escapeHtml(cw.en)}</b> = ${escapeHtml(cw.tr)}</p>` : ''}
      <div class="flex flex-wrap items-center justify-center gap-2 mt-3">
        <button id="bomb-listen" class="mc3d-listen" title="Dinle (R)"><i data-lucide="volume-2" class="w-4 h-4"></i> Dinle</button>
        <button id="bomb-continue" class="mc3d-continue">${last ? 'Sonucu Gör' : 'Devam'} <span>Enter ↵</span></button>
      </div>`;
    el.classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
    this.awaitingContinue = true;
    document.getElementById('bomb-listen').addEventListener('click', () => this.speak());
    const cont = document.getElementById('bomb-continue');
    cont.addEventListener('click', () => this._continue());
    cont.focus({ preventScroll: true });
    keepSceneVisible(document.getElementById('bomb-scene'), this.reducedMotion);
  }

  _continue() {
    if (!this.awaitingContinue || this.finished) return;
    this.awaitingContinue = false;
    this.nextQuestion();   // can bittiyse oyun sonunu açar
  }

  _later(fn, ms) { this.timers.push(setTimeout(() => { if (!this.finished) fn(); }, ms)); }

  onPhysicalKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || this.finished || !e.key) return;
    if (this.awaitingContinue) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); this._continue(); }
      else if (e.key.toLowerCase() === 'r') { e.preventDefault(); this.speak(); }
      return;
    }
    if (this.locked) return;
    const map = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
    const idx = map[e.key.toLowerCase()];
    if (idx != null) { e.preventDefault(); this.answer(idx); }
  }

  speak() {
    if (this.question && this.question.word) AudioService.speak(this.question.word.en);
  }

  // ---------------------------------------------------------------------------
  // Fitil (süre çubuğu)
  // ---------------------------------------------------------------------------
  startFuse(leftMs = null) {
    // Önceki zamanlayıcıyı mutlaka temizle (üst üste binen interval'leri önler)
    this.stopFuse();

    // Süreyi mutlaka seçilen fitil süresinden al (eski sabit değer kullanılmaz)
    const seconds = Number(this.selectedFuseDuration) > 0
      ? Number(this.selectedFuseDuration)
      : Number(this.duration) || 15;
    const totalMs = seconds * 1000;

    const startTime = Date.now();
    const endTime = startTime + (leftMs == null ? totalMs : leftMs);
    this.fuseEndTime = endTime;
    this.duration = seconds;
    this.remaining = (endTime - startTime) / 1000;

    const render = () => {
      const now = Date.now();
      const leftMs = Math.max(0, endTime - now);
      const pct = (leftMs / totalMs) * 100;
      this.drawFuse(pct / 100);
      this.remaining = leftMs / 1000;
      return leftMs;
    };

    render();

    this.fuseTimer = setInterval(() => {
      if (this.locked || this.finished || this.lives <= 0) return;
      const leftMs = render();
      if (leftMs <= 0) this.timeout();
    }, 100);
  }

  stopFuse() {
    if (this.fuseTimer) { clearInterval(this.fuseTimer); this.fuseTimer = null; }
    this.fuseEndTime = null;
  }

  timeout() {
    if (this.locked || this.finished) return;
    this.locked = true;
    this.stopFuse();
    const buttons = this.stage ? this.stage.querySelectorAll('.bomb-option') : [];
    buttons.forEach((btn, i) => {
      btn.disabled = true;
      if (this.question && this.question.options[i].correct) btn.classList.add('bomb-option-correct');
    });
    this.drawFuse(0);
    this.registerMiss();
  }

  // ---------------------------------------------------------------------------
  // Oyun sonu
  // ---------------------------------------------------------------------------
  // Skor ve rekor tur başına bir kez kaydedilir; oyun ortasında çıkılırsa da kaybolmaz
  _save() {
    if (this.saved || !this.started) return this.saved;
    let best = 0;
    try { best = Number(localStorage.getItem('wordbomb_best_v1') || 0); } catch (e) { /* yoksay */ }
    this.saved = { best, isNewBest: this.score > best };
    if (this.saved.isNewBest) { try { localStorage.setItem('wordbomb_best_v1', String(this.score)); } catch (e) { /* yoksay */ } }
    try { if (AuthStore && AuthStore.user && AuthStore.user.id) AuthStore.recordStatToBackend('word-bomb', this.score, []); } catch (e) { /* yoksay */ }
    WordProgress.flush();
    return this.saved;
  }

  renderGameOver() {
    this.finished = true;
    this._dispose3D();
    this.stopFuse();
    this.showTopFuse(false);
    const stage = this.stage;
    if (!stage) return;

    const missed = Array.from((this.missed || new Map()).values());
    const { best, isNewBest } = this._save();
    const total = this.correctCount + this.wrongCount;
    const accuracy = total > 0 ? Math.round((this.correctCount / total) * 100) : 0;

    stage.innerHTML = `
      <div class="mc3d text-center w-full max-w-lg mx-auto flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="mc3d-medal-scene">
          <div class="mc3d-medal ${isNewBest ? 'gold' : accuracy >= 70 ? 'silver' : ''}" style="--pct:${accuracy}">
            <div class="mc3d-medal-face"><span class="mc3d-medal-pct">${this.score}</span><span class="mc3d-medal-sub">${isNewBest ? 'yeni rekor' : 'puan'}</span></div>
          </div>
        </div>
        <h3 class="text-2xl font-bold font-display text-white mb-1">Oyun Bitti!</h3>
        <p class="text-slate-400 text-sm mb-4">${this.defused} bombayı etkisiz hâle getirdiniz.${isNewBest ? '' : ` Rekorunuz ${best}.`}</p>
        <div class="w-full grid grid-cols-4 gap-2.5 mb-6">
          <div class="mc3d-stat"><p>Başarı</p><b class="text-white">%${accuracy}</b></div>
          <div class="mc3d-stat"><p>Patlayan</p><b class="text-rose-300">${this.wrongCount}</b></div>
          <div class="mc3d-stat"><p>En iyi seri</p><b class="text-amber-300">${this.maxCombo}</b></div>
          <div class="mc3d-stat"><p>Seviye</p><b class="text-white">${this.level()}</b></div>
        </div>
        ${missed.length ? `
          <p class="w-full text-xs text-slate-400 text-left mb-1.5">Patlayan bombalar (${missed.length})</p>
          <div class="w-full space-y-1.5 max-h-56 overflow-y-auto mb-4 text-left">
            ${missed.map(w => `<div class="px-3 py-2 rounded-lg bg-slate-900/70 border border-rose-500/30 text-sm">
              <b class="text-rose-300">${escapeHtml(w.en)}</b> <span class="text-slate-300">— ${escapeHtml(w.tr)}</span>${this.fixed.has(String(w.id)) ? ' <span class="text-emerald-300 text-xs">düzeltildi</span>' : ''}</div>`).join('')}
          </div>` : ''}

        <div class="flex items-center justify-center gap-3 flex-wrap">
          ${missed.length ? '<button id="bomb-study-btn" class="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition">Kaçırdıklarımı Çalış</button>' : ''}
          <button onclick="launchGame('word-bomb')" class="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition flex items-center gap-1.5">
            <i data-lucide="rotate-ccw" class="w-4 h-4"></i> Tekrar Oyna
          </button>
          <button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm transition border border-slate-700">Menüye Dön</button>
        </div>
      </div>`;
    if (window.lucide) window.lucide.createIcons();
    const study = document.getElementById('bomb-study-btn');
    if (study) study.addEventListener('click', () => {
      this.destroy();
      currentGameInstance = new ReviewCenterGame(missed);
      currentGameInstance.init();
    });
  }

  showTopFuse(visible) {
    const el = document.getElementById('game-fuse-container');
    if (el) el.classList.toggle('hidden', !visible);
  }

  get stage() { return document.getElementById('game-stage'); }

  destroy() {
    this.stopFuse();
    if (this.stage) this.stage.classList.remove('bomb-shake');
    if (this.started && this.score > 0) this._save();
    this.finished = true;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this._dispose3D();
    document.removeEventListener('visibilitychange', this.visibilityHandler);
    if (this.keyboardHandler) {
      window.removeEventListener('keydown', this.keyboardHandler);
      this.keyboardHandler = null;
    }
    this.showTopFuse(false);
    const livesContainer = document.getElementById('game-lives-container');
    if (livesContainer) livesContainer.classList.add('hidden');
  }
}

GAMES['word-bomb'] = WordBombGame;

// ============================================================================
// MODÜL: KELİME ARENASI (word-arena) — 3D hayatta kalma + kelime toplama
// ----------------------------------------------------------------------------
//  * Oyuncu yüzen adada dolaşır (sürükle / WASD / oklar), silah kendiliğinden ateş eder.
//  * "Kelime anı": üstte kelime ve şıklar çıkar, adada aynı renkte daireler belirir; düşmanlar yavaşlar.
//    Cevap, dairenin İÇİNDE KISA SÜRE DURARAK verilir (üstünden geçmek cevap sayılmaz). Şıkka dokunmak ya da
//    1-4 tuşu karakteri o daireye kendiliğinden götürür.
//  * Yanlışta / süre dolunca oyun durur, tüm anlamlar gösterilir ve "Devam" beklenir; kelime sonra tekrar gelir.
//  * Seviye atlayınca önce güç seçilir, SONRA kelimesi sorulur (kolay kelime görülüp seçilmesin).
//  * Yanlış kelime turda bir kez recordMistake edilir; turda ikinci kez sorulan kelime 'practice' sayılır.
//  * Sahne (ArenaScene3D / yedeği ArenaScene2D) yalnızca durumu okuyup çizer; oyun mantığını sahneye taşımayın.
// ============================================================================
class ArenaScene3D {
  constructor(T, wrap, game) {
    this.T = T; this.game = game; this.wrap = wrap;
    this.t = 0; this.shake = 0; this.shift = 0; this.frames = []; this.warm = 0; this.low = false; this.disposables = [];
    this.mobile = window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : false;
    const r = this.renderer = new T.WebGLRenderer({ antialias: !this.mobile, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 2));
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    r.outputColorSpace = T.SRGBColorSpace;
    r.shadowMap.enabled = true;
    this.canvas = r.domElement;
    this.canvas.className = 'ar3d-canvas';
    this.onLost = (e) => { e.preventDefault(); this.lost = true; game.sceneLost(); };
    this.canvas.addEventListener('webglcontextlost', this.onLost);
    wrap.insertBefore(this.canvas, wrap.firstChild);
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x3d5a86);   // bulut aralarından görünen gök
    this.camera = new T.PerspectiveCamera(38, 1, 0.1, 160);
    this.m = new T.Matrix4(); this.q = new T.Quaternion(); this.v = new T.Vector3(); this.s = new T.Vector3();
    this.e = new T.Euler(); this.c = new T.Color();
    this.wind = { value: 0 };
    this._light();
    this._world();
    this._enemies();
    this._items();
    this._pads();
    this._hero();
    this._effects();
    try {
      // Bilgisayarda kenar yumuşatma ışıma katmanında da sürsün
      this.composer = new T.EffectComposer(r, this.mobile ? undefined : new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }));
      this.composer.addPass(new T.RenderPass(this.scene, this.camera));
      this.bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), 0.22, 0.5, 1);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new T.OutputPass());
    } catch (e) { this.composer = null; }
  }

  _keep(o) { this.disposables.push(o); return o; }

  _tex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = this._keep(new this.T.CanvasTexture(c));
    t.colorSpace = this.T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  // Her açılışta aynı ada: sabit tohumlu rastgele
  _rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  _light() {
    const T = this.T, sc = this.scene;
    sc.add(new T.HemisphereLight(0xbfd2ff, 0x6b6a45, 1.15));
    const sun = this.sun = new T.DirectionalLight(0xffd9a0, 2.9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(this.mobile ? 1024 : 2048, this.mobile ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 });
    sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
    sc.add(sun, sun.target);
    // Küçük gökyüzü yansıması: kristal ve metaller düz plastik görünmesin
    const env = new T.Scene(), g = new T.SphereGeometry(10, 16, 12), p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; this.c.set(y > 0 ? 0xffe9c9 : 0x5a6b52).lerp(new T.Color(y > 0 ? 0x86a9e8 : 0x2b3547), Math.abs(y)); col.push(this.c.r, this.c.g, this.c.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }), pm = new T.PMREMGenerator(this.renderer);
    env.add(new T.Mesh(g, mat));
    const rt = this._keep(pm.fromScene(env, 0.04));
    sc.environment = rt.texture; sc.environmentIntensity = 0.45;
    pm.dispose(); g.dispose(); mat.dispose();
  }

  // --- Biçim araçları -------------------------------------------------------
  _rock(r, seed, detail = 1, rough = 0.22) {
    const g = new this.T.IcosahedronGeometry(r, detail), p = g.attributes.position;
    const h = (x, y, z) => { const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72 + seed * 9.17) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (h(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)) - 0.5) * 2 * rough;
      p.setXYZ(i, x * k, y * k, z * k);
    }
    g.userData.flat = true;
    return g;
  }
  _lathe(pts, seg = 16) { return new this.T.LatheGeometry(pts.map(p => new this.T.Vector2(p[0], p[1])), seg); }

  // Parçaları tek geometride birleştirir: renk köşelerde durur, alt kısımlar hafif koyulaşır (dip gölgesi).
  // parça = [geometri, renk, konum, ölçek, dönüş, { limb: [tür, yan, eksenY], ao }]
  _merge(parts) {
    const T = this.T, pos = [], nor = [], col = [], limb = [];
    for (const [geo, color, at = [0, 0, 0], sc = 1, rot, o = {}] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      if (geo.userData.flat) g.computeVertexNormals();
      g.computeBoundingBox();
      const y0 = g.boundingBox.min.y, yh = Math.max(1e-4, g.boundingBox.max.y - y0), src = g.attributes.position.array.slice();
      this.m.compose(this.v.set(...at), this.q.setFromEuler(this.e.set(...(rot || [0, 0, 0]))), this.s.set(...(Array.isArray(sc) ? sc : [sc, sc, sc])));
      g.applyMatrix4(this.m);
      const c = Array.isArray(color) ? color : this.c.set(color).toArray(), ao = o.ao == null ? 0.38 : o.ao, l = o.limb || [0, 0, 0];
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) {
        const k = 1 - ao * (1 - Math.min(1, (src[i + 1] - y0) / yh * 1.3));
        pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c[0] * k, c[1] * k, c[2] * k); limb.push(...l);
      }
      g.dispose(); geo.dispose();
    }
    const out = this._keep(new T.BufferGeometry());
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    out.setAttribute('limb', new T.Float32BufferAttribute(limb, 3));
    return out;
  }

  // --- Ada ------------------------------------------------------------------
  _world() {
    const T = this.T, R = WordArenaGame.R, RO = this.RO = R + 3.4, sc = this.scene, rnd = this._rng(4242), TAU = Math.PI * 2;
    // Yerleşim önce belirlenir; dip gölgeleri ve ışık lekeleri zemin dokusuna boyanır
    const props = [], ring = (n, off, d, kind, size, jit = 0) => { for (let i = 0; i < n; i++) props.push({ kind, a: (i + off) / n * TAU + (rnd() - 0.5) * jit, d: d + (rnd() - 0.5) * jit * 2, s: size * (0.85 + rnd() * 0.35), k: rnd() }); };
    ring(8, 0.5, R + 0.95, 'lamp', 1);
    ring(8, 0, R + 1.5, 'pillar', 1);
    ring(15, 0.3, R + 2.2, 'tree', 1, 0.24);
    ring(22, 0.7, R + 2.2, 'bush', 0.55, 0.3);
    ring(16, 0.15, R + 2.3, 'rock', 0.6, 0.3);
    ring(8, 0.24, R + 1.2, 'crystal', 0.8, 0.1);
    props.forEach(p => { p.x = Math.cos(p.a) * p.d; p.z = Math.sin(p.a) * p.d; });
    const S = 2048, U = S / (RO * 2), px = v => S / 2 + v * U;
    const map = this._tex(S, S, (c) => {
      const blob = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col + a + ')'); g.addColorStop(1, col + '0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
      c.fillStyle = '#5f8f4e'; c.fillRect(0, 0, S, S);
      for (let i = 0; i < 420; i++) blob(rnd() * S, rnd() * S, 50 + rnd() * 150, ['rgba(126,170,86,', 'rgba(58,108,70,', 'rgba(160,178,92,'][i % 3], 0.16);
      c.lineWidth = 2;
      for (let i = 0; i < 9000; i++) { const x = rnd() * S, y = rnd() * S; c.strokeStyle = i % 2 ? 'rgba(172,204,112,.28)' : 'rgba(38,82,52,.28)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 6, y - 5 - rnd() * 7); c.stroke(); }
      // Taş meydan: halkalar hâlinde, kenarı aşınmış, araları yosunlu
      const stone = (r0, r1, a0, a1, tone) => {
        const g = 1.8, P = []; const seg = Math.max(2, Math.ceil((a1 - a0) * r1 / 0.5));
        const j = () => (rnd() - 0.5) * 2.4;
        for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; P.push([a, r1 * U - g]); }
        for (let i = seg; i >= 0; i--) { const a = a0 + (a1 - a0) * i / seg; P.push([a, r0 * U + g]); }
        c.beginPath();
        P.forEach(([a, r], i) => { const edge = i % (seg + 1) === 0 ? 1 : i % (seg + 1) === seg ? -1 : 0, up = i <= seg ? 1 : -1, aa = a + edge * up * g / r; c.lineTo(S / 2 + Math.cos(aa) * r + j(), S / 2 + Math.sin(aa) * r + j()); });
        c.closePath();
        const [h, s, l] = tone;
        c.fillStyle = `hsl(${h + (rnd() - 0.5) * 12} ${s}% ${l + (rnd() - 0.5) * 9}%)`;
        c.shadowColor = 'rgba(34,40,28,.6)'; c.shadowBlur = 5; c.shadowOffsetY = 3; c.fill();
        c.shadowColor = 'transparent'; c.save(); c.clip();
        c.strokeStyle = 'rgba(255,240,206,.2)'; c.lineWidth = 4; c.stroke();
        const am = (a0 + a1) / 2, rm = (r0 + r1) / 2 * U;
        for (let i = 0; i < 5; i++) blob(S / 2 + Math.cos(am) * rm + (rnd() - 0.5) * 90, S / 2 + Math.sin(am) * rm + (rnd() - 0.5) * 90, 12 + rnd() * 36, rnd() > 0.45 ? 'rgba(54,56,66,' : 'rgba(250,236,204,', 0.17);
        if (rnd() < 0.2) blob(S / 2 + Math.cos(am) * rm, S / 2 + Math.sin(am) * rm, 44, 'rgba(92,134,72,', 0.6);
        c.restore();
      };
      blob(S / 2, S / 2, 14.6 * U, 'rgba(84,86,66,', 0.9);
      const band = (r0, r1, n, tone, miss = 0) => { const o = rnd(); for (let i = 0; i < n; i++) if (rnd() >= miss) stone(r0, r1, (i + o) / n * TAU, (i + 1 + o) / n * TAU, tone); };
      const A = [32, 9, 47], B = [34, 26, 50];
      band(0.02, 1.5, 6, B); band(1.5, 2.3, 16, A); band(3.4, 4.7, 18, A); band(4.7, 6.1, 24, A); band(6.1, 6.8, 40, B); band(6.8, 8.3, 30, A); band(8.3, 9.8, 36, A, 0.03); band(9.8, 11.2, 42, A, 0.12); band(11.2, 12.6, 48, A, 0.42); band(12.6, 14, 52, A, 0.78);
      // Pusula yıldızı (altın kakma)
      band(2.3, 3.4, 14, [215, 16, 37]);
      c.save(); c.translate(S / 2, S / 2);
      for (let i = 0; i < 16; i++) { c.save(); c.rotate(i / 16 * TAU); const L = (i % 4 === 0 ? 5.6 : i % 2 === 0 ? 3.3 : 2.4) * U, w = (i % 4 === 0 ? 0.42 : 0.26) * U; for (const k of [1, -1]) { c.beginPath(); c.moveTo(0, -L); c.lineTo(w * k, -w * 1.6); c.lineTo(0, 0); c.closePath(); c.fillStyle = k > 0 ? 'rgba(214,168,84,.7)' : 'rgba(146,102,46,.7)'; c.fill(); } c.restore(); }
      c.strokeStyle = 'rgba(222,176,88,.75)'; c.lineWidth = 5; [3.4, 2.32].forEach(r => { c.beginPath(); c.arc(0, 0, r * U, 0, TAU); c.stroke(); });
      c.restore();
      // Çiçekler
      for (let i = 0; i < 520; i++) { const a = rnd() * TAU, d = (13 + rnd() * 7) * U, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d; c.fillStyle = ['#fff6dc', '#f7c8d8', '#ffe08a', '#c9d4ff'][i % 4]; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.57) * 3, y + Math.sin(k * 1.57) * 3, 2.6, 0, TAU); c.fill(); } c.fillStyle = '#e0a03c'; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); }
      props.forEach(p => { const r = { tree: 1.7, pillar: 1.25, bush: 0.9, rock: 1, lamp: 0.7, crystal: 0.9 }[p.kind]; blob(px(p.x) + 6, px(p.z) + 6, r * U, 'rgba(18,34,30,', 0.6); if (p.kind === 'lamp') { const q = (p.d - 1.4) / p.d; blob(px(p.x * q), px(p.z * q), 3.1 * U, 'rgba(255,196,96,', 0.34); } });
      const g = c.createRadialGradient(S / 2, S / 2, S * 0.4, S / 2, S / 2, S / 2); g.addColorStop(0, 'rgba(30,54,44,0)'); g.addColorStop(1, 'rgba(30,54,44,.45)'); c.fillStyle = g; c.fillRect(0, 0, S, S);
    });
    const top = new T.Mesh(this._keep(new T.CircleGeometry(RO, 96)), this._keep(new T.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0 })));
    top.rotation.x = -Math.PI / 2; top.receiveShadow = true;
    // Kıyı: çim sarkması + katmanlı kaya
    const wob = (g, amp, seed) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i); if (Math.hypot(p.getX(i), p.getZ(i)) < 0.2) continue; const k = 1 + amp * (Math.sin(a * 5 + seed + y) * 0.5 + Math.sin(a * 11 + seed * 2 - y * 2) * 0.35 + Math.sin(a * 23 + y * 5) * 0.25); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.userData.flat = true; return g; };
    const P = [];
    P.push([wob(new T.CylinderGeometry(RO, RO + 0.1, 0.7, 96, 1, true), 0.004, 1), '#5c8a49', [0, -0.35, 0]]);
    P.push([wob(new T.CylinderGeometry(RO + 0.05, RO * 0.93, 1.8, 72, 2, true), 0.02, 2), '#8a6f54', [0, -1.5, 0]]);
    P.push([wob(new T.CylinderGeometry(RO * 0.93, RO * 0.7, 4, 60, 3, true), 0.045, 3), '#6b6470', [0, -4.3, 0]]);
    P.push([wob(new T.CylinderGeometry(RO * 0.7, RO * 0.22, 6, 44, 4, true), 0.08, 4), '#565468', [0, -9.2, 0]]);
    // Oyun sınırı: alçak taş bordür
    for (let i = 0; i < 88; i++) if (rnd() > 0.07) { const a = i / 88 * TAU, h = 0.26 + rnd() * 0.12; P.push([this._box(1.12, h, 0.46, 0.06), rnd() > 0.5 ? '#a9a597' : '#97968f', [Math.cos(a) * (R + 0.22), h / 2 - 0.03, Math.sin(a) * (R + 0.22)], 1, [0, -a + Math.PI / 2 + (rnd() - 0.5) * 0.06, 0]]); }
    const glow = [], crys = [], leafs = [], leafCol = ['#5f9e54', '#74ae58', '#4b8a57', '#e2a24a', '#d97a4e'];
    const place = (p, parts, out) => parts.forEach(([g, col, at, s = 1, rot = [0, 0, 0], o]) => { const ca = Math.cos(p.r), sa = Math.sin(p.r); out.push([g, col, [p.x + (at[0] * ca + at[2] * sa) * p.s, at[1] * p.s, p.z + (-at[0] * sa + at[2] * ca) * p.s], Array.isArray(s) ? s.map(v => v * p.s) : s * p.s, [rot[0], rot[1] + p.r, rot[2]], o]); });
    props.forEach((p, i) => {
      p.r = p.kind === 'pillar' || p.kind === 'lamp' ? -p.a - Math.PI / 2 : p.k * 6.28;
      if (p.kind === 'tree') {
        place(p, [[this._lathe([[0.3, 0], [0.18, 0.35], [0.14, 1.1], [0.1, 1.7]], 7), '#7a5638', [0, 0, 0]]], P);
        const c = leafCol[i % 7 === 0 ? 3 : i % 9 === 0 ? 4 : i % 3];
        place(p, [[this._rock(0.95, i, 2, 0.1), c, [0, 2.05, 0], [1, 0.86, 1]], [this._rock(0.62, i + 9, 2, 0.1), c, [0.62, 1.75, 0.2], [1, 0.85, 1]], [this._rock(0.58, i + 5, 2, 0.1), c, [-0.5, 1.72, 0.38], [1, 0.85, 1]], [this._rock(0.6, i + 3, 2, 0.1), c, [-0.05, 2.75, -0.1], [1, 0.9, 1]]].map(x => { x[4] = [0, 0, 0]; x[5] = { ao: 0.5 }; return x; }), leafs);
      } else if (p.kind === 'bush') place(p, [[this._rock(0.8, i, 1, 0.12), leafCol[i % 3], [0, 0.4, 0], [1, 0.75, 1]], [this._rock(0.55, i + 4, 1, 0.12), leafCol[(i + 1) % 3], [0.72, 0.28, 0.1], [1, 0.75, 1]]], leafs);
      else if (p.kind === 'rock') place(p, [[this._rock(0.8, i, 1, 0.2), '#8d8b90', [0, 0.3, 0], [1.1, 0.8, 0.95]], [this._rock(0.4, i + 3, 1, 0.2), '#7b7a82', [0.85, 0.12, 0.3]], [this._rock(0.5, i + 6, 1, 0.16), '#6f9a55', [-0.08, 0.72, 0], [1, 0.36, 0.95], [0, 0, 0], { ao: 0.1 }]], P);
      else if (p.kind === 'pillar') {
        const h = [2.5, 1.2, 2.5, 1.7][i % 4], tall = h === 2.5, st = '#c4bda8';
        const parts = [[this._box(1.15, 0.28, 1.15, 0.05), '#a8a292', [0, 0.14, 0]], [this._lathe([[0.48, 0], [0.5, 0.1], [0.4, 0.2], [0.37, 0.3]], 14), st, [0, 0.28, 0]]];
        const flute = new T.CylinderGeometry(0.34, 0.38, h, 14, 1); flute.userData.flat = true; parts.push([flute, st, [0, 0.55 + h / 2, 0]]);
        if (tall) parts.push([this._lathe([[0.34, 0], [0.46, 0.14], [0.5, 0.24], [0, 0.24]], 14), st, [0, 0.55 + h, 0]], [this._box(1.05, 0.2, 1.05, 0.04), '#b3ad9b', [0, 0.89 + h, 0]], [this._rock(0.42, i, 1, 0.16), '#6f9a55', [0.12, 1 + h, 0], [1.1, 0.3, 1], [0, 0, 0], { ao: 0.1 }]);
        else { parts.push([this._rock(0.36, i, 1, 0.25), st, [0, 0.55 + h, 0], [1, 0.6, 1]]); const dr = new T.CylinderGeometry(0.34, 0.34, 1, 14); dr.userData.flat = true; parts.push([dr, '#b8b19d', [1.05, 0.32, 0.15], 1, [0.3, 0, Math.PI / 2]]); }
        place(p, parts, P);
      } else if (p.kind === 'lamp') {
        place(p, [[this._box(0.4, 0.22, 0.4, 0.04), '#8f8a7e', [0, 0.11, 0]], [this._lathe([[0.09, 0], [0.055, 0.2], [0.05, 1.5]], 8), '#3d4152', [0, 0.2, 0]], [this._lathe([[0, 0], [0.2, 0], [0.24, 0.08], [0.17, 0.1]], 6), '#3d4152', [0, 1.68, 0]], [this._lathe([[0.32, 0], [0.12, 0.2], [0.05, 0.34], [0, 0.36]], 6), '#4b5068', [0, 2.12, 0]]], P);
        place(p, [[this._lathe([[0, 0], [0.13, 0.02], [0.19, 0.2], [0.14, 0.36], [0, 0.38]], 6), [2.3, 1.42, 0.55], [0, 1.77, 0], 1, [0, 0, 0], { ao: 0 }]], glow);
      } else [[0, 0, 0, 1.5, 0, 0], [0.34, 0, 0.1, 0.95, 0.1, -0.35], [-0.3, 0, 0.16, 1.1, 0.12, 0.3], [0.05, 0, -0.32, 0.8, -0.35, 0]].forEach(([x, y, z, h, rx, rz], k) => { const g = this._lathe([[0.001, 0], [0.2, 0.05], [0.23, 0.62], [0.001, 1]], 6); g.userData.flat = true; place(p, [[g, k % 2 ? '#6fd3e8' : '#8fb6ff', [x, y, z], [1, h, 1], [rx, k, rz], { ao: 0.55 }]], crys); });
    });
    // Uzakta süzülen küçük adalar
    [[-30, -13, -20, 4.6], [27, -9, -27, 3.4], [34, -17, 6, 5.4], [-33, -18, 14, 5], [4, -15, -38, 6], [20, -20, 30, 4.4], [-16, -19, 33, 3.6]].forEach(([x, y, z, r], i) => {
      P.push([wob(new T.CylinderGeometry(r, r * 0.96, 0.5, 22), 0.05, i), '#6a9a55', [x, y, z]], [wob(new T.CylinderGeometry(r * 0.96, r * 0.12, r * 1.3, 20, 3), 0.12, i), '#6a6272', [x, y - r * 0.65 - 0.2, z]]);
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + i, d = r * 0.5; P.push([new T.CylinderGeometry(0.12, 0.2, 1.3, 6), '#7a5638', [x + Math.cos(a) * d, y + 0.8, z + Math.sin(a) * d]]); leafs.push([this._rock(1.05, i * 3 + k, 2, 0.1), leafCol[(i + k) % 5], [x + Math.cos(a) * d, y + 2, z + Math.sin(a) * d], 1, [0, 0, 0], { ao: 0.5 }]); }
    });
    const solid = (parts, mat, cast) => { const m = new T.Mesh(this._merge(parts), this._keep(mat)); m.castShadow = cast; m.receiveShadow = cast; sc.add(m); return m; };
    solid(P, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), true);
    solid(leafs, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), true);
    solid(glow, new T.MeshBasicMaterial({ vertexColors: true }), false);
    solid(crys, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.15, emissive: 0x2a5f8a, emissiveIntensity: 0.5 }), true);
    // Çim tutamları
    const blade = [-0.5, 0, 0.5].map((k, i) => { const g = new T.ConeGeometry(0.05, 0.4 + (i === 1 ? 0.14 : 0), 3); return [g, '#86b45c', [k * 0.16, 0.2, Math.abs(k) * 0.08], 1, [0, 0, -k * 0.7], { ao: 0.6 }]; });
    const tufts = new T.InstancedMesh(this._merge(blade), this._keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 })), 460);
    for (let i = 0; i < 460; i++) { const a = rnd() * TAU, d = i < 250 ? R + 0.7 + rnd() * 2.4 : 11.6 + rnd() * 5; this.m.compose(this.v.set(Math.cos(a) * d, 0, Math.sin(a) * d), this.q.setFromEuler(this.e.set(0, rnd() * 6, 0)), this.s.setScalar(0.7 + rnd() * 0.7)); tufts.setMatrixAt(i, this.m); }
    tufts.receiveShadow = true;
    sc.add(top, tufts);
    // Bulut denizi
    const cloud = this._tex(1024, 1024, (c, w) => {
      const r2 = this._rng(77); c.clearRect(0, 0, w, w);
      for (let i = 0; i < 46; i++) { const cx = r2() * w, cy = r2() * w, big = 40 + r2() * 90; for (let k = 0; k < 9; k++) { const x = cx + (r2() - 0.5) * big * 3, y = cy + (r2() - 0.5) * big * 0.9, r = big * (0.35 + r2() * 0.5); for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { if (x + ox < -r || x + ox > w + r || y + oy < -r || y + oy > w + r) continue; const g = c.createRadialGradient(x + ox, y + oy - r * 0.2, 0, x + ox, y + oy, r); g.addColorStop(0, 'rgba(255,238,224,.34)'); g.addColorStop(0.6, 'rgba(214,214,240,.2)'); g.addColorStop(1, 'rgba(190,200,236,0)'); c.fillStyle = g; c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } }
    });
    cloud.wrapS = cloud.wrapT = T.RepeatWrapping;
    this.clouds = [[-24, 3, 0.9, 0xb9c6ea], [-15, 2.2, 0.55, 0xffffff]].map(([y, rep, op, col], i) => {
      const map = i ? this._keep(cloud.clone()) : cloud; map.repeat.set(rep, rep); map.needsUpdate = true;
      const m = new T.Mesh(this._keep(new T.CircleGeometry(95, 40)), this._keep(new T.MeshBasicMaterial({ map, color: col, transparent: true, opacity: op, depthWrite: false })));
      m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -2 + i; sc.add(m); return map;
    });
  }

  // Köşeleri kırılmış kutu
  _box(w, h, d, b) {
    const T = this.T, s = new T.Shape(), x = w / 2 - b, z = d / 2 - b;
    s.moveTo(-x, -z); s.lineTo(x, -z); s.lineTo(x, z); s.lineTo(-x, z); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: h - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, steps: 1 });
    g.rotateX(-Math.PI / 2); g.translate(0, b - h / 2, 0);
    return g;
  }

  _inst(geo, mat, n, shadow) {
    const m = new this.T.InstancedMesh(geo, mat, n);
    m.instanceMatrix.setUsage(this.T.DynamicDrawUsage);
    m.setColorAt(0, this.c.set(0xffffff));
    m.count = 0;
    m.frustumCulled = false;
    m.castShadow = !!shadow;
    this.scene.add(m);
    return m;
  }

  // Kanat/kol/bacak hareketi ekran kartında: limb = [tür, yan, eksen yüksekliği]; tür 1 kanat, 2 kol-bacak
  _moving(mat) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.wind;
      const head = 'attribute vec3 limb; uniform float uT;\n';
      const body = `
        float ph = uT + float(gl_InstanceID) * 1.7;
        if (limb.x > 1.5) { float a = sin(ph * 6.0 + limb.y * 1.57) * 0.55; float y = transformed.y - limb.z; float z = transformed.z; transformed.y = limb.z + y * cos(a) - z * sin(a); transformed.z = y * sin(a) + z * cos(a); }
        else if (limb.x > 0.5) { float a = sin(ph * 15.0) * 0.6 * limb.y; float x = transformed.x - limb.y * 0.45; float y = transformed.y - limb.z; transformed.x = limb.y * 0.45 + x * cos(a) - y * sin(a); transformed.y = limb.z + x * sin(a) + y * cos(a); }`;
      sh.vertexShader = head + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + body);
    };
    return mat;
  }

  _enemies() {
    const T = this.T, S = (r, a = 18, b = 12) => new T.SphereGeometry(r, a, b), cone = (r, h, n = 7) => new T.ConeGeometry(r, h, n);
    const N = { ao: 0 };
    // Gözler +Z yönüne bakar
    const eyes = (y, z, dx, r, brow) => [-1, 1].flatMap(k => [
      [S(r, 12, 10), [0.92, 0.92, 0.95], [k * dx, y, z], [1, 1.12, 0.6], null, N],
      [S(r * 0.58, 10, 8), '#1b1030', [k * dx * 0.9, y - r * 0.04, z + r * 0.42], [1, 1.15, 0.6], null, N],
      [S(r * 0.2, 6, 6), [1.3, 1.3, 1.3], [k * dx * 0.9 + r * 0.2, y + r * 0.32, z + r * 0.72], 1, null, N],
      ...(brow ? [[this._box(r * 2.1, r * 0.5, r * 0.6, r * 0.1), brow, [k * dx, y + r * 1.02, z + r * 0.2], 1, [0, 0, k * 0.42], N]] : [])]);
    const mat = this._keep(this._moving(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.02 })));
    const jelly = this._keep(this._moving(new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.2, metalness: 0 })));
    const slime = this._merge([
      [this._lathe([[0, 0], [1.08, 0], [1.2, 0.1], [1.12, 0.3], [1.02, 0.62], [0.82, 1.05], [0.52, 1.36], [0.24, 1.6], [0.08, 1.92], [0, 2]], 26), '#9b5de5', [0, 0, 0], 1, null, { ao: 0.45 }],
      ...[[1.02, 0.5], [0.95, 2.1], [1.04, 3.6], [0.98, 5.1]].map(([d, a]) => [S(0.26, 10, 8), '#8447cf', [Math.cos(a) * d, 0.1, Math.sin(a) * d], [1.3, 0.55, 1.3]]),
      ...eyes(0.86, 0.8, 0.33, 0.25, '#5b2aa0'), [new T.TorusGeometry(0.17, 0.045, 6, 12, Math.PI), '#3b1670', [0, 0.52, 1.03], 1, [-0.2, 0, Math.PI], N],
      [S(0.16, 8, 6), '#e6cfff', [-0.42, 1.28, 0.42], [1.2, 0.7, 0.6], [0, -0.6, 0.6], N]]);
    const wing = (k) => { const s = new T.Shape(); s.moveTo(0, 0.1); s.quadraticCurveTo(0.7, 0.75, 1.75, 0.42); s.quadraticCurveTo(1.5, 0.12, 1.42, -0.28); s.quadraticCurveTo(1.08, -0.08, 0.92, -0.5); s.quadraticCurveTo(0.6, -0.2, 0.36, -0.52); s.quadraticCurveTo(0.2, -0.2, 0, -0.22); const g = new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-1.15);
      if (k < 0) { const n = g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g, p = n.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = [0, 1, 2].map(j => [-p.getX(i + j), p.getY(i + j), p.getZ(i + j)]); p.setXYZ(i, ...a[0]); p.setXYZ(i + 1, ...a[2]); p.setXYZ(i + 2, ...a[1]); } n.computeVertexNormals(); return n; }
      return g; };
    const bat = this._merge([[S(0.72), '#e5566d', [0, 1.1, 0], [0.95, 0.92, 1]], [S(0.5), '#f6a5a9', [0, 0.95, 0.32], [0.8, 0.8, 0.7]],
      ...[-1, 1].flatMap(k => [[wing(k), '#a62a4b', [k * 0.45, 1.2, -0.1], 1, null, { ao: 0.2, limb: [1, k, 1.2] }], [cone(0.2, 0.62, 5), '#a62a4b', [k * 0.4, 1.86, 0], 1, [0, 0, -k * 0.3]], [cone(0.1, 0.4, 5), '#f6a5a9', [k * 0.4, 1.84, 0.1], 1, [0, 0, -k * 0.3], N], [cone(0.055, 0.17, 5), [0.95, 0.93, 0.88], [k * 0.12, 0.76, 0.72], 1, [Math.PI, 0, 0], N], [cone(0.09, 0.24, 5), '#7e1d38', [k * 0.2, 0.42, 0.05], 1, [Math.PI, 0, 0]]]),
      ...eyes(1.2, 0.62, 0.25, 0.2, '#7e1d38')]);
    const G = (r, s) => this._rock(r, s, 1, 0.13);
    const golem = this._merge([[G(0.86, 1), '#8b8a93', [0, 1.28, 0], [1.12, 0.95, 0.85]], [G(0.46, 2), '#9a99a2', [0, 2.05, 0.2], [1.1, 0.85, 1]], [G(0.5, 3), '#6f6d79', [0, 0.72, 0], [1.1, 0.7, 0.9]],
      ...[-1, 1].flatMap(k => [[G(0.42, 4 + k), '#7d7b87', [k * 1.02, 1.62, 0], 1], [G(0.3, 6 + k), '#6f6d79', [k * 1.2, 1.08, 0.08], [0.9, 1.3, 0.9], null, { limb: [2, k, 1.6] }], [G(0.42, 8 + k), '#8b8a93', [k * 1.24, 0.6, 0.14], 1, null, { limb: [2, k, 1.6] }], [G(0.34, 10 + k), '#6f6d79', [k * 0.42, 0.28, 0], [1, 1, 1.2], null, { limb: [2, -k, 0.8] }], [G(0.36, 12 + k), '#6f9a55', [k * 1.02, 1.93, -0.04], [1.05, 0.4, 1], null, N],
        [this._rock(0.1, 1, 0, 0), [2.4, 1.1, 0.3], [k * 0.19, 2.08, 0.63], [1.3, 0.9, 0.6], null, N]]),
      [G(0.3, 15), '#6f9a55', [0.05, 2.4, 0.1], [1.2, 0.4, 1.1], null, N], [this._rock(0.24, 2, 0, 0), [2.2, 0.95, 0.25], [0, 1.36, 0.72], [1, 1.2, 0.5], null, N]]);
    const horn = (k) => { const c = new T.CatmullRomCurve3([[0, 0, 0], [k * 0.4, 0.12, 0], [k * 0.68, 0.45, 0.05], [k * 0.62, 0.86, 0.16]].map(p => new T.Vector3(...p))); const g = new T.TubeGeometry(c, 10, 0.17, 8), p = g.attributes.position; for (let i = 0; i <= 10; i++) { const ctr = c.getPointAt(i / 10), f = 1 - i / 10 * 0.92; for (let j = 0; j <= 8; j++) { const n = i * 9 + j; p.setXYZ(n, ctr.x + (p.getX(n) - ctr.x) * f, ctr.y + (p.getY(n) - ctr.y) * f, ctr.z + (p.getZ(n) - ctr.z) * f); } } g.computeVertexNormals(); return g; };
    const spikes = []; for (let i = 0; i < 11; i++) { const a = Math.PI * (0.62 + i / 10 * 1.76) + Math.PI / 2 - 0.62 * 0; spikes.push([cone(0.15, 0.5, 6), '#f3d9b8', [Math.cos(a) * 1.02, 0.62, Math.sin(a) * 1.02], 1, [0, -a, -Math.PI / 2]]); }
    const boss = this._merge([[this._lathe([[0, 0], [0.95, 0.02], [1.14, 0.3], [1.12, 0.8], [0.95, 1.3], [0.6, 1.66], [0, 1.8]], 30), '#c2334d', [0, 0, 0], 1, null, { ao: 0.5 }], [S(0.72), '#f0a08a', [0, 0.68, 0.52], [0.95, 0.8, 0.8]], ...spikes,
      ...[-1, 1].flatMap(k => [[horn(k), '#f3d9b8', [k * 0.6, 1.42, 0]], [G(0.3, 3), '#8f1f38', [k * 0.5, 0.12, 0.35], [1, 0.6, 1.4]], [cone(0.07, 0.2, 5), [0.95, 0.93, 0.88], [k * 0.2, 0.86, 1.08], 1, null, N]]),
      ...eyes(1.22, 0.83, 0.33, 0.22, '#6e1429'), [new T.TorusGeometry(0.3, 0.05, 6, 16, Math.PI), '#4c0f1d', [0, 0.78, 1.06], 1, [0, 0, 0], N],
      [this._lathe([[0.42, 0], [0.46, 0.05], [0.42, 0.24]], 16), [0.95, 0.62, 0.16], [0, 1.68, 0], 1, null, N], ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.283; return [cone(0.1, 0.34, 4), [1.05, 0.7, 0.2], [Math.cos(a) * 0.42, 2.06, Math.sin(a) * 0.42], 1, null, N]; })]);
    this.kinds = { slime: this._inst(slime, jelly, 170, true), bat: this._inst(bat, mat, 170, true), golem: this._inst(golem, this._keep(this._moving(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }))), 170, true), boss: this._inst(boss, jelly, 8, true) };
  }

  _items() {
    const T = this.T, dia = (r, h) => { const g = this._lathe([[0.001, -h], [r, -h * 0.12], [r * 0.72, h * 0.3], [0.001, h * 0.42]], 6); g.userData.flat = true; return this._keep(g.toNonIndexed()); };
    const flat = (g) => { g.computeVertexNormals(); return g; };
    this.bullets = this._inst(this._keep(new T.SphereGeometry(0.1, 10, 8)), this._keep(new T.MeshBasicMaterial({ color: new T.Color(1.7, 1.05, 0.3) })), 260);
    this.gems = this._inst(flat(dia(0.2, 0.36)), this._keep(new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0x1b7fa0, emissiveIntensity: 0.55, roughness: 0.1, metalness: 0.1, flatShading: true })), 240);
    this.orbs = this._inst(flat(dia(0.32, 0.6)), this._keep(new T.MeshStandardMaterial({ color: 0x8fdcff, emissive: 0x2a86c8, emissiveIntensity: 0.9, roughness: 0.08, metalness: 0.1, flatShading: true })), 4);
  }

  _pads() {
    const T = this.T, PR = WordArenaGame.PAD_R;
    const beamTex = this._tex(4, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.7)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    // Taş kaide + işlemeli halka
    const rune = this._tex(256, 256, (c, w) => { c.translate(w / 2, w / 2); c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 118, 0, 7); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 88, 0, 7); c.stroke(); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, -110); c.lineTo(i % 3 ? 5 : 11, -101); c.lineTo(0, -92); c.lineTo(i % 3 ? -5 : -11, -101); c.closePath(); c.fill(); } });
    const base = this._merge([[this._lathe([[0, 0], [PR + 0.22, 0], [PR + 0.2, 0.09], [PR + 0.08, 0.14], [0, 0.14]], 40), '#4a4c5e', [0, 0, 0], 1, null, { ao: 0.3 }], ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 6.283; return [this._box(0.34, 0.2, 0.2, 0.03), '#c9b27a', [Math.cos(a) * (PR + 0.13), 0.1, Math.sin(a) * (PR + 0.13)], 1, [0, -a + Math.PI / 2, 0]]; })]);
    const bm = this._keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 }));
    const face = this._keep(new T.CircleGeometry(PR, 40)), disc = this._keep(new T.CircleGeometry(PR * 0.93, 40)), beam = this._keep(new T.CylinderGeometry(PR * 1.02, PR * 0.98, 2.6, 32, 1, true));
    this.pads = WordArenaGame.COLORS.map(col => {
      const c = new T.Color(col), g = new T.Group();
      const b = new T.Mesh(base, bm); b.receiveShadow = true;
      const f = new T.Mesh(face, this._keep(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.3, depthWrite: false }))); f.rotation.x = -Math.PI / 2; f.position.y = 0.15;
      const r = new T.Mesh(face, this._keep(new T.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.25), map: rune, transparent: true, depthWrite: false }))); r.rotation.x = -Math.PI / 2; r.position.y = 0.17; r.renderOrder = 2;
      const d = new T.Mesh(disc, this._keep(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8, depthWrite: false }))); d.rotation.x = -Math.PI / 2; d.position.y = 0.16; d.renderOrder = 1;
      const l = new T.Mesh(beam, this._keep(new T.MeshBasicMaterial({ color: c, map: beamTex, transparent: true, opacity: 0.4, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }))); l.position.y = 1.45;
      g.add(b, f, d, r, l); g.visible = false; this.scene.add(g);
      return { g, disc: d, beam: l, rune: r };
    });
  }

  // Kâşif: kapüşonlu pelerin, atkı, kristal asa. Eklemli: bacaklar, pelerin, atkı ve asa ayrı oynar.
  _hero() {
    const T = this.T, h = this.hero = new T.Group(), S = (r, a = 20, b = 14) => new T.SphereGeometry(r, a, b), N = { ao: 0 };
    const cloth = this._keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, side: T.DoubleSide }));
    const part = (parts, y = 0) => { const m = new T.Mesh(this._merge(parts), cloth); m.castShadow = true; m.position.y = y; return m; };
    const blue = '#2f6fd0', deep = '#1f4a96', gold = '#e8b44c', skin = '#f3c8a0', coat = '#efe6d2';
    this.bodyG = new T.Group();
    const torso = part([
      [this._lathe([[0, 0.34], [0.36, 0.34], [0.4, 0.42], [0.34, 0.7], [0.27, 0.95], [0.18, 1.04], [0, 1.05]], 18), coat],
      [this._lathe([[0.37, 0], [0.385, 0.03], [0.37, 0.1], [0.34, 0.12]], 18), '#7a4a2a', [0, 0.52, 0]], [this._box(0.15, 0.13, 0.08, 0.02), gold, [0, 0.58, 0.37], 1, null, N],
      ...[-1, 1].flatMap(k => [[new T.CapsuleGeometry(0.095, 0.24, 4, 8), coat, [k * 0.37, 0.82, 0.08], 1, [-0.5, 0, k * 0.5]], [S(0.105, 10, 8), '#7a4a2a', [k * 0.47, 0.68, 0.2]]])]);
    const head = this.head = part([
      [S(0.38), skin, [0, 0, 0.05], [1, 0.95, 0.92], null, { ao: 0.2 }],
      [this._lathe([[0.36, -0.32], [0.45, -0.18], [0.47, 0.04], [0.4, 0.26], [0.24, 0.42], [0.1, 0.52], [0, 0.55]], 20), blue, [0, 0.02, -0.11], [1.02, 1, 1.02], [-0.78, 0, 0], { ao: 0.25 }],
      [new T.ConeGeometry(0.17, 0.5, 10), blue, [0, 0.3, -0.58], 1, [-1.7, 0, 0]], [S(0.075, 10, 8), gold, [0, 0.27, -0.84], 1, null, N],
      [new T.TorusGeometry(0.36, 0.05, 8, 26), gold, [0, 0.1, 0.1], [1.06, 1.06, 1], [-0.62, 0, 0], N],
      ...[-1, 1].flatMap(k => [[S(0.058, 10, 8), '#2a1a16', [k * 0.13, 0.09, 0.35], [1.15, 1.5, 0.6], null, N], [S(0.05, 8, 6), '#f09a86', [k * 0.23, -0.05, 0.33], [1.2, 0.7, 0.4], null, N]]),
      [S(0.2, 10, 8), '#6b3f22', [0.03, 0.27, 0.2], [1.3, 0.5, 0.62], [-0.5, 0, 0.12], N]], 1.32);
    const cw = 14, ch = 5, cg = new T.PlaneGeometry(1, 1, cw, ch), cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++) { const u = cp.getX(i) + 0.5, v = 0.5 - cp.getY(i), a = Math.PI * (0.94 + u * 1.12), r = 0.27 + v * 0.36 + Math.sin(u * Math.PI * 5) * 0.03 * v; cp.setXYZ(i, Math.cos(a) * r, -v * 0.88, Math.sin(a) * r * 0.92); }
    cg.computeVertexNormals();
    this.cape = part([[cg, blue, [0, 0, 0], 1, null, { ao: 0.45 }], [new T.TorusGeometry(0.28, 0.09, 8, 22), '#e8694a', [0, 0.02, 0.03], [1, 0.95, 1], [Math.PI / 2, 0, 0], N]], 1.04);
    const sc = new T.BoxGeometry(0.17, 0.045, 0.62, 1, 1, 4); sc.translate(0, 0, -0.31);
    this.scarf = part([[sc, '#e8694a', [0.14, 0, -0.2], 1, [0.35, 0.25, 0], N]], 1.06);
    this.legs = [-1, 1].map(k => { const m = part([[new T.CapsuleGeometry(0.1, 0.16, 4, 8), deep, [0, -0.12, 0]], [S(0.135, 12, 8), '#6b3f22', [0, -0.29, 0.05], [1, 0.72, 1.4]]], 0.4); m.position.x = k * 0.16; return m; });
    this.bodyG.add(torso, head, this.cape, this.scarf, ...this.legs);
    this.gun = new T.Group();
    const staff = part([[new T.CylinderGeometry(0.035, 0.05, 1.5, 8), '#7a5230', [0, 0, 0], 1, null, { ao: 0.2 }], [new T.TorusGeometry(0.15, 0.032, 8, 18, 4.6), gold, [0, 0.9, 0], 1, [0, 0, -0.75], N], [this._lathe([[0.05, 0], [0.075, 0.04], [0.05, 0.1]], 10), gold, [0, 0.68, 0], 1, null, N]]);
    const cr = this._lathe([[0.001, -0.17], [0.1, 0], [0.001, 0.19]], 6); cr.userData.flat = true;
    this.tip = new T.Mesh(this._merge([[cr, [1, 1, 1], [0, 0, 0], 1, null, N]]), this._keep(new T.MeshBasicMaterial({ color: new T.Color(1.9, 1.5, 0.75) })));
    this.tip.position.y = 0.92; staff.add(this.tip);
    staff.position.set(0.5, 0.86, 0.26); staff.rotation.x = 0.42;
    this.gun.add(staff);
    h.add(this.bodyG, this.gun);
    this.shield = new T.Mesh(this._keep(new T.SphereGeometry(1.12, 28, 18)), this._keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'varying vec3 n; varying vec3 e; void main(){ vec4 m = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix*normal); e = normalize(-m.xyz); gl_Position = projectionMatrix*m; }',
      fragmentShader: 'varying vec3 n; varying vec3 e; void main(){ float f = pow(1.-abs(dot(n,e)), 2.4); gl_FragColor = vec4(vec3(.45,.82,1.)*(.06+f*.75), 1.); }' })));
    this.shield.position.y = 0.85; h.add(this.shield);
    // Ayak altı halkası: kalabalıkta kâşif kaybolmasın
    this.mark = new T.Mesh(this._keep(new T.RingGeometry(0.6, 0.7, 40)), this._keep(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })));
    this.mark.rotation.x = -Math.PI / 2; this.mark.position.y = 0.03; h.add(this.mark);
    this.scene.add(h);
    h.scale.setScalar(1.12);
  }

  _effects() {
    const T = this.T;
    const rt = this._tex(256, 256, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, w * 0.3, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.8, 'rgba(255,255,255,.55)'); g.addColorStop(0.93, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
    const geo = this._keep(new T.PlaneGeometry(2, 2));
    this.rings = Array.from({ length: 6 }, () => {
      const m = new T.Mesh(geo, this._keep(new T.MeshBasicMaterial({ map: rt, color: 0xfbbf24, transparent: true, depthWrite: false })));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.2; m.visible = false; m.userData.life = 0; this.scene.add(m); return m;
    });
    const N = this.N = 420;
    this.p = { pos: new Float32Array(N * 3).fill(-99), vel: new Float32Array(N * 3), col: new Float32Array(N * 3), life: new Float32Array(N), i: 0 };
    const g = this._keep(new T.BufferGeometry());
    g.setAttribute('position', new T.BufferAttribute(this.p.pos, 3)); g.setAttribute('color', new T.BufferAttribute(this.p.col, 3));
    const dot = this._tex(64, 64, (c, w) => { const q = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, '#fff'); q.addColorStop(0.45, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); });
    this.pts = new T.Points(g, this._keep(new T.PointsMaterial({ map: dot, size: 0.3, vertexColors: true, transparent: true, depthWrite: false })));
    this.pts.frustumCulled = false; this.scene.add(this.pts);
  }

  _set(mesh, i, x, y, z, ry, sx, sy, light, sz = sx, rx = 0) {
    this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, 0, 'YXZ')), this.s.set(sx, sy, sz));
    mesh.setMatrixAt(i, this.m);
    mesh.setColorAt(i, light == null ? this.c.setRGB(1, 1, 1) : typeof light === 'number' ? this.c.setRGB(light, light, light) : this.c.set(light));
  }

  render(dt, raw) {
    const g = this.game, p = g.player, still = g.reducedMotion;
    this.t += dt;
    if (!still) { this.wind.value = this.t; this.clouds.forEach((c, i) => { c.offset.x = this.t * (0.0012 + i * 0.0016); }); }
    const t = this.t, n = { slime: 0, bat: 0, golem: 0, boss: 0 };
    for (const e of g.enemies) {
      if (e.dead) continue;
      const m = this.kinds[e.kind], hop = still ? 0 : Math.abs(Math.sin(t * 6 * e.pace + e.seed)), grow = Math.min(1, e.age * 3);
      const y = e.kind === 'bat' ? 0.35 + hop * 0.25 : e.kind === 'golem' ? hop * 0.05 : hop * e.r * 0.4, sq = e.kind === 'slime' ? 0.88 + hop * 0.22 : 1;
      this._set(m, n[e.kind]++, e.x, y, e.z, Math.atan2(p.x - e.x, p.z - e.z), e.r * grow * (2 - sq) * 1.06, e.r * grow * sq * 1.06, e.flash > 0 ? 2 : 1);
    }
    for (const k in this.kinds) this._flush(this.kinds[k], n[k]);
    g.bullets.forEach((b, i) => this._set(this.bullets, i, b.x, 0.9, b.z, Math.atan2(b.vx, b.vz), 0.85, 0.85, null, 2.6));
    this._flush(this.bullets, Math.min(260, g.bullets.length));
    g.gems.forEach((b, i) => this._set(this.gems, i, b.x, 0.5 + (still ? 0 : Math.sin(t * 3 + i) * 0.08), b.z, t * 1.4 + i, b.v > 1 ? 1.35 : 1, b.v > 1 ? 1.35 : 1, b.v > 1 ? '#cbb2ff' : '#8fe6ff'));
    this._flush(this.gems, g.gems.length);
    const orb = g.orbitPoints(); orb.forEach((o, i) => this._set(this.orbs, i, o.x, 0.9, o.z, t * 3, 1, 1)); this._flush(this.orbs, orb.length);
    this.pads.forEach((pad, i) => {
      const d = g.wave && g.wave.pads[i]; pad.g.visible = !!d; if (!d) return;
      pad.g.position.set(d.x, 0, d.z); pad.disc.scale.setScalar(Math.max(0.001, d.charge)); pad.rune.rotation.z = still ? 0 : t * 0.25;
      pad.beam.material.opacity = 0.34 + d.charge * 0.35;
    });
    const h = this.hero; h.position.set(p.x, 0, p.z);
    const turn = (o, a, k) => { let d = a - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * Math.min(1, dt * k); };
    turn(this.bodyG, Math.atan2(p.dirX, p.dirZ), 12); turn(this.gun, p.aim, 18);
    const run = this.run = (this.run || 0) + ((p.moving ? 1 : 0) - (this.run || 0)) * Math.min(1, dt * 9), st = Math.sin(t * 13) * run;
    this.legs[0].rotation.x = st * 0.8; this.legs[1].rotation.x = -st * 0.8;
    this.bodyG.position.y = still ? 0 : Math.abs(Math.cos(t * 13)) * 0.07 * run + Math.sin(t * 2.4) * 0.012;
    this.bodyG.rotation.x = 0.14 * run; this.head.rotation.x = -0.2 - 0.12 * run; this.cape.rotation.x = 0.42 * run + (still ? 0 : Math.sin(t * 5) * 0.05); this.scarf.rotation.x = -0.35 * run + (still ? 0 : Math.sin(t * 7) * 0.12);
    this.shield.visible = p.grace > 0;
    this.mark.material.color.set(p.hurt > 0 ? 0xff4d5e : 0xffffff); this.mark.material.opacity = p.hurt > 0 ? 0.95 : 0.6;
    if (this.blobs) {      // gölge kapalıyken ayak altı lekesi
      let k = 0;
      for (const e of g.enemies) if (!e.dead && k < 400) this._set(this.blobs, k++, e.x, 0.02, e.z, 0, e.r * 1.3, 1);
      if (h.visible) this._set(this.blobs, k++, p.x, 0.02, p.z, 0, 0.5, 1);
      this._flush(this.blobs, k);
    }
    this.sun.position.set(p.x - 9, 15, p.z + 4); this.sun.target.position.set(p.x, 0, p.z);
    for (const r of this.rings) {
      if (!r.visible) continue;
      const u = r.userData;
      u.life -= dt * 1.7;
      if (u.life <= 0) { r.visible = false; continue; }
      r.scale.setScalar(u.radius * (1 - u.life * u.life) + 0.1);
      r.material.opacity = u.life * 0.85;
    }
    const P = this.p;
    for (let i = 0; i < this.N; i++) {
      const j = i * 3;
      if (P.life[i] <= 0) { P.pos[j + 1] = -99; continue; }
      P.life[i] -= dt;
      P.vel[j + 1] -= 13 * dt;
      P.pos[j] += P.vel[j] * dt; P.pos[j + 1] = Math.max(0.05, P.pos[j + 1] + P.vel[j + 1] * dt); P.pos[j + 2] += P.vel[j + 2] * dt;
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
    this.pts.geometry.attributes.color.needsUpdate = true;
    // Kamera oyuncuyu izler; sarsıntı hafiftir, "Animasyonları azalt" açıkken yoktur
    const cam = this.camera, k = this.placed ? Math.min(1, dt * 5) : 1; this.placed = true;
    this.fx0 = (this.fx0 || 0) + (p.x - (this.fx0 || 0)) * k; this.fz0 = (this.fz0 || 0) + (p.z - (this.fz0 || 0)) * k;
    this.shake = Math.max(0, this.shake - dt * 2);
    const sh = still ? 0 : this.shake * this.shake * 0.3;
    cam.position.set(this.fx0 + Math.sin(t * 47) * sh, this.dist * 0.8, this.fz0 + this.dist * 0.6 + Math.sin(t * 53 + 1) * sh); cam.lookAt(this.fx0, 0, this.fz0);
    this.shift += (g.panelPx - this.shift) * (still ? 1 : Math.min(1, dt * 6)); cam.setViewOffset(this.W, this.H, 0, -this.shift / 2, this.W, this.H); cam.updateMatrixWorld();
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, cam);
    // Otomatik kalite: tur boyunca ölçülür (düşman çoğalınca da yavaşlayabilir). İlk kareler ve sekme dönüşleri sayılmaz
    if (!this.low && dt > 0 && raw < 0.25 && ++this.warm > 30) {
      this.frames.push(raw);
      if (this.frames.length === 60) { const avg = this.frames.reduce((a, b) => a + b, 0) / 60; this.frames = []; if (avg > 0.027) this.goLow(); }
    }
  }

  // Yavaş cihaz: ışıma ve gerçek gölge kapanır, çözünürlük düşer, gölge yerine leke çizilir
  goLow() {
    const T = this.T;
    this.low = true;
    if (this.composer) { this.composer.dispose(); this.composer = null; }
    this.sun.castShadow = false;
    const tex = this._tex(64, 64, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(18,28,26,.6)'); g.addColorStop(1, 'rgba(18,28,26,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
    const geo = this._keep(new T.PlaneGeometry(2.4, 2.4)); geo.rotateX(-Math.PI / 2);
    this.blobs = this._inst(geo, this._keep(new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })), 401);
    this.renderer.setPixelRatio(1);
    this.resize(this.W, this.H);
  }
  resize(w, h) {
    this.W = w; this.H = h; this.renderer.setSize(w, h, false); this.canvas.style.height = h + 'px'; this.camera.aspect = w / h;
    const half = Math.tan(this.camera.fov * Math.PI / 360); this.dist = Math.max(20, 7.6 / half / (w / h));   // dar ekranda da yatayda en az ~15 birim
    if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); }
  }
  _flush(mesh, n) { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }

  // Dünya noktasının ekrandaki yeri (px)
  project(x, z, y = 0) {
    this.v.set(x, y, z).project(this.camera);
    return { x: (this.v.x + 1) / 2 * this.W, y: (1 - this.v.y) / 2 * this.H };
  }

  burst(x, z, color, n, speed = 5) {
    const P = this.p;
    this.c.set(color);
    for (let k = 0; k < (this.game.reducedMotion ? Math.ceil(n / 3) : n); k++) {
      const i = P.i = (P.i + 1) % this.N, j = i * 3, a = Math.random() * 6.283, s = speed * (0.3 + Math.random() * 0.8);
      P.pos[j] = x; P.pos[j + 1] = 0.7; P.pos[j + 2] = z;
      P.vel[j] = Math.cos(a) * s; P.vel[j + 1] = 1.5 + Math.random() * speed * 0.7; P.vel[j + 2] = Math.sin(a) * s;
      P.col[j] = this.c.r; P.col[j + 1] = this.c.g; P.col[j + 2] = this.c.b;
      P.life[i] = 0.4 + Math.random() * 0.45;
    }
  }

  ring(x, z, radius, color) {
    const m = this.rings.find(r => !r.visible) || this.rings[0];
    m.visible = true; m.position.x = x; m.position.z = z;
    m.material.color.set(color);
    Object.assign(m.userData, { life: 1, radius });
  }

  // Oyun olayları (yalnızca görüntü)
  fx(type, d) {
    if (type === 'kill') this.burst(d.x, d.z, { slime: '#c084fc', bat: '#fb7185', golem: '#94a3b8', boss: '#fda4af' }[d.kind], d.kind === 'boss' ? 60 : 9, d.kind === 'boss' ? 10 : 5);
    else if (type === 'correct') { this.ring(d.x, d.z, 7, d.color); this.burst(d.x, d.z, d.color, 60, 9); this.burst(d.x, d.z, '#ffffff', 20, 6); }
    else if (type === 'wrong') { this.burst(d.x, d.z, '#f43f5e', 40, 8); this.shake = 0.6; }
    else if (type === 'nova') this.ring(d.x, d.z, d.r, '#22d3ee');
    else if (type === 'level') { this.ring(d.x, d.z, 5, '#fbbf24'); this.burst(d.x, d.z, '#fde68a', 40, 7); }
    else if (type === 'boss') this.shake = 0.8;
    else if (type === 'dead') { this.hero.visible = false; this.burst(d.x, d.z, '#60a5fa', 90, 10); this.ring(d.x, d.z, 6, '#60a5fa'); this.shake = 1; }
  }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.disposables.forEach(o => { try { o.dispose(); } catch (e) { /* yoksay */ } });
    this.scene.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
    if (this.composer) this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}

// WebGL yoksa: aynı oyunun kuş bakışı sade çizimi
class ArenaScene2D {
  constructor(wrap, game) {
    this.game = game;
    this.shift = 0;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'ar3d-canvas';
    this.ctx = this.canvas.getContext('2d');
    wrap.insertBefore(this.canvas, wrap.firstChild);
  }
  fx() {}
  resize(w, h) {
    const d = Math.min(2, window.devicePixelRatio || 1);
    this.W = w; this.H = h;
    this.canvas.width = w * d; this.canvas.height = h * d;
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(d, 0, 0, d, 0, 0);
    this.k = Math.min(30, w / 15);
  }
  project(x, z) {
    const p = this.game.player;
    return { x: this.W / 2 + (x - p.x) * this.k, y: this.H / 2 + this.shift / 2 + (z - p.z) * this.k };
  }
  render(dt) {
    const g = this.game, c = this.ctx, p = g.player;
    this.shift += (g.panelPx - this.shift) * Math.min(1, dt * 6);
    const dot = (x, z, r, col, stroke) => { const q = this.project(x, z); c.beginPath(); c.arc(q.x, q.y, r * this.k, 0, 6.2832); if (stroke) { c.strokeStyle = col; c.lineWidth = stroke; c.stroke(); } else { c.fillStyle = col; c.fill(); } };
    c.fillStyle = '#3d5a86'; c.fillRect(0, 0, this.W, this.H);
    dot(0, 0, WordArenaGame.R + 0.5, '#4f7a48');
    dot(0, 0, 12.6, '#7b6d62');
    dot(0, 0, WordArenaGame.R + 0.5, '#a9a597', 4);
    if (g.wave) g.wave.pads.forEach((d, i) => { const col = WordArenaGame.COLORS[i]; dot(d.x, d.z, WordArenaGame.PAD_R, col, 4); if (d.charge > 0) dot(d.x, d.z, WordArenaGame.PAD_R * d.charge, col); });
    g.gems.forEach(b => dot(b.x, b.z, 0.16, '#67e8f9'));
    g.enemies.forEach(e => dot(e.x, e.z, e.r, e.flash > 0 ? '#fff' : { slime: '#a855f7', bat: '#fb7185', golem: '#94a3b8', boss: '#e11d48' }[e.kind]));
    g.bullets.forEach(b => dot(b.x, b.z, 0.14, '#fde047'));
    g.orbitPoints().forEach(o => dot(o.x, o.z, 0.3, '#22d3ee'));
    if (p.hp > 0) { dot(p.x, p.z, 0.5, p.hurt > 0 ? '#fca5a5' : '#3b82f6'); dot(p.x + p.dirX * 0.25, p.z + p.dirZ * 0.25, 0.14, '#fff'); }
    if (p.grace > 0) dot(p.x, p.z, 1, '#67e8f9', 2);
  }
  dispose() { this.canvas.remove(); }
}

class WordArenaGame {
  static BEST_KEY = 'word_arena_best_v1';
  static CALM_KEY = 'arena_calm_v1';
  static R = 17;               // ada yarıçapı (birim)
  static PAD_R = 1.35;         // cevap dairesi
  static HOLD = 0.6;           // cevap için dairede durma süresi (sn)
  static WAVE_SECONDS = 20;
  static COLORS = ['#fbbf24', '#38bdf8', '#4ade80', '#f472b6'];
  static UPGRADES = [
    { id: 'rate', icon: '⚡', name: 'Seri Atış', desc: 'Silah %25 daha hızlı', max: 8, apply: g => { g.stats.fireRate *= 1.25; } },
    { id: 'multi', icon: '🔱', name: 'Çoklu Atış', desc: 'Her atışta 1 mermi daha', max: 4, apply: g => { g.stats.projectiles++; } },
    { id: 'dmg', icon: '💥', name: 'Güçlü Mermi', desc: 'Hasar %30 artar', max: 9, apply: g => { g.stats.damage *= 1.3; } },
    { id: 'pierce', icon: '🗡️', name: 'Delici Mermi', desc: 'Mermi 1 düşman daha deler', max: 4, apply: g => { g.stats.pierce++; } },
    { id: 'orbit', icon: '💠', name: 'Kristal Kalkan', desc: 'Çevrende dönen kristal', max: 4, apply: g => { g.stats.orbit++; } },
    { id: 'nova', icon: '🌀', name: 'Şok Dalgası', desc: 'Birkaç saniyede bir iter ve vurur', max: 4, apply: g => { g.stats.nova++; } },
    { id: 'speed', icon: '👟', name: 'Çeviklik', desc: '%10 daha hızlı koş', max: 4, apply: g => { g.stats.speed *= 1.1; } },
    { id: 'magnet', icon: '🧲', name: 'Mıknatıs', desc: 'Kristalleri uzaktan topla', max: 4, apply: g => { g.stats.magnet += 1.5; } },
    { id: 'hp', icon: '❤️', name: 'Dayanıklılık', desc: 'En çok can +25, hemen iyileş', max: 9, apply: g => { g.stats.maxHp += 25; g.player.hp = Math.min(g.stats.maxHp, g.player.hp + 45); } },
    { id: 'regen', icon: '🌿', name: 'Yenilenme', desc: 'Saniyede 1 can dolar', max: 4, apply: g => { g.stats.regen++; } }
  ];

  constructor() {
    const all = WordStore.getWords(), syn = synonymModeWords(all);
    this.synMode = !!syn && uniqueWords(syn).length >= 6;
    this.pool = uniqueWords(this.synMode ? syn : all);
    this.phase = 'start';      // start | loading | play | explain | level | quiz | pause | dying | over | destroyed
    this.listeners = [];
    this.timers = [];
    this.raf = null;
    this.scene = null;
    this.saved = null;
    this.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    try { const c = localStorage.getItem(WordArenaGame.CALM_KEY); if (c) this.reducedMotion = c === '1'; } catch (e) { /* depolama kapalı */ }
  }

  // "Animasyonları azalt": sallanma, zıplama ve sarsıntı durur, parçacık azalır (oyunun hızı değişmez)
  calmHtml() { return `<label class="ar3d-calm"><input type="checkbox" id="arena-calm" ${this.reducedMotion ? 'checked' : ''}> Animasyonları azalt</label>`; }
  bindCalm() {
    const el = this.$('arena-calm');
    if (el) el.addEventListener('change', () => {
      this.reducedMotion = el.checked;
      if (this.wrap) this.wrap.classList.toggle('mc3d-still', el.checked);
      try { localStorage.setItem(WordArenaGame.CALM_KEY, el.checked ? '1' : '0'); } catch (e) { /* yoksay */ }
    });
  }

  get stage() { return document.getElementById('game-stage'); }
  $(id) { return document.getElementById(id); }
  _later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }

  init() {
    setGameHeader('Kelime Arenası', this.synMode ? 'Hayatta kalın, eş anlamlının dairesine koşun!' : 'Hayatta kalın, doğru anlamın dairesine koşun!');
    updateGameScore(0);
    const lives = this.$('game-lives-container');
    if (lives) lives.classList.add('hidden');
    if (!this.stage) return;
    if (this.pool.length < 3) {
      this.stage.innerHTML = `<div class="text-center p-6 max-w-md"><h3 class="text-xl font-bold text-white mb-2">Yeterli kelime yok</h3>
        <p class="text-slate-400 text-sm mb-4">Kelime Arenası için seçili havuzda en az 3 kelime olmalı.</p>
        <button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-sm border border-slate-700">Menüye Dön</button></div>`;
      return;
    }
    NightCourierGame.loadThree();   // başlangıç ekranında 3D sahne insin
    this.renderStart();
  }

  loadBest() {
    try { const b = JSON.parse(localStorage.getItem(WordArenaGame.BEST_KEY) || 'null'); return b && typeof b === 'object' ? b : null; } catch (e) { return null; }
  }
  fmtTime(sec) { const s = Math.max(0, Math.floor(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

  renderStart() {
    this.phase = 'start';
    const best = this.loadBest();
    const tip = (icon, title, text) => `<div class="ar3d-tip"><span>${icon}</span><div><b>${title}</b><p>${text}</p></div></div>`;
    this.stage.innerHTML = `
      <div class="mc3d ar3d w-full max-w-xl flex flex-col items-center text-center">
        <h3 class="text-2xl font-bold font-display text-white mb-1">Adada ne kadar dayanırsınız?</h3>
        <p class="text-slate-400 text-sm mb-4">Silahınız kendiliğinden ateş eder. Siz kaçın, kelimeleri bilin, güçlenin.</p>
        <div class="w-full text-left space-y-2.5 mb-5">
          ${tip('🕹️', 'Hareket', 'Parmağınızı ekranda sürükleyin ya da WASD / ok tuşlarını kullanın.')}
          ${tip('🎯', 'Kelime anı', `Üstte bir kelime çıkar, düşmanlar yavaşlar. ${this.synMode ? 'Eş anlamlısının' : 'Doğru anlamın'} rengindeki daireye girip bir an durun. Şıkka dokunursanız karakteriniz oraya kendisi koşar.`)}
          ${tip('⬆️', 'Güçlen', 'Seviye atlayınca bir güç seçin; sorulan kelimeyi bilirseniz sizin olur.')}
        </div>
        ${best ? `<p class="mb-4 text-sm text-slate-400">Rekorunuz <b class="text-amber-300">${this.fmtTime(best.time)}</b>, ${best.gold || 0} kelime</p>` : ''}
        <button id="arena-start-btn" class="px-8 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold">Adaya İn</button>
        ${this.calmHtml()}
      </div>`;
    this.bindCalm();
    this.$('arena-start-btn').addEventListener('click', () => { AudioService.playSfx('click'); this.startRun(); });
  }

  // --- Tur kurulumu ----------------------------------------------------------
  startRun() {
    this.cleanupRun();
    this.phase = 'loading';
    this.saved = null;
    this.t = 0; this.kills = 0; this.gold = 0; this.level = 1; this.xp = 0; this.xpNeed = this.xpFor(1);
    this.stats = { fireRate: 1.7, damage: 10, projectiles: 1, pierce: 0, speed: 6.4, magnet: 2.8, maxHp: 100, regen: 0, orbit: 0, nova: 0 };
    this.ups = {};
    this.player = { x: 0, z: 0, r: 0.5, hp: 100, hurt: 0, grace: 1, dirX: 0, dirZ: 1, aim: 0, moving: false };
    this.enemies = []; this.bullets = []; this.gems = [];
    this.wave = null; this.nextWaveAt = 3; this.waveGap = 5;
    this.spawnAcc = 0; this.fireAcc = 0; this.novaAcc = 0; this.nextBossAt = 60;
    this.collected = []; this.missed = new Map(); this.seen = new Set(); this.repeats = []; this.asked = 0;
    this.queue = []; this.lastKey = null; this.pendingLevelUps = 0; this.levelAt = 0; this.pauseGraceAt = -99; this.hudAcc = 0; this.slow = 1; this.panelPx = 0;
    this.keys = {}; this.joy = null; this.auto = null;
    updateGameScore(0);
    this.stage.innerHTML = `
      <div id="arena-wrap" class="mc3d ar3d ar3d-wrap ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div id="arena-hurt" class="ar3d-hurt"></div>
        <div id="arena-marks" aria-hidden="true"></div>
        <div id="arena-joy" class="ar3d-joy hidden"><i></i></div>
        <div class="ar3d-hud">
          <div class="ar3d-row">
            <div class="ar3d-hp"><i id="arena-hp-bar"></i><b id="arena-hp-text">100</b></div>
            <b id="arena-time" class="ar3d-time">0:00</b>
            <span class="ar3d-gold"><b id="arena-gold">0</b> kelime</span>
            <button id="arena-pause-btn" class="ar3d-pause" aria-label="Duraklat">II</button>
          </div>
          <div class="ar3d-row"><span id="arena-level" class="ar3d-lv">Sv 1</span><div class="ar3d-xp"><i id="arena-xp-bar"></i></div></div>
          <div id="arena-boss" class="ar3d-boss hidden"><i></i></div>
          <div id="arena-q" class="ar3d-q hidden"></div>
        </div>
        <div id="arena-notice" class="ar3d-notice hidden"></div>
        <div id="arena-overlay" class="ar3d-overlay hidden"></div>
        <p id="arena-loading" class="ar3d-loading">Ada hazırlanıyor…</p>
      </div>`;
    this.wrap = this.$('arena-wrap');
    window.scrollTo(0, 0);
    const run = this.run = (this.run || 0) + 1;
    NightCourierGame.loadThree().then(T => {
      if (run !== this.run || this.phase !== 'loading') return;
      this.T = T;
      this.makeScene();
      this.$('arena-loading').remove();
      this.resize();
      this.bindRunEvents();
      this.phase = 'play';
      this.last = performance.now();
      this.notice(this.scene.canvas && window.matchMedia('(pointer: coarse)').matches ? 'Parmağınızı sürükleyerek koşun' : 'WASD veya ok tuşlarıyla koşun', 'cyan');
      this.raf = requestAnimationFrame(ts => this.loop(ts));
    });
  }

  makeScene() {
    try { this.scene = this.T ? new ArenaScene3D(this.T, this.wrap, this) : null; } catch (e) {
      console.warn('3D arena açılamadı:', e);
      this.scene = null;
      this.wrap.querySelectorAll('canvas').forEach(c => c.remove());
    }
    if (!this.scene) this.scene = new ArenaScene2D(this.wrap, this);
  }

  // Telefon 3D belleği geri aldı (uygulama değiştirme, bellek darlığı): oyun durur, sahne yeniden kurulur
  sceneLost() {
    this.pause();
    this._later(() => this.rebuildScene(), 300);
  }

  rebuildScene() {
    if (!this.scene || !this.scene.lost || document.hidden) return;      // gizliyken kurulmaz, dönünce kurulur
    this.canvasOff.forEach(off => off());
    this.scene.dispose();
    this.makeScene();
    this.resize();
    this.bindCanvas();
  }

  xpFor(level) { return 5 + level * 3 + Math.floor(level * level * 0.5); }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.listeners.push(() => target.removeEventListener(type, fn, opts));
  }

  bindRunEvents() {
    const MOVE = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
    this.on(window, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = String(e.key || '').toLowerCase();
      if (MOVE.includes(k)) { if (this.phase === 'play') { this.keys[k] = true; e.preventDefault(); } return; }
      if (e.repeat) return;
      if (k === 'escape' || k === 'p') { this.togglePause(); return; }
      if (k === 'enter' || k === ' ') {
        const b = this.phase !== 'play' && this.wrap.querySelector('.ar3d-overlay [data-main]');
        if (b) { e.preventDefault(); b.click(); }
        return;
      }
      const n = Number(k);
      if (n >= 1 && n <= 4) {
        if (this.phase === 'play') this.walkTo(n - 1);
        else { const b = this.wrap.querySelectorAll('.ar3d-overlay .mc3d-key')[n - 1]; if (b && !b.disabled) b.click(); }
      }
    });
    this.on(window, 'keyup', (e) => { this.keys[String(e.key || '').toLowerCase()] = false; });
    this.on(window, 'blur', () => this.releaseInput());     // tuş basılı kalmış gibi yürümesin
    this.on(window, 'resize', () => this.resize());
    this.on(document, 'visibilitychange', () => { if (document.hidden) this.pause(); else this.rebuildScene(); });
    this.on(this.$('arena-pause-btn'), 'click', () => this.togglePause());
    this.on(this.$('arena-q'), 'click', (e) => { const b = e.target.closest('[data-pad]'); if (b) this.walkTo(Number(b.dataset.pad)); });
    this.bindCanvas();
  }

  bindCanvas() {
    const c = this.scene.canvas, from = this.listeners.length;
    const pos = (e) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    this.on(c, 'pointerdown', (e) => {
      if (this.phase !== 'play') return;
      const p = pos(e);
      this.joy = { id: e.pointerId, ox: p.x, oy: p.y, x: p.x, y: p.y };
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* yoksay */ }
      e.preventDefault();
    });
    this.on(c, 'pointermove', (e) => { if (this.joy && this.joy.id === e.pointerId) Object.assign(this.joy, pos(e)); });
    const end = (e) => { if (this.joy && this.joy.id === e.pointerId) this.joy = null; };
    this.on(c, 'pointerup', end);
    this.on(c, 'pointercancel', end);
    this.canvasOff = this.listeners.splice(from);
  }

  releaseInput() { this.keys = {}; this.joy = null; }

  resize() {
    if (!this.scene || !this.wrap) return;
    const top = this.wrap.getBoundingClientRect().top + window.scrollY;
    const h = Math.round(Math.max(420, Math.min(window.innerHeight - top - (window.innerWidth < 640 ? 30 : 14), 720)));
    this.scene.resize(Math.max(280, this.wrap.clientWidth), h);
    this.idle = 0;
  }

  // --- Döngü -------------------------------------------------------------------
  loop(ts) {
    if (!this.scene) return;
    const raw = Math.max(0, (ts - this.last) / 1000), dt = Math.min(0.05, raw);
    this.last = ts;
    if (this.phase === 'play') this.update(dt);
    if (!this.scene) return;
    // Oyun durakken (açıklama, soru) son görüntü ekranda kalır, yeniden çizilmez (pil); ölürken efektler sürer
    const live = this.phase === 'play' || this.phase === 'dying';
    this.idle = live ? 0 : this.idle + 1;
    if (this.idle < 3 && !this.scene.lost) this.scene.render(live ? dt : 0, raw);
    this.drawMarks();
    this.drawJoy();
    this.raf = requestAnimationFrame(t => this.loop(t));
  }

  _moveVector() {
    const k = this.keys, p = this.player;
    let x = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0), z = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0);
    if (this.joy) {
      const dx = this.joy.x - this.joy.ox, dy = this.joy.y - this.joy.oy, d = Math.hypot(dx, dy);
      if (d > 7) { const m = Math.min(1, d / 42); x = dx / d * m; z = dy / d * m; }
    }
    if (x || z) this.auto = null;                       // elle hareket kendiliğinden yürüyüşü bırakır
    else if (this.auto != null && this.wave) {
      const pad = this.wave.pads[this.auto], dx = pad.x - p.x, dz = pad.z - p.z, d = Math.hypot(dx, dz);
      if (d > 0.3) { x = dx / d; z = dz / d; }
    }
    const l = Math.hypot(x, z);
    return l > 1 ? [x / l, z / l] : [x, z];
  }

  update(dt) {
    const p = this.player, s = this.stats, R = WordArenaGame.R;
    this.t += dt;
    const [mx, mz] = this._moveVector();
    p.moving = Math.hypot(mx, mz) > 0.05;
    if (p.moving) { p.dirX = mx; p.dirZ = mz; }
    p.x += mx * s.speed * dt; p.z += mz * s.speed * dt;
    const pd = Math.hypot(p.x, p.z);
    if (pd > R - 0.7) { p.x *= (R - 0.7) / pd; p.z *= (R - 0.7) / pd; }
    p.hurt = Math.max(0, p.hurt - dt);
    p.grace = Math.max(0, p.grace - dt);
    if (s.regen) p.hp = Math.min(s.maxHp, p.hp + s.regen * dt);

    // Kelime anında düşmanlar yavaşlar: okumaya zaman kalsın
    this.slow += ((this.wave ? 0.32 : 1) - this.slow) * Math.min(1, dt * 5);
    const every = Math.max(0.24, 1.15 - this.t * 0.0052);
    this.spawnAcc += dt * this.slow;
    while (this.spawnAcc >= every) { this.spawnAcc -= every; if (this.enemies.length < 140) this.spawnEnemy(); }
    if (this.t >= this.nextBossAt && !this.wave) {
      this.nextBossAt += 60;
      this.spawnEnemy(true);
      this.notice('Dev düşman geliyor!', 'rose');
      this.scene.fx('boss');
    }

    if (this.wave) { this.updateWave(dt); if (this.phase !== 'play') return; }
    else if (this.pendingLevelUps > 0 && this.t >= this.levelAt) { this.openLevelUp(); return; }
    else if (this.t >= this.nextWaveAt) this.startWave();

    this._weapons(dt);
    this._moveEnemies(dt);
    if (p.hp <= 0) { p.hp = 0; this.die(); return; }

    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i], dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz) || 1;
      if (g.pull || d < s.magnet) { g.pull = true; g.x += dx / d * 14 * dt; g.z += dz / d * 14 * dt; }
      if (d < p.r + 0.35) { this.gems.splice(i, 1); this.addXp(g.v); }
    }
    this.hudAcc -= dt;
    if (this.hudAcc <= 0) { this.hudAcc = 0.15; this.updateHud(); }
  }

  orbitPoints() {
    const n = this.stats.orbit, p = this.player;
    return Array.from({ length: n }, (_, i) => { const a = this.t * 2.6 + i / n * Math.PI * 2; return { x: p.x + Math.cos(a) * 2.3, z: p.z + Math.sin(a) * 2.3 }; });
  }

  _weapons(dt) {
    const p = this.player, s = this.stats;
    this.fireAcc += dt;
    if (this.fireAcc >= 1 / s.fireRate) {
      let best = null, bd = 11;
      for (const e of this.enemies) { const d = Math.hypot(e.x - p.x, e.z - p.z) - e.r; if (!e.dead && d < bd) { bd = d; best = e; } }
      if (best) {
        this.fireAcc = 0;
        p.aim = Math.atan2(best.x - p.x, best.z - p.z);
        for (let i = 0; i < s.projectiles; i++) {
          const a = p.aim + (i - (s.projectiles - 1) / 2) * 0.17;
          this.bullets.push({ x: p.x, z: p.z, vx: Math.sin(a) * 17, vz: Math.cos(a) * 17, life: 0.85, pierce: s.pierce, hit: new Set() });
        }
      } else this.fireAcc = 1 / s.fireRate;
    }
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
      let gone = b.life <= 0;
      if (!gone) for (const e of this.enemies) {
        if (e.dead || b.hit.has(e) || Math.hypot(e.x - b.x, e.z - b.z) > e.r + 0.25) continue;
        b.hit.add(e);
        this.hurtEnemy(e, s.damage);
        if (b.pierce-- <= 0) { gone = true; break; }
      }
      if (gone) this.bullets.splice(i, 1);
    }
    if (s.orbit) for (const o of this.orbitPoints()) for (const e of this.enemies) {
      if (!e.dead && e.orbCd <= 0 && Math.hypot(e.x - o.x, e.z - o.z) < e.r + 0.4) { e.orbCd = 0.4; this.hurtEnemy(e, s.damage * 0.9); }
    }
    if (s.nova) {
      this.novaAcc += dt;
      if (this.novaAcc >= 6.5 - s.nova) {
        this.novaAcc = 0;
        const r = 3.6 + s.nova * 0.5;
        this.scene.fx('nova', { x: p.x, z: p.z, r });
        for (const e of this.enemies) if (!e.dead && Math.hypot(e.x - p.x, e.z - p.z) < r + e.r) { this.hurtEnemy(e, s.damage * 1.2); this.push(e, 2.2); }
      }
    }
  }

  push(e, d) {
    if (e.kind === 'boss') d *= 0.3;
    const p = this.player, dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz) || 1;
    e.x += dx / l * d; e.z += dz / l * d;
    const far = Math.hypot(e.x, e.z) / WordArenaGame.R;      // adanın dışına düşmesin
    if (far > 1) { e.x /= far; e.z /= far; }
  }

  _moveEnemies(dt) {
    const p = this.player, list = this.enemies = this.enemies.filter(e => !e.dead), sd = dt * this.slow;
    let dps = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i], dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz) || 1;
      e.age += dt; e.flash -= dt; e.orbCd -= dt;
      if (d > e.r + p.r * 0.6) { e.x += dx / d * e.speed * sd; e.z += dz / d * e.speed * sd; }
      if (d < e.r + p.r) dps += e.dps;
      // Üst üste binmesinler
      for (let j = i + 1; j < list.length; j++) {
        const o = list[j], ox = o.x - e.x, oz = o.z - e.z, m = (e.r + o.r) * 0.85;
        if (Math.abs(ox) > m || Math.abs(oz) > m) continue;
        const l = Math.hypot(ox, oz) || 0.01;
        if (l < m) { const k = (m - l) / l * 0.25, w = e.r > o.r ? 0.2 : 0.8; e.x -= ox * k * w; e.z -= oz * k * w; o.x += ox * k * (1 - w); o.z += oz * k * (1 - w); }
      }
    }
    if (dps > 0 && p.grace <= 0) { p.hp -= Math.min(42, dps) * dt; p.hurt = 0.15; }   // kalabalıkta bir anda ölünmesin
  }

  spawnEnemy(boss, at) {
    const min = this.t / 60, p = this.player;
    let x, z;
    if (at) ({ x, z } = at);
    else for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      x = Math.cos(a) * WordArenaGame.R; z = Math.sin(a) * WordArenaGame.R;
      if (Math.hypot(x - p.x, z - p.z) > 8) break;
    }
    const e = { x, z, dead: false, flash: 0, age: 0, orbCd: 0, seed: Math.random() * 6, pace: 1 };
    const hp = 10 + this.t * 0.17, sp = 2.35 + Math.min(1.7, this.t * 0.0085), roll = Math.random();
    if (boss) Object.assign(e, { kind: 'boss', r: 1.35, hp: 240 + min * 190, speed: 2 + min * 0.12, dps: 34, pace: 0.6 });
    else if (this.t > 40 && roll < 0.2) Object.assign(e, { kind: 'bat', r: 0.38, hp: hp * 0.6, speed: sp * 1.5, dps: 14, pace: 1.7 });
    else if (this.t > 75 && roll > 0.86) Object.assign(e, { kind: 'golem', r: 0.68, hp: hp * 3, speed: sp * 0.7, dps: 24, pace: 0.7 });
    else Object.assign(e, { kind: 'slime', r: 0.46, hp, speed: sp, dps: 16 });
    e.maxHp = e.hp;
    this.enemies.push(e);
  }

  hurtEnemy(e, dmg) { e.hp -= dmg; e.flash = 0.08; if (e.hp <= 0) this.killEnemy(e); }

  killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    this.kills++;
    this.scene.fx('kill', e);
    const drop = (x, z, v) => {
      if (this.gems.length >= 230) { this.gems[Math.floor(Math.random() * this.gems.length)].v += v; return; }   // yer yoksa değeri kaybolmasın
      const k = Math.max(1, Math.hypot(x, z) / (WordArenaGame.R - 0.7));      // oyuncunun erişebileceği yere
      this.gems.push({ x: x / k, z: z / k, v });
    };
    if (e.kind === 'boss') for (let i = 0; i < 12; i++) drop(e.x + (Math.random() - 0.5) * 3, e.z + (Math.random() - 0.5) * 3, 2);
    else drop(e.x, e.z, e.kind === 'golem' ? 3 : 1);
  }

  addXp(v) {
    this.xp += v;
    while (this.xp >= this.xpNeed) { this.xp -= this.xpNeed; this.level++; this.xpNeed = this.xpFor(this.level); this.pendingLevelUps++; }
  }

  // --- Sorular -----------------------------------------------------------------
  // Önce tekrar zamanı gelen yanlışlar, sonra hafıza motorunun sırası; süre ilerledikçe zor (YDS) kelimeler de girer.
  pickWord() {
    this.asked++;
    const due = this.repeats.findIndex(r => r.at <= this.asked);
    if (due >= 0) { const again = this.repeats.splice(due, 1)[0].word; this.lastKey = WordProgress.key(again); return again; }
    if (!this.queue.length) this.queue = WordProgress.order(this.pool, { gameType: 'word-arena', limit: 400 }).slice();
    const max = Math.min(5, (LevelFocus.current() || 1) + Math.floor(this.t / 45));
    let i = this.queue.findIndex(w => (Number(w.ydsLevel) || 1) <= max && WordProgress.key(w) !== this.lastKey);
    if (i < 0) i = Math.max(0, this.queue.findIndex(w => WordProgress.key(w) !== this.lastKey));
    // Seviye süzgeci kuyruğun sonundaki (günlük hedefi aşan) yeni kelimelere atlamasın
    if (DailyGoal.left() <= 0 && !WordProgress.get(this.queue[i])) {
      const j = this.queue.findIndex(w => WordProgress.get(w) && WordProgress.key(w) !== this.lastKey);
      if (j >= 0) i = j;
    }
    const w = this.queue.splice(i, 1)[0];
    this.lastKey = WordProgress.key(w);
    return w;
  }

  makeQuestion(count, allowRecall) {
    const word = this.pickWord();
    const syn = this.synMode ? buildSynonymQuestion(word, count) : null;
    if (syn) return { word, kind: 'syn', skill: '', prompt: word.en, options: syn.options, syn };
    const toEn = allowRecall && WordProgress.stageOf(word) >= 2 && Math.random() < 0.5;
    const others = pickDistractorWords(WordStore.getQuizDistractorPool(), word, count - 1, toEn ? 'en' : 'tr');
    const opt = (w, correct) => ({ text: toEn ? w.en : askTr(w), correct, word: w });
    return { word, kind: toEn ? 'tr-en' : 'en-tr', skill: toEn ? 'recall' : '', prompt: toEn ? askTr(word) : word.en, options: shuffleArray([opt(word, true), ...others.map(w => opt(w, false))]) };
  }

  _right(q) {
    const key = WordProgress.key(q.word), first = !this.seen.has(key);
    this.seen.add(key);
    WordStore.recordSuccess(q.word.id, 'word-arena', first ? q.skill : 'practice');
    if (first) this.collected.push(q.word);
    this.gold++;
    if (this.scene) this.$('arena-gold').textContent = this.gold;
  }

  _wrong(q, chosen) {
    const key = WordProgress.key(q.word);
    this.seen.add(key);
    if (!this.missed.has(key)) {
      this.missed.set(key, { word: q.word, again: 0 });
      WordStore.recordMistake(q.word.id, 'word-arena', q.skill);
      if (q.kind !== 'syn' && chosen) Confused.add(q.word, chosen.word);   // süre dolunca seçim yok
    }
    const m = this.missed.get(key);
    if (m.again++ < 2) this.repeats.push({ word: q.word, at: this.asked + 3 });
  }

  explainHtml(q, chosen, title) {
    const w = q.word, line = (en, tr) => `<b>${escapeHtml(en)}</b> = ${escapeHtml(tr)}`;
    const main = q.kind === 'syn'
      ? `<b>${escapeHtml(w.en)}</b> ≈ <b>${escapeHtml(q.syn.correct)}</b>${q.syn.correctTr ? ` (${escapeHtml(q.syn.correctTr)})` : ''}<br>${line(w.en, w.tr)}`
      : line(w.en, w.tr);
    const c = chosen && (chosen.word || (chosen.tr ? { en: chosen.text, tr: chosen.tr } : null));
    return `<p class="ar3d-top">${title}</p><p class="ar3d-main">${main}</p>${c ? `<p class="ar3d-sub">Seçtiğiniz: ${line(c.en, c.tr)}</p>` : ''}
      <button class="mc3d-continue" data-main>Devam <span>(Enter)</span></button>`;
  }

  // --- Kelime anı ---------------------------------------------------------------
  startWave() {
    const q = this.makeQuestion(this.t < 90 ? 3 : 4, false);
    if (q.options.length < 2) { this.nextWaveAt = this.t + 4; return; }
    this.wave = { q, pads: this._placePads(q.options.length), left: WordArenaGame.WAVE_SECONDS };
    this.auto = null;
    const box = this.$('arena-q');
    box.innerHTML = `
      <p class="ar3d-word">${escapeHtml(q.prompt)}${q.kind === 'syn' ? ' <em>≈ ?</em>' : ''}</p>
      <div class="ar3d-opts n${q.options.length}">${q.options.map((o, i) => `<button data-pad="${i}" style="--c:${WordArenaGame.COLORS[i]}"><b>${i + 1}</b><span>${escapeHtml(o.text)}</span></button>`).join('')}</div>
      <div class="ar3d-left"><i id="arena-left"></i></div>`;
    box.classList.remove('hidden');
    this.panelPx = box.offsetTop + box.offsetHeight;
    this.$('arena-marks').innerHTML = q.options.map((o, i) => `<b class="ar3d-mark" style="--c:${WordArenaGame.COLORS[i]}">${i + 1}</b>`).join('');
    AudioService.playSfx('pop');
    AudioService.speak(q.word.en);
  }

  // Daireler oyuncudan 4,5-7,5 birim uzakta, birbirinden ayrı; mümkünse yukarıda (soru panelinin altında) değil
  _placePads(n) {
    const p = this.player, lim = WordArenaGame.R - 2.2;
    for (let step = 0, sep = 5; ; step++) {
      const up = step < 5 ? 2.5 : 99;
      if (step === 5) sep = 5; else if (step) sep -= 0.25;
      for (let k = 0; k < 40; k++) {
        const out = [];
        for (let i = 0; i < 60 && out.length < n; i++) {
          const a = Math.random() * Math.PI * 2, d = 4.5 + Math.random() * 3, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
          if (Math.hypot(x, z) < lim && p.z - z < up && out.every(o => Math.hypot(o.x - x, o.z - z) > sep)) out.push({ x, z, charge: 0 });
        }
        if (out.length === n) return out;
      }
    }
  }

  walkTo(i) {
    if (this.phase !== 'play' || !this.wave || !this.wave.pads[i]) return;
    this.auto = i;
    this.wrap.querySelectorAll('#arena-q [data-pad]').forEach((b, k) => b.classList.toggle('go', k === i));
  }

  updateWave(dt) {
    const w = this.wave, p = this.player;
    w.left -= dt;
    const bar = this.$('arena-left');
    if (bar) bar.style.transform = `scaleX(${Math.max(0, w.left / WordArenaGame.WAVE_SECONDS)})`;
    if (this.auto == null) this.wrap.querySelectorAll('#arena-q .go').forEach(b => b.classList.remove('go'));
    let inside = false;
    w.pads.forEach((d, i) => {
      const on = Math.hypot(d.x - p.x, d.z - p.z) < WordArenaGame.PAD_R;
      inside = inside || on;
      d.charge = Math.min(1, Math.max(0, d.charge + (on ? dt / WordArenaGame.HOLD : -dt * 3)));
      if (d.charge >= 1 && this.wave === w) this.answerWave(i);
    });
    if (this.wave === w && w.left <= 0 && !inside) this.answerWave(-1);     // dairede bekleyen cevabını tamamlasın
  }

  answerWave(i) {
    const { q, pads } = this.wave, p = this.player, o = q.options[i];
    this.closeWave();
    if (o && o.correct) {
      const at = pads[i];
      this._right(q);
      p.hp = Math.min(this.stats.maxHp, p.hp + 18);
      this.scene.fx('correct', { x: at.x, z: at.z, color: WordArenaGame.COLORS[i] });
      for (const e of this.enemies) if (!e.dead && Math.hypot(e.x - at.x, e.z - at.z) < 7) { if (e.kind === 'boss') this.hurtEnemy(e, 70); else this.killEnemy(e); }
      this.addXp(8);
      this.levelAt = this.t + 1.4;                       // önce doğru cevabın anlamı okunsun, güç ekranı sonra
      AudioService.playSfx('correct');
      this.notice(q.kind === 'syn' ? synonymExplainText(q.syn) : `${q.word.en} = ${q.word.tr}`, 'green');
      this.updateHud();
      return;
    }
    this._wrong(q, o);
    p.hp = Math.max(Math.min(5, p.hp), p.hp - 15);       // yanlış cevap tek başına öldürmez, can da kazandırmaz
    AudioService.playSfx('wrong');
    this.scene.fx('wrong', i < 0 ? p : pads[i]);
    this.updateHud();
    this.phase = 'explain';
    this.releaseInput();
    this.showOverlay(`<div class="ar3d-box bad">${this.explainHtml(q, o, i < 0 ? 'Süre doldu. Doğrusu:' : 'Bu değildi. Doğrusu:')}</div>`);
    this.$('arena-overlay').querySelector('[data-main]').addEventListener('click', () => this.resume());
  }

  closeWave() {
    this.wave = null;
    this.auto = null;
    this.panelPx = 0;
    this.nextWaveAt = this.t + this.waveGap;
    this.$('arena-q').classList.add('hidden');
    this.$('arena-marks').innerHTML = '';
  }

  // Dairelerin numaraları; ekran dışındaki daire kenarda gösterilir
  drawMarks() {
    if (!this.wave || !this.scene) return;
    const { W, H } = this.scene, top = this.panelPx + 14;
    this.$('arena-marks').querySelectorAll('.ar3d-mark').forEach((el, i) => {
      const d = this.wave.pads[i], q = this.scene.project(d.x, d.z, 1.5);
      const x = Math.min(W - 18, Math.max(18, q.x)), y = Math.min(H - 18, Math.max(top, q.y));
      el.classList.toggle('edge', x !== q.x || y !== q.y);
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%,-50%)`;
    });
  }

  // --- Kaplamalar ------------------------------------------------------------------
  showOverlay(html) {
    const ov = this.$('arena-overlay');
    ov.innerHTML = html;
    ov.classList.remove('hidden');
    const b = ov.querySelector('[data-main]');
    if (b) b.focus({ preventScroll: true });
  }

  // Oyuna dönüş: yakındaki düşmanlar itilir, kısa süre hasar alınmaz
  resume() {
    if (['play', 'dying', 'over', 'destroyed'].includes(this.phase)) return;
    this.$('arena-overlay').classList.add('hidden');
    this.$('arena-overlay').innerHTML = '';
    // Koruma duraklatmada en çok 10 saniyede bir verilir; yoksa art arda duraklatan hiç ölmez
    const paused = this.phase === 'pause';
    if (!paused || this.t - this.pauseGraceAt > 10) {
      if (paused) this.pauseGraceAt = this.t;
      this.player.grace = 1.6;
      this.enemies.forEach(e => { if (Math.hypot(e.x - this.player.x, e.z - this.player.z) < 4) this.push(e, 2.5); });
    }
    if (this.phase === 'quiz') this.nextWaveAt = Math.max(this.nextWaveAt, this.t + 2.5);   // iki soru üst üste gelmesin
    this.phase = 'play';
    this.updateHud();
    if (document.hidden) this.pause();
  }

  togglePause() { if (this.phase === 'pause') this.resume(); else this.pause(); }

  pause() {
    if (this.phase !== 'play') return;
    this.phase = 'pause';
    this.releaseInput();
    this.showOverlay(`<div class="ar3d-box">
      <h3 class="text-xl font-bold text-white mb-1">Duraklatıldı</h3>
      <p class="text-sm text-slate-300 mb-4">${this.fmtTime(this.t)}, ${this.gold} kelime, seviye ${this.level}</p>
      <div class="flex justify-center gap-3"><button class="mc3d-continue" data-main>Devam <span>(Enter)</span></button>
      <button id="arena-quit-btn" class="px-4 rounded-xl bg-slate-800 text-slate-200 text-sm border border-slate-600">Turu Bitir</button></div>${this.calmHtml()}</div>`);
    this.bindCalm();
    this.$('arena-overlay').querySelector('[data-main]').addEventListener('click', () => this.resume());
    this.$('arena-quit-btn').addEventListener('click', () => { this.phase = 'dying'; this._save(); this.renderOver(); });
  }

  openLevelUp() {
    this.pendingLevelUps--;
    const avail = WordArenaGame.UPGRADES.filter(u => (this.ups[u.id] || 0) < u.max);
    if (!avail.length) return;
    this.phase = 'level';
    this.releaseInput();
    this.scene.fx('level', this.player);
    AudioService.playSfx('win');
    const picks = shuffleArray(avail).slice(0, 3);
    this.showOverlay(`<div class="ar3d-level">
      <h3>Seviye ${this.level - this.pendingLevelUps}! Bir güç seç</h3>
      <div class="ar3d-cards">${picks.map((u, i) => `
        <button class="mc3d-key arena-card"><span class="mc3d-cap"><i>${u.icon}</i><span><b>${u.name}${this.ups[u.id] ? ` <small>${this.ups[u.id] + 1}. kez</small>` : ''}</b><em>${u.desc}</em></span></span></button>`).join('')}</div>
      <p class="mc3d-kbd">Klavye: 1, 2, 3</p></div>`);
    this.$('arena-overlay').querySelectorAll('.arena-card').forEach((b, i) => b.addEventListener('click', () => {
      if (this.phase !== 'level') return;
      AudioService.playSfx('click');
      this.askUpgrade(picks[i]);
    }));
  }

  askUpgrade(u) {
    this.phase = 'quiz';
    const q = this.makeQuestion(4, true);
    this.showOverlay(`<div class="ar3d-level">
      <p class="ar3d-for">${u.icon} ${u.name} için ${q.kind === 'syn' ? 'eş anlamlısını' : q.kind === 'tr-en' ? 'İngilizcesini' : 'anlamını'} bil</p>
      <h3 class="ar3d-ask">${escapeHtml(q.prompt)}${q.kind === 'syn' ? ' ≈ ?' : ''}</h3>
      <div class="mc3d-options">${q.options.map((o, i) => `<button class="mc3d-key arena-opt"><span class="mc3d-cap"><span class="mc3d-letter">${i + 1}</span><span class="mc3d-text">${escapeHtml(o.text)}</span></span></button>`).join('')}</div>
      <div id="arena-result"></div></div>`);
    if (q.kind !== 'tr-en') AudioService.speak(q.word.en);
    const btns = [...this.$('arena-overlay').querySelectorAll('.arena-opt')];
    btns.forEach((b, i) => b.addEventListener('click', () => {
      if (this.phase !== 'quiz' || b.disabled) return;
      const o = q.options[i];
      btns.forEach((x, k) => { x.disabled = true; x.classList.add(q.options[k].correct ? 'correct' : k === i ? 'wrong' : 'dim'); });
      const res = this.$('arena-result');
      if (o.correct) {
        this._right(q);
        u.apply(this);
        this.ups[u.id] = (this.ups[u.id] || 0) + 1;
        AudioService.playSfx('correct');
        res.innerHTML = `<p class="ar3d-won">${u.icon} ${u.name} senin!</p>`;
        this._later(() => { if (this.phase === 'quiz') this.resume(); }, 1000);
      } else {
        this._wrong(q, o);
        AudioService.playSfx('wrong');
        res.innerHTML = `<div class="ar3d-box bad">${this.explainHtml(q, o, `${u.name} bu sefer kaçtı. Doğrusu:`)}</div>`;
        const go = res.querySelector('[data-main]');
        go.addEventListener('click', () => this.resume());
        go.focus({ preventScroll: true });
        res.scrollIntoView({ block: 'nearest' });
      }
    }));
  }

  notice(text, tone) {
    const el = this.$('arena-notice');
    if (!el) return;
    el.className = `ar3d-notice ${tone}`;
    el.textContent = text;
    clearTimeout(this._noticeTimer);
    this._noticeTimer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  updateHud() {
    const p = this.player, s = this.stats, bar = (id, v) => { this.$(id).style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`; };
    if (!this.$('arena-hp-bar')) return;
    bar('arena-hp-bar', p.hp / s.maxHp);
    bar('arena-xp-bar', this.xp / this.xpNeed);
    this.$('arena-hp-text').textContent = Math.ceil(p.hp);
    this.$('arena-time').textContent = this.fmtTime(this.t);
    this.$('arena-gold').textContent = this.gold;
    this.$('arena-level').textContent = `Sv ${this.level}`;
    this.$('arena-hurt').classList.toggle('on', p.hurt > 0 || p.hp < s.maxHp * 0.25);
    const boss = this.enemies.find(e => e.kind === 'boss' && !e.dead), bb = this.$('arena-boss');
    bb.classList.toggle('hidden', !boss || !!this.wave);
    if (boss) bb.firstElementChild.style.transform = `scaleX(${Math.max(0, boss.hp / boss.maxHp)})`;
    updateGameScore(this.score());
  }

  drawJoy() {
    const j = this.$('arena-joy');
    if (!j) return;
    j.classList.toggle('hidden', !this.joy);
    if (this.joy) {
      const dx = this.joy.x - this.joy.ox, dy = this.joy.y - this.joy.oy, k = Math.min(1, 42 / (Math.hypot(dx, dy) || 1));
      j.style.transform = `translate(${this.joy.ox}px, ${this.joy.oy}px)`;
      j.firstElementChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    }
  }

  score() { return Math.floor(this.t) + this.kills * 2 + this.gold * 50; }

  // --- Bitiş --------------------------------------------------------------------------
  die() {
    if (this.wave) this.closeWave();
    this.updateHud();
    this.phase = 'dying';
    this.releaseInput();
    this.scene.fx('dead', this.player);
    AudioService.playSfx('wrong');
    this._save();
    this._later(() => this.renderOver(), this.reducedMotion ? 300 : 1300);
  }

  // Skor ve rekor tur başına bir kez yazılır (yarıda çıkılırsa da)
  _save() {
    if (this.saved) return this.saved;
    const best = this.loadBest(), time = Math.floor(this.t), score = this.score();
    const isRecord = time > (best ? Number(best.time) || 0 : 0);
    this.saved = { time, score, isRecord, prev: best };
    if (isRecord) try { localStorage.setItem(WordArenaGame.BEST_KEY, JSON.stringify({ time, gold: this.gold, level: this.level })); } catch (e) { /* yoksay */ }
    try { if (AuthStore && AuthStore.user && AuthStore.user.id && score > 0) AuthStore.recordStatToBackend('word-arena', score, []); } catch (e) { /* yoksay */ }
    WordProgress.flush();
    return this.saved;
  }

  renderOver() {
    if (this.phase !== 'dying') return;
    const { time, score, isRecord, prev } = this.saved;
    this.cleanupRun();
    this.phase = 'over';
    updateGameScore(score);
    if (isRecord) AudioService.playSfx('win');
    const missed = Array.from(this.missed.values()).map(m => m.word);
    const known = this.collected.filter(w => !this.missed.has(WordProgress.key(w))), total = known.length + missed.length;   // her kelime bir kez
    const stat = (label, val, cls) => `<div class="mc3d-stat"><p>${label}</p><b class="${cls}">${val}</b></div>`;
    const list = (title, arr, good) => arr.length ? `<div><p class="text-xs text-slate-400 mb-1.5">${title} (${arr.length})</p>
      <div class="space-y-1.5 max-h-56 overflow-y-auto">${arr.map(w => `<div class="px-3 py-2 rounded-lg bg-slate-900/70 border ${good ? 'border-emerald-500/30' : 'border-rose-500/30'} text-sm"><b class="${good ? 'text-emerald-300' : 'text-rose-300'}">${escapeHtml(w.en)}</b> <span class="text-slate-300">= ${escapeHtml(w.tr)}</span></div>`).join('')}</div></div>` : '';
    this.stage.innerHTML = `
      <div class="mc3d ar3d w-full max-w-2xl mx-auto flex flex-col items-center text-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="mc3d-medal-scene"><div class="mc3d-medal ${isRecord ? 'gold' : 'silver'}" style="--pct:${isRecord || !prev ? 100 : Math.min(100, Math.round(time / prev.time * 100))}">
          <div class="mc3d-medal-face"><span class="mc3d-medal-pct">${this.fmtTime(time)}</span><span class="mc3d-medal-sub">dayandınız</span></div></div></div>
        <h3 class="text-2xl font-bold font-display text-white mb-1">${isRecord ? 'Yeni rekor!' : 'Ada düştü'}</h3>
        <p class="text-slate-400 text-sm mb-4">${prev ? (isRecord ? `Eski rekorunuz ${this.fmtTime(prev.time)}.` : `Rekorunuz ${this.fmtTime(prev.time)}.`) : 'İlk turunuz, sıradaki hedef bunu geçmek.'}</p>
        <div class="w-full max-w-lg grid grid-cols-4 gap-2.5 mb-6">
          ${stat('Doğru', this.gold, 'text-emerald-300')}${stat('İlk seferde', total ? '%' + Math.round(known.length / total * 100) : '-', 'text-white')}
          ${stat('Seviye', this.level, 'text-cyan-300')}${stat('Düşman', this.kills, 'text-violet-300')}
        </div>
        <div class="w-full grid grid-cols-1 ${missed.length && known.length ? 'sm:grid-cols-2' : ''} gap-4 mb-5 text-left">
          ${list('Kaçırdığınız kelimeler', missed, false)}${list('Bildiğiniz kelimeler', known, true)}
        </div>
        <div class="flex items-center justify-center gap-2 flex-wrap">
          ${missed.length ? '<button id="arena-study-btn" class="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm">Kaçırdıklarımı Çalış</button>' : ''}
          <button id="arena-again-btn" class="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm">Tekrar Oyna</button>
          <button onclick="closeGame()" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700">Menüye Dön</button>
        </div>
      </div>`;
    this.$('arena-again-btn').addEventListener('click', () => this.startRun());
    const study = this.$('arena-study-btn');
    if (study) study.addEventListener('click', () => {
      this.destroy();
      currentGameInstance = new ReviewCenterGame(missed);
      currentGameInstance.init();
    });
  }

  cleanupRun() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    clearTimeout(this._noticeTimer);
    this.listeners.forEach(off => off());
    this.listeners = [];
    (this.canvasOff || []).forEach(off => off());
    this.canvasOff = [];
    if (this.scene) { this.scene.dispose(); this.scene = null; }
  }

  destroy() {
    if (['play', 'explain', 'level', 'quiz', 'pause'].includes(this.phase)) this._save();
    this.phase = 'destroyed';
    this.cleanupRun();
  }
}

GAMES['word-arena'] = WordArenaGame;

// ============================================================================
// MODÜL: İKİZLER KÖPRÜSÜ (twin-bridge) — yazımı birbirine benzeyen kelimeleri ayırma
// Ayrı dashboard kartı YOK: Günlük Tekrar kartından ve giriş ekranından açılır.
// ============================================================================
const TwinPairs = {
  SUFFIX: new Set(('e es s ed d er or ing ion ions ive al ally ly y ity able ible ance ence ant ent ancy ency ic ical ism ist ize ise ous ful '
    + 'less ness ment ure ate ary ory is t ce cy n th en ee on ve te ge re se').split(' ')),
  LIGHT: new Set('etmek olmak vermek yapmak almak olan olarak için gibi daha çok birini birşeyi şeyi kimse kişi veya bir ile'.split(' ')),

  // Harf farkı (ekle/sil/değiştir/yan yana iki harfin yeri); 2'yi aşınca 3 döner
  distance(a, b) {
    let p2 = null, p1 = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      let low = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(p1[j] + 1, row[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        row.push(v);
        if (v < low) low = v;
      }
      if (low > 2) return 3;
      p2 = p1; p1 = row;
    }
    return p1[b.length];
  },

  // Ortak baş ve son: farklı kalan orta kısım kartta işaretlenir
  edges(a, b) {
    const m = Math.min(a.length, b.length);
    let p = 0, s = 0;
    while (p < m && a[p] === b[p]) p++;
    while (s < m - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
    return [p, s];
  },

  // Yazım benzerliği (0 = ikiz değil). Aynı kökün ekli hâlleri (abandon/abandoned, conclusion/conclusive) ikiz sayılmaz
  likeness(a, b) {
    const m = Math.min(a.length, b.length);
    if (a === b || m < 4 || a.startsWith(b) || b.startsWith(a)) return 0;
    const d = this.distance(a, b);
    if (d > 2) return 0;
    const [p, s] = this.edges(a, b);
    if (d === 1 && m < 5 && !(a.length === b.length && [...a].sort().join('') === [...b].sort().join(''))) return 0;
    if (d === 2 && (m < 7 || !p || (p + s) / m < 0.7)) return 0;
    if (p >= 4 && this.SUFFIX.has(a.slice(p)) && this.SUFFIX.has(b.slice(p))) return 0;
    if (this._spelling(a) === this._spelling(b)) return 0;
    return (p + s) / Math.max(a.length, b.length);
  },

  // İngiliz/Amerikan yazımı aynı kelimedir (favour/favor, analyse/analyze)
  _spelling(v) {
    return v.replace(/our/g, 'or').replace(/is(e|es|ed|ing|ation|er)$/, 'iz$1').replace(/yse(d?)$/, 'yze$1').replace(/ae|oe/g, 'e')
      .replace(/ogue$/, 'og').replace(/tre$/, 'ter').replace(/ence$/, 'ense').replace(/ll/g, 'l').replace(/mme$/, 'm').replace(/^enq/, 'inq').replace(/grey/, 'gray');
  },

  // Türkçesi okununca iki cevap da doğru sayılabilecek çiftler elenir (ortak anlam, eş anlam, anlamda ortak sözcük)
  clash(a, b, trOf = (w) => w.tr) {
    const ma = meaningSet(trOf(a)), mb = meaningSet(trOf(b));
    if (!ma.size || !mb.size || meaningsOverlap(ma, mb)) return true;
    const ka = normEn(a.en), kb = normEn(b.en);
    if (synonymsOf(a).some(s => normEn(s) === kb) || synonymsOf(b).some(s => normEn(s) === ka)) return true;
    const roots = (set) => new Set([...set].flatMap(x => x.split(/[^\p{L}]+/u)).filter(x => x.length >= 4 && !this.LIGHT.has(x)).map(x => x.slice(0, 6)));
    return meaningsOverlap(roots(ma), roots(mb));
  },

  // Tur çiftleri: önce kullanıcının gerçekten karıştırdıkları, sonra ikisi de görülmüş, en son biri görülmüş olanlar.
  // İkisi de yeni olan çift verilmez (benzer iki yeni kelimeyi birlikte öğretmek karıştırmayı artırabilir).
  find(words, n) {
    const allTr = new Map();      // aynı kelimenin kütüphane + kendi kaydı: ikisinin anlamı da karşılaştırılır
    words.forEach(w => { const k = WordProgress.key(w); allTr.set(k, allTr.has(k) ? allTr.get(k) + ';' + w.tr : String(w.tr || '')); });
    const trOf = (w) => allTr.get(WordProgress.key(w)) || w.tr;
    const pool = uniqueWords(words).filter(w => String(w.tr || '').trim()), byKey = new Map(pool.map(w => [WordProgress.key(w), w]));
    const seen = (w) => { const p = WordProgress.get(w); return !!(p && p.seen); };
    const need = (w) => (((w.wrongCount || 0) > 0 || WordProgress.isDue(WordProgress.get(w))) ? 0.5 : 0);
    const found = [];
    Object.entries(Confused._read()).forEach(([id, v]) => {
      let ks; try { ks = JSON.parse(id); } catch (e) { return; }
      const [a, b] = Array.isArray(ks) ? ks.map(k => byKey.get(k)) : [];
      if (a && b && v && v.n > 0) found.push({ a, b, tier: 0, rank: v.n + Math.random() });
    });
    const byLen = new Map();
    pool.forEach(w => {
      const k = normEn(w.en);
      if (!/^[a-z]{4,}$/.test(k)) return;
      let mask = 0;
      for (const ch of k) mask |= 1 << (ch.charCodeAt(0) - 97);
      const x = { w, k, mask, seen: seen(w) };
      if (byLen.has(k.length)) byLen.get(k.length).push(x); else byLen.set(k.length, [x]);
    });
    const bits = (v) => { let c = 0; while (v) { v &= v - 1; c++; } return c; };
    byLen.forEach((list, len) => list.forEach((x, xi) => {
      for (let d = 0; d <= 2; d++) {
        const others = byLen.get(len + d) || [];
        for (let i = d ? 0 : xi + 1; i < others.length; i++) {
          const y = others[i];
          if ((!x.seen && !y.seen) || bits(x.mask ^ y.mask) > 4) continue;
          const like = this.likeness(x.k, y.k);
          if (like) found.push({ a: x.w, b: y.w, tier: x.seen && y.seen ? 1 : 2, rank: like * 0.5 + need(x.w) + need(y.w) + Math.random() });
        }
      }
    }));
    found.sort((x, y) => x.tier - y.tier || y.rank - x.rank);
    let room = WordStore.useOnlyStudyList || WordStore.useOnlyDifficult || !DailyGoal.goal ? Infinity : DailyGoal.left();
    const used = new Set(), out = [];
    for (const f of found) {
      if (out.length >= n) break;
      const ka = WordProgress.key(f.a), kb = WordProgress.key(f.b), fresh = !seen(f.a) + !seen(f.b);
      if (used.has(ka) || used.has(kb) || fresh > room || this.clash(f.a, f.b, trOf)) continue;
      used.add(ka); used.add(kb); room -= fresh;
      out.push([f.a, f.b]);
    }
    return out;
  }
};

// Akış: 4 çiftin tanıtım kartları (kayıt YAZMAZ) → aynı çiftlerin 8 kelimesi karışık sorulur (Türkçe anlam → iki köprü).
// İki şıkta şans %50 olduğundan beceri düşük tutulur: 'self' (en çok Tanıdık), "Biliyor" ve üstünde 'practice'.
class TwinBridgeGame {
  static PAIRS = 8;
  static GROUP = 4;
  static MIN_PAIRS = 2;
  static REPEAT_GAP = 4;
  static MAX_REPEATS = 2;
  static CORRECT_DELAY = 1900;
  static BANK_WAIT = 3000;
  static COLORS = ['#38bdf8', '#fbbf24'];

  constructor(pairs = null) {
    this.given = pairs;
    this.pairs = [];
    this.queue = [];
    this.index = 0;
    this.score = 0; this.streak = 0;
    this.asked = 0;
    this.first = new Map();      // kelime → ilk cevap doğru mu
    this.phase = 'loading';
    this.q = null; this.scene = null;
    this.timers = new Set();
    this.listeners = [];
    this.saved = false;
    this.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  get stage() { return document.getElementById('game-stage'); }
  $(id) { return document.getElementById(id); }
  on(t, type, fn) { t.addEventListener(type, fn); this.listeners.push(() => t.removeEventListener(type, fn)); }
  _later(fn, ms) { const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms); this.timers.add(id); }

  init() {
    setGameHeader('İkizler Köprüsü', 'Birbirine benzeyen kelimeleri ayırın, doğru köprüden geçin');
    updateGameScore(0);
    this.pairs = this.given || TwinPairs.find(WordStore.getWords(), TwinBridgeGame.PAIRS);
    if (this.pairs.length < (this.given ? 1 : TwinBridgeGame.MIN_PAIRS)) { this._renderEmpty(); return; }
    this.queue = this._buildQueue(this.pairs);
    this.total = this.pairs.length * 2;
    this._frame();
    const wait = new Promise(r => this._later(r, TwinBridgeGame.BANK_WAIT));
    const three = NightCourierGame.loadThree().then(T => {
      if (this.phase === 'destroyed' || !T) return;
      try { this.scene = new TwinBridgeScene3D(T, this.$('tb-view'), this); this._resize(); } catch (e) {
        console.warn('3D köprü açılamadı:', e);
        this.sceneLost();
      }
    });
    Promise.race([Promise.all([SentenceBank.load(), three]), wait]).then(() => {
      if (this.phase !== 'loading') return;
      this.phase = 'play';
      this._next();
    });
  }

  _renderEmpty() {
    this.phase = 'empty';
    this.stage.innerHTML = `<div class="text-center p-6 max-w-md"><p class="text-white font-bold text-lg mb-2">Henüz yeterli ikiz kelime yok</p>
      <p class="text-slate-300 text-sm mb-5">Bu oyun daha önce gördüğünüz kelimelerin benzerlerini sorar. Birkaç ders yaptıktan sonra buraya gelebilirsiniz.</p>
      <button id="tb-review" class="mc3d-continue ok">Derse başla</button>
      <button onclick="closeGame()" class="ml-2 px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-sm border border-slate-700">Menüye Dön</button></div>`;
    this.$('tb-review').addEventListener('click', () => launchGame('step-by-step-lessons', { lesson: true }));
  }

  _buildQueue(pairs) {
    const size = TwinBridgeGame.GROUP, groups = [], queue = [];
    for (let i = 0; i < pairs.length; i += size) groups.push(pairs.slice(i, i + size));
    groups.forEach(g => {
      const items = g.flatMap(pair => pair.map(word => ({ word, pair, repeat: 0 })));
      // Aynı çift arka arkaya gelmesin; son tanıtılan çift ilk soru olmasın (tek çiftte mümkün değil)
      let order = items;
      for (let t = 0; t < 60; t++) {
        order = shuffleArray(items);
        if (g.length < 2 || (order[0].pair !== g[g.length - 1] && order.every((x, i) => !i || x.pair !== order[i - 1].pair))) break;
      }
      queue.push(...g.map(pair => ({ pair, teach: true })), ...order);
    });
    return queue;
  }

  // --- Ekran ----------------------------------------------------------------
  _frame() {
    this.stage.innerHTML = `
      <div id="tb-wrap" class="mc3d tb ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="tb-top"><span id="tb-count">Köprüler hazırlanıyor…</span><div class="tb-bar"><i id="tb-bar"></i></div></div>
        <div id="tb-ask" class="tb-ask" aria-live="polite"></div>
        <div id="tb-view" class="tb-view"><div id="tb-mist" class="tb-mist"></div></div>
        <div id="tb-options" class="tb-options"></div>
        <div id="tb-over" class="tb-over hidden"></div>
      </div>`;
    this.on(window, 'keydown', (e) => this._onKey(e));
    this.on(window, 'resize', () => this._resize());
    this.on(this.$('tb-view'), 'click', (e) => {      // köprünün kendisine dokunmak da cevaptır
      const r = this.$('tb-view').getBoundingClientRect();
      this._answer(e.clientX - r.left < r.width / 2 ? 0 : 1);
    });
    this._resize();
  }

  _resize() {
    const wrap = this.$('tb-wrap'), view = this.$('tb-view');
    if (!wrap || !view) return;
    const top = wrap.getBoundingClientRect().top + window.scrollY;
    wrap.style.minHeight = Math.max(460, Math.min(760, window.innerHeight - Math.min(top, 170) - 14)) + 'px';
    if (this.scene && view.clientHeight) this.scene.resize(view.clientWidth, view.clientHeight);
  }

  _marked(word, other) {
    const a = String(word.en || ''), b = String(other.en || '');
    const [p, s] = TwinPairs.edges(a.toLowerCase(), b.toLowerCase());
    if (p + s < Math.min(a.length, b.length) * 0.5) return escapeHtml(a);       // yazımı benzemeyen (anlamı karıştırılan) çift
    const mid = a.slice(p, a.length - s);
    return mid ? `${escapeHtml(a.slice(0, p))}<mark>${escapeHtml(mid)}</mark>${escapeHtml(a.slice(a.length - s))}` : escapeHtml(a);
  }

  _sideHtml(word, other, cls = '') {
    const s = SentenceBank.get(word);
    let sentence = '';
    if (s) {
      const [x, y = ''] = s.text.split('_');
      sentence = `<p class="tb-sent">${escapeHtml(x)}<b>${escapeHtml(FillBlanksGame.prototype._cased(s.answer, x))}</b>${escapeHtml(y)}</p>`;
    }
    return `<div class="tb-side ${cls}">
      <div class="tb-word"><b>${this._marked(word, other)}</b><button type="button" class="tb-say" data-say="${escapeHtml(word.en)}" aria-label="${escapeHtml(word.en)} dinle"><i data-lucide="volume-2" class="w-4 h-4"></i></button></div>
      <p class="tb-tr">${escapeHtml(word.tr)}</p>${sentence}</div>`;
  }

  _over(html, then) {
    const o = this.$('tb-over');
    o.innerHTML = `<div class="tb-card">${html}<button type="button" id="tb-continue" class="mc3d-continue">Devam <span>Enter ↵</span></button></div>`;
    o.classList.remove('hidden');
    o.scrollTop = 0;
    if (window.lucide) window.lucide.createIcons();
    o.querySelectorAll('[data-say]').forEach(b => b.addEventListener('click', () => AudioService.speak(b.dataset.say)));
    this.$('tb-continue').addEventListener('click', () => {
      o.classList.add('hidden');
      o.innerHTML = '';
      then();
    }, { once: true });
  }

  _progress(text) {
    this.$('tb-count').innerHTML = text;
    this.$('tb-bar').style.width = `${this.asked / this.total * 100}%`;
  }

  _next() {
    if (this.phase === 'destroyed') return;
    const e = this.queue[this.index];
    if (!e) { this._finish(); return; }
    if (e.teach) this._teach(e.pair); else this._ask(e);
  }

  _teach(pair) {
    this.phase = 'teach';
    this.q = null;
    this.$('tb-ask').innerHTML = '';
    this.$('tb-options').innerHTML = '';
    this._progress('Farkı görün, sonra köprüde sorulacak');
    this._over(`<h3 class="tb-title">Bu ikisini ayırın</h3><div class="tb-pair">${this._sideHtml(pair[0], pair[1])}${this._sideHtml(pair[1], pair[0])}</div>`,
      () => { this.index++; this._next(); });
  }

  _ask(e) {
    this.phase = 'ask';
    const sides = shuffleArray([...e.pair]);
    this.q = { ...e, sides, right: sides.indexOf(e.word) };
    this._progress(e.repeat ? 'Bir daha dene' : `Soru <b>${this.asked + 1}</b> / ${this.total}`);
    this.$('tb-ask').innerHTML = `<p class="tb-mean">${escapeHtml(askTr(e.word))}</p><p class="tb-hint">Hangi köprü sizi karşıya geçirir?</p>`;
    this.$('tb-options').innerHTML = sides.map((w, i) => `
      <button type="button" class="mc3d-key tb-opt" data-side="${i}" style="--c:${TwinBridgeGame.COLORS[i]}"><span class="mc3d-cap"><span>${this._marked(w, sides[1 - i])}</span></span></button>`).join('');
    this.$('tb-options').querySelectorAll('[data-side]').forEach(b => b.addEventListener('click', () => this._answer(Number(b.dataset.side))));
    this._resize();
    if (this.scene) this.scene.ready();
  }

  _answer(i) {
    if (this.phase !== 'ask') return;
    this.phase = 'locked';
    const { word, pair, repeat, sides, right } = this.q, ok = i === right, k = WordProgress.key(word);
    this.$('tb-options').querySelectorAll('[data-side]').forEach((b, j) => {
      b.disabled = true;
      b.classList.add(j === right ? 'correct' : j === i ? 'wrong' : 'dim');
    });
    AudioService.playSfx(ok ? 'correct' : 'wrong');
    if (!repeat) { this.first.set(k, ok); this.asked++; this.$('tb-bar').style.width = `${this.asked / this.total * 100}%`; }
    if (ok) {
      WordStore.recordSuccess(word.id, 'twin-bridge', repeat || WordProgress.stageOf(word) >= 2 ? 'practice' : undefined);
      if (!repeat) {
        this.streak++;
        this.score += 10 * (1 + Math.min(4, Math.floor(this.streak / 3)));
        updateGameScore(this.score);
        if (pair.every(w => this.first.get(WordProgress.key(w)))) Confused.ease(pair[0], pair[1]);
      }
      if (this.scene) this.scene.cross(i);
      this._later(() => { this.index++; this._mist(() => this._next()); }, TwinBridgeGame.CORRECT_DELAY);
      return;
    }
    this.streak = 0;
    if (!repeat) {
      WordStore.recordMistake(word.id, 'twin-bridge', '', { taught: true });
      Confused.add(word, sides[i]);
    }
    if (repeat < TwinBridgeGame.MAX_REPEATS) {
      this.queue.splice(Math.min(this.queue.length, this.index + 1 + TwinBridgeGame.REPEAT_GAP), 0, { word, pair, repeat: repeat + 1 });
    }
    if (this.scene) this.scene.fall(i);
    this._later(() => {
      this.phase = 'explain';
      this._over(`<h3 class="tb-title">Doğru köprü: ${escapeHtml(word.en)}</h3><div class="tb-pair">${this._sideHtml(word, sides[i], 'ok')}${this._sideHtml(sides[i], word, 'no')}</div>`,
        () => { this.index++; this._next(); });
    }, this.scene && !this.reducedMotion ? 1100 : 350);
  }

  // Karşıya geçince kısa bir sis: sahne başa alınırken sıçrama görünmesin
  _mist(then) {
    const m = this.$('tb-mist');
    if (!this.scene || this.reducedMotion || !m) { then(); return; }
    m.classList.add('on');
    this._later(() => { then(); if (this.$('tb-mist')) m.classList.remove('on'); }, 260);
  }

  _onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const go = this.$('tb-continue');
    if (e.key === 'Enter' || e.key === ' ') {
      if (go) { e.preventDefault(); go.click(); }
      return;
    }
    const side = { 1: 0, 2: 1, ArrowLeft: 0, ArrowRight: 1 }[e.key];
    if (side !== undefined && this.phase === 'ask') { e.preventDefault(); this._answer(side); }
  }

  // 3D açılamazsa / telefon belleği geri alırsa oyun köprü resmi olmadan sürer
  sceneLost() {
    if (this.scene) { const s = this.scene; this.scene = null; s.dispose(); }
    const v = this.$('tb-view');
    if (v) { v.querySelectorAll('canvas').forEach(c => c.remove()); v.classList.add('off'); }
  }

  // --- Bitiş ----------------------------------------------------------------
  _save() {
    if (this.saved || !this.asked) return;
    this.saved = true;
    try { if (AuthStore && AuthStore.user && AuthStore.user.id) AuthStore.recordStatToBackend('twin-bridge', this.score, []); } catch (e) { /* yoksay */ }
  }

  _finish() {
    this.phase = 'done';
    this._save();
    this._cleanup();
    WordProgress.flush();
    const okOf = (w) => this.first.get(WordProgress.key(w)) === true;
    const right = this.pairs.flat().filter(okOf).length, clean = this.pairs.filter(p => p.every(okOf)).length;
    const missed = this.pairs.filter(p => !p.every(okOf)), pct = Math.round(right / this.total * 100);
    AudioService.playSfx(missed.length ? 'pop' : 'win');
    const row = (p) => `<div class="tb-row ${p.every(okOf) ? '' : 'bad'}">${p.map((w, i) => `<div><b>${this._marked(w, p[1 - i])}</b><span>${escapeHtml(w.tr)}</span></div>`).join('')}</div>`;
    this.stage.innerHTML = `
      <div class="mc3d w-full max-w-xl flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="mc3d-medal-scene"><div class="mc3d-medal ${pct === 100 ? 'gold' : pct >= 70 ? 'silver' : ''}" style="--pct:${pct}">
          <div class="mc3d-medal-face"><span class="mc3d-medal-pct">%${pct}</span><span class="mc3d-medal-sub">${right}/${this.total} doğru</span></div></div></div>
        <h3 class="text-2xl font-extrabold text-white font-display">${missed.length ? 'Köprüler geçildi' : 'Hiçbir ikiz sizi kandıramadı'}</h3>
        <p class="text-slate-300 text-sm mb-4 text-center">${this.pairs.length} çiftin ${clean} tanesini hatasız ayırdınız.</p>
        <div class="w-full space-y-2 max-h-72 overflow-y-auto pr-1 mb-5">${[...missed, ...this.pairs.filter(p => p.every(okOf))].map(row).join('')}</div>
        <div class="flex flex-wrap items-center justify-center gap-3">
          ${missed.length ? `<button id="tb-retry" class="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm">Kaçırdıklarımı Tekrar Et (${missed.length})</button>` : ''}
          <button id="tb-new" class="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm">Yeni Tur</button>
          <button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700">Menüye Dön</button>
        </div>
      </div>`;
    const start = (pairs) => { this.destroy(); currentGameInstance = new TwinBridgeGame(pairs); currentGameInstance.init(); };
    if (missed.length) this.$('tb-retry').addEventListener('click', () => start(missed));
    this.$('tb-new').addEventListener('click', () => start(null));
  }

  _cleanup() {
    this.timers.forEach(clearTimeout); this.timers.clear();
    this.listeners.forEach(off => off()); this.listeners = [];
    if (this.scene) { this.scene.dispose(); this.scene = null; }
  }

  destroy() {
    this._save();          // yarıda çıkılırsa da puan yazılır (bir kez)
    this.phase = 'destroyed';
    this._cleanup();
  }
}

// Yalnızca çizer: ready() / cross(i) / fall(i). Arena'nın kâşifini ve biçim araçlarını kullanır.
// Sahne dururken yeniden çizilmez (pil): kareler yalnızca bir hareket sürerken istenir.
class TwinBridgeScene3D extends ArenaScene3D {
  _enemies() { this.kinds = {}; }
  _items() {}
  _pads() { this.pads = []; }

  _path(k, t) { return [k * (1.6 + Math.sin(t * Math.PI) * 0.9), 0.1 - Math.sin(t * Math.PI) * 0.75, 2 - t * 8]; }

  _world() {
    const T = this.T, P = [], PI = Math.PI;
    this.scene.background.set(0x8fb4dd);
    this.scene.fog = new T.Fog(0x8fb4dd, 26, 48);
    const isle = (z, r, sx) => {
      const wob = (g, a) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + a * (Math.sin(q * 5) + 0.7 * Math.sin(q * 11 + p.getY(i) * 3)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.userData.flat = true; return g; };
      P.push([wob(new T.CylinderGeometry(r, r * 1.01, 0.45, 40), 0.012), '#6a9a55', [0, -0.22, z], [sx, 1, 1], null, { ao: 0.15 }],
        [wob(new T.CylinderGeometry(r * 0.99, r * 0.25, r * 1.2, 30, 4), 0.05), '#8a776c', [0, -0.45 - r * 0.6, z], [sx, 1, 1]]);
    };
    const tree = (x, z, s, c, i) => P.push([new T.CylinderGeometry(0.12 * s, 0.2 * s, 1.4 * s, 7), '#7a5638', [x, 0.7 * s, z]],
      ...[[0.95, 0, 2, 0], [0.6, 0.55, 1.7, 0.2], [0.6, -0.5, 1.75, 0.2]].map(([r, dx, y, dz], j) => [this._rock(r * s, i + j * 3, 2, 0.1), c, [x + dx * s, y * s, z + dz * s], 1, null, { ao: 0.5 }]));
    isle(5.6, 4.2, 1.15); isle(-9.5, 4.6, 1.35);
    for (const k of [-1, 1]) {
      for (let i = 0; i <= 12; i++) {       // ip korkuluk
        const [x, y, z] = this._path(k, i / 12);
        for (const s of [-1, 1]) {
          if (i < 12) { const [x2, y2, z2] = this._path(k, (i + 1) / 12); P.push([new T.TubeGeometry(new T.LineCurve3(new T.Vector3(x + s * 0.68, y + 0.75, z), new T.Vector3(x2 + s * 0.68, y2 + 0.75, z2)), 1, 0.035, 5), '#e2cc98']); }
          if (i % 3 === 0) P.push([new T.CylinderGeometry(0.03, 0.03, 0.75, 5), '#e2cc98', [x + s * 0.68, y + 0.38, z]]);
        }
      }
      for (const z of [2.25, -6.3]) {
        for (const s of [-1, 1]) P.push([this._lathe([[0.2, 0], [0.17, 0.1], [0.13, 0.3], [0.13, 1.9], [0.2, 2], [0, 2.15]], 10), '#c4bdab', [k * 1.6 + s * 0.85, 0, z]]);
        P.push([this._box(2.1, 0.24, 0.3, 0.05), '#b3ad9c', [k * 1.6, 2.15, z]]);
      }
      P.push([this._box(0.9, 0.95, 0.05, 0.02), TwinBridgeGame.COLORS[k < 0 ? 0 : 1], [k * 1.6, 1.56, 2.27], 1, null, { ao: 0 }]);
    }
    tree(-3.9, -10.4, 1, '#5f9e54', 1); tree(3.8, -10.6, 1.1, '#e2a24a', 2); tree(1.7, -12, 1, '#4b8a57', 8); tree(-4.2, 5, 0.8, '#74ae58', 3); tree(4.3, 5.2, 0.8, '#4b8a57', 5);
    const lid = new T.CylinderGeometry(0.43, 0.43, 1.3, 16, 1, false, 0, PI); lid.rotateZ(PI / 2);
    P.push([this._box(1.3, 0.7, 0.85, 0.08), '#9a5f2e', [0, 0.35, -9.3]], [lid, '#b27238', [0, 0.7, -9.3]], [this._box(0.24, 0.34, 0.1, 0.03), '#f0be55', [0, 0.62, -8.86]]);
    const mat = this._keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide }));
    const land = new T.Mesh(this._merge(P), mat);
    land.castShadow = land.receiveShadow = true;
    const C = [], r = this._rng(5);          // bulut denizi
    for (let i = 0; i < 30; i++) { const x = (r() - 0.5) * 40, z = -20 + r() * 28, y = -8 - r() * 4; for (let k = 0; k < 3; k++) C.push([this._rock(1.3 + r() * 1.2, i * 3 + k, 1, 0.05), '#e4ecfa', [x + k * 1.5 - 1.5, y + (k === 1 ? 0.5 : 0), z], [1.3, 0.6, 1], null, { ao: 0.25 }]); }
    this.scene.add(land, new T.Mesh(this._merge(C), mat));
    this.clouds = [];
    this.planks = this._inst(this._merge([[this._box(1.35, 0.12, 0.5, 0.03), '#a9763f', [0, 0, 0]]]), mat, 26, true);
    this.planks.receiveShadow = true;
  }

  ready() { this.act = null; this.cam = 0; this._wake(this.game.reducedMotion || this.drawn ? 0 : 0.5); this.drawn = true; }
  cross(i) { this._play('cross', i, 1.75); }
  fall(i) { this._play('fall', i, 1.05); }
  _play(type, i, dur) {
    this.act = { type, k: i ? 1 : -1, dur, t: this.game.reducedMotion ? dur : 0 };
    this._wake(dur + (type === 'cross' ? 0.6 : 0.2));
  }

  _wake(sec) {
    this.until = performance.now() + sec * 1000;
    if (this.raf) return;
    this.last = performance.now();
    const loop = (now) => {
      this.raf = 0;
      if (this.gone) return;
      const raw = Math.max(0, (now - this.last) / 1000);
      this.last = now;
      this.render(Math.min(0.05, raw), raw);
      if (now < this.until || (this.act && this.act.t < this.act.dur)) this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  render(dt, raw = dt) {
    const still = this.game.reducedMotion, a = this.act, h = this.hero;
    this.t += dt;
    let x = 0, y = 0, z = 4.3, face = Math.PI, run = 0, drop = 0;
    if (a) {
      a.t = Math.min(a.dur, a.t + dt);
      const u = a.t / a.dur, on = (v) => {        // 0-0,2 kapıya, 0,2-0,85 köprüde, sonra karşı ada
        if (v < 0.2) { const s = v / 0.2; return [a.k * 1.6 * s, 0, 4.3 - s * 2.1]; }
        if (v < 0.85) return this._path(a.k, (v - 0.2) / 0.65);
        const s = (v - 0.85) / 0.15; return [a.k * (1.6 - s * 0.4), 0, -6 - s * 1.6];
      };
      const v = a.type === 'cross' ? u : u < 0.5 ? u / 0.5 * 0.4 : 0.4 * (1 - (u - 0.5) / 0.5);
      [x, y, z] = on(v);
      const back = a.type === 'fall' && u >= 0.5, n = on(Math.min(1, v + 0.02));
      face = Math.atan2(n[0] - x, n[2] - z);
      run = u < 1 ? 1 : 0;
      if (a.type === 'fall') { drop = Math.max(0, u - 0.42) * a.dur; if (back) y += still ? 0 : Math.sin((u - 0.5) * 2 * Math.PI) * 0.7; }
      if (u === 1) { face = a.type === 'cross' ? 0 : Math.PI; if (a.type === 'cross' && !a.done) { a.done = true; this.burst(x, z, '#fde68a', 34, 5); } }
    }
    h.position.set(x, y, z);
    this.bodyG.rotation.y = face; this.gun.rotation.y = face;
    const st = Math.sin(this.t * 13) * run;
    this.legs[0].rotation.x = st * 0.8; this.legs[1].rotation.x = -st * 0.8;
    this.bodyG.position.y = still ? 0 : Math.abs(Math.cos(this.t * 13)) * 0.07 * run;
    this.cape.rotation.x = 0.4 * run; this.scarf.rotation.x = -0.3 * run;
    this.shield.visible = false; this.mark.visible = false;
    for (let b = 0; b < 2; b++) for (let i = 0; i < 13; i++) {
      const k = b ? 1 : -1, [px, py, pz] = this._path(k, i / 12), gone = drop && a.k === k && i >= 4 && i <= 7 ? drop : 0;
      this._set(this.planks, b * 13 + i, px, py - gone * gone * 14, pz, (i * 13 % 5 - 2) * 0.02, 1, 1, i % 2 ? 1 : 0.84, 1, gone * 2.5);
    }
    this._flush(this.planks, 26);
    const P = this.p;
    for (let i = 0; i < this.N; i++) {
      const j = i * 3;
      if (P.life[i] <= 0) { P.pos[j + 1] = -99; continue; }
      P.life[i] -= dt; P.vel[j + 1] -= 13 * dt;
      for (let c = 0; c < 3; c++) P.pos[j + c] += P.vel[j + c] * dt;
    }
    this.pts.geometry.attributes.position.needsUpdate = this.pts.geometry.attributes.color.needsUpdate = true;
    if (this.blobs) { this._set(this.blobs, 0, x, y + 0.03, z, 0, 0.5, 1); this._flush(this.blobs, 1); }
    const want = a && a.type === 'cross' && !still ? Math.max(0, 4.3 - z) * 0.35 : 0, cam = this.camera;
    this.cam = (this.cam || 0) + (want - (this.cam || 0)) * Math.min(1, dt * 5);
    cam.position.set(0, this.camY - this.cam * 0.25, this.camZ - this.cam); cam.lookAt(0, -0.3, -2.4 - this.cam * 0.6); cam.updateMatrixWorld();
    this.sun.position.set(-8, 15, 5); this.sun.target.position.set(0, 0, -2);
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, cam);
    if (!this.low && dt > 0 && raw < 0.25 && ++this.warm > 20) {
      this.frames.push(raw);
      if (this.frames.length === 40) { const avg = this.frames.reduce((s, f) => s + f, 0) / 40; this.frames = []; if (avg > 0.03) this.goLow(); }
    }
  }

  resize(w, h) {
    if (w === this.W && h === this.H && !this.low) return;
    super.resize(w, h);
    this.canvas.style.height = '100%';
    const f = Math.max(1, 1.02 / (w / h));      // dar ve uzun alanda iki köprü de sığsın
    this.camY = 7.6 * f; this.camZ = -2.4 + 16.2 * f;
    this.camera.updateProjectionMatrix();
    this._wake(0);
  }

  dispose() { this.gone = true; cancelAnimationFrame(this.raf); super.dispose(); }
}

GAMES['twin-bridge'] = TwinBridgeGame;

// ============================================================================
// MODÜL: KELİME ÇARKI (word-wheel) — harf çarkından kelime kurma; ipucu her zaman Türkçe anlamdır
// ============================================================================
// Bulmaca üretici (saf): çarkın harfleri havuzdaki herhangi bir 6-7 harfli kelimeden gelir, SORULAN kelimeler
// kullanıcının gördüğü kelimelerdir; yetmezse seviyesine kadar olan yeniler (günlük hedefi aşmadan) eklenir.
const WheelMaker = {
  MAX_W: 8, MAX_H: 6, WORDS: 5, MIN: 3, NEW_PER_PUZZLE: 2, TRIES: 160,

  counts(s) { const c = {}; for (const x of s) c[x] = (c[x] || 0) + 1; return c; },
  fits(need, have) { for (const x in need) if (!(have[x] >= need[x])) return false; return true; },

  // Çapraz bulmaca yerleşimi: her yeni kelime en az bir harften kesişir, yan yana değen harf anlamsız kelime oluşturmaz
  layout(words) {
    const grid = new Map(), slots = [], key = (x, y) => x + ',' + y;
    const box = (extra = []) => { const xs = [], ys = []; [...grid.values(), ...extra].forEach(c => { xs.push(c.x); ys.push(c.y); }); return { x0: Math.min(...xs), y0: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 }; };
    const put = (it, x, y, across) => {
      const cells = [...it.en].map((ch, i) => { const cx = across ? x + i : x, cy = across ? y : y + i, k = key(cx, cy); if (!grid.has(k)) grid.set(k, { ch, x: cx, y: cy, dirs: [] }); const c = grid.get(k); c.dirs.push(across); return c; });
      slots.push({ ...it, across, cells });
    };
    put(words[0], 0, 0, true);
    for (const it of words.slice(1)) {
      let best = null;
      for (const c of [...grid.values()]) for (let i = 0; i < it.en.length; i++) {
        if (it.en[i] !== c.ch || c.dirs.length > 1) continue;
        const across = !c.dirs[0], dx = across ? 1 : 0, dy = across ? 0 : 1, x = c.x - dx * i, y = c.y - dy * i, n = it.en.length;
        if (grid.has(key(x - dx, y - dy)) || grid.has(key(x + dx * n, y + dy * n))) continue;
        let ok = true, cross = 0;
        const extra = [];
        for (let j = 0; j < n && ok; j++) {
          const cx = x + dx * j, cy = y + dy * j, g = grid.get(key(cx, cy));
          if (g) { if (g.ch !== it.en[j] || g.dirs.includes(across)) ok = false; else cross++; }
          else if (grid.has(key(cx + dy, cy + dx)) || grid.has(key(cx - dy, cy - dx))) ok = false;
          extra.push({ x: cx, y: cy });
        }
        if (!ok) continue;
        const b = box(extra);
        if (b.w > this.MAX_W || b.h > this.MAX_H) continue;
        const cost = b.w * b.h + b.h * 3 - cross * 8 + Math.random();
        if (!best || cost < best.cost) best = { cost, x, y, across };
      }
      if (best) put(it, best.x, best.y, best.across);
    }
    const b = box();
    grid.forEach(c => { c.x -= b.x0; c.y -= b.y0; });
    return { slots, cells: [...grid.values()], w: b.w, h: b.h };
  },

  // used: bu oturumda sorulmuş kelimeler (anahtar). null: bu havuzdan bulmaca kurulamıyor
  make(words, used = new Set()) {
    const filtered = WordStore.useOnlyStudyList || WordStore.useOnlyDifficult, level = LevelFocus.level || 1;
    const all = uniqueWords(words).map(w => ({ w, en: normEn(w.en) })).filter(x => /^[a-z]{3,7}$/.test(x.en) && String(x.w.tr || '').trim());
    all.forEach(x => {
      const p = WordProgress.get(x.w);
      x.c = this.counts(x.en); x.seen = !!(p && p.seen);
      x.need = WordProgress.isDue(p) || (x.w.wrongCount || 0) > 0 ? 1 : 0;
    });
    const room = filtered ? Infinity : Math.min(this.NEW_PER_PUZZLE, DailyGoal.left());
    const ask = all.filter(x => !used.has(x.en) && (x.seen || (room > 0 && (filtered || (Number(x.w.ydsLevel) || 1) <= level))));
    // Çarkın harfleri: filtre açıkken bile bütün kelimelerden (harf kaynağı; sorulmaz)
    const seeds = shuffleArray(uniqueWords(WordStore.getAllWords()).map(w => normEn(w.en)).filter(k => /^[a-z]{6,7}$/.test(k)));
    let best = null;
    for (let i = 0; i < Math.min(seeds.length, this.TRIES * 8) && !(i >= this.TRIES && best); i++) {
      const have = this.counts(seeds[i]), can = ask.filter(x => this.fits(x.c, have));
      if (can.length < this.MIN) continue;
      const rank = shuffleArray(can).sort((a, b) => (b.seen - a.seen) || (b.need - a.need));
      let fresh = 0;
      const pick = [];
      for (const x of rank) { if (pick.length >= this.WORDS + 1) break; if (!x.seen && ++fresh > room) continue; pick.push(x); }
      if (pick.length < this.MIN) continue;
      const l = this.layout(pick.sort((a, b) => b.en.length - a.en.length));
      while (l.slots.length > this.WORDS) { const t = this.layout(l.slots.slice(0, this.WORDS).map(({ w, en, seen, need }) => ({ w, en, seen, need }))); Object.assign(l, t); if (t.slots.length <= this.WORDS) break; }
      if (l.slots.length < this.MIN) continue;
      const score = l.slots.length * 10 + l.slots.filter(s => s.seen).length * 4 + l.slots.filter(s => s.need).length * 3 - l.h * 0.5;
      if (!best || score > best.score) best = { ...l, letters: shuffleArray([...seeds[i]]), score };
    }
    return best;
  }
};

// Kurallar: açık olan ipucunun kelimesini kurmak 'recall' (yeni kelimede 'self'); harf ipucuyla ya da başka ipucu açıkken bulunan
// kelime 'practice'. Yanlış dizilen harfler hata SAYILMAZ; yalnızca "Göster" recordMistake yazar. Süre yoktur.
class WordWheelGame {
  static PUZZLES = 3;

  constructor() {
    this.words = uniqueWords(WordStore.getWords());
    this.byEn = new Map(uniqueWords(WordStore.getAllWords()).map(w => [normEn(w.en), w]));
    this.used = new Set();
    this.round = 0;
    this.score = 0;
    this.found = []; this.missed = [];
    this.path = []; this.tap = false;
    this.phase = 'loading';
    this.scene = null; this.saved = false;
    this.timers = new Set(); this.listeners = [];
    this.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  get stage() { return document.getElementById('game-stage'); }
  $(id) { return document.getElementById(id); }
  on(t, type, fn) { t.addEventListener(type, fn); this.listeners.push(() => t.removeEventListener(type, fn)); }
  _later(fn, ms) { const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms); this.timers.add(id); }

  init() {
    setGameHeader('Kelime Çarkı', 'Türkçe anlama bakın, harfleri birleştirip İngilizcesini kurun');
    updateGameScore(0);
    SentenceBank.load();
    this.p = WheelMaker.make(this.words, this.used);
    if (!this.p) { this._empty(); return; }
    this.stage.innerHTML = `
      <div id="ww" class="mc3d ww ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="tb-top"><span id="ww-count"></span><div class="tb-bar"><i id="ww-bar"></i></div></div>
        <div id="ww-clue" class="tb-ask" aria-live="polite"></div>
        <div id="ww-play" class="ww-play">
          <div id="ww-board" class="ww-board"></div>
          <p id="ww-note" class="ww-note" aria-live="polite"></p>
          <div id="ww-wheel" class="ww-wheel">
            <svg id="ww-line" class="ww-line" aria-hidden="true"><polyline fill="none" stroke="#f59e0b" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <div id="ww-letters"></div>
            <button type="button" id="ww-word" class="ww-word" aria-label="Kelimeyi onayla"></button>
          </div>
          <button type="button" class="ww-tool" id="ww-shuffle" data-at="tl"><i data-lucide="shuffle"></i>Karıştır</button>
          <button type="button" class="ww-tool" id="ww-hint" data-at="tr"><i data-lucide="lightbulb"></i>Harf aç</button>
          <button type="button" class="ww-tool" id="ww-sentence" data-at="bl"><i data-lucide="message-square-text"></i>Cümle</button>
          <button type="button" class="ww-tool" id="ww-show" data-at="br"><i data-lucide="eye"></i>Göster</button>
        </div>
        <div id="ww-over" class="tb-over hidden"></div>
      </div>`;
    if (window.lucide) window.lucide.createIcons();
    this._bind();
    this._puzzle();
    NightCourierGame.loadThree().then(T => {
      if (!T || this.phase === 'destroyed' || this.phase === 'done') return;
      try {
        this.scene = new WordWheelScene3D(T, this.$('ww-play'), this);
        this.$('ww').classList.add('gl');
        this._layout();
        this.scene.regrow(this.found.length);
      } catch (e) { console.warn('3D çark açılamadı:', e); this.sceneLost(); }
    });
  }

  _empty() {
    this.phase = 'empty';
    const filtered = WordStore.useOnlyStudyList || WordStore.useOnlyDifficult;
    this.stage.innerHTML = `<div class="text-center p-6 max-w-md"><p class="text-white font-bold text-lg mb-2">Bu kelimelerle bulmaca kurulamadı</p>
      <p class="text-slate-300 text-sm mb-5">${filtered ? 'Özel / Zorlu filtresindeki kelimeler ortak harflerle kesişmiyor. Filtreyi kapatıp yeniden deneyin.'
        : 'Çark, daha önce gördüğünüz kısa kelimeleri sorar. Birkaç ders yaptıktan sonra buraya gelebilirsiniz.'}</p>
      ${filtered ? '' : '<button id="ww-lesson" class="mc3d-continue ok mr-2">Derse başla</button>'}
      <button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-sm border border-slate-700">Menüye Dön</button></div>`;
    const go = document.getElementById('ww-lesson');
    if (go) go.addEventListener('click', () => launchGame('step-by-step-lessons', { lesson: true }));
  }

  _bind() {
    this.on(window, 'keydown', (e) => this._onKey(e));
    this.on(window, 'resize', () => this._layout());
    const wheel = this.$('ww-wheel');
    const at = (e) => {
      const r = wheel.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      return this.spots.findIndex(s => Math.hypot(s.x - x, s.y - y) < this.coin * 0.62);
    };
    this.on(wheel, 'pointerdown', (e) => {
      if (this.phase !== 'play') return;
      const i = at(e);
      if (i < 0) return;
      e.preventDefault();
      try { wheel.setPointerCapture(e.pointerId); } catch (err) { /* yoksay */ }
      this.pid = e.pointerId; this.dragging = false;
      if (!this.tap) this.path = [i];
      else if (this.path[this.path.length - 1] === i) this.path.pop();      // aynı harfe yeniden dokunmak geri alır
      else if (!this.path.includes(i)) this.path.push(i);
      this._path();
    });
    this.on(wheel, 'pointermove', (e) => {
      if (this.pid !== e.pointerId || !this.path.length) return;
      const i = at(e), n = this.path.length;
      if (i < 0 || i === this.path[n - 1]) return;
      if (i === this.path[n - 2]) this.path.pop();
      else if (!this.path.includes(i)) this.path.push(i);
      else return;
      this.dragging = true;
      this._path();
    });
    const up = (e, ok) => {
      if (this.pid !== e.pointerId) return;
      this.pid = null;
      if (!ok) { this._clear(); return; }
      if (this.dragging) this._submit(); else { this.tap = this.path.length > 0; this._path(); }
    };
    this.on(wheel, 'pointerup', (e) => up(e, true));
    this.on(wheel, 'pointercancel', (e) => up(e, false));
    this.$('ww-word').addEventListener('click', () => { if (this.tap) this._submit(); });
    this.$('ww-note').addEventListener('click', () => this._note(''));
    this.$('ww-shuffle').addEventListener('click', () => { if (this.phase !== 'play') return; this._clear(); this.p.letters = shuffleArray(this.p.letters); AudioService.playSfx('click'); this._layout(); });
    this.$('ww-hint').addEventListener('click', () => this._hint());
    this.$('ww-sentence').addEventListener('click', () => this._sentence());
    this.$('ww-show').addEventListener('click', () => this._show());
    this.$('ww-board').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cell]');
      if (!b || this.phase !== 'play') return;
      const c = this.p.cells[Number(b.dataset.cell)], own = this.p.slots.filter(s => !s.done && s.cells.includes(c));
      if (own.length) this._select(own[(own.indexOf(this.slot) + 1) % own.length]);     // kesişimde ikinci dokunuş öbür kelimeye geçer
    });
  }

  _onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter' || e.key === ' ') {
      const go = this.$('ww-continue');
      if (e.repeat || (!go && !this.path.length)) return;
      e.preventDefault();
      if (go) go.click(); else this._submit();
      return;
    }
    if (this.phase !== 'play') return;
    if (e.key === 'Backspace') { e.preventDefault(); this.path.pop(); this.tap = this.path.length > 0; this._path(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const open = this.p.slots.filter(s => !s.done), n = open.length;
      e.preventDefault();
      this._select(open[(open.indexOf(this.slot) + (e.key === 'ArrowDown' ? 1 : n - 1)) % n]);
      return;
    }
    const ch = e.key.length === 1 ? (e.key === 'ı' || e.key === 'İ' ? 'i' : e.key.toLowerCase()) : '';
    const i = e.repeat || !ch ? -1 : this.p.letters.findIndex((l, j) => l === ch && !this.path.includes(j));
    if (i >= 0) { this.path.push(i); this.tap = true; this._path(); }
  }

  // --- Bölüm ----------------------------------------------------------------
  _puzzle() {
    this.phase = 'play';
    this.bonus = new Set();
    this.path = []; this.tap = false;
    this.p.cells.forEach(c => { c.open = false; });
    // Hiç görülmemiş kelimenin ilk harfi açık gelir
    this.p.slots.forEach(s => { this.used.add(s.en); s.done = false; s.hinted = false; if (!s.seen) s.cells[0].open = true; });
    this.$('ww-board').innerHTML = this.p.cells.map((c, i) => `<button type="button" class="ww-cell" data-cell="${i}" tabindex="-1"></button>`).join('');
    this._note('Harfleri parmağınızla birleştirin ya da tek tek dokunun');
    this.slot = this.p.slots.find(s => s.seen) || this.p.slots[0];
    this._layout();
    this._select(this.slot);
  }

  _layout() {
    const wrap = this.$('ww'), play = this.$('ww-play');
    if (!wrap || !play || !this.p) return;
    const top = wrap.getBoundingClientRect().top + window.scrollY;
    wrap.style.height = Math.max(470, Math.min(780, window.innerHeight - Math.min(top, 170) - 14)) + 'px';
    const W = play.clientWidth, H = play.clientHeight, D = Math.round(Math.min(280, W * 0.64, H * 0.5)), R = D / 2;
    const room = H - D - 40, size = Math.floor(Math.min(48, (W - 16) / this.p.w, room / this.p.h));
    const bx = (W - size * this.p.w) / 2, by = 6 + (room - size * this.p.h) / 2;
    this.$('ww-board').querySelectorAll('.ww-cell').forEach((b, i) => {
      const c = this.p.cells[i];
      Object.assign(b.style, { left: bx + c.x * size + 'px', top: by + c.y * size + 'px', width: size - 3 + 'px', height: size - 3 + 'px', fontSize: size * 0.58 + 'px' });
    });
    const wx = (W - D) / 2, wy = H - D - 8, n = this.p.letters.length;
    Object.assign(this.$('ww-wheel').style, { left: wx + 'px', top: wy + 'px', width: D + 'px', height: D + 'px' });
    this.$('ww-note').style.bottom = D + 12 + 'px';      // uzun yazı yukarı büyür, çarkın harflerini kapatmaz
    this.coin = Math.min(58, D * 0.245);
    this.spots = this.p.letters.map((_, i) => { const a = -Math.PI / 2 + i / n * Math.PI * 2; return { x: R + Math.cos(a) * R * 0.7, y: R + Math.sin(a) * R * 0.7 }; });
    this.$('ww-letters').innerHTML = this.p.letters.map((l, i) => `<span class="ww-letter" style="left:${this.spots[i].x}px;top:${this.spots[i].y}px;width:${this.coin}px;height:${this.coin}px;font-size:${this.coin * 0.56}px">${l.toUpperCase()}</span>`).join('');
    const side = Math.max(4, (wx - 62) / 2);
    document.querySelectorAll('.ww-tool').forEach(b => {
      const at = b.dataset.at;
      b.style.top = (at[0] === 't' ? wy : wy + D - 58) + 'px';
      b.style.left = (at[1] === 'l' ? side : W - side - 62) + 'px';
    });
    this.geo = { W, H, D, size, wheel: { x: wx + R, y: wy + R, r: R }, cells: this.p.cells.map(c => ({ x: bx + (c.x + 0.5) * size - 1.5, y: by + (c.y + 0.5) * size - 1.5 })), coins: this.spots.map(s => ({ x: wx + s.x, y: wy + s.y })) };
    if (this.scene) this.scene.place(this.geo);
    this._cells(); this._path();
  }

  _cells() {
    this.$('ww-board').querySelectorAll('.ww-cell').forEach((b, i) => {
      const c = this.p.cells[i], on = !!this.slot && !this.slot.done && this.slot.cells.includes(c);
      b.classList.toggle('open', c.open);
      b.classList.toggle('on', on);
      b.textContent = c.open ? c.ch.toUpperCase() : '';
    });
    if (this.scene) this.scene.wake();
  }

  _select(s) {
    this.slot = s;
    const done = this.p.slots.filter(x => x.done).length;
    this.$('ww-count').innerHTML = `Bölüm <b>${this.round + 1}</b> / ${WordWheelGame.PUZZLES}`;
    this.$('ww-bar').style.width = `${(this.round + done / this.p.slots.length) / WordWheelGame.PUZZLES * 100}%`;
    this.$('ww-clue').innerHTML = `<p class="tb-mean">${escapeHtml(askTr(s.w))}</p><p class="tb-hint">${s.en.length} harf${s.seen ? '' : ' · yeni kelime, ilk harfi açık'}</p>`;
    this._cells();
  }

  _note(html) { this.$('ww-note').innerHTML = html; }

  _path() {
    const on = this.path.map(i => this.spots[i]);
    this.$('ww-line').querySelector('polyline').setAttribute('points', on.map(s => `${s.x},${s.y}`).join(' '));
    this.$('ww-letters').querySelectorAll('.ww-letter').forEach((el, i) => el.classList.toggle('on', this.path.includes(i)));
    const w = this.$('ww-word');
    w.textContent = this.path.map(i => this.p.letters[i].toUpperCase()).join('') + (this.tap && this.path.length > 2 ? ' ✓' : '');
    w.classList.toggle('ready', this.tap && this.path.length > 2);
    if (this.scene) this.scene.wake();
  }
  _clear() { this.path = []; this.tap = false; this._path(); }

  _submit() {
    const word = this.path.map(i => this.p.letters[i]).join('');
    this._clear();
    if (this.phase !== 'play' || word.length < 3) return;
    const same = this.p.slots.find(s => s.en === word);
    if (same && !same.done) { this._fill(same, same === this.slot ? 'found' : 'other'); return; }
    const w = this.byEn.get(word);
    if (same) this._note(`<b>${escapeHtml(word)}</b> zaten bulundu`);
    else if (w && !this.bonus.has(word)) {
      this.bonus.add(word);
      this.score += 5; updateGameScore(this.score);
      AudioService.playSfx('pop');
      this._note(`Bonus: <b>${escapeHtml(w.en)}</b> = ${escapeHtml(w.tr)}`);
    } else {
      this._note(w ? `<b>${escapeHtml(word)}</b> bonusunu aldınız` : `<b>${escapeHtml(word)}</b> kelime listenizde yok, başka bir dizilim deneyin`);
      const el = this.$('ww-wheel');
      if (!this.reducedMotion) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
    }
  }

  // how: found (açık ipucunun kelimesi) / other (başka kelime ya da harfleri kesişimlerden dolan) / shown (Göster)
  _fill(s, how) {
    s.done = true;
    const fresh = s.cells.filter(c => !c.open);
    s.cells.forEach(c => { c.open = true; });
    if (how === 'shown') {
      WordStore.recordMistake(s.w.id, 'word-wheel');
      this.missed.push(s.w);
      AudioService.playSfx('wrong');
    } else {
      const clean = how === 'found' && !s.hinted;
      WordStore.recordSuccess(s.w.id, 'word-wheel', !clean ? 'practice' : s.seen ? undefined : 'self');
      this.score += clean ? 10 + s.en.length * 2 : 5;
      updateGameScore(this.score);
      this.found.push(s.w);
      AudioService.playSfx('correct');
      this._note(`✓ <b>${escapeHtml(s.w.en)}</b> = ${escapeHtml(s.w.tr)}`);
      if (this.scene) this.scene.regrow(this.found.length);
    }
    if (this.scene) this.scene.flip(fresh.map(c => this.p.cells.indexOf(c)));
    // Harflerinin hepsi kesişimlerden açılan kelime de tamamdır
    this.p.slots.filter(x => !x.done && x.cells.every(c => c.open)).forEach(x => this._fill(x, 'other'));
    if (how !== 'shown') this._advance();
  }

  _advance() {
    if (this.phase !== 'play') return;
    const open = this.p.slots.filter(s => !s.done);
    if (open.length) { this._select(this.slot.done ? open.sort((a, b) => b.cells.filter(c => c.open).length - a.cells.filter(c => c.open).length)[0] : this.slot); return; }
    this.phase = 'wait';
    this._cells();
    this.$('ww-bar').style.width = `${(this.round + 1) / WordWheelGame.PUZZLES * 100}%`;
    this._later(() => this._chapter(), this.reducedMotion ? 300 : 1300);
  }

  _hint() {
    if (this.phase !== 'play') return;
    const c = this.slot.cells.find(x => !x.open);
    if (!c) return;
    c.open = true;
    this.slot.hinted = true;
    AudioService.playSfx('click');
    if (this.scene) this.scene.flip([this.p.cells.indexOf(c)]);
    const full = this.p.slots.filter(x => !x.done && x.cells.every(y => y.open));
    if (full.length) full.forEach(x => { if (!x.done) this._fill(x, 'other'); }); else this._cells();
  }

  _sentence() {
    if (this.phase !== 'play') return;
    const s = SentenceBank.get(this.slot.w);
    this._note(s ? escapeHtml(s.text).replace('_', '<b>____</b>') : 'Bu kelimenin örnek cümlesi yok');
  }

  _show() {
    if (this.phase !== 'play') return;
    const s = this.slot;
    this.phase = 'explain';
    this._clear();
    this._fill(s, 'shown');
    this._cells();
    this._over(`<h3 class="tb-title">Cevap buydu</h3><div class="tb-pair one">${this._wordHtml(s.w, true)}</div>`, () => { this.phase = 'play'; this._note(''); this._advance(); });
  }

  _wordHtml(w, sentence) {
    const s = sentence && SentenceBank.get(w);
    const [x, y = ''] = s ? s.text.split('_') : [''];
    return `<div class="tb-side"><div class="tb-word"><b>${escapeHtml(w.en)}</b><button type="button" class="tb-say" data-say="${escapeHtml(w.en)}" aria-label="${escapeHtml(w.en)} dinle"><i data-lucide="volume-2" class="w-4 h-4"></i></button></div>
      <p class="tb-tr">${escapeHtml(w.tr)}</p>${s ? `<p class="tb-sent">${escapeHtml(x)}<b>${escapeHtml(FillBlanksGame.prototype._cased(s.answer, x))}</b>${escapeHtml(y)}</p>` : ''}</div>`;
  }

  _over(html, then) {
    const o = this.$('ww-over');
    o.innerHTML = `<div class="tb-card">${html}<button type="button" id="ww-continue" class="mc3d-continue ok">Devam <span>Enter ↵</span></button></div>`;
    o.classList.remove('hidden');
    o.scrollTop = 0;
    if (window.lucide) window.lucide.createIcons();
    o.querySelectorAll('[data-say]').forEach(b => b.addEventListener('click', () => AudioService.speak(b.dataset.say)));
    this.$('ww-continue').addEventListener('click', () => { o.classList.add('hidden'); o.innerHTML = ''; then(); }, { once: true });
  }

  _chapter() {
    this.phase = 'chapter';
    this._over(`<h3 class="tb-title">Bölüm ${this.round + 1} tamam</h3><div class="tb-pair ww-list">${this.p.slots.map(s => this._wordHtml(s.w)).join('')}</div>`, () => {
      this.round++;
      const next = this.round < WordWheelGame.PUZZLES ? WheelMaker.make(this.words, this.used) : null;
      if (!next) { this._finish(); return; }
      this.p = next;
      this._puzzle();
    });
  }

  // 3D açılamazsa / telefon belleği geri alırsa düz tahta ve düğmelerle oyun sürer
  sceneLost() {
    if (this.scene) { const s = this.scene; this.scene = null; s.dispose(); }
    const el = this.$('ww');
    if (el) { el.classList.remove('gl'); el.querySelectorAll('canvas').forEach(c => c.remove()); }
  }

  _save() {
    if (this.saved || !(this.found.length + this.missed.length)) return;
    this.saved = true;
    try { if (AuthStore && AuthStore.user && AuthStore.user.id) AuthStore.recordStatToBackend('word-wheel', this.score, []); } catch (e) { /* yoksay */ }
  }

  _finish() {
    this.phase = 'done';
    this._save();
    this._cleanup();
    WordProgress.flush();
    AudioService.playSfx(this.missed.length ? 'pop' : 'win');
    const n = this.found.length, total = n + this.missed.length, pct = Math.round(n / total * 100);
    const row = (w, bad) => `<div class="tb-row one ${bad ? 'bad' : ''}"><div><b>${escapeHtml(w.en)}</b><span>${escapeHtml(w.tr)}</span></div></div>`;
    this.stage.innerHTML = `
      <div class="mc3d w-full max-w-xl flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="mc3d-medal-scene"><div class="mc3d-medal ${pct === 100 ? 'gold' : pct >= 70 ? 'silver' : ''}" style="--pct:${pct}">
          <div class="mc3d-medal-face"><span class="mc3d-medal-pct">${n}</span><span class="mc3d-medal-sub">kelime kurdunuz</span></div></div></div>
        <h3 class="text-2xl font-extrabold text-white font-display mb-1">${this.missed.length ? 'Tur bitti' : 'Bütün kelimeleri siz kurdunuz'}</h3>
        <p class="text-slate-300 text-sm mb-4">Puanınız <b>${this.score}</b>${this.missed.length ? ` · ${this.missed.length} kelimenin cevabına baktınız` : ''}</p>
        <div class="w-full space-y-2 max-h-72 overflow-y-auto pr-1 mb-5">${this.missed.map(w => row(w, true)).join('')}${this.found.map(w => row(w)).join('')}</div>
        <div class="flex flex-wrap items-center justify-center gap-3">
          ${this.missed.length ? `<button id="ww-retry" class="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm">Kaçırdıklarımı Çalış (${this.missed.length})</button>` : ''}
          <button id="ww-new" class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm">Yeni Tur</button>
          <button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700">Menüye Dön</button>
        </div>
      </div>`;
    const go = (game) => { this.destroy(); currentGameInstance = game; game.init(); };
    if (this.missed.length) this.$('ww-retry').addEventListener('click', () => go(new ReviewCenterGame(this.missed)));
    this.$('ww-new').addEventListener('click', () => go(new WordWheelGame()));
  }

  _cleanup() {
    this.timers.forEach(clearTimeout); this.timers.clear();
    this.listeners.forEach(off => off()); this.listeners = [];
    if (this.scene) { this.scene.dispose(); this.scene = null; }
  }

  destroy() {
    this._save();
    this.phase = 'destroyed';
    this._cleanup();
  }
}

// Yalnızca çizer. z=0 düzlemi ekran pikseliyle birebir çakışır (40 px = 1 birim): harfler HTML'de net kalır, taşlar ve çark arkada
// 3D durur. Bulunan her kelime bahçeye bir ağaç ya da çiçek diker. Kareler yalnızca hareket sürerken istenir (TwinBridgeScene3D._wake).
class WordWheelScene3D extends TwinBridgeScene3D {
  static PX = 40;
  static PLANTS = 18;
  _hero() { this.hero = new this.T.Group(); }

  _world() {
    const T = this.T, sc = this.scene, r = this._rng(77), PI = Math.PI;
    sc.background.set(0x9cc6ea);
    this.clouds = [];
    const mat = this.mat = this._keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    const add = (parts, parent = sc) => { const m = new T.Mesh(this._merge(parts), mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    // Bahçe: çarkın üst kenarına göre konur (place)
    this.land = new T.Group(); sc.add(this.land);
    const S = (rad) => new T.SphereGeometry(rad, 40, 20);
    add([[S(1), '#a9cf9a', [-7, -3.2, -13], [11, 4.6, 3], null, { ao: 0.1 }], [S(1), '#94c088', [8, -3.6, -11], [11, 4.4, 3], null, { ao: 0.1 }],
      [S(1), '#7fb56c', [-6, -4.6, -6.5], [10, 4.9, 2.6], null, { ao: 0.1 }], [S(1), '#74ac62', [6.5, -4.9, -5], [10.5, 4.8, 2.6], null, { ao: 0.1 }],
      [new T.PlaneGeometry(60, 30), '#6aa257', [0, -16.4, -3.4], 1, null, { ao: 0 }]], this.land);
    const C = [];
    for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * 26, y = 3 + r() * 6; for (let k = 0; k < 3; k++) C.push([this._rock(0.8 + r() * 0.5, i * 3 + k, 2, 0.04), '#f4f8ff', [x + k - 1, y + (k === 1 ? 0.35 : 0), -15], [1.2, 0.6, 0.6], null, { ao: 0.15 }]); }
    add(C, this.land).castShadow = false;
    this.plants = Array.from({ length: WordWheelScene3D.PLANTS }, (_, i) => {
      const parts = i % 3 === 0
        ? [[new T.CylinderGeometry(0.07, 0.11, 0.7, 7), '#7a5638', [0, 0.35, 0]], [this._rock(0.5, i, 2, 0.09), ['#5f9e54', '#e2a24a', '#d97b8c'][i / 3 % 3], [0, 1, 0], 1, null, { ao: 0.45 }], [this._rock(0.32, i + 5, 2, 0.09), ['#6fae60', '#ecb45e', '#e58c9c'][i / 3 % 3], [0.32, 0.8, 0.12], 1, null, { ao: 0.4 }]]
        : [[new T.CylinderGeometry(0.025, 0.03, 0.42, 5), '#4b8a57', [0, 0.21, 0]], ...[0, 1, 2, 3, 4].map(k => [S(0.095), ['#f472b6', '#fbbf24', '#f8fafc', '#a78bfa'][i % 4], [Math.cos(k * PI * 0.4) * 0.12, 0.46 + Math.sin(k * PI * 0.4) * 0.12, 0], [1, 1, 0.5], null, { ao: 0 }]), [S(0.075), '#f59e0b', [0, 0.46, 0.05], 1, null, { ao: 0 }]];
      const m = add(parts, this.land);
      m.scale.setScalar(0); m.userData = { now: 0, want: 0, size: i % 3 ? 1.25 : 1.05 };
      return m;
    });
    // Çark: yüzü kameraya dönük kalın ahşap disk, altın kenar
    const face = (g) => { g.rotateX(PI / 2); return g; };
    this.wheel = add([[face(new T.CylinderGeometry(1.04, 1.1, 0.2, 64)), '#8a5a2e', [0, 0, -0.14], 1, null, { ao: 0.3 }], [face(new T.CylinderGeometry(0.98, 0.98, 0.06, 64)), '#e9d3a4', [0, 0, -0.03], 1, null, { ao: 0 }],
      [new T.TorusGeometry(1, 0.045, 10, 72), '#e8b44c', [0, 0, 0], 1, null, { ao: 0 }], [new T.TorusGeometry(0.4, 0.012, 8, 48), '#c99b52', [0, 0, 0.005], 1, null, { ao: 0 }]]);
    const coin = this._merge([[face(new T.CylinderGeometry(0.5, 0.52, 0.2, 40)), '#ffffff', [0, 0, 0.1], 1, null, { ao: 0.12 }]]);
    this.coins = this._inst(coin, mat, 8, true);
    this.tiles = this._inst(this._merge([[this._box(1, 1, 0.34, 0.09), '#ffffff', [0, 0, 0], 1, null, { ao: 0.16 }]]), mat, 48, true);
    this.spin = new Map();
  }

  _xy(p) { const k = WordWheelScene3D.PX; return [(p.x - this.g.W / 2) / k, (this.g.H / 2 - p.y) / k]; }

  place(g) {
    this.g = g;
    const k = WordWheelScene3D.PX, u = g.H / k;
    this.resize(g.W, g.H);
    this.camera.position.set(0, 0, u / 2 / Math.tan(this.camera.fov * Math.PI / 360));
    this.camera.rotation.set(0, 0, 0);
    const [wx, wy] = this._xy(g.wheel);
    this.wheel.position.set(wx, wy, -0.1);
    this.wheel.scale.set(g.wheel.r / k, g.wheel.r / k, 1.6);
    this.wheel.rotation.x = -0.12;
    this.land.position.y = wy + g.wheel.r / k + 0.35;
    // Bitkiler çarkın iki yanında, arkadan öne
    const half = g.W / k / 2;
    this.plants.forEach((m, i) => {
      const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), x = side * (half * (0.98 - (row * 0.37 % 0.62)));
      m.position.set(x, -0.15 - (row % 3) * 0.55, -3.1 + (row % 3) * 0.5);
    });
    this.wake();
  }

  resize(w, h) {
    if (w === this.W && h === this.H) return;
    ArenaScene3D.prototype.resize.call(this, w, h);
    this.canvas.style.height = '100%';
    this.camera.updateProjectionMatrix();
  }

  goLow() { const { W, H } = this; super.goLow(); this.W = 0; this.resize(W, H); this._wake(0); }

  wake() { this._wake(this.game.reducedMotion ? 0 : 0.35); }
  regrow(n) { this.plants.forEach((m, i) => { m.userData.want = i < n ? m.userData.size : 0; }); this._wake(this.game.reducedMotion ? 0 : 0.9); }
  flip(list) {
    if (this.game.reducedMotion) { this.wake(); return; }
    list.forEach((i, j) => this.spin.set(i, -j * 0.07));
    this._wake(0.7 + list.length * 0.07);
    const c = this.g.cells[list[Math.floor(list.length / 2)]];
    if (c && list.length > 1) this._burst(...this._xy(c));
  }

  _burst(x, y) {
    this.burst(x, 0, '#fde68a', 26, 4);
    for (let n = 0; n < 26; n++) { const j = ((this.p.i - n + this.N) % this.N) * 3; this.p.pos[j + 1] = y; this.p.pos[j + 2] = 0.4; }
  }

  render(dt, raw = dt) {
    if (!this.g) return;
    const G = this.game, k = WordWheelScene3D.PX, still = G.reducedMotion, s = (this.g.size - 3) / k;
    this.t += dt;
    G.p.cells.forEach((c, i) => {
      const [x, y] = this._xy(this.g.cells[i]), on = G.slot && !G.slot.done && G.slot.cells.includes(c);
      let rx = 0, z = c.open ? 0.05 : -0.12;
      if (this.spin.has(i)) {
        const v = this.spin.get(i) + dt / 0.42;
        if (v >= 1) this.spin.delete(i); else { this.spin.set(i, v); const q = Math.max(0, v); rx = (1 - q) * (1 - q) * Math.PI * 2; z += Math.sin(q * Math.PI) * 0.5; }
      }
      this._set(this.tiles, i, x, y, z - 0.17, 0, s, s, c.open ? (on ? '#ffdf8c' : '#fbf1d9') : on ? '#f0b13c' : '#4f7ea6', 1, rx);
    });
    this._flush(this.tiles, G.p.cells.length);
    this.lift = this.lift || [];
    this.g.coins.forEach((c, i) => {
      const [x, y] = this._xy(c), on = G.path.includes(i), d = G.coin / k;
      this.lift[i] = still ? +on : (this.lift[i] || 0) + (on - (this.lift[i] || 0)) * Math.min(1, dt * 16);
      this._set(this.coins, i, x, y, this.lift[i] * 0.12, 0, d, d, on ? '#f59e0b' : '#fffaf0', 1);
    });
    this._flush(this.coins, this.g.coins.length);
    this.plants.forEach(m => { const u = m.userData; u.now = still ? u.want : u.now + (u.want - u.now) * Math.min(1, dt * 6); m.visible = u.now > 0.02; m.scale.setScalar(Math.max(0.001, u.now)); });
    const P = this.p;
    for (let i = 0; i < this.N; i++) {
      const j = i * 3;
      if (P.life[i] <= 0) { P.pos[j + 1] = -99; continue; }
      P.life[i] -= dt; P.vel[j + 1] -= 13 * dt;
      for (let c = 0; c < 3; c++) P.pos[j + c] += P.vel[j + c] * dt;
    }
    this.pts.geometry.attributes.position.needsUpdate = this.pts.geometry.attributes.color.needsUpdate = true;
    this.sun.position.set(-6, 11, 14); this.sun.target.position.set(0, 0, -1);
    this.camera.updateMatrixWorld();
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    if (!this.low && dt > 0 && raw < 0.25 && ++this.warm > 20) {
      this.frames.push(raw);
      if (this.frames.length === 40) { const avg = this.frames.reduce((a, f) => a + f, 0) / 40; this.frames = []; if (avg > 0.03) this.goLow(); }
    }
  }
}

GAMES['word-wheel'] = WordWheelGame;




// ============================================================================
// MODÜL: GÜNLÜK TEKRAR MERKEZİ (review-center) — hafıza motoruyla çalışır
// ----------------------------------------------------------------------------
//  * Oturum (10/20/30 kelime): önce zamanı gelen tekrarlar, sonra zorlu
//    kelimeler, kalan yer WordProgress.order() ile (yeni + beceriye uygun).
//  * Soru yönü kelimenin aşamasına göre: Yeni/Tanıdık → EN→TR (tanıma),
//    Biliyor ve üstü → karışık (TR→EN = hatırlama). 4 şık, aynı türden çeldirici.
//  * Yanlış kelime 4 kart sonra aynı turda tekrar gelir ('practice': aşamayı ilerletmez).
//  * 3D: cevaplanan kart, kelimenin yeni aşamasının hafıza kutusuna uçar (.rv3d-*).
//  * Bitiş ekranında her kelimenin aşama değişimi (🥉→🥈 gibi) ve kaçırılanlar;
//    "Kaçırdıklarımı tekrar et" yalnızca yanlış yapılan kelimelerle yeni tur açar.
//  * Yanlışlar anında WordStore.recordMistake(id, 'review-center') ile işlenir.
// ============================================================================
class ReviewCenterGame {
  static SIZES = [10, 20, 30];
  static SIZE_KEY = 'review_session_size_v1';
  static CORRECT_DELAY = 1300;
  static REPEAT_GAP = 4;      // yanlış kelime 4 kart sonra aynı turda tekrar gelir
  static MAX_REPEATS = 2;

  constructor(retryWords = null) {
    this.retryMode = !!(retryWords && retryWords.length);
    this.size = 20;
    try { const n = Number(localStorage.getItem(ReviewCenterGame.SIZE_KEY)); if (ReviewCenterGame.SIZES.includes(n)) this.size = n; } catch (e) { /* yoksay */ }
    const active = WordStore.getWords();
    this.pool = this._unique(synonymModeWords(active) || active);
    this.words = this.retryMode ? shuffleArray(this._unique(retryWords)) : this._pickSession();
    this.queue = this.words.map(word => ({ word, repeat: 0 }));
    this.index = 0;
    this.score = 0;
    this.streak = 0;
    this.results = [];      // { word, correct, before, after } — yalnızca ilk cevaplar
    this.fixed = new Set(); // yanlış yapılıp aynı turda düzeltilenler
    this.phase = 'intro';
    this.locked = false;
    this.awaitingContinue = false;
    this.q = null;
    this.timer = null;
    this.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.stages = WordProgress.summary(this.pool).stages;
    this.keyHandler = (e) => this._onKey(e);
  }

  get stage() { return document.getElementById('game-stage'); }

  // Aynı İngilizce kelime (ör. kütüphane + kendi kopyası) bir turda iki kez sorulmasın
  _unique(list) {
    const seen = new Set();
    return list.filter(w => { const k = WordProgress.key(w); if (!k || seen.has(k)) return false; seen.add(k); return true; });
  }

  // 1) zamanı gelenler (en çok geciken önce) 2) zorlu kelimeler (turun en çok %30'u, az önce
  // sorulanlar hariç) 3) kalan yer hafıza motoru sırasıyla (yeni + uygun aşama)
  _pickSession() {
    const now = Date.now();
    const ids = new Set();
    const picked = [];
    const add = (w) => { picked.push(w); ids.add(String(w.id)); };
    const due = this.pool.filter(w => WordProgress.isDue(WordProgress.get(w), now))
      .sort((a, b) => WordProgress.get(a).due - WordProgress.get(b).due);
    due.slice(0, this.size).forEach(add);
    const nDue = picked.length;
    const hard = shuffleArray(this.pool.filter(w => {
      if (!((w.wrongCount || 0) > 0) || ids.has(String(w.id))) return false;
      const p = WordProgress.get(w);
      return !p || !p.seen || now - p.seen >= WordProgress.RECENT_MS;
    }));
    hard.slice(0, Math.min(Math.ceil(this.size * 0.3), this.size - picked.length)).forEach(add);
    const nHard = picked.length - nDue;
    let nNew = 0;
    if (picked.length < this.size) {
      WordProgress.order(this.pool.filter(w => !ids.has(String(w.id))), { gameType: 'review-center', limit: this.size - picked.length })
        .forEach(w => { add(w); const p = WordProgress.get(w); if (!p || !p.seen) nNew++; });
    }
    this.plan = { due: nDue, dueTotal: due.length, hard: nHard, fresh: nNew, other: picked.length - nDue - nHard - nNew };
    return shuffleArray(picked);
  }

  init() {
    setGameHeader('Günlük Tekrar', 'Zamanı gelen kelimeler, zorlu kelimeler ve yeni kelimelerle kısa tur');
    updateGameScore(0);
    if (this.words.length === 0) {
      const st = this.stage;
      if (st) st.innerHTML = `<div class="text-center p-6"><p class="text-slate-300 mb-4">Aktif havuzda kelime yok.</p><button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-sm border border-slate-700">Menüye Dön</button></div>`;
      return;
    }
    window.addEventListener('keydown', this.keyHandler);
    if (this.retryMode) this._start(); else this.renderIntro();
  }

  _shelfHtml(big = false) {
    return `<div class="rv3d-shelf ${big ? 'big' : ''}">${this.stages.map((n, i) => `
      <div class="rv3d-box s${i}" data-stage="${i}">
        <div class="rv3d-lid"></div>
        <div class="rv3d-front"><span>${WordProgress.STAGE_ICONS[i]}</span><b>${n.toLocaleString('tr-TR')}</b><small>${WordProgress.STAGE_NAMES[i]}</small></div>
      </div>`).join('')}</div>`;
  }

  renderIntro() {
    const st = this.stage;
    if (!st) return;
    this.phase = 'intro';
    const p = this.plan;
    const rest = p.dueTotal - p.due;
    const item = (icon, n, label) => n > 0 ? `<span>${icon} <b>${n}</b> ${label}</span>` : '';
    st.innerHTML = `
      <div class="rv3d w-full max-w-xl flex flex-col items-center text-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <h3 class="text-2xl font-bold font-display text-white mb-1">${p.due ? 'Bugünkü tekrarınız hazır' : 'Zamanı gelen tekrarınız yok'}</h3>
        <p class="text-slate-400 text-sm mb-5">${p.due
          ? 'Unutmadan hemen önce hatırlarsanız kelime kalıcı olur. Bildikçe kelimeler sağdaki kutulara geçer.'
          : DailyGoal.left() ? 'İsterseniz yeni ve zorlu kelimelerle bir tur yapabilirsiniz.' : 'İsterseniz zorlu ve eski kelimelerle bir tur yapabilirsiniz.'}</p>
        ${this._shelfHtml(true)}
        <p class="text-xs text-slate-400 mt-4 mb-5">Bu oyun kelimeleri <b class="text-slate-200">Biliyor</b> kutusuna kadar taşır; orada da zamanında bildikçe daha seyrek sorulur. <b class="text-slate-200">Bağlamda</b> ve <b class="text-slate-200">Usta</b> <b class="text-slate-200">Boşluk Doldurma</b>'daki cümle sorularıyla dolar.</p>
        <div class="rv3d-plan">${item('⏰', p.due, 'zamanı gelen')}${item('🔥', p.hard, 'zorlu')}${item('✨', p.fresh, 'yeni')}${item('🔁', p.other, 'pekiştirme')}</div>
        ${rest > 0 ? `<p class="text-xs text-violet-200 mb-3">${rest > WordProgress.BACKLOG_LIMIT ? 'Kalanlar sonraki turlarda gelecek; hepsini bugün bitirmeniz gerekmiyor.' : `Bu turdan sonra ${rest} tekrar daha bekliyor.`}</p>` : ''}
        <div class="flex items-center gap-2 mb-5" role="group" aria-label="Tur uzunluğu">
          ${ReviewCenterGame.SIZES.map(n => `<button class="rv3d-size ${n === this.size ? 'on' : ''}" data-size="${n}" aria-pressed="${n === this.size}">${n} kelime</button>`).join('')}
        </div>
        <button id="review-start-btn" class="rv3d-start">Tura Başla</button>
        ${this._stubbornHtml()}
        ${SynonymMode.on ? '' : '<button type="button" id="review-twin-btn" class="st-btn tb-entry">İkizler Köprüsü</button><p class="st-hint">Birbirine benzeyen kelimeleri ayırma oyunu (affect / effect gibi).</p>'}
        <p class="dg-today">${DailyGoal.text()} kelime</p>
        ${this._weekHtml()}
      </div>`;
    st.querySelectorAll('.rv3d-size').forEach(b => b.addEventListener('click', () => {
      this.size = Number(b.dataset.size);
      try { localStorage.setItem(ReviewCenterGame.SIZE_KEY, String(this.size)); } catch (e) { /* yoksay */ }
      this.words = this._pickSession();
      this.queue = this.words.map(word => ({ word, repeat: 0 }));
      this.renderIntro();
    }));
    document.getElementById('review-start-btn').addEventListener('click', () => { AudioService.playSfx('click'); this._start(); });
    const twin = document.getElementById('review-twin-btn');
    if (twin) twin.addEventListener('click', () => { AudioService.playSfx('click'); launchGame('twin-bridge'); });
    const stubborn = document.getElementById('review-stubborn-btn');
    if (stubborn) stubborn.addEventListener('click', () => {
      AudioService.playSfx('click');
      this.destroy();
      currentGameInstance = new StubbornReviewGame();
      currentGameInstance.init();
    });
  }

  // Aktif havuzdaki inatçılar: en çok unutulan önce, eşitlikte en uzun süredir görülmeyen
  _stubbornWords() {
    const p = (w) => WordProgress.get(w);
    return this.pool.filter(w => WordProgress.isStubborn(p(w))).sort((a, b) => p(b).lapses - p(a).lapses || p(a).seen - p(b).seen);
  }

  _stubbornHtml() {
    const n = SynonymMode.on ? 0 : this._stubbornWords().length;   // öğretme turu eş anlamlı sorusu sormaz
    return n ? `<button type="button" id="review-stubborn-btn" class="st-btn">İnatçı kelimeler (${n})</button>
        <p class="st-hint">Sık unuttuğunuz kelimeler: önce hatırlatılır, sonra sorulur.</p>` : '';
  }

  _endNote() { return ''; }

  _weekCounts(now = Date.now()) { return WordProgress.week(this.pool, now); }

  _weekHtml() {
    const counts = this._weekCounts();
    const max = Math.max(1, ...counts);
    const today = new Date();
    const names = counts.map((_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i).toLocaleDateString('tr-TR', { weekday: 'long' }));
    const short = counts.map((_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i).toLocaleDateString('tr-TR', { weekday: 'short' }));
    const label = counts.map((n, i) => `${i === 0 ? 'Bugün' : i === 1 ? 'Yarın' : names[i]} ${n}`).join(', ');
    return `
      <div class="dg-panel">
        <h4>Önümüzdeki 7 günün tekrarları</h4>
        <div class="dg-week" role="img" aria-label="Tekrar sayıları: ${label}">
          ${counts.map((n, i) => `
            <div class="dg-day ${i === 0 ? 'now' : ''}" aria-hidden="true">
              <b>${n.toLocaleString('tr-TR')}</b>
              <span class="dg-bar"><i style="height:${n ? Math.max(6, Math.round(n / max * 100)) : 0}%"></i></span>
              <small>${i === 0 ? 'Bugün' : short[i]}</small>
            </div>`).join('')}
        </div>
      </div>`;
  }

  _start() {
    this.phase = 'play';
    this.render();
  }

  _dirFor(word) {
    const st = WordProgress.stageOf(word);
    if (st < 2) return 'en-to-tr';
    return Math.random() < 0.5 ? 'en-to-tr' : 'tr-to-en';
  }

  // Soru yalnızca burada, soru başına bir kez üretilir
  _buildQuestion(entry) {
    const word = entry.word;
    if (SynonymMode.on) {
      const sq = buildSynonymQuestion(word, 4);
      if (sq) return { word, entry, dir: 'syn', syn: sq, options: sq.options };
    }
    const dir = entry.dir || this._dirFor(word);
    const side = dir === 'en-to-tr' ? 'tr' : 'en';
    const options = shuffleArray([
      { text: side === 'tr' ? askTr(word) : word.en, correct: true, word },
      ...pickDistractorWords(WordStore.getQuizDistractorPool(), word, 3, side).map(d => ({ text: side === 'tr' ? askTr(d) : d.en, correct: false, word: d }))
    ]);
    return { word, entry, dir, options };
  }

  render() {
    const st = this.stage;
    if (!st) return;
    const entry = this.queue[this.index];
    const q = this.q = this._buildQuestion(entry);
    const word = q.word;
    this.currentDir = q.dir;
    this.locked = false;
    this.awaitingContinue = false;
    const p = WordProgress.get(word);
    const stg = WordProgress.stageOf(word);
    const tag = entry.repeat ? '🔁 Bir daha' : WordProgress.isDue(p) ? '⏰ Tekrar zamanı' : (!p || !p.seen) ? '✨ Yeni kelime' : word.wrongCount > 0 ? '🔥 Zorlu' : '🔁 Pekiştirme';
    const asked = q.dir === 'tr-to-en' ? askTr(word) : word.en;
    const longest = String(asked).split(/\s+/).reduce((m, s) => Math.max(m, s.length), 1);
    const label = q.dir === 'syn' ? 'Eş anlamlısı hangisi? (≈)' : q.dir === 'en-to-tr' ? 'Türkçe anlamı hangisi?' : 'İngilizcesi hangisi?';
    const left = this.queue.length - this.index - 1;

    st.innerHTML = `
      <div class="mc3d rv3d w-full max-w-xl flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        ${this._shelfHtml()}
        <div class="w-full flex items-center justify-between text-xs text-slate-400 mb-1.5 px-1">
          <span>Kart <b class="text-slate-200">${this.index + 1}</b> / ${this.queue.length}</span>
          <span class="mc3d-streak ${this.streak >= 3 ? 'hot' : ''}">Seri ${this.streak}</span>
        </div>
        <div class="rv3d-bar"><div style="width:${(this.index / this.queue.length) * 100}%"></div></div>
        <div class="mc3d-scene" id="rv3d-scene">
          ${[3, 2, 1].filter(d => d <= left).map(d => `<div class="mc3d-ghost" style="--d:${d}"></div>`).join('')}
          <div class="mc3d-card ${this.reducedMotion ? '' : 'mc3d-enter'}" id="rv3d-card">
            <div class="mc3d-flip" id="rv3d-flip">
              <div class="mc3d-layer" style="--z:-2px"></div><div class="mc3d-layer" style="--z:-5px"></div><div class="mc3d-layer" style="--z:-8px"></div>
              <div class="mc3d-face mc3d-front">
                <div class="mc3d-glow"></div>
                <div class="w-full flex items-start justify-between gap-2 relative">
                  <span class="mc3d-tag">${tag}</span>
                  ${p && p.seen ? `<span class="mc3d-tag">${WordProgress.STAGE_ICONS[stg]} ${WordProgress.STAGE_NAMES[stg]}</span>` : ''}
                </div>
                <div class="relative text-center px-1">
                  <span class="mc3d-label">${label}</span>
                  <h2 class="mc3d-word ${q.dir === 'tr-to-en' ? 'tr' : ''}" style="--len:${Math.min(22, longest)}">${escapeHtml(asked)}</h2>
                </div>
                <div class="relative h-9 flex items-center justify-center">
                  ${q.dir !== 'tr-to-en' ? `<button class="mc3d-listen rv3d-listen" title="Dinle (R)"><i data-lucide="volume-2" class="w-4 h-4"></i> Dinle</button>` : ''}
                </div>
              </div>
              <div class="mc3d-face mc3d-back" id="rv3d-back"></div>
            </div>
          </div>
        </div>
        <div class="mc3d-options" id="review-options">
          ${q.options.map((o, i) => `
            <button class="game-option-btn mc3d-key" data-correct="${o.correct ? 'true' : 'false'}" data-index="${i}">
              <span class="mc3d-cap"><span class="mc3d-letter">${i + 1}</span><span class="mc3d-text">${escapeHtml(o.text)}</span></span>
            </button>`).join('')}
        </div>
        <p class="mc3d-kbd text-[11px] text-slate-500 mt-3 text-center">Klavye: 1-2-3-4 ile seç • R ile dinle • yanlıştan sonra Enter ile devam</p>
        <div id="rv3d-hard"></div>
      </div>`;
    if (window.lucide) window.lucide.createIcons();
    st.querySelectorAll('#review-options .game-option-btn').forEach(btn => btn.addEventListener('click', () => this._answer(btn)));
    st.querySelectorAll('.rv3d-listen').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); AudioService.speak(word.en); }));
    const card = document.getElementById('rv3d-card');
    attachCardTilt(document.getElementById('rv3d-scene'), card, this.reducedMotion);
    card.addEventListener('click', (e) => { if (this.awaitingContinue && !e.target.closest('button')) this._advance(); });
  }

  _onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;   // Ctrl+R, Ctrl+1 gibi tarayıcı kısayolları çalışsın
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const key = String(e.key || '').toLowerCase();
    if (this.phase !== 'play') return;
    if (this.awaitingContinue && (key === 'enter' || key === ' ' || key === 'arrowright')) { e.preventDefault(); this._advance(); return; }
    // TR→EN sorusunda cevaptan önce dinletmek cevabı verir
    if (key === 'r' && this.q && (this.locked || this.q.dir !== 'tr-to-en')) { e.preventDefault(); AudioService.speak(this.q.word.en); return; }
    if (this.locked) return;
    const i = { 1: 0, 2: 1, 3: 2, 4: 3, a: 0, b: 1, c: 2, d: 3 }[key];
    const btn = i === undefined ? null : document.querySelectorAll('#review-options .game-option-btn')[i];
    if (btn) { e.preventDefault(); this._answer(btn); }
  }

  _answer(btn) {
    if (this.locked || this.phase !== 'play') return;
    this.locked = true;
    const { word, entry, dir } = this.q;
    const skill = dir === 'tr-to-en' ? 'recall' : 'recognition';
    const before = WordProgress.stageOf(word);
    const correct = btn.getAttribute('data-correct') === 'true';
    const chosen = this.q.options[Number(btn.getAttribute('data-index'))];
    document.querySelectorAll('#review-options .game-option-btn').forEach(b => {
      b.disabled = true;
      b.classList.add(b.getAttribute('data-correct') === 'true' ? 'correct' : b === btn ? 'wrong' : 'dim');
    });
    AudioService.playSfx(correct ? 'correct' : 'wrong');
    if (correct) {
      this.streak++;
      // Aynı turdaki tekrar kartı hafızayı ilerletmez (cevap az önce görüldü), yalnızca pekiştirir
      if (entry.repeat) this.fixed.add(WordProgress.key(word));
      else this.score += 10 + Math.min(10, this.streak) * 2;
      WordStore.recordSuccess(word.id, 'review-center', entry.repeat ? 'practice' : skill);
    } else {
      this.streak = 0;
      if (!entry.repeat) {
        WordStore.recordMistake(word.id, 'review-center', skill);   // turda kelime başına 1 kez
        if (dir !== 'syn' && chosen) Confused.add(word, chosen.word);
      }
      if (entry.repeat < ReviewCenterGame.MAX_REPEATS) {
        this.queue.splice(Math.min(this.queue.length, this.index + ReviewCenterGame.REPEAT_GAP), 0, { word, dir, repeat: entry.repeat + 1 });
      }
    }
    const after = WordProgress.stageOf(word);
    if (!entry.repeat) this.results.push({ word, correct, before, after });
    this.lastMove = { before, after, correct };
    updateGameScore(this.score);
    this._showBack(correct, before, after, chosen);
    if (correct) this.timer = setTimeout(() => this._advance(), this.q.syn ? 1900 : ReviewCenterGame.CORRECT_DELAY);
    else this.awaitingContinue = true;
  }

  _nextText(word) {
    const p = WordProgress.get(word);
    if (!p || !p.due) return '';
    const days = Math.round((p.due - Date.now()) / 86400000);
    return days <= 0 ? '' : days === 1 ? 'Sıradaki tekrar: yarın' : `Sıradaki tekrar: ${days} gün sonra`;
  }

  _showBack(correct, before, after, chosen) {
    const { word, syn, entry } = this.q;
    const back = document.getElementById('rv3d-back');
    if (!back) return;
    const cw = !correct && chosen ? chosen.word : null;
    const met = !correct && !entry.repeat && WordStore.firstMiss === WordProgress.key(word);   // ilk tanışma: hata gibi gösterilmez
    const move = after > before ? `${WordProgress.STAGE_ICONS[after]} ${WordProgress.STAGE_NAMES[after]} kutusuna geçti`
      : after < before ? `${WordProgress.STAGE_ICONS[after]} ${WordProgress.STAGE_NAMES[after]} kutusuna döndü` : '';
    const note = correct ? [move, entry.repeat ? 'Bu sefer oldu' : this._nextText(word)].filter(Boolean).join(' · ')
      : [move, entry.repeat < ReviewCenterGame.MAX_REPEATS ? 'Bu turda bir daha sorulacak' : ''].filter(Boolean).join(' · ');
    back.classList.toggle('bad', !correct && !met);
    back.classList.toggle('yeni', met);
    back.innerHTML = `
      <div class="mc3d-glow"></div>
      <div class="mc3d-verdict ${correct || met ? '' : 'bad'}">${correct ? '✓ Doğru' : met ? 'Yeni bir kelime' : '✗ Yanlış'}</div>
      <div class="relative text-center w-full">
        <div class="mc3d-back-en">${escapeHtml(word.en)}${syn ? ` <span class="mc3d-approx">≈ ${escapeHtml(syn.correct)}</span>` : ''}</div>
        ${syn ? `<p class="syn-note">${escapeHtml(synonymExplainText(syn))}</p>` : `<div class="mc3d-back-tr">${escapeHtml(word.tr)}</div>`}
        ${cw ? `<p class="mc3d-back-hint">Seçtiğiniz: <b>${escapeHtml(cw.en)}</b> = ${escapeHtml(cw.tr)}</p>` : ''}
        ${note ? `<p class="rv3d-note">${note}</p>` : ''}
      </div>
      <div class="relative">${correct ? '' : '<button id="rv3d-continue" class="mc3d-continue">Devam <span>Enter ↵</span></button>'}</div>`;
    document.getElementById('rv3d-flip').classList.add('flipped');
    if (!correct) document.getElementById('rv3d-card').classList.add('mc3d-shake');
    const hard = document.getElementById('rv3d-hard');
    if (hard) hard.innerHTML = correct ? hardWordLearnButtonHtml(word) : '';   // yeni yanlış yapılan kelimeye "öğrendim" denmez
    const cont = document.getElementById('rv3d-continue');
    if (cont) {
      cont.addEventListener('click', (e) => { e.stopPropagation(); this._advance(); });
      cont.focus({ preventScroll: true });
      keepSceneVisible(document.getElementById('rv3d-scene'), this.reducedMotion);
    }
  }

  // Kart, kelimenin yeni aşamasının kutusuna uçar; sonra sıradaki soru gelir
  _advance() {
    if (this.phase !== 'play' || !this.lastMove) return;
    clearTimeout(this.timer);
    this.awaitingContinue = false;
    const { before, after, correct } = this.lastMove;
    this.lastMove = null;
    if (before !== after) { this.stages[before] = Math.max(0, this.stages[before] - 1); this.stages[after]++; }
    const go = () => {
      this.index++;
      if (this.index >= this.queue.length) this.renderEnd();
      else { this.render(); keepSceneVisible(document.getElementById('rv3d-scene'), this.reducedMotion); }
    };
    const card = document.getElementById('rv3d-card');
    const box = document.querySelector(`.rv3d-box[data-stage="${after}"]`);
    if (this.reducedMotion || !card || !box || !card.animate) { go(); return; }
    card.classList.remove('mc3d-enter', 'mc3d-shake');
    if (correct || before !== after) {
      const c = card.getBoundingClientRect(), b = box.getBoundingClientRect();
      const dx = b.left + b.width / 2 - (c.left + c.width / 2), dy = b.top + b.height / 2 - (c.top + c.height / 2);
      box.classList.add('open');
      card.animate([
        { transform: 'none', opacity: 1 },
        { transform: `translate3d(${dx * 0.5}px, ${dy * 0.5 - 30}px, 40px) scale(.5) rotateZ(-6deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate3d(${dx}px, ${dy}px, 0) scale(.08)`, opacity: 0.3 }
      ], { duration: 460, easing: 'ease-in', fill: 'forwards' });
      this.timer = setTimeout(() => {
        const n = box.querySelector('b');
        if (n) n.textContent = this.stages[after].toLocaleString('tr-TR');
        box.classList.remove('open'); box.classList.add('bump');
        this.timer = setTimeout(go, 170);
      }, 460);
    } else {
      // Aşama değişmedi ve yanlış: kart destenin arkasına döner
      card.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate3d(0, 46px, -160px)', opacity: 0 }], { duration: 300, easing: 'ease-in', fill: 'forwards' });
      this.timer = setTimeout(go, 300);
    }
  }

  renderEnd() {
    this.phase = 'done';
    window.removeEventListener('keydown', this.keyHandler);
    const st = this.stage;
    if (!st) return;
    const total = this.results.length;
    const ok = this.results.filter(r => r.correct).length;
    const pct = Math.round((ok / Math.max(1, total)) * 100);
    const up = this.results.filter(r => r.after > r.before).length;
    const missed = this.results.filter(r => !r.correct).map(r => r.word);
    const tomorrow = new Date(); tomorrow.setHours(0, 0, 0, 0); tomorrow.setDate(tomorrow.getDate() + 2);
    const next = this.pool.filter(w => { const p = WordProgress.get(w); return p && p.seen && p.due > 0 && p.due < tomorrow.getTime(); }).length;
    try { if (AuthStore && AuthStore.user && AuthStore.user.id) AuthStore.recordStatToBackend('review-center', this.score, []); } catch (e) { /* yoksay */ }
    WordProgress.flush();
    AudioService.playSfx(ok === total ? 'win' : 'pop');
    const row = (r) => `
      <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/70 border ${r.correct ? 'border-slate-800' : 'border-rose-500/30'} text-xs">
        <span class="font-bold ${r.correct ? 'text-white' : 'text-rose-300'}">${escapeHtml(r.word.en)}</span>
        <span class="text-slate-400 flex-1 text-center">${escapeHtml(r.word.tr)}</span>
        <span class="whitespace-nowrap">${this.fixed.has(WordProgress.key(r.word)) ? '<span class="text-emerald-300">düzeltildi</span> ' : ''}${WordProgress.STAGE_ICONS[r.before]}${r.after !== r.before ? ` → ${WordProgress.STAGE_ICONS[r.after]}` : ''}</span>
      </div>`;
    const sorted = [...this.results.filter(r => !r.correct), ...this.results.filter(r => r.correct)];
    st.innerHTML = `
      <div class="mc3d rv3d w-full max-w-xl flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="mc3d-medal-scene">
          <div class="mc3d-medal ${pct === 100 ? 'gold' : pct >= 70 ? 'silver' : ''}" style="--pct:${pct}">
            <div class="mc3d-medal-face"><span class="mc3d-medal-pct">%${pct}</span><span class="mc3d-medal-sub">${ok}/${total} doğru</span></div>
          </div>
        </div>
        <h3 class="text-2xl font-extrabold text-white font-display">Tekrar Turu Bitti</h3>
        <p class="text-slate-400 text-sm mb-4 text-center"><span class="text-violet-300 font-semibold">${up} kelime üst kutuya geçti</span>${next ? ` · yarın akşama kadar ${next} tekrar gelecek` : ''}</p>
        ${this._endNote()}
        ${this._shelfHtml()}
        <div class="w-full space-y-1.5 max-h-64 overflow-y-auto pr-1 mb-5">${sorted.map(row).join('')}</div>
        <div class="flex flex-wrap items-center justify-center gap-3">
          ${missed.length ? `<button id="review-retry-btn" class="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm">Kaçırdıklarımı Tekrar Et (${missed.length})</button>` : ''}
          <button id="review-new-btn" class="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm">Yeni Tur</button>
          <button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700">Menüye Dön</button>
        </div>
      </div>`;
    const retry = document.getElementById('review-retry-btn');
    if (retry) retry.addEventListener('click', () => this._restart(missed));
    const fresh = document.getElementById('review-new-btn');
    if (fresh) fresh.addEventListener('click', () => this._restart(null));
  }

  _restart(words) {
    this.destroy();
    currentGameInstance = new ReviewCenterGame(words);
    currentGameInstance.init();
  }

  destroy() {
    this.phase = 'destroyed';
    clearTimeout(this.timer);
    window.removeEventListener('keydown', this.keyHandler);
  }
}

GAMES['review-center'] = ReviewCenterGame;


// İnatçı kelimeler turu (Günlük Tekrar girişinden): en çok 10 kelime, 5'erli gruplar.
// Grubun öğretme kartları art arda gösterilir (hiçbir ilerleme YAZMAZ), sonra aynı grup karışık sırada TR→EN sorulur.
// Kart az önce görüldüğü için beceri 'recall'dur, 'context' değil. Cevap, tekrar ve bitiş ekranı Günlük Tekrar'ınki.
class StubbornReviewGame extends ReviewCenterGame {
  static SIZE = 10;
  static GROUP = 5;
  static BANK_WAIT = 3000;   // cümle dosyası bu kadar beklenir, sonra cümlesiz başlanır

  constructor() {
    super();
    this.queue = this._buildQueue(this.words);
  }

  _pickSession() { return this._stubbornWords().slice(0, StubbornReviewGame.SIZE); }

  _buildQueue(words) {
    const size = StubbornReviewGame.GROUP, groups = [];
    for (let i = 0; i < words.length; i += size) groups.push(words.slice(i, i + size));
    // Tek kelimelik son grup olmasın (soru, kartının hemen ardından gelirdi)
    const last = groups[groups.length - 1];
    if (groups.length > 1 && last.length === 1) last.unshift(groups[groups.length - 2].pop());
    const queue = [];
    groups.forEach(group => {
      const asked = shuffleArray(group);
      // Son gösterilen kart ilk soru olmasın
      if (asked.length > 1 && asked[0] === group[group.length - 1]) {
        const j = 1 + Math.floor(Math.random() * (asked.length - 1));
        [asked[0], asked[j]] = [asked[j], asked[0]];
      }
      queue.push(...group.map(word => ({ word, teach: true, repeat: 0 })), ...asked.map(word => ({ word, repeat: 0 })));
    });
    return queue;
  }

  init() {
    setGameHeader('İnatçı Kelimeler', 'Önce hatırlayın, sonra İngilizcesini bulun');
    updateGameScore(0);
    const st = this.stage;
    if (!this.words.length) { this._restart(null); return; }
    window.addEventListener('keydown', this.keyHandler);
    this.phase = 'loading';
    if (st) st.innerHTML = '<p class="text-slate-400 text-sm p-8">Kartlar hazırlanıyor…</p>';
    const wait = new Promise(resolve => { this.timer = setTimeout(resolve, StubbornReviewGame.BANK_WAIT); });
    Promise.race([SentenceBank.load(), wait]).then(() => {
      if (this.phase !== 'loading') return;   // beklerken oyundan çıkıldı
      clearTimeout(this.timer);
      this._start();
    });
  }

  render() {
    const entry = this.queue[this.index];
    if (entry.teach) this._renderTeach(entry.word);
    else super.render();
  }

  _renderTeach(word) {
    const st = this.stage;
    if (!st) return;
    this.q = { word, teach: true };
    this.locked = true;
    this.awaitingContinue = false;
    const s = SentenceBank.get(word);
    let sentence = '';
    if (s) {
      const [a, b = ''] = s.text.split('_');
      const answer = FillBlanksGame.prototype._cased(s.answer, a);
      sentence = `<p class="st-sentence">${escapeHtml(a)}<mark>${escapeHtml(answer)}</mark>${escapeHtml(b)}</p><p class="st-sentence-tr">${escapeHtml(s.tr)}</p>`;
    }
    const other = Confused.partner(word);
    const side = (w) => `<div><b>${escapeHtml(w.en)}</b><span>${escapeHtml(w.tr)}</span></div>`;
    st.innerHTML = `
      <div class="st-wrap ${this.reducedMotion ? 'st-still' : ''}">
        <div class="w-full flex items-center justify-between text-xs text-slate-400 mb-1.5 px-1">
          <span>Kart <b class="text-slate-200">${this.index + 1}</b> / ${this.queue.length}</span><span>Hatırlatma</span>
        </div>
        <div class="rv3d-bar"><div style="width:${(this.index / this.queue.length) * 100}%"></div></div>
        <div class="st-card" id="st-card">
          <h2 class="st-en">${escapeHtml(word.en)}</h2>
          <p class="st-tr">${escapeHtml(word.tr)}</p>
          ${sentence}
          ${other ? `<div class="st-mix"><h4>Bunu şununla karıştırıyorsunuz</h4><div class="st-pair">${side(word)}${side(other)}</div></div>` : ''}
          <div class="st-actions">
            <button type="button" id="st-listen" class="mc3d-listen" title="Dinle (R)"><i data-lucide="volume-2" class="w-4 h-4"></i> Dinle</button>
            <button type="button" id="st-continue" class="mc3d-continue">Devam <span>Enter ↵</span></button>
          </div>
        </div>
      </div>`;
    if (window.lucide) window.lucide.createIcons();
    document.getElementById('st-listen').addEventListener('click', () => AudioService.speak(word.en));
    document.getElementById('st-continue').addEventListener('click', () => this._nextCard());
    keepSceneVisible(document.getElementById('st-card'), this.reducedMotion);
  }

  _nextCard() {
    if (this.phase !== 'play' || !this.queue[this.index] || !this.queue[this.index].teach) return;
    this.index++;
    this.render();
    keepSceneVisible(document.getElementById(this.queue[this.index].teach ? 'st-card' : 'rv3d-scene'), this.reducedMotion);
  }

  _onKey(e) {
    const entry = this.queue[this.index];
    if (this.phase !== 'play' || !entry || !entry.teach) { super._onKey(e); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = String(e.key || '').toLowerCase();
    if (key === 'enter' || key === ' ' || key === 'arrowright') { e.preventDefault(); if (!e.repeat) this._nextCard(); }
    else if (key === 'r') { e.preventDefault(); AudioService.speak(entry.word.en); }
  }

  // Her zaman TR→EN. En çok karıştırdığı kelime, ortak Türkçe anlamı yoksa şıklara girer.
  _buildQuestion(entry) {
    const word = entry.word;
    const pool = WordStore.getQuizDistractorPool();
    const partner = Confused.partner(word);
    const mix = partner && isSafeDistractor(partner, word, meaningSet(word.tr)) ? partner : null;
    let others = pickDistractorWords(pool, word, mix ? 8 : 3, 'en');
    if (mix) {
      const taken = meaningSet(mix.tr);
      const free = others.filter(d => normEn(d.en) !== normEn(mix.en));
      const clean = free.filter(d => !meaningsOverlap(meaningSet(d.tr), taken));
      others = [mix, ...(clean.length >= 2 ? clean : free).slice(0, 2)];
    }
    const options = shuffleArray([
      { text: word.en, correct: true, word },
      ...others.map(d => ({ text: d.en, correct: false, word: d }))
    ]);
    return { word, entry, dir: 'tr-to-en', options };
  }

  _endNote() {
    const out = this.words.filter(w => !WordProgress.isStubborn(WordProgress.get(w))).length;
    return `<p class="st-out">${out ? `${out} kelime inatçı listesinden çıktı.` : 'Henüz listeden çıkan yok; üst üste 3 kez bilince çıkar.'}</p>`;
  }
}

// ============================================================================
// ZAMANA KARŞI — 3D KUM SAATİ (Three.js, vendor/three-bundle.min.js, yalnızca bu oyunda yüklenir)
// Yalnızca kalan süreyi çizer: set(oran, sn) / flow(akıyor mu) / burst('gain' | 'loss') / flip().
// Oyun mantığı TimeAttackGame'de; WebGL yoksa süre çubuğu tek başına yeterlidir.
// ============================================================================
class HourglassScene3D {
  static H = 1.32;                                     // bir haznenin yüksekliği

  // Camın iç yarıçapı (y: boyundan uzaklık)
  static radius(y) {
    const t = Math.min(1, Math.abs(y) / HourglassScene3D.H);
    return 0.055 + 0.68 * Math.pow(Math.sin(Math.min(1, t * 1.25) * Math.PI / 2), 1.5);
  }

  constructor(T, wrap, reducedMotion) {
    this.T = T;
    this.wrap = wrap;
    this.still = !!reducedMotion;
    this.disposables = [];
    this.target = this.shown = 1;
    this.sec = 99;
    this.flowing = false;
    this.flipT = 1;
    this.shake = 0;
    this.pulse = 0;
    this.t = 0;
    const r = this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.toneMapping = T.ACESFilmicToneMapping;
    r.outputColorSpace = T.SRGBColorSpace;
    r.domElement.className = 'ta3d-canvas';
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(30, 0.6, 0.1, 40);
    this._light();
    this._build();
    wrap.appendChild(r.domElement);
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    this.resize();
    this._sand();
    this.last = performance.now();
    const loop = (now) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      r.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(loop);
  }

  _keep(o) { this.disposables.push(o); return o; }
  _mesh(geo, mat, x = 0, y = 0, z = 0) {
    const m = new this.T.Mesh(this._keep(geo), mat);
    m.position.set(x, y, z);
    this.glass.add(m);
    return m;
  }

  _light() {
    const T = this.T, env = new T.Scene();
    env.background = new T.Color(0x475569);
    const geo = new T.BoxGeometry(1, 1, 1), mats = [];
    [[0xffffff, 8, [0, 7, 3], [6, 0.2, 3]], [0xbfdbfe, 5, [-7, 1, 3], [0.2, 6, 2]], [0xfed7aa, 5, [7, 1, 2], [0.2, 6, 2]]].forEach(([c, k, p, s]) => {
      const m = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) });
      mats.push(m);
      const b = new T.Mesh(geo, m);
      b.position.set(...p); b.scale.set(...s);
      env.add(b);
    });
    const pm = new T.PMREMGenerator(this.renderer);
    this.scene.environment = this._keep(pm.fromScene(env, 0.03)).texture;
    pm.dispose(); geo.dispose(); mats.forEach(m => m.dispose());
    const key = new T.DirectionalLight(0xffffff, 1.6);
    key.position.set(-2, 4, 6);
    this.scene.add(key);
  }

  _build() {
    const T = this.T, H = HourglassScene3D.H;
    this.glass = new T.Group();
    this.scene.add(this.glass);
    const brass = this._keep(new T.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.27 }));
    [1, -1].forEach(s => {
      this._mesh(new T.CylinderGeometry(0.98, 0.98, 0.16, 48), brass, 0, s * (H + 0.12), 0);
      this._mesh(new T.CylinderGeometry(0.82, 0.82, 0.1, 48), brass, 0, s * (H + 0.24), 0);
    });
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 2 + Math.PI + (i / 3) * Math.PI * 2;
      this._mesh(new T.CylinderGeometry(0.055, 0.055, H * 2 + 0.2, 14), brass, Math.cos(a) * 0.86, 0, Math.sin(a) * 0.86);
      this._mesh(new T.SphereGeometry(0.1, 16, 12), brass, Math.cos(a) * 0.86, 0, Math.sin(a) * 0.86);
    }
    const pts = [];
    for (let i = 0; i <= 48; i++) { const y = -H + (i / 48) * 2 * H; pts.push(new T.Vector2(HourglassScene3D.radius(y) + 0.03, y)); }
    const glassMat = this._keep(new T.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.2, depthWrite: false, side: T.DoubleSide }));
    this._mesh(new T.LatheGeometry(pts, 48), glassMat).renderOrder = 3;
    this.sandMat = this._keep(new T.MeshStandardMaterial({ color: 0xf5b638, roughness: 0.95, metalness: 0, emissive: 0xb45309, emissiveIntensity: 0.35, side: T.DoubleSide }));
    this.top = new T.Mesh(new T.BufferGeometry(), this.sandMat);
    this.bottom = new T.Mesh(new T.BufferGeometry(), this.sandMat);
    this.stream = this._mesh(new T.CylinderGeometry(0.028, 0.04, 1, 8), this.sandMat);
    this.glass.add(this.top, this.bottom);
    // Saçılan kum taneleri
    const N = this.N = 60;
    this.p = { pos: new Float32Array(N * 3).fill(99), vel: new Float32Array(N * 3), life: new Float32Array(N) };
    const g = this._keep(new T.BufferGeometry());
    g.setAttribute('position', new T.BufferAttribute(this.p.pos, 3));
    this.grainMat = this._keep(new T.PointsMaterial({ size: 0.09, color: 0xfcd34d, transparent: true, depthWrite: false }));
    this.grains = new T.Points(g, this.grainMat);
    this.grains.frustumCulled = false;
    this.scene.add(this.grains);
  }

  // Kum yüzeylerini orana göre yeniden kurar
  _sand() {
    const T = this.T, H = HourglassScene3D.H, R = HourglassScene3D.radius;
    const q = Math.max(0, Math.min(1, this.shown));
    this.drawn = q;
    const lathe = (list) => new T.LatheGeometry(list.map(([x, y]) => new T.Vector2(Math.max(0, x), y)), 36);
    const N = 14;
    // Üst hazne: boyundan yüzeye; ortası hafif çukur
    const lv = Math.pow(q, 0.62) * (H - 0.22), up = [[0, 0]];
    for (let i = 0; i <= N; i++) { const y = (i / N) * lv; up.push([R(y) - 0.015, y]); }
    up.push([0, Math.max(0, lv - 0.16)]);
    this.top.geometry.dispose();
    this.top.geometry = lathe(up);
    this.top.visible = q > 0.004;
    // Alt hazne: tabandan yığına
    const e = 1 - q, surf = -H + Math.pow(e, 1.25) * (H - 0.42), down = [[0, -H]];
    for (let i = 0; i <= N; i++) { const y = -H + (i / N) * (surf + H); down.push([R(y) - 0.015, y]); }
    this.peak = surf + Math.min(0.24, e * 1.6);
    down.push([0, this.peak]);
    this.bottom.geometry.dispose();
    this.bottom.geometry = lathe(down);
    this.bottom.visible = e > 0.004;
    const len = -this.peak;
    this.stream.scale.y = Math.max(0.01, len);
    this.stream.position.y = -len / 2;
  }

  resize() {
    const w = this.wrap.clientWidth || 100, h = this.wrap.clientHeight || 160;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    this.camera.position.set(0, 0.55, Math.max(3.35 / 2 / half, 2.15 / 2 / half / this.camera.aspect) + 0.9);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
  }

  set(ratio, sec) { this.target = ratio; this.sec = sec; }
  flow(on) { this.flowing = !!on; }
  flip() { this.flipT = this.still ? 1 : 0; this.shown = this.target = 1; }

  burst(kind) {
    if (this.still) return;
    const gain = kind === 'gain';
    this.pulse = gain ? 1 : 0;
    this.shake = gain ? 0 : 1;
    this.grainMat.color.set(gain ? 0xfde68a : 0xfb7185);
    for (let i = 0; i < this.N; i++) {
      const j = i * 3, a = Math.random() * Math.PI * 2, s = 0.8 + Math.random() * 1.8;
      this.p.pos[j] = Math.cos(a) * 0.5; this.p.pos[j + 1] = gain ? -0.8 : 0.5; this.p.pos[j + 2] = Math.sin(a) * 0.5 + 0.4;
      this.p.vel[j] = Math.cos(a) * s * 0.7; this.p.vel[j + 1] = gain ? 2 + Math.random() * 2 : (Math.random() - 0.2) * 2; this.p.vel[j + 2] = Math.sin(a) * s * 0.5;
      this.p.life[i] = 0.5 + Math.random() * 0.5;
    }
  }

  update(dt) {
    this.t += dt;
    const k = 1 - Math.pow(0.004, dt);
    this.shown += (this.target - this.shown) * k;
    if (Math.abs(this.shown - this.drawn) > 0.003) this._sand();
    this.flipT = Math.min(1, this.flipT + dt / 0.9);
    const f = 1 - Math.pow(1 - this.flipT, 3);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.pulse = Math.max(0, this.pulse - dt * 2);
    this.glass.rotation.z = (1 - f) * Math.PI + Math.sin(this.t * 38) * this.shake * 0.09;
    this.glass.rotation.y = this.still ? 0.3 : 0.3 + Math.sin(this.t * 0.5) * 0.25;
    this.glass.scale.setScalar(1 + Math.sin(this.pulse * Math.PI) * 0.07);
    this.stream.visible = this.flowing && this.shown > 0.004 && this.flipT >= 1;
    const low = this.sec <= 10;
    this.sandMat.color.set(low ? 0xf4511e : 0xf5b638);
    this.sandMat.emissive.set(low ? 0xdc2626 : 0xb45309);
    this.sandMat.emissiveIntensity = low && this.flowing && !this.still ? 0.55 + Math.sin(this.t * 9) * 0.35 : 0.35;
    for (let i = 0; i < this.N; i++) {
      const j = i * 3;
      if (this.p.life[i] <= 0) { this.p.pos[j] = 99; continue; }
      this.p.life[i] -= dt;
      this.p.vel[j + 1] -= 5 * dt;
      for (let c = 0; c < 3; c++) this.p.pos[j + c] += this.p.vel[j + c] * dt;
    }
    this.grains.geometry.attributes.position.needsUpdate = true;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.top.geometry.dispose();
    this.bottom.geometry.dispose();
    this.disposables.forEach(o => { try { o.dispose(); } catch (e) { /* yoksay */ } });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

// ============================================================================
// MODÜL: ZAMANA KARŞI (geliştirilmiş)
//  * 30 / 60 / 90 / 120 sn süre seçimi, 3-2-1 geri sayım, Date.now() bazlı sayaç.
//  * Kelimeler hafıza motorundan (WordProgress.order): önce tekrar zamanı gelenler.
//  * Yön: yeni kelimeler İngilizce→Türkçe; "Biliyor" ve üstü kelimeler bazen Türkçe→İngilizce.
//  * Şıklar güvenli: doğru kelimeyle ortak anlamı olan kelime çeldirici olmaz; anlamların TAMAMI görünür.
//  * Seri çarpanı (x1-x4) ve her 5'li seride +2 sn. Yanlışta -3 sn; açıklama "Devam" denene kadar
//    kalır ve bu sırada sayaç durur. Kaçırılan kelime aynı turda birkaç soru sonra tekrar sorulur.
//  * Yanlış kelime turda yalnızca 1 kez "Zorlu Kelimeler"e yazılır. Rekor: time_attack_best_v1.
// ============================================================================
class TimeAttackGame {
  constructor() {
    this.durations = [30, 60, 90, 120];
    this.duration = 60;
    this.endTime = 0;
    this.pausedLeft = null;
    this.tick = null;
    this.timers = [];
    this.scene3d = null;
    this.awaitingContinue = false;
    this.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.keyHandler = (e) => this.onKey(e);
    // Sekme/uygulama arka plana geçince süre durur, dönünce kaldığı yerden akar
    this.visibilityHandler = () => {
      if (this.phase !== 'play') return;
      if (document.hidden) { if (this.pausedLeft == null) { this.autoPaused = true; this.pauseClock(); } }
      else if (this.autoPaused) { this.autoPaused = false; if (!this.awaitingContinue) this.resumeClock(); }
    };
  }

  static BEST_KEY = 'time_attack_best_v1';

  get stage() { return document.getElementById('game-stage'); }

  loadBest() {
    try { return JSON.parse(localStorage.getItem(TimeAttackGame.BEST_KEY) || '{}') || {}; } catch (e) { return {}; }
  }

  init() {
    setGameHeader('Zamana Karşı', 'Süreyi seçin, seriyi koruyun, olabildiğince çok kelime bilin!');
    this.toggleTimer(false);
    window.addEventListener('keydown', this.keyHandler);
    document.addEventListener('visibilitychange', this.visibilityHandler);
    NightCourierGame.loadThree();   // süre seçilirken 3D kum saati insin
    if (WordStore.getWords().length === 0 || WordStore.getAllWords().length < 4) {
      this.stage.innerHTML = `<div class="text-center p-6 text-slate-300">Bu oyun için en az 4 kelime gerekli.
        <div class="mt-4"><button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-sm border border-slate-700">Menüye Dön</button></div></div>`;
      return;
    }
    this.renderDurationSelect();
  }

  toggleTimer(show) {
    const c = document.getElementById('game-timer-container');
    if (c) c.classList.toggle('hidden', !show);
  }

  static MODE_KEY = 'time_attack_mode_v1';

  renderDurationSelect() {
    this.phase = 'select';
    if (!this.mode) { try { this.mode = localStorage.getItem(TimeAttackGame.MODE_KEY) || 'classic'; } catch (e) { this.mode = 'classic'; } }
    const synOn = !!synonymModeWords(WordStore.getWords());
    if (synOn) this.mode = 'classic';
    const courier = this.mode === 'courier';
    const best = courier ? NightCourierGame.loadBest() : this.loadBest();
    const desc = { 30: 'Hızlı tur', 60: 'Klasik', 90: 'Uzun tur', 120: 'Maraton' };
    const modeBtn = (id, label) => `<button class="ta-mode flex-1 px-3 py-2 rounded-lg text-sm font-bold transition ${this.mode === id ? 'bg-red-500 text-white shadow' : 'text-slate-300 hover:bg-slate-700/70'}" data-mode="${id}">${label}</button>`;
    this.stage.innerHTML = `
      <div class="w-full max-w-xl flex flex-col items-center text-center animate-pop">
        <div class="w-16 h-16 rounded-2xl bg-red-500/20 text-red-400 mx-auto flex items-center justify-center mb-4">
          <i data-lucide="timer" class="w-8 h-8"></i>
        </div>
        <h3 class="text-2xl font-bold font-display text-white mb-3">Süre Seç</h3>
        ${synOn ? '<div class="syn-mode-chip mb-3">⇄ Eş anlamlı modu: kelimenin eş anlamlısını bulun</div>' : `
        <div class="w-full flex gap-1 p-1 rounded-xl bg-slate-800/80 border border-slate-700 mb-3">
          ${modeBtn('classic', '⏱ Klasik')}${modeBtn('courier', '🏃 Gece Kuryesi')}
        </div>`}
        <p class="text-slate-400 text-sm mb-6">${courier
          ? 'Neon çatılarda koşun: kapı gelmeden doğru anlamın şeridine geçin, bacadan zıplayın, ipin altından eğilin. Her 5 doğruda +2 sn, yanlışta −3 sn.'
          : 'Kum bitmeden bilebildiğiniz kadar kelime bilin. Her 5 doğruda +2 sn; yanlışta −3 sn, ama siz doğru cevabı okurken süre durur.'}</p>
        <div class="w-full grid grid-cols-2 gap-3 sm:gap-4">
          ${this.durations.map(sec => `
            <button class="ta-dur ta3d-dur group" data-duration="${sec}">
              <span class="text-3xl font-extrabold font-display text-white group-hover:text-red-300 transition">${sec}</span>
              <span class="text-xs font-semibold uppercase tracking-widest text-red-400">Saniye</span>
              <span class="text-[11px] text-slate-400 mt-1">${desc[sec]}${best[sec] ? ` · Rekor ${best[sec]}` : ''}</span>
            </button>`).join('')}
        </div>
        <button onclick="closeGame()" class="mt-6 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700 transition">Menüye Dön</button>
      </div>`;
    if (window.lucide) window.lucide.createIcons();
    this.stage.querySelectorAll('.ta-mode').forEach(btn => btn.addEventListener('click', () => {
      this.mode = btn.dataset.mode;
      try { localStorage.setItem(TimeAttackGame.MODE_KEY, this.mode); } catch (e) { /* yoksay */ }
      AudioService.playSfx('click');
      this.renderDurationSelect();
    }));
    this.stage.querySelectorAll('.ta-dur').forEach(btn => btn.addEventListener('click', () => {
      AudioService.playSfx('click');
      const sec = parseInt(btn.dataset.duration, 10);
      if (this.mode === 'courier') {
        this.destroy();
        const nc = new NightCourierGame();
        currentGameInstance = nc;
        nc.init(sec);
        return;
      }
      this.countdown(sec);
    }));
  }

  countdown(seconds) {
    this.phase = 'countdown';
    this._clearTimers();
    this._frame(seconds);
    let n = 3;
    const show = () => {
      if (this.phase !== 'countdown') return;
      if (n === 0) { this.startRound(seconds); return; }
      this._roll(`<span class="ta3d-count">${n}</span>`);
      AudioService.playSfx('click');
      n--;
      this._later(show, 600);
    };
    show();
  }

  startRound(seconds) {
    this.phase = 'play';
    this.duration = seconds;
    this.score = 0;
    this.correctCount = 0;
    this.wrongCount = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.bonusTime = 0;
    this.missed = new Map();      // kelime anahtarı → kelime (turda yanlış yapılanlar)
    this.fixed = new Set();       // kaçırılıp aynı turda doğru bilinenler
    this.saved = null;
    this.awaitingContinue = false;
    this.autoPaused = false;
    this.retryQueue = [];         // { word, dueAt } — birkaç soru sonra tekrar
    this.asked = 0;
    this.synMode = !!synonymModeWords(WordStore.getWords());
    this.queue = WordProgress.order(this.roundPool(), { gameType: 'time-attack', limit: 400 });
    this.endTime = Date.now() + seconds * 1000;
    this.pausedLeft = null;
    if (document.hidden) { this.autoPaused = true; this.pauseClock(); }
    if (this.scene3d) { this.scene3d.flip(); this.scene3d.flow(true); }
    this.toggleTimer(true);
    clearInterval(this.tick);
    this.tick = setInterval(() => this.updateClock(), 100);
    this.nextQuestion();
  }

  timeLeftMs() {
    return this.pausedLeft != null ? this.pausedLeft : Math.max(0, this.endTime - Date.now());
  }

  pauseClock() {
    if (this.pausedLeft == null) this.pausedLeft = this.timeLeftMs();
    if (this.scene3d) this.scene3d.flow(false);
  }
  resumeClock() {
    if (this.pausedLeft != null) { this.endTime = Date.now() + this.pausedLeft; this.pausedLeft = null; }
    if (this.scene3d) this.scene3d.flow(true);
  }
  addTime(ms) {
    if (ms > 0) this.bonusTime += ms / 1000;
    if (this.pausedLeft != null) this.pausedLeft = Math.max(0, this.pausedLeft + ms);
    else this.endTime += ms;
    this.updateClock();
  }

  updateClock() {
    if (this.phase !== 'play') return;
    const left = this.timeLeftMs();
    const sec = Math.ceil(left / 1000);
    const disp = document.getElementById('game-timer-display');
    if (disp) disp.textContent = sec;
    const lbl = document.getElementById('ta-label');
    if (lbl) lbl.textContent = sec + ' sn';
    const bar = document.getElementById('ta-bar');
    if (bar) bar.style.width = Math.min(100, left / (this.duration * 1000) * 100) + '%';
    const root = document.getElementById('ta-scene');
    if (root) root.parentElement.classList.toggle('low', sec <= 10);
    if (this.scene3d) this.scene3d.set(Math.min(1, left / (this.duration * 1000)), sec);
    if (left <= 0 && this.pausedLeft == null) this.finish();
  }

  multiplier() { return Math.min(4, 1 + Math.floor(this.combo / 3)); }

  pickWord() {
    // Önce zamanı gelmiş tekrarlar (kaçırılan kelimeler 3 soru sonra geri gelir)
    const i = this.retryQueue.findIndex(r => r.dueAt <= this.asked);
    if (i >= 0) return this.retryQueue.splice(i, 1)[0].word;
    if (!this.queue.length) this.queue = WordProgress.order(this.roundPool(), { gameType: 'time-attack', limit: 400 });
    return this.queue.shift();
  }

  // Eş Anlamlılarla Çalış açıksa yalnızca eş anlamlısı olan kelimeler
  roundPool() {
    return uniqueWords((this.synMode && synonymModeWords(WordStore.getWords())) || WordStore.getWords());
  }

  nextQuestion() {
    if (this.phase !== 'play') return;
    const word = this.pickWord();
    if (!word) { this.finish(); return; }
    this.asked++;
    if (this.synMode) {
      const sq = buildSynonymQuestion(word, 4);
      if (sq) { this.q = { word, dir: 'syn', syn: sq, options: sq.options, locked: false }; this.render(); return; }
    }
    const stage = WordProgress.stageOf ? WordProgress.stageOf(word) : 0;
    const dir = stage >= 2 && Math.random() < 0.5 ? 'tr-to-en' : 'en-to-tr';
    const side = dir === 'en-to-tr' ? 'tr' : 'en';
    const distractors = pickDistractorWords(WordStore.getQuizDistractorPool(), word, 3, side);
    const options = shuffleArray([
      { text: side === 'tr' ? askTr(word) : word.en, correct: true, word },
      ...distractors.map(d => ({ text: side === 'tr' ? askTr(d) : d.en, correct: false, word: d }))
    ]);
    this.q = { word, dir, options, locked: false };
    this.render();
  }

  // Sahne geri sayımda bir kez kurulur; sorular aynı bloğun yeni yüzüne yazılır
  _frame(seconds) {
    this._dispose3D();
    this.angle = 0;
    this.face = 0;
    this.stage.innerHTML = `
      <div class="mc3d ta3d w-full max-w-xl flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}" data-heat="1">
        <div class="ta3d-hud">
          <span class="ta3d-time"><i data-lucide="timer" class="w-4 h-4"></i> <span id="ta-label">${seconds} sn</span> <span id="ta-delta" class="ta3d-delta"></span></span>
          <span class="ta3d-streak">Seri <b id="ta-combo">0</b> <em id="ta-mult">x1</em></span>
        </div>
        <div class="ta3d-track"><div id="ta-bar" style="width:100%"></div></div>
        <div id="ta-scene" class="ta3d-scene">
          <div id="ta-glass" class="ta3d-glass" aria-hidden="true"></div>
          <div class="ta3d-stage">
            <div id="ta-tilt" class="ta3d-tilt">
              <div id="ta-block" class="ta3d-block">
                ${[0, 1, 2, 3].map(i => `<div class="ta3d-face" data-f="${i}" style="--a:${i * 90}deg"></div>`).join('')}
                <div class="ta3d-side l"></div><div class="ta3d-side r"></div>
              </div>
            </div>
          </div>
          <div id="ta-explain" class="bomb-explain ta3d-explain hidden"></div>
        </div>
        <div class="mc3d-options" id="ta-options">
          ${[0, 1, 2, 3].map(i => `<button class="game-option-btn mc3d-key" data-i="${i}" disabled>
            <span class="mc3d-cap"><span class="mc3d-letter">${i + 1}</span><span class="mc3d-text">&nbsp;</span></span></button>`).join('')}
        </div>
        <p class="mc3d-kbd mt-3 text-[11px] text-slate-500">Klavye: 1-2-3-4 ile seç • yanlıştan sonra R ile dinle, Enter ile devam</p>
      </div>`;
    if (window.lucide) window.lucide.createIcons();
    this.stage.querySelectorAll('#ta-options .game-option-btn').forEach(btn =>
      btn.addEventListener('click', () => this.answer(parseInt(btn.dataset.i, 10))));
    attachCardTilt(document.getElementById('ta-scene'), document.getElementById('ta-tilt'), this.reducedMotion);
    const wrap = document.getElementById('ta-glass');
    NightCourierGame.loadThree().then(T => {
      if (!wrap || !wrap.isConnected || this.scene3d || (this.phase !== 'countdown' && this.phase !== 'play')) return;
      if (!T) { wrap.classList.add('hidden'); return; }
      try {
        this.scene3d = new HourglassScene3D(T, wrap, this.reducedMotion);
        if (this.phase === 'play') { this.updateClock(); this.scene3d.flow(this.pausedLeft == null); }
      } catch (e) { console.warn('3D kum saati açılamadı:', e); this.scene3d = null; wrap.classList.add('hidden'); }
    });
  }

  _dispose3D() { if (this.scene3d) { this.scene3d.dispose(); this.scene3d = null; } }

  // Bloğu bir çeyrek yuvarlayıp yeni yüze yazar. Uzun anlam için blok büyür; metin kesilmez.
  _roll(html) {
    const block = document.getElementById('ta-block');
    const scene = document.getElementById('ta-scene');
    if (!block || !scene) return;
    const prev = this.face;
    this.face = (this.face + 1) % 4;
    // Üstte kalan eski yüzün yazısı dönüş bitince silinir
    this._later(() => { const o = block.querySelector(`[data-f="${prev}"]`); if (o && this.face !== prev) o.innerHTML = ''; }, 430);
    const f = block.querySelector(`[data-f="${this.face}"]`);
    f.innerHTML = `<div class="ta3d-inner">${html}</div>`;
    const base = parseFloat(getComputedStyle(scene).getPropertyValue('--base')) || 180;
    scene.style.setProperty('--h', Math.max(base, f.firstElementChild.offsetHeight + 22) + 'px');
    this.angle -= 90;
    block.style.transform = `translateZ(calc(var(--h) / -2)) rotateX(${this.angle}deg)`;
    block.querySelectorAll('.ta3d-face').forEach(x => x.setAttribute('aria-hidden', x === f ? 'false' : 'true'));
  }

  render() {
    const { word, dir, options } = this.q;
    if (!document.getElementById('ta-block')) this._frame(this.duration);
    const text = dir === 'tr-to-en' ? askTr(word) : word.en;
    const st = WordProgress.stageOf(word);
    const len = Math.max(6, ...String(text || '').split(/\s+/).map(x => x.length));
    this._roll(`
      <span class="ta3d-ask">${dir === 'syn' ? 'Eş anlamlısı hangisi?' : dir === 'en-to-tr' ? 'Türkçesi hangisi?' : 'İngilizcesi hangisi?'}</span>
      <h2 class="ta3d-word ${dir === 'tr-to-en' ? 'tr' : ''}" style="--len:${len}">${escapeHtml(text)}</h2>
      <span class="ta3d-stagename">${WordProgress.STAGE_ICONS[st]} ${WordProgress.STAGE_NAMES[st]}</span>`);
    this.stage.querySelectorAll('#ta-options .game-option-btn').forEach((b, i) => {
      const o = options[i];
      b.className = 'game-option-btn mc3d-key';
      b.disabled = !o;
      b.classList.toggle('hidden', !o);
      if (o) b.querySelector('.mc3d-text').textContent = o.text;
    });
    const ex = document.getElementById('ta-explain');
    if (ex) { ex.classList.add('hidden'); ex.innerHTML = ''; }
    this._hud();
    this.updateClock();
  }

  _hud() {
    updateGameScore(this.score);
    const mult = this.multiplier();
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('ta-combo', this.combo);
    set('ta-mult', 'x' + mult);
    const root = this.stage && this.stage.querySelector('.ta3d');
    if (root) root.dataset.heat = mult;     // seri arttıkça blok ısınır
  }

  // Soru değişse de yazı görünür kalır (eskiden 0,26 sn'de siliniyordu)
  flashDelta(text, good) {
    const el = document.getElementById('ta-delta');
    if (!el) return;
    el.textContent = text;
    el.className = 'ta3d-delta';
    void el.offsetWidth;
    el.className = `ta3d-delta show ${good ? 'good' : 'bad'}`;
    if (this.scene3d) this.scene3d.burst(good ? 'gain' : 'loss');
  }

  answer(i) {
    if (!this.q || this.q.locked || this.phase !== 'play' || !this.q.options[i] || document.hidden) return;
    if (this.timeLeftMs() <= 0) { this.finish(); return; }
    this.q.locked = true;
    const { word, dir, options } = this.q;
    const skill = dir === 'tr-to-en' ? 'recall' : 'recognition';
    const btns = this.stage.querySelectorAll('#ta-options .game-option-btn');
    const key = WordProgress.key(word);
    btns.forEach((b, k) => {
      b.disabled = true;
      b.classList.add(options[k] && options[k].correct ? 'correct' : k === i ? 'wrong' : 'dim');
    });
    if (options[i].correct) {
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.correctCount++;
      this.score += 10 * this.multiplier();
      AudioService.playSfx('correct');
      if (this.missed.has(key)) this.fixed.add(key);
      // Bu turda kaçırılmış kelimenin cevabı az önce görüldü: hafızayı ilerletmez
      WordStore.recordSuccess(word.id, 'time-attack', this.missed.has(key) ? 'practice' : skill);
      if (this.combo % 5 === 0) { this.addTime(2000); this.flashDelta('+2 sn', true); }
      this._hud();
      this._later(() => this.nextQuestion(), 260);
      return;
    }
    this.combo = 0;
    this.wrongCount++;
    AudioService.playSfx('wrong');
    if (!this.missed.has(key)) {
      this.missed.set(key, word);
      WordStore.recordMistake(word.id, 'time-attack', skill); // turda kelime başına 1 kez
      if (dir !== 'syn') Confused.add(word, options[i].word);
    }
    this.retryQueue.push({ word, dueAt: this.asked + 3 });
    this.pauseClock();                       // öğrenme anı: "Devam" denene kadar sayaç durur
    this.addTime(-3000);                     // önce durdur: son 3 sn'de de açıklama görünsün
    this.flashDelta('−3 sn', false);
    this._hud();
    this._later(() => this._explain(options[i]), this.reducedMotion ? 0 : 380);
  }

  _explain(chosen) {
    const el = document.getElementById('ta-explain');
    if (!el || !this.q) return;
    const { word, syn } = this.q;
    const cw = chosen && chosen.word;
    const last = this.timeLeftMs() <= 0;
    el.innerHTML = `
      <p class="bomb-explain-top">Süre durdu${last ? ' · bu son soruydu' : ' · kelime birazdan geri gelecek'}</p>
      <p class="bomb-explain-main">${syn ? escapeHtml(synonymExplainText(syn)) : `<b>${escapeHtml(word.en)}</b> = ${escapeHtml(word.tr)}`}</p>
      ${cw ? `<p class="bomb-explain-sub">Seçtiğiniz: <b>${escapeHtml(cw.en)}</b> = ${escapeHtml(cw.tr)}</p>` : ''}
      <div class="flex flex-wrap items-center justify-center gap-2 mt-3">
        <button id="ta-listen" class="mc3d-listen" title="Dinle (R)"><i data-lucide="volume-2" class="w-4 h-4"></i> Dinle</button>
        <button id="ta-continue" class="mc3d-continue">${last ? 'Sonucu Gör' : 'Devam'} <span>Enter ↵</span></button>
      </div>`;
    el.classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
    this.awaitingContinue = true;
    document.getElementById('ta-listen').addEventListener('click', () => AudioService.speak(word.en));
    const c = document.getElementById('ta-continue');
    c.addEventListener('click', () => this._continue());
    c.focus({ preventScroll: true });
    keepSceneVisible(document.getElementById('ta-scene'), this.reducedMotion);
  }

  _continue() {
    if (!this.awaitingContinue || this.phase !== 'play') return;
    this.awaitingContinue = false;
    this.resumeClock();
    if (this.timeLeftMs() <= 0) { this.finish(); return; }
    this.nextQuestion();
  }

  _later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
  _clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; }

  onKey(e) {
    // e.repeat: tuşa basılı tutmak sonraki soruları kendiliğinden cevaplamasın
    if (this.phase !== 'play' || !this.q || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.awaitingContinue) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); this._continue(); }
      else if (String(e.key).toLowerCase() === 'r') { e.preventDefault(); AudioService.speak(this.q.word.en); }
      return;
    }
    if (this.q.locked) return;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= this.q.options.length) { e.preventDefault(); this.answer(n - 1); }
  }

  // Skor ve rekor tur başına bir kez yazılır; yarıda çıkılırsa da kaybolmaz
  _save() {
    if (this.saved) return this.saved;
    const best = this.loadBest();
    const prev = best[this.duration] || 0;
    this.saved = { prev, isRecord: this.score > prev };
    if (this.saved.isRecord) {
      best[this.duration] = this.score;
      try { localStorage.setItem(TimeAttackGame.BEST_KEY, JSON.stringify(best)); } catch (e) { /* yoksay */ }
    }
    try { if (AuthStore && AuthStore.user && AuthStore.user.id) AuthStore.recordStatToBackend('time-attack', this.score, []); } catch (e) { /* yoksay */ }
    WordProgress.flush();
    return this.saved;
  }

  finish() {
    if (this.phase !== 'play') return;
    this.phase = 'over';
    this.awaitingContinue = false;
    clearInterval(this.tick);
    this._clearTimers();
    this._dispose3D();
    this.toggleTimer(false);
    AudioService.playSfx('win');
    const { prev, isRecord } = this._save();
    const total = this.correctCount + this.wrongCount;
    const acc = total ? Math.round(this.correctCount / total * 100) : 0;
    const missed = Array.from(this.missed.values());
    const stat = (label, val, cls) => `<div class="mc3d-stat"><p>${label}</p><b class="${cls}">${val}</b></div>`;
    this.stage.innerHTML = `
      <div class="mc3d text-center w-full max-w-lg mx-auto flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">
        <div class="mc3d-medal-scene">
          <div class="mc3d-medal ${isRecord ? 'gold' : acc >= 70 ? 'silver' : ''}" style="--pct:${acc}">
            <div class="mc3d-medal-face"><span class="mc3d-medal-pct">${this.score}</span><span class="mc3d-medal-sub">${isRecord ? 'yeni rekor' : 'puan'}</span></div>
          </div>
        </div>
        <h3 class="text-2xl font-bold font-display text-white mb-1">Süre Doldu!</h3>
        <p class="text-slate-400 text-sm mb-4">${this.duration} saniyede ${this.correctCount} doğru.${isRecord ? (prev ? ` Eski rekorunuz ${prev}.` : '') : ` Rekorunuz ${prev}.`}</p>
        <div class="w-full grid grid-cols-4 gap-2.5 mb-6">
          ${stat('Başarı', '%' + acc, 'text-white')}${stat('Yanlış', this.wrongCount, 'text-rose-300')}
          ${stat('En iyi seri', this.maxCombo, 'text-amber-300')}${stat('Kazanılan', '+' + this.bonusTime + ' sn', 'text-emerald-300')}
        </div>
        ${missed.length ? `
          <p class="w-full text-xs text-slate-400 text-left mb-1.5">Kaçırdığınız kelimeler (${missed.length})</p>
          <div class="w-full space-y-1.5 max-h-56 overflow-y-auto mb-4 text-left">
            ${missed.map(w => `<div class="px-3 py-2 rounded-lg bg-slate-900/70 border border-rose-500/30 text-sm">
              <b class="text-rose-300">${escapeHtml(w.en)}</b> <span class="text-slate-300">— ${escapeHtml(w.tr)}</span>${this.fixed.has(WordProgress.key(w)) ? ' <span class="text-emerald-300 text-xs">düzeltildi</span>' : ''}</div>`).join('')}
          </div>` : total ? '<p class="text-sm text-emerald-300 mb-4">Hiç kaçırdığınız kelime yok!</p>' : ''}
        <div class="flex items-center justify-center gap-2 flex-wrap">
          ${missed.length ? '<button id="ta-study" class="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm">Kaçırdıklarımı Çalış</button>' : ''}
          <button id="ta-replay" class="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-sm">Tekrar Dene</button>
          <button id="ta-change" class="px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-semibold text-sm">Süre Değiştir</button>
          <button onclick="closeGame()" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700">Menüye Dön</button>
        </div>
      </div>`;
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    on('ta-replay', () => this.countdown(this.duration));
    on('ta-change', () => this.renderDurationSelect());
    on('ta-study', () => {
      this.destroy();
      currentGameInstance = new ReviewCenterGame(missed);
      currentGameInstance.init();
    });
  }

  destroy() {
    if (this.phase === 'play' && this.score > 0) this._save();
    this.phase = 'destroyed';
    clearInterval(this.tick);
    this._clearTimers();
    this._dispose3D();
    window.removeEventListener('keydown', this.keyHandler);
    document.removeEventListener('visibilitychange', this.visibilityHandler);
    this.toggleTimer(false);
  }
}

GAMES['time-attack'] = TimeAttackGame;

// ============================================================================
// GECE KURYESİ — 3D SAHNE (Three.js, /vendor/three-bundle.min.js, yalnızca bu oyunda yüklenir)
// Oyun mantığı NightCourierGame'de kalır; bu sınıf her karede durumu okuyup çizer.
// Mantıksal z (0 = oyuncu, ZFAR = ufuk) → dünya z = −z. Şerit x = (şerit−1) × LANE.
// ============================================================================
class CourierScene3D {
  constructor(T, wrap, game) {
    this.T = T;
    this.game = game;
    this.wrap = wrap;
    this.LANE = 2.3;
    this.t = 0;
    this.objects = new Map();         // mantık nesnesi → mesh (engel/para)
    this.disposables = [];
    this.mobile = window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : false;
    this.frameTimes = [];
    this.lowQuality = false;

    const r = this.renderer = new T.WebGLRenderer({ antialias: !this.mobile, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 2));
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.outputColorSpace = T.SRGBColorSpace;
    this.canvas = r.domElement;
    this.canvas.className = 'block w-full rounded-xl';
    this.canvas.style.touchAction = 'none';
    this.canvas.id = 'nc-canvas';
    wrap.insertBefore(this.canvas, wrap.firstChild);

    const scene = this.scene = new T.Scene();
    scene.background = this.gradientTexture(['#05030f', '#1a0b3d', '#4c1d95', '#be185d'], [0, 0.45, 0.8, 1]);
    scene.fog = new T.FogExp2(0x1a0b3d, 0.016);
    this.camera = new T.PerspectiveCamera(60, 1, 0.1, 600);
    this.camera.position.set(0, 3.3, 6.4);

    scene.add(new T.HemisphereLight(0x9f7aea, 0x0b0820, 1.1));
    const moonLight = new T.DirectionalLight(0xc7d2fe, 1.4);
    moonLight.position.set(-6, 12, 4);
    scene.add(moonLight);
    this.runnerLight = new T.PointLight(0x22d3ee, 6, 9, 2);
    scene.add(this.runnerLight);

    this.buildSky();
    this.buildTrack();
    this.buildCity();
    this.buildRunner();
    this.buildGate();
    this.buildParticles();
    this.buildSpeedLines();

    this.composer = null;
    this.setupBloom();
    this.resize(game.W || wrap.clientWidth || 600, game.H || 360);
  }

  // --- yardımcılar --------------------------------------------------------------
  track(o) { this.disposables.push(o); return o; }

  canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const tex = new this.T.CanvasTexture(c);
    tex.colorSpace = this.T.SRGBColorSpace;
    tex.anisotropy = 4;
    return this.track(tex);
  }

  gradientTexture(colors, stops) {
    return this.canvasTex(4, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      colors.forEach((c, i) => g.addColorStop(stops[i], c));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });
  }

  windowTexture(seed) {
    return this.canvasTex(128, 256, (ctx, w, h) => {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
      const pal = ['#fde68a', '#fbbf24', '#f9a8d4', '#67e8f9', '#fef3c7'];
      for (let y = 6; y < h - 6; y += 14) {
        for (let x = 6; x < w - 6; x += 14) {
          const r = Math.abs(Math.sin(seed * 91.7 + x * 12.9898 + y * 78.233)) % 1;
          if (r < 0.3) { ctx.fillStyle = pal[Math.floor(r * 100) % pal.length]; ctx.fillRect(x, y, 8, 9); }
        }
      }
    });
  }

  textTexture(text, opts = {}) {
    const w = opts.w || 512, h = opts.h || 256;
    return this.canvasTex(w, h, (ctx) => {
      if (opts.bg) { ctx.fillStyle = opts.bg; ctx.fillRect(0, 0, w, h); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${opts.size || 120}px system-ui, sans-serif`;
      ctx.shadowColor = opts.color || '#f0abfc'; ctx.shadowBlur = 24;
      ctx.fillStyle = opts.color || '#f0abfc';
      ctx.fillText(text, w / 2, h / 2);
      ctx.shadowBlur = 0; ctx.fillStyle = '#fff';
      ctx.globalAlpha = 0.85; ctx.fillText(text, w / 2, h / 2);
    });
  }

  wrapLines(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/);
    const lines = []; let cur = '';
    for (const wd of words) {
      const t = cur ? cur + ' ' + wd : wd;
      if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = wd; }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // Kapı paneli: neon çerçeve + seçeneğin TAMAMI (gerekirse küçülerek satırlara bölünür)
  panelTexture(text, color) {
    return this.canvasTex(512, 400, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(15,10,40,0.92)'); g.addColorStop(1, 'rgba(30,12,60,0.92)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(10, 10, w - 20, h - 20, 28) : ctx.rect(10, 10, w - 20, h - 20); ctx.fill();
      ctx.lineWidth = 12; ctx.strokeStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 30;
      ctx.stroke(); ctx.shadowBlur = 0;
      let size = 84, lines;
      do {
        ctx.font = `800 ${size}px system-ui, sans-serif`;
        lines = this.wrapLines(ctx, text, w - 70);
        size -= 4;
      } while ((lines.length * size * 1.18 > h - 70 || lines.some(l => ctx.measureText(l).width > w - 60)) && size > 26);
      size += 4;
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const lh = size * 1.18, y0 = h / 2 - (lines.length - 1) * lh / 2;
      lines.forEach((ln, i) => ctx.fillText(ln, w / 2, y0 + i * lh));
    });
  }

  std(color, extra = {}) { return this.track(new this.T.MeshStandardMaterial(Object.assign({ color, roughness: 0.8, metalness: 0.1 }, extra))); }
  basic(color, extra = {}) { return this.track(new this.T.MeshBasicMaterial(Object.assign({ color }, extra))); }
  geo(g) { return this.track(g); }

  laneX(l) { return (l - 1) * this.LANE; }

  // --- gökyüzü ---------------------------------------------------------------------
  buildSky() {
    const T = this.T;
    const n = 500, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, e = 0.12 + Math.random() * 1.2, R = 380;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * R; pos[i * 3 + 1] = Math.sin(e) * R * 0.6 + 20; pos[i * 3 + 2] = -Math.abs(Math.sin(a) * Math.cos(e) * R) - 40;
    }
    const sg = this.geo(new T.BufferGeometry()); sg.setAttribute('position', new T.BufferAttribute(pos, 3));
    this.stars = new T.Points(sg, this.track(new T.PointsMaterial({ color: 0xe0e7ff, size: 1.4, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 })));
    this.scene.add(this.stars);
    const moon = new T.Mesh(this.geo(new T.SphereGeometry(14, 32, 16)), this.basic(0xfff1c1, { fog: false }));
    moon.position.set(90, 95, -330);
    this.scene.add(moon);
    const halo = new T.Sprite(this.track(new T.SpriteMaterial({ map: this.canvasTex(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,240,200,0.7)'); g.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }), fog: false, transparent: true, depthWrite: false })));
    halo.scale.set(110, 110, 1); halo.position.copy(moon.position);
    this.scene.add(halo);
    // uzak şehir silueti
    const sky = new T.Mesh(this.geo(new T.PlaneGeometry(900, 160)), this.basic(0xffffff, { fog: false, transparent: true, map: this.canvasTex(1024, 180, (ctx, w, h) => {
      let x = 0;
      while (x < w) {
        const bw = 14 + Math.random() * 40, bh = 30 + Math.random() * 140;
        ctx.fillStyle = '#120a2a'; ctx.fillRect(x, h - bh, bw, bh);
        for (let k = 0; k < bw * bh / 90; k++) {
          ctx.fillStyle = Math.random() < 0.3 ? 'rgba(244,114,182,0.8)' : 'rgba(253,224,71,0.7)';
          ctx.fillRect(x + 2 + Math.random() * (bw - 5), h - bh + 3 + Math.random() * (bh - 6), 2, 2);
        }
        x += bw + Math.random() * 4;
      }
    }) }));
    sky.position.set(0, 18, -360);
    this.scene.add(sky);
  }

  // --- çatı yolu (geri dönüşümlü bloklar) ------------------------------------------
  buildTrack() {
    const T = this.T;
    this.SEG = 26; this.NSEG = 8;
    const roofMat = this.std(0x221c48, { roughness: 0.95 });
    const tileTex = this.canvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#2a2356'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(0, i * 64); ctx.lineTo(w, i * 64); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, h); ctx.stroke(); }
      for (let i = 0; i < 400; i++) { ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    });
    tileTex.wrapS = tileTex.wrapT = T.RepeatWrapping; tileTex.repeat.set(3, 7);
    roofMat.map = tileTex;
    const bodyMats = [0, 1, 2].map(i => {
      const tex = this.windowTexture(i + 1); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(2, 4);
      return this.std(0x0d0a24, { emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 });
    });
    const neonA = this.basic(0xe879f9), neonB = this.basic(0x22d3ee);
    const laneMat = this.basic(0x67e8f9, { transparent: true, opacity: 0.35 });
    const plankMat = this.std(0x5b3a1e, { roughness: 1 });
    const roofG = this.geo(new T.BoxGeometry(11, 0.5, this.SEG - 1.4));
    const bodyG = this.geo(new T.BoxGeometry(10.6, 40, this.SEG - 1.6));
    const parapetG = this.geo(new T.BoxGeometry(0.35, 0.5, this.SEG - 1.4));
    const stripG = this.geo(new T.BoxGeometry(0.08, 0.08, this.SEG - 1.4));
    const laneG = this.geo(new T.PlaneGeometry(0.06, this.SEG - 1.4));
    const plankG = this.geo(new T.BoxGeometry(7.2, 0.12, 1.8));
    this.decoKit = {
      ac: { g: this.geo(new T.BoxGeometry(1.1, 0.8, 0.9)), m: this.std(0x64748b, { metalness: 0.6, roughness: 0.4 }) },
      fan: { g: this.geo(new T.CylinderGeometry(0.32, 0.32, 0.05, 16)), m: this.std(0x1e293b) },
      mast: { g: this.geo(new T.CylinderGeometry(0.04, 0.06, 3.2, 6)), m: this.std(0x94a3b8, { metalness: 0.8 }) },
      blink: { g: this.geo(new T.SphereGeometry(0.11, 8, 6)), m: this.basic(0xff2d55) },
      tank: { g: this.geo(new T.CylinderGeometry(0.75, 0.75, 1.5, 16)), m: this.std(0x7c4a2d, { roughness: 0.9 }) },
      tankLeg: { g: this.geo(new T.BoxGeometry(0.1, 0.9, 0.1)), m: this.std(0x334155) }
    };
    this.blinkers = [];
    this.segments = [];
    for (let i = 0; i < this.NSEG; i++) {
      const g = new T.Group();
      const roof = new T.Mesh(roofG, roofMat); roof.position.y = -0.25; g.add(roof);
      const body = new T.Mesh(bodyG, bodyMats[i % 3]); body.position.y = -20.5; g.add(body);
      [-1, 1].forEach(sg => {
        const p = new T.Mesh(parapetG, this.std(0x2e2760)); p.position.set(sg * 5.35, 0.25, 0); g.add(p);
        const s = new T.Mesh(stripG, sg < 0 ? neonA : neonB); s.position.set(sg * 5.35, 0.52, 0); g.add(s);
        const e = new T.Mesh(stripG, sg < 0 ? neonA : neonB); e.position.set(sg * 5.5, -0.45, 0); g.add(e);
      });
      [-0.5, 0.5].forEach(k => { const l = new T.Mesh(laneG, laneMat); l.rotation.x = -Math.PI / 2; l.position.set(k * this.LANE, 0.01, 0); g.add(l); });
      const plank = new T.Mesh(plankG, plankMat); plank.position.set(0, -0.1, -this.SEG / 2); g.add(plank);
      g.userData.deco = new T.Group(); g.add(g.userData.deco);
      g.position.z = -i * this.SEG + 4;
      this.decorate(g);
      this.scene.add(g);
      this.segments.push(g);
    }
  }

  decorate(seg) {
    const T = this.T, k = this.decoKit, d = seg.userData.deco;
    while (d.children.length) d.remove(d.children[0]);
    this.blinkers = this.blinkers.filter(b => b.parent && b.parent.parent !== seg);
    [-1, 1].forEach(sg => {
      const n = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) {
        const z = -this.SEG / 2 + 3 + Math.random() * (this.SEG - 6), x = sg * (4.4 + Math.random() * 0.4);
        const r = Math.random();
        if (r < 0.45) {
          const ac = new T.Mesh(k.ac.g, k.ac.m); ac.position.set(x, 0.4, z); d.add(ac);
          const fan = new T.Mesh(k.fan.g, k.fan.m); fan.position.set(x, 0.83, z); fan.userData.spin = true; d.add(fan);
        } else if (r < 0.75) {
          const m = new T.Mesh(k.mast.g, k.mast.m); m.position.set(x, 1.6, z); d.add(m);
          const b = new T.Mesh(k.blink.g, k.blink.m); b.position.set(x, 3.25, z); d.add(b); this.blinkers.push(b);
        } else {
          const t = new T.Mesh(k.tank.g, k.tank.m); t.position.set(x, 1.65, z); d.add(t);
          [-0.4, 0.4].forEach(o => { const l = new T.Mesh(k.tankLeg.g, k.tankLeg.m); l.position.set(x + o, 0.45, z); d.add(l); });
        }
      }
    });
  }

  // --- yan binalar, neon tabelalar, kelime panosu ----------------------------------
  buildCity() {
    const T = this.T;
    const box = this.geo(new T.BoxGeometry(1, 1, 1));
    const mats = [1, 2, 3, 4].map(i => {
      const tex = this.windowTexture(10 + i); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(3, 8);
      return this.std(0x0a0820, { emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.42 });
    });
    const signWords = ['YDS', 'KELİME', 'OKU', 'LEARN', 'GECE', 'NEON', 'WORD'];
    const signCols = ['#f472b6', '#22d3ee', '#a3e635', '#fbbf24', '#c084fc'];
    this.signMats = signWords.map((w, i) => this.basic(0xffffff, { map: this.textTexture(w, { color: signCols[i % signCols.length], size: w.length > 4 ? 96 : 140 }), transparent: true, toneMapped: false, depthWrite: false }));
    this.signG = this.geo(new T.PlaneGeometry(1, 0.5));
    this.city = [];
    for (let i = 0; i < 34; i++) {
      const sg = i % 2 ? 1 : -1;
      const b = new T.Mesh(box, mats[i % 4]);
      b.userData.side = sg;
      this.placeBuilding(b, -Math.random() * 200 + 10);
      this.scene.add(b);
      this.city.push(b);
    }
    // Öğrendiğin son kelimeyi gösteren dev pano
    this.billboard = new T.Group();
    const frame = new T.Mesh(this.geo(new T.BoxGeometry(8.4, 3.4, 0.3)), this.std(0x1e1b4b, { metalness: 0.5 }));
    this.billboardMat = this.basic(0xffffff, { toneMapped: false });
    this.billboardMat.map = this.billboardTexture('Gece Kuryesi', 'İyi teslimatlar!');
    const face = new T.Mesh(this.geo(new T.PlaneGeometry(8, 3)), this.billboardMat); face.position.z = 0.16;
    const pole = new T.Mesh(this.geo(new T.BoxGeometry(0.3, 6, 0.3)), this.std(0x334155));
    pole.position.y = -4.5;
    this.billboard.add(frame, face, pole);
    this.billboard.position.set(-9.5, 7.5, -90);
    this.billboard.rotation.y = 0.45;
    this.scene.add(this.billboard);
    this.lastLearned = null;
  }

  billboardTexture(top, bottom) {
    return this.canvasTex(1024, 384, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#1e0b3a'); g.addColorStop(1, '#0b1d3a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 14; ctx.shadowColor = '#e879f9'; ctx.shadowBlur = 30;
      ctx.strokeRect(14, 14, w - 28, h - 28); ctx.shadowBlur = 0;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 110px system-ui, sans-serif'; ctx.fillStyle = '#fef08a';
      ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 20;
      ctx.fillText(top, w / 2, h * 0.36, w - 80); ctx.shadowBlur = 0;
      let size = 64; ctx.font = `700 ${size}px system-ui, sans-serif`;
      let lines = this.wrapLines(ctx, bottom, w - 100);
      while (lines.length > 2 && size > 30) { size -= 4; ctx.font = `700 ${size}px system-ui, sans-serif`; lines = this.wrapLines(ctx, bottom, w - 100); }
      ctx.fillStyle = '#e0f2fe';
      lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, w / 2, h * 0.68 + (i - (Math.min(3, lines.length) - 1) / 2) * size * 1.1, w - 80));
    });
  }

  placeBuilding(b, z) {
    const sg = b.userData.side;
    const w = 6 + Math.random() * 10, d = 6 + Math.random() * 12, h = 28 + Math.random() * 52;
    b.scale.set(w, h, d);
    b.position.set(sg * (14 + w / 2 + Math.random() * 20), -48 + h / 2 + Math.random() * 12, z - d / 2);
    if (b.userData.sign) { b.remove(b.userData.sign); b.userData.sign = null; }
    if (Math.random() < 0.35) {
      const m = new this.T.Mesh(this.signG, this.signMats[Math.floor(Math.random() * this.signMats.length)]);
      // ölçeklenmiş kutuya bağlı: yerel ölçeği tersine çevir
      const sw = 7 + Math.random() * 4;
      m.scale.set(sw / w, sw * 0.5 / h, 1);
      m.position.set(-sg * 0.51, 0.3 - Math.random() * 0.2, 0);
      m.rotation.y = -sg * Math.PI / 2;
      m.userData.flicker = Math.random() * 10;
      b.add(m);
      b.userData.sign = m;
    }
  }

  // --- kurye karakteri --------------------------------------------------------------
  buildRunner() {
    const T = this.T;
    const R = this.runner = new T.Group();
    const jacket = this.std(0x0891b2, { roughness: 0.6 });
    const pants = this.std(0x1e293b, { roughness: 0.9 });
    const skin = this.std(0xf2c79b, { roughness: 0.7 });
    const helmetM = this.std(0xe11d48, { roughness: 0.35, metalness: 0.3 });
    const reflective = this.basic(0xfef08a);
    this.body = new T.Group(); R.add(this.body);
    const torso = new T.Mesh(this.geo(new T.CapsuleGeometry(0.3, 0.45, 6, 12)), jacket); torso.position.y = 1.28; this.body.add(torso);
    const bag = new T.Mesh(this.geo(new T.BoxGeometry(0.66, 0.62, 0.42)), this.std(0xf97316, { roughness: 0.5 }));
    bag.position.set(0, 1.36, 0.36); this.body.add(bag);
    const strip = new T.Mesh(this.geo(new T.BoxGeometry(0.67, 0.07, 0.43)), reflective); strip.position.set(0, 1.2, 0.36); this.body.add(strip);
    const logo = new T.Mesh(this.geo(new T.PlaneGeometry(0.46, 0.3)), this.basic(0xffffff, { map: this.textTexture('EW', { color: '#7c2d12', size: 150, w: 256, h: 160 }), transparent: true }));
    logo.position.set(0, 1.45, 0.575); this.body.add(logo);
    this.head = new T.Group(); this.head.position.y = 1.86; this.body.add(this.head);
    this.head.add(new T.Mesh(this.geo(new T.SphereGeometry(0.22, 16, 12)), skin));
    const helmet = new T.Mesh(this.geo(new T.SphereGeometry(0.255, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), helmetM);
    helmet.position.y = 0.03; this.head.add(helmet);
    const hstripe = new T.Mesh(this.geo(new T.TorusGeometry(0.235, 0.025, 6, 24)), this.basic(0x22d3ee));
    hstripe.rotation.x = Math.PI / 2; hstripe.position.y = 0.05; this.head.add(hstripe);
    const limb = (len, r, mat) => {
      const pivot = new T.Group();
      const m = new T.Mesh(this.geo(new T.CapsuleGeometry(r, len, 4, 8)), mat);
      m.position.y = -len / 2 - r; pivot.add(m);
      return pivot;
    };
    this.armL = limb(0.42, 0.085, jacket); this.armL.position.set(-0.4, 1.58, 0); this.body.add(this.armL);
    this.armR = limb(0.42, 0.085, jacket); this.armR.position.set(0.4, 1.58, 0); this.body.add(this.armR);
    this.legL = limb(0.55, 0.11, pants); this.legL.position.set(-0.16, 0.9, 0); this.body.add(this.legL);
    this.legR = limb(0.55, 0.11, pants); this.legR.position.set(0.16, 0.9, 0); this.body.add(this.legR);
    const shoeG = this.geo(new T.BoxGeometry(0.2, 0.12, 0.34)), shoeM = this.std(0xf8fafc);
    [this.legL, this.legR].forEach(l => { const s = new T.Mesh(shoeG, shoeM); s.position.set(0, -0.84, -0.06); l.add(s); });
    const shadow = new T.Mesh(this.geo(new T.PlaneGeometry(1.3, 1.3)), this.basic(0x000000, { transparent: true, depthWrite: false, map: this.canvasTex(64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }) }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02;
    this.shadow = shadow;
    this.scene.add(shadow);
    this.scene.add(R);
    this.runPhase = 0;
  }

  // --- kapı -------------------------------------------------------------------------
  buildGate() {
    const T = this.T;
    const G = this.gateGroup = new T.Group();
    const pillarM = this.std(0x312e81, { metalness: 0.6, roughness: 0.4 });
    const pG = this.geo(new T.BoxGeometry(0.35, 3.4, 0.35));
    [-1, 1].forEach(sg => { const p = new T.Mesh(pG, pillarM); p.position.set(sg * 3.75, 1.7, 0); G.add(p); });
    const beam = new T.Mesh(this.geo(new T.BoxGeometry(7.85, 0.3, 0.35)), pillarM); beam.position.y = 3.35; G.add(beam);
    const glow = new T.Mesh(this.geo(new T.BoxGeometry(7.9, 0.06, 0.37)), this.basic(0xf0abfc)); glow.position.y = 3.18; G.add(glow);
    this.panelG = this.geo(new T.PlaneGeometry(2.15, 1.68));
    this.panels = [0, 1, 2].map(i => {
      const m = new T.Mesh(this.panelG, new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, toneMapped: false, depthWrite: false }));
      this.track(m.material);
      m.position.set(this.laneX(i), 1.75, 0);
      G.add(m);
      return m;
    });
    G.visible = false;
    this.scene.add(G);
    this.gateRef = null;
  }

  setGate(gate) {
    this.gateRef = gate;
    this.panels.forEach((p, i) => {
      if (p.material.map) { p.material.map.dispose(); this.disposables = this.disposables.filter(d => d !== p.material.map); }
      p.material.map = gate && gate.options[i] ? this.panelTexture(gate.options[i].text, NightCourierGame.LANE_COLORS[i]) : null;
      p.material.color.set(0xffffff);
      p.material.opacity = 1;
      p.material.needsUpdate = true;
      p.visible = true;
      p.scale.set(1, 1, 1);
    });
  }

  // --- parçacıklar (InstancedMesh havuzu) ---------------------------------------------
  buildParticles() {
    const T = this.T;
    this.PN = 260;
    this.pMesh = new T.InstancedMesh(this.geo(new T.BoxGeometry(0.12, 0.12, 0.12)), this.basic(0xffffff, { toneMapped: false }), this.PN);
    this.pMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.pData = Array.from({ length: this.PN }, () => ({ life: 0, p: new T.Vector3(), v: new T.Vector3(), s: 1, rot: 0 }));
    const col = new T.Color(0xffffff);
    for (let i = 0; i < this.PN; i++) this.pMesh.setColorAt(i, col);
    this.pMesh.frustumCulled = false;
    this.scene.add(this.pMesh);
    this.pNext = 0;
    this.tmpM = new T.Matrix4(); this.tmpQ = new T.Quaternion(); this.tmpS = new T.Vector3(); this.tmpE = new T.Euler();
  }

  emit(x, y, z, color, n, speed = 6, size = 1, up = 3) {
    const c = new this.T.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.pNext; this.pNext = (this.pNext + 1) % this.PN;
      const d = this.pData[i];
      d.life = 0.6 + Math.random() * 0.6; d.max = d.life;
      d.p.set(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.6, z);
      d.v.set((Math.random() - 0.5) * speed, Math.random() * speed * 0.6 + up, (Math.random() - 0.3) * speed);
      d.s = size * (0.6 + Math.random() * 0.9); d.rot = Math.random() * 6;
      this.pMesh.setColorAt(i, c);
    }
    this.pMesh.instanceColor.needsUpdate = true;
  }

  updateParticles(dt, dz) {
    for (let i = 0; i < this.PN; i++) {
      const d = this.pData[i];
      if (d.life > 0) {
        d.life -= dt;
        d.v.y -= 9 * dt;
        d.p.addScaledVector(d.v, dt);
        d.p.z += dz;
        d.rot += dt * 6;
      }
      const s = d.life > 0 ? d.s * Math.min(1, d.life / d.max * 1.5) : 0;
      this.tmpE.set(d.rot, d.rot * 0.7, 0);
      this.tmpQ.setFromEuler(this.tmpE);
      this.tmpS.set(s, s, s);
      this.tmpM.compose(d.p, this.tmpQ, this.tmpS);
      this.pMesh.setMatrixAt(i, this.tmpM);
    }
    this.pMesh.instanceMatrix.needsUpdate = true;
  }

  // --- hız çizgileri (seri çarpanı yükselince) ----------------------------------------
  buildSpeedLines() {
    const T = this.T;
    const n = 70, pos = new Float32Array(n * 6);
    this.lines = [];
    for (let i = 0; i < n; i++) this.lines.push({ x: 0, y: 0, z: 0, len: 0 });
    const g = this.geo(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    this.lineMat = this.track(new T.LineBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.speedLines = new T.LineSegments(g, this.lineMat);
    this.speedLines.frustumCulled = false;
    this.scene.add(this.speedLines);
    this.lines.forEach(l => this.resetLine(l, true));
  }

  resetLine(l, any) {
    const a = Math.random() * Math.PI * 2, r = 3.5 + Math.random() * 5;
    l.x = Math.cos(a) * r; l.y = 2.5 + Math.sin(a) * r * 0.7; l.z = any ? -Math.random() * 60 : -60 - Math.random() * 10; l.len = 2 + Math.random() * 4;
  }

  // --- kalite / bloom ------------------------------------------------------------------
  setupBloom() {
    const T = this.T;
    if (this.lowQuality || !T.EffectComposer) { this.composer = null; return; }
    try {
      this.composer = new T.EffectComposer(this.renderer);
      this.composer.addPass(new T.RenderPass(this.scene, this.camera));
      this.bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), this.mobile ? 0.65 : 0.8, 0.5, 0.72);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new T.OutputPass());
    } catch (e) { this.composer = null; }
  }

  resize(w, h) {
    this.W = w; this.H = h;
    this.renderer.setSize(w, h, false);
    this.canvas.style.height = h + 'px';
    this.camera.aspect = w / h;
    // dar ekranda (telefon) üç şerit görünsün diye görüş açısını genişlet
    this.baseFov = w / h < 1 ? 70 : 58;
    this.camera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      if (this.bloom) this.bloom.resolution.set(w / 2, h / 2);
    }
  }

  // --- oyun olayları -----------------------------------------------------------------
  event(type, d) {
    const g = this.game;
    const px = this.runner.position.x;
    if (type === 'gate') this.setGate(d);
    else if (type === 'correct') {
      const p = this.panels[d.lane];
      p.visible = false;
      this.emit(this.laneX(d.lane), 1.75, -0.6, NightCourierGame.LANE_COLORS[d.lane], 60, 9, 1.2, 2);
      this.emit(this.laneX(d.lane), 1.75, -0.6, '#ffffff', 20, 6, 0.6, 2);
      this.fovKick = 6;
      if (d.word) {
        this.lastLearned = d.word;
        this.pendingBillboard = true;
      }
    } else if (type === 'wrong') {
      this.panels.forEach((p, i) => {
        p.material.color.set(i === d.correctIdx ? 0x6ee7b7 : i === d.lane ? 0xff6b81 : 0x64748b);
        if (i === d.correctIdx) p.scale.set(1.08, 1.08, 1);
      });
      this.shake = 0.5;
      this.emit(px, 1.4, -0.2, '#fb7185', 30, 5, 0.8, 1);
    } else if (type === 'hit') {
      this.shake = 0.35;
      this.emit(px, 0.8, -0.4, '#f97316', 26, 5, 0.9, 2);
    } else if (type === 'dodge') {
      this.emit(px, 0.3, 0, '#7dd3fc', 14, 3, 0.5, 1);
    } else if (type === 'coin') {
      const m = this.objects.get(d);
      const pos = m ? m.position : { x: px, y: 0.9, z: 0 };
      this.emit(pos.x, pos.y, pos.z, '#fde047', 12, 4, 0.5, 2);
      if (m) { this.scene.remove(m); this.objects.delete(d); }
    }
    void g;
  }

  ensureObstacleAssets() {
    if (this.brickM) return;
    const T = this.T;
    const tex = this.canvasTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#9a3412';
      for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < w; x += 32) ctx.fillRect(x + 2, y + 2, 28, 12);
    });
    this.brickM = this.std(0xffffff, { map: tex, roughness: 0.95 });
    this.capM = this.std(0x44403c);
    this.hintTex = { up: this.textTexture('▲', { color: '#7dd3fc', size: 200, w: 256, h: 256 }), down: this.textTexture('▼', { color: '#fda4af', size: 200, w: 256, h: 256 }) };
    this.smokeM = this.track(new T.SpriteMaterial({ map: this.canvasTex(64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(200,200,220,0.55)'); g.addColorStop(1, 'rgba(200,200,220,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }), transparent: true, depthWrite: false }));
    this.poleM = this.std(0x94a3b8, { metalness: 0.7, roughness: 0.4 });
    this.clothM = ['#f472b6', '#60a5fa', '#facc15', '#34d399', '#f8fafc'].map(c => this.std(c, { side: T.DoubleSide, roughness: 0.9 }));
    this.chimneyG = this.geo(new T.BoxGeometry(1.2, 1.0, 1.0));
    this.capG = this.geo(new T.BoxGeometry(1.38, 0.16, 1.18));
    this.poleG = this.geo(new T.CylinderGeometry(0.06, 0.06, 2.3, 8));
    this.ropeG = this.geo(new T.CylinderGeometry(0.02, 0.02, 2.2, 6));
    this.ropeM = this.basic(0xe2e8f0);
    this.clothG = this.geo(new T.PlaneGeometry(0.42, 0.55));
    this.hintMat = {
      up: this.track(new T.SpriteMaterial({ map: this.hintTex.up, transparent: true, depthWrite: false, toneMapped: false })),
      down: this.track(new T.SpriteMaterial({ map: this.hintTex.down, transparent: true, depthWrite: false, toneMapped: false }))
    };
  }

  meshFor(o, kind) {
    let m = this.objects.get(o);
    if (m) return m;
    const T = this.T;
    if (kind === 'coin') {
      if (!this.coinG) {
        this.coinG = this.geo(new T.CylinderGeometry(0.3, 0.3, 0.08, 20));
        this.coinM = this.std(0xfbbf24, { metalness: 0.6, roughness: 0.3, emissive: 0xd97706, emissiveIntensity: 1.3 });
      }
      m = new T.Mesh(this.coinG, this.coinM);
      m.rotation.x = Math.PI / 2;
    } else if (o.type === 'chimney') {
      this.ensureObstacleAssets();
      m = new T.Group();
      const b = new T.Mesh(this.chimneyG, this.brickM); b.position.y = 0.5; m.add(b);
      const cap = new T.Mesh(this.capG, this.capM); cap.position.y = 1.06; m.add(cap);
      m.userData.smoke = [0, 1, 2].map(i => { const s = new T.Sprite(this.smokeM.clone()); this.track(s.material); s.userData.o = i / 3; m.add(s); return s; });
      const hint = new T.Sprite(this.hintMat.up);
      hint.scale.set(0.8, 0.8, 1); hint.position.y = 2.1; m.add(hint); m.userData.hint = hint;
    } else {
      this.ensureObstacleAssets();
      m = new T.Group();
      [-1, 1].forEach(sg => { const p = new T.Mesh(this.poleG, this.poleM); p.position.set(sg * 1.1, 1.15, 0); m.add(p); });
      const rope = new T.Mesh(this.ropeG, this.ropeM);
      rope.rotation.z = Math.PI / 2; rope.position.y = 1.32; m.add(rope);
      m.userData.cloth = [];
      for (let k = 0; k < 4; k++) {
        const c = new T.Mesh(this.clothG, this.clothM[(k + Math.floor(Math.random() * 5)) % 5]);
        c.position.set(-0.75 + k * 0.5, 1.02, 0); m.add(c); m.userData.cloth.push(c);
      }
      const hint = new T.Sprite(this.hintMat.down);
      hint.scale.set(0.8, 0.8, 1); hint.position.y = 2.4; m.add(hint); m.userData.hint = hint;
    }
    this.scene.add(m);
    this.objects.set(o, m);
    return m;
  }

  // --- kare ---------------------------------------------------------------------------
  frame(dt) {
    const g = this.game, T = this.T;
    const now = performance.now();
    this.t += dt;
    const moving = !g.paused && !g.revealing && g.phase === 'play';
    const dz = moving ? g.speed * dt : 0;

    // çatı blokları ve şehir akışı
    for (const s of this.segments) {
      s.position.z += dz;
      if (s.position.z - this.SEG / 2 > 10) { s.position.z -= this.NSEG * this.SEG; this.decorate(s); }
      s.userData.deco.children.forEach(c => { if (c.userData.spin) c.rotation.y += dt * 8; });
    }
    this.blinkers.forEach((b, i) => { b.visible = Math.sin(this.t * 4 + i) > 0; });
    for (const b of this.city) {
      b.position.z += dz;
      if (b.position.z - b.scale.z / 2 > 20) this.placeBuilding(b, -190 - Math.random() * 20);
      const sgn = b.userData.sign;
      if (sgn) sgn.visible = Math.sin(this.t * 13 + sgn.userData.flicker) > -0.95;
    }
    this.billboard.position.z += dz;
    if (this.billboard.position.z > 25) {
      this.billboard.position.z = -150;
      const left = Math.random() < 0.5;
      this.billboard.position.x = left ? -9.5 : 9.5;
      this.billboard.rotation.y = left ? 0.45 : -0.45;
      if (this.pendingBillboard && this.lastLearned) {
        const w = this.lastLearned;
        if (this.billboardMat.map) this.billboardMat.map.dispose();
        this.billboardMat.map = this.billboardTexture(String(w.en || ''), String(w.tr || ''));
        this.billboardMat.needsUpdate = true;
        this.pendingBillboard = false;
      }
    }

    // kapı
    const gate = g.gate;
    if (gate && gate !== this.gateRef) this.setGate(gate);
    if (gate && gate.z > -8) {
      this.gateGroup.visible = true;
      this.gateGroup.position.z = -gate.z;
      const pulse = 1 + Math.sin(this.t * 6) * 0.03;
      if (g.revealing) {
        const ci = gate.options.findIndex(o => o.correct);
        if (this.panels[ci]) this.panels[ci].scale.set(1.08 * pulse, 1.08 * pulse, 1);
      }
    } else this.gateGroup.visible = false;

    // engeller ve paralar
    const alive = new Set();
    for (const o of g.obstacles) {
      if (o.z > NightCourierGame.ZFAR) continue;
      const m = this.meshFor(o, 'obstacle');
      alive.add(o);
      m.position.set(this.laneX(o.lane), 0, -o.z);
      if (m.userData.smoke) m.userData.smoke.forEach(s => {
        const k = (this.t * 0.6 + s.userData.o) % 1;
        s.position.set(Math.sin(k * 6) * 0.15, 1.2 + k * 1.6, 0); s.scale.setScalar(0.4 + k * 1.1);
        s.material.opacity = 1 - k;
      });
      if (m.userData.cloth) m.userData.cloth.forEach((c, k) => { c.rotation.x = Math.sin(this.t * 3 + k) * 0.25; });
      if (m.userData.hint) { m.userData.hint.visible = o.z > 3; m.userData.hint.position.y = (o.type === 'chimney' ? 2.1 : 2.4) + Math.sin(this.t * 5) * 0.12; }
    }
    for (const c of g.coinsList) {
      if (c.taken) continue;
      const m = this.meshFor(c, 'coin');
      alive.add(c);
      m.position.set(this.laneX(c.lane), 0.9 + Math.sin(this.t * 3 + c.z) * 0.08, -c.z);
      m.rotation.z = this.t * 4;
    }
    for (const [o, m] of this.objects) if (!alive.has(o)) { this.scene.remove(m); this.objects.delete(o); }

    // kurye
    const R = this.runner;
    const x = (g.vis - 1) * this.LANE;
    const jump = g.jumpT >= 0 ? Math.sin(Math.PI * g.jumpT / 0.62) : 0;
    const sliding = g.slideT >= 0;
    if (moving) this.runPhase += dt * (8 + g.speed * 0.22);
    const sw = Math.sin(this.runPhase);
    R.position.set(x, jump * 1.7 + (moving && !sliding && jump === 0 ? Math.abs(Math.cos(this.runPhase)) * 0.08 : 0), 0);
    R.rotation.z = (g.lane - g.vis) * 0.35 + (g.stumble > 0 ? Math.sin(this.t * 28) * 0.15 : 0);
    R.rotation.y = (g.lane - g.vis) * -0.25;
    if (sliding) {
      this.body.rotation.x = 1.05; this.body.position.y = -0.55; this.body.position.z = 0.4;
      this.legL.rotation.x = this.legR.rotation.x = -1.2; this.armL.rotation.x = this.armR.rotation.x = -2.4;
    } else if (jump > 0) {
      this.body.rotation.x = -0.15; this.body.position.set(0, 0, 0);
      this.legL.rotation.x = -0.9; this.legR.rotation.x = 0.5; this.armL.rotation.x = -2.6; this.armR.rotation.x = -2.6;
    } else {
      this.body.rotation.x = g.revealing ? 0.25 : -0.12; this.body.position.set(0, 0, 0);
      const a = moving ? 0.95 : 0;
      this.legL.rotation.x = sw * a; this.legR.rotation.x = -sw * a;
      this.armL.rotation.x = -sw * a * 0.8; this.armR.rotation.x = sw * a * 0.8;
    }
    this.head.rotation.y = Math.sin(this.t * 1.3) * 0.08;
    this.shadow.position.x = x;
    this.shadow.scale.setScalar(1 - jump * 0.45);
    const mult = g.multiplier();
    const auraCol = [0x22d3ee, 0x22d3ee, 0xe879f9, 0xfbbf24][Math.min(3, mult - 1)];
    this.runnerLight.color.setHex(auraCol);
    this.runnerLight.intensity = 4 + mult * 2;
    this.runnerLight.position.set(x, 1.6, 1.2);
    // seri izi
    if (moving && mult > 1 && Math.random() < 0.6 * dt * 60) {
      this.emit(x + (Math.random() - 0.5) * 0.3, 1.2 + jump * 1.7, 0.6, auraCol, 1, 0.6, 0.55, 0.2);
    }

    // parçacıklar
    this.updateParticles(dt, dz);

    // hız çizgileri
    const target = moving ? Math.min(0.55, (mult - 1) * 0.18 + Math.max(0, g.speed - 30) * 0.02) : 0;
    this.lineMat.opacity += (target - this.lineMat.opacity) * Math.min(1, dt * 4);
    if (this.lineMat.opacity > 0.01) {
      const arr = this.speedLines.geometry.attributes.position.array;
      this.lines.forEach((l, i) => {
        l.z += (dz * 2.5 + dt * 30);
        if (l.z > 6) this.resetLine(l, false);
        const cx = this.camera.position.x;
        arr.set([cx + l.x, l.y, l.z, cx + l.x, l.y, l.z - l.len], i * 6);
      });
      this.speedLines.geometry.attributes.position.needsUpdate = true;
      this.speedLines.visible = true;
    } else this.speedLines.visible = false;

    // kamera
    const cam = this.camera;
    this.camX = (this.camX == null ? x : this.camX) + (x * 0.55 - (this.camX || 0)) * Math.min(1, dt * 5);
    this.shake = Math.max(0, (this.shake || 0) - dt);
    const sh = this.shake * 0.35;
    cam.position.set(this.camX + (Math.random() - 0.5) * sh, 3.25 + jump * 0.5 + (Math.random() - 0.5) * sh, 6.4);
    cam.lookAt(this.camX * 0.6, 1.25 + jump * 0.6, -12);
    this.fovKick = Math.max(0, (this.fovKick || 0) - dt * 10);
    const fov = this.baseFov + (mult - 1) * 2.5 + this.fovKick;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }

    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, cam);

    // otomatik kalite: ilk ~2 sn yavaşsa bloom kapanır, çözünürlük düşer
    if (!this.lowQuality && this.frameTimes.length < 120) {
      this.frameTimes.push(performance.now() - now + (dt * 1000 > 40 ? dt * 1000 : 0));
      if (this.frameTimes.length === 120) {
        const avg = this.frameTimes.slice(30).reduce((a, b) => a + b, 0) / 90;
        if (avg > 22) {
          this.lowQuality = true;
          this.composer = null;
          this.renderer.setPixelRatio(1);
          this.resize(this.W, this.H);
        }
      }
    }
  }

  dispose() {
    try {
      this.objects.forEach(m => this.scene.remove(m));
      this.objects.clear();
      this.disposables.forEach(d => { try { d.dispose(); } catch (e) { /* yoksay */ } });
      if (this.composer && this.composer.dispose) this.composer.dispose();
      this.renderer.dispose();
      if (this.renderer.forceContextLoss) this.renderer.forceContextLoss();
      if (this.canvas && this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
    } catch (e) { /* yoksay */ }
  }
}

// ============================================================================
// GECE KURYESİ — Zamana Karşı'nın koşu yüzü (3D: CourierScene3D; WebGL yoksa 2D canvas yedeği)
// Kurye gece çatılarda koşar; her kapıda 3 şeritte 3 anlam vardır. Kapı gelmeden
// doğru şeride geç. Engeller (baca: zıpla, çamaşır ipi: eğil) ve paralar tempo katar.
// Kurallar Zamana Karşı ile aynı: Date.now() sayacı, 5'li seride +2 sn, yanlışta −3 sn
// ve doğru cevap 1.4 sn gösterilir (sayaç durur), kelime 3 kapı sonra tekrar gelir.
// ============================================================================
class NightCourierGame {
  constructor() {
    this.listeners = [];
    this.raf = null;
    this.timers = [];
    this.phase = 'idle';
    this.duration = 60;
  }

  static BEST_KEY = 'night_courier_best_v1';
  static LANE_COLORS = ['#22d3ee', '#e879f9', '#fbbf24'];
  static ZFAR = 120;
  static D0 = 11;

  get stage() { return document.getElementById('game-stage'); }

  static loadBest() {
    try { return JSON.parse(localStorage.getItem(NightCourierGame.BEST_KEY) || '{}') || {}; } catch (e) { return {}; }
  }

  // Three.js yalnızca bu oyunda, ilk açılışta yüklenir (≈200 KB gzip). Yüklenemezse 2D yedek kullanılır.
  static loadThree() {
    if (!NightCourierGame._threeP) {
      NightCourierGame._threeP = import('/vendor/three-bundle.min.js?v=r188')
        .then(m => (m && m.WebGLRenderer ? m : null))
        .catch(() => { NightCourierGame._threeP = null; return null; });
    }
    return NightCourierGame._threeP;
  }

  init(seconds) {
    setGameHeader('Zamana Karşı · Gece Kuryesi', 'Kapı gelmeden doğru anlamın şeridine geçin!');
    const lives = document.getElementById('game-lives-container');
    if (lives) lives.classList.add('hidden');
    if (WordStore.getWords().length === 0 || WordStore.getAllWords().length < 3) {
      this.stage.innerHTML = `<div class="text-center p-6 text-slate-300">Bu oyun için en az 3 kelime gerekli.
        <div class="mt-4"><button onclick="closeGame()" class="px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-sm border border-slate-700">Menüye Dön</button></div></div>`;
      return;
    }
    if (!seconds) { this.backToSelect(); return; }
    NightCourierGame.loadThree();
    this.countdown(seconds);
  }

  backToSelect() {
    this.destroy();
    const ta = new TimeAttackGame();
    ta.mode = 'courier';
    currentGameInstance = ta;
    ta.init();
  }

  later(fn, ms) { const t = setTimeout(fn, ms); this.timers.push(t); return t; }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.listeners.push(() => target.removeEventListener(type, fn, opts));
  }

  toggleTimer(show) {
    const c = document.getElementById('game-timer-container');
    if (c) c.classList.toggle('hidden', !show);
  }

  countdown(seconds) {
    this.phase = 'countdown';
    let n = 3;
    const show = () => {
      if (this.phase !== 'countdown') return;
      if (n === 0) {
        this.phase = 'loading';
        this.stage.innerHTML = `<div class="text-center text-cyan-300 text-sm animate-pulse">3D şehir hazırlanıyor…</div>`;
        const timeout = new Promise(r => this.later(() => r(null), 8000));
        Promise.race([NightCourierGame.loadThree(), timeout]).then(T => {
          if (this.phase !== 'loading') return;
          this.THREE = T;
          this.startRun(seconds);
        });
        return;
      }
      this.stage.innerHTML = `<div class="text-center animate-pop">
        <div class="text-7xl font-extrabold font-display text-cyan-300">${n}</div>
        <div class="mt-3 text-xs text-slate-400">← → şerit değiştir · ↑ zıpla · ↓ eğil<br>Telefonda: kaydırın ya da şeride dokunun</div></div>`;
      AudioService.playSfx('click');
      n--;
      this.later(show, 650);
    };
    show();
  }

  // --- Tur kurulumu -------------------------------------------------------
  startRun(seconds) {
    this.cleanupRun();
    this.phase = 'play';
    this.duration = seconds;
    this.score = 0;
    this.coins = 0;
    this.correctCount = 0;
    this.wrongCount = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.gatesPassed = 0;
    this.asked = 0;
    this.missed = new Map();
    this.retryQueue = [];
    this.queue = WordProgress.order(uniqueWords(WordStore.getWords()), { gameType: 'night-courier', limit: 400 });
    this.lane = 1; this.vis = 1;
    this.jumpT = -1; this.slideT = -1;
    this.speed = 24; this.dist = 0; this.t = 0;
    this.gate = null; this.obstacles = []; this.coinsList = []; this.particles = []; this.texts = [];
    this.shake = 0; this.flash = 0; this.stumble = 0;
    this.revealing = false; this.paused = false;
    this.endTime = Date.now() + seconds * 1000;
    this.pausedLeft = null;
    this.toggleTimer(true);

    this.stage.innerHTML = `
      <div class="w-full max-w-2xl flex flex-col items-stretch select-none">
        <div class="w-full mb-2">
          <div class="flex items-center justify-between text-xs mb-1">
            <span class="text-cyan-300 font-bold">⏱ <span id="nc-time">${seconds} sn</span> <span id="nc-delta" class="ml-1"></span></span>
            <span class="text-slate-400">Seri <strong id="nc-combo" class="text-amber-400">0</strong> · <strong id="nc-mult" class="text-slate-300">x1</strong> · <span id="nc-coins" class="text-amber-300">0 🪙</span></span>
            <button id="nc-pause" class="w-7 h-7 rounded-lg bg-slate-900/80 border border-slate-600 text-white text-xs font-bold">II</button>
          </div>
          <div class="w-full h-2 bg-slate-800 rounded-full overflow-hidden border border-cyan-500/20">
            <div id="nc-bar" class="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-500" style="width:100%"></div>
          </div>
        </div>
        <div id="nc-wrap" class="relative w-full" style="touch-action:none;">
          ${this.THREE ? '' : '<canvas id="nc-canvas" class="block w-full rounded-xl" style="touch-action:none;background:#070a1a;"></canvas>'}
          <div id="nc-pop" class="absolute left-1/2 top-1/2 -translate-x-1/2 pointer-events-none text-2xl font-extrabold font-display opacity-0"></div>
          <div id="nc-flash" class="absolute inset-0 rounded-xl pointer-events-none" style="opacity:0;background:radial-gradient(circle, transparent 40%, rgba(244,63,94,0.55));transition:opacity .35s"></div>
          <div class="absolute inset-x-0 top-0 p-2 flex justify-center pointer-events-none">
            <div id="nc-target" class="max-w-[92%] px-4 py-1.5 rounded-xl bg-slate-950/80 border border-cyan-400/50 text-center shadow-lg">
              <div id="nc-ask" class="text-[10px] uppercase tracking-widest text-cyan-300 font-bold">Türkçe karşılığı?</div>
              <div id="nc-word" class="text-xl sm:text-2xl font-extrabold text-white font-display leading-tight break-words"></div>
              <div id="nc-feedback" class="hidden text-xs font-semibold text-amber-300 mt-0.5"></div>
            </div>
          </div>
          <div id="nc-overlay" class="hidden absolute inset-0 rounded-xl bg-slate-950/80 flex items-center justify-center"></div>
        </div>
        <div id="nc-lanes" class="grid grid-cols-3 gap-1.5 sm:gap-2 mt-2"></div>
      </div>`;

    this.wrap = document.getElementById('nc-wrap');
    this.scene3d = null;
    if (this.THREE) {
      try {
        this.W = Math.max(280, Math.floor(this.wrap.clientWidth || 600));
        this.H = this.canvasHeight();
        this.scene3d = new CourierScene3D(this.THREE, this.wrap, this);
        this.canvas = this.scene3d.canvas;
      } catch (e) {
        console.warn('3D sahne açılamadı, 2D kullanılıyor:', e);
        if (this.scene3d) this.scene3d.dispose();
        this.scene3d = null;
      }
    }
    if (!this.scene3d) {
      this.canvas = document.getElementById('nc-canvas');
      if (!this.canvas) {
        this.canvas = document.createElement('canvas');
        this.canvas.id = 'nc-canvas';
        this.canvas.className = 'block w-full rounded-xl';
        this.canvas.style.cssText = 'touch-action:none;background:#070a1a;';
        this.wrap.insertBefore(this.canvas, this.wrap.firstChild);
      }
      this.ctx = this.canvas.getContext('2d');
      this.makeSkyline();
    }
    this.resize();
    this.bindEvents();
    this.nextGate();
    this.last = performance.now();
    this.raf = requestAnimationFrame(ts => this.loop(ts));
  }

  makeSkyline() {
    const rnd = (a, b) => a + Math.random() * (b - a);
    this.buildings = [];
    let x = -0.05;
    while (x < 1.05) {
      const w = rnd(0.05, 0.11);
      const h = rnd(0.25, 0.9);
      const wins = [];
      for (let i = 0; i < 14; i++) wins.push({ u: Math.random(), v: Math.random(), on: Math.random() < 0.55 });
      this.buildings.push({ x, w, h, wins, tint: Math.random() < 0.5 ? '#111735' : '#0d1230' });
      x += w + rnd(0, 0.015);
    }
    this.stars = Array.from({ length: 50 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + 0.3, p: Math.random() * 6 }));
  }

  canvasHeight() { return Math.floor(Math.max(250, Math.min(window.innerHeight * 0.5, 460))); }

  resize() {
    if (!this.canvas || !this.wrap) return;
    const w = Math.max(280, Math.floor(this.wrap.clientWidth || 600));
    const h = this.canvasHeight();
    if (this.scene3d) { this.W = w; this.H = h; this.laneW = Math.min(w * 0.3, h * 0.62); this.scene3d.resize(w, h); return; }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = w; this.H = h;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.hy = h * 0.34;            // ufuk
    this.by = h - 10;              // oyuncunun ayakları
    this.laneW = Math.min(w * 0.3, h * 0.62);
    this.wrapCache = new Map();
  }

  bindEvents() {
    this.on(window, 'keydown', (e) => {
      if (this.phase !== 'play') return;
      const k = String(e.key || '').toLowerCase();
      if (k === 'escape' || k === 'p') { e.preventDefault(); this.togglePause(); return; }
      if (this.paused) return;
      if (this.revealing) {
        // Kapıya girerken basılan tuş açıklamayı hemen kapatmasın
        if (k === 'enter' || k === ' ') { e.preventDefault(); if (!e.repeat && performance.now() - this.revealAt > 500) this.continueRun(); }
        return;
      }
      if (k === 'arrowleft' || k === 'a') { e.preventDefault(); this.move(-1); }
      else if (k === 'arrowright' || k === 'd') { e.preventDefault(); this.move(1); }
      else if (k === 'arrowup' || k === 'w' || k === ' ') { e.preventDefault(); this.jump(); }
      else if (k === 'arrowdown' || k === 's') { e.preventDefault(); this.slide(); }
      else if (k === '1' || k === '2' || k === '3') { e.preventDefault(); this.setLane(parseInt(k, 10) - 1); }
    });
    this.on(window, 'resize', () => this.resize());
    this.on(document, 'visibilitychange', () => { if (document.hidden && this.phase === 'play' && !this.paused) this.togglePause(true); });
    const c = this.canvas;
    this.on(c, 'pointerdown', (e) => {
      this.swipe = { x: e.clientX, y: e.clientY, t: performance.now() };
      e.preventDefault();
    });
    this.on(c, 'pointerup', (e) => {
      if (!this.swipe || this.paused || this.phase !== 'play') return;
      const dx = e.clientX - this.swipe.x, dy = e.clientY - this.swipe.y;
      this.swipe = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) {
        // Dokunma: dokunulan şeride geç
        const r = c.getBoundingClientRect();
        const x = e.clientX - r.left;
        this.setLane(x < this.W / 3 ? 0 : x < this.W * 2 / 3 ? 1 : 2);
      } else if (Math.abs(dx) > Math.abs(dy)) this.move(dx > 0 ? 1 : -1);
      else if (dy < 0) this.jump();
      else this.slide();
    });
    const pb = document.getElementById('nc-pause');
    if (pb) this.on(pb, 'click', () => this.togglePause());
  }

  move(d) { this.setLane(this.lane + d); }
  setLane(l) {
    if (this.phase !== 'play' || this.paused) return;
    const n = Math.max(0, Math.min(2, l));
    if (n !== this.lane) { this.lane = n; AudioService.playSfx && AudioService.playSfx('click'); }
    this.renderLaneSelection();
  }
  jump() { if (this.jumpT < 0 && this.slideT < 0) this.jumpT = 0; }
  slide() { if (this.jumpT < 0 && this.slideT < 0) this.slideT = 0; }

  togglePause(force) {
    if (this.phase !== 'play') return;
    const want = force === true ? true : !this.paused;
    if (want === this.paused) return;
    this.paused = want;
    const ov = document.getElementById('nc-overlay');
    if (this.paused) {
      this.pauseClock();
      if (ov) {
        ov.classList.remove('hidden');
        ov.innerHTML = `<div class="text-center"><div class="text-white font-bold text-lg mb-3">Duraklatıldı</div>
          <button id="nc-resume" class="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-sm">Devam Et</button></div>`;
        const b = document.getElementById('nc-resume');
        if (b) b.addEventListener('click', () => this.togglePause(false));
      }
    } else {
      if (ov) { ov.classList.add('hidden'); ov.innerHTML = ''; }
      if (!this.revealing) this.resumeClock();
      this.last = performance.now();
    }
  }

  // --- Sayaç (Date.now bazlı) ---------------------------------------------
  timeLeftMs() { return this.pausedLeft != null ? this.pausedLeft : Math.max(0, this.endTime - Date.now()); }
  pauseClock() { if (this.pausedLeft == null) this.pausedLeft = this.timeLeftMs(); }
  resumeClock() { if (this.pausedLeft != null) { this.endTime = Date.now() + this.pausedLeft; this.pausedLeft = null; } }
  addTime(ms) {
    if (this.pausedLeft != null) this.pausedLeft = Math.max(0, this.pausedLeft + ms);
    else this.endTime += ms;
  }
  multiplier() { return Math.min(4, 1 + Math.floor(this.combo / 3)); }

  fx(type, data) { if (this.scene3d) { try { this.scene3d.event(type, data); } catch (e) { /* görsel efekt hatası oyunu durdurmaz */ } } }

  pop(text, color) {
    const el = document.getElementById('nc-pop');
    if (!el) return;
    el.textContent = text;
    el.style.color = color;
    el.style.transition = 'none';
    el.style.opacity = '1';
    el.style.transform = 'translate(-50%, 0) scale(1.15)';
    requestAnimationFrame(() => {
      el.style.transition = 'opacity .8s ease, transform .8s ease';
      el.style.opacity = '0';
      el.style.transform = 'translate(-50%, -60px) scale(1)';
    });
  }

  flashRed() {
    const el = document.getElementById('nc-flash');
    if (!el) return;
    el.style.opacity = '1';
    this.later(() => { el.style.opacity = '0'; }, 250);
  }

  updateHud() {
    const left = this.timeLeftMs();
    const sec = Math.ceil(left / 1000);
    const set = (id, v) => { const el = document.getElementById(id); if (el && el.textContent !== String(v)) el.textContent = v; };
    set('game-timer-display', sec);
    set('nc-time', sec + ' sn');
    set('nc-combo', this.combo);
    set('nc-mult', 'x' + this.multiplier());
    set('nc-coins', this.coins + ' 🪙');
    const bar = document.getElementById('nc-bar');
    if (bar) bar.style.width = Math.min(100, left / (this.duration * 1000) * 100) + '%';
    if (left <= 0 && this.pausedLeft == null && this.phase === 'play') this.finish();
  }

  flashDelta(text, cls) {
    const el = document.getElementById('nc-delta');
    if (!el) return;
    el.textContent = text;
    el.className = 'ml-1 ' + cls;
    this.later(() => { if (el.textContent === text) el.textContent = ''; }, 1500);
  }

  // --- Kapılar --------------------------------------------------------------
  pickWord() {
    const i = this.retryQueue.findIndex(r => r.dueAt <= this.asked);
    if (i >= 0) return this.retryQueue.splice(i, 1)[0].word;
    if (!this.queue.length) this.queue = WordProgress.order(uniqueWords(WordStore.getWords()), { gameType: 'night-courier', limit: 400 });
    return this.queue.shift();
  }

  nextGate() {
    if (this.phase !== 'play') return;
    const word = this.pickWord();
    if (!word) { this.finish(); return; }
    this.asked++;
    const stage = WordProgress.stageOf ? WordProgress.stageOf(word) : 0;
    const dir = stage >= 2 && Math.random() < 0.5 ? 'tr-to-en' : 'en-to-tr';
    const side = dir === 'en-to-tr' ? 'tr' : 'en';
    const distractors = pickDistractorWords(WordStore.getQuizDistractorPool(), word, 2, side);
    const options = shuffleArray([
      { text: side === 'tr' ? askTr(word) : word.en, correct: true, word },
      ...distractors.map(d => ({ text: side === 'tr' ? askTr(d) : d.en, correct: false, word: d }))
    ]);
    this.q = { word, dir, options, resolved: false };
    this.gate = { z: NightCourierGame.ZFAR, options };
    this.fx('gate', this.gate);
    // Ara bölüm: ilk iki kapıdan sonra engel + para dizisi
    if (this.gatesPassed >= 2 && Math.random() < 0.65) {
      const type = Math.random() < 0.5 ? 'chimney' : 'line';
      this.obstacles.push({ z: NightCourierGame.ZFAR * 0.42, lane: Math.floor(Math.random() * 3), type, done: false });
    }
    const coinLane = Math.floor(Math.random() * 3);
    for (let i = 0; i < 5; i++) this.coinsList.push({ z: 18 + i * 7, lane: coinLane, taken: false });
    this.renderQuestion();
  }

  renderQuestion() {
    const { word, dir, options } = this.q;
    const ask = document.getElementById('nc-ask');
    const w = document.getElementById('nc-word');
    const fb = document.getElementById('nc-feedback');
    if (ask) ask.textContent = dir === 'en-to-tr' ? 'Türkçe karşılığı?' : 'İngilizcesi?';
    if (w) {
      w.textContent = dir === 'en-to-tr' ? word.en : askTr(word);
      w.className = (dir === 'en-to-tr' ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg') + ' font-extrabold text-white font-display leading-tight break-words';
    }
    if (fb) { fb.classList.add('hidden'); fb.textContent = ''; }
    const lanes = document.getElementById('nc-lanes');
    if (lanes) {
      lanes.innerHTML = options.map((o, i) => `
        <button class="nc-lane rounded-xl px-2 py-2 text-[12px] sm:text-sm leading-snug text-left bg-slate-800/90 border border-slate-700 text-slate-100 transition"
          data-lane="${i}" style="border-top:4px solid ${NightCourierGame.LANE_COLORS[i]}">
          <span class="text-[10px] font-bold block mb-0.5" style="color:${NightCourierGame.LANE_COLORS[i]}">${['◀ Sol', '▲ Orta', 'Sağ ▶'][i]}</span>
          <span class="break-words">${escapeHtml(o.text)}</span>
        </button>`).join('');
      lanes.querySelectorAll('.nc-lane').forEach(b => b.addEventListener('click', () => this.setLane(parseInt(b.dataset.lane, 10))));
    }
    this.renderLaneSelection();
  }

  renderLaneSelection() {
    document.querySelectorAll('#nc-lanes .nc-lane').forEach((b, i) => {
      const sel = i === this.lane;
      b.classList.toggle('ring-2', sel);
      b.classList.toggle('ring-white/70', sel);
      b.classList.toggle('bg-slate-700/90', sel);
    });
  }

  resolveGate() {
    const q = this.q;
    if (!q || q.resolved) return;
    q.resolved = true;
    this.gatesPassed++;
    const { word, dir, options } = q;
    const skill = dir === 'tr-to-en' ? 'recall' : 'recognition';
    const chosen = options[this.lane];
    const correctIdx = options.findIndex(o => o.correct);
    const btns = document.querySelectorAll('#nc-lanes .nc-lane');
    if (chosen && chosen.correct) {
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.correctCount++;
      const pts = 10 * this.multiplier();
      this.score += pts;
      updateGameScore(this.score);
      AudioService.playSfx('correct');
      if (!this.missed.has(WordProgress.key(word))) WordStore.recordSuccess(word.id, 'night-courier', skill);
      if (this.combo % 5 === 0) { this.addTime(2000); this.flashDelta('+2 sn', 'text-emerald-400'); }
      this.burst(this.W / 2 + (this.vis - 1) * this.laneW, this.by - this.laneW * 0.5, NightCourierGame.LANE_COLORS[this.lane], 18);
      this.texts.push({ x: this.W / 2 + (this.vis - 1) * this.laneW, y: this.by - this.laneW * 0.75, text: '+' + pts, color: '#a7f3d0', life: 0.9 });
      if (btns[this.lane]) btns[this.lane].classList.add('correct');
      this.fx('correct', { lane: this.lane, word });
      if (this.scene3d) this.pop('+' + pts + (this.multiplier() > 1 ? ` x${this.multiplier()}` : ''), '#6ee7b7');
      this.speed = Math.min(40, this.speed + 0.6);
      this.gate.passed = true;
      this.later(() => this.nextGate(), 120);
    } else {
      this.combo = 0;
      this.wrongCount++;
      AudioService.playSfx('wrong');
      if (!this.missed.has(WordProgress.key(word))) {
        this.missed.set(WordProgress.key(word), word);
        WordStore.recordMistake(word.id, 'night-courier', skill); // turda kelime başına 1 kez
        if (chosen) Confused.add(word, chosen.word);
      }
      this.retryQueue.push({ word, dueAt: this.asked + 3 });
      this.addTime(-3000);
      this.flashDelta('−3 sn', 'text-rose-400');
      this.shake = 0.4; this.flash = 0.5; this.stumble = 1.4;
      this.speed = Math.max(24, this.speed - 4);
      if (btns[this.lane]) btns[this.lane].classList.add('wrong');
      if (btns[correctIdx]) btns[correctIdx].classList.add('correct');
      this.fx('wrong', { lane: this.lane, correctIdx });
      this.flashRed();
      const fb = document.getElementById('nc-feedback');
      if (fb) {
        const cw = chosen && chosen.word;
        fb.innerHTML = `<div class="text-sm">${escapeHtml(word.en)} = ${escapeHtml(word.tr)}</div>
          ${cw ? `<div class="mt-1 text-slate-300 font-normal">Seçtiğiniz: <b>${escapeHtml(cw.en)}</b> = ${escapeHtml(cw.tr)}</div>` : ''}
          <button id="nc-continue" class="mc3d-continue my-2" style="pointer-events:auto">Devam <span>Enter ↵</span></button>`;
        fb.classList.remove('hidden');
        document.getElementById('nc-continue').addEventListener('click', () => this.continueRun());
      }
      // Doğru cevabı öğrenme anı: oyuncu "Devam" diyene kadar dünya ve sayaç durur
      this.revealing = true;
      this.revealAt = performance.now();
      this.pauseClock();
    }
  }

  continueRun() {
    if (this.phase !== 'play' || !this.revealing || this.paused) return;
    this.revealing = false;
    this.gate = null;
    this.resumeClock();
    if (this.timeLeftMs() <= 0) { this.finish(); return; }
    this.nextGate();
  }

  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 160;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.5 + Math.random() * 0.4, color });
    }
  }

  // --- Ana döngü --------------------------------------------------------------
  loop(ts) {
    if (this.phase !== 'play') return;
    const dt = Math.min(0.05, (ts - this.last) / 1000);
    this.last = ts;
    if (!this.paused) this.update(dt);
    if (this.scene3d) this.scene3d.frame(dt); else this.draw();
    this.updateHud();
    if (this.phase === 'play') this.raf = requestAnimationFrame(t => this.loop(t));
  }

  update(dt) {
    this.t += dt;
    this.vis += (this.lane - this.vis) * Math.min(1, dt * 14);
    if (this.jumpT >= 0) { this.jumpT += dt; if (this.jumpT > 0.62) this.jumpT = -1; }
    if (this.slideT >= 0) { this.slideT += dt; if (this.slideT > 0.7) this.slideT = -1; }
    this.shake = Math.max(0, this.shake - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.stumble = Math.max(0, this.stumble - dt);
    this.particles = this.particles.filter(p => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; return p.life > 0; });
    this.texts = this.texts.filter(t => { t.life -= dt; t.y -= 40 * dt; return t.life > 0; });
    if (this.revealing) return;

    const dz = this.speed * dt;
    this.dist += dz;
    const lane = Math.round(this.vis);
    // Engeller
    for (const o of this.obstacles) {
      const before = o.z; o.z -= dz;
      if (!o.done && before > 0 && o.z <= 0) {
        o.done = true;
        if (o.lane === lane) {
          const jumpH = this.jumpT >= 0 ? Math.sin(Math.PI * this.jumpT / 0.62) : 0;
          const dodged = o.type === 'chimney' ? jumpH > 0.35 : this.slideT >= 0;
          if (!dodged) {
            this.addTime(-2000);
            this.flashDelta('−2 sn', 'text-rose-400');
            this.shake = 0.3; this.flash = 0.3; this.stumble = 0.6;
            this.speed = Math.max(24, this.speed - 2);
            AudioService.playSfx('wrong');
            this.fx('hit', o); this.flashRed();
            if (this.scene3d) this.pop(o.type === 'chimney' ? 'Baca! ↑ zıpla' : 'İp! ↓ eğil', '#fda4af');
            this.texts.push({ x: this.W / 2 + (this.vis - 1) * this.laneW, y: this.by - this.laneW * 0.8, text: o.type === 'chimney' ? 'Baca! ↑ zıpla' : 'İp! ↓ eğil', color: '#fda4af', life: 1.1 });
          } else {
            this.score += 3; updateGameScore(this.score);
            this.fx('dodge', o);
            this.texts.push({ x: this.W / 2 + (this.vis - 1) * this.laneW, y: this.by - this.laneW * 0.8, text: '+3', color: '#bae6fd', life: 0.7 });
          }
        }
      }
    }
    this.obstacles = this.obstacles.filter(o => o.z > -6);
    // Paralar
    for (const c of this.coinsList) {
      const before = c.z; c.z -= dz;
      if (!c.taken && before > 0 && c.z <= 0 && c.lane === lane && this.slideT < 0) {
        c.taken = true; this.coins++; this.score += 2; updateGameScore(this.score);
        this.fx('coin', c);
        AudioService.playSfx && AudioService.playSfx('click');
      }
    }
    this.coinsList = this.coinsList.filter(c => c.z > -4 && !c.taken);
    // Kapı
    if (this.gate) {
      const before = this.gate.z; this.gate.z -= dz;
      if (!this.gate.passed && before > 0 && this.gate.z <= 0) this.resolveGate();
      if (this.gate && this.gate.passed && this.gate.z < -6) this.gate = null;
    }
    // Eski geçilmiş kapı, yeni kapı gelse de bir süre arkada çizilmesin
  }

  // --- Çizim ------------------------------------------------------------------
  proj(z) {
    const s = NightCourierGame.D0 / (Math.max(-NightCourierGame.D0 * 0.6, z) + NightCourierGame.D0);
    return { s, y: this.hy + (this.by - this.hy) * s };
  }
  laneX(l, s) { return this.W / 2 + (l - 1) * this.laneW * s; }

  wrapText(ctx, text, maxW, size) {
    const key = size + '|' + Math.round(maxW) + '|' + text;
    if (this.wrapCache.has(key)) return this.wrapCache.get(key);
    const words = String(text || '').split(/\s+/);
    const lines = []; let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    if (this.wrapCache.size > 400) this.wrapCache.clear();
    this.wrapCache.set(key, lines);
    return lines;
  }

  draw() {
    const ctx = this.ctx, W = this.W, H = this.H;
    if (!ctx) return;
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 10 * this.shake, (Math.random() - 0.5) * 8 * this.shake);
    // Gökyüzü
    const sky = ctx.createLinearGradient(0, 0, 0, this.hy);
    sky.addColorStop(0, '#050816'); sky.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = sky; ctx.fillRect(-10, -10, W + 20, this.hy + 12);
    for (const st of this.stars) {
      ctx.globalAlpha = 0.4 + 0.4 * Math.sin(this.t * 2 + st.p);
      ctx.fillStyle = '#e0e7ff';
      ctx.fillRect(st.x * W, st.y * this.hy * 0.7, st.r, st.r);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.arc(W * 0.82, this.hy * 0.3, Math.min(W, H) * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath(); ctx.arc(W * 0.82 + 6, this.hy * 0.3 - 3, Math.min(W, H) * 0.04, 0, Math.PI * 2); ctx.fill();
    // Şehir silueti
    for (const b of this.buildings) {
      const bx = b.x * W, bw = b.w * W, bh = b.h * this.hy * 0.75;
      ctx.fillStyle = b.tint;
      ctx.fillRect(bx, this.hy - bh, bw, bh + 2);
      for (const wn of b.wins) {
        if (!wn.on) continue;
        ctx.fillStyle = wn.u < 0.3 ? 'rgba(244,114,182,0.7)' : 'rgba(253,224,71,0.65)';
        ctx.fillRect(bx + 2 + wn.u * (bw - 6), this.hy - bh + 3 + wn.v * (bh - 8), 2, 3);
      }
    }
    // Çatı (yol)
    ctx.fillStyle = '#0b0f24';
    ctx.fillRect(-10, this.hy, W + 20, H - this.hy + 10);
    const half = this.laneW * 1.5;
    const band = 8;
    const off = this.dist % (band * 2);
    for (let z = -off - band * 2; z < NightCourierGame.ZFAR; z += band) {
      const a = this.proj(Math.max(-4, z)), b = this.proj(Math.min(NightCourierGame.ZFAR, z + band));
      const idx = Math.floor((z + off + 1000 * band) / band) % 2;
      ctx.fillStyle = idx ? '#1a1744' : '#15123a';
      ctx.beginPath();
      ctx.moveTo(W / 2 - half * a.s, a.y); ctx.lineTo(W / 2 + half * a.s, a.y);
      ctx.lineTo(W / 2 + half * b.s, b.y); ctx.lineTo(W / 2 - half * b.s, b.y);
      ctx.closePath(); ctx.fill();
    }
    // Neon kenarlar ve şerit çizgileri
    const near = this.proj(-4), far = this.proj(NightCourierGame.ZFAR);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#e879f9'; ctx.shadowColor = '#e879f9'; ctx.shadowBlur = 8;
    [-1, 1].forEach(sg => { ctx.beginPath(); ctx.moveTo(W / 2 + sg * half * near.s, near.y); ctx.lineTo(W / 2 + sg * half * far.s, far.y); ctx.stroke(); });
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(103,232,249,0.35)'; ctx.lineWidth = 1.5;
    [-0.5, 0.5].forEach(k => {
      for (let z = -off; z < NightCourierGame.ZFAR; z += band * 2) {
        const a = this.proj(Math.max(-4, z)), b = this.proj(Math.min(NightCourierGame.ZFAR, z + band));
        ctx.beginPath(); ctx.moveTo(W / 2 + k * this.laneW * a.s, a.y);
        ctx.lineTo(W / 2 + k * this.laneW * b.s, b.y); ctx.stroke();
      }
    });

    // Uzaktan yakına sırayla: kapı, engeller, paralar, oyuncu
    const items = [];
    if (this.gate) items.push({ z: this.gate.z, draw: () => this.drawGate(this.gate) });
    this.obstacles.forEach(o => items.push({ z: o.z, draw: () => this.drawObstacle(o) }));
    this.coinsList.forEach(c => items.push({ z: c.z, draw: () => this.drawCoin(c) }));
    items.sort((a, b) => b.z - a.z);
    const behind = items.filter(i => i.z > 0.5), front = items.filter(i => i.z <= 0.5);
    behind.forEach(i => i.draw());
    this.drawPlayer();
    front.forEach(i => i.draw());

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life * 1.6);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      ctx.globalAlpha = Math.min(1, t.life * 2);
      ctx.fillStyle = t.color;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    if (this.gatesPassed < 2 && this.t < 9) {
      ctx.fillStyle = 'rgba(226,232,240,0.75)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText('← → şerit · ↑ zıpla · ↓ eğil · şeride dokun', W / 2, H - 4);
    }
    ctx.restore();
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(244,63,94,${this.flash * 0.5})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  drawGate(g) {
    const ctx = this.ctx;
    if (g.z > NightCourierGame.ZFAR || g.z < -5) return;
    const { s, y } = this.proj(g.z);
    const lw = this.laneW * s;
    const top = y - lw * 1.08, bottom = y - lw * 0.12;
    const fade = Math.min(1, (NightCourierGame.ZFAR - g.z) / 15);
    ctx.globalAlpha = fade * (g.passed ? 0.5 : 1);
    // direkler
    ctx.fillStyle = '#334155';
    ctx.fillRect(this.laneX(-0.5, s) - 3 * s, top - lw * 0.1, 6 * s + 1, y - top + lw * 0.1);
    ctx.fillRect(this.laneX(2.5, s) - 3 * s, top - lw * 0.1, 6 * s + 1, y - top + lw * 0.1);
    for (let i = 0; i < 3; i++) {
      const cx = this.laneX(i, s), pw = lw * 0.92;
      const col = NightCourierGame.LANE_COLORS[i];
      const reveal = this.revealing && this.q && this.gate === g;
      const ok = g.options[i] && g.options[i].correct;
      const picked = reveal && i === this.lane && !ok;
      ctx.fillStyle = reveal ? (ok ? 'rgba(16,185,129,0.85)' : picked ? 'rgba(225,29,72,0.8)' : 'rgba(15,23,42,0.85)') : 'rgba(15,23,42,0.82)';
      ctx.strokeStyle = reveal && ok ? '#6ee7b7' : col;
      ctx.lineWidth = Math.max(1, 3 * s);
      ctx.shadowColor = col; ctx.shadowBlur = 10 * s;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(cx - pw / 2, top, pw, bottom - top, 6 * s); else ctx.rect(cx - pw / 2, top, pw, bottom - top);
      ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      if (s > 0.16 && g.options[i]) {
        let size = Math.max(7, Math.round(lw * 0.13));
        ctx.font = `bold ${size}px system-ui, sans-serif`;
        let lines = this.wrapText(ctx, g.options[i].text, pw * 0.86, size);
        while (lines.length * size * 1.15 > (bottom - top) * 0.86 && size > 7) {
          size--; ctx.font = `bold ${size}px system-ui, sans-serif`;
          lines = this.wrapText(ctx, g.options[i].text, pw * 0.86, size);
        }
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        const lh = size * 1.15;
        const startY = (top + bottom) / 2 - (lines.length - 1) * lh / 2 + size * 0.35;
        lines.forEach((ln, k) => ctx.fillText(ln, cx, startY + k * lh));
      }
    }
    ctx.globalAlpha = 1;
  }

  drawObstacle(o) {
    const ctx = this.ctx;
    if (o.z > NightCourierGame.ZFAR) return;
    const { s, y } = this.proj(o.z);
    const lw = this.laneW * s, cx = this.laneX(o.lane, s);
    if (o.type === 'chimney') {
      const w = lw * 0.5, h = lw * 0.42;
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(cx - w / 2, y - h, w, h);
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(cx - w / 2 - 2 * s, y - h - 5 * s, w + 4 * s, 6 * s);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
      for (let r = 1; r < 4; r++) { ctx.beginPath(); ctx.moveTo(cx - w / 2, y - h * r / 4); ctx.lineTo(cx + w / 2, y - h * r / 4); ctx.stroke(); }
      ctx.fillStyle = 'rgba(148,163,184,0.35)';
      const puff = (this.t * 1.5) % 1;
      ctx.beginPath(); ctx.arc(cx, y - h - 10 * s - puff * 20 * s, (6 + puff * 8) * s, 0, Math.PI * 2); ctx.fill();
    } else {
      const ph = lw * 0.95, ry = y - lw * 0.62;
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = Math.max(1, 3 * s);
      ctx.beginPath(); ctx.moveTo(cx - lw * 0.46, y); ctx.lineTo(cx - lw * 0.46, y - ph); ctx.moveTo(cx + lw * 0.46, y); ctx.lineTo(cx + lw * 0.46, y - ph); ctx.stroke();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = Math.max(1, 1.5 * s);
      ctx.beginPath(); ctx.moveTo(cx - lw * 0.46, ry); ctx.quadraticCurveTo(cx, ry + lw * 0.06, cx + lw * 0.46, ry); ctx.stroke();
      const cols = ['#f472b6', '#60a5fa', '#facc15', '#34d399'];
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = cols[k];
        const x = cx - lw * 0.34 + k * lw * 0.22;
        ctx.fillRect(x - lw * 0.07, ry + lw * 0.02, lw * 0.14, lw * 0.2);
      }
    }
  }

  drawCoin(c) {
    const ctx = this.ctx;
    if (c.z > NightCourierGame.ZFAR || c.z < -3) return;
    const { s, y } = this.proj(c.z);
    const r = Math.max(2, this.laneW * s * 0.07);
    const cx = this.laneX(c.lane, s), cy = y - this.laneW * s * 0.28;
    const sq = Math.abs(Math.cos(this.t * 4 + c.z));
    ctx.fillStyle = '#fbbf24'; ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.ellipse(cx, cy, r * (0.35 + 0.65 * sq), r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }

  drawPlayer() {
    const ctx = this.ctx;
    const lw = this.laneW;
    const x = this.W / 2 + (this.vis - 1) * lw;
    const jumpH = this.jumpT >= 0 ? Math.sin(Math.PI * this.jumpT / 0.62) : 0;
    const sliding = this.slideT >= 0;
    const baseY = this.by - jumpH * lw * 0.55;
    const h = lw * (sliding ? 0.3 : 0.55), w = lw * 0.26;
    const run = this.revealing ? 0 : Math.sin(this.t * 16);
    const tilt = this.stumble > 0 ? Math.sin(this.t * 30) * 0.12 : (this.lane - this.vis) * -0.15;
    // gölge
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(x, this.by, w * (0.8 - jumpH * 0.3), w * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(x, baseY);
    ctx.rotate(tilt);
    // bacaklar
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = w * 0.24; ctx.lineCap = 'round';
    if (!sliding) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.2, -h * 0.42); ctx.lineTo(-w * 0.22 + run * w * 0.18, -h * 0.02 + Math.max(0, run) * -h * 0.1);
      ctx.moveTo(w * 0.2, -h * 0.42); ctx.lineTo(w * 0.22 - run * w * 0.18, -h * 0.02 + Math.max(0, -run) * -h * 0.1);
      ctx.stroke();
    }
    // gövde (ceket)
    ctx.fillStyle = '#0891b2';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-w / 2, -h, w, h * 0.62, w * 0.2); else ctx.rect(-w / 2, -h, w, h * 0.62);
    ctx.fill();
    // kurye çantası
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-w * 0.42, -h * 0.98, w * 0.84, h * 0.46);
    ctx.fillStyle = '#fed7aa';
    ctx.fillRect(-w * 0.42, -h * 0.8, w * 0.84, h * 0.05);
    ctx.fillStyle = '#7c2d12';
    ctx.font = `bold ${Math.max(7, w * 0.26)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('EW', 0, -h * 0.6);
    // kollar
    ctx.strokeStyle = '#0e7490'; ctx.lineWidth = w * 0.18;
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, -h * 0.9); ctx.lineTo(-w * 0.62, -h * 0.62 - run * h * 0.08);
    ctx.moveTo(w * 0.5, -h * 0.9); ctx.lineTo(w * 0.62, -h * 0.62 + run * h * 0.08);
    ctx.stroke();
    // kafa + kask
    ctx.fillStyle = '#fcd34d';
    ctx.beginPath(); ctx.arc(0, -h - w * 0.28, w * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath(); ctx.arc(0, -h - w * 0.32, w * 0.33, Math.PI, 0); ctx.fill();
    ctx.restore();
  }

  // --- Bitiş ------------------------------------------------------------------
  // Skor ve rekor yarıda çıkılsa da yazılır (finish ve destroy'dan, tur başına bir kez)
  _save() {
    WordProgress.flush();
    try { if (AuthStore && AuthStore.user && AuthStore.user.id) AuthStore.recordStatToBackend('night-courier', this.score, []); } catch (e) { /* yoksay */ }
    const best = NightCourierGame.loadBest();
    if (this.score <= (best[this.duration] || 0)) return false;
    best[this.duration] = this.score;
    try { localStorage.setItem(NightCourierGame.BEST_KEY, JSON.stringify(best)); } catch (e) { /* yoksay */ }
    return true;
  }

  finish() {
    if (this.phase !== 'play') return;
    this.phase = 'over';
    this.cleanupRun();
    this.toggleTimer(false);
    AudioService.playSfx('win');
    const isRecord = this._save();
    const total = this.correctCount + this.wrongCount;
    const acc = total ? Math.round(this.correctCount / total * 100) : 0;
    const missed = Array.from(this.missed.values());
    const cell = (label, val, cls) => `<div class="p-3 rounded-xl bg-slate-800/80 border border-slate-700">
      <span class="text-[11px] uppercase text-slate-400 font-semibold block">${label}</span>
      <span class="text-2xl font-mono font-bold ${cls}">${val}</span></div>`;
    this.stage.innerHTML = `
      <div class="text-center p-4 sm:p-6 max-w-lg mx-auto w-full animate-pop">
        <div class="text-4xl mb-1">📦</div>
        <h3 class="text-2xl font-bold font-display text-white mb-1">Teslimat Bitti!</h3>
        <p class="text-slate-400 text-sm mb-4">${this.duration} saniyelik koşu · %${acc} doğruluk · ${this.coins} 🪙${isRecord && this.score > 0 ? ' · <span class="text-amber-300 font-bold">Yeni rekor!</span>' : ''}</p>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
          ${cell('Skor', this.score, 'text-white')}${cell('Doğru kapı', this.correctCount, 'text-emerald-400')}
          ${cell('Yanlış kapı', this.wrongCount, 'text-rose-400')}${cell('En uzun seri', this.maxCombo, 'text-amber-400')}
        </div>
        ${missed.length ? `
          <p class="text-xs text-slate-400 text-left mb-1.5">Kaçırdığınız kelimeler (${missed.length})</p>
          <div id="nc-missed" class="space-y-1.5 max-h-56 overflow-y-auto mb-4 text-left">
            ${missed.map(w => `<div class="px-3 py-2 rounded-lg bg-slate-900/70 border border-rose-500/30 text-sm">
              <b class="text-rose-300">${escapeHtml(w.en)}</b> <span class="text-slate-300">— ${escapeHtml(w.tr)}</span></div>`).join('')}
          </div>` : '<p class="text-sm text-emerald-300 mb-4">Hiç yanlış kapıdan geçmediniz!</p>'}
        <div class="flex items-center justify-center gap-2 flex-wrap">
          ${missed.length ? '<button id="nc-study" class="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm">Kaçırdıklarımı Çalış</button>' : ''}
          <button id="nc-replay" class="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-sm">Tekrar Koş</button>
          <button id="nc-change" class="px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-semibold text-sm">Süre / Mod Değiştir</button>
          <button onclick="closeGame()" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700">Menüye Dön</button>
        </div>
      </div>`;
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    on('nc-replay', () => this.countdown(this.duration));
    on('nc-change', () => this.backToSelect());
    on('nc-study', () => {
      this.destroy();
      currentGameInstance = new ReviewCenterGame(missed);
      currentGameInstance.init();
    });
  }

  cleanupRun() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
    if (this.scene3d) { this.scene3d.dispose(); this.scene3d = null; }
    this.timers.forEach(t => clearTimeout(t));
    this.timers = [];
    this.listeners.forEach(off => off());
    this.listeners = [];
  }

  destroy() {
    if (this.phase === 'play' && this.score > 0) this._save();
    this.phase = 'destroyed';
    this.cleanupRun();
    this.toggleTimer(false);
  }
}

GAMES['night-courier'] = NightCourierGame;





// ============================================================================
// MODÜL: KOLAYDAN ZORA · ZİRVE TIRMANIŞI (3D dağ + öğrenme kartları + test)
// ============================================================================
// Sahne yalnızca çizer: setLevels / map(seviye) / camp(seviye) / climb() / slip() / celebrate() / attach(wrap) / detach().
// Dağı saran yol 50 basamaktır (5 seviye x 10); her testte tırmanıcı o seviyenin 10 basamağını çıkar.
class MountainScene3D {
  static COLORS = ['#34d399', '#22d3ee', '#60a5fa', '#a78bfa', '#fbbf24'];
  static H = 5;            // yolun bittiği yükseklik
  static TURN = Math.PI * 3.3;

  static r(t) { return 3.1 - 2.15 * t; }
  static a(t) { return 1.2 - MountainScene3D.TURN * t; }
  static at(t, out = 0) {
    const r = MountainScene3D.r(t) + out, a = MountainScene3D.a(t);
    return [Math.cos(a) * r, t * MountainScene3D.H, Math.sin(a) * r];
  }

  constructor(T, still) {
    this.T = T;
    this.still = !!still;
    this.disposables = [];
    this.t = 0;
    this.mode = 'map';
    this.level = 1;
    this.step = 0;
    this.pos = 0;                 // tırmanıcının yol üzerindeki yeri (0..1)
    this.fromT = 0; this.toT = 0; this.hop = 1; this.shake = 0; this.party = 0;
    this.fractions = [0, 0, 0, 0, 0];
    const r = this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.toneMapping = T.ACESFilmicToneMapping;
    r.outputColorSpace = T.SRGBColorSpace;
    r.domElement.className = 'ls3d-canvas';
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(34, 1, 0.1, 80);
    this.cam = null;
    this._light();
    this._land();
    this._steps();
    this._climber();
    this._sparks();
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    this.last = performance.now();
    const loop = (now) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (!this.wrap) return;     // kart ekranında tuval görünmez: çizim durur
      this.update(dt);
      r.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(loop);
  }

  attach(wrap) { this.wrap = wrap; wrap.appendChild(this.renderer.domElement); this.resize(); }
  detach() { this.wrap = null; this.renderer.domElement.remove(); }

  resize() {
    if (!this.wrap) return;
    const w = this.wrap.clientWidth || 320, h = this.wrap.clientHeight || 160;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _keep(o) { this.disposables.push(o); return o; }
  _mat(color, extra) { return this._keep(new this.T.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, flatShading: true }, extra))); }

  _light() {
    const T = this.T;
    this.scene.add(new T.HemisphereLight(0xdbeafe, 0x3f3a5a, 1.7));
    this.sun = new T.DirectionalLight(0xfff1d6, 2.6);
    this.scene.add(this.sun);
  }

  _land() {
    const T = this.T, M = MountainScene3D, H = M.H, TOP = H + 1.15;
    // Dağ: halka halka örülmüş, köşeli yüzey; renk yüksekliğe göre (çimen → kaya → kar)
    const SEG = 44, ROW = 26, noise = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
    const radius = (y) => (y <= H ? M.r(y / H) - 0.08 : (M.r(1) - 0.08) * (1 - (y - H) / (TOP - H)));
    const P = (i, j) => {
      const y = (j / ROW) * TOP, k = i % SEG, a = (k / SEG) * Math.PI * 2 + (j % 2) * 0.07;
      const r = Math.max(0, radius(y) - noise(k, j) * 0.2 * (j < ROW ? 1 : 0));
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    };
    const pos = [], col = [], c = new T.Color();
    const tri = (...v) => {
      const y = (v[0][1] + v[1][1] + v[2][1]) / 3, n = noise(pos.length, 7);
      c.set(y < 0.9 + n * 0.5 ? '#3f7d4e' : y < 3.5 + n * 0.8 ? (n > 0.5 ? '#6b7290' : '#5a607c') : '#eef4ff');
      c.multiplyScalar(0.86 + n * 0.22);
      v.forEach(p => { pos.push(...p); col.push(c.r, c.g, c.b); });
    };
    for (let j = 0; j < ROW; j++) for (let i = 0; i < SEG; i++) {
      const a = P(i, j), b = P(i + 1, j), d = P(i, j + 1), e = P(i + 1, j + 1);
      tri(a, d, b);
      if (j < ROW - 1) tri(b, d, e);
    }
    const g = this._keep(new T.BufferGeometry());
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    this.scene.add(new T.Mesh(g, this._mat(0xffffff, { vertexColors: true })));
    // Yüzen ada tabanı
    const grass = new T.Mesh(this._keep(new T.CylinderGeometry(4.25, 4.05, 0.3, 28)), this._mat(0x4f9a5f));
    grass.position.y = -0.15;
    const rock = new T.Mesh(this._keep(new T.ConeGeometry(4, 2.6, 14)), this._mat(0x4b4a66));
    rock.rotation.x = Math.PI; rock.position.y = -1.6;
    this.scene.add(grass, rock);
    // Çamlar (yolun dışında kalır)
    const N = 30, m = new T.Matrix4();
    const trees = new T.InstancedMesh(this._keep(new T.ConeGeometry(0.17, 0.55, 6)), this._mat(0x2f6b46), N);
    for (let i = 0; i < N; i++) {
      const a = i * 2.4, r = 3.72 + noise(i, 3) * 0.35, s = 0.7 + noise(i, 5) * 0.7;
      m.makeScale(s, s, s).setPosition(Math.cos(a) * r, 0.27 * s, Math.sin(a) * r);
      trees.setMatrixAt(i, m);
    }
    this.scene.add(trees);
    // Bulutlar (yalnızca harita görünümünde)
    this.clouds = new T.Group();
    const ball = this._keep(new T.IcosahedronGeometry(0.4, 1)), white = this._mat(0xffffff, { transparent: true, opacity: 0.85, emissive: 0x8fa3c8, emissiveIntensity: 0.35 });
    for (let i = 0; i < 5; i++) {
      const cl = new T.Group();
      [[0, 0, 1], [0.42, -0.06, 0.72], [-0.42, -0.08, 0.66]].forEach(([x, y, s]) => { const b = new T.Mesh(ball, white); b.position.set(x, y, 0); b.scale.set(s, s * 0.6, s); cl.add(b); });
      const a = i * 1.26;
      cl.position.set(Math.cos(a) * 4.1, 2.5 + (i % 3) * 0.95, Math.sin(a) * 4.1);
      cl.rotation.y = -a + Math.PI / 2;
      this.clouds.add(cl);
    }
    this.scene.add(this.clouds);
  }

  _steps() {
    const T = this.T, M = MountainScene3D, m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    this.steps = new T.InstancedMesh(this._keep(new T.BoxGeometry(1, 1, 1)), this._mat(0xffffff, { roughness: 0.55 }), 50);
    for (let i = 0; i < 50; i++) {
      const t = (i + 1) / 50, [x, y, z] = M.at(t, 0.08);
      const arc = (M.TURN / 50) * (M.r(t) + 0.3);
      q.setFromAxisAngle(up, -M.a(t));
      m.compose(new T.Vector3(x, y - 0.11, z), q, new T.Vector3(0.74, 0.22, arc * 0.9));
      this.steps.setMatrixAt(i, m);
    }
    this.scene.add(this.steps);
    // Seviye sonu bayrakları
    const pole = this._keep(new T.CylinderGeometry(0.02, 0.02, 0.85, 6)), poleM = this._mat(0xe2e8f0);
    const cloth = this._keep(new T.BufferGeometry());
    cloth.setAttribute('position', new T.Float32BufferAttribute([0, 0.18, 0, 0.44, 0, 0, 0, -0.18, 0], 3));
    cloth.computeVertexNormals();
    this.flags = M.COLORS.map((color, i) => {
      const f = new T.Group(), p = new T.Mesh(pole, poleM);
      const mat = this._mat(color, { side: T.DoubleSide, emissive: color, emissiveIntensity: 0.15 });
      const cl = new T.Mesh(cloth, mat);
      p.position.y = 0.42; cl.position.y = 0.66;
      f.add(p, cl);
      f.position.set(...M.at((i + 1) / 5, -0.05));
      f.rotation.y = -M.a((i + 1) / 5) - Math.PI / 2;
      f.userData = { cl, mat };
      this.scene.add(f);
      return f;
    });
  }

  _climber() {
    const T = this.T, g = this.hero = new T.Group();
    const part = (geo, color, x, y, z) => { const b = new T.Mesh(this._keep(geo), this._mat(color, { flatShading: false, roughness: 0.6 })); b.position.set(x, y, z); g.add(b); return b; };
    this.legs = [part(new T.CapsuleGeometry(0.035, 0.08, 3, 8), 0x1e293b, 0, 0.075, 0.05), part(new T.CapsuleGeometry(0.035, 0.08, 3, 8), 0x1e293b, 0, 0.075, -0.05)];
    part(new T.CapsuleGeometry(0.09, 0.12, 4, 12), 0xf97316, 0, 0.25, 0);          // mont
    part(new T.BoxGeometry(0.1, 0.2, 0.17), 0x2563eb, -0.11, 0.27, 0);             // sırt çantası
    part(new T.SphereGeometry(0.085, 16, 12), 0xffd9b8, 0.01, 0.44, 0);            // yüz
    part(new T.SphereGeometry(0.092, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xdc2626, 0, 0.455, 0);
    part(new T.SphereGeometry(0.03, 8, 6), 0xffffff, 0, 0.56, 0);                  // ponpon
    [0.035, -0.035].forEach(z => part(new T.SphereGeometry(0.012, 6, 6), 0x0f172a, 0.085, 0.445, z));
    const stick = part(new T.CylinderGeometry(0.008, 0.008, 0.36, 5), 0xfde68a, 0.12, 0.18, 0.13);
    stick.rotation.z = -0.2;
    this.heroScale = 1.25;
    this.scene.add(g);
  }

  _sparks() {
    const T = this.T, N = this.N = 160;
    this.p = { pos: new Float32Array(N * 3).fill(99), vel: new Float32Array(N * 3), col: new Float32Array(N * 3), life: new Float32Array(N), next: 0 };
    const pg = this._keep(new T.BufferGeometry());
    pg.setAttribute('position', new T.BufferAttribute(this.p.pos, 3));
    pg.setAttribute('color', new T.BufferAttribute(this.p.col, 3));
    this.points = new T.Points(pg, this._keep(new T.PointsMaterial({ size: 0.075, vertexColors: true, transparent: true, depthWrite: false })));
    this.points.frustumCulled = false;
    this.scene.add(this.points);
  }

  _spray(n, at, colors, speed) {
    if (this.still) return;
    const c = new this.T.Color();
    for (let i = 0; i < n; i++) {
      const k = this.p.next = (this.p.next + 1) % this.N, j = k * 3, a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      at.forEach((v, x) => { this.p.pos[j + x] = v; });
      this.p.vel[j] = Math.cos(a) * s; this.p.vel[j + 1] = Math.random() * speed * 1.6; this.p.vel[j + 2] = Math.sin(a) * s;
      c.set(colors[i % colors.length]);
      this.p.col[j] = c.r; this.p.col[j + 1] = c.g; this.p.col[j + 2] = c.b;
      this.p.life[k] = 0.5 + Math.random() * 0.7;
    }
  }

  // Basamak renkleri: haritada tamamlanan kısım, testte bu dersin çıkılan basamakları parlak; 8. basamak (geçme çizgisi) altın
  _paint() {
    const c = new this.T.Color();
    for (let i = 0; i < 50; i++) {
      const lv = Math.floor(i / 10), k = i % 10 + 1;
      const now = this.mode === 'climb' && lv === this.level - 1;
      const lit = now ? k <= this.step : k <= Math.floor(this.fractions[lv] * 10 + 1e-6);
      c.set(MountainScene3D.COLORS[lv]);
      if (now && k === 8 && !lit) c.set('#fde047').multiplyScalar(0.75);
      else c.multiplyScalar(lit ? 1 : this.mode === 'map' && lv === this.level - 1 ? 0.5 : 0.3);
      this.steps.setColorAt(i, c);
    }
    this.steps.instanceColor.needsUpdate = true;
    this.flags.forEach((f, i) => { f.userData.mat.emissiveIntensity = this.fractions[i] >= 1 || (this.party && i === this.level - 1) ? 0.8 : 0.12; });
  }

  setLevels(levels) { this.fractions = [0, 1, 2, 3, 4].map(i => { const l = levels && levels[i]; return l && l.total ? l.done / l.total : 0; }); this._paint(); }

  _jumpTo(t, instant) { this.fromT = this.pos; this.toT = t; this.hop = instant || this.still ? 1 : 0; if (this.hop === 1) this.pos = t; }

  map(level) {
    this.mode = 'map'; this.level = level; this.party = 0;
    this._jumpTo((level - 1 + Math.floor(this.fractions[level - 1] * 10 + 1e-6) / 10) / 5, !this.cam);
    this._paint();
  }

  // Seviye testi: bütün dağ görünür, tırmanıcı tahmin edilen yüksekliğe gider (t: 0..1)
  roam(level, t, instant) { this.mode = 'map'; this.level = level; this.party = 0; this._jumpTo(t, instant || !this.cam); this._paint(); }

  camp(level) { this.mode = 'climb'; this.level = level; this.step = 0; this.party = 0; this._jumpTo((level - 1) / 5, true); this._paint(); }

  climb() {
    this.step = Math.min(10, this.step + 1);
    this._jumpTo((this.level - 1) / 5 + this.step / 50);
    this._paint();
  }

  slip() { this.shake = 1; this._spray(12, MountainScene3D.at(this.pos, 0.35), ['#94a3b8', '#fda4af', '#64748b'], 0.7); }

  celebrate() { this.party = 1; this.nextBoom = 0.2; this._paint(); }

  update(dt) {
    const M = MountainScene3D;
    this.t += dt;
    // Tırmanıcı: basamaktan basamağa zıplar
    let lift = 0;
    if (this.hop < 1) {
      const long = Math.abs(this.toT - this.fromT) > 0.05;
      this.hop = Math.min(1, this.hop + dt / (long ? 1.1 : 0.5));
      const e = this.hop * this.hop * (3 - 2 * this.hop);
      this.pos = this.fromT + (this.toT - this.fromT) * e;
      lift = Math.sin(this.hop * Math.PI) * (long ? 0 : 0.28);
      if (this.hop >= 1 && !long) this._spray(14, M.at(this.pos, 0.2), ['#fef9c3', M.COLORS[this.level - 1], '#ffffff'], 0.9);
    }
    this.shake = Math.max(0, this.shake - dt * 1.7);
    const h = this.hero, [x, y, z] = M.at(this.pos, 0.24), a = M.a(this.pos);
    const idle = this.still ? 0 : Math.sin(this.t * 2.4) * 0.012;
    h.position.set(x, y + lift + idle + (this.party && !this.still ? Math.abs(Math.sin(this.t * 6)) * 0.12 : 0), z);
    h.scale.setScalar(this.heroScale * (this.mode === 'map' ? 1.7 : 1));
    h.rotation.set(0, -a + Math.PI / 2 - 0.55, 0);           // yol yönüne, hafif kameraya dönük
    h.rotation.z = Math.sin(this.t * 28) * this.shake * 0.3;
    const sw = this.hop < 1 ? Math.sin(this.hop * Math.PI * 2) * 0.8 : 0;
    this.legs[0].rotation.z = sw; this.legs[1].rotation.z = -sw;
    this.flags.forEach((f, i) => { f.userData.cl.rotation.y = this.still ? 0 : Math.sin(this.t * 3 + i) * 0.28; });
    this.clouds.visible = this.mode === 'map';
    this.clouds.rotation.y += this.still ? 0 : dt * 0.03;

    if (this.party) {
      this.nextBoom -= dt;
      if (this.nextBoom <= 0) { this.nextBoom = 0.6; this._spray(30, [x, y + 0.9, z], [['#fbbf24', '#fff7dd'], ['#a78bfa', '#f0abfc'], ['#38bdf8', '#a5f3fc'], ['#34d399', '#d1fae5']][Math.floor(Math.random() * 4)], 1.5); }
    }
    // Kamera dağın dışından bakar: haritada bütün dağ, testte tırmanıcı ve önündeki basamaklar
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    let want;
    if (this.mode === 'map') {
      const d = Math.max(4.2 / half, 4.5 / half / this.camera.aspect);
      want = { a: M.a((this.level - 0.45) / 5) + (this.still ? 0 : Math.sin(this.t * 0.3) * 0.22), d, y: 2.5 + d * 0.2, ly: 2.35, lr: 0 };
    } else {
      const wide = this.camera.aspect > 1.4, ahead = Math.min(1, this.pos + (wide ? 0.028 : 0.017));
      const d = wide ? 2.9 : 6.4;
      want = { a: M.a(ahead), d: M.r(ahead) + d, y: this.pos * M.H + (wide ? 0.75 : 2.3), ly: this.pos * M.H + (wide ? 0.34 : 0.75), lr: M.r(ahead) };
    }
    if (!this.cam || this.still) this.cam = want;
    else { const k = 1 - Math.pow(0.04, dt); for (const n in want) this.cam[n] += (want[n] - this.cam[n]) * k; }
    const v = this.cam;
    this.camera.position.set(Math.cos(v.a) * v.d, v.y, Math.sin(v.a) * v.d);
    this.camera.lookAt(Math.cos(v.a) * v.lr, v.ly, Math.sin(v.a) * v.lr);
    this.sun.position.set(Math.cos(v.a + 0.7) * 6, v.ly + 6, Math.sin(v.a + 0.7) * 6);

    for (let i = 0; i < this.N; i++) {
      const j = i * 3;
      if (this.p.life[i] <= 0) { this.p.pos[j] = 99; continue; }
      this.p.life[i] -= dt;
      this.p.vel[j + 1] -= 2.6 * dt;
      for (let c = 0; c < 3; c++) this.p.pos[j + c] += this.p.vel[j + c] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.wrap = null;
    this.steps.dispose();
    this.disposables.forEach(o => { try { o.dispose(); } catch (e) { /* yoksay */ } });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

// Kolaydan Zora (Zirve Tırmanışı): seviye haritası → 10 öğrenme kartı → 10 soruluk test → sonuç.
//  * Kartlar ÖĞRETİR, puan/ilerleme yazmaz; ilerlemeyi test yazar (WordStore.recordMistake/recordSuccess).
//  * Test: elle yazılmış cümlesi olan kelime cümle içinde, diğerleri yarı yarıya EN→TR / TR→EN. Yanlışta "Devam" beklenir,
//    kelime testin sonunda bir kez daha sorulur ('practice', puana girmez).
//  * %80 ilk seferde doğru = geçti; yalnızca ilk seferde bilinen kelimeler tamamlanmış sayılır, kaçırılanlar yeni derste gelir.
//  * Seviye yalnızca sunucu leveled_up döndürünce yükselir. Sonuç kaydedilemezse cihazda bekletilir ve sonra gönderilir.
class StepByStepLessonsGame {
  static LEVELS = ['Başlangıç', 'Temel', 'Orta', 'İleri', 'Zirve'];
  static PASS = 0.8;

  constructor() {
    this.phase = 'loading';       // loading | map | cards | quiz | result | destroyed
    this.run = 0;                 // geç dönen isteklerin eski ekranı çizmesini önler
    this.levels = [];
    this.userLevel = 1;
    this.level = 1;
    this.lessonWords = [];
    this.timers = new Set();
    this.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.keyHandler = (e) => this._onKey(e);
    window.addEventListener('keydown', this.keyHandler);
  }

  get stage() { return document.getElementById('game-stage'); }
  get _uid() { return AuthStore.user ? AuthStore.user.id : 'guest'; }
  _later(fn, ms) { const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms); this.timers.add(id); return id; }
  _clearTimers() { this.timers.forEach(clearTimeout); this.timers.clear(); }

  // --- Ana ekrandaki "Seviye N" rozeti ---
  static badge(level) {
    const el = document.getElementById('user-current-level-badge');
    if (el) el.textContent = `Seviye ${Math.min(5, Math.max(1, Number(level) || 1))}`;
  }

  // --- Kaydedilmeyi bekleyen sonuçlar (bağlantı koparsa) ---
  _push(item) { LessonQueue.push(this._uid, item); }
  _sync() { return LessonQueue.send(this._uid); }

  async _get(query) {
    const f = `study_only=${WordStore.useOnlyStudyList === true}&difficult_only=${WordStore.useOnlyDifficult === true}`;
    const resp = await apiFetch(`/api/lessons?${query}&${f}`);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const data = await resp.json();
    if (!data || data.success !== true) throw new Error((data && data.error) || 'Geçersiz yanıt');
    return data;
  }

  async init(opts = {}) {
    setGameHeader('Kolaydan Zora', 'Kelimeleri öğrenin, testi geçin, zirveye tırmanın');
    FlashcardSettings.load();
    updateGameScore(0);
    this._load3d();
    if (opts.resume && await this._resume()) return;
    await (opts.lesson || opts.resume ? this._direct() : this.openMap(true));
  }

  // --- Yarım kalan ders (cihazda, 24 saat; aynı kelime seçimiyle) ---
  static _openKey(uid) { return `lesson_open_v1_${uid}`; }
  static _filters() { return `${Number(WordStore.useOnlyStudyList)}${Number(WordStore.useOnlyDifficult)}`; }
  static openLesson(now = Date.now()) {
    if (!AuthStore.user) return null;
    try {
      const o = JSON.parse(localStorage.getItem(this._openKey(AuthStore.user.id)) || 'null');
      if (!o || !(now - o.at < 864e5) || o.filters !== this._filters() || !Array.isArray(o.words) || !o.words.length || !Array.isArray(o.deck)) return null;
      const byId = new Map(WordStore.getAllWords().map(w => [String(w.id), w]));
      return o.words.every(id => byId.has(id)) ? { ...o, byId } : null;       // kelimelerden biri artık yoksa ders sürdürülmez
    } catch (e) { return null; }
  }

  _saveOpen() {
    const id = (w) => String(w.id);
    try {
      localStorage.setItem(StepByStepLessonsGame._openKey(this._uid), JSON.stringify({
        at: Date.now(), level: this.level, filters: StepByStepLessonsGame._filters(), phase: this.phase, review: this.review,
        words: this.lessonWords.map(id), deck: (this.deck || []).map(d => [id(d.word), d.repeat]), card: this.cardIndex || 0,
        asked: [...this.asked], missed: [...this.missed.values()].map(id), before: [...this.stageBefore]
      }));
    } catch (e) { /* yoksay */ }
  }
  _clearOpen() { try { localStorage.removeItem(StepByStepLessonsGame._openKey(this._uid)); } catch (e) { /* yoksay */ } }

  // Kartta kalındıysa o karttan, testte kalındıysa testin başından sürer. asked/missed geri geldiği için hiçbir cevap iki kez yazılmaz.
  async _resume() {
    const o = StepByStepLessonsGame.openLesson();
    if (!o) return false;
    const run = ++this.run;
    this._loading('Dersiniz açılıyor...');
    await SentenceBank.load();
    if (run !== this.run || this.phase === 'destroyed') return true;
    const w = (id) => o.byId.get(String(id));
    this.level = o.level;
    this.lessonWords = o.words.map(w);
    this.review = !!o.review;
    this.stageBefore = new Map(o.before);
    this.asked = new Set(o.asked);
    this.missed = new Map(o.missed.map(w).filter(Boolean).map(x => [WordProgress.key(x), x]));
    this.deck = o.deck.map(([id, repeat]) => ({ word: w(id), repeat })).filter(d => d.word);
    if (o.phase === 'quiz' || !this.deck.length) { this.startQuiz(); return true; }
    this.phase = 'cards';
    this.cardIndex = Math.min(this.deck.length - 1, Math.max(0, o.card));
    this._renderCard(true);
    return true;
  }

  // Bugün'deki ana düğme: haritada ikinci kez "başla" dedirtmeden sıradaki ders
  async _direct() {
    const run = ++this.run;
    this._loading('Dersiniz hazırlanıyor...');
    let data;
    try {
      await this._sync();
      data = await this._get('overview=1');
    } catch (e) {
      if (run === this.run && this.phase !== 'destroyed') this._error('Bağlantı Hatası', 'Ders yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin.', () => this._direct());
      return;
    }
    if (run !== this.run || this.phase === 'destroyed') return;
    if (!Array.isArray(data.levels)) { this._error('Kelime Yok', data.error || 'Seçili havuzda kelime yok.'); return; }
    this._setLevels(data.levels, data.user_level, data.level_ready);
    this.level = this._last() || this._suggest();
    if (this.levels.every(l => l.done >= l.total)) { this._renderMap(); return; }     // hepsi bitti: ne yapacağını kullanıcı seçer
    await this.startLesson(this.level);
  }

  _load3d() {
    NightCourierGame.loadThree().then(T => {
      if (!T || this.phase === 'destroyed') return;
      try { this.scene3d = new MountainScene3D(T, this.reducedMotion); } catch (e) { console.warn('3D dağ açılamadı:', e); return; }
      this.scene3d.setLevels(this.levels);
      this._place();
      this._mount();
    });
  }

  // Geç yüklenen sahneyi o anki ekrana göre konumlandırır
  _place() {
    if (this.phase === 'map') this.scene3d.map(this.level);
    else if (this.phase === 'quiz') { this.scene3d.camp(this.level); this.scene3d.step = this.score; this.scene3d._jumpTo((this.level - 1) / 5 + this.score / 50, true); this.scene3d._paint(); }
  }

  // Tuvali o anki ekranın #ls3d-view kutusuna taşır (yoksa çizimi durdurur)
  _mount() {
    const v = document.getElementById('ls3d-view');
    if (!this.scene3d) return;
    if (v) { v.classList.remove('hidden'); this.scene3d.attach(v); } else this.scene3d.detach();
  }

  _html(html) {
    const stage = this.stage;
    if (!stage) return;
    if (this.scene3d) this.scene3d.detach();
    stage.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
    this._mount();
  }

  _on(id, fn) { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); }

  _wrap(inner, cls = '') { return `<div class="mc3d ls3d w-full ${cls} flex flex-col items-center ${this.reducedMotion ? 'mc3d-still' : ''}">${inner}</div>`; }

  _loading(text) {
    this.phase = 'loading';
    this._clearTimers();
    this._html(`<div class="flex flex-col items-center p-8 gap-3 text-center"><div class="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div><span class="text-white font-bold text-sm">${text}</span></div>`);
  }

  _error(title, message, retry) {
    this.phase = 'error';
    this._html(`<div class="text-center p-8 max-w-md">
        <h3 class="text-xl font-bold font-display text-white mb-2">${escapeHtml(title)}</h3>
        <p class="text-slate-400 text-sm mb-6">${escapeHtml(message)}</p>
        <div class="flex flex-wrap justify-center gap-3">
          ${retry ? '<button id="lesson-error-retry" class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition">Tekrar Dene</button>' : ''}
          <button id="lesson-exit" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700 transition">Menüye Dön</button>
        </div></div>`);
    this._on('lesson-error-retry', retry);
    this._on('lesson-exit', () => closeGame());
  }

  // ---------------------------------------------------------------- HARİTA
  async openMap(first = false) {
    const run = ++this.run;
    this._loading('Harita hazırlanıyor...');
    let data;
    try {
      await this._sync();
      data = await this._get('overview=1');
    } catch (e) {
      if (run !== this.run || this.phase === 'destroyed') return;
      this._error('Bağlantı Hatası', 'Seviyeler yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.', () => this.openMap(first));
      return;
    }
    if (run !== this.run || this.phase === 'destroyed') return;
    if (!Array.isArray(data.levels)) { this._error('Kelime Yok', data.error || 'Seçili havuzda kelime yok.'); return; }
    this._setLevels(data.levels, data.user_level, data.level_ready);
    if (first || !this._open(this.level)) this.level = this._last() || this._suggest();
    this._renderMap();
  }

  _setLevels(levels, userLevel, ready) {
    if (Array.isArray(levels)) this.levels = levels;
    if (userLevel) { this.userLevel = userLevel; StepByStepLessonsGame.badge(userLevel); LevelFocus.update(userLevel, ready); }
    if (this.scene3d) this.scene3d.setLevels(this.levels);
  }

  _open(n) { const l = this.levels[n - 1]; return !!l && l.total > 0; }

  // En son çalışılan seviye (bitmediyse harita onunla açılır; kullanıcı her seferinde yeniden seçmesin)
  get _lastKey() { return `lesson_last_level_v1_${this._uid}`; }
  _last() {
    let n = 0;
    try { n = Number(localStorage.getItem(this._lastKey)) || 0; } catch (e) { /* yoksay */ }
    return this._open(n) && this.levels[n - 1].done < this.levels[n - 1].total ? n : 0;
  }

  // Önerilen seviye: kullanıcının seviyesi; o bitmiş ya da boşsa bitmemiş en yakın seviye
  _suggest() {
    const order = [1, 2, 3, 4, 5].sort((a, b) => Math.abs(a - this.userLevel) - Math.abs(b - this.userLevel) || b - a);
    return order.find(n => this._open(n) && this.levels[n - 1].done < this.levels[n - 1].total) || order.find(n => this._open(n)) || 1;
  }

  _renderMap() {
    this.phase = 'map';
    updateGameScore(0);
    const allDone = this.levels.every(l => l.done >= l.total);
    const fresh = !LevelTestGame.last(this._uid) && this.levels.every(l => !l.done);     // hiç başlamamış: test öne çıkar
    const filtered = WordStore.useOnlyStudyList || WordStore.useOnlyDifficult;
    this._html(this._wrap(`
      <div class="ls3d-map">
        <div class="ls3d-view hidden" id="ls3d-view"></div>
        <div class="ls3d-side">
          ${filtered ? '<p class="ls3d-note">Yalnızca seçtiğiniz (özel / zorlu) kelimelerle çalışıyorsunuz.</p>' : ''}
          <div class="ls3d-levels" role="radiogroup" aria-label="Seviye">
            ${this.levels.map((l, i) => {
              const pct = l.total ? (l.done / l.total) * 100 : 0;
              return `<button class="ls3d-level" data-level="${l.level}" role="radio" ${l.total ? '' : 'disabled'} style="--c:${MountainScene3D.COLORS[i]}">
                <span class="ls3d-num">${l.total && l.done >= l.total ? '✓' : l.level}</span>
                <span class="ls3d-body"><span class="ls3d-name"><b>${StepByStepLessonsGame.LEVELS[i]}</b><small>${l.total ? `${l.done} / ${l.total}` : 'kelime yok'}</small></span>
                <span class="ls3d-bar"><i style="width:${l.done ? Math.max(2, pct) : 0}%"></i></span></span>
              </button>`;
            }).join('')}
          </div>
          <button id="lesson-start-btn" class="ls3d-go"></button>
          <p class="ls3d-hint" id="lesson-hint"></p>
          <button id="lesson-test-btn" class="lt3d-open ${fresh ? 'new' : ''}">${fresh ? 'Nereden başlayacağınızı bilmiyor musunuz? <b>Seviyemi bul</b>' : '<b>Seviyemi bul</b> testi'}</button>
          ${allDone ? '<button id="lesson-reset-btn" class="ls3d-link">Bütün seviyeler bitti! Baştan başla</button>' : ''}
        </div>
      </div>`, 'max-w-4xl'));
    document.querySelectorAll('.ls3d-level').forEach(b => b.addEventListener('click', () => { AudioService.playSfx('click'); this._select(Number(b.dataset.level)); }));
    this._on('lesson-start-btn', () => { AudioService.playSfx('click'); this.startLesson(this.level); });
    this._on('lesson-reset-btn', () => this.reset());
    this._on('lesson-test-btn', () => { AudioService.playSfx('click'); launchGame('level-test'); });
    this._select(this.level);
  }

  _select(n) {
    if (this.phase !== 'map' || !this._open(n)) return;
    this.level = n;
    document.querySelectorAll('.ls3d-level').forEach(b => { const on = Number(b.dataset.level) === n; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    const l = this.levels[n - 1], go = document.getElementById('lesson-start-btn');
    if (go) go.textContent = l.done >= l.total ? `Seviye ${n} · Tekrar Dersi` : `Seviye ${n} · Derse Başla`;
    const hint = document.getElementById('lesson-hint'), left = l.total - l.done;
    if (hint) hint.textContent = left > 0 ? `Kalan ${left} kelime · yaklaşık ${Math.ceil(left / 10)} ders · kolaydan zora sırayla` : 'Bu seviye bitti; istediğiniz kadar tekrar edebilirsiniz';
    if (this.scene3d) this.scene3d.map(n);
  }

  async reset() {
    if (!window.confirm('Kolaydan Zora ilerlemeniz sıfırlanıp Seviye 1\'den başlanacak. Kelimeleriniz ve hafıza aşamalarınız değişmez. Emin misiniz?')) return;
    const run = ++this.run;
    this._loading('Sıfırlanıyor...');
    let ok = false;
    try {
      const resp = await apiFetch('/api/lessons', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reset' }) });
      ok = resp.ok && (await resp.json()).success === true;
    } catch (e) { /* aşağıda bildirilir */ }
    if (run !== this.run || this.phase === 'destroyed') return;
    showToast(ok ? 'Yeni tur başladı. İyi tırmanışlar!' : 'Sıfırlanamadı, bağlantınızı kontrol edip tekrar deneyin.', ok ? 'success' : 'warning');
    this.openMap(true);
  }

  // ---------------------------------------------------------------- DERS
  async startLesson(level) {
    const run = ++this.run;
    this._loading(`Seviye ${level} hazırlanıyor...`);
    let data;
    try {
      [data] = await Promise.all([this._get(`level=${level}`), SentenceBank.load()]);
    } catch (e) {
      if (run !== this.run || this.phase === 'destroyed') return;
      this._error('Bağlantı Hatası', 'Ders yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.', () => this.startLesson(level));
      return;
    }
    if (run !== this.run || this.phase === 'destroyed') return;
    if (!data.lesson || !data.lesson.words_data || !data.lesson.words_data.length) { this._error('Kelime Yok', data.error || 'Bu seviyede kelime bulunamadı.', () => this.openMap()); return; }
    this._setLevels(data.levels, data.user_level, data.level_ready);
    this.level = data.lesson.level_number || level;
    try { localStorage.setItem(this._lastKey, String(this.level)); } catch (e) { /* yoksay */ }
    // Ders kelimeleri istemcideki kayıtlarla eşleşir (ilerleme, yıldız, tüm anlamlar oradan)
    const byId = new Map(), byKey = new Map();
    WordStore.getAllWords().forEach(w => { byId.set(String(w.id), w); if (!byKey.has(normEn(w.en))) byKey.set(normEn(w.en), w); });
    this.lessonWords = data.lesson.words_data.map(d => byId.get(String(d.id)) || byKey.get(normEn(d.english))
      || { id: d.id, en: d.english, tr: d.turkish, ipa: d.pronunciation || '', ydsLevel: d.yds_level, wrongCount: 0 });
    this.review = !!data.lesson.review;
    this.stageBefore = new Map(this.lessonWords.map(w => [WordProgress.key(w), WordProgress.stageOf(w)]));
    this.asked = new Set();       // bu derste ilerlemesi yazılmış kelimeler
    this.missed = new Map();      // bu derste yanlış yapılmış kelimeler
    if (this.review) showToast('Bu seviyenin bütün kelimelerini bitirdiniz; tekrar dersi açıldı.', 'success');
    else if (data.lesson.is_mini) showToast(`Bu derste ${this.lessonWords.length} kelime var (mini ders).`, 'info');
    // Hafıza motorunda zaten "Biliyor" ve üstü olan (zorlu listesinde olmayan) kelimelere kart gösterilmez; yalnızca testte sorulur
    const learn = this.lessonWords.filter(w => WordProgress.stageOf(w) < 2 || isWordInHardList(w));
    if (learn.length < this.lessonWords.length && !this.review) showToast(learn.length ? `${this.lessonWords.length - learn.length} kelimeyi zaten biliyorsunuz; onlar yalnızca testte sorulacak.` : 'Bu dersteki kelimelerin hepsini biliyorsunuz; doğrudan teste geçildi.', 'info');
    if (learn.length) this.startCards(learn); else this.startQuiz();
  }

  // ---------------------------------------------------------------- KARTLAR
  startCards(words) {
    this.phase = 'cards';
    this.deck = words.map(word => ({ word, repeat: 0 }));
    this.cardIndex = 0;
    this._renderCard(true);
  }

  _renderCard(enter) {
    this._clearTimers();
    this.busy = false;
    this.flipped = false;
    this._saveOpen();
    const { word: w, repeat } = this.deck[this.cardIndex], total = this.deck.length, left = total - this.cardIndex - 1;
    const longest = String(w.en).split(/\s+/).reduce((m, s) => Math.max(m, s.length), 1);
    const s = SentenceBank.get(w), st = WordProgress.stageOf(w);
    updateGameScore(this.cardIndex);
    this._html(this._wrap(`
      <div class="w-full max-w-lg flex items-center justify-between text-xs text-slate-400 mb-2 px-1">
        <span class="font-semibold">Seviye ${this.level} · Öğren <b class="text-slate-200">${this.cardIndex + 1}</b> / ${total}</span>
        <button id="lesson-skip-btn" class="mc3d-chipbtn">Teste geç →</button>
      </div>
      <div class="mc3d-rail max-w-lg" aria-hidden="true">${this.deck.map((_, i) => `<span class="${i < this.cardIndex ? 'ok' : i === this.cardIndex ? 'now' : ''}"></span>`).join('')}</div>
      <div class="fc3d-scene ls3d-cardscene" id="fc3d-scene">
        ${left >= 2 ? '<div class="fc3d-ghost" style="--d:2"></div>' : ''}${left >= 1 ? '<div class="fc3d-ghost" style="--d:1"></div>' : ''}
        <div class="fc3d-card ${enter && !this.reducedMotion ? 'fc3d-enter' : ''}" id="fc3d-card" tabindex="0" aria-label="Öğrenme kartı">
          <div class="fc3d-flip" id="fc3d-flip">
            ${[-2, -1, 0, 1, 2].map(z => `<div class="fc3d-layer" style="--z:${z}px"></div>`).join('')}
            <div class="fc3d-face fc3d-front">
              <div class="fc3d-glow"></div>
              <div class="w-full flex items-center justify-between relative">
                <div class="flex flex-wrap gap-1.5"><span class="fc3d-chip">Seviye ${Number(w.ydsLevel) || this.level}</span><span class="fc3d-chip">${WordProgress.STAGE_ICONS[st]} ${WordProgress.STAGE_NAMES[st]}</span>${repeat ? '<span class="fc3d-chip fc3d-chip-repeat">Tekrar</span>' : ''}</div>
                <button id="lesson-star-btn" class="fc3d-icon-btn ${WordStore.isInStudyList(w.en) ? 'text-amber-400' : 'text-slate-300'}" title="Özel listeye ekle / çıkar"><i data-lucide="star" class="w-4 h-4 ${WordStore.isInStudyList(w.en) ? 'fill-amber-400' : ''}"></i></button>
              </div>
              <div class="relative text-center px-1">
                <h2 class="fc3d-word font-display" style="--len:${Math.min(22, longest)}">${escapeHtml(w.en)}</h2>
                ${w.ipa ? `<p class="text-sm font-mono text-violet-200/90 mt-2">[${escapeHtml(w.ipa)}]</p>` : ''}
              </div>
              <div class="w-full flex items-center justify-between text-[11px] text-violet-100/80 relative">
                <button class="fc3d-listen" data-listen><i data-lucide="volume-2" class="w-4 h-4"></i> Dinle</button><span>Anlamı için dokunun</span>
              </div>
            </div>
            <div class="fc3d-face fc3d-back">
              <div class="fc3d-glow"></div>
              <div class="w-full flex items-center justify-between relative"><b class="text-sm text-sky-100">${escapeHtml(w.en)}</b><button class="fc3d-listen" data-listen><i data-lucide="volume-2" class="w-4 h-4"></i> Dinle</button></div>
              <div class="ls3d-backbody relative">
                <div class="ls3d-mean">${escapeHtml(w.tr)}</div>
                ${s ? `<div class="ls3d-ex"><p>${this._filled(s)}</p><p class="tr">${escapeHtml(s.tr)}</p></div>` : ''}
              </div>
              <div class="w-full text-right text-[11px] text-sky-100/80 relative">Öğrendiyseniz kaydırın →</div>
            </div>
          </div>
          <div class="fc3d-stamp fc3d-stamp-know" id="fc3d-stamp-know">ÖĞRENDİM</div>
          <div class="fc3d-stamp fc3d-stamp-hard" id="fc3d-stamp-hard">TEKRAR</div>
          <div class="fc3d-sheen" id="fc3d-sheen"></div>
        </div>
      </div>
      <div class="w-full max-w-lg grid grid-cols-4 gap-2 mt-7">
        <button id="lesson-prev-btn" class="fc3d-btn text-slate-300" ${this.cardIndex ? '' : 'disabled'} title="Önceki kart (B)"><i data-lucide="undo-2" class="w-4 h-4"></i><span>Geri</span></button>
        <button id="lesson-again-btn" class="fc3d-btn fc3d-btn-hard" title="Tekrar göster (←)"><i data-lucide="rotate-ccw" class="w-4 h-4"></i><span>Tekrar</span></button>
        <button id="lesson-flip-btn" class="fc3d-btn text-brand-200" title="Çevir (Boşluk)"><i data-lucide="repeat" class="w-4 h-4"></i><span>Çevir</span></button>
        <button id="lesson-known-btn" class="fc3d-btn fc3d-btn-know" title="Öğrendim (→)"><i data-lucide="check" class="w-4 h-4"></i><span>Öğrendim</span></button>
      </div>
      <p class="hidden sm:block mt-2 text-[11px] text-slate-500">Klavye: Boşluk çevir · → Öğrendim · ← Tekrar göster · S dinle · B geri</p>`));
    this._bindCard(w);
    if (FlashcardSettings.autoSpeak) this._later(() => AudioService.speak(w.en), 350);
  }

  // Cümle, boşluğu doldurulmuş ve kelime işaretli hâlde (cümle başındaysa büyük harfle)
  _filled(s) {
    const i = s.text.indexOf('_'), a = s.text.slice(0, i), b = s.text.slice(i + 1);
    return `${escapeHtml(a)}<b class="fb3d-mark">${escapeHtml(this._cased(s.answer, a))}</b>${escapeHtml(b)}`;
  }

  _cased(word, before) { return /(^|[.!?]["”']?\s+)["“']?$/.test(before) ? word.charAt(0).toUpperCase() + word.slice(1) : word; }

  _bindCard(w) {
    this._on('lesson-skip-btn', () => { AudioService.playSfx('click'); this.startQuiz(); });
    this._on('lesson-prev-btn', () => this._prevCard());
    this._on('lesson-flip-btn', () => this._flip());
    this._on('lesson-again-btn', () => this._card(false));
    this._on('lesson-known-btn', () => this._card(true));
    const star = document.getElementById('lesson-star-btn');
    if (star) star.addEventListener('click', () => {
      const on = WordStore.toggleStudyList(w.en);
      showToast(on ? `"${w.en}" özel listenize eklendi! ⭐` : `"${w.en}" özel listenizden çıkarıldı.`, 'info');
      star.classList.toggle('text-amber-400', on); star.classList.toggle('text-slate-300', !on);
      const ic = star.querySelector('svg, i'); if (ic) ic.classList.toggle('fill-amber-400', on);
    });
    document.querySelectorAll('[data-listen]').forEach(b => b.addEventListener('click', () => AudioService.speak(w.en)));
    const card = document.getElementById('fc3d-card');
    if (!card) return;
    let drag = null;
    card.addEventListener('pointerdown', (e) => {
      if (this.busy || e.button > 0 || e.target.closest('button')) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      card.classList.add('dragging');
      try { card.setPointerCapture(e.pointerId); } catch (err) { /* yoksay */ }
    });
    card.addEventListener('pointermove', (e) => {
      if (drag && drag.id === e.pointerId) { drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y; this._applyDrag(drag.dx, drag.dy); return; }
      if (drag || this.busy || this.reducedMotion || e.pointerType !== 'mouse') return;
      const r = card.getBoundingClientRect();
      this._setTilt((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
    });
    card.addEventListener('pointerleave', () => { if (!drag) this._setTilt(0, 0); });
    const end = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const d = drag;
      drag = null;
      card.classList.remove('dragging');
      if (e.type === 'pointerup' && Math.abs(d.dx) > Math.min(110, card.offsetWidth * 0.3)) { this._card(d.dx > 0); return; }
      this._applyDrag(0, 0);
      this._setTilt(0, 0);
      if (e.type === 'pointerup' && Math.hypot(d.dx, d.dy) < 8) this._flip();
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
  }

  _setTilt(px, py) {
    const card = document.getElementById('fc3d-card');
    const sheen = document.getElementById('fc3d-sheen');
    if (!card) return;
    card.style.setProperty('--rx', `${(-py * 14).toFixed(2)}deg`);
    card.style.setProperty('--ry', `${(px * 18).toFixed(2)}deg`);
    if (sheen) {
      sheen.style.setProperty('--sx', `${(px + 0.5) * 100}%`);
      sheen.style.setProperty('--sy', `${(py + 0.5) * 100}%`);
      sheen.style.opacity = px || py ? '1' : '0';
    }
  }

  _applyDrag(dx, dy) {
    const card = document.getElementById('fc3d-card');
    if (!card) return;
    card.style.setProperty('--dx', `${dx}px`);
    card.style.setProperty('--dy', `${dy * 0.25}px`);
    card.style.setProperty('--rz', `${dx * 0.05}deg`);
    card.style.setProperty('--ry', `${dx * 0.06}deg`);
    const k = Math.min(1, Math.abs(dx) / 110);
    const know = document.getElementById('fc3d-stamp-know');
    const hard = document.getElementById('fc3d-stamp-hard');
    if (know) know.style.opacity = dx > 0 ? k : 0;
    if (hard) hard.style.opacity = dx < 0 ? k : 0;
    const scene = document.getElementById('fc3d-scene');
    if (scene) scene.style.setProperty('--lift', Math.min(1, Math.abs(dx) / 160).toFixed(2));
  }

  _flip() {
    if (this.busy) return;
    this.flipped = !this.flipped;
    const f = document.getElementById('fc3d-flip');
    if (f) f.classList.toggle('flipped', this.flipped);
    AudioService.playSfx('click');
  }

  _prevCard() { if (this.busy || !this.cardIndex) return; this.cardIndex--; AudioService.playSfx('click'); this._renderCard(true); }

  // known=false: kart destenin sonunda bir kez daha gösterilir (kelime başına en çok 2 tekrar)
  _card(known) {
    if (this.busy) return;
    this.busy = true;
    const cur = this.deck[this.cardIndex];
    if (!known && cur.repeat < 2 && !this.deck.slice(this.cardIndex + 1).some(d => d.word === cur.word)) this.deck.push({ word: cur.word, repeat: cur.repeat + 1 });
    AudioService.playSfx('click');
    const go = () => { if (this.cardIndex >= this.deck.length - 1) this.startQuiz(); else { this.cardIndex++; this._renderCard(true); } };
    const card = document.getElementById('fc3d-card'), stamp = document.getElementById(known ? 'fc3d-stamp-know' : 'fc3d-stamp-hard');
    if (stamp) stamp.style.opacity = 1;
    if (!card || this.reducedMotion) { this._later(go, 80); return; }
    card.classList.remove('dragging', 'fc3d-enter');
    card.classList.add(known ? 'fc3d-fly-right' : 'fc3d-fly-left');
    this._later(go, 300);
  }

  // ---------------------------------------------------------------- TEST
  startQuiz() {
    this._clearTimers();
    this.phase = 'quiz';
    this.score = 0;                 // ilk seferde doğru sayısı = çıkılan basamak
    this.answers = [];
    this.known = [];
    let flip = Math.random() < 0.5;
    this.queue = shuffleArray(this.lessonWords.slice()).map(word => {
      const s = SentenceBank.get(word);
      return { word, repeat: false, kind: s ? 'sentence' : (flip = !flip) ? 'en-tr' : 'tr-en' };
    });
    this.total = this.queue.length;
    this.index = 0;
    this._saveOpen();
    if (this.scene3d) { this.scene3d.setLevels(this.levels); this.scene3d.camp(this.level); }
    this._ask();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  _makeQuestion(item) {
    const w = item.word, pool = WordStore.getQuizDistractorPool();
    if (item.kind === 'sentence') {
      const s = SentenceBank.get(w);
      const find = (t) => WordStore.getAllWords().find(x => normEn(x.en) === normEn(t)) || null;
      return Object.assign(item, { s, options: shuffleArray([{ text: s.answer, ok: true, word: w }, ...s.distractors.map(d => ({ text: d, ok: false, word: find(d) }))]) });
    }
    const tr = item.kind === 'en-tr';
    const text = (x) => (tr ? askTr(x) : x.en);
    return Object.assign(item, { options: shuffleArray([{ text: text(w), ok: true, word: w }, ...pickDistractorWords(pool, w, 3, tr ? 'tr' : 'en').map(d => ({ text: text(d), ok: false, word: d }))]) });
  }

  _ask() {
    const q = this.q = this._makeQuestion(this.queue[this.index]);
    const w = q.word, st = WordProgress.stageOf(w);
    this.locked = false;
    this.waiting = false;
    updateGameScore(this.score);
    const asked = q.kind === 'en-tr' ? w.en : q.kind === 'tr-en' ? askTr(w) : '';
    const longest = String(asked).split(/\s+/).reduce((m, x) => Math.max(m, x.length), 1);
    const label = q.kind === 'sentence' ? 'Boşluğa hangisi gelir?' : q.kind === 'en-tr' ? 'Türkçe karşılığı hangisi?' : 'İngilizcesi hangisi?';
    const need = Math.ceil(this.total * StepByStepLessonsGame.PASS);
    this._html(this._wrap(`
      <div class="ls3d-quiz">
        <div class="ls3d-view hidden" id="ls3d-view"><span class="ls3d-goal"><b id="ls3d-score">${this.score}</b> / ${need} basamak</span></div>
        <div class="ls3d-main">
          <div class="w-full flex items-center justify-between text-xs text-slate-400 mb-2 px-1">
            <span class="font-semibold">${q.repeat ? '<span class="text-amber-300">Kaçırdıklarını tekrar</span>' : `Seviye ${this.level} · Soru <b class="text-slate-200">${this.index + 1}</b> / ${this.total}`}</span>
            <span>Geçmek için en az <b class="text-emerald-300">${need}</b> doğru</span>
          </div>
          <div class="mc3d-rail" aria-hidden="true">${this.queue.map((_, i) => `<span class="${i < this.index ? (this.answers[i] ? 'ok' : 'bad') : i === this.index ? 'now' : ''}"></span>`).join('')}</div>
          <div class="mc3d-scene" id="mc3d-scene">
            <div class="mc3d-card ${this.reducedMotion ? '' : 'mc3d-enter'}" id="mc3d-card"><div class="mc3d-flip" id="mc3d-flip">
              <div class="mc3d-layer" style="--z:-2px"></div><div class="mc3d-layer" style="--z:-5px"></div><div class="mc3d-layer" style="--z:-8px"></div>
              <div class="mc3d-face mc3d-front">
                <div class="mc3d-glow"></div>
                <div class="w-full flex flex-wrap gap-1.5 relative"><span class="mc3d-tag">Seviye ${Number(w.ydsLevel) || this.level}</span><span class="mc3d-tag">${WordProgress.STAGE_ICONS[st]} ${WordProgress.STAGE_NAMES[st]}</span></div>
                <div class="relative text-center px-1">
                  <span class="mc3d-label">${label}</span>
                  ${q.kind === 'sentence'
                    ? `<p class="ls3d-sent">${escapeHtml(q.s.text).replace('_', '<span class="ls3d-gap" aria-label="boşluk"></span>')}</p>`
                    : `<h2 class="mc3d-word ${q.kind === 'en-tr' ? '' : 'tr'}" style="--len:${Math.min(22, longest)}">${escapeHtml(asked)}</h2>`}
                </div>
                <div class="relative">${q.kind === 'en-tr' ? '<button id="lesson-listen-btn" class="mc3d-listen" title="Dinle (R)"><i data-lucide="volume-2" class="w-4 h-4"></i> Dinle</button>' : ''}</div>
              </div>
              <div class="mc3d-face mc3d-back" id="mc3d-back"></div>
            </div></div>
          </div>
          <div class="mc3d-options ls3d-options">
            ${q.options.map((o, i) => `<button class="mc3d-key" data-i="${i}"><span class="mc3d-cap"><span class="mc3d-letter">${'ABCD'[i]}</span><span class="mc3d-text">${escapeHtml(o.text)}</span></span></button>`).join('')}
          </div>
          <div id="ls3d-hard" class="w-full"></div>
        </div>
      </div>`, 'max-w-4xl'));
    document.querySelectorAll('.ls3d-options .mc3d-key').forEach(b => b.addEventListener('click', () => this.answer(Number(b.dataset.i))));
    this._on('lesson-listen-btn', () => AudioService.speak(w.en));
    attachCardTilt(document.getElementById('mc3d-scene'), document.getElementById('mc3d-card'), this.reducedMotion);
  }

  answer(i) {
    const q = this.q, o = q && q.options[i];
    if (this.phase !== 'quiz' || this.locked || !o) return;
    this.locked = true;
    const w = q.word, key = WordProgress.key(w), ok = o.ok;
    this.answers.push(ok);
    // Kayıt: kelime başına derste bir kez gerçek beceriyle; sonraki doğrular 'practice'
    const fresh = !this.asked.has(key);
    this.asked.add(key);
    if (ok) {
      WordStore.recordSuccess(w.id, 'lessons', !fresh || q.repeat ? 'practice' : q.kind === 'en-tr' ? 'recognition' : 'recall');
      if (!q.repeat) { this.score++; this.known.push(w.en); if (this.scene3d) this.scene3d.climb(); }
      AudioService.playSfx('correct');
    } else {
      if (!this.missed.has(key)) {
        this.missed.set(key, w);
        WordStore.recordMistake(w.id, 'lessons', q.kind === 'en-tr' ? 'recognition' : 'recall', { taught: true });
        if (q.kind !== 'sentence' && !q.repeat) Confused.add(w, o.word);
      }
      if (!q.repeat) this.queue.push({ word: w, repeat: true, kind: q.kind });
      if (this.scene3d) this.scene3d.slip();
      AudioService.playSfx('wrong');
    }
    this._saveOpen();
    updateGameScore(this.score);
    const sc = document.getElementById('ls3d-score');
    if (sc) sc.textContent = this.score;
    document.querySelectorAll('.ls3d-options .mc3d-key').forEach((b, k) => { b.disabled = true; b.classList.add(q.options[k].ok ? 'correct' : k === i ? 'wrong' : 'dim'); });
    const wait = !ok || q.kind === 'sentence';       // cümlede çeviri okunabilsin diye doğruda da beklenir
    const cw = ok ? null : o.word, back = document.getElementById('mc3d-back');
    if (back) {
      back.classList.toggle('bad', !ok);
      back.innerHTML = `
        <div class="mc3d-glow"></div>
        <div class="mc3d-verdict ${ok ? 'ok' : 'bad'}">${ok ? '✓ Doğru' : '✗ Yanlış'}</div>
        <div class="relative text-center w-full">
          ${q.kind === 'sentence' ? `<p class="ls3d-sent small">${this._filled(q.s)}</p><p class="ls3d-senttr">${escapeHtml(q.s.tr)}</p>` : `<div class="mc3d-back-en">${escapeHtml(w.en)}</div>`}
          <div class="mc3d-back-tr">${q.kind === 'sentence' ? `<b>${escapeHtml(w.en)}</b> = ` : ''}${escapeHtml(w.tr)}</div>
          ${ok ? '' : `<p class="mc3d-back-hint">Seçtiğiniz: <b>${escapeHtml(cw ? cw.en : o.text)}</b>${cw ? ` = ${escapeHtml(cw.tr)}` : ''}</p>`}
        </div>
        <div class="relative flex items-center gap-2">
          <button id="lesson-back-listen" class="mc3d-listen" title="Dinle (R)"><i data-lucide="volume-2" class="w-4 h-4"></i> Dinle</button>
          ${wait ? `<button id="lesson-continue" class="mc3d-continue ${ok ? 'ok' : ''}">Devam <span>Enter ↵</span></button>` : ''}
        </div>`;
      if (window.lucide) window.lucide.createIcons();
      this._on('lesson-continue', (e) => { e.stopPropagation(); this.next(); });
      this._on('lesson-back-listen', (e) => { e.stopPropagation(); AudioService.speak(w.en); });
    }
    const flip = document.getElementById('mc3d-flip'), card = document.getElementById('mc3d-card');
    if (flip) flip.classList.add('flipped');
    if (card) card.classList.add(ok ? 'mc3d-pop' : 'mc3d-shake');
    const hard = document.getElementById('ls3d-hard');
    if (hard && ok) hard.innerHTML = hardWordLearnButtonHtml(w);
    if (wait) {
      this.waiting = true;
      const c = document.getElementById('lesson-continue');
      if (c) c.focus({ preventScroll: true });
      if (card) card.addEventListener('click', (e) => { if (!e.target.closest('button')) this.next(); });
      keepSceneVisible(document.getElementById('mc3d-scene'), this.reducedMotion);
    } else this._later(() => this.next(true), 1300);
  }

  next(auto) {
    if (this.phase !== 'quiz' || !this.locked || (!auto && !this.waiting)) return;
    this.waiting = false;
    if (this.index >= this.queue.length - 1) { this.finish(); return; }
    this.index++;
    this._ask();
  }

  // ---------------------------------------------------------------- SONUÇ
  async finish() {
    const run = ++this.run;
    const passed = this.score / this.total >= StepByStepLessonsGame.PASS;
    this._clearTimers();
    this._loading('Sonuç kaydediliyor...');
    this._clearOpen();
    this._push({
      action: 'complete', level_number: this.level, correct_count: this.score, total_questions: this.total,
      completed_words: passed ? this.known : [],     // yalnızca ilk seferde bilinenler tamamlanır
      study_only: WordStore.useOnlyStudyList === true, difficult_only: WordStore.useOnlyDifficult === true
    });
    AuthStore.recordStatToBackend('lessons', this.score * 10, []);
    const res = await this._sync();
    if (run !== this.run || this.phase === 'destroyed') return;
    if (res) this._setLevels(res.levels, res.new_level, res.level_ready);
    this._renderResult(passed, res);
  }

  _renderResult(passed, res) {
    this.phase = 'result';
    this._clearTimers();
    updateGameScore(this.score);
    const missed = Array.from(this.missed.values()), up = !!(res && res.leveled_up);
    const adv = this.lessonWords.filter(w => WordProgress.stageOf(w) > this.stageBefore.get(WordProgress.key(w)));
    const lv = this.levels[this.level - 1] || { done: 0, total: 0 };
    const need = Math.ceil(this.total * StepByStepLessonsGame.PASS);
    const title = up ? `Seviye ${res.new_level} açıldı!` : passed ? (this.score === this.total ? 'Kusursuz tırmanış!' : 'Kampa ulaştınız!') : 'Biraz daha çalışalım';
    this._html(this._wrap(`
        <div class="ls3d-view end hidden" id="ls3d-view"></div>
        <h3 class="text-2xl font-bold font-display text-white mt-3 mb-1">${title}</h3>
        <p class="text-slate-300 text-sm mb-3 text-center">${this.total} sorudan <b class="${passed ? 'text-emerald-400' : 'text-rose-300'}">${this.score} doğru</b>. ${passed
          ? (res ? `Seviye ${this.level}: ${lv.done} / ${lv.total} kelime tamam.` : '')
          : `Geçmek için ${need} doğru gerekiyor.`}</p>
        ${res ? '' : `<div class="ls3d-warn" id="lesson-unsaved"><span>Sonuç sunucuya kaydedilemedi; bu cihazda bekliyor, sonra yeniden gönderilecek.</span><button id="lesson-resend">Şimdi dene</button></div>`}
        ${adv.length ? `<p class="text-xs text-sky-200 mb-3 text-center">Aşama atlayan ${adv.length} kelime: ${adv.map(w => `${WordProgress.STAGE_ICONS[WordProgress.stageOf(w)]} ${escapeHtml(w.en)}`).join(', ')}</p>` : ''}
        ${missed.length ? `<div class="ls3d-missed"><h4>Kaçırdıklarınız (Zorlu listesine eklendi)</h4>${missed.map(w => `<p><b>${escapeHtml(w.en)}</b> ${escapeHtml(w.tr)}</p>`).join('')}</div>` : ''}
        <div class="ls3d-actions">
          ${passed ? '<button id="lesson-next-btn" class="ls3d-go">Sonraki Ders</button>' : `<button id="lesson-retry-btn" class="ls3d-go">Kaçırdıklarımı Çalış ve Tekrar Dene</button>`}
          ${passed && missed.length ? '<button id="lesson-study-btn" class="ls3d-sub">Kaçırdıklarımı Çalış</button>' : ''}
          <button id="lesson-map-btn" class="ls3d-sub">Haritaya Dön</button>
        </div>`, 'max-w-lg'));
    if (this.scene3d && passed) this.scene3d.celebrate();
    if (passed) AudioService.playSfx('win');
    this._on('lesson-next-btn', () => { if (up || (lv.total && lv.done >= lv.total)) this.level = this._suggest(); this.startLesson(this.level); });
    // Aynı dersin kelimeleri: önce kaçırılanların kartları, sonra 10 kelimenin testi
    this._on('lesson-retry-btn', () => this.startCards(missed.length ? missed : this.lessonWords));
    this._on('lesson-study-btn', () => { this.destroy(); currentGameInstance = new ReviewCenterGame(missed); currentGameInstance.init(); });
    this._on('lesson-map-btn', () => this.openMap());
    this._on('lesson-resend', async (e) => {
      const b = e.currentTarget;
      b.disabled = true;
      const run = this.run, r = await this._sync() || LessonQueue.sentAlready(this._uid);   // arka planda gitmiş olabilir
      if (run !== this.run || this.phase !== 'result') return;
      b.disabled = false;
      if (r) { this._setLevels(r.levels, r.new_level, r.level_ready); this._renderResult(passed, r); } else showToast('Hâlâ bağlanılamıyor.', 'warning');
    });
  }

  // ---------------------------------------------------------------- KLAVYE
  _onKey(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    const k = e.key.toLowerCase(), onButton = !!(e.target && e.target.closest && e.target.closest('button')), hit = (fn) => { e.preventDefault(); fn(); };
    if (this.phase === 'map') {
      if (/^[1-5]$/.test(k)) hit(() => this._select(Number(k)));
      else if (k === 'enter' && !onButton) hit(() => this.startLesson(this.level));
    } else if (this.phase === 'cards') {
      if (k === ' ' || (k === 'enter' && !onButton)) hit(() => this._flip());
      else if (k === 'arrowright') hit(() => this._card(true));
      else if (k === 'arrowleft') hit(() => this._card(false));
      else if (k === 'b') hit(() => this._prevCard());
      else if (k === 's') hit(() => AudioService.speak(this.deck[this.cardIndex].word.en));
    } else if (this.phase === 'quiz') {
      const i = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
      if (this.waiting && (k === 'enter' || k === ' ')) hit(() => this.next());
      else if (!this.locked && k.length === 1 && i >= 0) hit(() => this.answer(i));
      else if (k === 'r' && (this.locked || this.q.kind === 'en-tr')) hit(() => AudioService.speak(this.q.word.en));
    }
  }

  destroy() {
    this.phase = 'destroyed';
    this.run++;
    this._clearTimers();
    window.removeEventListener('keydown', this.keyHandler);
    if (this.scene3d) { this.scene3d.dispose(); this.scene3d = null; }
  }
}

// Seviye ölçümü (saf hesap; ekran, ağ, kayıt yok). Öğrencinin bir kelimeyi bilme olasılığı seviye yükseldikçe düşer:
// s(L) = 1 / (1 + e^(-a·(t - L))). t = yarısını bildiği seviye, a = düşüşün dikliği. Her cevap bütün (t, a) ikililerinin
// ağırlığını günceller. Başlangıç seviyesi = kelimelerinin %80'inden azı bilinen İLK seviye (hepsi biliniyorsa 5).
const LevelEstimator = {
  KNOWN: 0.8,
  MIN: 18,
  MAX: 30,
  SURE: 0.85,
  GRID: (() => {
    const out = [];
    for (let t = -1; t <= 8.01; t += 0.25) for (const a of [0.8, 1.3, 2, 3]) {
      const s = [1, 2, 3, 4, 5].map(L => 1 / (1 + Math.exp(-a * (t - L))));
      const i = s.findIndex(p => p < 0.8);
      out.push({ s, start: i < 0 ? 5 : i + 1, prior: Math.exp(-((t - 3) ** 2) / 12.5) });
    }
    return out;
  })(),

  // answers: [{ level, result: 'ok' | 'bad' | 'idk' }]. "Bilmiyorum" diyen dürüst cevaplıyor demektir; yanlışı çok olan ise
  // tahmin ediyordur ve doğrularının bir kısmı şanstır: tahmin payı kişinin kendi cevaplarından hesaplanır.
  weights(answers) {
    const bad = answers.filter(x => x.result === 'bad').length, idk = answers.filter(x => x.result === 'idk').length;
    const luck = 0.27 * ((bad / 0.73 + 1) / (bad / 0.73 + idk + 2));
    const w = this.GRID.map(g => answers.reduce((p, x) => {
      const s = g.s[x.level - 1], ok = s * 0.97 + (1 - s) * luck;
      return p * (x.result === 'ok' ? ok : 1 - ok);
    }, g.prior));
    const sum = w.reduce((a, b) => a + b, 0);
    return { w: w.map(x => x / sum), luck };
  },

  _starts(w) { const p = [0, 0, 0, 0, 0]; w.forEach((x, i) => { p[this.GRID[i].start - 1] += x; }); return p; },

  // { level, sure (0..1), known: seviye başına bilinen oran, height: 0..1 (sahnedeki yükseklik) }
  estimate(answers) {
    const { w } = this.weights(answers), p = this._starts(w), sure = Math.max(...p);
    const known = [0, 1, 2, 3, 4].map(L => w.reduce((a, x, k) => a + x * this.GRID[k].s[L], 0));
    // Seviye, ekranda gösterilen oranlardan seçilir ki sonuçla yüzdeler çelişmesin
    const i = known.findIndex(p => p < this.KNOWN);
    return { level: i < 0 ? 5 : i + 1, sure, known, height: known.reduce((a, b) => a + b, 0) / 5 };
  },

  // o: {MIN, MAX, SURE}; karşılamadaki kısa test kendi sınırlarını verir
  done(answers, o = this) { return answers.length >= o.MAX || (answers.length >= o.MIN && this.estimate(answers).sure >= o.SURE); },

  // Kararı en çok netleştirecek seviye (cevaptan sonra beklenen belirsizlik en düşük). İlk soru hep 2. seviyeden:
  // yeni başlayanı zor kelimeyle karşılamamak için. available: [seviye 1'de kelime kaldı mı, …]
  nextLevel(answers, available) {
    const open = [1, 2, 3, 4, 5].filter(L => available[L - 1]);
    if (!answers.length) return open.includes(2) ? 2 : open[0];
    const { w, luck } = this.weights(answers);
    const blur = (v) => { const sum = v.reduce((a, b) => a + b, 0); return this._starts(v).reduce((h, x) => h - (x > 0 ? x * Math.log(x / sum) : 0), 0); };
    let best = open[0], low = Infinity;
    open.forEach(L => {
      const ok = this.GRID.map((g, i) => w[i] * (g.s[L - 1] * 0.97 + (1 - g.s[L - 1]) * luck));
      const h = blur(ok) + blur(w.map((x, i) => x - ok[i]));
      if (h < low - 1e-9) { low = h; best = L; }
    });
    return best;
  }
};

// İngilizcesi Türkçesine çok benzeyen kelime mi ("doctor = doktor")? Bilgiyi ölçmez; yalnızca seviye testinde elenir.
function looksLikeTurkish(w) {
  const norm = (s) => String(s || '').toLocaleLowerCase('tr').replace(/[çğışöüûâî]/g, c => 'cgisouuai'['çğışöüûâî'.indexOf(c)])
    .replace(/ph/g, 'f').replace(/th/g, 't').replace(/x/g, 'ks').replace(/[cq]/g, 'k').replace(/y/g, 'i').replace(/w/g, 'v').replace(/z/g, 's')
    .replace(/(.)\1/g, '$1').replace(/[^a-z]/g, '');
  const a = norm(String((w && w.en) || '').toLowerCase());
  if (a.length < 3) return false;
  return String((w && w.tr) || '').replace(/\([^)]*\)/g, ' ').split(/[\s,;/]+/).some(x => {
    const b = norm(x);
    if (b.length < 3) return false;
    let p = 0;
    while (p < a.length && a[p] === b[p]) p++;
    if (p >= 5 || (p >= 4 && p >= Math.min(a.length, b.length) - 1)) return true;
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length] / Math.max(a.length, b.length) <= 0.34;
  });
}

// "Seviyemi Bul": 18-30 soruluk, cevaba göre zorlaşan/kolaylaşan test. Kolaydan Zora'nın başlangıç seviyesini belirler.
//  * Yalnızca ÖLÇER: recordMistake/recordSuccess ÇAĞIRMAZ (bilinmeyenler zorlu listesine dolmaz, hafıza aşaması değişmez).
//  * "Bilmiyorum" şıkkı tahmini azaltır. Çalışma filtrelerinden bağımsızdır: bütün kelimelerden sorar.
//  * Sonuç aynı bekleyen kayıt sırasıyla gönderilir ({action:'set_level'}); bağlantı yoksa cihazda bekler.
class LevelTestGame extends StepByStepLessonsGame {
  static SMALL = 40;            // bundan az kelimeyle seviye ölçülmez

  static last(uid) {
    try { const r = JSON.parse(localStorage.getItem(`level_test_v1_${uid}`) || 'null'); return r && r.level >= 1 && r.level <= 5 ? r : null; } catch (e) { return null; }
  }

  // Soru bankası: çabuk okunabilen kelimeler (uzun anlamlı kayıtlar kelime bilgisini değil okuma hızını ölçer)
  static bank(all) {
    let short = all.filter(w => w.tr.length <= 70 && w.en.length <= 26);
    if (short.length < this.SMALL) short = all;
    return [1, 2, 3, 4, 5].map(L => {
      const mine = shuffleArray(short.filter(w => (Number(w.ydsLevel) || 1) === L));
      return { all: mine, next: mine.slice() };
    });
  }

  // Sıradaki soru { word, level, options } ya da null (kelime kalmadı)
  static question(bank, log) {
    const level = LevelEstimator.nextLevel(log, bank.map(b => b.next.length > 0));
    if (!level) return null;
    // Türkçesinden belli olan kelime atlanır (yalnızca onlar kaldıysa sorulur)
    const b = bank[level - 1], i = b.next.findIndex(w => !looksLikeTurkish(w)), w = b.next.splice(Math.max(0, i), 1)[0];
    return { word: w, level, options: this.options(b.all, w) };
  }

  // Çeldiriciler aynı seviyeden: kolay kelimelerin arasındaki tek zor anlam cevabı belli etmesin
  static options(pool, w) {
    return shuffleArray([{ text: askTr(w), ok: true, word: w }, ...pickDistractorWords(pool, w, 3, 'tr').map(d => ({ text: askTr(d), ok: false, word: d }))]);
  }

  async init() {
    setGameHeader('Seviyemi Bul', 'Birkaç dakikada size uygun başlangıç seviyesi');
    updateGameScore(0);
    this._load3d();
    this.intro();
  }

  _place() {
    if (this.phase === 'intro') this.scene3d.roam(1, 0);
    else if (this.phase === 'test') this._climbTo(LevelEstimator.estimate(this.log), true);
    else if (this.phase === 'verdict') this.scene3d.roam(this.found.level, (this.found.level - 1) / 5);
    else super._place();
  }

  _climbTo(est, instant) { if (this.scene3d) this.scene3d.roam(est.level, this.log.length ? Math.min(0.98, est.height) : 0, instant); }

  intro() {
    this.phase = 'intro';
    this._clearTimers();
    const all = uniqueWords(WordStore.getAllWords().filter(w => w && w.en && w.tr));
    this.sizes = [1, 2, 3, 4, 5].map(L => all.filter(w => (Number(w.ydsLevel) || 1) === L).length);
    if (all.length < LevelTestGame.SMALL) { this._error('Kelime Az', `Seviyenizi ölçebilmek için listenizde en az ${LevelTestGame.SMALL} kelime olmalı (şu an ${all.length}).`); return; }
    this.bank = LevelTestGame.bank(all);
    const last = LevelTestGame.last(this._uid);
    this._html(this._wrap(`
      <div class="ls3d-quiz lt3d">
        <div class="ls3d-view hidden" id="ls3d-view"></div>
        <div class="ls3d-main lt3d-intro">
          <h3 class="text-2xl font-bold font-display text-white mb-3">Hangi seviyeden başlamalısınız?</h3>
          <p>Size İngilizce kelimeler göstereceğim, Türkçe karşılığını seçeceksiniz. Bildikçe zorlaşır, takıldıkça kolaylaşır.</p>
          <ul>
            <li>En fazla ${LevelEstimator.MAX} soru, yaklaşık 3 dakika.</li>
            <li>Bilmediğiniz kelimede tahmin yürütmeyin, <b>Bilmiyorum</b> deyin. Sonuç daha doğru çıkar.</li>
            <li>Bu bir sınav değil: yanlışlarınız Zorlu Kelimeler listesine eklenmez.</li>
          </ul>
          ${last ? `<p class="lt3d-last">Son sonucun: <b>Seviye ${last.level} · ${StepByStepLessonsGame.LEVELS[last.level - 1]}</b> (${new Date(last.at).toLocaleDateString('tr-TR')})</p>` : ''}
          <button id="lt-start" class="ls3d-go">Teste Başla</button>
          <button id="lt-map" class="ls3d-sub w-full">Kolaydan Zora haritasına git</button>
        </div>
      </div>`, 'max-w-4xl'));
    this._on('lt-start', () => { AudioService.playSfx('click'); this.startTest(); });
    this._on('lt-map', () => this._lessons());
  }

  // Bu ekrandan sonrası Kolaydan Zora: harita (level verilmezse) ya da doğrudan o seviyenin dersi
  _lessons(level) {
    setGameHeader('Kolaydan Zora', 'Kelimeleri öğrenin, testi geçin, zirveye tırmanın');
    updateGameScore(0);
    if (level) { this.level = level; this.startLesson(level); } else this.openMap(true);
  }

  startTest() {
    this.phase = 'test';
    this.log = [];                 // { level, result, word, picked }
    this.found = null;
    this._question();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  _question() {
    this.q = LevelTestGame.question(this.bank, this.log);
    if (!this.q) { this._verdict(); return; }             // kelimeler tükendi (çok küçük liste)
    const w = this.q.word;
    this.locked = false;
    const n = this.log.length, longest = String(w.en).split(/\s+/).reduce((m, x) => Math.max(m, x.length), 1);
    this._html(this._wrap(`
      <div class="ls3d-quiz lt3d">
        <div class="ls3d-view hidden" id="ls3d-view"></div>
        <div class="ls3d-main">
          <div class="w-full flex items-center justify-between text-xs text-slate-400 mb-2 px-1">
            <span class="font-semibold">Soru <b class="text-slate-200">${n + 1}</b></span><span>en fazla ${LevelEstimator.MAX}</span>
          </div>
          <div class="lt3d-bar" aria-hidden="true"><i style="width:${(n / LevelEstimator.MAX) * 100}%"></i></div>
          <div class="mc3d-scene lt3d-scene" id="mc3d-scene">
            <div class="mc3d-card ${this.reducedMotion ? '' : 'mc3d-enter'}" id="mc3d-card"><div class="mc3d-flip">
              <div class="mc3d-layer" style="--z:-2px"></div><div class="mc3d-layer" style="--z:-5px"></div><div class="mc3d-layer" style="--z:-8px"></div>
              <div class="mc3d-face mc3d-front">
                <div class="mc3d-glow"></div>
                <div class="relative text-center px-1 my-auto">
                  <span class="mc3d-label">Türkçe karşılığı hangisi?</span>
                  <h2 class="mc3d-word" style="--len:${Math.min(22, longest)}">${escapeHtml(w.en)}</h2>
                </div>
              </div>
            </div></div>
          </div>
          <div class="mc3d-options ls3d-options">
            ${this.q.options.map((o, i) => `<button class="mc3d-key" data-i="${i}"><span class="mc3d-cap"><span class="mc3d-letter">${i + 1}</span><span class="mc3d-text">${escapeHtml(o.text)}</span></span></button>`).join('')}
          </div>
          <button id="lt-idk" class="ls3d-sub w-full">Bilmiyorum</button>
        </div>
      </div>`, 'max-w-4xl'));
    document.querySelectorAll('.ls3d-options .mc3d-key').forEach(b => b.addEventListener('click', () => this.answer(Number(b.dataset.i))));
    this._on('lt-idk', () => this.answer(-1));
    attachCardTilt(document.getElementById('mc3d-scene'), document.getElementById('mc3d-card'), this.reducedMotion);
  }

  // i = şık, -1 = Bilmiyorum
  answer(i) {
    if (this.phase !== 'test') { super.answer(i); return; }
    const o = i < 0 ? null : this.q.options[i];
    if (this.locked || (i >= 0 && !o)) return;
    this.locked = true;
    const result = !o ? 'idk' : o.ok ? 'ok' : 'bad';
    this.log.push({ level: this.q.level, result, word: this.q.word, picked: o && o.word });
    AudioService.playSfx(result === 'ok' ? 'correct' : result === 'bad' ? 'wrong' : 'click');
    updateGameScore(this.log.filter(x => x.result === 'ok').length);
    document.querySelectorAll('.ls3d-options .mc3d-key').forEach((b, k) => { b.disabled = true; b.classList.add(this.q.options[k].ok ? 'correct' : k === i ? 'wrong' : 'dim'); });
    const idk = document.getElementById('lt-idk');
    if (idk) idk.disabled = true;
    const est = LevelEstimator.estimate(this.log);
    this._climbTo(est);
    if (result === 'bad' && this.scene3d) this.scene3d.slip();
    this._later(() => { if (LevelEstimator.done(this.log)) this._verdict(); else this._question(); }, result === 'ok' ? 700 : 1400);
  }

  // ---------------------------------------------------------------- SONUÇ
  async _verdict() {
    const run = ++this.run;
    this._clearTimers();
    const est = LevelEstimator.estimate(this.log);
    this.found = { level: est.level, known: est.known.map(p => Math.round(p * 20) * 5), count: Math.round(est.known.reduce((a, p, i) => a + p * this.sizes[i], 0) / 50) * 50, n: this.log.length, at: Date.now() };
    try {
      localStorage.setItem(`level_test_v1_${this._uid}`, JSON.stringify(this.found));
      localStorage.setItem(this._lastKey, String(est.level));          // harita bu seviyeyle açılsın
    } catch (e) { /* yoksay */ }
    this._loading('Seviyeniz hesaplanıyor...');
    this._push({ action: 'set_level', level_number: est.level });
    const res = await this._sync();
    if (run !== this.run || this.phase === 'destroyed') return;
    if (res) this._setLevels(res.levels, res.new_level, true); else LevelFocus.update(est.level, true);
    this._renderVerdict(!!res);
  }

  _renderVerdict(saved) {
    this.phase = 'verdict';
    const r = this.found, L = r.level, total = this.sizes.reduce((a, b) => a + b, 0), missed = this.log.filter(x => x.result !== 'ok');
    const why = L === 1 ? 'Temelden sağlam başlayalım: önce en sık kullanılan kelimeler.'
      : L === 5 && r.known[4] >= 80 ? 'Listenin en zor kelimelerini bile büyük ölçüde biliyorsunuz. Geriye eksikleri tamamlamak kaldı.'
      : `Daha kolay seviyelerdeki kelimelerin çoğunu biliyorsunuz; yeni kelime kazancınız en çok burada olur.`;
    this._html(this._wrap(`
        <div class="ls3d-view end lt3d-end hidden" id="ls3d-view"></div>
        <p class="text-sm text-slate-400 mt-3">Başlangıç noktan</p>
        <h3 class="text-2xl font-bold font-display text-white mb-1">Seviye ${L} · ${StepByStepLessonsGame.LEVELS[L - 1]}</h3>
        <p class="text-slate-300 text-sm mb-3 text-center">${why}</p>
        <div class="lt3d-levels">
          ${r.known.map((p, i) => (this.sizes[i] ? `<div class="${i === L - 1 ? 'on' : ''}" style="--c:${MountainScene3D.COLORS[i]}"><span class="ls3d-num">${i + 1}</span><b>${StepByStepLessonsGame.LEVELS[i]}</b><span class="ls3d-bar"><i style="width:${p}%"></i></span><small>%${p}</small></div>` : '')).join('')}
        </div>
        <p class="text-xs text-slate-400 text-center mt-2">Listedeki ${total.toLocaleString('tr-TR')} kelimenin yaklaşık ${Math.min(total, r.count).toLocaleString('tr-TR')} tanesini tanıyorsunuz (${r.n} sorudan tahmin). Oyunlarda da yeni kelimelerin çoğu artık bu seviyeden gelecek; ana ekrandan kapatabilirsin.</p>
        ${saved ? '' : '<div class="ls3d-warn mt-3" id="lt-unsaved"><span>Sonuç sunucuya kaydedilemedi; bu cihazda bekliyor, sonra yeniden gönderilecek.</span></div>'}
        <div class="ls3d-actions">
          <button id="lt-go" class="ls3d-go">Seviye ${L} derslerine başla</button>
          ${missed.length ? '<button id="lt-cards" class="ls3d-sub">Bilmediklerimi kartlarla çalış</button>' : ''}
          <button id="lt-map" class="ls3d-sub">Haritaya git</button>
        </div>
        ${missed.length ? `<div class="ls3d-missed lt3d-missed"><h4>Testte bilmediklerin</h4>${missed.map(x => `<p><b>${escapeHtml(x.word.en)}</b> ${escapeHtml(x.word.tr)}</p>`).join('')}</div>` : ''}`, 'max-w-lg'));
    if (this.scene3d) { this._place(); this.scene3d.celebrate(); }
    AudioService.playSfx('win');
    window.scrollTo({ top: 0, behavior: 'auto' });
    this._on('lt-go', () => { AudioService.playSfx('click'); this._lessons(L); });
    this._on('lt-map', () => this._lessons());
    this._on('lt-cards', () => { this.destroy(); currentGameInstance = new FlashcardsGame(missed.map(x => x.word)); currentGameInstance.init(); });
  }

  _onKey(e) {
    if (this.phase !== 'test') { super._onKey(e); return; }
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = '12345'.indexOf(e.key);
    if (e.key.length !== 1 || i < 0) return;
    e.preventDefault();
    this.answer(i === 4 ? -1 : i);
  }
}

// Yerleştirme (karşılamadaki kısa metinler). Seviye = henüz oturmamış İLK düzey (1-5). Kişinin beyanı yalnızca başlangıçtır, kararı cevaplar verir;
// arada kalınca alttaki seviye seçilir. Simülasyon: .claude/planlar/yerlestirme/sim.js (sayılar değişirse yeniden ölçün). Kelime listesi değildir, ilerleme yazmaz.
const Placement = {
  N: 7,
  GUESS: .4 / 3,      // bilmeyenin %60'ı "Emin değilim" der, %40'ı üç şıktan birini tahmin eder
  // Kolaydan zora; "rahatça anladığınız en zor cümle"
  LADDER: ['I drink tea every morning.','I have lived in this city since I was a child.','Despite the heavy rain, the match was not cancelled.','The proposal was rejected on the grounds that it was too costly.','Few foresaw how profoundly the discovery would alter the field.'],
  RESULT: ['',
    'Temeli sağlam kuralım: en sık kullanılan kelimelerden başlıyoruz.',
    'Basit cümleleri anlıyorsunuz. Sırada günlük konuşmayı ve yazıyı açan kelimeler var.',
    'Günlük İngilizceniz oturmuş. Sırada gazete ve sınav metinlerine geçiş kelimeleri var.',
    'Uzun cümlelerin yapısını çözüyorsunuz. Sırada akademik metinlerin ve YDS\'nin kelimeleri var.',
    'Akademik metinlerde rahatsınız. Sırada en seyrek ve en ince anlamlı kelimeler var.'],
  // [düzey, tür, metin, soru, şıklar]: *…* sorulan kelime, _ boşluk; ilk şık doğrudur, ekranda karışır. Metinler özgündür (Claude yazdı).
  TEXTS: [
    [1,'anlam','I am sorry, I am late. The bus did not come.','Bu kişi neden geç kalmış?',['Otobüs gelmemiş','Uyuyakalmış','Yolu karıştırmış']],
    [1,'kelime','My grandmother lives in a *small* village near the sea.','',['küçük','eski','sessiz']],
    [1,'bosluk','It is very cold today. Please _ your coat.','',['wear','open','drink']],
    [1,'anlam','The shop is open from Monday to Saturday. It is closed on Sunday.','Dükkân ne zaman kapalı?',['Pazar günü','Cumartesi günü','Pazartesi günü']],
    [1,'kelime','Can you *help* me carry this bag?','',['yardım etmek','izin vermek','beklemek']],
    [1,'bosluk','I was hungry, so I _ a sandwich.','',['ate','slept','wrote']],
    [2,'anlam','I was going to call you last night, but I fell asleep on the sofa.','Dün gece ne olmuş?',['Arayamadan uyuyakalmış','Arayıp uzun uzun konuşmuş','Aramış ama cevap alamamış']],
    [2,'kelime','We should *avoid* this road; there is always heavy traffic.','',['kaçınmak','tercih etmek','tamir etmek']],
    [2,'bosluk','The train was delayed, _ we missed the meeting.','',['so','although','unless']],
    [2,'anlam','You don\'t have to finish the report today. Tomorrow morning is fine.','Raporla ilgili ne söyleniyor?',['Yarın sabaha kadar vakit var','Bugün mutlaka bitmesi gerekiyor','Artık rapora gerek kalmamış']],
    [2,'kelime','She finally *managed* to open the old door.','',['başarmak','denemek','vazgeçmek']],
    [2,'bosluk','He apologised for his _; he should not have shouted.','',['behaviour','advice','journey']],
    [3,'anlam','The film was praised by critics, yet it failed to attract large audiences.','Filmle ilgili hangisi doğru?',['Eleştirmenler beğenmiş, izleyici az gelmiş','İzleyici sevmiş, eleştirmenler beğenmemiş','Eleştirmenler de izleyici de çok beğenmiş']],
    [3,'kelime','The company is *reluctant* to invest in new projects this year.','',['isteksiz','kararlı','mecbur']],
    [3,'bosluk','Water is _ in this region, so farmers must use it carefully.','',['scarce','abundant','shallow']],
    [3,'anlam','Had we left earlier, we would not have got stuck in the storm.','Ne olmuş?',['Geç çıkıp fırtınaya yakalanmışlar','Erken çıkıp fırtınadan kurtulmuşlar','Fırtına yüzünden hiç çıkmamışlar']],
    [3,'kelime','Her explanation was too *vague* to be useful.','',['belirsiz','uzun','sert']],
    [3,'bosluk','The new law will _ small businesses by lowering their taxes.','',['benefit','threaten','postpone']],
    [4,'anlam','The findings, while promising, should be interpreted with caution owing to the limited number of participants.','Yazar ne demek istiyor?',['Sonuçlar umut verici ama kesin sayılmaz','Sonuçlar kesin, yeni araştırma gerekmez','Sonuçlar hatalı, dikkate alınmamalı']],
    [4,'kelime','The disease is far more *prevalent* in rural areas.','',['yaygın','tehlikeli','nadir']],
    [4,'bosluk','Critics argue that the reform will _ existing inequalities rather than reduce them.','',['exacerbate','alleviate','eradicate']],
    [4,'anlam','Far from resolving the dispute, the minister\'s remarks only served to inflame it.','Bakanın sözleri neye yol açmış?',['Anlaşmazlığı büyütmüş','Anlaşmazlığı çözmüş','Anlaşmazlığı unutturmuş']],
    [4,'kelime','The new report *undermines* the claim that the policy was successful.','',['zayıflatmak','desteklemek','tekrarlamak']],
    [4,'bosluk','The two accounts are so similar that it is hard to _ between them.','',['distinguish','negotiate','alternate']],
    [5,'anlam','His speech, for all its eloquence, was conspicuously devoid of substance.','Konuşma nasılmış?',['Güzel söylenmiş ama içi boş','Kötü söylenmiş ama içi dolu','Hem güzel söylenmiş hem içi dolu']],
    [5,'kelime','The minister tried to *placate* the angry protesters.','',['yatıştırmak','suçlamak','dağıtmak']],
    [5,'bosluk','Years of neglect had left the building utterly _.','',['dilapidated','immaculate','lucrative']],
    [5,'anlam','The committee\'s decision, ostensibly impartial, was anything but.','Karar nasılmış?',['Tarafsız görünmüş ama öyle değilmiş','Herkesin gözünde tarafsızmış','Taraflı sanılmış ama tarafsızmış']],
    [5,'kelime','She kept her *frugal* habits even after becoming wealthy.','',['tutumlu','gösterişli','düzenli']],
    [5,'bosluk','The evidence was so _ that even his lawyer admitted defeat.','',['incontrovertible','tenuous','superfluous']]
  ],
  _norm(p) { const t = p.reduce((a, b) => a + b, 0); return p.map(x => x / t); },
  // Seviyesi L olanın d düzeyindeki metni gerçekten anlama olasılığı
  _knows: (L, d) => d < L ? .93 : d === L ? .5 : d === L + 1 ? .22 : .08,
  _likely(L, d, r) { const k = this._knows(L, d); return r === 'ok' ? k + (1 - k) * this.GUESS : r === 'idk' ? (1 - k) * .6 : (1 - k) * (.4 - this.GUESS); },
  // pick: seçilen cümle (0-5). İnsanlar kendini yüksek görür: ağırlık bir aşağıya verilir. log: [{level, result: ok|bad|idk}]
  odds(pick, log) {
    const m = Math.max(1, pick);
    return this._norm([1, 2, 3, 4, 5].map(L => log.reduce((a, x) => a * this._likely(L, x.level, x.result), L === m ? .36 : L === m + 1 ? .22 : L === m - 1 ? .24 : .09)));
  },
  // Fazla yükseğe koymak, fazla aşağıya koymaktan 2 kat zararlı sayılır
  level(pick, log) {
    const p = this.odds(pick, log), cost = [1, 2, 3, 4, 5].map(S => p.reduce((a, x, i) => a + x * (S > i + 1 ? 2 * (S - i - 1) : i + 1 - S), 0));
    return cost.indexOf(Math.min(...cost)) + 1;
  },
  // İlk metin seçilen cümlenin bir altından; sonrakiler kararı en çok netleştirecek düzeyden
  nextLevel(pick, log) {
    if (!log.length) return Math.min(4, Math.max(1, pick - 1));
    const p = this.odds(pick, log), unsure = (q) => -q.reduce((a, x) => a + (x > 0 ? x * Math.log(x) : 0), 0);
    let best = Infinity, out = 1;
    for (let d = 1; d <= 5; d++) {
      if (log.filter(x => x.level === d).length >= 4) continue;
      let h = 0;
      for (const r of ['ok', 'idk', 'bad']) { const q = p.map((x, i) => x * this._likely(i + 1, d, r)), t = q.reduce((a, b) => a + b, 0); h += t * unsure(q.map(x => x / t)); }
      if (h < best - 1e-9) { best = h; out = d; }
    }
    return out;
  },
  // Aynı metin iki kez gelmez, türler art arda tekrarlanmaz. log[].i = TEXTS sırası
  question(pick, log) {
    const level = this.nextLevel(pick, log), used = log.map(x => x.i), last = log.length ? this.TEXTS[used[used.length - 1]][1] : '';
    const free = this.TEXTS.map((t, i) => i).filter(i => this.TEXTS[i][0] === level && !used.includes(i)), other = free.filter(i => this.TEXTS[i][1] !== last);
    const i = shuffleArray(other.length ? other : free)[0], [, type, text, ask, options] = this.TEXTS[i];
    return { i, level, type, text, ask, right: options[0], options: shuffleArray(options.slice()) };
  }
};

// Karşılama: yeni üyeye bir kez (selam → cümle merdiveni → 7 kısa metin → tempo → sonuç). Ölçer ve ayarlar; kelime ilerlemesi YAZMAZ.
// Susamuru (karakter/*.svg) yalnızca burada görünür; doğru/yanlış söylemez, cevaba tepki vermez. Üslup: kibar "siz".
// Durum cihazda: welcome_v1_<uid> = {done, step, pick, time, level, answers:[{level,result,i}], lessons, asked}
const Welcome = {
  MIN_WORDS: 40,
  TIMES: [[10, 'Sakin', 'Günde 10 yeni kelime'], [20, 'Dengeli', 'Günde 20 yeni kelime'], [30, 'Yoğun', 'Günde 30 yeni kelime']],
  uid: null, q: null, shown: [], drawn: 0,

  key: (uid) => `welcome_v1_${uid}`,
  read(uid) { try { const o = JSON.parse(localStorage.getItem(this.key(uid)) || 'null'); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } },
  save(patch, uid = this.uid) {
    const o = { done: false, step: 'selam', pick: null, level: 0, answers: [], lessons: 0, asked: false, ...this.read(uid), ...patch };
    try { localStorage.setItem(this.key(uid), JSON.stringify(o)); } catch (e) { /* yoksay */ }
    return o;
  },

  get el() { return document.getElementById('welcome-view'); },
  get open() { return this.uid !== null; },

  // Kelimeler gelince çağrılır. Hesapta ya da bu cihazda en ufak bir iz varsa açılmaz.
  offer(uid, fresh) {
    if (!fresh || this.open || currentGameInstance || AuthStore.degraded || !AuthStore.user || AuthStore.user.is_admin) return;
    const o = this.read(uid);
    if ((o && o.done) || WordProgress.map.size || WordProgress.dirty.size || LessonQueue.list(uid).length || Object.keys(ListSync.pending()).length) return;
    if (WordStore.getAllWords().length < this.MIN_WORDS) return;
    this.uid = uid;
    this.keyHandler = (e) => this._onKey(e);
    window.addEventListener('keydown', this.keyHandler);
    document.body.classList.add('in-welcome');
    this.el.hidden = false;
    this.shown = [];
    this.go(o && Number.isInteger(o.pick) && ['metin', 'tempo'].includes(o.step) ? o.step : o && o.step === 'cumle' ? 'cumle' : 'selam');
  },

  close() {
    if (!this.open) return;
    window.removeEventListener('keydown', this.keyHandler);
    this.uid = null;
    this.q = null;
    document.body.classList.remove('in-welcome');
    this.el.hidden = true;
    this.el.innerHTML = '';
  },

  finish(lesson) {
    this.save({ done: true });
    this.close();
    HomeScreen.go('bugun');
    if (lesson) launchGame('step-by-step-lessons', { lesson: true });
    else document.getElementById('hs-start').focus({ preventScroll: true });
  },

  go(step) {
    this.step = step;
    if (step !== 'sonuc') this.save({ step });
    this[step]();
  },

  // poz: karakterin duruşu · bar: ilerleme (%) · back: "Geri"nin işlevi
  _html({ poz, title, bar, back, skip, body, big }) {
    this.el.innerHTML = `
      <div class="wl">
        <div class="wl-top">${back ? '<button type="button" class="wl-link" id="wl-back">Geri</button>' : '<span></span>'}${skip ? '<button type="button" class="wl-link" id="wl-skip">Şimdilik geç</button>' : ''}</div>
        ${bar ? `<div class="wl-bar" aria-hidden="true"><i style="width:${bar}%"></i></div>` : ''}
        <div class="wl-say ${big ? 'big' : ''}">${poz ? `<img src="karakter/${poz}.svg" alt="" width="304" height="327">` : ''}<h1 tabindex="-1">${title}</h1></div>
        ${body}
      </div>`;
    this._on('wl-back', back);
    this.drawn = Date.now();
    this._on('wl-skip', () => this.finish(false));
    this.el.scrollTop = 0;
    if (!document.querySelector('.modal-backdrop:not(.hidden)')) this.el.querySelector('h1').focus({ preventScroll: true });
  },
  _on(id, fn) { const b = document.getElementById(id); if (b) b.addEventListener('click', fn); },
  // Hızlı çift dokunuş, yeni açılan sayfanın şıkkını seçmesin
  _tap(fn) { return () => { if (Date.now() - this.drawn < 300) return; AudioService.playSfx('click'); fn(); }; },
  _options(list, now, lang) {
    return `<div class="wl-opts">${list.map(([a, b], i) => `<button type="button" class="wl-opt" ${now === undefined ? '' : `aria-pressed="${i === now}"`}><b${lang ? ' lang="en"' : ''}>${escapeHtml(a)}</b>${b ? `<small>${b}</small>` : ''}</button>`).join('')}</div>`;
  },
  _pick(fn, none) {
    this.el.querySelectorAll('.wl-opt').forEach((b, i) => b.addEventListener('click', this._tap(() => fn(i))));
    if (none) this._on('wl-idk', this._tap(none));
  },

  selam() {
    this._html({ poz: 'selam', big: true, skip: true, title: 'Hoş geldiniz!', body: `
      <p class="wl-text">Ben susamuru, ilk adımlarınızda size eşlik edeceğim. Birkaç kısa metne birlikte bakalım, size en uygun başlangıcı bulayım.</p>
      <button type="button" class="wl-go" id="wl-next">Başlayalım</button>` });
    this._on('wl-next', () => this.go('cumle'));
  },

  cumle() {
    const now = this.read(this.uid).pick, start = (n) => { this.shown = []; this.save({ pick: n, answers: [] }); this.go('metin'); };
    this._html({ poz: 'merak', bar: 10, back: () => this.go('selam'), skip: true, title: 'Rahatça anladığınız en zor cümle hangisi?', body: `
      ${this._options(Placement.LADDER.map(t => [t]), now === null ? -1 : now - 1, true)}
      <button type="button" class="wl-idk" id="wl-idk">Şimdilik hiçbiri</button>` });
    this._pick(i => start(i + 1), () => start(0));
  },

  metin() {
    const { pick, answers } = this.read(this.uid), n = answers.length;
    if (n >= Placement.N) { this.go('tempo'); return; }
    const q = this.q = this.shown[n] || (this.shown[n] = Placement.question(pick, answers));      // "Geri" aynı metni gösterir
    this._html({ poz: q.type === 'anlam' ? 'kitap' : 'sakin', bar: 20 + 65 * n / Placement.N, skip: true,
      back: () => { this.shown.length = n; if (n) { this.save({ answers: answers.slice(0, -1) }); this.go('metin'); } else this.go('cumle'); },
      title: q.type === 'anlam' ? q.ask : q.type === 'kelime' ? 'Altı çizili kelime burada ne demek?' : 'Boşluğa hangisi uygun?', body: `
      <p class="wl-quote" lang="en">${escapeHtml(q.text).replace(/\*(.+?)\*/, '<b>$1</b>').replace('_', '<i role="img" aria-label="boşluk"></i>')}</p>
      ${this._options(q.options.map(t => [t]), undefined, q.type === 'bosluk')}
      <button type="button" class="wl-idk" id="wl-idk">Emin değilim</button>` });
    const answer = (result) => { this.save({ answers: [...answers, { level: q.level, result, i: q.i }] }); this.go('metin'); };
    this._pick(i => answer(q.options[i] === q.right ? 'ok' : 'bad'), () => answer('idk'));
  },

  tempo() {
    const { time, answers } = this.read(this.uid);
    this._html({ poz: 'merak', bar: 90, skip: true, back: () => { this.save({ answers: answers.slice(0, -1) }); this.go('metin'); }, title: 'Son olarak, size nasıl bir tempo uygun olur?', body: `
      ${this._options(this.TIMES.map(t => t.slice(1)), this.TIMES.findIndex(t => t[0] === time))}<p class="wl-note">Dilerseniz sonra Ben bölümünden değiştirebilirsiniz.</p>` });
    this._pick(i => {
      const n = this.TIMES[i][0], o = this.save({ time: n });
      DailyGoal.set(n);
      this.result(Placement.level(o.pick, o.answers));
    });
  },

  // Seviye sıraya girer ve gönderilir; bağlantı yoksa ders yerine ana ekran önerilir
  result(level) {
    const uid = this.uid;
    this.step = 'sonuc';
    this.save({ level, done: true });     // seviye belli: yarıda kapansa da baştan başlamaz
    try { localStorage.setItem(`lesson_last_level_v1_${uid}`, String(level)); } catch (e) { /* yoksay */ }
    LessonQueue.push(uid, { action: 'set_level', level_number: level });
    LevelFocus.update(level, true);
    StepByStepLessonsGame.badge(level);
    this._result(level, true);
    LessonQueue.send(uid).then(res => { if (!res && this.uid === uid && this.step === 'sonuc' && this.read(uid).level === level && LessonQueue.list(uid).length) this._result(level, false); });
  },

  _result(level, online) {
    this._html({ poz: 'kutla', big: true, bar: 100, title: `Başlangıç noktanız: <span class="wl-level">Seviye ${level}</span>`, body: `
      <p class="wl-text">${online ? Placement.RESULT[level] : 'Seviyeniz kaydedildi. Bağlantı gelince dersiniz açılacak.'}</p>
      ${online ? '<button type="button" class="wl-go" id="wl-lesson">İlk derse geçelim</button>' : '<button type="button" class="wl-go" id="wl-home">Ana ekrana geçelim</button>'}
      <div class="wl-two">${level > 1 ? '<button type="button" class="wl-link" id="wl-easier">Daha kolayından başlayayım</button>' : ''}${online ? '<button type="button" class="wl-link" id="wl-home">Ana ekrana geçeyim</button>' : ''}</div>` });
    this._on('wl-lesson', () => this.finish(true));
    this._on('wl-home', () => this.finish(false));
    this._on('wl-easier', this._tap(() => this.result(level - 1)));
  },

  // 1, 2, 3…: şıklar, sonra "Emin değilim"
  _onKey(e) {
    if (!['cumle', 'metin'].includes(this.step) || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !/^[1-9]$/.test(e.key)) return;
    if (document.querySelector('.modal-backdrop:not(.hidden)')) return;
    const b = this.el.querySelectorAll('.wl-opt, .wl-idk')[Number(e.key) - 1];
    if (b) { e.preventDefault(); b.click(); }
  }
};

GAMES['level-test'] = LevelTestGame;
GAMES['step-by-step-lessons'] = StepByStepLessonsGame;
GAMES['flashcards'] = FlashcardsGame;
GAMES['multiple-choice'] = MultipleChoiceGame;
GAMES['difficult-words'] = DifficultWordsGame;

// ============================================================================
// AUTH & NEON VERİTABANI SERVİSİ (ZORUNLU GİRİŞ VE ROUTE GUARD)
// ============================================================================
const AuthStore = {
  USER_STORAGE_KEY: 'wordplay_user_session_v1',
  user: null,

  init() {
    let legacySession = false;
    try {
      const stored = localStorage.getItem(this.USER_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Güvenlik güncellemesi: oturum anahtarı (token) olmayan eski oturumlar geçersizdir
        if (parsed && parsed.id && parsed.token) {
          this.user = parsed;
        } else {
          legacySession = true;
          localStorage.removeItem(this.USER_STORAGE_KEY);
        }
      }
    } catch (e) {
      console.warn('Auth session read error:', e);
    }

    this.setupGateEvents();
    const emailLink = this.readEmailLink();

    if (this.user && this.user.id) {
      this.showApp();
      this.fetchUserWords();
      this.refreshAccountFlags();
    } else {
      this.showGate();
      if (legacySession) this.showGateError('Güvenlik güncellemesi yapıldı. Lütfen kullanıcı adı ve şifrenizle tekrar giriş yapın.');
    }
    if (emailLink) this.handleEmailLink(emailLink);
  },

  // --- E-posta bağlantıları (?reset=… / ?verify_email=…) --------------------------
  readEmailLink() {
    try {
      const q = new URLSearchParams(window.location.search);
      const reset = q.get('reset'), verify = q.get('verify_email');
      if (!reset && !verify) return null;
      // Anahtar adres çubuğunda/geçmişte kalmasın
      const url = new URL(window.location.href);
      url.searchParams.delete('reset'); url.searchParams.delete('verify_email');
      window.history.replaceState({}, '', url.pathname + (url.search || '') + url.hash);
      return reset ? { type: 'reset', token: reset } : { type: 'verify', token: verify };
    } catch (e) { return null; }
  },

  async handleEmailLink(link) {
    if (link.type === 'reset') { this.openResetModal(link.token); return; }
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_email', token: link.token })
      });
      const data = await resp.json().catch(() => null);
      if (data && data.success) showToast(`E-posta adresiniz doğrulandı (${data.email}). Artık "Şifremi unuttum" ile şifrenizi yenileyebilirsiniz.`, 'success');
      else showToast((data && data.error) || 'E-posta doğrulanamadı.', 'error');
    } catch (e) {
      showToast('Sunucuya ulaşılamadı. Bağlantıyı daha sonra tekrar açın.', 'error');
    }
  },

  simpleModal(id, title, bodyHtml) {
    let modal = document.getElementById(id);
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = id;
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-container max-w-sm p-5">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-display font-bold text-white text-lg">${title}</h3>
          <button type="button" class="am-close p-1 rounded text-slate-400 hover:text-white" title="Kapat">✕</button>
        </div>
        ${bodyHtml}
      </div>`;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('.am-close').addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    return { modal, close };
  },

  openForgotModal() {
    const inputCls = 'w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500';
    const prefill = (document.getElementById('gate-username') || {}).value || '';
    const { modal } = this.simpleModal('forgot-modal', 'Şifremi Unuttum', `
      <p class="text-xs text-slate-400 mb-3">Hesabınıza eklediğiniz e-posta adresini ya da kullanıcı adınızı yazın. E-postanıza <b class="text-slate-200">30 dakika geçerli</b> bir şifre yenileme bağlantısı gönderelim.</p>
      <form id="fg-form" class="space-y-3">
        <input type="text" id="fg-id" required autocomplete="email" autocapitalize="none" placeholder="E-posta veya kullanıcı adı" class="${inputCls}" value="${escapeHtml(prefill)}">
        <p id="fg-msg" class="text-xs hidden"></p>
        <button type="submit" id="fg-submit" class="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-sm">Yenileme Bağlantısı Gönder</button>
      </form>
      <p class="text-[11px] text-slate-500 mt-3">Not: Bağlantı yalnızca daha önce <b>Hesabım</b> bölümünden eklenip doğrulanmış e-postalara gider.</p>`);
    const msg = modal.querySelector('#fg-msg');
    modal.querySelector('#fg-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = modal.querySelector('#fg-submit');
      const show = (t, ok) => { msg.textContent = t; msg.className = 'text-xs ' + (ok ? 'text-emerald-300' : 'text-rose-400'); };
      btn.disabled = true;
      try {
        const resp = await fetch('/api/auth/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'request_reset', identifier: modal.querySelector('#fg-id').value })
        });
        const data = await resp.json().catch(() => null);
        if (data && data.success) { show(data.message, true); btn.textContent = 'Tekrar Gönder'; }
        else show((data && data.error) || 'İstek gönderilemedi. Lütfen tekrar deneyin.', false);
      } catch (err) {
        show('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.', false);
      } finally { btn.disabled = false; }
    });
    const input = modal.querySelector('#fg-id');
    if (input) input.focus();
  },

  openResetModal(token) {
    const inputCls = 'w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500';
    const { modal, close } = this.simpleModal('reset-modal', 'Yeni Şifre Belirle', `
      <p class="text-xs text-slate-400 mb-3">E-postanızdaki bağlantı doğrulandıktan sonra şifreniz değişir ve oturumunuz açılır. Diğer cihazlardaki oturumlar kapanır.</p>
      <form id="rs-form" class="space-y-3">
        <input type="password" id="rs-new" required autocomplete="new-password" placeholder="Yeni şifre (en az 8 karakter, harf + rakam)" class="${inputCls}">
        <input type="password" id="rs-new2" required autocomplete="new-password" placeholder="Yeni şifre (tekrar)" class="${inputCls}">
        <p id="rs-msg" class="text-xs text-rose-400 hidden"></p>
        <button type="submit" id="rs-submit" class="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-sm">Şifremi Kaydet</button>
      </form>`);
    const msg = modal.querySelector('#rs-msg');
    const showErr = (t) => { msg.textContent = t; msg.classList.remove('hidden'); };
    modal.querySelector('#rs-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      msg.classList.add('hidden');
      const next = modal.querySelector('#rs-new').value, next2 = modal.querySelector('#rs-new2').value;
      if (next !== next2) return showErr('Yeni şifreler birbiriyle aynı değil.');
      const policy = this.passwordPolicyError(next);
      if (policy) return showErr(policy);
      const btn = modal.querySelector('#rs-submit');
      btn.disabled = true;
      try {
        const resp = await fetch('/api/auth/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'reset_password', token, new_password: next })
        });
        const data = await resp.json().catch(() => null);
        if (data && data.success && data.token && data.user) {
          close();
          WordProgress.reset();
          this.user = { id: data.user.id, username: data.user.username, token: data.token, is_admin: !!data.is_admin };
          localStorage.setItem(this.USER_STORAGE_KEY, JSON.stringify(this.user));
          showToast('Şifreniz yenilendi, hoş geldiniz!', 'success');
          this.showApp();
          await this.fetchUserWords();
        } else showErr((data && data.error) || 'Şifre yenilenemedi. Lütfen tekrar deneyin.');
      } catch (err) {
        showErr('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.');
      } finally { btn.disabled = false; }
    });
  },

  // Mevcut kullanıcılara girişte bir kez: şifre yenileme için e-posta ekle
  openEmailPromptModal() {
    const inputCls = 'w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500';
    const { modal, close } = this.simpleModal('email-prompt-modal', 'E-posta Adresini Ekle', `
      <p class="text-xs text-slate-300 mb-3">Şifrenizi unutursanız e-postanıza yenileme bağlantısı gönderebilmemiz için bir e-posta adresi ekleyin. Adresinizi kimse görmez; yalnızca şifre yenilemede kullanılır.</p>
      <form id="ep-form" class="space-y-3">
        <input type="email" id="ep-email" required maxlength="254" autocomplete="email" autocapitalize="none" placeholder="ornek@gmail.com" class="${inputCls}">
        <p id="ep-msg" class="text-xs hidden"></p>
        <div class="flex gap-2">
          <button type="button" id="ep-later" class="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm border border-slate-700">Şimdi değil</button>
          <button type="submit" id="ep-save" class="flex-1 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-sm">Kaydet</button>
        </div>
      </form>
      <p class="text-[11px] text-slate-500 mt-3">Sonradan Ben bölümünden de ekleyebilirsiniz.</p>`);
    modal.querySelector('#ep-later').addEventListener('click', close);
    const msg = modal.querySelector('#ep-msg');
    modal.querySelector('#ep-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = modal.querySelector('#ep-save');
      btn.disabled = true;
      try {
        const resp = await apiFetch('/api/auth/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'set_email', email: modal.querySelector('#ep-email').value })
        });
        const data = await resp.json().catch(() => null);
        if (data && data.success) { close(); showToast(data.message, 'success'); }
        else { msg.textContent = (data && data.error) || 'Kaydedilemedi.'; msg.className = 'text-xs text-rose-400'; }
      } catch (err) {
        msg.textContent = 'Sunucuya ulaşılamadı.'; msg.className = 'text-xs text-rose-400';
      } finally { btn.disabled = false; }
    });
  },

  // Hesabım penceresindeki e-posta bölümü
  async loadEmailSection(modal) {
    const box = modal.querySelector('#cp-email-box');
    if (!box) return;
    const status = box.querySelector('#cp-email-status');
    const msg = box.querySelector('#cp-email-msg');
    const show = (t, ok) => { msg.textContent = t; msg.className = 'text-xs mt-2 ' + (ok ? 'text-emerald-300' : 'text-rose-400'); };
    msg.className = 'text-xs mt-2 hidden';
    status.textContent = 'Yükleniyor…';
    try {
      const resp = await apiFetch('/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'account' })
      });
      const data = await resp.json().catch(() => null);
      if (!data || !data.success) { status.textContent = 'Hesap bilgisi alınamadı.'; return; }
      if (data.email_verified && data.email) {
        status.innerHTML = `<span class="text-emerald-300">✓ ${escapeHtml(data.email)}</span> doğrulandı. <button type="button" id="cp-email-remove" class="underline text-slate-400 hover:text-rose-300 ml-1">Kaldır</button>`;
        const rm = box.querySelector('#cp-email-remove');
        if (rm) rm.addEventListener('click', async () => {
          await apiFetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'remove_email' }) }).catch(() => null);
          this.loadEmailSection(modal);
        });
      } else if (data.pending_email) {
        status.innerHTML = `<span class="text-amber-300">${escapeHtml(data.pending_email)}</span> doğrulama bekliyor. E-postandaki bağlantıya tıkla ya da aşağıdan tekrar gönder.`;
        const inp = box.querySelector('#cp-email');
        if (inp && !inp.value) inp.value = data.pending_email;
      } else {
        status.innerHTML = 'Henüz e-posta eklenmedi. Şifrenizi unutursanız yenileyebilmek için ekleyin.';
      }
      if (!data.mail_enabled) status.innerHTML += '<br><span class="text-amber-300">E-posta gönderimi henüz ayarlanmadı (SMTP ayarları eklenince çalışır).</span>';
    } catch (e) {
      status.textContent = 'Sunucuya ulaşılamadı.';
    }
    const save = box.querySelector('#cp-email-save');
    if (save && !save.dataset.bound) {
      save.dataset.bound = '1';
      save.addEventListener('click', async () => {
        const email = box.querySelector('#cp-email').value.trim();
        if (!email) return show('E-posta adresini yaz.', false);
        save.disabled = true;
        try {
          const resp = await apiFetch('/api/auth/login', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'set_email', email })
          });
          const data = await resp.json().catch(() => null);
          if (data && data.success) { show(data.message, true); box.querySelector('#cp-email').value = ''; }
          else show((data && data.error) || 'Doğrulama bağlantısı gönderilemedi.', false);
        } catch (e) {
          show('Sunucuya ulaşılamadı.', false);
        } finally { save.disabled = false; }
      });
    }
  },

  showGateError(message) {
    const errorBox = document.getElementById('gate-auth-error');
    const errorText = document.getElementById('gate-auth-error-text');
    if (errorBox && errorText) {
      errorText.textContent = message;
      errorBox.classList.remove('hidden');
    }
  },

  // Sunucu oturumu reddettiğinde (401) yerel oturumu kapatıp giriş ekranına döner
  sessionExpired() {
    if (!this.user) return;
    WordProgress.reset();
    this._forget(this.user.id);
    this.user = null;
    localStorage.removeItem(this.USER_STORAGE_KEY);
    if (typeof closeGame === 'function' && currentGameInstance) { try { closeGame(); } catch (e) { /* yoksay */ } }
    WordStore.setWords([]);
    this.showGate();
    this.showGateError('Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.');
  },

  openChangePasswordModal(forcedMessage) {
    let modal = document.getElementById('change-password-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'change-password-modal';
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
        <div class="modal-container max-w-sm p-5">
          <div class="flex items-center justify-between mb-3">
            <h3 class="font-display font-bold text-white text-lg">Hesabım</h3>
            <button type="button" id="cp-close-btn" class="p-1 rounded text-slate-400 hover:text-white" title="Kapat">✕</button>
          </div>
          <p id="cp-info" class="text-xs text-amber-300 mb-3 hidden"></p>
          <div id="cp-email-box" class="mb-4 p-3 rounded-xl bg-slate-900/70 border border-slate-700">
            <div class="text-xs font-semibold text-slate-200 mb-1">E-posta <span class="font-normal text-slate-500">(şifremi unutursam)</span></div>
            <div id="cp-email-status" class="text-xs text-slate-400 mb-2"></div>
            <div class="flex gap-2">
              <input type="email" id="cp-email" autocomplete="email" autocapitalize="none" placeholder="ornek@gmail.com" class="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500">
              <button type="button" id="cp-email-save" class="px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold shrink-0">Doğrula</button>
            </div>
            <p id="cp-email-msg" class="text-xs mt-2 hidden"></p>
          </div>
          <div class="text-xs font-semibold text-slate-200 mb-2">Şifremi Değiştir</div>
          <form id="cp-form" class="space-y-3">
            <input type="password" id="cp-current" required autocomplete="current-password" placeholder="Mevcut şifre" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500">
            <input type="password" id="cp-new" required autocomplete="new-password" placeholder="Yeni şifre (en az 8 karakter, harf + rakam)" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500">
            <input type="password" id="cp-new2" required autocomplete="new-password" placeholder="Yeni şifre (tekrar)" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500">
            <p id="cp-error" class="text-xs text-rose-400 hidden"></p>
            <button type="submit" id="cp-submit" class="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-sm">Şifreyi Güncelle</button>
          </form>
        </div>`;
      document.body.appendChild(modal);
      const close = () => modal.classList.add('hidden');
      modal.querySelector('#cp-close-btn').addEventListener('click', close);
      modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
      modal.querySelector('#cp-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = modal.querySelector('#cp-error');
        const btn = modal.querySelector('#cp-submit');
        const current = modal.querySelector('#cp-current').value;
        const next = modal.querySelector('#cp-new').value;
        const next2 = modal.querySelector('#cp-new2').value;
        const showErr = (m) => { errEl.textContent = m; errEl.classList.remove('hidden'); };
        errEl.classList.add('hidden');
        if (next !== next2) return showErr('Yeni şifreler birbiriyle aynı değil.');
        const policy = AuthStore.passwordPolicyError(next);
        if (policy) return showErr(policy);
        btn.disabled = true;
        try {
          const resp = await apiFetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'change_password', current_password: current, new_password: next })
          });
          let data = null;
          try { data = await resp.json(); } catch (err) { data = null; }
          if (data && data.success && data.token) {
            AuthStore.user.token = data.token;
            localStorage.setItem(AuthStore.USER_STORAGE_KEY, JSON.stringify(AuthStore.user));
            modal.querySelector('#cp-form').reset();
            close();
            showToast('Şifreniz güncellendi. Diğer cihazlardaki oturumlar kapatıldı.', 'success');
          } else {
            showErr((data && data.error) || 'Şifre güncellenemedi. Lütfen tekrar deneyin.');
          }
        } catch (err) {
          showErr('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.');
        } finally {
          btn.disabled = false;
        }
      });
    }
    const info = modal.querySelector('#cp-info');
    if (forcedMessage) { info.textContent = forcedMessage; info.classList.remove('hidden'); }
    else info.classList.add('hidden');
    modal.classList.remove('hidden');
    this.loadEmailSection(modal);
  },

  // Sunucudaki kuralla aynı: en az 8 karakter, en az bir harf ve bir rakam
  passwordPolicyError(password) {
    const p = String(password || '');
    if (p.length < 8) return 'Şifre en az 8 karakter olmalıdır.';
    if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(p) || !/[0-9]/.test(p)) return 'Şifre en az bir harf ve bir rakam içermelidir.';
    return null;
  },

  // Yönetici butonu yalnızca yönetici hesabında görünür (yetki sunucuda ayrıca doğrulanır)
  updateAdminButtons() {
    const isAdmin = !!(this.user && this.user.is_admin);
    document.querySelectorAll('.admin-panel-btn').forEach(b => b.classList.toggle('hidden', !isAdmin));
  },

  // Kayıtlı oturumla açılışta yönetici durumunu sunucudan tazele
  async refreshAccountFlags() {
    if (!this.user || !this.user.token) return;
    try {
      const resp = await apiFetch('/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'account' })
      });
      const data = await resp.json().catch(() => null);
      if (!data || !data.success || !this.user) return;
      this.user.is_admin = !!data.is_admin;
      localStorage.setItem(this.USER_STORAGE_KEY, JSON.stringify(this.user));
      this.updateAdminButtons();
    } catch (e) { /* çevrimdışı: kayıtlı değer kalır */ }
  },

  showGate() {
    Welcome.close();
    if (typeof AdminPanel !== 'undefined') AdminPanel.close();
    this.updateAdminButtons();
    const gateView = document.getElementById('auth-gate-view');
    const appContainer = document.getElementById('app-authenticated-container');
    if (gateView) gateView.classList.remove('hidden');
    if (appContainer) appContainer.classList.add('hidden');
    HomeScreen.query = '';
    const search = document.getElementById('filter-words-input');
    if (search) search.value = '';
    if (HomeScreen.page !== 'bugun') HomeScreen.go('bugun');
  },

  showApp() {
    const gateView = document.getElementById('auth-gate-view');
    const appContainer = document.getElementById('app-authenticated-container');
    const usernameDisplay = document.getElementById('header-username-display');
    if (gateView) gateView.classList.add('hidden');
    if (appContainer) appContainer.classList.remove('hidden');
    if (usernameDisplay && this.user) {
      usernameDisplay.textContent = this.user.username;
    }
    this.updateAdminButtons();
    updateHeaderBadges();
  },

  setupGateEvents() {
    const form = document.getElementById('gate-auth-form');
    const toggleBtn = document.getElementById('gate-toggle-mode-btn');
    const errorBox = document.getElementById('gate-auth-error');
    const logoutBtn = document.getElementById('app-logout-btn');

    let isRegisterMode = false;

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        isRegisterMode = !isRegisterMode;
        const text = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
        document.getElementById('auth-gate-view').classList.toggle('kayit', isRegisterMode);
        text('gate-form-title', isRegisterMode ? 'Yeni hesap' : 'Giriş yap');
        text('gate-auth-btn-text', isRegisterMode ? 'Kayıt ol' : 'Giriş yap');
        text('gate-username-label', isRegisterMode ? 'Kullanıcı adı' : 'Kullanıcı adı ya da e-posta');
        toggleBtn.textContent = isRegisterMode ? 'Zaten hesabınız var mı? Giriş yapın' : 'Hesabınız yok mu? Ücretsiz kayıt olun';
        const user = document.getElementById('gate-username'), email = document.getElementById('gate-email'), pw = document.getElementById('gate-password');
        if (user) user.maxLength = isRegisterMode ? 30 : 254;
        if (email) email.required = isRegisterMode;
        if (pw) pw.autocomplete = isRegisterMode ? 'new-password' : 'current-password';
        if (errorBox) errorBox.classList.add('hidden');
      });
    }

    const forgotBtn = document.getElementById('gate-forgot-btn');
    if (forgotBtn) forgotBtn.addEventListener('click', () => this.openForgotModal());

    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('gate-username').value.trim();
        const password = document.getElementById('gate-password').value;

        if (errorBox) errorBox.classList.add('hidden');

        if (isRegisterMode) {
          const policy = this.passwordPolicyError(password);
          if (policy) { this.showGateError(policy); return; }
        }

        const submitBtn = document.getElementById('gate-auth-submit-btn');
        if (submitBtn) submitBtn.disabled = true;
        try {
          const endpoint = isRegisterMode ? '/api/auth/register' : '/api/auth/login';
          const resp = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(isRegisterMode
              ? { username, password, email: (document.getElementById('gate-email') || {}).value || '' }
              : { username, password })
          });

          let data = null;
          try { data = await resp.json(); } catch (parseErr) { data = null; }

          if (data && data.success && data.user && data.token) {
            this.user = { id: data.user.id, username: data.user.username, token: data.token, is_admin: !!data.is_admin };
            localStorage.setItem(this.USER_STORAGE_KEY, JSON.stringify(this.user));
            this.showApp();
            await this.fetchUserWords();
            if (data.weak_password) {
              this.openChangePasswordModal('Şifreniz yeni güvenlik kuralına uymuyor. Hesabınızı korumak için lütfen daha güçlü bir şifre belirleyin.');
            } else if (data.needs_email) {
              this.openEmailPromptModal();
            }
            if (isRegisterMode && data.email_sent) {
              showToast('E-postanıza doğrulama bağlantısı gönderildi. Şifrenizi unutursanız yenileyebilmek için onaylayın.', 'info');
            }
          } else {
            // ÖNEMLİ: Hata durumunda ASLA başka bir hesaba (ör. id=1) düşülmez.
            this.showGateError((data && data.error) ||
              `Sunucu şu an yanıt vermiyor (kod ${resp.status}). Lütfen birkaç saniye sonra tekrar deneyin.`);
          }
        } catch (err) {
          this.showGateError('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.');
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }

    let leaving = false;
    const handleLogout = async () => {
      if (leaving) return;
      leaving = true;
      if (currentGameInstance instanceof MiniExamGame) closeGame();   // yarım denemenin cevapları oturum açıkken yazılsın
      // Önce bekleyenler gönderilir (en çok 4 sn), SONRA oturum kapatılır; tersi olursa sunucu kayıtları reddeder
      const sendAll = async () => { while (WordProgress.busy) await new Promise(r => setTimeout(r, 50)); await WordProgress.flush(); await ListSync.flush(); };
      await Promise.race([sendAll().catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
      leaving = false;
      const waiting = WordProgress.dirty.size + WordProgress.sending.size + Object.keys(ListSync.pending()).length;
      if (this.user && this.user.token) {
        apiFetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'logout' })
        }).catch(() => {});
      }
      const leftUid = this.user && this.user.id;
      WordProgress.reset();
      this.user = null;
      localStorage.removeItem(this.USER_STORAGE_KEY);
      this._forget(leftUid);
      WordStore.setWords([]);
      this.showGate();
      if (waiting) showToast('Oturum kapatıldı. Gönderilemeyen çalışmalarınız bu cihazda saklandı; tekrar giriş yapınca gönderilecek.', 'warning');
      else showToast('Oturum kapatıldı.', 'info');
    };

    if (logoutBtn) {
      logoutBtn.addEventListener('click', handleLogout);
    }

    document.querySelectorAll('.change-password-btn').forEach(btn => {
      btn.addEventListener('click', () => this.openChangePasswordModal());
    });
    document.querySelectorAll('.admin-panel-btn').forEach(btn => {
      btn.addEventListener('click', () => AdminPanel.open());
    });
  },

  // --- Kelimelerin yüklenmesi -------------------------------------------------
  wordState: null,     // null (oturum yok) | 'yukleniyor' | 'ulasilamadi' | 'hazir'
  degraded: null,      // kayıtlı kelimelerle çalışılıyorsa nedeni: 'ag' | 'sunucu' | 'yavas'
  deferred: false,     // oyun açıkken ertelenen tazeleme
  SLOW_MS: 4000,       // bu sürede yanıt yoksa cihaz kopyasından açılır (istek sürer)
  RETRY_MS: 30000,     // eksik veriyle çalışırken kendiliğinden yeniden deneme aralığı
  _retryTimer: null,

  // degraded iken sayfa görünürse belirli aralıkla yeniden dener; düzelince zamanlayıcı kalkar
  _watch() {
    if (!this.user || !this.degraded) { clearTimeout(this._retryTimer); this._retryTimer = null; return; }
    if (this._retryTimer) return;
    this._retryTimer = setTimeout(() => {
      this._retryTimer = null;
      if (document.visibilityState === 'visible' && !this._loading) this.reconnect();
      this._watch();
    }, this.RETRY_MS);
  },

  // Üç ayrı durum (yükleniyor / ulaşılamadı / gerçekten boş) ve "kayıtlı kelimelerle" şeridi
  renderWordState() {
    const byId = (id) => document.getElementById(id);
    const empty = byId('empty-library-banner'), box = byId('words-state'), strip = byId('offline-strip');
    const state = this.wordState, noWords = WordStore.words.length === 0;
    if (empty) empty.classList.toggle('hidden', !(state === 'hazir' && noWords));
    if (box) {
      box.hidden = !(noWords && (state === 'yukleniyor' || state === 'ulasilamadi'));
      const text = byId('words-state-text'), retry = byId('words-retry-btn');
      if (text) text.textContent = state === 'ulasilamadi' ? 'Kelimelere ulaşılamadı' : 'Kelimeler yükleniyor…';
      if (retry) { retry.hidden = state !== 'ulasilamadi'; retry.onclick = () => this.fetchUserWords(); }
    }
    if (strip) {
      strip.hidden = !(this.degraded && state === 'hazir');
      const why = { sunucu: 'Sunucuya ulaşılamadı', yavas: 'Bağlantı yavaş' }[this.degraded] || 'İnternet yok';
      strip.textContent = `${why}, kayıtlı kelimelerle çalışıyorsunuz`;
    }
    this._watch();
    if (this.user) HomeScreen.render();   // Bugün'ün önerisi bağlantı durumuna bağlı
  },

  // Çıkış / oturum düşmesi: cihaz kopyası silinir (bekleyen kuyruklar durur), bellekte iz kalmaz
  _forget(uid) {
    OfflineCopy.remove(uid);
    this.wordState = this.degraded = null;
    this.deferred = false;
    this._watch();
    WordStore.owner = null;
    WordStore.studyList = new Set();
    WordStore.applyUserFilters(false);
  },

  // Bağlantı döndü / uygulama öne geldi: yalnızca eksik ya da eski veriyle çalışılıyorsa yeniden çek
  reconnect() {
    if (!this.user || !(this.degraded || this.wordState === 'ulasilamadi')) return;
    // Oyun ortasında liste değişmesin
    if (typeof currentGameInstance !== 'undefined' && currentGameInstance && WordStore.words.length) { this.deferred = true; return; }
    this.deferred = false;
    this.fetchUserWords({ quiet: true });
  },

  // Aynı oturum için tek istek zinciri; yoldayken gelen çağrı bittikten sonra bir kez daha çalışır.
  // quiet: kendiliğinden yapılan tazeleme (açık oyunun altından listeyi değiştirmez)
  fetchUserWords({ quiet = false } = {}) {
    if (!this.user || !this.user.id) return Promise.resolve();
    const token = this.user.token;
    if (this._loading && this._loadingToken === token) {
      if (quiet) this._retry = true; else this._again = true;
      return this._loading;
    }
    this._loadingToken = token;
    const job = (async () => {
      let silent = quiet, more = true;
      while (more) {
        this._again = this._retry = false;
        try { await this._fetchOnce(silent); } catch (e) { console.warn('Backend words fetch error:', e); }
        more = !!this.user && this.user.token === token && (this._again || (this._retry && !!this.degraded));
        silent = !this._again;
      }
    })().finally(() => { if (this._loading === job) this._loading = null; });
    this._loading = job;
    return job;
  },

  async _fetchOnce(quiet) {
    const uid = this.user.id, token = this.user.token;
    const same = () => !!this.user && this.user.id === uid && this.user.token === token;   // await sırasında kullanıcı değişmiş olabilir
    const inMemory = () => WordStore.owner === uid && WordStore.words.length > 0;
    // Zayıf bağlantı: ekranda liste yokken yanıt gecikirse cihaz kopyasından aç, isteği iptal etme
    let answered = false, slow = null;
    const settle = () => { answered = true; clearTimeout(slow); };
    if (!inMemory()) {
      this.wordState = 'yukleniyor';
      this.renderWordState();
      slow = setTimeout(async () => {
        const copy = await OfflineCopy.read(uid);
        if (!copy || answered || !same() || inMemory()) return;
        this.degraded = 'yavas';
        this._applyWords(uid, copy.words, copy.wrong, copy.study, copy, copy.progress, true);
      }, this.SLOW_MS);
    }

    // 0. Önceki açılışta gönderilememiş yıldız/zorlu işaretleri önce gitsin (bağlantı yavaşsa bekletme)
    await Promise.race([Promise.all([ListSync.flush().catch(() => {}), LessonQueue.send(uid)]), new Promise(r => setTimeout(r, 3000))]);
    if (!same()) return;

    // 1. Kullanıcının Kelimelerini Çek
    const since = Date.now();
    let data = null, reason = 'sunucu';
    try {
      const resp = await apiFetch(`/api/words?user_id=${uid}`, { signal: requestTimeout(45000) });
      if (resp.status === 401) return settle();
      if (resp.ok) data = await resp.json();
    } catch (e) {
      if (!e || e.name !== 'SyntaxError') reason = 'ag';
    }
    if (!same()) return settle();
    if (!data || !data.success || !Array.isArray(data.words)) { settle(); return this._openCopy(uid, same, reason); }

    // 2. Zorlu (yanlış bilinen) kelimeler ve özel çalışma listesi; okunamazsa null
    const getList = async (url, field) => {
      try {
        const r = await apiFetch(url, { signal: requestTimeout() });
        const d = r.ok ? await r.json() : null;
        if (d && d.success && Array.isArray(d[field])) return d[field].map(w => String(w || '').toLowerCase());
      } catch (e) { console.warn('List fetch error:', e); }
      return null;
    };
    let wrong = await getList(`/api/words/wrong?user_id=${uid}`, 'wrongWords');
    if (!same()) return settle();
    let study = await getList(`/api/study-list?user_id=${uid}`, 'studyList');
    if (!same()) return settle();

    // Okunamayan parça boş sayılmaz: cihaz kopyasından (yoksa bellekten) alınır
    let copy = null;
    if (!wrong || !study || !data.progress) {
      copy = await OfflineCopy.read(uid);
      if (!same()) return settle();
      if (!wrong) wrong = copy ? copy.wrong : (inMemory() ? WordStore.words.filter(w => w.wrongCount > 0).map(w => w.en.toLowerCase()) : []);
      if (!study) study = copy ? copy.study : (WordStore.owner === uid ? Array.from(WordStore.studyList) : []);
    }
    settle();
    // Kayıtlı kelimelerle oynanıyorsa liste oyunun ortasında değişmez
    if ((quiet || this.degraded) && inMemory() && currentGameInstance) { this.deferred = true; return; }
    // Yanıt yoldayken onaylanan yıldız/zorlu işlemleri eski listeyle geri alınmasın
    const withRecent = (list, kind) => {
      const set = new Set(list);
      ListSync.applyRecent(uid, kind, since, (w, on) => { if (on) set.add(w); else set.delete(w); });
      return [...set];
    };
    wrong = withRecent(wrong, 'wrong');
    study = withRecent(study, 'study');

    this.degraded = null;
    StudyDays.load(uid, data.days);
    if (!data.progress && copy) WordProgress.seed(copy.progress);
    this._applyWords(uid, data.words, wrong, study, { level: data.lesson_level, ready: data.level_ready }, data.progress || null);
    OfflineCopy.save(uid, { words: data.words, wrong, study, level: data.lesson_level, ready: data.level_ready, at: Date.now() }, data.progress || null, since);
    Welcome.offer(uid, data.fresh_account === true);
  },

  // Sunucuya ulaşılamadı: bellekte liste varsa o kalır, yoksa cihaz kopyasından açılır
  async _openCopy(uid, same, reason) {
    this.degraded = reason;
    if (WordStore.owner === uid && WordStore.words.length) { this.wordState = 'hazir'; this.renderWordState(); return; }
    const copy = await OfflineCopy.read(uid);
    if (!same()) return;
    if (!copy) { this.wordState = 'ulasilamadi'; this.renderWordState(); return; }
    this._applyWords(uid, copy.words, copy.wrong, copy.study, copy, copy.progress, true);
  },

  _applyWords(uid, raw, wrong, study, meta, progress, offline = false) {
    const words = raw.map((w, idx) => ({
      id: w.id ? String(w.id) : 'word_' + idx,
      en: String(w.english != null ? w.english : (w.en != null ? w.en : '')).trim(),
      tr: String(w.turkish != null ? w.turkish : (w.tr != null ? w.tr : '')).trim(),
      ipa: w.pronunciation || w.ipa || '',
      example_en: w.example_en || '',
      example_tr: w.example_tr || '',
      pos: w.pos || w.part_of_speech || '',
      ydsLevel: Number(w.yds_level) >= 1 && Number(w.yds_level) <= 5 ? Number(w.yds_level) : 1,
      partOfSpeech: w.part_of_speech || w.pos || '',
      synonyms: Array.isArray(w.synonyms) ? w.synonyms : [],
      antonyms: Array.isArray(w.antonyms) ? w.antonyms : [],
      isLibrary: !!w.library, // Ortak kütüphane kelimesi (salt okunur)
      wrongCount: 0
    }));
    // Gönderilemeyen işaretler listelerin üstüne uygulanır
    const wrongSet = new Set(wrong), list = new Set(study);
    ListSync.apply('wrong', (w, on) => { if (on) wrongSet.add(w); else wrongSet.delete(w); });
    ListSync.apply('study', (w, on) => { if (on) list.add(w); else list.delete(w); });
    words.forEach(w => { if (w.en && wrongSet.has(w.en.toLowerCase())) w.wrongCount = 1; });

    this.wordState = 'hazir';
    if (WordStore.owner !== uid) WordStore.applyUserFilters();
    WordStore.owner = uid;
    WordStore.studyList = list;
    // Kelime hafıza motoru: kullanıcının kendi ilerleme kayıtları (+ bekleyen kuyruk)
    WordProgress.load(progress, { offline });
    const waiting = LessonQueue.level(uid);      // cihazda ölçülmüş, sunucuya henüz ulaşmamış seviye öne geçer
    StepByStepLessonsGame.badge(waiting || meta.level);
    LevelFocus.update(waiting || meta.level, waiting ? true : meta.ready);
    WordStore.setWords(words);
  },

  syncStudyListWord(wordEn, action = 'add') { ListSync.put('study', wordEn, action); },
  syncWrongWord(wordEn, action = 'add') { ListSync.put('wrong', wordEn, action); },

  async recordStatToBackend(gameType, score, wrongWords = []) {
    if (!this.user || !this.user.id) return;
    try {
      await apiFetch('/api/statistics/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: this.user.id,
          game_type: gameType,
          score: score,
          wrong_words: wrongWords
        })
      });
    } catch (e) {
      console.warn('Backend stat update skipped:', e);
    }
  }
};

// PWA Service Worker Kaydı (Progressive Web App Registration)
function registerPwaServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => {
          console.log('PWA ServiceWorker kayıt başarılı, scope:', reg.scope);
        })
        .catch((err) => {
          console.warn('PWA ServiceWorker kayıt uyarısı:', err);
        });
    });
  }
}

// Başlangıç Kurulumu (iOS Safari ve PWA Güvenli Başlatma)
// ============================================================================
// YÖNETİM PANELİ (yalnızca yönetici hesabı — sunucu her istekte ayrıca doğrular)
// ============================================================================
const AdminPanel = {
  el: null,
  tab: 'users',
  users: [],
  library: [],
  libFilter: '',
  libPage: 0,
  libSelected: new Set(),
  userFilter: '',

  async call(action, extra = {}) {
    const resp = await apiFetch('/api/admin', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ action }, extra))
    });
    const data = await resp.json().catch(() => null);
    if (!data || !data.success) throw new Error((data && data.error) || `Sunucu hatası (${resp.status})`);
    return data;
  },

  fmtDate(v) {
    if (!v) return '—';
    const d = new Date(v);
    if (isNaN(d)) return '—';
    return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' +
      d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  },

  open(tab) {
    this.close();
    const el = document.createElement('div');
    el.id = 'admin-panel';
    el.className = 'modal-backdrop admin-backdrop';
    el.innerHTML = `
      <div class="modal-container admin-shell">
        <div class="admin-head">
          <div class="admin-title"><span>🛡️</span><h3>Yönetim Paneli</h3></div>
          <div class="admin-tabs">
            <button data-tab="users">Kullanıcılar</button>
            <button data-tab="library">Kütüphane</button>
            <button data-tab="log">İşlem Kaydı</button>
          </div>
          <button type="button" class="admin-close" title="Kapat">✕</button>
        </div>
        <div class="admin-body" id="admin-body"></div>
      </div>`;
    document.body.appendChild(el);
    this.el = el;
    el.querySelector('.admin-close').addEventListener('click', () => this.close());
    el.querySelectorAll('.admin-tabs button').forEach(b => b.addEventListener('click', () => this.show(b.dataset.tab)));
    this._esc = (e) => { if (e.key === 'Escape' && !document.getElementById('admin-dialog')) this.close(); };
    document.addEventListener('keydown', this._esc);
    this.show(tab || 'users');
  },

  close() {
    if (this.el) this.el.remove();
    this.el = null;
    if (this._esc) document.removeEventListener('keydown', this._esc);
    this._esc = null;
  },

  body() { return this.el && this.el.querySelector('#admin-body'); },

  loading(text = 'Yükleniyor…') {
    const b = this.body(); if (b) b.innerHTML = `<div class="admin-empty">${escapeHtml(text)}</div>`;
  },

  error(e) {
    const b = this.body(); if (b) b.innerHTML = `<div class="admin-empty text-rose-400">${escapeHtml(e.message || e)}</div>`;
  },

  show(tab) {
    this.tab = tab;
    if (!this.el) return;
    this.el.querySelectorAll('.admin-tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab === 'users') this.renderUsers();
    else if (tab === 'library') this.renderLibrary();
    else this.renderLog();
  },

  // Küçük onay / giriş penceresi (panelin üstünde)
  dialog(title, html, onOk, okText = 'Tamam', danger = false) {
    const old = document.getElementById('admin-dialog'); if (old) old.remove();
    const d = document.createElement('div');
    d.id = 'admin-dialog';
    d.className = 'modal-backdrop admin-dialog-backdrop';
    d.innerHTML = `
      <div class="modal-container admin-dialog">
        <h4>${escapeHtml(title)}</h4>
        <div class="admin-dialog-body">${html}</div>
        <p class="ad-err hidden"></p>
        <div class="admin-dialog-foot">
          <button type="button" class="ad-cancel admin-btn">Vazgeç</button>
          <button type="button" class="ad-ok admin-btn ${danger ? 'danger-fill' : 'primary'}">${escapeHtml(okText)}</button>
        </div>
      </div>`;
    document.body.appendChild(d);
    const close = () => d.remove();
    d.querySelector('.ad-cancel').addEventListener('click', close);
    d.addEventListener('click', (e) => { if (e.target === d) close(); });
    const okBtn = d.querySelector('.ad-ok');
    okBtn.addEventListener('click', async () => {
      okBtn.disabled = true;
      try { await onOk(d); close(); }
      catch (e) {
        const er = d.querySelector('.ad-err'); er.textContent = e.message || String(e); er.classList.remove('hidden');
        okBtn.disabled = false;
      }
    });
    const first = d.querySelector('input'); if (first) setTimeout(() => first.focus(), 30);
    return d;
  },

  // ------------------------------------------------------------ KULLANICILAR
  async renderUsers() {
    this.loading();
    try {
      const [ov, us] = await Promise.all([this.call('overview'), this.call('users')]);
      if (this.tab !== 'users') return;
      this.users = us.users;
      const c = ov.counts;
      const card = (label, val, cls = '') => `<div class="admin-stat ${cls}"><b>${val}</b><span>${label}</span></div>`;
      const warn = [];
      if (!ov.library_configured) warn.push('Ortak kütüphane tanımlı değil (Vercel: LIBRARY_OWNER_USERNAME).');
      if (!ov.mail_enabled) warn.push('E-posta gönderimi ayarlı değil (SMTP_USER / SMTP_PASS).');
      this.body().innerHTML = `
        <div class="admin-stats">
          ${card('Kullanıcı', c.users)}${card('Son 7 günde giriş', c.active7)}${card('Yeni (7 gün)', c.new7)}
          ${card('E-postası doğrulanmış', c.with_email)}${card('Kütüphane kelimesi', c.library_words)}
          ${c.disabled ? card('Dondurulmuş', c.disabled, 'warn') : ''}
        </div>
        ${warn.map(w => `<div class="admin-warn">⚠️ ${escapeHtml(w)}</div>`).join('')}
        <input id="admin-user-search" class="admin-input mb-3" placeholder="Kullanıcı adı veya e-posta ara…" value="${escapeHtml(this.userFilter)}">
        <div id="admin-user-list"></div>`;
      const search = this.body().querySelector('#admin-user-search');
      search.addEventListener('input', () => { this.userFilter = search.value; this.drawUserList(); });
      this.drawUserList();
    } catch (e) { this.error(e); }
  },

  drawUserList() {
    const box = this.body() && this.body().querySelector('#admin-user-list');
    if (!box) return;
    const q = this.userFilter.trim().toLowerCase();
    const list = this.users.filter(u => !q || u.username.includes(q) || String(u.email || u.pending_email || '').toLowerCase().includes(q));
    if (!list.length) { box.innerHTML = '<div class="admin-empty">Kullanıcı bulunamadı.</div>'; return; }
    box.innerHTML = `<div class="admin-table-wrap"><table class="admin-table">
      <thead><tr><th>Kullanıcı</th><th>E-posta</th><th>Kayıt</th><th>Son giriş</th><th title="Kendi kelimesi / ilerleme kaydı / özel liste">Kelime · İlerleme · Liste</th><th></th></tr></thead>
      <tbody>${list.map(u => `
        <tr class="${u.disabled ? 'is-disabled' : ''}">
          <td><b class="text-white">${escapeHtml(u.username)}</b>
            ${u.is_admin ? '<span class="admin-badge admin">yönetici</span>' : ''}
            ${u.is_library_owner ? '<span class="admin-badge lib">kütüphane</span>' : ''}
            ${u.disabled ? '<span class="admin-badge off">donduruldu</span>' : ''}</td>
          <td>${u.email_verified && u.email ? `${escapeHtml(u.email)} <span class="text-emerald-400" title="Doğrulanmış">✓</span>`
               : u.pending_email ? `<span class="text-amber-400" title="Doğrulama bekliyor">${escapeHtml(u.pending_email)} ⏳</span>`
               : '<span class="text-slate-500">yok</span>'}</td>
          <td>${this.fmtDate(u.created_at)}</td>
          <td>${this.fmtDate(u.last_login_at)}</td>
          <td class="font-mono">${u.own_words} · ${u.progress_count} · ${u.study_count}</td>
          <td><button class="admin-btn" data-user="${u.id}">Detay</button></td>
        </tr>`).join('')}</tbody></table></div>`;
    box.querySelectorAll('[data-user]').forEach(b => b.addEventListener('click', () => this.renderUser(Number(b.dataset.user))));
  },

  async renderUser(id) {
    this.loading();
    try {
      const d = await this.call('user_detail', { user_id: id });
      if (this.tab !== 'users') return;
      const u = d.user;
      const meta = this.users.find(x => x.id === id) || {};
      const stageBar = d.stages.map((n, i) =>
        `<span class="admin-chip">${WordProgress.STAGE_ICONS[i]} ${WordProgress.STAGE_NAMES[i]} <b>${n}</b></span>`).join('');
      const now = Date.now();
      const progressRows = d.progress.slice(0, 500).map(p => {
        const due = p.due_at ? new Date(p.due_at) : null;
        const dueTxt = !due ? '—' : (due.getTime() <= now ? '<span class="text-amber-400">şimdi</span>' : this.fmtDate(p.due_at));
        const s = Math.max(0, Math.min(4, Number(p.stage) || 0));
        return `<tr><td>${escapeHtml(p.word_key)}</td><td>${WordProgress.STAGE_ICONS[s]} ${WordProgress.STAGE_NAMES[s]}</td>
          <td class="text-emerald-400">${p.correct_total}</td><td class="text-rose-400">${p.wrong_total}</td>
          <td>${this.fmtDate(p.last_seen_at)}</td><td>${dueTxt}</td></tr>`;
      }).join('');
      const chips = (arr, cls = '') => arr.length ? arr.map(w => `<span class="admin-chip ${cls}">${escapeHtml(w)}</span>`).join('') : '<span class="text-slate-500 text-xs">yok</span>';
      this.body().innerHTML = `
        <button class="admin-link mb-3" id="admin-back">← Kullanıcılara dön</button>
        <div class="admin-user-head">
          <div>
            <div class="admin-user-name">${escapeHtml(u.username)}
              ${meta.is_admin ? '<span class="admin-badge admin">yönetici</span>' : ''}
              ${meta.is_library_owner ? '<span class="admin-badge lib">kütüphane</span>' : ''}
              ${u.disabled ? '<span class="admin-badge off">donduruldu</span>' : ''}</div>
            <div class="admin-user-meta">E-posta: ${u.email_verified && u.email ? escapeHtml(u.email) + ' ✓' : (meta.pending_email ? escapeHtml(meta.pending_email) + ' (doğrulama bekliyor)' : 'yok')}
              · Kayıt: ${this.fmtDate(meta.created_at)} · Son giriş: ${this.fmtDate(meta.last_login_at)} · Açık oturum: ${meta.sessions || 0}</div>
          </div>
          <div class="admin-actions">
            <button class="admin-btn" data-act="set_password">🔑 Şifre belirle</button>
            <button class="admin-btn" data-act="send_reset" ${u.email_verified && u.email ? '' : 'disabled title="Doğrulanmış e-postası yok"'}>✉️ Yenileme maili</button>
            <button class="admin-btn" data-act="logout_user">🚪 Oturumları kapat</button>
            ${meta.is_admin ? '' : `<button class="admin-btn warn" data-act="toggle">${u.disabled ? '✅ Hesabı aç' : '⛔ Dondur'}</button>`}
            ${meta.is_admin || meta.is_library_owner ? '' : '<button class="admin-btn danger" data-act="delete">🗑️ Sil</button>'}
          </div>
        </div>
        <div class="admin-section"><h5>Hafıza motoru (${d.progress.length} kelime)${d.lesson_level ? ` · Kolaydan Zora seviyesi: <b>${d.lesson_level}</b>` : ''}</h5><div class="admin-chips">${stageBar}</div></div>
        ${d.games.length ? `<div class="admin-section"><h5>Oyun skorları</h5><div class="admin-chips">${d.games.map(g => `<span class="admin-chip">${escapeHtml(g.game_type)} <b>${g.score}</b></span>`).join('')}</div></div>` : ''}
        <div class="admin-section"><h5>Seçtiği kelimeler (${d.study_list.length})</h5><div class="admin-chips">${chips(d.study_list, 'star')}</div></div>
        <div class="admin-section"><h5>Zorlu kelimeleri (${d.hard_words.length})</h5><div class="admin-chips">${chips(d.hard_words, 'hard')}</div></div>
        <div class="admin-section"><h5>Kelime ilerlemesi ${d.progress.length > 500 ? '(son 500)' : ''}</h5>
          ${progressRows ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Kelime</th><th>Aşama</th><th>Doğru</th><th>Yanlış</th><th>Son görülme</th><th>Sıradaki tekrar</th></tr></thead><tbody>${progressRows}</tbody></table></div>` : '<span class="text-slate-500 text-xs">Henüz ilerleme yok.</span>'}
        </div>
        <div class="admin-section"><h5>Kendi eklediği kelimeler (${d.own_words.length})</h5>
          <div class="admin-chips">${d.own_words.length ? d.own_words.slice(0, 600).map(w => `<span class="admin-chip">${escapeHtml(w.english)} = ${escapeHtml(w.turkish)}</span>`).join('') : '<span class="text-slate-500 text-xs">yok</span>'}</div>
        </div>`;
      this.body().querySelector('#admin-back').addEventListener('click', () => this.renderUsers());
      this.body().querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => this.userAction(b.dataset.act, u, meta)));
    } catch (e) { this.error(e); }
  },

  userAction(act, u, meta) {
    const name = escapeHtml(u.username);
    const done = (msg) => { showToast(msg, 'success'); this.renderUser(u.id); };
    if (act === 'set_password') {
      this.dialog('Şifre belirle: ' + u.username, `
        <p class="admin-note">Kullanıcının bütün oturumları kapanır; yeni şifreyle giriş yapar. En az 8 karakter, harf + rakam.</p>
        <input type="text" class="admin-input" id="ad-pass" autocomplete="off" placeholder="Yeni şifre">`, async (d) => {
        const r = await this.call('set_password', { user_id: u.id, new_password: d.querySelector('#ad-pass').value });
        done(r.message);
      }, 'Kaydet');
    } else if (act === 'send_reset') {
      this.dialog('Yenileme maili', `<b>${escapeHtml(u.email)}</b> adresine 30 dakika geçerli şifre yenileme bağlantısı gönderilsin mi?`, async () => {
        done((await this.call('send_reset', { user_id: u.id })).message);
      }, 'Gönder');
    } else if (act === 'logout_user') {
      this.dialog('Oturumları kapat', `<b>${name}</b> tüm cihazlardan çıkış yapsın mı?`, async () => {
        done((await this.call('logout_user', { user_id: u.id })).message);
      }, 'Kapat');
    } else if (act === 'toggle') {
      const dis = !u.disabled;
      this.dialog(dis ? 'Hesabı dondur' : 'Hesabı aç',
        dis ? `<b>${name}</b> giriş yapamayacak ve açık oturumları kapanacak. Verileri silinmez.` : `<b>${name}</b> yeniden giriş yapabilecek.`,
        async () => { done((await this.call('set_disabled', { user_id: u.id, disabled: dis })).message); },
        dis ? 'Dondur' : 'Aç', dis);
    } else if (act === 'delete') {
      this.dialog('Hesabı sil', `
        <p><b>${name}</b> hesabı, eklediği kelimeler ve tüm ilerlemesi <b class="text-rose-400">kalıcı olarak</b> silinecek. Geri alınamaz.</p>
        <p class="admin-note">Onaylamak için kullanıcı adını yaz:</p>
        <input type="text" class="admin-input mt-1" id="ad-confirm" autocomplete="off" placeholder="${name}">`, async (d) => {
        const r = await this.call('delete_user', { user_id: u.id, confirm_username: d.querySelector('#ad-confirm').value });
        showToast(r.message, 'success');
        this.renderUsers();
      }, 'Kalıcı olarak sil', true);
    }
  },

  // ------------------------------------------------------------- KÜTÜPHANE
  async renderLibrary(reload = true) {
    if (reload) {
      this.loading();
      try {
        this.library = (await this.call('library_list')).words;
      } catch (e) { this.error(e); return; }
      if (this.tab !== 'library') return;
    }
    this.body().innerHTML = `
      <div class="admin-section admin-clean">
        <h5>Fazlalıkları sil</h5>
        <p class="admin-note">Sözlük dosyasından eklenmiş <b>teknik terimleri</b> ve <b>yazımı farklı tekrarları</b> bulur.
          Dosyayı seçmek hiçbir şeyi silmez; önce sayıları gösterir, sonra onay ister.</p>
        <label class="admin-label" for="lib-clean-file">Daha önce yüklediğin sözlük dosyasını (.json) seç:</label>
        <input type="file" id="lib-clean-file" class="admin-input" accept=".json,application/json">
        <div id="lib-clean" class="admin-import-status"></div>
      </div>
      <div class="admin-section">
        <h5>Kelime ekle</h5>
        <div class="admin-add-row">
          <input id="lib-en" class="admin-input" placeholder="İngilizce (ör. abundant)">
          <input id="lib-tr" class="admin-input" placeholder="Türkçe anlamlar (ör. bol, çok)">
          <button class="admin-btn primary" id="lib-add-one">Ekle</button>
        </div>
        <details class="mt-2"><summary class="text-xs text-brand-300 cursor-pointer">Toplu ekle (her satıra bir kelime)</summary>
          <textarea id="lib-bulk" class="admin-input mt-2" rows="5" placeholder="abundant = bol, çok&#10;scarce = kıt, az&#10;hinder - engellemek"></textarea>
          <button class="admin-btn primary mt-2" id="lib-add-bulk">Hepsini ekle</button>
          <p class="text-[11px] text-slate-500 mt-1">Ayırıcı olarak "=", "-", ":" ya da sekme kullanılabilir. Kütüphanede aynısı varsa atlanır.</p>
        </details>
      </div>
      <div class="admin-section">
        <h5>Sözlükten içe aktar</h5>
        <p class="admin-note">Hazırlanmış sözlük dosyasını (.json) seç. Kütüphanede <b>olmayan</b> kelimeler eklenir.
          Zaten olan kelimelerin anlamına <b>dokunulmaz</b>; yalnızca eksik eş anlamlı / zıt anlamlıları eklenir.
          Önce önizle, sonra içe aktar.</p>
        <input type="file" id="lib-import-file" class="admin-input mt-2" accept=".json,application/json">
        <label class="admin-check mt-2"><input type="checkbox" id="lib-import-terms">
          Teknik terimleri de ekle <span class="text-slate-500">(sözlükte siyah olanlar; sözlük ezber gerektirmediğini belirtir)</span></label>
        <label class="admin-check mt-2"><input type="checkbox" id="lib-import-similar" checked>
          Yalnızca edatı ya da yazımı farklı olan tekrarları ekleme <span class="text-slate-500">("adequate for" varken "adequate", "favor" varken "favour")</span></label>
        <div class="admin-add-row mt-2">
          <button class="admin-btn" id="lib-import-preview" disabled>Önizle</button>
          <button class="admin-btn primary" id="lib-import-run" disabled>İçe aktar</button>
        </div>
        <div id="lib-import-status" class="admin-import-status"></div>
      </div>
      <div class="admin-section">
        <h5>Kelime listesini indir</h5>
        <p class="admin-note">Kütüphanedeki bütün kelimeleri tek dosyaya yazar (İngilizce, Türkçe, eş anlamlılar).
          Yalnızca okur; hiçbir kelimeyi değiştirmez. Dosyada kullanıcı bilgisi yoktur.</p>
        <div class="admin-add-row mt-2"><button class="admin-btn primary" id="lib-export">Listeyi indir</button></div>
      </div>
      <div class="admin-lib-bar">
        <input id="lib-search" class="admin-input" placeholder="Kütüphanede ara (${this.library.length} kelime)…" value="${escapeHtml(this.libFilter)}">
        <button class="admin-btn danger" id="lib-del-sel" disabled>Seçilenleri sil</button>
      </div>
      <div class="admin-sel-bar">
        <button class="admin-btn" id="lib-sel-all"></button>
        <button class="admin-btn" id="lib-sel-none" disabled>Seçimi temizle</button>
        <span id="lib-sel-info"></span>
      </div>
      <div id="lib-list"></div>`;
    const b = this.body();
    const search = b.querySelector('#lib-search');
    search.addEventListener('input', () => { this.libFilter = search.value; this.libPage = 0; this.drawLibrary(); });
    b.querySelector('#lib-add-one').addEventListener('click', () => {
      const en = b.querySelector('#lib-en').value.trim(), tr = b.querySelector('#lib-tr').value.trim();
      if (!en || !tr) { showToast('İngilizce ve Türkçe alanlarını doldur.', 'warning'); return; }
      this.addWords([{ english: en, turkish: tr }]);
    });
    b.querySelector('#lib-tr').addEventListener('keydown', (e) => { if (e.key === 'Enter') b.querySelector('#lib-add-one').click(); });
    b.querySelector('#lib-add-bulk').addEventListener('click', () => {
      const words = b.querySelector('#lib-bulk').value.split('\n').map(line => {
        const m = /^\s*(.+?)\s*(?:\t|=|:| - | – )\s*(.+?)\s*$/.exec(line);
        return m ? { english: m[1], turkish: m[2] } : null;
      }).filter(Boolean);
      if (!words.length) { showToast('Satırlar "ingilizce = türkçe" biçiminde olmalı.', 'warning'); return; }
      this.addWords(words);
    });
    b.querySelector('#lib-del-sel').addEventListener('click', () => this.deleteWords(Array.from(this.libSelected)));
    b.querySelector('#lib-sel-all').addEventListener('click', () => { this.filteredLibrary().forEach(w => this.libSelected.add(w.id)); this.drawLibrary(); });
    b.querySelector('#lib-sel-none').addEventListener('click', () => { this.libSelected.clear(); this.drawLibrary(); });
    b.querySelector('#lib-export').addEventListener('click', () => this.exportLibrary());
    this.bindImport(b);
    const cleanFile = b.querySelector('#lib-clean-file'), cleanEl = b.querySelector('#lib-clean');
    cleanFile.addEventListener('change', async () => {
      const f = cleanFile.files && cleanFile.files[0];
      cleanEl.innerHTML = '';
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        const entries = Array.isArray(data) ? data : data.entries;
        if (!Array.isArray(entries) || !entries.length) throw new Error('bu, sözlük dosyası değil.');
        this.drawCleanup(cleanEl, entries);
      } catch (e) {
        cleanEl.innerHTML = `<p class="admin-note danger-text">Dosya okunamadı: ${escapeHtml(e.message)}</p>`;
      }
    });
    this.drawLibrary();
  },

  // Kelime listesini dosyaya yazar (cümle bankasına yeni cümle hazırlamak için). Salt okunur, sunucuya istek atmaz.
  exportLibrary() {
    const words = this.library.slice().sort((a, b) => a.id - b.id)
      .map(w => ({ id: w.id, en: w.english, tr: w.turkish, syn: w.synonyms || [] }));
    this.saveJson('kelime-listesi.json', { format: 'kelime-listesi-1', words });
    showToast(`${words.length} kelime dosyaya yazıldı.`, 'success');
  },

  saveJson(name, data) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  },

  // Sözlük içe aktarma: dosya → (çekirdek / +teknik) → 400'lük paketlerle library_import.
  bindImport(b) {
    const fileEl = b.querySelector('#lib-import-file'), termsEl = b.querySelector('#lib-import-terms');
    const simEl = b.querySelector('#lib-import-similar');
    const prevBtn = b.querySelector('#lib-import-preview'), runBtn = b.querySelector('#lib-import-run');
    const status = b.querySelector('#lib-import-status');
    let all = null;
    const setStatus = (html) => { status.innerHTML = html; };
    const selected = () => (all || []).filter(e => termsEl.checked || e.core !== false).map(e => ({
      english: e.en != null ? e.en : e.english, turkish: e.tr != null ? e.tr : e.turkish,
      synonyms: e.syn || e.synonyms || [], antonyms: e.ant || e.antonyms || []
    })).filter(e => e.english && e.turkish);
    const run = async (dryRun) => {
      const list = selected();
      if (!list.length) { setStatus('<p class="admin-note">Seçimde kelime yok.</p>'); return null; }
      prevBtn.disabled = runBtn.disabled = true; fileEl.disabled = termsEl.disabled = simEl.disabled = true;
      const { rest, similar, enrich } = simEl.checked ? this.splitSimilar(list) : { rest: list, similar: [], enrich: [] };
      const sum = { added: 0, enriched: 0, unchanged: 0, invalid: 0, similar, samples: { added: [], enriched: [] } };
      const total = rest.length + enrich.length;
      const send = async (items, offset, keys) => {
        for (let i = 0; i < items.length; i += 400) {
          setStatus(`<p class="admin-note">${dryRun ? 'Karşılaştırılıyor' : 'İçe aktarılıyor'}… ${offset + Math.min(i + 400, items.length)} / ${total}</p>`);
          const r = await this.call('library_import', { entries: items.slice(i, i + 400), dry_run: dryRun });
          for (const k of keys) sum[k] += r[k] || 0;
          for (const k of ['added', 'enriched']) sum.samples[k].push(...((r.samples && r.samples[k]) || []));
        }
      };
      try {
        await send(rest, 0, ['added', 'enriched', 'unchanged', 'invalid']);
        await send(enrich, rest.length, ['enriched']);
        return sum;
      } catch (e) {
        setStatus(`<p class="admin-note danger-text">${escapeHtml(e.message)}</p>`);
        return null;
      } finally {
        fileEl.disabled = termsEl.disabled = simEl.disabled = false; prevBtn.disabled = !all;
      }
    };
    const report = (sum, dryRun, total) => {
      const ex = (arr) => Array.from(new Set(arr)).slice(0, 8).map(x => `<li>${escapeHtml(x)}</li>`).join('');
      setStatus(`
        <div class="admin-import-sum">
          <div><b>${total}</b> sözlük kelimesi ${dryRun ? 'karşılaştırıldı' : 'işlendi'}</div>
          <div class="ok-text">＋ <b>${sum.added}</b> yeni kelime ${dryRun ? 'eklenecek' : 'eklendi'}</div>
          <div class="info-text">↻ <b>${sum.enriched}</b> mevcut kelimeye eksik eş/zıt anlamlı ${dryRun ? 'eklenecek' : 'eklendi'}</div>
          <div class="muted-text">= <b>${sum.unchanged}</b> kelime zaten aynı; değişiklik yok</div>
          ${sum.similar.length ? `<div class="muted-text">≈ <b>${sum.similar.length}</b> kelime kütüphanede başka yazımıyla zaten var; tekrar ${dryRun ? 'eklenmeyecek' : 'eklenmedi'}</div>
            <details><summary>Tekrar sayılanların tamamı</summary><ul class="admin-similar">${sum.similar.map(x => `<li>${escapeHtml(x.en)} → kütüphanede: ${escapeHtml(x.have.join(' / '))}</li>`).join('')}</ul></details>` : ''}
          ${sum.added ? `<details><summary>Yeni kelimelerden örnekler</summary><ul>${ex(sum.samples.added)}</ul></details>` : ''}
          ${sum.enriched ? `<details><summary>Zenginleşen kelimelerden örnekler</summary><ul>${ex(sum.samples.enriched)}</ul></details>` : ''}
        </div>`);
    };
    fileEl.addEventListener('change', async () => {
      all = null; prevBtn.disabled = runBtn.disabled = true; setStatus('');
      const f = fileEl.files && fileEl.files[0];
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        const entries = Array.isArray(data) ? data : data.entries;
        if (!Array.isArray(entries) || !entries.length) throw new Error('Dosyada kelime listesi bulunamadı.');
        all = entries;
        const core = entries.filter(e => e.core !== false).length;
        prevBtn.disabled = false;
        setStatus(`<p class="admin-note">${entries.length} kelime okundu: <b>${core}</b> temel (kırmızı), ${entries.length - core} teknik terim.</p>`);
      } catch (e) {
        setStatus(`<p class="admin-note danger-text">Dosya okunamadı: ${escapeHtml(e.message)}</p>`);
      }
    });
    for (const el of [termsEl, simEl]) el.addEventListener('change', () => { runBtn.disabled = true; if (all) setStatus(`<p class="admin-note">Seçim değişti: ${selected().length} kelime. Yeniden önizle.</p>`); });
    prevBtn.addEventListener('click', async () => {
      const sum = await run(true);
      if (!sum) return;
      report(sum, true, selected().length);
      runBtn.disabled = !(sum.added || sum.enriched);
    });
    runBtn.addEventListener('click', () => {
      const n = selected().length, terms = termsEl.checked ? all.filter(e => e.core === false).length : 0;
      this.dialog('Sözlüğü içe aktar', `
        <p><b>${n}</b> sözlük kelimesi ortak kütüphaneyle birleştirilecek.</p>
        ${terms ? `<div class="admin-warn">Dikkat: bunların <b>${terms}</b> tanesi teknik terim. Yalnızca temel YDS kelimelerini istiyorsan vazgeçip "Teknik terimleri de ekle" kutusunun işaretini kaldır.</div>` : ''}
        <p class="admin-note">Mevcut kelimelerin anlamları değişmez; yalnızca yeni kelimeler ve eksik eş/zıt anlamlılar eklenir.
          Aynı dosyayı tekrar içe aktarmak bir şey değiştirmez.</p>`, async () => {
        const sum = await run(false);
        if (!sum) return;
        report(sum, false, n);
        runBtn.disabled = true;
        showToast(`Sözlük içe aktarıldı: ${sum.added} yeni, ${sum.enriched} zenginleştirildi.`, 'success');
        this.library = (await this.call('library_list')).words;
        this.drawLibrary();
        const sb = this.body() && this.body().querySelector('#lib-search');
        if (sb) sb.placeholder = `Kütüphanede ara (${this.library.length} kelime)…`;
        if (AuthStore.fetchUserWords) AuthStore.fetchUserWords();
      }, 'İçe aktar');
    });
  },

  // "adequate for" ile "adequate" gibi yalnızca sondaki edatı farklı VE ortak Türkçe anlamı olan kayıtlar tekrardır.
  // Anlamı farklıysa ("account for" / "account") ayrı kelimedir, eklenir. up/out/off/down deyimsel fiil kurar; edat sayılmaz.
  // Yazım farkı da tekrardır: "favor" / "favour" (her zaman), "near-sighted" / "nearsighted" (ortak anlam varsa;
  // "break down" / "breakdown" ayrı kelimelerdir).
  splitSimilar(list, library = this.library) {
    const PREP = new Set(['to', 'from', 'by', 'in', 'on', 'for', 'with', 'as', 'of', 'about', 'at', 'against', 'over', 'between', 'into', 'upon', 'toward', 'towards']);
    const norm = (v) => String(v || '').normalize('NFC').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
    const flat = (v) => norm(norm(v).replace(/[()]/g, ''));
    const base = (v) => {
      const t = norm(v).replace(/\(all prepositions\)/g, ' ').split(/[\s,/()]+/).filter(Boolean);
      while (t.length > 1 && PREP.has(t[t.length - 1])) t.pop();
      return t.join(' ');
    };
    const joined = (v) => flat(v).replace(/[\s\-'.]/g, '');
    const british = (v) => flat(v).replace(/[a-z]{6,}/g, t => t
      .replace(/our(?=$|s$|ed$|ing$|a|e|i)/g, 'or').replace(/is(e|es|ed|ing|ation|er)$/, 'iz$1').replace(/yse(d?)$/, 'yze$1')
      .replace(/ae|oe/g, 'e').replace(/ogue$/, 'og').replace(/tre$/, 'ter').replace(/ence$/, 'ense').replace(/mme$/, 'm'));
    const exact = new Set(), byBase = new Map(), byJoined = new Map(), byBritish = new Map();
    const put = (map, k, w) => { if (map.has(k)) map.get(k).push(w); else map.set(k, [w]); };
    for (const x of library) {
      exact.add(norm(x.english)); exact.add(flat(x.english));
      const w = { english: x.english, meanings: meaningSet(x.turkish) };
      put(byBase, base(w.english), w); put(byJoined, joined(w.english), w); put(byBritish, british(w.english), w);
    }
    const rest = [], similar = [], enrich = [], skipped = new Map();   // skipped: "serve (to)" / "serve to" tek kayıttır
    for (const e of list) {
      let have = skipped.get(flat(e.english)) || [];
      if (!have.length && !exact.has(norm(e.english)) && !exact.has(flat(e.english))) {
        const m = meaningSet(e.turkish);
        have = byBritish.get(british(e.english)) || [];
        if (!have.length) have = [].concat(byJoined.get(joined(e.english)) || [], byBase.get(base(e.english)) || [])
          .filter((w, i, arr) => arr.indexOf(w) === i && meaningsOverlap(w.meanings, m));
      }
      if (!have.length) { rest.push(e); continue; }
      skipped.set(flat(e.english), have);
      similar.push({ en: e.english, have: have.map(w => w.english) });
      // Kelime eklenmez; eş/zıt anlamlıları kütüphanedeki yazıma eklenir.
      if (e.synonyms.length || e.antonyms.length) for (const w of have) enrich.push({ ...e, english: w.english });
    }
    return { rest, similar, enrich };
  },

  // Daha önce sözlükten eklenmiş fazlalıklar. Yalnızca İngilizcesi VE Türkçesi dosyayla birebir aynı olan kayıtlar
  // VE ilk içe aktarmadan sonra eklenmiş (sunucudan after_import) olanlar sayılır. İki koşul birden şarttır: eski listedeki
  // ~190 kelime dosyadakiyle yalnızca büyük harf farkıyla ayrılıyor ("Katkı maddesi" / "katkı maddesi").
  findExtras(entries) {
    const key = (en, tr) => String(en || '').trim().slice(0, 255) + '\n' + String(tr || '').trim().slice(0, 2000);
    const core = new Map(entries.map(e => [key(e.en != null ? e.en : e.english, e.tr != null ? e.tr : e.turkish), e.core !== false]));
    const own = [], coreWords = [], terms = [];
    for (const w of this.library) {
      const c = w.after_import === true ? core.get(key(w.english, w.turkish)) : undefined;
      (c === undefined ? own : c ? coreWords : terms).push(w);
    }
    const list = coreWords.map(w => ({ id: w.id, english: w.english, turkish: w.turkish, synonyms: w.synonyms || [], antonyms: w.antonyms || [] }));
    const have = new Map(this.splitSimilar(list, own).similar.map(x => [x.en, x.have]));
    return { terms, doubles: list.filter(w => have.has(w.english)).map(w => ({ ...w, have: have.get(w.english) })) };
  },

  drawCleanup(el, entries) {
    const { terms, doubles } = this.findExtras(entries);
    if (!terms.length && !doubles.length) {
      const hasTerms = entries.some(e => e.core === false);
      el.innerHTML = `<div class="admin-import-sum"><div><b>Fazlalık bulunamadı.</b> Kütüphanede ${this.library.length} kelime var.</div>
        <p class="admin-note">${hasTerms ? 'Bu dosyadan eklenmiş teknik terim ya da yazım tekrarı yok; silinecek bir şey görünmüyor.'
          : 'Bu dosyada teknik terim işaretli değil. Doğru dosya "yds-sozluk-import.json" olmalı.'}</p></div>`;
      return;
    }
    el.innerHTML = `<div class="admin-import-sum">
      <div><b>Kütüphanede bu dosyadan eklenmiş fazlalıklar var</b></div>
      ${terms.length ? `<label class="admin-check"><input type="checkbox" id="lib-clean-terms" checked>
        <span><b>${terms.length}</b> teknik terim <span class="text-slate-500">(sözlük ezber gerektirmediğini belirtir)</span></span></label>
        <details><summary>Teknik terimlerin tamamı</summary><ul class="admin-similar">${terms.map(w => `<li>${escapeHtml(w.english)} = ${escapeHtml(w.turkish)}</li>`).join('')}</ul></details>` : ''}
      ${doubles.length ? `<label class="admin-check"><input type="checkbox" id="lib-clean-doubles" checked>
        <span><b>${doubles.length}</b> yazımı farklı tekrar</span></label>
        <details><summary>Tekrarların tamamı</summary><ul class="admin-similar">${doubles.map(w => `<li>${escapeHtml(w.english)} (silinecek) → kalan: ${escapeHtml(w.have.join(' / '))}</li>`).join('')}</ul></details>` : ''}
      <p class="admin-note">Kendi listen ve sonradan düzenlediğin kelimeler bu sayılara girmez, silinmez.</p>
      <button class="admin-btn danger" id="lib-clean-run">Fazlalıkları sil</button></div>`;
    const btn = el.querySelector('#lib-clean-run');
    btn.addEventListener('click', async () => {
      const on = (id) => { const c = el.querySelector(id); return !!c && c.checked; };
      const useTerms = on('#lib-clean-terms'), useDoubles = on('#lib-clean-doubles');
      if (!useTerms && !useDoubles) { showToast('Silinecek grup seçilmedi.', 'warning'); return; }
      btn.disabled = true;
      try {
        // Panel açıkken başka yerden değişen kelime olabilir: silinecekler güncel listeden yeniden hesaplanır.
        this.library = (await this.call('library_list')).words;
        const now = this.findExtras(entries), dbl = useDoubles ? now.doubles : [];
        const ids = [].concat(useTerms ? now.terms : [], dbl).map(w => w.id);
        if (!ids.length) { showToast('Silinecek fazlalık kalmadı.', 'success'); await this.renderLibrary(true); return; }
        // Silinen yazımın eş/zıt anlamlıları kalan yazıma aktarılır ("favour" → "favor").
        const carry = dbl.flatMap(w => w.have.map(en => ({ english: en, turkish: w.turkish, synonyms: w.synonyms, antonyms: w.antonyms })));
        this.deleteWords(ids, carry.length ? () => this.call('library_import', { entries: carry.slice(0, 400), dry_run: false }) : null);
      } catch (e) { showToast(e.message, 'error'); }
      finally { btn.disabled = false; }
    });
  },

  async addWords(words) {
    try {
      const r = await this.call('library_add', { words });
      showToast(`${r.added} kelime eklendi${r.skipped ? `, ${r.skipped} atlandı (zaten var / eksik)` : ''}.`, r.added ? 'success' : 'warning');
      await this.renderLibrary(true);
      if (AuthStore.fetchUserWords) AuthStore.fetchUserWords();
    } catch (e) { showToast(e.message, 'error'); }
  },

  // Toplu silme geri alınamaz: yedek dosyası (içe aktarılabilir biçimde) indirilir, 100+ kelimede yazılı onay istenir.
  deleteWords(ids, before = null) {
    if (!ids.length) return;
    let rest = ids.slice(), deleted = 0;   // bağlantı koparsa "Sil"e yeniden basınca kaldığı yerden sürer
    const chosen = new Set(ids);
    const words = this.library.filter(w => chosen.has(w.id));
    const names = words.map(w => w.english);
    const many = ids.length > 1, typed = ids.length >= 100;
    this.dialog('Kütüphaneden sil', `
      <p><b>${ids.length}</b> kelime ortak kütüphaneden silinecek; hiçbir kullanıcı artık görmeyecek.</p>
      <p class="admin-note">${escapeHtml(names.slice(0, 12).join(', '))}${names.length > 12 ? ` … ve ${names.length - 12} kelime daha` : ''}</p>
      ${many ? `<label class="admin-check mt-2"><input type="checkbox" id="ad-backup" checked>
        Önce silineceklerin yedeğini indir <span class="text-slate-500">("Sözlükten içe aktar" ile geri yüklenebilir)</span></label>` : ''}
      ${typed ? `<p class="admin-note">Onaylamak için <b>SİL</b> yaz:</p><input id="ad-confirm-del" class="admin-input" autocomplete="off">` : ''}`, async (d) => {
      if (typed && !/^s[iıİI]l$/i.test(d.querySelector('#ad-confirm-del').value.trim())) throw new Error('Onay için SİL yazmalısın.');
      const backup = d.querySelector('#ad-backup');
      if (backup && backup.checked) {
        this.saveJson('silinen-kelimeler.json', { format: 1, entries: words.map(w => ({ en: w.english, tr: w.turkish, syn: w.synonyms || [], ant: w.antonyms || [], core: true })) });
        backup.checked = false;   // hata sonrası yeniden denemede dosya ikinci kez inmesin
      }
      try {
        if (before) { await before(); before = null; }
        // Sunucu istek başına en çok 1000 kelime siler
        while (rest.length) {
          deleted += (await this.call('library_delete', { ids: rest.slice(0, 1000) })).deleted;
          rest = rest.slice(1000);
        }
      } catch (e) {
        throw new Error(`${e.message} ${ids.length - rest.length} kelime silindi, ${rest.length} kelime kaldı. "Sil"e yeniden basarsan kaldığı yerden devam eder.`);
      }
      ids.forEach(id => this.libSelected.delete(id));
      showToast(`${deleted} kelime silindi.`, 'success');
      await this.renderLibrary(true);
      if (AuthStore.fetchUserWords) AuthStore.fetchUserWords();
    }, 'Sil', true);
  },

  filteredLibrary() {
    const q = this.libFilter.trim().toLowerCase();
    return this.library.filter(w => !q || String(w.english).toLowerCase().includes(q) || String(w.turkish).toLowerCase().includes(q));
  },

  // Seçim sayacı ve düğmeler. Arama değişince seçim korunur; görünmeyen seçililer burada belirtilir.
  updateSelection(list) {
    const b = this.body(), n = this.libSelected.size;
    const del = b.querySelector('#lib-del-sel'), all = b.querySelector('#lib-sel-all'), none = b.querySelector('#lib-sel-none');
    del.disabled = none.disabled = !n;
    del.textContent = `Seçilenleri sil${n ? ` (${n})` : ''}`;
    all.textContent = this.libFilter.trim() ? `Arama sonucunun tümünü seç (${list.length})` : `Tümünü seç (${list.length})`;
    all.disabled = !list.length;
    const shown = list.filter(w => this.libSelected.has(w.id)).length;
    b.querySelector('#lib-sel-info').textContent = !n ? 'Aralık seçmek için: ilk kutuya tıkla, Shift ile son kutuya tıkla.'
      : `${n} kelime seçili${n > shown ? ` (${n - shown} tanesi bu aramada görünmüyor)` : ''}`;
    const page = Array.from(b.querySelectorAll('.lib-check')), head = b.querySelector('#lib-check-page');
    if (head) {
      const on = page.filter(c => c.checked).length;
      head.checked = on > 0 && on === page.length;
      head.indeterminate = on > 0 && on < page.length;
    }
  },

  drawLibrary() {
    const box = this.body() && this.body().querySelector('#lib-list');
    if (!box) return;
    const list = this.filteredLibrary();
    const PER = 100;
    const pages = Math.max(1, Math.ceil(list.length / PER));
    this.libPage = Math.min(this.libPage, pages - 1);
    const slice = list.slice(this.libPage * PER, this.libPage * PER + PER);
    if (!list.length) { box.innerHTML = '<div class="admin-empty">Kelime bulunamadı.</div>'; this.updateSelection(list); return; }
    box.innerHTML = `<div class="admin-table-wrap"><table class="admin-table">
      <thead><tr><th style="width:28px"><input type="checkbox" id="lib-check-page" title="Bu sayfadakileri seç" aria-label="Bu sayfadakileri seç"></th><th>İngilizce</th><th>Türkçe</th><th>YDS</th><th></th></tr></thead>
      <tbody>${slice.map(w => `
        <tr data-id="${w.id}">
          <td><input type="checkbox" class="lib-check" ${this.libSelected.has(w.id) ? 'checked' : ''}></td>
          <td class="text-white font-semibold">${escapeHtml(w.english)}</td>
          <td>${escapeHtml(w.turkish)}</td>
          <td>${w.yds_level || '—'}</td>
          <td class="whitespace-nowrap"><button class="admin-btn lib-edit">Düzenle</button> <button class="admin-btn danger lib-del">Sil</button></td>
        </tr>`).join('')}</tbody></table></div>
      ${pages > 1 ? `<div class="admin-pager"><button class="admin-btn" id="lib-prev" ${this.libPage ? '' : 'disabled'}>‹ Önceki</button>
        <span>${this.libPage + 1} / ${pages} · ${list.length} kelime</span>
        <button class="admin-btn" id="lib-next" ${this.libPage < pages - 1 ? '' : 'disabled'}>Sonraki ›</button></div>` : ''}`;
    const checks = Array.from(box.querySelectorAll('.lib-check'));
    const mark = (i, on) => {
      checks[i].checked = on;
      if (on) this.libSelected.add(slice[i].id); else this.libSelected.delete(slice[i].id);
    };
    let last = -1;
    checks.forEach((c, i) => c.addEventListener('click', (e) => {
      const from = e.shiftKey && last >= 0 ? last : i;
      for (let k = Math.min(from, i); k <= Math.max(from, i); k++) mark(k, c.checked);
      last = i;
      this.updateSelection(list);
    }));
    box.querySelector('#lib-check-page').addEventListener('change', (e) => {
      checks.forEach((c, i) => mark(i, e.target.checked));
      this.updateSelection(list);
    });
    this.updateSelection(list);
    box.querySelectorAll('tr[data-id]').forEach(tr => {
      const id = Number(tr.dataset.id);
      tr.querySelector('.lib-edit').addEventListener('click', () => this.editWord(id));
      tr.querySelector('.lib-del').addEventListener('click', () => this.deleteWords([id]));
    });
    const prev = box.querySelector('#lib-prev'), next = box.querySelector('#lib-next');
    if (prev) prev.addEventListener('click', () => { this.libPage--; this.drawLibrary(); });
    if (next) next.addEventListener('click', () => { this.libPage++; this.drawLibrary(); });
  },

  editWord(id) {
    const w = this.library.find(x => x.id === id);
    if (!w) return;
    const v = (x) => escapeHtml(x || '');
    this.dialog('Kelimeyi düzenle', `
      <label class="admin-label">İngilizce</label><input class="admin-input" id="ed-en" value="${v(w.english)}">
      <label class="admin-label">Türkçe anlamlar (virgülle)</label><input class="admin-input" id="ed-tr" value="${v(w.turkish)}">
      <label class="admin-label">Okunuş</label><input class="admin-input" id="ed-pr" value="${v(w.pronunciation)}">
      <label class="admin-label">Örnek cümle (EN)</label><textarea class="admin-input" id="ed-exen" rows="2">${v(w.example_en)}</textarea>
      <label class="admin-label">Örnek cümle (TR)</label><textarea class="admin-input" id="ed-extr" rows="2">${v(w.example_tr)}</textarea>
      <label class="admin-label">YDS seviyesi</label>
      <select class="admin-input" id="ed-lvl">${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${Number(w.yds_level) === n ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <p class="admin-note">İngilizce yazımı değişirse kullanıcıların bu kelimedeki eski ilerlemesi yeni yazımla eşleşmez.</p>`, async (d) => {
      const g = (s) => d.querySelector(s).value;
      await this.call('library_update', {
        id, english: g('#ed-en'), turkish: g('#ed-tr'), pronunciation: g('#ed-pr'),
        example_en: g('#ed-exen'), example_tr: g('#ed-extr'),
        // Seviye yalnızca değiştirildiyse gönderilir: elle verilen seviye otomatik olanın yerine geçer
        ...(Number(g('#ed-lvl')) !== Number(w.yds_level) ? { yds_level: Number(g('#ed-lvl')) } : {})
      });
      showToast('Kelime güncellendi.', 'success');
      await this.renderLibrary(true);
      if (AuthStore.fetchUserWords) AuthStore.fetchUserWords();
    }, 'Kaydet');
  },

  // ------------------------------------------------------------ İŞLEM KAYDI
  async renderLog() {
    this.loading();
    try {
      const { log } = await this.call('log');
      if (this.tab !== 'log') return;
      const names = {
        view_user: 'İlerleme görüntülendi', set_password: 'Şifre belirlendi', send_reset: 'Yenileme maili',
        logout_user: 'Oturumlar kapatıldı', disable_user: 'Hesap donduruldu', enable_user: 'Hesap açıldı',
        delete_user: 'Hesap silindi', library_add: 'Kütüphaneye eklendi', library_update: 'Kelime düzenlendi',
        library_delete: 'Kütüphaneden silindi'
      };
      this.body().innerHTML = log.length ? `<div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th>Zaman</th><th>İşlem</th><th>Hedef</th><th>Ayrıntı</th></tr></thead>
        <tbody>${log.map(l => `<tr><td class="whitespace-nowrap">${this.fmtDate(l.created_at)}</td>
          <td>${escapeHtml(names[l.action] || l.action)}</td><td class="text-white">${escapeHtml(l.target)}</td>
          <td class="text-slate-400">${escapeHtml(l.detail)}</td></tr>`).join('')}</tbody></table></div>`
        : '<div class="admin-empty">Henüz işlem yok.</div>';
    } catch (e) { this.error(e); }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  try {
    registerPwaServiceWorker();
  } catch (err) {
    console.warn('PWA ServiceWorker kayıt hatası yakalandı (non-fatal):', err);
  }

  try {
    AudioService.init();
  } catch (err) {
    console.warn('AudioService init uyarısı:', err);
  }

  try {
    AuthStore.init();
  } catch (err) {
    console.warn('AuthStore init uyarısı:', err);
  }

  try {
    setupModals();
    updateHeaderBadges();
  } catch (err) {
    console.warn('UI setup uyarısı:', err);
  }

  document.querySelectorAll('.game-card[data-game]').forEach(card => {
    card.addEventListener('click', () => {
      // Düzenleme modunda kart tıklaması oyunu başlatmaz
      if (typeof DashboardLayoutUI !== 'undefined' && DashboardLayoutUI.editing) return;
      const gameId = card.getAttribute('data-game');
      launchGame(gameId);
    });
  });

  try {
    DashboardLayoutUI.init();
    HomeScreen.init();
  } catch (err) {
    console.warn('Dashboard düzen modu kurulum uyarısı:', err);
  }

  const exitGameBtn = document.getElementById('exit-game-btn');
  if (exitGameBtn) {
    exitGameBtn.addEventListener('click', closeGame);
  }

  if (window.lucide) window.lucide.createIcons();
});
