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

  // Oyunu belirli kelimelerle çalıştırma: launchGame(id, { scope: { words, all?, skillOf? } }). Oyun kapanınca kalkar.
  //  words: oyunun soracağı kelimeler (filtreler ve günlük hedef uygulanmaz) · all: şık ve kayıt için geniş havuz
  //  skillOf(word, skill): doğru cevabın becerisini değiştirir. Kapsam açıkken eş anlamlı modu geçici olarak kapalıdır.
  scope: null,
  setScope(scope) {
    const had = !!this.scope;
    this.scope = scope || null;
    if (this.scope) SynonymMode.on = false; else if (had) SynonymMode.load();
  },

  // Aktif filtreleri (özel liste ve/veya zorlu liste) uygulanmış kelime havuzu.
  // Hiçbir filtre yoksa tüm geçerli kelimeler döner.
  getWords() {
    if (this.scope) return this.scope.words;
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
    if (this.scope && this.scope.all) return this.scope.all;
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
    if (this.scope && this.scope.all) return this.scope.all;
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
    if (this.scope && this.scope.skillOf) skill = this.scope.skillOf(word, skill);
    WordProgress.record(word, true, gameType, skill);
    if (word.wrongCount > 0) {
      const s = WordProgress.skillFor(gameType, skill);
      const p = WordProgress.get(word);
      if (WordProgress.SKILL_CAP[s] > 0 && s !== 'card' && s !== 'again' && p && p.streak >= 2) {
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

  // "Listeden çıkar"ın geri alınması: yalnızca liste kaydı döner, ilerleme zaten değişmemişti
  relistHardWord(word, count) {
    const target = this.getDistractorPool().find(w => String(w.id) === String(word.id));
    if (!target || this.isDifficultWord(target)) return false;
    target.wrongCount = Math.max(1, Number(count) || 1);
    this.notifyUpdate();
    if (AuthStore && AuthStore.user && AuthStore.user.id) AuthStore.syncWrongWord(target.en, 'add');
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
//      guess → ilerletmez · self (iki şıklı soru) → 1
//      card / again (kart gösterildi) → yalnızca Yeni → Tanıdık; doğru, yanlış ve seri sayılmaz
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
  WINDOW: 25,
  // Oyunun kelime seçerken kullanacağı seviye; anahtar kapalıysa ya da kelimeyi kullanıcı seçtiyse 0
  working() {
    if (WordStore.useOnlyStudyList || WordStore.useOnlyDifficult || WordStore.scope || (this.level && !this.on)) return 0;
    return this.reached();
  },

  // Kullanıcının seviyesi: ölçüldüyse o; ölçülmediyse ilk 100 kelimede 1, sonra görülen kelimelerin orta seviyesi (0 = söylenemez)
  reached() {
    if (this.level) return this.level;
    if (WordProgress.map.size < this.NEWCOMER) return 1;
    const n = [0, 0, 0, 0, 0, 0];
    let all = 0;
    WordStore.getAllWords().forEach(w => { const p = WordProgress.get(w); if (p && p.seen) { n[Number(w.ydsLevel) || 1]++; all++; } });
    if (all < this.NEWCOMER) return 0;
    let k = 1;
    for (let sum = n[1]; sum < all / 2; sum += n[++k]);
    return k;
  },

  // Başlangıç düzeyi: oyunlar önce öğretilmiş kelimeleri sorar
  beginner() { const L = this.working(); return L === 1 || L === 2; },

  // Desteğin kademesi: 1 = ilk 100 kelime (tek kelime sorulur), 2 = seviye 1-2 (cümle, Türkçesi yanında), 3 = destek yok
  rung() {
    const L = this.reached();
    return !L || L > 2 ? 3 : L === 1 && WordProgress.map.size < this.NEWCOMER ? 1 : 2;
  },

  // 1. seviyede üst seviyenin payı sıfırdan başlar, seviye bittikçe %30'a çıkar
  mix(L) {
    if (L !== 1) return this.MIX;
    let all = 0, seen = 0;
    WordStore.getAllWords().forEach(w => { if ((Number(w.ydsLevel) || 1) !== 1) return; all++; const p = WordProgress.get(w); if (p && p.seen) seen++; });
    const up = all ? 0.3 * seen / all : 0;
    return { 0: 1 - up, 1: up };
  },
  newcomer() { return !this.level && !WordStore.useOnlyStudyList && !WordStore.useOnlyDifficult && WordProgress.map.size < this.NEWCOMER; },

  render() {
    const box = document.getElementById('level-focus-box'), t = document.getElementById('level-focus-toggle'), b = document.getElementById('level-focus-badge');
    if (box) box.classList.toggle('hidden', !this.level);
    if (t) t.checked = this.on;
    if (b) b.textContent = `Seviye ${this.level || 1}`;
  },

  // Karışık listeyi seviyeye göre yeniden dizer. Yakın üç seviye MIX oranında çekilir; onlar bitince diğerleri en yakından başlar.
  arrange(list) {
    const L = this.working();
    if (!L) return list;
    // Seviye içinde de kolaydan zora; WINDOW kadar oynama her turun aynı olmasını önler
    const at = new Map(list.map(w => [w, (w.ease == null ? 1e6 : w.ease) + Math.random() * this.WINDOW]));
    const by = [1, 2, 3, 4, 5].map(n => list.filter(w => (Number(w.ydsLevel) || 1) === n).sort((a, b) => at.get(a) - at.get(b)));
    const mix = this.mix(L), near = Object.keys(mix).map(d => ({ words: by[L + Number(d) - 1] || [], share: mix[d], i: 0 }));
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

  limited() { return this.goal > 0 && !WordStore.scope && !WordStore.useOnlyStudyList && !WordStore.useOnlyDifficult; },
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
  // İstatistik'teki açıklamalar; aşama kuralları (SKILL_CAP, günde bir aşama) değişirse bunlar da değişmeli
  STAGE_NOTES: ['Henüz çalışmadınız', 'Tanıştınız, henüz pekişmedi', 'Anlamını doğru bildiniz', 'Cümle içinde doğru bildiniz', 'Başka bir gün cümlede yine bildiniz'],
  STAGE_COLORS: ['#475569', '#b45309', '#94a3b8', '#eab308', '#a855f7'],
  STAGE_ICONS: ['⚪', '🥉', '🥈', '🥇', '🏆'],
  INTERVALS: [0, 1, 3, 7, 21],          // gün (aşama başına)
  MAX_INTERVAL: 120,
  RELEARN_MS: 10 * 60 * 1000,           // yanlış → 10 dk sonra tekrar
  RECENT_MS: 30 * 60 * 1000,            // son 30 dk görülen, zamanı gelmedikçe tekrar sorulmaz
  NEW_PER_SESSION_RATIO: 0.4,           // oturumda yeni kelime payı (tekrarlar önce)
  BACKLOG_LIMIT: 50,                    // geciken tekrar bunu aşınca
  BACKLOG_NEW_RATIO: 0.1,               // yeni kelime payı buna iner
  KNOWN_DAYS: 30,                       // "Zaten biliyorum" denip soruda bilinen kelime bu kadar gün sorulmaz
  SKILL_CAP: { guess: 0, practice: 0, self: 1, card: 1, again: 1, recognition: 2, recall: 2, known: 2, context: 4 },
  GAME_SKILL: {
    'flashcards': 'card',              // kart ölçmez: "Sıradaki" = card, "Tekrar göster" = again
    'difficult-words': 'self',
    'multiple-choice': 'recognition',  // TR→EN sorularda oyun 'recall' gönderir
    'review-center': 'recognition',    // soru başına 'recognition' / 'recall' / 'context' (cümle)
    'matching': 'recognition',
    'fill-blanks': 'recall',           // cümle içinde ipucusuz soruda oyun 'context' gönderir
    'time-attack': 'recognition',      // Türkçe→İngilizce sorularda 'recall'
    'twin-bridge': 'self',             // iki şık: şans yüksek, en çok "Tanıdık"
    'lessons': 'recognition'           // cümle ve TR→EN sorularda 'recall'
  },

  TEACHES: ['flashcards', 'lessons', 'twin-bridge'],   // kelimeyi sormadan önce gösterenler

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

  // "Zaten biliyorum" yalnızca hiç görülmemiş kelimede sunulur (az önce öğretilen kelime "zaten biliniyor" sayılmasın)
  canClaim(word) { const p = this.get(word); return !(p && p.seen) && !isWordInHardList(word); },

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
    const claimed = correct && skill === 'known' && !p.stage && !p.wrong;   // yalnızca alıştırmada görülmüş kelime de sayılır
    if (first && !claimed) DailyGoal.add(now);      // ilk kez görülen kelime günlük hedefe sayılır; zaten bilinen yeni öğrenme değildir
    p.seen = Math.max(now, p.seen + 1);   // her kayıt öncekinden yeni olmalı (kuyruk ve çakışma buna bakar)
    let advanced = false;
    let dropped = false;

    if (skill === 'card' || skill === 'again') {
      // Kartta kimse sınanmaz: kelimeyle tanışılır, bilgiyi sorular ölçer. Aşama düşmez, seri artmaz.
      if (!p.stage) { p.stage = 1; p.advDay = this.today(now); p.interval = this.INTERVALS[1]; advanced = true; }
      // Sıradaki: en çok yarına kalır (uzun aralığı yalnızca soruda bilmek kazandırır). Tekrar göster: birazdan yine gelir.
      p.due = skill === 'again' ? now + this.RELEARN_MS : Math.max(p.due, now + 86400000);
    } else if (correct) {
      p.correct++;
      if (cap > 0) {
        p.streak++;
        const today = this.today(now);
        const canAdvance = p.stage < cap && (p.stage === 0 || p.advDay !== today);
        if (claimed) {
          p.stage = 2;
          p.advDay = today;
          p.interval = this.KNOWN_DAYS;
          advanced = true;
        } else if (canAdvance) {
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
    if (this._uid()) { this._stash(this._uid(), o => { o[k] = entry; }); StudyDays.add(this._uid(), now, first && !claimed, advanced && !first); }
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

    // Başlangıç düzeyinde soru soran oyun yeni kelimeyle başlamaz: önce görülmüşler (az önce öğrenilenler dahil), yetmezse yeniler
    const taught = !!gameType && !this.TEACHES.includes(gameType) && LevelFocus.beginner();
    const n = Math.min(limit, arr.length);
    const head = Math.min(size > 0 ? size : Math.min(limit, 50), n);
    const filtered = WordStore.useOnlyStudyList || WordStore.useOnlyDifficult || WordStore.scope;
    const ratio = !filtered && due.length > this.BACKLOG_LIMIT ? this.BACKLOG_NEW_RATIO : this.NEW_PER_SESSION_RATIO;
    let allowed = taught ? 0 : DailyGoal.left();   // bu turda verilebilecek yeni (sınır yoksa Infinity)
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

  // Ortak kütüphane (kişisel değildir): çıkışta silinmez, sonraki girişte birkaç MB yeniden inmesin.
  // Özeti localStorage'dadır (istek depoyu beklemesin); istekle yalnızca o gider, sunucu aynısını bir daha göndermez.
  LIB: '@kutuphane',
  HASH: 'library_hash_v1',
  libraryHash() { try { return localStorage.getItem(this.HASH) || ''; } catch (e) { return ''; } },
  async library() {
    const out = await this._run('readonly', (tx, o) => { const r = tx.objectStore('kopya').get(this.LIB); r.onsuccess = () => { o.v = r.result; }; });
    return (out && out.v) || null;
  },
  async saveLibrary(hash, words) {
    const done = await this._run('readwrite', (tx) => { tx.objectStore('kopya').put({ hash, words }, this.LIB); });
    try { if (done) localStorage.setItem(this.HASH, hash); } catch (e) { /* yalnızca hız */ }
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
  // Yalnızca kelime ve cümle okunuşu. Ses efekti YOKTUR (kullanıcı kararı); geri eklemeyin.
  speak(text, lang = 'en-US') {
    if (!('speechSynthesis' in window)) {
      showToast('Tarayıcınız sesli okumayı desteklemiyor.', 'warning');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.9;

    // Önce istenen aksan (Amerikan), yoksa İngiliz, o da yoksa bulunan ilk İngilizce ses. Android "en_US" yazabilir.
    const voices = window.speechSynthesis.getVoices();
    const accent = (code) => voices.find(v => String(v.lang).replace('_', '-').startsWith(code));
    const englishVoice = accent(lang) || accent('en-GB') || accent('en');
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

// 4. Toast Bildirim Sistemi: aynı anda TEK bildirim, hep üstte (oyunda üst çubuğun altında), dokunmayı geçirir.
const TOAST_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 2.500 20h19zM12 10v4M12 17.200v.1"/></svg>';
let toastTimer = null;
// undo: verilirse bildirimde "Geri al" düğmesi çıkar ve bildirim 6 sn durur
function showToast(message, type = 'info', undo = null) {
  const box = document.getElementById('toast-container');
  if (!box) return;
  // Açık pencere (<dialog>) sayfanın üstündeki katmandadır: bildirim onun içinde durur, yoksa perdenin altında kalır
  const host = document.querySelector('dialog[open]') || document.body;
  if (box.parentNode !== host) host.appendChild(box);
  const text = String(message);
  let toast = box.firstElementChild;
  if (undo || !toast || toast.querySelector('button') || toast.dataset.msg !== text || toast.dataset.type !== type) {
    box.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.dataset.msg = text;
    toast.dataset.type = type;
    toast.innerHTML = `${type === 'error' || type === 'warning' ? TOAST_ICON : ''}<span>${escapeHtml(text)}</span>`;
    if (undo) {
      const uid = WordProgress._uid(), b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Geri al';
      b.addEventListener('click', (e) => { e.stopPropagation(); toast.remove(); if (WordProgress._uid() === uid) undo(); });
      toast.append(b);
    }
    box.replaceChildren(toast);
  }
  requestAnimationFrame(() => placeToast(box));   // ekran bu çağrıdan sonra çizilmiş olabilir
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.replaceChildren(), undo ? 6000 : Math.min(6000, Math.max(2500, 1500 + text.length * 55)));
}

// Oyunda üst çubuğun hemen altına; başka her yerde CSS'teki üst boşluk geçerli
function placeToast(box) {
  const play = document.querySelector('#game-play-view:not(.hidden)');
  const bar = play && (play.querySelector('.wk-top, .mq-top') || play.firstElementChild);
  box.style.top = bar ? `${Math.max(8, Math.round(bar.getBoundingClientRect().bottom) + 8)}px` : '';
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
// "-e rağmen" gibi ekler satır sonunda "-" / "e" diye bölünmesin: çizgiden sonra görünmez birleştirici (U+2060).
// Yalnızca EKRANA basarken kullanılır; veriye, data-* alanına ya da form kutusuna yazılmaz.
const keepSuffix = (s) => String(s == null ? '' : s).replace(/(^|[\s(\/])-(?=[a-zçğıöşü])/g, '$1-\u2060');
const trHtml = (s) => escapeHtml(keepSuffix(s));


// 5. ANA EKRAN (HomeScreen): beş bölüm, ana menü, sıradaki iş, kelime listesi
// Bölümler: bugun / oyunlar / kelimeler / istatistik / ben. Bugün'de tek ana düğme durur; neyi açacağını durum belirler.
const HomeScreen = {
  PAGES: ['bugun', 'oyunlar', 'kelimeler', 'istatistik', 'ben'],
  page: 'bugun',
  list: 'hepsi',
  query: '',

  el(id) { return document.getElementById(id); },
  num(n) { return Number(n).toLocaleString('tr-TR'); },

  init() {
    document.querySelectorAll('#app-nav button').forEach(b => b.addEventListener('click', () => this.go(b.dataset.page)));
    const on = (id, fn, type = 'click') => { const e = this.el(id); if (e) e.addEventListener(type, fn); };
    on('hs-start', () => { if (this.startGame) launchGame(this.startGame, this.startOpts); else this.openPool(); });
    on('hs-cards', () => launchGame('flashcards'));
    on('hs-quick', () => launchGame('time-attack'));
    on('hs-lesson', () => launchGame('step-by-step-lessons', { lesson: true }));
    on('hs-review', () => launchGame('review-center'));
    on('hs-find-level', () => launchGame('level-test'));
    on('level-test-btn', () => launchGame('level-test'));
    on('nav-difficult-btn', () => launchGame('difficult-words'));
    on('hs-pool', () => this.openPool());
    on('hs-pool-note', () => this.openPool());
    on('pool-sheet-close', () => this.closePool());
    on('pool-sheet', (e) => { if (e.target.id === 'pool-sheet') this.closePool(); });   // perdeye dokunma
    on('hs-goal', (e) => { DailyGoal.set(Number(e.target.value)); this.render(); }, 'change');
    Dictionary.init();
    if (window.lucide) window.lucide.createIcons();
    const st = history.state;
    this.show(st && this.PAGES.includes(st.sayfa) ? st.sayfa : 'bugun');
    if (st && st.pencere) BackButton.sheetClosed();   // sayfa pencere açıkken yenilendiyse kaydı geri al
  },

  // Menüden geçiş. Bugün dışındaki bölümler için geçmişte tek kayıt durur: telefonun geri tuşu önce Bugün'e döner.
  go(page) {
    if (!this.PAGES.includes(page)) return;
    const there = !!(history.state && history.state.sayfa);
    if (page !== 'bugun') { if (there) history.replaceState({ sayfa: page }, ''); else history.pushState({ sayfa: page }, ''); }
    else if (there && !BackButton.own) { BackButton.own = true; history.back(); }
    const again = page === 'kelimeler' && this.page === page;
    this.show(page);
    if (page !== 'kelimeler' || again) window.scrollTo(0, 0);   // Sözlük kaldığı yerden açılır; menüsüne yeniden dokunmak başa döndürür
  },

  show(page) {
    if (!this.PAGES.includes(page)) page = 'bugun';   // kapatılmış ek bölüm (ör. YDS) geçmişte kalmış olabilir
    if (page !== 'kelimeler') Dictionary.leave();
    this.page = page;
    this.closePool();
    if (page !== 'oyunlar' && DashboardLayoutUI.editing) DashboardLayoutUI.toggleEditing();
    document.querySelectorAll('.hs-page').forEach(p => { p.hidden = p.dataset.page !== page; });
    document.querySelectorAll('#app-nav button').forEach(b => {
      if (b.dataset.page === page) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (page === 'kelimeler') Dictionary.enter();
    this.render();
  },

  showList(list) {
    this.list = list;
    Dictionary.restart();
    this.render();
  },

  openPool() {
    const d = this.el('pool-sheet');
    if (d) Sheet.open(d);
  },
  closePool() {
    ['pool-sheet', 'word-sheet'].forEach(id => { const d = this.el(id); if (d && d.open) d.close(); });
  },

  openWord(en) { Dictionary.open(en); },

  // "Hata bildir": hazır nedenler, serbest metin yok. Kelimeyi değiştirmez; bildirim yönetim panelinde listelenir.
  askReport() {
    const box = this.el('word-report'), rows = [['anlam', 'Anlamı yanlış'], ['cumle', 'Örnek cümlesi yanlış'], ['yazim', 'Yazımı yanlış']];
    box.innerHTML = `<h3 tabindex="-1">Hata nerede?</h3>${rows.filter(r => r[0] !== 'cumle' || this.sentOpen)
      .map(([k, t]) => `<button type="button" class="sh-second sh-wide" data-report="${k}">${t}</button>`).join('')}<p class="sh-rule" role="status"></p>`;
    TapGuard.arm(box);
    box.querySelector('h3').focus({ preventScroll: true });
    box.scrollIntoView({ block: 'end' });
  },

  async sendReport(reason) {
    const box = this.el('word-report'), word = this.wordOpen, note = box.querySelector('[role="status"]'), btns = [...box.querySelectorAll('button')];
    if (!note || btns.some(b => b.disabled)) return;
    btns.forEach(b => { b.disabled = true; });
    note.textContent = 'Gönderiliyor…';
    let error = 'Gönderilemedi. İnternete bağlanınca yeniden deneyebilirsiniz.';
    try {
      const r = await apiFetch('/api/words', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'report', word, reason, sentence_no: this.sentOpen ? this.sentOpen.no : null }) });
      const j = await r.json().catch(() => ({}));
      error = r.ok && j.success ? '' : r.status < 500 && j.error || error;
    } catch (e) { /* bağlantı yok: hata yazısı kalır */ }
    if (!note.isConnected) return;               // bu arada kart kapandı ya da başka kelime açıldı
    btns.forEach(b => { if (error) b.disabled = false; else b.remove(); });
    if (!error) box.querySelector('h3').remove();
    note.textContent = error || 'Teşekkür ederiz, bildiriminiz ulaştı.';
  },

  poolText() {
    const s = WordStore.useOnlyStudyList, h = WordStore.useOnlyDifficult;
    const base = s && h ? 'Favorilerim ve zorlu kelimeler' : s ? 'Favorilerim' : h ? 'Zorlu kelimeler' : 'Bütün kelimelerim';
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
      : WordStore.useOnlyStudyList || WordStore.useOnlyDifficult ? 'Bu seçimde hiç kelime yok. Sözlük bölümünde yıldıza basarak favori ekleyebilirsiniz.'
      : all.length ? 'Eş anlamlısı kayıtlı kelime yok; oyunlar Türkçe anlamı sorar.' : '');
    DailyGoal.render();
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
    const doneTitle = seen < 10 ? 'İlk kelimelerinizle tanıştınız' : seen === DailyGoal.count() ? `İlk ${this.num(seen)} kelimeniz tamam` : 'Bekleyen tekrarınız yok';
    // Seviyesi ölçülmemiş yeni kullanıcıya "Seviyemi bul", ilk ders bitene kadar ikinci iş olarak durur
    const findLevel = lesson && !LevelFocus.level && seen < LevelFocus.NEWCOMER && !!user && !StepByStepLessonsGame.anyFinished(user.id);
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
        if (findLevel) { nextTitle = 'İsterseniz önce'; next = ['hs-find-level']; }
      } else { sub = 'Kartı çevirin, anlamına bakın.'; go = 'Kartlarla başla'; start = 'flashcards'; }
    } else if (due) {
      const many = due > WordProgress.BACKLOG_LIMIT;
      title = many ? 'Tekrar zamanı geldi' : `<span class="hs-num">${this.num(due)} kelime</span> tekrar bekliyor`;
      sub = many ? 'Kısa turlarla ilerleyebilirsiniz, hepsini bugün bitirmeniz gerekmiyor.' : due > 20 ? 'Kısa bir turla başlamanız yeterli, gerisi sizi bekler.' : 'Şimdi tekrar ederseniz unutmazsınız.';
      go = 'Tekrara başla'; start = 'review-center';
      nextTitle = 'Tekrardan sonra'; next = ['hs-lesson', 'hs-cards'];
    } else if (!goalDone && pool.fresh) {
      title = doneTitle; sub = seen === DailyGoal.count() ? 'Zamanı gelince tekrar karşınıza çıkacaklar.' : 'Sırada yeni kelimeler var.';
      go = lesson ? 'Sıradaki derse başla' : 'Yeni kelime öğren'; start = lesson ? 'step-by-step-lessons' : 'flashcards';
      nextTitle = 'Ya da'; next = lesson ? ['hs-cards', 'hs-quick'] : ['hs-quick'];
    } else {
      title = doneTitle; sub = goalDone ? 'Bugünkü yeni kelime hedefiniz de tamam.' : 'Dilerseniz yine de çalışabilirsiniz.';
      go = 'Yine de çalış'; start = 'review-center';
      nextTitle = 'Ya da'; next = ['hs-lesson', 'hs-quick'];
    }
    if (!lesson) next = next.filter(id => id !== 'hs-lesson');
    if (seen < 20) next = next.filter(id => id !== 'hs-quick');      // ilk günde süre baskısı önerilmez
    if (findLevel && words.length && !next.includes('hs-find-level')) {      // liste uzamasın: en çok iki satır
      next = [...next.slice(0, 1), 'hs-find-level'];
      nextTitle = half || !nextTitle ? 'Ya da' : nextTitle;
    }
    this.startGame = start;
    this.startOpts = start !== 'step-by-step-lessons' ? undefined : half ? { resume: true } : { lesson: true };
    const at = LevelFocus.reached();   // bir kez: bütün listeyi dolaşır, kelime başına sorulursa ekran donar
    this.renderFan(half ? half.words.map(id => half.byId.get(id)) : start === 'review-center' ? words.filter(w => WordProgress.isDue(WordProgress.get(w))) : start === 'step-by-step-lessons' ? words.filter(w => !WordProgress.get(w) && (!at || w.ydsLevel === at)) : words);
    this.el('hs-review-sub').textContent = `${WordProgress.dueText(due)} kelime bekliyor`;
    this.el('hs-title').innerHTML = title;
    this.el('hs-sub').textContent = sub;
    this.el('hs-start').textContent = go;
    this.el('hs-next').hidden = !next.length;
    this.el('hs-next-title').textContent = nextTitle;
    ['hs-review', 'hs-lesson', 'hs-cards', 'hs-quick', 'hs-find-level'].forEach(id => { this.el(id).hidden = !next.includes(id); });
    this.el('hs-lesson-tail').textContent = whole ? ', sıradaki 10 kelime' : ', sıradaki ders';
    const n = DailyGoal.count();
    this.el('hs-cards-sub').textContent = !DailyGoal.limited() ? (filtered ? 'Çevirin, anlamına bakın' : `Bugün ${n} yeni kelime`)
      : n >= DailyGoal.goal ? 'Bugünkü yeni kelime hedefi tamam' : n ? `Bugün ${n} / ${DailyGoal.goal} yeni kelime` : `Bugünkü hedef ${DailyGoal.goal} yeni kelime`;
    const showGoal = DailyGoal.limited() && !filtered && !!words.length;
    this.el('hs-day').hidden = !showGoal;
    if (showGoal) {
      this.el('hs-day-n').textContent = `${n} / ${DailyGoal.goal}`;
      this.el('hs-day-bar').style.width = `${Math.min(100, Math.round(n / DailyGoal.goal * 100))}%`;
    }
    // Kelime havuzu düğmesi: ilk kez girende yalnızca bir seçim açıksa görünür
    this.el('hs-pool-note').hidden = !seen && !filtered;
    this.el('hs-pool-note-text').textContent = this.poolText();
  },

  // Ana işin kelimelerinden üç küçük kart (süs değil, gerçek kelimeler; kısa olanlar seçilir, kart rengi seviyedendir)
  renderFan(list) {
    const at = (w) => (w.ease == null ? 1e6 : w.ease), three = uniqueWords(list.filter(w => String(w.en || '').length <= 8)).sort((a, b) => at(a) - at(b)).slice(0, 3);
    const box = this.el('hs-fan');
    box.hidden = three.length < 3;
    box.innerHTML = box.hidden ? '' : three.map(w => `<span class="kr" data-level="${Number(w.ydsLevel) || 2}" lang="en">${escapeHtml(w.en)}</span>`).join('');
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
      this.el('hs-stages').innerHTML = sum.stages.map((n, i) => `<li><span><b>${WordProgress.STAGE_NAMES[i]}</b><small>${WordProgress.STAGE_NOTES[i]}</small></span> <strong>${this.num(n)}</strong></li>`).join('');
      this.el('hs-week').innerHTML = this.weekHtml(WordProgress.week(uniqueWords(WordStore.getWords())), 'Tekrar sayıları');
    }
  },

  renderMe() {
    this.el('hs-level').textContent = LevelFocus.level ? `Seviyem: ${LevelFocus.level}` : 'Seviyem: henüz ölçülmedi';
    this.el('hs-level-sub').textContent = LevelFocus.level ? 'Seviyemi yeniden ölç' : 'Seviyemi bul';
    this.el('hs-goal').innerHTML = DailyGoal.OPTIONS.map(n => `<option value="${n}" ${n === DailyGoal.goal ? 'selected' : ''}>${n || 'Sınırsız'}</option>`).join('');
  },

  renderWords() { Dictionary.render(); }
};

// 5b. SÖZLÜK (Dictionary, .sz-*): "Harf Rafı". Yalnızca gösterir; hiçbir ilerleme YAZMAZ.
//  * Görünüm (view): 'harf' (seçili harfin bütün kelimeleri, iki harfli sıra) / 'liste' (Favoriler, Zorlu: tek liste, raf harfe götürür) /
//    'ara' (sonuçlar) / 'yakin' (yazımı benzeyenler) / 'son' (son bakılanlar) / 'bos'.
//  * Liste parçalar hâlinde durur: çizilmemiş parçanın yalnızca tahmini boyu vardır, ekrana yaklaşınca çizilir (fill). "Daha fazla" düğmesi yok.
//  * Üst kısım (#sz-head) yapışkandır ve yalnızca kaydırmayla birlikte kayar; boyu hiç değişmez, bu yüzden eşikte titreme olmaz.
//  * Cihazda: sozluk_v1_<uid> = {h: harf, w: en üstteki kelime, y: kaç piksel kaydığı, o: üst kısım açık mı, son: [son bakılanlar]}
const Dictionary = {
  KEY: 'sozluk_v1_',
  STEP: 24,      // parça başına kelime
  NEAR: 1200,    // ekranın bu kadar piksel ötesi önceden çizilir
  RECENT: 10,
  DEEP: 12,      // kelimeden kelimeye geçişte geri dönülebilen en çok adım
  WAIT: 120,     // yazarken bekleme (ms)
  STAR: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.200l2.700 5.500 6.100.900-4.400 4.300 1 6-5.400-2.800-5.400 2.800 1-6L3.200 9.600l6.100-.900z"/></svg>',
  SAY: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 010 6"/></svg>',
  src: null, count: 0, buckets: new Map(), sorted: new Map(), letters: [], names: null, index: null,
  uid: null, letter: 'A', recent: [], places: {},
  view: '', words: [], parts: [], key: '', q: '',
  searching: false, hold: false, pin: '', pinY: 0, back0: false, waiting: false,
  trail: [], word: null, sent: null,

  el(id) { return document.getElementById(id); },
  order: new Intl.Collator('en'),
  sort(list) { return list.slice().sort((a, b) => this.order.compare(a.en, b.en)); },
  easy(a, b) { return (a.ydsLevel - b.ydsLevel) || ((a.ease ?? 1e6) - (b.ease ?? 1e6)) || (a.en < b.en ? -1 : 1); },

  init() {
    const on = (id, fn, type = 'click', o) => { const e = this.el(id); if (e) e.addEventListener(type, fn, o); };
    document.querySelectorAll('.sz-pick').forEach(b => b.addEventListener('click', () => HomeScreen.showList(HomeScreen.list === b.dataset.list ? 'hepsi' : b.dataset.list)));
    on('sz-rail', (e) => { const b = e.target.closest('button'); if (b) this.pickLetter(b.dataset.k); });
    on('sz-pairs', (e) => { const b = e.target.closest('button'); if (b) this.pickPair(b.dataset.k); });
    ['sz-rail', 'sz-pairs'].forEach(id => {
      on(id, (e) => this.arrows(e), 'keydown');
      on(id, (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); this.el(id).scrollLeft += e.deltaY; } }, 'wheel', { passive: false });   // fareyle yana kaydırma
    });
    let wait = null;
    on('filter-words-input', (e) => {
      const v = e.target.value;
      this.el('sz-clear').hidden = false;
      clearTimeout(wait);
      wait = setTimeout(() => this.search(v), v.trim() ? this.WAIT : 0);
    }, 'input');
    on('filter-words-input', () => this.startSearch(), 'focus');
    on('filter-words-input', () => { if (this.view !== 'son' && !HomeScreen.query.trim() && !this.hold) { this.searching = false; this.el('sz-clear').hidden = true; } }, 'blur');
    on('filter-words-input', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter') e.target.blur();      // telefon klavyesi kapanır, sonuçlar açılır
      if (e.key === 'Escape') { e.preventDefault(); e.target.blur(); this.endSearch(); }
    }, 'keydown');
    on('sz-clear', () => { clearTimeout(wait); this.endSearch(); });
    on('sz-mini', () => {
      this.hold = true;                            // arama kapanınca listede kaldığı yere dönülsün
      this.home();
      this.el('filter-words-input').focus({ preventScroll: true });
      TapGuard.arm(this.el('sz-head'));
    });
    on('words-list', (e) => {
      const btn = e.target.closest('button[data-do]'), row = btn && btn.closest('[data-i]');
      if (!row) return;
      const w = this.words[Number(row.dataset.i)];
      if (btn.dataset.do === 'dinle') AudioService.speak(w.en);
      else if (btn.dataset.do === 'ac') this.open(w);
      else toggleStudyListHandler(w.en);
    });
    on('sz-note', (e) => { if (e.target.closest('button')) HomeScreen.showList('hepsi'); });
    // Kelime sayfası
    const d = this.el('word-sheet');
    if (d) {
      d.addEventListener('click', (e) => this.pageClick(e));
      d.addEventListener('cancel', (e) => { if (this.trail.length) { e.preventDefault(); this.up(); } });
      d.addEventListener('close', () => this.closed());
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && d.open && !e.repeat) { e.preventDefault(); this.up(); } });
    }
    // Kaydırma: ekran karesi başına en çok bir kez
    let busy = false;
    const later = () => { if (busy || !this.visible()) return; busy = true; requestAnimationFrame(() => { busy = false; this.tick(); }); };
    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', () => { if (this.visible() && this.view) { this.measure(); later(); } });
    ['wheel', 'touchmove'].forEach(t => window.addEventListener(t, () => { this.pin = ''; if (this.view !== 'son' && !HomeScreen.query) this.hold = false; }, { passive: true }));
    window.addEventListener('pagehide', () => this.save());
  },

  visible() { return HomeScreen.page === 'kelimeler' && !document.body.classList.contains('in-game') && !!this.el('sz') && !this.el('sz').hidden; },

  // --- Hesaba özel yer ve son bakılanlar -------------------------------------
  load() {
    const uid = AuthStore.user ? AuthStore.user.id : null;
    if (uid === this.uid) return;
    this.uid = uid;
    let o = {};
    try { o = JSON.parse(localStorage.getItem(this.KEY + uid) || '{}') || {}; } catch (e) { /* yoksay */ }
    this.letter = typeof o.h === 'string' && o.h ? o.h : 'A';
    this.places = { hepsi: typeof o.w === 'string' ? { w: o.w, y: Number(o.y) || 0, o: !!o.o } : null };
    this.recent = Array.isArray(o.son) ? o.son.filter(x => typeof x === 'string').slice(0, this.RECENT) : [];
  },
  save() {
    clearTimeout(this._save); this._save = 0;
    if (!this.uid || !AuthStore.user || AuthStore.user.id !== this.uid) return;
    const p = this.places.hepsi || {};
    try { localStorage.setItem(this.KEY + this.uid, JSON.stringify({ h: this.letter, w: p.w, y: p.y, o: p.o ? 1 : 0, son: this.recent })); } catch (e) { /* depolama dolu/kapalı */ }
  },
  saveSoon() { if (!this._save) this._save = setTimeout(() => this.save(), 400); },

  // Çıkışta: sonraki kullanıcı temiz bölümle başlar
  reset() {
    clearTimeout(this._save); this._save = 0;
    HomeScreen.query = ''; HomeScreen.list = 'hepsi';
    Object.assign(this, { uid: null, letter: 'A', recent: [], places: {}, view: '', key: '', words: [], parts: [], src: null, searching: false, hold: false, trail: [], word: null });
    const box = this.el('filter-words-input'), list = this.el('words-list');
    if (box) box.value = '';
    if (list) list.innerHTML = '';
  },

  enter() { this.load(); document.body.classList.add('sozluk'); this.waiting = true; if (this.view) this.render(); },
  leave() {
    if (HomeScreen.page === 'kelimeler' && this._save) this.save();
    document.body.classList.remove('sozluk');
    if (this.view === 'son' || (this.searching && !HomeScreen.query.trim())) { this.searching = this.hold = false; this.key = ''; }
  },
  // Liste (Hepsi / Favoriler / Zorlu) değişti: yeni liste baştan açılır, bütün kelimelere dönünce kalınan yere gidilir
  restart() { if (!HomeScreen.query.trim()) this.searching = this.hold = false; this.places.secilen = this.places.zorlu = null; this.key = ''; this.waiting = true; TapGuard.arm(this.el('sz-sheet')); },

  // --- Kelimelerin hazırlanması ----------------------------------------------
  // İlk harf yalnızca gruplanır; bir harfin kelimeleri ilk açıldığında sıralanır (11 bin kelimede açılış beklemesin)
  build() {
    this.src = WordStore.words; this.count = this.src.length;
    this.buckets = new Map(); this.sorted = new Map(); this.names = this.index = null;
    this.src.forEach(w => { const k = this.letterOf(w.en); if (this.buckets.has(k)) this.buckets.get(k).push(w); else this.buckets.set(k, [w]); });
    this.letters = [...this.buckets.keys()].sort((a, b) => (a === '#') - (b === '#') || (a < b ? -1 : 1));
  },
  letterOf(en) { const c = foldTr(String(en).trim().slice(0, 2))[0] || ''; return c >= 'a' && c <= 'z' ? c.toUpperCase() : '#'; },
  pairOf(en) { const f = foldTr(String(en).trim().slice(0, 4)); return this.letterOf(en) === '#' ? '' : /[a-z]/.test(f[1] || '') ? f.slice(0, 2) : f[0]; },
  of(letter) {
    if (!this.sorted.has(letter)) this.sorted.set(letter, this.sort(this.buckets.get(letter) || []));
    return this.sorted.get(letter);
  },
  named(en) {
    if (!this.names) { this.names = new Map(); this.src.forEach(w => { const k = normEn(w.en); if (!this.names.has(k)) this.names.set(k, w); }); }
    return this.names.get(normEn(en)) || null;
  },
  fav() { return WordStore.words.filter(w => WordStore.isInStudyList(w.en)); },
  hard() { return WordStore.words.filter(w => WordStore.isDifficultWord(w)); },

  // --- Çizim -------------------------------------------------------------------
  // Sık çağrılır (yıldız, arka plandaki tazeleme…): görünen liste aynıysa yalnızca yıldız ve aşamalar güncellenir, ekran yerinden oynamaz.
  render() {
    const sz = this.el('sz');
    if (!sz || HomeScreen.page !== 'kelimeler') return;
    this.load();
    document.querySelectorAll('.sz-pick').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.list === HomeScreen.list)));
    const has = WordStore.words.length > 0;
    sz.classList.toggle('bos', !has);
    const fresh = this.src !== WordStore.words || this.count !== WordStore.words.length;
    if (fresh) this.build();
    if (!has) { this.view = this.key = ''; this.words = []; this.parts = []; this.el('words-list').innerHTML = ''; this.el('sz-head').style.marginTop = ''; this.waiting = true; return; }
    if (!this.buckets.has(this.letter)) { this.letter = this.letters[0]; this.places.hepsi = null; }

    const list = HomeScreen.list, q = HomeScreen.query.trim(), key = [list, q ? 'q:' + q : this.searching && this.recent.length ? 'son' : 'h:' + this.letter].join('|');
    if (key === this.key && !fresh && (list === 'hepsi' || q)) { this.sync(); this.arrive(); return; }
    const next = this.contents(list, q);
    const same = key === this.key && next.view === this.view && next.words.length === this.words.length
      && next.words.every((w, i) => { const o = this.words[i]; return w === o || (w.en === o.en && w.tr === o.tr); });
    if (same) { this.words = next.words; this.sync(); this.arrive(); return; }
    // Aynı liste değiştiyse (tazeleme, favoriden çıkarma) kullanıcı baktığı yerde kalır
    const stay = key === this.key && !this.waiting && this.visible() ? this.here() : null;
    const at = document.activeElement && this.el('words-list').contains(document.activeElement) ? document.activeElement : null;
    const focus = at && { act: at.dataset.do, i: Number(at.closest('[data-i]').dataset.i), en: at.closest('[data-i]').dataset.en };
    this.key = key; this.view = next.view; this.words = next.words; this.q = next.view === 'ara' ? q : '';
    this.draw(next);
    if (stay) this.goTo(stay);
    else this.arrive(true);
    if (focus) {
      const rows = [...document.querySelectorAll('#words-list [data-i]')];
      const row = rows.find(r => r.dataset.en === focus.en) || rows.find(r => Number(r.dataset.i) === Math.min(focus.i, this.words.length - 1));
      if (row) row.querySelector(`[data-do="${focus.act}"]`).focus({ preventScroll: true });
    }
  },

  // Bölüme gelindi ya da yeni liste açıldı: kaldığı yere, yeni sonuçta başa
  arrive(fresh = false) {
    if (!this.waiting && !fresh) return;
    this.waiting = false;
    const browse = this.view === 'harf' || this.view === 'liste';
    this.goTo(browse ? this.places[HomeScreen.list] : null);
  },

  contents(list, q) {
    const pool = () => (list === 'secilen' ? this.fav() : list === 'zorlu' ? this.hard() : null);
    if (q) {
      const r = this.find(q, pool());
      if (r.length) return { view: 'ara', words: r };
      const near = list === 'hepsi' ? this.near(q) : [];
      if (near.length) return { view: 'yakin', words: near, note: 'Bunu mu aradınız?' };
      return { view: 'bos', words: [], note: 'Aradığınız kelime bulunamadı.', all: list !== 'hepsi' };
    }
    if (this.searching && this.recent.length) {
      const words = this.recent.map(x => this.named(x)).filter(Boolean);
      if (words.length) return { view: 'son', words, note: 'Son baktıklarınız' };
    }
    if (list === 'hepsi') return { view: 'harf', words: this.of(this.letter) };
    const words = this.sort(pool());
    return words.length ? { view: 'liste', words } : { view: 'bos', words, note: list === 'secilen' ? 'Henüz favoriniz yok. Yıldızına dokunduğunuz kelimeler burada toplanır.' : 'Zorlu kelimeniz yok. Zorlandığınız kelimeler burada toplanır.' };
  },

  draw({ view, words, note, all }) {
    const q = HomeScreen.query.trim(), browse = view === 'harf' || view === 'liste';
    const hint = this.el('sz-note');
    hint.hidden = !note;
    hint.innerHTML = note ? escapeHtml(note) + (all ? '<button type="button">Bütün kelimelerde ara</button>' : '') : '';
    hint.classList.toggle('soz', view === 'bos');
    this.el('nav-difficult-btn').hidden = !(HomeScreen.list === 'zorlu' && browse && words.length);
    this.el('sz').classList.toggle('arama', !browse);
    this.el('sz-clear').hidden = !(this.searching || q);
    this.el('sz-say').textContent = view === 'ara' ? `${HomeScreen.num(words.length)} sonuç` : view === 'bos' || view === 'yakin' ? note : '';

    // Grup: harfte ilk iki harf, Favoriler/Zorlu'da ilk harf, aramada yok
    const keyOf = view === 'harf' ? (w) => this.pairOf(w.en) : view === 'liste' ? (w) => this.letterOf(w.en) : () => '';
    this.parts = [];
    words.forEach((w, i) => {
      const k = keyOf(w), last = this.parts[this.parts.length - 1];
      if (last && last.key === k && i - last.from < this.STEP) last.to = i + 1; else this.parts.push({ key: k, from: i, to: i + 1, done: false });
    });
    const groups = [...new Set(this.parts.map(p => p.key))];
    this.buttons('sz-rail', view === 'liste' ? groups : browse ? this.letters : null, (k) => `${k === '#' ? 'Harfle başlamayanlar' : k + ' harfi'}`);
    const pairs = view === 'harf' && groups.some(Boolean) ? groups : [];
    this.el('sz-pairs').hidden = !pairs.length;
    this.buttons('sz-pairs', pairs, (k) => `${k} ile başlayanlar`);
    if (view === 'harf') this.select('sz-rail', this.letter);

    const box = this.el('words-list'), width = (box.clientWidth || 390) - 132, rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    // Favoriler ve Zorlu'da harf başlıkları: raftaki seçili harfle liste birlikte okunsun
    const first = (p, i) => view === 'liste' && (!i || this.parts[i - 1].key !== p.key) ? ` data-harf="${p.key}"` : '';
    box.innerHTML = this.parts.map((p, i) => `<ul${first(p, i)} style="height:${Math.round(this.guess(p, width, rem))}px"></ul>`).join('');
    this.parts.forEach((p, i) => { p.el = box.children[i]; });
    this.el('sz-head').style.marginTop = '';
    this.measure();
  },

  // Çizilmemiş parçanın boyu (yaklaşık): satır sayısı harf sayısından
  guess(p, width, rem) {
    let h = 0;
    for (let i = p.from; i < p.to; i++) {
      const w = this.words[i], lines = (n, px) => Math.max(1, Math.ceil((n * px) / width));
      h += 1.35 * rem + 1.6 * rem * lines(w.en.length, .62 * rem) + String(w.tr || '').split(';').reduce((s, x) => s + 1.38 * rem * lines(x.length, .5 * rem), 0);
    }
    return h;
  },

  // Üst kısmın boyu ve çekilince gizlenen bölümü (yazı boyu ve ekran değişince yenilenir)
  measure() {
    const head = this.el('sz-head'), browse = !this.el('sz').classList.contains('arama');
    this.lift = Math.max(0, browse ? this.el('sz-bar').offsetTop : this.el('sz-box').offsetTop - 8);
    this.tall = head.offsetHeight;
    const s = this.el('sz').style;
    s.setProperty('--ust', this.tall + 'px');
    s.setProperty('--cek', -this.lift + 'px');
  },

  row(w, i) {
    const stage = WordProgress.stageOf(w), name = escapeHtml(w.en), q = this.q;
    return `<li data-i="${i}" data-en="${name}"><button type="button" class="sz-word" data-do="ac" aria-haspopup="dialog"><b lang="en"${this.long(w.en)}>${q ? this.mark(w.en, q, 'u') : name}</b>${w.ipa ? ` <i>[${escapeHtml(w.ipa)}]</i>` : ''}${stage ? ` <em>${WordProgress.STAGE_NAMES[stage]}</em>` : ''}<span class="sz-tr">${this.senses(w.tr, q)}</span></button><button type="button" data-do="yildiz" aria-pressed="${WordStore.isInStudyList(w.en)}" aria-label="${name}: favorilerim">${this.STAR}</button><button type="button" data-do="dinle" aria-label="${name}: dinle">${this.SAY}</button></li>`;
  },

  // Uzun sözcük bölünmez, sığana kadar küçülür (CSS --n: en uzun sözcüğün harf sayısı)
  wide(en) { return Math.max(...String(en).split(/[\s-]+/).map(x => x.length)); },
  long(en) { const n = this.wide(en); return n > 10 ? ` style="--n:${n}"` : ''; },

  // Anlamların tamamı: ";" grupları numaralı satırlardır, tek grupsa numara yoktur. ";" yalnızca gözden gizlenir (metin verinin aynısıdır).
  senses(tr, q = '') {
    const full = String(tr == null ? '' : tr).trim(), rows = Meanings.cut(full, ';') || [full];
    return rows.length < 2 ? `<span class="sz-m">${this.mark(full, q, 'strong')}</span>`
      : rows.map((r, i) => `<span class="sz-m no">${this.mark(r, q, 'strong')}${i < rows.length - 1 ? '<i class="mn-x">; </i>' : ''}</span>`).join('');
  },

  // Aranan bölümü işaretler. Harfler foldTr ile karşılaştırılır; katlanınca boyu değişen harfler (İ, â, ayrı yazılmış işaretler) için
  // katlanmış metnin her harfinin asıl yeri tutulur. Önce sözcük başındaki eşleşmeler, yoksa ortadakiler.
  mark(text, q, tag) {
    const s = keepSuffix(text), find = q ? foldTr(q) : '';
    if (!find) return escapeHtml(s);
    let f = '', p = 0;
    const at = [];
    for (const c of s) { const x = c === '\u2060' ? '' : foldTr(c); for (let k = 0; k < x.length; k++) at.push(p); f += x; p += c.length; }
    at.push(s.length);
    const hits = [];
    for (let i = f.indexOf(find); i >= 0; i = f.indexOf(find, i + find.length)) hits.push(i);
    const starts = hits.filter(i => !i || !/[\p{L}\p{N}]/u.test(f[i - 1]));
    let out = '', from = 0;
    (starts.length ? starts : hits).forEach(i => { const a = at[i], b = at[i + find.length]; out += `${escapeHtml(s.slice(from, a))}<${tag}>${escapeHtml(s.slice(a, b))}</${tag}>`; from = b; });
    return out + escapeHtml(s.slice(from));
  },

  paint(p) {
    if (p.done) return;
    p.done = true;
    let html = '';
    for (let i = p.from; i < p.to; i++) html += this.row(this.words[i], i);
    p.el.innerHTML = html;
    p.el.style.height = '';
  },

  // Ekrana yakın parçalar çizilir. Tahmini boy gerçeğinden farklıysa ekrandaki satır yerinden oynamasın: tarayıcı kendisi düzeltir
  // (overflow-anchor), desteklemeyende burada düzeltilir.
  fill() {
    const vh = window.innerHeight, anchor = this.parts[this.partAt(this.line())], y0 = anchor && anchor.done ? anchor.el.getBoundingClientRect().top : null;
    for (let i = this.partAt(-this.NEAR); i < this.parts.length && this.parts[i].el.getBoundingClientRect().top < vh + this.NEAR; i++) this.paint(this.parts[i]);
    const d = y0 == null ? 0 : anchor.el.getBoundingClientRect().top - y0, head = this.el('sz-head');
    if (Math.abs(d) < .5) return;
    if (head.classList.contains('sabit')) head.style.marginTop = Math.max(0, parseFloat(head.style.marginTop) + d) + 'px';   // taşınmış üst kısım da birlikte kayar
    if (!(window.CSS && CSS.supports && CSS.supports('overflow-anchor', 'auto'))) window.scrollBy(0, d);
  },

  line() { return this.el('sz-head').getBoundingClientRect().bottom + 2; },
  partAt(y) {
    let a = 0, b = this.parts.length - 1;
    while (a < b) { const m = (a + b) >> 1; if (this.parts[m].el.getBoundingClientRect().bottom > y) b = m; else a = m + 1; }
    return Math.max(0, a);
  },

  // Üst kısım açık mı (başlık ve arama görünüyor mu)
  isOpen() { return this.el('sz-head').getBoundingClientRect().top > -this.lift / 2; },

  // En üstte görünen kelime
  here() {
    const p = this.parts[this.partAt(this.line())], line = this.line(), o = this.isOpen();
    if (!p || !p.done || (window.scrollY < 4 && o)) return null;
    const li = [...p.el.children].find(x => x.getBoundingClientRect().bottom > line) || p.el.lastElementChild;
    return li ? { w: li.dataset.en, y: Math.round(line - 2 - li.getBoundingClientRect().top), o } : null;
  },
  goTo(place) {
    let i = -1;
    if (place && place.w) {
      i = this.words.findIndex(w => w.en === place.w);
      if (i < 0) i = this.words.findIndex(w => this.order.compare(w.en, place.w) > 0);   // o kelime artık yoksa sırası gelen
    }
    if (i < 0) { this.home(); this.fill(); this.tick(); return; }
    this.jump(i, place.y || 0, !!place.o);
  },
  home() { this.pin = ''; this.el('sz-head').style.marginTop = ''; this.el('sz-head').classList.remove('sabit'); window.scrollTo(0, 0); },

  // i. kelimeyi üst kısmın hemen altına getirir. open: başlık ve arama görünür kalsın (düğmeler parmağın altından kaçmasın):
  // üst kısmın yeri o noktaya taşınır, aşağı kaydırınca oradan çekilir.
  jump(i, off = 0, open = this.isOpen(), whole = false) {
    const n = this.parts.findIndex(p => i < p.to), vh = window.innerHeight, head = this.el('sz-head');
    if (n < 0 || i < 0) return;
    head.style.marginTop = '';
    // Yakındakilerin tamamı önce çizilir: yer hesabı sonradan kaymasın
    for (const [step, far] of [[1, vh + this.NEAR], [-1, this.NEAR]]) for (let k = n, h = 0; this.parts[k] && h < far; k += step) { this.paint(this.parts[k]); if (k !== n || step > 0) h += this.parts[k].el.offsetHeight; }
    const top0 = this.el('sz').getBoundingClientRect().top + window.scrollY;
    const li = whole ? this.parts[n].el : this.parts[n].el.children[i - this.parts[n].from];   // whole: harf başlığı da görünsün
    const y = li.getBoundingClientRect().top + window.scrollY - (open ? this.tall : this.tall - this.lift) + off;
    window.scrollTo(0, Math.max(0, y));
    const now = Math.max(0, window.scrollY - top0);
    head.classList.toggle('sabit', open && now > 0);
    head.style.marginTop = open && now > 0 ? now + 'px' : '';
    this.pinY = window.scrollY;
    this.fill();
    this.tick();
  },

  // Taşınmış üst kısım açıkken yukarı kaydırılırsa yeri de yukarı gelir (görünüşü değişmez): sonra aşağı inince hemen çekilsin
  follow() {
    const head = this.el('sz-head');
    if (!head.classList.contains('sabit')) return;
    const y = Math.max(0, -this.el('sz').getBoundingClientRect().top);
    if (y >= parseFloat(head.style.marginTop)) return;
    head.style.marginTop = y ? y + 'px' : '';
    head.classList.toggle('sabit', y > 0);
  },

  // Kaydırma: yakın parçaları çiz, seçili harfi güncelle, yeri hatırla. Hiçbir şeyin boyunu değiştirmez.
  tick() {
    if (!this.visible() || !this.view) return;
    this.fill();
    this.follow();
    const head = this.el('sz-head'), top = head.getBoundingClientRect().top, up = this.el('sz').classList.contains('yukari');
    const now = up ? top < -this.lift + 16 : top <= -this.lift + 1;     // açılma ve kapanma eşiği ayrı
    if (now !== up) this.el('sz').classList.toggle('yukari', now);
    if (this.pin && Math.abs(window.scrollY - this.pinY) > 60) this.pin = '';
    if (this.view !== 'harf' && this.view !== 'liste') return;
    const p = this.parts[this.partAt(this.line() + 24)];     // yalnızca ucu görünen satır sayılmaz
    if (p) this.select(this.view === 'harf' ? 'sz-pairs' : 'sz-rail', this.pin || p.key);
    if (this.hold || this.waiting) return;
    this.places[HomeScreen.list] = this.here();
    if (HomeScreen.list === 'hepsi') this.saveSoon();
  },

  // Yıldız ve aşama adları (liste yeniden çizilmeden)
  sync() {
    this.parts.forEach(p => { if (p.done) [...p.el.children].forEach(li => {
      const w = this.words[Number(li.dataset.i)], star = li.querySelector('[data-do="yildiz"]'), em = li.querySelector('em'), stage = WordProgress.stageOf(w);
      const on = String(WordStore.isInStudyList(w.en)), name = stage ? WordProgress.STAGE_NAMES[stage] : '';
      if (star.getAttribute('aria-pressed') !== on) star.setAttribute('aria-pressed', on);
      if ((em ? em.textContent : '') === name) return;
      if (em) em.remove();
      if (name) li.querySelector('.sz-tr').insertAdjacentHTML('beforebegin', ` <em>${name}</em>`);
    }); });
  },

  // --- Raf ve iki harfli sıra --------------------------------------------------
  buttons(id, keys, label) {
    const box = this.el(id), sign = (keys || []).join();
    if (!keys || box.dataset.keys === sign) return;
    box.dataset.keys = sign; box.dataset.on = '';
    box.innerHTML = keys.map(k => `<button type="button" data-k="${escapeHtml(k)}" tabindex="-1" aria-label="${escapeHtml(label(k))}"><span lang="en">${escapeHtml(k)}</span></button>`).join('');
    box.scrollLeft = 0;
  },
  select(id, k) {
    const box = this.el(id);
    if (box.dataset.on === k && box.querySelector('[aria-current]')) return;
    const first = !box.dataset.on;
    box.dataset.on = k;
    let hit = null;
    [...box.children].forEach(b => {
      const on = b.dataset.k === k;
      if (on) { hit = b; b.setAttribute('aria-current', 'true'); } else b.removeAttribute('aria-current');
      b.tabIndex = on ? 0 : -1;
    });
    if (!hit) { if (box.firstElementChild) box.firstElementChild.tabIndex = 0; return; }
    const still = first || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    box.scrollTo({ left: hit.offsetLeft - (box.clientWidth - hit.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' });
  },
  arrows(e) {
    const all = [...e.currentTarget.children], i = all.indexOf(document.activeElement), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (i < 0 || to === undefined) return;
    e.preventDefault();
    if (all[to]) all[to].focus();
  },
  pickLetter(k) {
    if (this.view === 'liste') { this.toKey(k); return; }
    const open = this.isOpen();
    this.letter = k;
    this.places.hepsi = null;
    this.hold = false;
    this.render();
    if (!open) this.jump(0, 0, false);      // başlık çekilmişse çekik kalır, liste yeni harfin başından başlar
    TapGuard.arm(this.el('words-list'));
    this.saveSoon();
  },
  pickPair(k) { this.toKey(k); },
  toKey(k) {
    const p = this.parts.find(x => x.key === k);
    if (!p) return;
    this.hold = false;
    if (p.from) this.jump(p.from, 0, this.isOpen(), true); else if (this.isOpen()) { this.home(); this.fill(); this.tick(); } else this.jump(0, 0, false);
    this.pin = k;
    this.select(this.view === 'harf' ? 'sz-pairs' : 'sz-rail', k);
    TapGuard.arm(this.el('words-list'));
  },

  // --- Arama ---------------------------------------------------------------------
  startSearch() {
    if (this.searching) return;
    this.searching = true;
    this.el('sz-clear').hidden = false;
    if (!this.index) setTimeout(() => this.prepare(1500), 60);   // dizin yazmaya başlamadan, küçük parçalarla
    if (HomeScreen.query.trim() || !this.recent.length) return;
    this.hold = true;
    this.render();
    TapGuard.arm(this.el('words-list'));
  },
  endSearch() {
    const box = this.el('filter-words-input');
    box.value = ''; HomeScreen.query = '';
    this.searching = false; this.waiting = true; this.hold = false; this.key = '';
    this.render();
    TapGuard.arm(this.el('sz'));
  },
  search(v) {
    if (HomeScreen.query === v) return;
    HomeScreen.query = v;
    if (v.trim()) this.hold = true; else this.waiting = true;
    this.render();
  },

  // Bir kez hazırlanan arama dizini. n verilirse parça parça (yazmayı bekletmez); arama beklerse kalanı hemen tamamlanır.
  prepare(n = 0) {
    if (!this.src) return;
    if (!this.index) this.index = [];
    const src = this.src, end = n ? Math.min(src.length, this.index.length + n) : src.length;
    for (let i = this.index.length; i < end; i++) {
      const w = src[i], tr = foldTr(w.tr);
      // Ayrı ayrı anlamlar: "(para) toplamak" hem "toplamak" hem "para toplamak"; "-e maruz kalmak" → "maruz kalmak"
      const cut = (s) => s.split(/[,;/]/).map(x => x.replace(/(^|\s)-\S+/g, ' ').replace(/\s+/g, ' ').trim());
      const m = cut(tr.replace(/\([^)]*\)/g, ' ')).concat(tr.includes('(') ? cut(tr.replace(/[()]/g, ' ')) : []);
      this.index.push({ w, en: foldTr(w.en).trim(), tr, m: `|${m.join('|')}|` });
    }
    if (n && end < src.length) setTimeout(() => { if (this.src === src) this.prepare(n); }, 0);
  },

  // Sıra: tam eşleşen İngilizce → o harflerle başlayan İngilizce → anlamı tam olarak aranan → içinde geçenler.
  // Türkçe arandığı belliyse (Türkçe harf var ya da yazılan, listede İngilizce kelime olmayan bir anlam) tam anlam en başa gelir.
  find(text, only) {
    if (!this.index || this.index.length < this.src.length) this.prepare();
    const q = foldTr(text).trim().replace(/\s+/g, ' '), pick = only && new Set(only), exact = [], start = [], mean = [], rest = [[], [], []];
    if (!q) return [];
    for (const x of this.index) {
      if (pick && !pick.has(x.w)) continue;
      const e = x.en.indexOf(q);
      if (e === 0) { (x.en.length === q.length ? exact : start).push(x.w); continue; }
      if (x.m.includes(`|${q}|`)) { mean.push(x.w); continue; }
      if (e > 0 && !/[a-z0-9]/.test(x.en[e - 1])) { rest[0].push(x.w); continue; }
      const t = x.tr.indexOf(q);
      if (t >= 0) { rest[t === 0 || / |\(|,|;|\//.test(x.tr[t - 1]) || x.tr.includes(' ' + q) ? 1 : 2].push(x.w); continue; }
      if (e > 0) rest[2].push(x.w);
    }
    const easy = (a, b) => this.easy(a, b), turkish = /[çğıöşüâîûÇĞİÖŞÜÂÎÛ]/.test(text) || (mean.length > 0 && !exact.length);
    mean.sort(easy);
    return [...(turkish ? mean : []), ...exact, ...this.sort(start), ...(turkish ? [] : mean), ...rest.flatMap(l => l.sort(easy))];
  },

  // Yazımı en yakın en çok 5 kelime: harf ekleme, eksiltme, değiştirme ve yer değiştirme birer hatadır. Önce İngilizce, yoksa Türkçe anlam.
  near(text) {
    const q = foldTr(text).trim().replace(/\s+/g, ' '), max = q.length < 3 ? 0 : q.length < 5 ? 1 : 2;
    if (!max) return [];
    const top = (l) => l.sort((a, b) => a.d - b.d || (b.w.en[0].toLowerCase() === q[0]) - (a.w.en[0].toLowerCase() === q[0]) || this.easy(a.w, b.w)).slice(0, 5).map(x => x.w);
    const en = [], tr = [];
    for (const x of this.index) { const d = this.distance(q, x.en, max); if (d <= max) en.push({ w: x.w, d }); }
    if (en.length) return top(en);
    for (const x of this.index) { let d = 9; for (const m of x.m.split('|')) if (m) d = Math.min(d, this.distance(q, m, max)); if (d <= max) tr.push({ w: x.w, d }); }
    return top(tr);
  },
  distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return 9;
    let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c.push(v); if (v < low) low = v;
      }
      if (low > max) return 9;
      p2 = p; p = c;
    }
    return p[b.length];
  },

  // --- Kelime sayfası --------------------------------------------------------------
  // Hiçbir şey kaydetmez. Cümle ve ek anlam dosyaları ilk açılışta iner; yoksa o bölüm çıkmaz.
  open(word) {
    const d = this.el('word-sheet'), w = typeof word === 'string' ? WordStore.words.find(x => x.en === word) || this.named(word) : word;
    if (!d || !w) return;
    if (this.src !== WordStore.words) this.build();
    const deeper = d.open && this.word;
    if (deeper) {
      this.trail.push({ w: this.word, y: this.el('word-sheet-card').scrollTop, s: this.sent });
      if (this.trail.length > this.DEEP) this.trail.shift(); else BackButton.sheetDeeper(this.trail.length);
    } else {
      this.trail = [];
      this.from = { i: this.words.indexOf(w), y: window.scrollY, text: this.origin(w) };
      Sheet.open(d);
    }
    this.recent = [w.en, ...this.recent.filter(x => x !== w.en)].slice(0, this.RECENT);
    this.save();
    this.fillPage(w);
    TapGuard.arm(d);
    this.el('word-sheet-en').focus({ preventScroll: true });
  },
  origin(w) { return this.view === 'harf' ? this.pairOf(w.en) || 'Sözlük' : { liste: HomeScreen.list === 'zorlu' ? 'Zorlu' : 'Favoriler', son: 'Son baktıklarınız', ara: 'Arama', yakin: 'Arama' }[this.view] || 'Sözlük'; },

  fillPage(w, y = 0, sent = undefined) {
    const d = this.el('word-sheet'), body = this.el('word-sheet-card'), last = this.trail[this.trail.length - 1];
    this.word = w; HomeScreen.wordOpen = w.en; HomeScreen.sentOpen = this.sent = null;
    body.dataset.level = WkCard.color(w);
    this.el('word-sheet-en').textContent = w.en;
    this.el('word-sheet-en').style.setProperty('--n', this.wide(w.en));
    this.el('word-sheet-tr').innerHTML = this.senses(w.tr);
    this.el('word-sheet-from').textContent = last ? last.w.en : this.from.text;
    this.el('word-sheet-close').setAttribute('aria-label', last ? `${last.w.en} kelimesine dön` : `Listeye dön (${this.from.text})`);
    d.querySelector('[data-do="yildiz"]').setAttribute('aria-pressed', String(WordStore.isInStudyList(w.en)));
    // Yalnızca ortak kütüphanedeki kelime bildirilir; kişisel kelime yöneticiye görünmesin
    this.el('word-report').innerHTML = w.isLibrary ? '<button type="button" class="sh-link" id="word-report-open">Hata bildir</button>' : '';
    [['word-prev', -1, 'Önceki'], ['word-next', 1, 'Sonraki']].forEach(([id, step, name]) => {
      const b = this.el(id), n = this.beside(w, step);
      b.disabled = !n;
      b.querySelector('b').textContent = n ? n.en : '';
      b.style.setProperty('--n', n ? this.wide(n.en) : 1);
      if (n) b.setAttribute('aria-label', `${name} kelime: ${n.en}`); else b.removeAttribute('aria-label');
    });
    this.relatives(w);
    const box = this.el('word-sheet-sent');
    box.innerHTML = '';
    const show = (s) => {
      HomeScreen.sentOpen = this.sent = s;
      if (s) box.innerHTML = `<div><p lang="en">${SentenceBank.filled(s)}</p><p class="tr">${TrMark.html(w.tr, s.tr)}</p></div><button type="button" id="word-sent-say" aria-label="Cümleyi dinle">${this.SAY}</button>`;
    };
    const ready = SentenceBank.map && !SentenceBank.partial;
    if (sent !== undefined) show(sent); else if (ready) show(SentenceBank.get(w));
    else SentenceBank.load().then(() => { if (this.word === w && d.open) show(SentenceBank.get(w)); });
    if (!ExtraMeanings.map) ExtraMeanings.load().then(() => { if (this.word === w && d.open) this.relatives(w); });
    body.scrollTop = y;
  },

  // Eş ve zıt anlamlılar Türkçelerinin tamamıyla, her ";" grubu ayrı satırda (sıra kartlardakiyle aynı: başlığa özel, liste, ek dosya); listede olan kelime kendi sayfasını açar
  relatives(w) {
    const own = normEn(w.en), clean = (l) => { const seen = new Set([own]); return (Array.isArray(l) ? l : []).map(x => String(x || '').trim()).filter(x => x && !seen.has(normEn(x)) && seen.add(normEn(x))); };
    const block = (title, l) => l.length ? `<h3>${title}</h3><div class="sz-rel">${l.map(x => {
      const t = this.named(x), tr = ExtraMeanings.pair(w.en, x) || (t ? t.tr : ExtraMeanings.get(x)), rows = Meanings.cut(tr, ';') || [tr];
      const body = `<b lang="en"${this.long(x)}>${escapeHtml(x)}</b><span>${rows.map((g, i) => `<span>${trHtml(g)}${i < rows.length - 1 ? '<i class="mn-x">; </i>' : ''}</span>`).join('')}</span>`;
      return t ? `<button type="button" data-go="${escapeHtml(t.en)}">${body}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>` : `<div>${body}</div>`;
    }).join('')}</div>` : '';
    this.el('word-sheet-rel').innerHTML = block('Eş anlamlı', clean(w.synonyms)) + block('Zıt anlamlı', clean(w.antonyms));
  },

  // Önceki / sonraki: açık listenin sırası. Listede olmayan kelimede (eş anlamlıdan gelindiyse) ve harf bitince bütün sözlüğün sırası.
  beside(w, step) {
    const at = (l) => { const i = l.indexOf(w); return i >= 0 ? i : l.findIndex(x => x.en === w.en && x.tr === w.tr); };
    const i = at(this.words);
    if (i >= 0 && (this.words[i + step] || this.view !== 'harf')) return this.words[i + step] || null;
    const k = this.letterOf(w.en), l = this.of(k), n = this.letters.indexOf(k) + step, next = l[at(l) + step];
    if (next) return next;
    const other = this.letters[n] ? this.of(this.letters[n]) : [];
    return (step > 0 ? other[0] : other[other.length - 1]) || null;
  },

  pageClick(e) {
    const d = this.el('word-sheet'), btn = e.target.closest('button');
    if (e.target === d) { this.throughNav(e); return; }
    if (!btn) return;
    if (btn.id === 'word-sheet-close') this.up();
    else if (btn.id === 'word-report-open') HomeScreen.askReport();
    else if (btn.dataset.report) HomeScreen.sendReport(btn.dataset.report);
    else if (btn.dataset.do === 'dinle') AudioService.speak(this.word.en);
    else if (btn.id === 'word-sent-say') { if (this.sent) AudioService.speak(SentenceBank.plain(this.sent)); }
    else if (btn.dataset.do === 'yildiz') { toggleStudyListHandler(this.word.en); btn.setAttribute('aria-pressed', String(WordStore.isInStudyList(this.word.en))); }
    else if (btn.dataset.go) this.open(btn.dataset.go);
    else if (btn.id === 'word-prev' || btn.id === 'word-next') {
      const n = this.beside(this.word, btn.id === 'word-next' ? 1 : -1);
      if (n) { this.fillPage(n); TapGuard.arm(d); }
    }
  },

  // Menü sayfanın altında görünür ama pencere açıkken tarayıcı ona dokundurmaz: dokunulan düğme bulunur, sayfa kapanınca basılır
  throughNav(e) {
    const btn = [...document.querySelectorAll('#app-nav button')].find(b => { const r = b.getBoundingClientRect(); return r.width && e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom; });
    if (!btn) return;
    const st = history.state, go = () => { if (btn.dataset.page !== HomeScreen.page) btn.click(); };
    if (st && st.pencere) window.addEventListener('popstate', () => setTimeout(go), { once: true }); else setTimeout(go);
    this.el('word-sheet').close();
  },

  // Bir adım geri: önceki kelime, o da yoksa liste
  up() {
    if (!this.trail.length) { this.el('word-sheet').close(); return; }
    if (history.state && history.state.derin) history.back(); else this.back(this.trail.length - 1);
  },
  back(depth) {
    if (!this.el('word-sheet').open || depth >= this.trail.length) return false;
    const t = this.trail[depth];
    this.trail.length = depth;
    this.fillPage(t.w, t.y, t.s);
    TapGuard.arm(this.el('word-sheet'));
    this.el('word-sheet-en').focus({ preventScroll: true });
    return true;
  },
  closed() {
    this.trail = []; this.word = this.sent = null;
    if (!this.from || !this.visible()) return;
    if (Math.abs(window.scrollY - this.from.y) > 1) window.scrollTo(0, this.from.y);
    TapGuard.arm(this.el('sz'));
    const li = document.querySelector(`#words-list [data-i="${this.from.i}"]`);
    if (li) li.querySelector('.sz-word').focus({ preventScroll: true });
  }
};

function updateHeaderBadges() { HomeScreen.render(); }

function toggleStudyListHandler(wordEn) {
  const isAdded = WordStore.toggleStudyList(wordEn);
  // Kelimenin adı yazılmaz: Türkçeden sorulan soruda ve kartın ön yüzünde cevabı verirdi
  showToast(isAdded ? 'Kelime favorilerinize eklendi.' : 'Kelime favorilerinizden çıkarıldı.', 'info');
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
      <span>Zorlu listesinden çıkar</span>
    </button>`;
}

// Buton tıklaması: kelimeyi kalıcı olarak zorlu listesinden çıkarır.
function learnHardWordHandler(btnEl) {
  const en = btnEl && btnEl.getAttribute ? btnEl.getAttribute('data-word') : '';
  if (!en) return;
  const word = WordStore.getDistractorPool().find(w => String(w.en).toLowerCase() === String(en).toLowerCase());
  if (!word) return;
  const count = word.wrongCount, removed = WordStore.learnHardWord(word);
  if (removed) {
    showToast('Kelime zorlu listenizden çıkarıldı.', 'success', () => {
      if (!WordStore.relistHardWord(word, count)) return;
      if (btnEl && btnEl.style) btnEl.style.display = '';
      updateHeaderBadges();
      if (document.getElementById('wk-card')) WkCard.size(document.getElementById('wk-flip')?.classList.contains('flipped'));
    });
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
    });
  }

  const focusToggle = document.getElementById('level-focus-toggle');
  if (focusToggle) focusToggle.addEventListener('change', (e) => {
    LevelFocus.set(e.target.checked);
    showToast(LevelFocus.on ? `Oyunlarda yeni kelimelerin çoğu Seviye ${LevelFocus.level} kelimelerinden gelecek.` : 'Oyunlarda yeni kelimeler bütün seviyelerden karışık gelecek.', 'info');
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
  'step-by-step-lessons', 'flashcards',
  'review-center', 'multiple-choice', 'fill-blanks',
  'matching', 'time-attack'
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
  const scope = (opts && opts.scope) || null;

  // Seviye testi çalışma filtrelerinden bağımsızdır: bütün kelimelerden sorar
  const words = scope ? scope.words : gameId === 'level-test' ? WordStore.getAllWords() : WordStore.getWords();
  // Eş anlamlı modu açık ama seçili havuzda eş anlamlısı olan kelime yoksa sessizce normal sorma: söyle
  if (!scope && SynonymMode.on && SYN_GAMES.includes(gameId) && gameId !== 'flashcards' && words.length && !synonymModeWords(words)) {
    showToast('Seçili kelimelerde eş anlamlısı kayıtlı kelime yok; bu oyun normal (Türkçe anlam) sorularıyla açılıyor.', 'warning');
  }
  if (!scope && WordStore.getAllWords().length === 0 && ['yukleniyor', 'ulasilamadi'].includes(AuthStore.wordState)) {
    showToast(AuthStore.wordState === 'yukleniyor' ? 'Kelimeler yükleniyor, birkaç saniye sonra tekrar deneyin.'
      : 'Kelimelere ulaşılamadı. Bağlantınızı kontrol edip "Tekrar dene"ye basın.', 'warning');
    return;
  }
  if (words.length === 0) {
    if (scope) return;
    if (WordStore.useOnlyStudyList) {
      showToast('Henüz favoriniz yok. Çalışmak istediğiniz kelimelerin yıldızına basın.', 'warning');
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

  if (['multiple-choice', 'fill-blanks'].includes(gameId) && words.length < 4 && !(scope && scope.part)) {   // parçada az kelime kalabilir, şıklar bütün listeden tamamlanır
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

  if (currentGameInstance && typeof currentGameInstance.destroy === 'function') {
    currentGameInstance.destroy();
  }

  if (GAMES[gameId]) {
    WordStore.setScope(scope);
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
  WordStore.setScope(null);
  const dashboard = document.getElementById('dashboard-view');
  const playView = document.getElementById('game-play-view');
  playView.classList.add('hidden');
  dashboard.classList.remove('hidden');
  document.body.classList.remove('in-game');
  updateHeaderBadges();
  if (AuthStore.deferred) AuthStore.reconnect();   // oyun sırasında ertelenen tazeleme
  AppUpdate.apply();
  if (HomeScreen.page === 'kelimeler') Dictionary.enter(); else window.scrollTo({ top: 0, behavior: 'smooth' });
  BackButton.closed();
}

// Telefonun / tarayıcının geri tuşu: oyundayken uygulamadan çıkmaz, ana ekrana döner.
// Oyun açıkken geçmişte tek bir ek kayıt durur; oyun başka yoldan kapanınca o kayıt geri alınır.
// Alttan açılan pencereler (<dialog class="hs-sheet">): açıkken geçmişte tek bir ek kayıt durur, geri tuşu yalnızca pencereyi kapatır.
const Sheet = {
  anyOpen() { return !!document.querySelector('dialog.hs-sheet[open]'); },
  open(d) { if (!d.open) d.showModal(); BackButton.sheetOpened(); },
  closeAll() { document.querySelectorAll('dialog.hs-sheet[open]').forEach(d => d.close()); }
};
// "close" olayı yukarı çıkmaz, yakalama aşamasında dinlenir (✕, perde, Esc, Android geri: hepsi buraya gelir)
document.addEventListener('close', (e) => {
  if (!e.target.classList || !e.target.classList.contains('hs-sheet')) return;
  const box = document.getElementById('toast-container');
  if (box && e.target.contains(box)) document.body.appendChild(box);
  if (!Sheet.anyOpen()) BackButton.sheetClosed();
}, true);

const BackButton = {
  own: false,          // bekleyen popstate bizim history.back() çağrımızdan mı?
  armed() { return !!(history.state && history.state.oyun); },
  opened() { if (!this.armed()) history.pushState({ oyun: true }, ''); },
  sheetOpened() { const st = history.state || {}; if (!st.pencere) history.pushState({ ...st, pencere: true }, ''); },
  sheetClosed() {
    if (this.own || !(history.state && history.state.pencere)) return;
    this.own = true;
    history.go(-1 - (history.state.derin || 0));
  },
  // Sözlükte kelimeden kelimeye geçiş: pencere açıkken bir adım daha (derinlik sınırlıdır, bkz. Dictionary.DEEP)
  sheetDeeper(n) { history.pushState({ ...(history.state || {}), pencere: true, derin: n }, ''); },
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
      if (Sheet.anyOpen()) this.sheetOpened();   // kapanır kapanmaz yeni pencere açıldıysa
    } else if (Sheet.anyOpen()) {   // geri tuşu: sözlükte önce önceki kelimeye döner; sonra yalnızca pencere kapanır, arkadaki bölüm değişmez
      const st = history.state;
      if (!(st && st.pencere && Dictionary.back(st.derin || 0))) Sheet.closeAll();
    }
    else if (currentGameInstance && !this.armed()) {
      const g = currentGameInstance;
      if (!(g.onBack && g.onBack())) closeGame();   // oyun geri tuşunu kendi karşıladıysa (Mini Deneme'nin onayı) açık kalır
      else if (currentGameInstance) this.opened();
    }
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
// Çift dokunuş koruması: ekranın dokunulan bölümü değişince kısa süre gelen parmak/fare dokunuşu sessizce sayılmaz.
// Klavye ve ekran okuyucu tıklaması (detail 0) ile kaydırma etkilenmez. data-tap-free: yeri hiç değişmeyen çıkış düğmesi.
const TAP_GUARD_MS = 400;
const TapGuard = {
  arm(el) { if (el) el.tapGuardAt = performance.now(); },
  release(el) { if (el) el.tapGuardAt = 0; },
  blocks(e) {
    if (e.target.closest && e.target.closest('[data-tap-free]')) return false;
    // Art arda basılan düğme (kart okları): çift dokunuşu yine tek sayar, hızlı geçişi yutmaz
    const ms = e.target.closest && e.target.closest('[data-tap-fast]') ? 250 : TAP_GUARD_MS;
    for (let n = e.target; n; n = n.parentNode) if (n.tapGuardAt && e.timeStamp - n.tapGuardAt < ms) return true;
    return false;
  }
};
document.addEventListener('click', (e) => {
  if (!e.detail || !TapGuard.blocks(e)) return;
  e.preventDefault();
  e.stopPropagation();
  const b = e.target.closest && e.target.closest('button');
  if (b) b.blur();   // odak kalırsa Enter / boşluk o düğmeye basar
}, true);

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

// Kelime kartının (.wk-card) ortak parçaları: Kelime Kartları ve Kolaydan Zora'nın öğrenme kartı kullanır.
// Anlamların görünümü (kullanıcı seçti: beyaz kart, her anlamın başında renkli çizgi). HİÇBİR anlam çıkarılmaz: ";" yeni satır,
// parantez küçük etiket, "..." boş kutu olur; işaretler yalnızca gözden gizlenir, metin (ekran okuyucu, kopyalama) aynen kalır.
const Meanings = {
  cut(text, sep) {
    const out = ['']; let d = 0;
    for (const c of text) { if (c === '(') d++; else if (c === ')' && --d < 0) return null; if (c === sep && !d) out.push(''); else out[out.length - 1] += c; }
    return d ? null : out.map(x => x.trim()).filter(Boolean);
  },
  // Virgülle yan yana yazılmış ama biri ötekinin içinde geçen karşılıklar ("yemek, yemek yemek") ayrı satırlara: yan yana tekrar gibi okunuyor.
  // Yalnızca gösterimdir; hiçbir karşılık çıkarılmaz, kelimenin kaydı değişmez.
  apart(group) {
    const bare = (x) => ` ${x.replace(/\([^()]*\)/g, '').trim().toLocaleLowerCase('tr')} `, out = [];
    (this.cut(group, ',') || [group]).forEach(x => {
      const a = bare(x), free = out.find(l => !l.some(y => { const b = bare(y); return a.trim() && b.trim() && (a.includes(b) || b.includes(a)); }));
      if (free) free.push(x); else out.push([x]);
    });
    return out.map(l => l.join(', '));
  },
  // Tek karşılık: baştaki ya da sondaki parantez etikettir; "..." geçen ya da parantezi ek alan "(bir şey)'e" olduğu gibi kalır
  part(x) {
    const tag = (t) => `<em class="mn-e"><i class="mn-x">(</i>${escapeHtml(t)}<i class="mn-x">)</i></em>`, dots = /\.\.\.|…/;
    const a = !dots.test(x) && x.match(/^\(([^()]*)\)\s+([^()]+)$/), b = !a && x.match(/^([^()]+)\s+\(([^()]*)\)$/);
    const text = (t) => trHtml(t).replace(/\.\.\.|…/g, '<i class="mn-o">$&</i>');
    return a ? `${tag(a[1])} ${text(a[2])}` : b ? `${text(b[1])} ${tag(b[2])}` : text(x);
  },
  html(tr) {
    const full = String(tr == null ? '' : tr).trim(), rows = this.cut(full, ';') || [full];
    return `<span class="mn">${rows.map((row, i) => `<span class="mn-r">${(this.cut(row, ',') || [row]).map(x => this.part(x)).join(', ')}${i < rows.length - 1 ? '<i class="mn-x">; </i>' : ''}</span>`).join('')}</span>`;
  }
};

const WkCard = {
  // Bütün kartlar aynı boydadır (genişliğe göre, dikey kart); yalnızca sığmayan içerik kartı uzatır
  base(width) { return Math.max(330, Math.min(470, Math.round(width * 1.28))); },

  // Uzun metin küçülür ama kesilmez
  fit(text, sizes) {
    const n = String(text || '').length;
    return sizes[n > 150 ? 4 : n > 80 ? 3 : n > 44 ? 2 : n > 24 ? 1 : 0];
  },

  // Kart rengi: seviyesi bilinmeyen kelime 2. seviyenin rengini alır
  color(word) { return Number(word.ydsLevel) ? Math.min(5, Math.max(1, Number(word.ydsLevel))) : 2; },

  // Kart + arkada bekleyen en çok iki kartın alt kenarı. next: [sıradaki, ondan sonraki] kelime
  html({ word, next, front, back, know, hard }) {
    const behind = [2, 1].map(d => next[d - 1] ? `<div class="wk-next" style="--d:${d}" data-level="${this.color(next[d - 1])}"></div>` : '').join('');
    return `<div class="wk-scene" id="wk-scene">
        ${behind}
        <div class="wk-card" id="wk-card" data-level="${this.color(word)}">
          <div class="wk-flip" id="wk-flip">
            <div class="wk-face wk-front">${front}</div>
            <div class="wk-face wk-back" inert>${back}</div>
          </div>
          <div class="wk-label wk-label-know">${know}</div>
          <div class="wk-label wk-label-hard">${hard}</div>
        </div>
      </div>`;
  },

  // Kartta görünen kısa anlam. Hiçbir şey SİLİNMEZ: kısalan anlamın tamamı "Daha fazla"da durur (more).
  // Anlam başına bir satır (";"), satırda 2-3 karşılık (","), uzun parantezli açıklama ve "= İngilizcesi" gizli.
  short(tr) {
    const full = String(tr == null ? '' : tr).trim();
    let depth = 0, broken = false;
    for (const c of full) { if (c === '(') depth++; else if (c === ')' && --depth < 0) broken = true; }
    if (broken || depth) return { lines: [full], more: false };
    const cut = (text, sep) => {
      const out = ['']; let d = 0;
      for (const c of text) { if (c === '(') d++; else if (c === ')') d--; if (c === sep && !d) out.push(''); else out[out.length - 1] += c; }
      return out.map(x => x.trim()).filter(Boolean);
    };
    // Kısa anlam zaten okunaklıdır: hiçbir şey gizlenmeden tamamı görünür
    if (full && full.length <= 60 && !/[=:]/.test(full) && cut(full, ';').length <= 4 && !/\([^()]{23,}\)/.test(full)) { const all = cut(full, ';'); if (all.length) return { lines: all, more: false }; }
    const clean = (m) => {
      const x = m.replace(/\s*\((?:[^()]|\([^()]*\))*\)(?![’'])/g, g => (g.trim().length > 24 || /[:=]/.test(g) ? '' : g)).trim();
      return /^[\p{L}\p{N}(-]/u.test(x) ? x : m;
    };
    const lines = cut(full, ';').map(s => {
      const parts = cut(cut(s, '=')[0] || s, ',').map(clean), verbs = parts.every(x => /m[ae]k(\s*\/.*)?$/.test(x));
      // "enerji veren, ancak besleyici olmayan madde" gibi tek bir tanım virgülden bölünmez
      const whole = !verbs && parts.some((x, i) => x.split(/\s+/).length > 5 || (i < parts.length - 1 && /\s\S*[ae]n$/.test(x)) || /^(ancak|ama|fakat|yani|özellikle|genellikle|ve|veya|ya da|bu)\s/i.test(x));
      const n = whole ? parts.length : parts.slice(0, 3).join(', ').length <= 34 ? 3 : parts.slice(0, 2).join(', ').length <= 64 ? 2 : 1;
      return parts.slice(0, n).join(', ');
    });
    const shown = lines.slice(0, lines.slice(0, 3).join('').length > 100 ? 2 : 3);
    return shown.length ? { lines: shown, more: shown.join('; ') !== full } : { lines: [full], more: false };
  },

  // İlk anlam büyük, öbür anlamlar altında
  meanHtml(tr, sizes) {
    const [first, ...rest] = this.short(tr).lines;
    // Satır sonu anlamların arasına gelsin ("elde / etmek" bölünmesin)
    const parts = (x) => x.split(/, (?![^()]*\))/).map((m, i, all) => `<span>${Meanings.part(m)}${i < all.length - 1 ? ',' : ''}</span>`).join(' ');
    return `<div class="wk-mean" style="font-size:${this.fit(first, sizes)}px">${parts(first)}</div>${rest.map(x => `<div class="wk-also">${parts(x)}</div>`).join('')}`;
  },

  info(word, level, repeat) {
    const s = WordProgress.stageOf(word);
    return `<div class="wk-info"><span>Seviye ${level}${repeat ? ' · Tekrar' : ''}</span><span class="wk-stage"><i aria-hidden="true">${[1, 2, 3, 4].map(n => `<b class="${n <= s ? 'on' : ''}"></b>`).join('')}</i>${!s && (WordProgress.get(word) || {}).seen ? 'Öğreniliyor' : WordProgress.STAGE_NAMES[s]}</span></div>`;
  },

  // İngilizce ön yüz: kelime, okunuş, dinle
  wordFront(word, listen) {
    const len = Math.max(6, ...String(word.en).split(/[\s-]+/).map(t => t.length));
    return `<div class="wk-ask"><div class="wk-word" lang="en" style="--len:${len};--max:${this.fit(word.en, [46, 38, 32, 28, 24])}px">${escapeHtml(word.en)}</div>
      <div class="wk-say">${word.ipa ? `<span class="wk-ipa">[${escapeHtml(word.ipa)}]</span>` : ''}${listen}</div><div id="wk-hint"></div></div>`;
  },

  // Arka yüz: kelime + kısa anlam + örnek cümle yeri (#wk-sent). Anlamın tamamı ve extra "Daha fazla"da; foot hep görünür.
  back(word, listen, extra = '', foot = '') {
    const more = this.short(word.tr).more;
    const label = more && extra ? 'Daha fazla' : more ? 'Anlamın tamamı' : 'Eş ve zıt anlamlılar';
    return `<div class="wk-strip"><b lang="en" style="font-size:${this.fit(word.en, [32, 26, 23, 21, 20])}px">${escapeHtml(word.en)}</b>${listen}</div>
              <div class="wk-body">
                <div class="wk-means">${this.meanHtml(word.tr, [34, 27, 24, 22, 20])}</div>
                <div id="wk-sent"></div>
                ${more || extra ? `<button type="button" class="wk-open" id="wk-more-btn" aria-expanded="false" aria-controls="wk-more"><span>${label}</span></button>
                <div id="wk-more" hidden>${more ? `<h3>Anlamın tamamı</h3><p class="wk-full">${Meanings.html(word.tr)}</p>` : ''}${extra}</div>` : ''}
                ${foot}
              </div>`;
  },

  // Çeviri istenince açılır, tercih hatırlanır. Hiç seçilmemişse başlangıç düzeyinde açık gelir (cümledeki öbür kelimeler de yenidir)
  TR_KEY: 'wk_ceviri_v1',
  get trOpen() { try { const v = localStorage.getItem(this.TR_KEY); return v === null ? LevelFocus.rung() < 3 : v === '1'; } catch (e) { return false; } },

  sentence(s) {
    const box = document.getElementById('wk-sent');
    if (!box || !s) return;
    const open = this.trOpen;
    box.innerHTML = `<p class="wk-en" lang="en">${SentenceBank.filled(s)}</p>
      <div class="wk-ex"><button type="button" class="wk-open" id="wk-tr-btn" aria-expanded="${open}" aria-controls="wk-tr"><span>Türkçesi</span></button>
        <button type="button" class="wk-sound" id="wk-sent-say" aria-label="Cümleyi dinle" title="Cümleyi dinle"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FlashcardsGame.ICONS.sound}</svg></button></div>
      <p class="wk-tr" id="wk-tr" ${open ? '' : 'hidden'}>${escapeHtml(s.tr)}</p>`;
    document.getElementById('wk-sent-say').addEventListener('click', (e) => { if (e.detail) e.currentTarget.blur(); AudioService.speak(SentenceBank.plain(s)); });
    this.toggler('wk-tr-btn', 'wk-tr', (on) => { try { localStorage.setItem(this.TR_KEY, on ? '1' : '0'); } catch (e) { /* yoksay */ } });
    this.toggler('wk-more-btn', 'wk-more');
  },

  // Aç/kapat düğmesi: kart yeni boyunu alır, açılan bölüm görünür olur
  toggler(btnId, boxId, then) {
    const btn = document.getElementById(btnId), box = document.getElementById(boxId);
    if (!btn || !box || btn.dataset.on) return;
    btn.dataset.on = '1';
    btn.addEventListener('click', (e) => {
      const on = box.hidden;
      box.hidden = !on;
      btn.setAttribute('aria-expanded', String(on));
      if (e.detail) btn.blur();
      if (then) then(on);
      this.size(true);
      if (on) this.reveal(box);
    });
  },

  // Kartın içinde alta kalan bölümü görünür yap: kart uzaması bittikten sonra yalnızca iç alan kayar
  reveal(el) {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => {
      const box = el.closest('.wk-body, .kd-area');
      if (!box) return;
      const r = el.getBoundingClientRect(), b = box.getBoundingClientRect(), over = Math.min(r.bottom - b.bottom, r.top - b.top - 50);
      if (over > 0) box.scrollBy({ top: over + 8, behavior: still ? 'auto' : 'smooth' });
    }, still ? 0 : 320);
  },

  // Kartın boyu içeriği kadar: kapalıyken kelimeye, açıkken anlam + cümleye göre. Sığmayan kart içinde kayar.
  size(flipped) {
    const scene = document.getElementById('wk-scene'), card = document.getElementById('wk-card');
    if (!scene || !card || !card.querySelector('.wk-front')) return;
    const need = (face, grow) => {
      const box = card.querySelector(face), part = box.querySelector(grow);
      part.style.flex = 'none';
      const edge = getComputedStyle(box), h = [...box.children].reduce((n, el) => n + el.offsetHeight, 0) + parseFloat(edge.paddingTop) + parseFloat(edge.paddingBottom) + 4;
      part.style.flex = '';
      return h;
    };
    const max = scene.clientHeight, base = this.base(scene.clientWidth), fit = (h) => `${Math.min(max, Math.max(base, Math.ceil(h)))}px`;
    const front = need('.wk-front', '.wk-ask');
    scene.style.setProperty('--h0', fit(front));
    if (flipped) card.style.setProperty('--h', fit(Math.max(front, need('.wk-back', '.wk-body'))));   // açılan kart küçülmez
    else card.style.removeProperty('--h');
  },

  // Cevap dönerek değil, yerinde açılır; gizli yüz inert
  turn(flipped) {
    this.toggler('wk-more-btn', 'wk-more');
    const card = document.getElementById('wk-card');
    document.getElementById('wk-flip').classList.toggle('flipped', flipped);
    card.querySelector('.wk-front').inert = flipped;
    card.querySelector('.wk-back').inert = !flipped;
  },

  setVars(vars) {
    const card = document.getElementById('wk-card');
    if (card) Object.keys(vars).forEach(k => card.style.setProperty(k, vars[k]));
  },

  pull(dx, dy) {
    const k = Math.min(1, Math.abs(dx) / 110);
    this.setVars({ '--x': `${dx}px`, '--y': `${dy * 0.2}px`, '--rz': `${dx * 0.03}deg`,
      '--know': dx > 0 ? k : 0, '--hard': dx < 0 ? k : 0 });
  },

  // Kaydırma ve dokunma. Cevap görülmeden kart kaydırılmaz; iptal (sayfa kaydırma, bildirim) cevap sayılmaz.
  hold(card, e) {
    card.classList.add('dragging');
    try { card.setPointerCapture(e.pointerId); } catch (err) { /* yoksay */ }
  },

  bind(card, { busy, flipped, swipe, tap }) {
    let drag = null;
    card.addEventListener('pointerdown', (e) => {
      if (busy() || drag || e.button > 0 || e.target.closest('input')) return;
      // Düğmenin üstünden de kaydırılır; parmak oynamazsa düğmenin kendi dokunuşu geçerlidir
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, far: 0, t: performance.now(), btn: e.target.closest('button') };
      if (!drag.btn) this.hold(card, e);
    });
    card.addEventListener('pointermove', (e) => {
      const d = drag;
      if (!d || d.id !== e.pointerId) return;
      d.dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      d.far = Math.max(d.far, Math.hypot(d.dx, dy));
      if (d.btn && !d.held) {
        if (d.far < 12) return;
        d.held = true;
        this.hold(card, e);
      }
      if (flipped()) this.pull(d.dx, dy);
    });
    const end = (e) => {
      const d = drag;
      if (!d || d.id !== e.pointerId) return;
      drag = null;
      card.classList.remove('dragging');
      const up = e.type === 'pointerup';
      const fast = Math.abs(d.dx) > 50 && performance.now() - d.t < 250;
      if (up && flipped() && (Math.abs(d.dx) > Math.min(110, card.offsetWidth * 0.3) || fast)) {
        swipe(d.dx > 0);
        return;
      }
      this.pull(0, 0);
      // Okla gelen yeni kart beklemez (ok ile kart ayrı yerdedir); yalnızca kartın kendi çift dokunuşu sayılmaz
      const again = card.tapMoved ? e.timeStamp - (card.tapGuardAt || 0) < TAP_GUARD_MS : TapGuard.blocks(e);
      if (up && !d.btn && d.far < 8 && !again) tap();
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
  },

  // Hareket düğmenin dediğini gösterir. Sıradaki: kart sağa çıkar, arkadaki öne gelir.
  // Tekrar göster: kart yana açılıp destenin ARKASINA girer. wait: (fn, ms) zamanlayıcıyı sahibinde tutar
  fly(right, wait, done) {
    const card = document.getElementById('wk-card'), behind = document.querySelectorAll('.wk-next');
    const forward = () => behind.forEach(n => n.style.setProperty('--d', Number(n.style.getPropertyValue('--d')) - 1));
    card.classList.remove('dragging');
    if (right || !behind.length) {
      this.setVars({ '--x': `${right ? 620 : -620}px`, '--rz': `${right ? 8 : -8}deg` });
      forward();
      wait(done, 320);
      return;
    }
    this.setVars({ '--x': '-58%', '--y': '0px', '--rz': '-4deg', '--know': 0, '--hard': 0 });
    wait(() => {
      card.classList.add('wk-under');
      card.style.removeProperty('--h');
      this.setVars({ '--x': '0px', '--y': `${behind.length * 9}px`, '--rz': '0deg' });
      forward();
      wait(done, 260);
    }, 200);
  },

  // Yeni ekran eskisinin bıraktığı yerden sürer: kart boyu ve ilerleme çubuğu sıçramaz. first: deste masaya gelir
  before() {
    const s = document.getElementById('wk-scene');
    return s ? s.style.getPropertyValue('--h0') : '';
  },
  enter(h0) {
    const s = document.getElementById('wk-scene');
    if (!s) return;
    // Ölçüm sırasında kart bir an ekran boyundaydı: oradan küçülüyormuş gibi görünmesin
    const now = s.style.getPropertyValue('--h0');
    s.classList.add('wk-still', h0 ? 'wk-come' : 'wk-deal');
    s.style.setProperty('--h0', h0 && parseFloat(h0) > parseFloat(now) ? h0 : now);   // büyüyen kart hemen açılır, yazısı bir an bile kesilmez
    void s.offsetHeight;
    s.classList.remove('wk-still');
    s.style.setProperty('--h0', now);
  }
};

// Türkçe çeviride kelimenin karşılığını bulur (ek almış hâliyle). Emin değilse null: yanlış yer boyanmaz.
const TrMark = {
  low: (s) => String(s).toLocaleLowerCase('tr').replace(/[âÂ]/g, 'a').replace(/[îÎ]/g, 'i').replace(/[ûÛ]/g, 'u').normalize('NFC'),
  // Sözcüğün ek alırken değişen kökleri: kitap/kitab, ağaç/ağac, git/gid, burun/burn, demek/di-ye
  stems(w, verb) {
    const out = new Set(), add = (x) => { if (x) out.add(x); };
    let r = w;
    if (verb && /m[ae]k$/.test(w)) r = w.slice(0, -3);
    add(r);
    const soft = { p: 'b', 'ç': 'c', t: 'd', k: 'ğ' }, last = r.slice(-1);
    if (soft[last] && r.length > 1) add(r.slice(0, -1) + soft[last]);
    if (r.endsWith('nk')) add(r.slice(0, -1) + 'g');
    if (verb && /[ae]$/.test(r) && r.length > 2) add(r.slice(0, -1) + '#');   // başla- → başlıyor
    if (!verb && /[^aeıioöuü][ıiuü][^aeıioöuü]$/.test(r) && r.length >= 4 && r.length <= 6) add(r.slice(0, -2) + r.slice(-1) + '*');   // burun → burnu
    if (!verb && /(s[ıiuü]|[ıiuü])$/.test(r) && r.length > 4) add(r.replace(/(s[ıiuü]|[ıiuü])$/, '') + '~');   // tamlama: hayal kırıklığı → kırıklığını / göz yaşı → yaşları
    // Çoğul ve sıfat-fiil: insanlar → insan, sıkılmış → sıkıldı, sertleşmesi → sertleş
    if (!verb) {
      const m = w.match(/^(.{3,})(?:l[ae]r[ıi]?|m[ıiuü]ş|m[ae]y[ae]n|y?[ae]n|m[ae])$/);
      if (m) add(m[1] + '!');
    }
    return [...out];
  },
  SUF: /^(?:[aeıioöuünysmrldtkğzcçşbgvp]*)$/,
  hit(tok, w, verb) {
    for (const s of this.stems(w, verb)) {
      const kind = s.slice(-1), k = '#*~!'.includes(kind) ? s.slice(0, -1) : s;
      if (tok === k && kind !== '#' && kind !== '*') return true;
      if (!tok.startsWith(k)) continue;
      const rest = tok.slice(k.length);
      if (kind === '#') { if (k.length > 1 && /^[ıiuü]yor/.test(rest)) return true; continue; }
      if (kind === '*') { if (/^[ıiuüae]/.test(rest) && rest.length <= 6) return true; continue; }
      if (kind === '~') { if (/^(lar|ler)/.test(rest) && rest.length <= 9) return true; continue; }
      if (kind === '!' && !/^(?:$|[ıiuüae]|y[ıiuüae]|m[ıiuüae]|d[ıiuü]|t[ıiuü]|[ıiuü]p)/.test(rest)) continue;
      if (k.length < 3 && !verb) { if (!/^(?:[ıiuü]|[ae]|y[ıiuüae]|s[ıiuü]|l[ae]r|d[ae]n?|t[ae]n?|n[ıiuü]n|[ıiuü]n)/.test(rest)) continue; }
      if (rest.length > (verb ? 14 : 11) || !this.SUF.test(rest)) continue;
      if (verb && k.length < 3 && !/^(?:[ıiuüaeyrdtmnlşs])/.test(rest)) continue;
      return true;
    }
    return false;
  },
  STOP: new Set(['bir', 'şey', 'şeyi', 'biri', 'birini', 'birine', 'birinin', 'bir şeyi', 'ile', 've', 'veya', 'ya', 'da', 'de', 'için', 'olan', 'çok', 'daha', 'en', 'bu', 'o', 'olarak']),
  LIGHT: new Set(['etmek', 'olmak', 'yapmak', 'vermek', 'almak', 'etme', 'olma', 'eden', 'olan', 'gelmek', 'kalmak', 'çıkmak', 'koymak', 'tutmak', 'bulunmak', 'edilmek', 'kişi', 'kimse', 'şekilde', 'biçimde', 'ilgili']),
  html(tr, text) {
    let out = '', p = 0;
    (this.find(tr, text) || []).forEach(([a, b]) => { out += `${escapeHtml(text.slice(p, a))}<b>${escapeHtml(text.slice(a, b))}</b>`; p = b; });
    return out + escapeHtml(text.slice(p));
  },
  phrases(tr) {
    const all = [];
    const push = (x) => { x = x.replace(/\.{2,}|…/g, ' ').replace(/(^|\s)-\S+/g, ' ').replace(/[!?"“”]/g, ' ').replace(/\s+/g, ' ').trim(); if (x) all.push(x); };
    String(tr).split(/[;,/]/).forEach(g => { push(g.replace(/\([^)]*\)/g, ' ')); if (/\(/.test(g)) push(g.replace(/[()]/g, ' ')); });
    return all;
  },
  find(tr, text) {
    const toks = [...String(text).matchAll(/[\p{L}\p{M}\d]+(?:['’][\p{L}]+)?/gu)].map(m => ({ a: m.index, b: m.index + m[0].length, t: this.low(m[0]).replace(/['’].*/, '') }));
    let best = null;
    this.phrases(tr).forEach((p, order) => {
      const ws = this.low(p).split(/[\s-]+/).filter(Boolean);
      if (!ws.length || (ws.length === 1 && this.STOP.has(ws[0]) && toks.filter(t => t.t === ws[0]).length !== 1)) return;
      for (let i = 0; i < toks.length; i++) {
        let at = i, used = [];
        for (let j = 0; j < ws.length; j++) {
          const verb = j === ws.length - 1 && /m[ae]k$/.test(ws[j]);
          let k = -1;
          for (let q = at; q < Math.min(toks.length, at + (j ? 3 : 1)); q++) if (this.hit(toks[q].t, ws[j], verb)) { k = q; break; }
          if (k < 0) { used = null; break; }
          used.push(k); at = k + 1;
        }
        if (!used) continue;
        const exact = used.filter((k, j) => toks[k].t === ws[j]).length;
        const len = ws.reduce((n, w) => n + w.length, 0);
        const score = len * 10 + exact * 3 - order;
        if (!best || score > best.score) best = { score, used };
      }
    });
    if (!best) this.phrases(tr).forEach((p, order) => {
      const ws = this.low(p).split(/[\s-]+/).filter(w => w && !this.STOP.has(w) && !this.LIGHT.has(w));
      const total = ws.reduce((n, w) => n + w.length, 0);
      if (!ws.length) return;
      const used = [];
      let got = 0, head = false;
      ws.forEach((w, j) => {
        const verb = /m[ae]k$/.test(w);
        let k = toks.findIndex((x, i) => !used.includes(i) && (!used.length || (i > used[used.length - 1] && i - used[used.length - 1] <= 4)) && this.hit(x.t, w, verb));
        if (k >= 0) { used.push(k); got += w.length; head = head || j === ws.length - 1; }
      });
      if (!head || got < 4 || got / total < 0.5) return;
      const score = got * 10 - order;
      if (!best || score > best.score) best = { score, used: used.sort((a, b) => a - b) };
    });
    if (!best) return null;
    // Bitişik sözcükler tek parça
    const out = [];
    best.used.forEach(k => { const l = out[out.length - 1]; if (l && l.k === k - 1) { l.b = toks[k].b; l.k = k; } else out.push({ a: toks[k].a, b: toks[k].b, k }); });
    return out.map(({ a, b }) => [a, b]);
  }
};

class FlashcardsGame {
  // Kelime Kartları: kartın iki yüzü var. Önde yalnızca kelime; karta dokununca (çift dokunuş da) döner, arkada
  // anlamlar dallar hâlinde ve "Cümlede gör". Altta hep ← → ve Favorilere ekle. Anlamı açılmadan geçilen
  // kart hiçbir şey kaydetmez. Burada soru sorulmaz (kullanıcı kararı). Kelime türü GÖSTERİLMEZ.
  constructor(words, opts = {}) {
    this.settings = FlashcardSettings.load();
    this.sourceWords = Array.isArray(words) && words.length ? words.slice() : null;
    this.isRetry = !!this.sourceWords;
    this.skipSetup = !!opts.skipSetup || this.isRetry;
    this.queue = [];               // { word, dir, sentence }
    this.currentIndex = 0;
    this.isFlipped = false;
    this.looked = new Set();       // anlamı açılıp geçilen kelimeler
    this.peeked = new Set();       // arka yüzü görülen kelimeler
    this.saved = new Set();        // geri dönülünce aynı kart ikinci kez kaydedilmez
    this.stageBefore = new Map();  // id → destenin başındaki hafıza aşaması
    this.busy = false;
    this.keyHandler = (e) => this.onKey(e);
    this.resizeHandler = () => { this.size(); this.fitCard(); };
    this.reduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
  }

  static MOVE = 240;                          // bütün geçişler aynı süre ve aynı yumuşaklıkta (style.css --kd-t / --kd-e ile aynı)
  static EASE = 'cubic-bezier(.2, 0, 0, 1)';
  static ICONS = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    left: '<path d="M20 12H5M11 5.500L4.500 12l6.500 6.500"/>',
    turn: '<path d="M4 11a8 8 0 0114-4.500L20 8.500M20 4v4.500h-4.500M20 13a8 8 0 01-14 4.500L4 15.500M4 20v-4.500h4.500"/>',
    right: '<path d="M4 12h15M13 5.500l6.500 6.500-6.500 6.500"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.500 9.700l5.900-.8z"/>',
    sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11"/>'
  };

  init() {
    setGameHeader('Kelime Kartları', 'Anlamı için karta dokunun');
    window.addEventListener('keydown', this.keyHandler);
    window.addEventListener('resize', this.resizeHandler);
    // Örnek cümle: inmezse kart cümlesiz çalışır
    SentenceBank.load().then(() => { if (!this.closed) this.fillSentence(); });
    // Eş/zıt anlamlıların Türkçesi: o sırada açıksa satırlar yerinde dolar, inmezse yalnız İngilizcesi yazar
    ExtraMeanings.load().then(() => { if (!this.closed && this.view === 'syn' && this.card) this.renderArea(); });
    // Yazı tipi geç inerse satırlar değişir: kartın boyu yeniden ölçülür
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!this.closed) this.size(); });
    // Cümle yazı tipi önceden iner: ilk "Cümlede gör"de yazı gözün önünde değişmesin
    if (document.fonts && document.fonts.load) ['500', '700'].forEach(w => document.fonts.load(`${w} 20px Literata`, 'ağ').catch(() => {}));
    if (this.skipSetup) this.startDeck();
    else this.renderSetup();
  }

  get stage() { return document.getElementById('game-stage'); }
  get root() { return document.getElementById('wk'); }
  get card() { return document.getElementById('wk-card'); }
  get entry() { return this.queue[this.currentIndex]; }
  get knownCount() { return this.looked.size; }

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
          <button type="button" class="wk-round" id="wk-exit" data-tap-free aria-label="Menüye dön">${this.icon('back')}</button>
          ${middle}${right}
        </div>
        ${body}
        <div class="wk-foot" id="wk-foot">${foot}</div>
      </div></div>`;
    TapGuard.arm(this.root);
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
      <button type="button" class="fc-opt ${active ? 'active' : ''}" aria-pressed="${active}" ${title ? `aria-label="${title}"` : ''} data-group="${group}" data-value="${value}">${label}</button>`;
    const now = this.activeMode();
    const mode = (m) => {
      const n = this.modeWords(m).length, l = m.levels;
      return `<button type="button" class="fc-opt fc-mode ${m === now ? 'active' : ''}" aria-pressed="${m === now}" data-group="mode" data-value="${m.id}" ${n ? '' : 'disabled'}>
        ${m.name}<span>${l.length === 5 ? 'Bütün seviyeler' : `Seviye ${l.join('-')}`}</span></button>`;
    };
    const ok = this.frame('<h1 class="wk-mid wk-title">Kelime Kartları</h1>', '', `
      <div class="wk-page fc-setup">
        ${ScopeTour.on ? (this.sourceWords ? '' : `<p class="wk-note">${ScopeTour.note('gösterilecek')}</p>`) : `<h2>Mod</h2>
        <div class="fc-opts">${FlashcardSettings.MODES.map(mode).join('')}</div>`}
        <h2>Yön</h2>
        <div class="fc-opts cols-3">
          ${opt('dir', 'en-tr', 'İng → Türk', s.dir === 'en-tr', 'İngilizceden Türkçeye')}
          ${opt('dir', 'tr-en', 'Türk → İng', s.dir === 'tr-en', 'Türkçeden İngilizceye')}
          ${opt('dir', 'mixed', 'Karışık', s.dir === 'mixed')}
        </div>
        ${ScopeTour.on ? '' : `<h2>Kart sayısı</h2>
        <div class="fc-opts cols-4">
          ${FlashcardSettings.SIZES.map(n => opt('size', n, n, s.size === n)).join('')}
        </div>`}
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
      : ScopeTour.on ? ScopeTour.take({ gameType: 'flashcards' })
      : uniqueByEn(WordProgress.order(uniqueByEn(this.modeWords(this.activeMode())), { gameType: 'flashcards', limit: this.settings.size }));
    this.queue = words.map(w => ({ word: w, dir: this.pickDir(w) }));
    this.currentIndex = 0;
    this.looked.clear();
    this.peeked.clear();
    this.saved.clear();
    this.stageBefore = new Map(words.map(w => [String(w.id), WordProgress.stageOf(w)]));
    // Eş anlamlıların Türkçesini göstermek için tüm geçerli kelimeler (filtreden bağımsız)
    this.meaningOf = new Map();
    [...WordStore.getDistractorPool(), ...(WordStore.words || [])].forEach(w => {   // kapsam (YDS) açıkken de bütün liste
      const k = normEn(w && w.en);
      if (k && !this.meaningOf.has(k)) this.meaningOf.set(k, w.tr);
    });
    this.render();
  }

  // -------------------------------------------------------------- Kart çizimi
  levelOf(word) { return Math.min(5, Math.max(1, Number(word.ydsLevel) || 1)); }
  colorLevel(word) { return WkCard.color(word); }
  // Eş (en çok 5) ve zıt (en çok 3) anlamlılar; kelimenin kendisi ve tekrarlar ayıklanır
  relatives(word) {
    const own = normEn(word.en);
    const clean = (list, max) => {
      const l = (Array.isArray(list) ? list : []).map(x => String(x || '').trim()).filter(x => x && normEn(x) !== own);
      return l.filter((x, i) => l.findIndex(y => normEn(y) === normEn(x)) === i).slice(0, max);
    };
    const syn = clean(word.synonyms, 5), ant = clean(word.antonyms, 3);
    return syn.length || ant.length ? { syn, ant, name: !ant.length ? 'Eş anlamlılar' : !syn.length ? 'Zıt anlamlılar' : 'Eş ve zıt anlamlılar' } : null;
  }
  // Satır: İngilizcesi ve Türkçesi yan yana. Önce bu başlığa özel karşılık, sonra listedeki anlam, listede yoksa ek dosyadaki; hiçbir anlam kısaltılmaz.
  relativeRow(x) {
    const tr = ExtraMeanings.pair(this.entry.word.en, x) || (this.meaningOf && this.meaningOf.get(normEn(x))) || ExtraMeanings.get(x);
    return `<div class="kd-w"><b lang="en">${escapeHtml(x)}</b>${tr ? `<span>${(Meanings.cut(tr, ';') || [tr]).map(g => `<i>${trHtml(g)}</i>`).join('')}</span>` : ''}</div>`;
  }

  barHtml() {
    const n = this.queue.length, i = this.currentIndex;
    return `<div class="wk-mid wk-bar" role="img" aria-label="Kart ${i + 1} / ${n}"><i><b style="width:${(i / n) * 100}%"></b></i><span>${i + 1}/${n}</span></div>`;
  }

  static BRANCH = ['#5f9bd6', '#5fae7e', '#d2a33f', '#b07cc0', '#d9826b'];

  get toTr() { return this.entry.dir === 'en-tr'; }
  // Dal başına bir anlam grubu (";"); Türkçeden İngilizceye tek dal: kelimenin kendisi
  get groups() {
    if (!this.toTr) return [this.entry.word.en];
    const full = String(this.entry.word.tr || '').trim();
    return (Meanings.cut(full, ';') || [full]).flatMap(g => Meanings.apart(g));
  }

  render() {
    if (!this.stage) return;
    if (!this.queue.length) {
      this.frame('<div class="wk-mid"></div>', '', '<div class="wk-page"><h1>Kelime bulunamadı</h1><p>Çalışılacak kelime yok.</p></div>', '');
      return;
    }
    const entry = this.entry, word = entry.word;
    this.isFlipped = false;
    this.view = 'mean';          // 'mean' | 'sent' | 'syn'
    updateGameScore(this.knownCount);
    const bar = this.barAt || 0, from = this.from || '';
    this.from = '';
    const behind = [2, 1].map(d => { const n = this.queue[this.currentIndex + d]; return n ? `<div class="wk-next" style="--d:${d}" data-level="${this.colorLevel(n.word)}"></div>` : ''; }).join('');
    const ok = this.frame(this.barHtml(), '', `<div class="wk-scene kd-scene" id="wk-scene">${behind}
        <div class="wk-card kd ${from}" id="wk-card" data-level="${this.colorLevel(word)}">
          <div class="kd-top">${WkCard.info(word, this.levelOf(word))}<div class="kd-head" id="kd-head"></div></div>
          <div class="kd-area" id="kd-area"></div>
          <button type="button" class="kd-turn-btn" id="fc-turn-btn" aria-label="Kartı çevir">${this.icon('turn')}${this.peeked.size ? '' : '<span>Karta dokunun</span>'}</button>
          ${this.relatives(word) ? '<button type="button" class="wk-open kd-syn-btn" id="fc-syn-btn"><span></span></button>' : ''}
        </div></div>`, '');
    this.on('fc-turn-btn', () => this.turn());
    this.on('fc-syn-btn', () => this.show(this.view === 'syn' ? 'mean' : 'syn', 'fc-syn-btn'));
    if (!ok) return;
    this.fillSentence();
    this.size();
    this.draw();
    this.bindCard();
    this.barAt = this.currentIndex / this.queue.length;
    const fill = this.root.querySelector('.wk-bar b');
    if (fill) { fill.style.width = `${bar * 100}%`; void fill.offsetWidth; fill.style.width = `${this.barAt * 100}%`; }
    if (this.settings.autoSpeak && this.toTr) this.speakSoon(word);
  }

  // Kartın boyu: genişliğin 1,618 katı (altın oran), ekrana sığmıyorsa sığdığı kadar
  size() {
    const s = document.getElementById('wk-scene');
    if (s && s.classList.contains('kd-scene')) s.style.setProperty('--h0', `${Math.min(s.clientHeight, Math.round(s.clientWidth * 1.618))}px`);
  }

  fillSentence() {
    const entry = this.entry;
    if (!document.getElementById('kd-area') || !entry || entry.sentence) return;
    entry.sentence = SentenceBank.get(entry.word);
    if (entry.sentence) this.renderFoot();
  }

  draw(fresh) {
    if (!this.card) return;
    this.card.classList.toggle('front', !this.isFlipped);
    this.renderHead();
    this.renderArea(fresh);
    this.renderFoot();
    const syn = document.getElementById('fc-syn-btn');
    if (syn) {
      syn.firstElementChild.textContent = this.view === 'syn' ? 'Anlamlara dön' : this.relatives(this.entry.word).name;
    }
  }

  renderHead() {
    const box = document.getElementById('kd-head'), word = this.entry.word;
    if (!box) return;
    const listen = `<button type="button" class="wk-sound" id="fc-say" aria-label="Dinle" title="Dinle (S)">${this.icon('sound')}</button>`;
    if (this.toTr) {
      const len = Math.max(6, ...String(word.en).split(/[\s-]+/).map(x => x.length));
      box.innerHTML = `<div class="wk-word" lang="en" style="--len:${len};--max:${WkCard.fit(word.en, [58, 46, 36, 30, 26])}px">${escapeHtml(word.en)}</div>${word.ipa ? `<span class="wk-ipa">[${escapeHtml(word.ipa)}]</span>` : ''}${listen}`;
    } else {
      const full = askTr(word), ask = (Meanings.cut(full, ';') || [full]).flatMap(g => Meanings.apart(g)).join('; ');
      box.innerHTML = `<div class="kd-ask" style="font-size:${WkCard.fit(ask, [32, 28, 23, 19, 17])}px">${Meanings.html(ask)}</div>`;   // İngilizcesi arka yüzde, dinleme düğmesi onun yanında (renderArea)
    }
    this.on('fc-say', () => AudioService.speak(word.en));
  }

  renderArea(fresh) {
    const area = document.getElementById('kd-area');
    if (!area) return;
    const entry = this.entry, word = entry.word, s = entry.sentence, top = area.scrollTop;
    const row = (j, body) => `<div class="kd-r" style="--n:${FlashcardsGame.BRANCH[j % 5]};z-index:${40 - j}">${body}</div>`;
    if (this.view === 'sent' && s) {
      area.innerHTML = `<div class="kd-list kd-sent ${fresh ? 'new' : ''}">
        ${row(0, `<div class="kd-label"><span>İngilizce cümle</span><button type="button" class="wk-sound" id="wk-sent-say" aria-label="Cümleyi dinle" title="Cümleyi dinle">${this.icon('sound')}</button></div><p class="wk-en" lang="en">${SentenceBank.filled(s)}</p>`)}
        ${row(1, `<div class="kd-label"><span>Türkçe karşılığı</span></div><p class="wk-tr">${TrMark.html(word.tr, s.tr)}</p>`)}</div>`;
      this.on('wk-sent-say', () => AudioService.speak(SentenceBank.plain(s)));
    } else if (this.view === 'syn' && this.relatives(word)) {
      const { syn, ant } = this.relatives(word), blue = '#5f9bd6', brick = '#d9826b';
      const head = (z) => `<div class="kd-h ${z ? 'z' : ''}"><span aria-hidden="true">${z ? '↔' : '≈'}</span><div><h3>${z ? 'Zıt anlamlıları' : 'Eş anlamlıları'}</h3><p>${z ? 'Anlamı ters olan kelimeler' : 'Anlamı yakın olan kelimeler'}</p></div></div>`;
      const list = (l) => l.map(x => this.relativeRow(x)).join('');
      const branch = (n, color, body) => `<div class="kd-r" style="--n:${color};z-index:${40 - n}">${body}</div>`;
      // Zıddı yoksa her eş anlamlı kendi dalında durur
      area.innerHTML = `<div class="kd-list kd-syn ${fresh ? 'new' : ''}">${!ant.length
        ? syn.map((x, i) => branch(i, FlashcardsGame.BRANCH[i % 4], (i ? '' : head(false)) + this.relativeRow(x))).join('')
        : (syn.length ? branch(0, blue, head(false) + list(syn)) : '') + branch(1, brick, head(true) + list(ant))}</div>`;
    } else {
      const groups = this.groups;
      const mean = (g) => this.toTr ? (Meanings.cut(g, ',') || [g]).map(x => Meanings.part(x)).join(', ') : `<span lang="en">${escapeHtml(g)}</span>`;
      const say = this.toTr ? '' : `<button type="button" class="wk-sound" id="fc-say" aria-label="Dinle" title="Dinle (S)">${this.icon('sound')}</button>`;
      // Ön yüzde anlam DOM'da da yoktur
      area.innerHTML = !this.isFlipped ? '' : `<div class="kd-list ${fresh ? 'new' : ''}">${groups.map((g, j) => row(j, `<span class="kd-mean">${mean(g)}</span>${j ? '' : say}`)).join('')}</div>
        ${hardWordLearnButtonHtml(word)}`;
      if (!this.toTr) this.on('fc-say', () => AudioService.speak(word.en));
      if (window.lucide) window.lucide.createIcons();   // "Bunu Öğrendim" düğmesinin simgesi
    }
    area.scrollTop = fresh === true ? 0 : top;
    area.onscroll = () => area.classList.toggle('more', area.scrollHeight - area.clientHeight - area.scrollTop > 6);
    this.fitCard();
    // Yazı tipi ilk kez iniyorsa satırlar değişir
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (!this.closed) this.fitCard(); });
  }

  // Hiçbir şey kesilmesin, üst üste binmesin: kelime kendi yerine sığana kadar küçülür; arka yüz uzunsa önce cümle yazısı
  // (iki dil birlikte, en az 16), sonra kelimenin yeri daralır (`dar`). Yine sığmazsa kart içi kayar.
  fitCard() {
    const area = document.getElementById('kd-area'), head = document.getElementById('kd-head'), card = this.card;
    if (!area || !head || !card) return;
    const list = area.querySelector('.kd-sent'), full = () => area.scrollHeight > area.clientHeight + 1;
    const fits = () => [21, 19.5, 18, 17, 16].some(s => { list.style.setProperty('--s', `${s}px`); return !full(); });
    const word = () => {
      const el = head.firstElementChild;
      if (!el) return;
      const over = () => head.scrollHeight > head.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1, base = el.dataset.px || (el.dataset.px = parseFloat(getComputedStyle(el).fontSize));
      el.style.fontSize = '';
      if (!this.toTr) el.style.fontSize = `${base}px`;
      let px = parseFloat(getComputedStyle(el).fontSize);
      while (px > 16 && over()) el.style.fontSize = `${px = Math.max(16, px - 2)}px`;
      card.classList.toggle('uzun', over());   // en küçük yazıyla da sığmayan soru daha çok yer alır
    };
    card.classList.remove('dar', 'uzun', 'cumle');
    word();
    if (this.isFlipped && (list ? !fits() : full())) { card.classList.add('dar'); card.classList.toggle('cumle', !!list); word(); if (list) fits(); }
    // Kelime ve Türkçesi yan yana sığmıyorsa Türkçesi alt satıra iner
    area.querySelectorAll('.kd-w').forEach(w => { w.classList.remove('alt'); if (w.scrollWidth > w.clientWidth + 1) w.classList.add('alt'); });
    if (area.onscroll) area.onscroll();
  }

  // Düğmeler yerinden oynamaz: üstte ← →, altta Favorilere ekle (önde tek başına), arkada solunda Cümlede gör
  renderFoot() {
    const foot = document.getElementById('wk-foot'), entry = this.entry;
    if (!foot || !entry) return;
    const fav = WordStore.isInStudyList(entry.word.en), had = document.activeElement && foot.contains(document.activeElement) ? document.activeElement.id : '';
    foot.classList.add('kd-foot');
    foot.innerHTML = `
      <button type="button" id="prev-card-btn" class="kd-arrow" data-tap-fast aria-label="Önceki kart" title="Önceki kart (←)" ${this.currentIndex ? '' : 'disabled'}>${this.icon('left')}</button>
      <button type="button" id="mark-known-btn" class="kd-arrow" data-tap-fast aria-label="Sıradaki kart" title="Sıradaki (→)">${this.icon('right')}</button>
      ${this.isFlipped
        ? `<button type="button" id="fc-sent-btn" class="wk-dark" aria-pressed="${this.view === 'sent'}" ${entry.sentence ? '' : 'disabled'}>${this.view === 'sent' ? 'Cümleyi gizle' : 'Cümlede gör'}</button>`
        : ''}
      <button type="button" id="fc-star-btn" class="wk-dark ${fav ? 'on' : ''}" aria-pressed="${fav}">${this.icon('star')}<span>${fav ? 'Favorilerde' : 'Favorilere ekle'}</span></button>`;
    this.on('prev-card-btn', () => this.back());
    this.on('mark-known-btn', () => this.next());
    this.on('fc-sent-btn', () => this.show(this.view === 'sent' ? 'mean' : 'sent', 'fc-sent-btn'));
    this.on('fc-star-btn', () => { toggleStudyListHandler(entry.word.en); this.renderFoot(); });
    if (had && document.getElementById(had)) document.getElementById(had).focus({ preventScroll: true });
  }

  speakSoon(word) {
    clearTimeout(this.speakTimer);
    this.speakTimer = setTimeout(() => { if (this.entry && this.entry.word === word) AudioService.speak(word.en); }, 350);
  }

  // Çift dokunuş, az önce değişen yere sayılmaz: kartın içi ve adı değişen düğme (← → beklemez)
  guard(id) {
    TapGuard.arm(document.getElementById('wk-scene'));
    TapGuard.arm(document.getElementById(id));
  }

  // Hızlı geçen kullanıcının yeni karta ilk dokunuşu yutulmasın
  moved() { const s = document.getElementById('wk-scene'); if (s) s.tapMoved = true; }

  bindCard() {
    // Sola kaydırma = sıradaki, sağa = önceki; dokunma kartı çevirir (çift dokunuş da bir kez çevirir)
    // Sahneye bağlanır: dönerken daralan kartın yanına düşen parmak da sayılır
    WkCard.bind(document.getElementById('wk-scene'), { busy: () => this.busy, flipped: () => true,
      swipe: (right) => { if (!right) this.next(); else if (this.currentIndex) this.back(); else WkCard.pull(0, 0); },
      tap: () => this.turn() });
  }

  // Kart kendi ekseninde döner (2D: daralır, yüz değişir, açılır). Ön ↔ arka; yeri ve boyu değişmez.
  turn() {
    if (this.busy || this.pendingTurn || !this.card) return;
    const swap = () => {
      const back = !this.isFlipped;
      this.isFlipped = back;
      this.view = 'mean';
      if (back) this.peeked.add(String(this.entry.word.id));
      this.draw(true);
      this.guard('fc-sent-btn');
      this.softFoot();
      // Türkçeden İngilizceye: cevap açılınca seslendir
      if (back && this.settings.autoSpeak && !this.toTr) this.speakSoon(this.entry.word);
    };
    if (this.reduced) { swap(); return; }
    const card = this.card;
    card.querySelectorAll('.new').forEach(e => e.classList.remove('new'));   // kd-open kalkınca yeniden oynamasın
    card.classList.remove('kd-in', 'kd-open');
    card.classList.add('kd-close');
    // Dönerken basılan ← → boşa gitmez: dönüş hemen tamamlanır (next / back çağırır)
    this.pendingTurn = () => {
      clearTimeout(this.turnTimer);
      this.pendingTurn = null;
      if (this.closed || this.card !== card) return;
      swap();
      card.classList.remove('kd-close');
      card.classList.add('kd-open');
    };
    this.turnTimer = setTimeout(this.pendingTurn, 140);
  }

  next() {
    if (this.pendingTurn) this.pendingTurn();
    const entry = this.entry;
    if (this.busy || !entry) return;
    const word = entry.word, id = String(word.id);
    this.busy = true;
    // Kart ölçmez: anlamı açılmadan geçilen kelime hiç kaydedilmez
    if (this.peeked.has(id)) {
      this.looked.add(id);
      if (!this.saved.has(id)) { this.saved.add(id); WordStore.recordSuccess(word.id, 'flashcards', 'card'); }
    }
    updateGameScore(this.knownCount);

    const card = this.card;
    const go = () => { this.busy = false; this.advance(); this.moved(); };
    if (!card || this.reduced) { this.flyTimer = setTimeout(go, 120); return; }
    this.leave(-1, go);
  }

  // Kesintisiz geçiş: yeni kart hemen altta durur, eski kart onun üstünden 28 px kayıp solar. Arada boşluk kalmaz;
  // kartın boyu, çubuk ve düğmeler oynamaz.
  leave(dir, go) {
    const old = this.card, x = getComputedStyle(old).getPropertyValue('--x').trim() || '0px', side = this.isFlipped;
    const ghost = old.cloneNode(true), pressed = performance.now();
    [ghost, ...ghost.querySelectorAll('[id]')].forEach(e => e.removeAttribute('id'));
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    ghost.classList.remove('kd-close', 'kd-open', 'kd-in');
    ghost.classList.add('kd-ghost');
    ghost.querySelectorAll('.new').forEach(e => e.classList.remove('new'));
    const scroll = document.getElementById('kd-area').scrollTop;
    this.from = 'kd-in';
    go();
    const scene = document.getElementById('wk-scene');
    if (!scene || !this.card || this.card === old) return;
    scene.appendChild(ghost);
    ghost.querySelector('.kd-area').scrollTop = scroll;
    this.root.tapGuardAt = pressed;
    if (side) this.softFoot();
    const end = () => ghost.remove();
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' });
    ghost.animate([{ transform: `translateX(${x})` }, { transform: `translateX(calc(${x} ${dir < 0 ? '-' : '+'} 28px))` }],
      { duration: FlashcardsGame.MOVE, easing: FlashcardsGame.EASE, fill: 'forwards' }).finished.then(end, end);
  }

  // Alttaki ikinci sıra yüz değişince birden değil, kartla birlikte yumuşakça değişir
  softFoot() {
    if (this.reduced) return;
    document.querySelectorAll('#wk-foot .wk-dark').forEach(b => b.animate([{ opacity: .25 }, { opacity: 1 }], { duration: FlashcardsGame.MOVE, easing: FlashcardsGame.EASE }));
  }

  // Arka yüzde görünüm değişince (anlam / cümle / eş anlamlı) kelime yerinden zıplamaz, yeni yerine kayar; içerik solarak gelir
  show(view, id) {
    const spots = () => [...document.querySelectorAll('#kd-head > *')].map(e => ({ e, r: e.getBoundingClientRect() }));
    const from = spots();
    this.view = view;
    this.card.classList.remove('kd-in', 'kd-open');
    this.draw(true);
    this.guard(id);
    if (this.reduced) return;
    const head = document.getElementById('kd-head');
    spots().forEach(({ e, r: b }, n) => {
      const a = from[n] && from[n].r;
      if (!a || !a.width || !b.width) return;
      const k = a.height / b.height || 1, dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) + Math.abs(dy) <= 1 && Math.abs(k - 1) <= .02) return;
      head.style.overflow = 'visible';   // kayarken kesilmesin
      const end = () => { head.style.overflow = ''; };
      e.animate([{ transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${k})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: FlashcardsGame.MOVE, easing: FlashcardsGame.EASE }).finished.then(end, end);
    });
  }

  back() {
    if (this.pendingTurn) this.pendingTurn();
    if (this.busy || this.currentIndex === 0) return;
    const go = () => { this.busy = false; this.currentIndex--; this.render(); this.moved(); };
    if (!this.card || this.reduced) { go(); return; }
    this.leave(1, go);
  }

  advance() {
    if (this.currentIndex < this.queue.length - 1) {
      this.currentIndex++;
      this.render();
    } else {
      if (WordProgress.flush) WordProgress.flush();
      this.renderComplete();
    }
  }

  onKey(e) {
    // Basılı tutulan tuş ve Ctrl/Alt kısayolları (ör. Alt+← = önceki sayfa) sayılmaz
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || this.busy || !this.card) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    const k = String(e.key || '').toLowerCase();
    if (k === ' ' || k === 'enter') {
      if (t && t.closest && t.closest('button')) return;   // klavyeyle seçilmiş düğme kendi işini yapar
      e.preventDefault();
      this.turn();
    } else if (k === 'arrowright') { e.preventDefault(); this.next(); }
    else if (k === 'arrowleft' || k === 'b') { e.preventDefault(); this.back(); }
    else if (k === 's') { if (this.isFlipped || this.toTr) AudioService.speak(this.entry.word.en); }   // cevabı söylemesin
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
    // Sayılar ve liste yalnızca anlamına bakılan kartlardır: açılmadan geçilen kart hiçbir yerde sayılmaz
    this.queue.forEach(e => { const id = String(e.word.id); if (this.looked.has(id) && !seen.has(id)) { seen.add(id); words.push(e.word); } });
    const { moved, dueSoon } = this.progressSummary(words), none = !words.length;
    const row = (w) => `<div class="wk-row"><b lang="en">${escapeHtml(w.en)}</b><span>${trHtml(w.tr)}</span></div>`;
    const ok = this.frame('<h1 class="wk-mid wk-title">Deste bitti</h1>', '<button type="button" id="fc-settings" class="wk-link">Ayarlar</button>', `
      <div class="wk-page wk-end">
        ${none ? '<h2>Kartları çevirmediniz</h2><p class="wk-note">Anlamını görmek için karta dokunun. Çevrilmeyen kart sayılmaz.</p>'
          : `<div class="wk-num">${this.looked.size}</div>
        <p>kelimeye baktınız</p>`}
        ${ScopeTour.on && !none ? `<p class="wk-note">${ScopeTour.left().replace('Sorulmayan', 'Bakılmayan').replace('soruldu', 'gösterildi')}.</p>` : ''}
        ${words.length ? `<dl><div><dt>Yeni tanıştığınız</dt><dd>${moved}</dd></div><div><dt>Yarına kadar tekrar edilecek</dt><dd>${dueSoon}</dd></div></dl>
        <h2>Baktığınız kelimeler</h2>
        <div class="wk-rows">${words.map(row).join('')}</div>` : ''}
        ${none ? '' : `<p class="wk-note">Kartlar bir kelimeyi en çok "${WordProgress.STAGE_NAMES[1]}" aşamasına taşır. Sonrası için test oyunlarını oynayın.</p>`}
      </div>`, '');
    if (!ok) return;
    document.getElementById('wk-foot').outerHTML = endFoot({ home: 'fc-home', again: 'fc-new-deck', label: ScopeTour.on ? ScopeTour.button() : 'Yeni deste', tour: none || ScopeTour.more });   // hiç bakılmadıysa sarı düğme yeniden açmaktır
    this.on('fc-home', () => closeGame());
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
    clearTimeout(this.turnTimer);
    clearTimeout(this.speakTimer);
    window.removeEventListener('keydown', this.keyHandler);
    window.removeEventListener('resize', this.resizeHandler);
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
  // Yakın seviyeden şık: kolay kelimenin yanında çok ileri kelime durursa cevap eleyerek bulunur
  const L = Number(correctWord.ydsLevel) || 0, near = (list) => { const s = shuffleArray(list); return L ? [...s.filter(w => Math.abs((w.ydsLevel || L) - L) < 2), ...s.filter(w => Math.abs((w.ydsLevel || L) - L) > 1)] : s; };
  for (const w of [...near(samePos), ...near(otherPos)]) {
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
// moda uygun oyunlar (SYN_GAMES) gösterilir; Çoktan Seçmeli, Günlük Tekrar ve İnfilak
// kelimenin Türkçesi yerine İngilizce eş anlamlısını sorar ve yalnızca eş anlamlısı kayıtlı kelimeleri kullanır.
const SYN_GAMES = ['flashcards', 'multiple-choice', 'review-center', 'fill-blanks', 'time-attack', 'matching'];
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
  ExtraMeanings.load();   // açıklamada, listede olmayan eş anlamlının Türkçesi için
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
function synonymPairText(q) {
  const tr = ExtraMeanings.pair(q.word.en, q.correct) || q.correctTr || ExtraMeanings.get(q.correct);
  return `${q.word.en} ≈ ${q.correct}${tr ? ` (${tr})` : ''}`;
}
function synonymExplainText(q) { return `${synonymPairText(q)} · ${q.word.en} = ${q.word.tr}`; }

// --- Çoktan Seçmeli Test Ayarları (localStorage'da kalıcı) ---
// Belirli kelimelerle açılan oyun (YDS): mod ve sayı sorulmaz, seçilen kelimelerin hepsi sırayla sorulur.
// Çok kelime en çok 60'lık eşit turlara bölünür; sorulanlar kapsamda durur, oyun kapanınca unutulur.
const ScopeTour = {
  MAX: 60,
  get on() { return !!WordStore.scope; },
  // Bitirilecek parça (scope.part): kaçan kelime aynı oyunun sonunda bilinene kadar yeniden sorulur. scope.left(): daha bilinmemiş kelimeler
  get part() { return this.on && !!WordStore.scope.part; },
  // scope.rank: günün bütün kelimeleri soruluyorsa sıra (küçük önce); aynı sıradakiler karışıktır
  get ranked() { return this.on && !!WordStore.scope.rank; },
  // Bu oyunda az önce sorulan kelime kendi sırasının en sonuna, bakılmamışların da arkasına geçer: her turda aynı kelimeler gelmez
  sorted(list) {
    const asked = WordStore.scope.asked, r = new Map(list.map(w => [w, WordStore.scope.rank(w) + (asked && asked.has(WordProgress.key(w)) ? 1.5 : 0)]));
    return shuffleArray(list.slice()).sort((a, b) => r.get(a) - r.get(b));
  },
  mark(w) { const s = WordStore.scope; if (s) (s.asked || (s.asked = new Set())).add(WordProgress.key(w)); },
  // Parçada kaçan kelime aynı oyunda en çok 3 kez daha sorulur; bilinmezse parçada kalır, sarı düğmeyle yeniden gelir
  REPEATS: 3,
  // Sonda tek kelime kalınca aynı soru üst üste gelmesin: araya bu turda sorulmuş başka kelimeler girer
  between(list, word, wait) { return shuffleArray(uniqueWords(list).filter(w => w !== word)).slice(0, Math.max(0, 2 - wait)); },
  rest() {
    const s = WordStore.scope, asked = s.asked || (s.asked = new Set());
    return uniqueWords(s.words).filter(w => !asked.has(WordProgress.key(w)));
  },
  tours(n) { return Math.max(1, Math.ceil(n / this.MAX)); },
  take(opts) {
    let rest = this.rest();
    if (!rest.length) { WordStore.scope.asked.clear(); rest = this.rest(); }
    const n = Math.ceil(rest.length / this.tours(rest.length)), out = this.ranked ? this.sorted(rest).slice(0, n) : WordProgress.order(rest, { ...opts, limit: n, size: n });
    out.forEach(w => WordStore.scope.asked.add(WordProgress.key(w)));
    return out;
  },
  note(verb) {
    const n = uniqueWords(WordStore.scope.words).length, t = this.tours(n), say = n.toLocaleString('tr');
    return t === 1 ? `Seçtiğiniz ${say} kelimenin hepsi ${verb}.` : `Seçtiğiniz ${say} kelimenin hepsi ${verb}: ${t} tur, her turda en çok ${Math.ceil(n / t)} kelime.`;
  },
  left() { const n = this.rest().length; return n ? `Sorulmayan ${n.toLocaleString('tr')} kelime kaldı` : 'Bütün kelimeler soruldu'; },
  get more() { return this.on && this.rest().length > 0; },
  button() { return this.rest().length ? 'Sıradaki tur' : 'Baştan başla'; }
};

// Bütün oyun sonlarında aynı düğmeler. Kaçan kelime varsa sarı düğme "Kaçırdıklarımı çalış", altında "Bitir" (oyun, açıldığı bölüme döner),
// yeni tur en altta bağlantı. Kaçan yoksa sarı düğme "Bitir". tour: YDS'den açılan oyunda sorulmamış kelime kaldıysa "Sıradaki tur" öndedir.
function endFoot({ missed, study, home, again, label, tour = false }) {
  const main = (id, text) => `<button type="button" id="${id}" class="wk-main">${text}</button>`;
  const dark = (id, text) => `<button type="button" id="${id}" class="wk-dark">${text}</button>`;
  const link = (id, text) => `<div class="ls-links"><button type="button" id="${id}" class="wk-link">${text}</button></div>`;
  const STUDY = 'Kaçırdıklarımı çalış';
  // Parça bittiyse kaçanlar da oyunun içinde bilinmiştir: sırada ekrana dönmek var
  if (ScopeTour.part && !tour) return `<div class="ls-foot">${main(home, 'Bitir')}${dark(again, label)}${missed ? link(study, STUDY) : ''}</div>`;
  return `<div class="ls-foot">${tour ? main(again, label) + dark(home, 'Bitir') + (missed ? link(study, STUDY) : '')
    : missed ? main(study, STUDY) + dark(home, 'Bitir') + link(again, label)
    : main(home, 'Bitir') + dark(again, label)}</div>`;
}

const QuizSettings = {
  KEY: 'mc_quiz_settings_v1',
  direction: 'en-to-tr', // 'en-to-tr' | 'tr-to-en' | 'mixed'
  shortcutsEnabled: true,
  size: 15,
  mode: 'rastgele',         // FlashcardSettings.MODES'tan biri
  SIZES: [10, 15, 25, 60],   // 60 = bir günün yeni kelimeleri tek turda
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
// Aynı İngilizce kelimenin iki kaydı (kütüphane + kullanıcının kendi eklediği) turda bir kez sorulsun
function uniqueWords(list) {
  const seen = new Set();
  return list.filter(w => { const k = WordProgress.key(w); if (!k || seen.has(k)) return false; seen.add(k); return true; });
}

// Tam ekran 2D oyun çerçevesi (.mq): Çoktan Seçmeli ve İnfilak ortak kullanır.
// Alt sınıf isterse this.cls (ek sınıf) ve this.back (kalıcı arka katman) verir.
class MqScreen {
  static ICONS = {
    ok: '<path d="M4 12.500l5.500 5.500L20 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>',
    flag: '<path d="M6 21V4h12l-3 4.500 3 4.500H6"/>'
  };

  // ---------------------------------------------------------------- Çerçeve
  get root() { return document.getElementById('mq'); }

  icon(name) {
    const d = MqScreen.ICONS[name] || FlashcardsGame.ICONS[name];
    return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  }

  levelOf(word) { return Math.min(5, Math.max(1, Number(word && word.ydsLevel) || 1)); }

  // Çerçeve bir kez kurulur, yalnızca içi değişir (ekran okuyucunun canlı bölgesi kalıcı olmalı)
  frame(level, html) {
    const stage = document.getElementById('game-stage');
    if (!stage) return false;
    // Önceki oyunun çerçevesi sahnede kalmış olabilir: yalnızca kendi kurduğumuz kullanılır
    if (!this._root || this._root !== this.root) {
      stage.innerHTML = `<div class="wk mq ${this.cls || ''}">${this.back || ''}<div class="mq-in" id="mq"></div><p class="mq-sr" id="mq-live" aria-live="polite"></p></div>`;
      this._root = this.root;
    }
    const root = this.root;
    root.dataset.level = level;
    root.innerHTML = html;
    TapGuard.arm(root);
    this.on('mq-exit', () => (this.leave ? this.leave() : closeGame()));
    return true;
  }

  on(id, fn) {
    const el = document.getElementById(id);
    // Fareyle/dokunarak basılan düğmede odak kalmasın: Enter yine "Devam" desin
    if (el) el.addEventListener('click', (e) => { if (e.detail) el.blur(); fn(e); });
  }

  say(text) { const el = document.getElementById('mq-live'); if (el) el.textContent = text; }

  // ---------------------------------------------------------------- Ortak parçalar (Kolaydan Zora, Günlük Tekrar)
  _listenHtml(id) { return `<button type="button" class="mq-round" id="${id}" aria-label="Dinle" title="Dinle (R)">${this.icon('sound')}</button>`; }

  // Boşluklu cümle soru başlığı
  _blankHtml(s) { return `<h1 class="ls-sent"><span lang="en">${escapeHtml(s.text).replace('_', '<span class="ls-gap" role="img" aria-label="boşluk"></span>')}</span></h1>`; }

  _sentencePair(s) { return `<p lang="en">${SentenceBank.filled(s)}</p><p>${escapeHtml(s.tr)}</p>`; }

  // Açıklamada seçilen yanlış şık ve anlamı; met: ilk tanışma, hata gibi gösterilmez
  _chosenHtml(o, met = false) {
    const cw = o.word, tr = cw ? cw.tr : o.tr;
    return `<div class="mq-chosen">${met ? '' : this.icon('x')}<div><strong>${met ? 'Yeni bir kelime' : 'Yanlış'}. Seçtiğiniz:</strong><span>${escapeHtml(cw ? cw.en : o.text)}${tr ? ` = ${trHtml(tr)}` : ''}</span></div></div>`;
  }

  // Sonuç listesinin satırı
  _missHtml(w, note = '') { return `<div class="mq-miss"><div><b lang="en">${escapeHtml(w.en)}</b>${Meanings.html(w.tr)}${note ? `<small>${note}</small>` : ''}</div></div>`; }

  // Cevaptan sonra şıklar: doğrusu dolar (✓), seçilen yanlışın üstü çizilir (✗). DOM'da cevaptan önce işaret yoktur.
  _mark(id, options, i) {
    const list = document.getElementById(id);
    if (!list) return;
    list.classList.remove('mq-enter');
    list.querySelectorAll('.mq-opt').forEach((b, k) => {
      const right = options[k].ok || options[k].correct;
      b.disabled = true;
      b.classList.add(right ? 'correct' : k === i ? 'wrong' : 'dim');
      if (right || k === i) b.querySelector('em').innerHTML = this.icon(right ? 'ok' : 'x');
    });
  }

  // Doğru cümle sorusu: cümle tamamlanır, çevirisi ve "Devam" gelir, yalnızca doğru şık kalır
  _showSentence({ sentence, word, listId, askId, note, listenId, mainId, bind }) {
    const h = this.root && this.root.querySelector('.mq-word h1'), ask = document.getElementById(askId);
    if (!h || !ask) return;
    this.root.querySelectorAll('.mq-opt.dim, .ls-need').forEach(b => b.remove());
    h.innerHTML = `<span lang="en">${SentenceBank.filled(sentence)}</span>`;
    ask.innerHTML = `<span>${note}</span>${this._listenHtml(listenId)}`;
    ask.insertAdjacentHTML('beforebegin', `<div class="ls-tr"><p>${escapeHtml(sentence.tr)}</p><div class="mn-card kr" data-level="${WkCard.color(word)}"><b lang="en">${escapeHtml(word.en)}</b>${Meanings.html(word.tr)}</div></div>`);
    this.root.insertAdjacentHTML('beforeend', `<button type="button" class="mq-main" id="${mainId}">Devam</button>`);
    bind();
    // Uzun cümle küçük ekrana sığmazsa şık kalkar (cevap zaten cümlede altı çizili); yazı kesilmez
    const opts = document.getElementById(listId), box = this.root.querySelector('.mq-word');
    opts.style.flexShrink = 0;
    this.fit();
    if (box.scrollHeight > box.clientHeight + 1) { opts.remove(); this.fit(); }
  }

  // Tur sayacı: toplam, seçilen soru sayısında sabit kalır. Araya giren tekrarda "Tekrar", asıl sorular bitince kalan tekrarlar
  // "Tekrar 1/3" yazar. Çubuk yalnızca asıl sorularla ilerler: tekrarda oynamaz, sondaki tekrarlarda dolu kalır.
  _count(unit) {
    const main = (list) => list.filter(e => !e.repeat).length, all = main(this.queue), n = main(this.queue.slice(0, this.index + 1));
    if (!this.queue[this.index].repeat) return { text: `${n}/${all}`, label: `${unit} ${n} / ${all}`, bar: n / all };
    const last = this.queue.reduce((k, e, i) => (e.repeat ? k : i), -1);
    const text = this.index > last ? `Tekrar ${this.index - last}/${this.queue.length - 1 - last}` : 'Tekrar';
    return { text, label: text.replace('/', ' / '), bar: n / all };
  }

  _countHtml(unit) {
    const c = this._count(unit);
    return `<div class="mq-bar" aria-hidden="true"><i style="transform:scaleX(${c.bar})"></i></div>
      <span class="mq-no" aria-label="${c.label}">${c.text}</span>`;
  }

  exitHtml() { return `<button type="button" class="mq-round" id="mq-exit" data-tap-free aria-label="Menüye dön">${this.icon('back')}</button>`; }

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
}

// Çoktan Seçmeli (2D, tam ekran): kelime bir mektubun üstünde, dört şık dört uzun pul.
//  * Doğruda pul zarfa yapışır ve damgalanır, kendiliğinden ilerler. Yanlışta doğrusu, cümle ve seçilenin anlamı gösterilir, "Devam" beklenir.
//  * Doğru/yanlış renkle değil işaret + yazıyla anlatılır (kırmızı/yeşil seviye renkleriyle karışır).
class MultipleChoiceGame extends MqScreen {
  static OPTION_COUNT = 4;
  static CORRECT_DELAY = 1000;      // doğru pul zarfta bu kadar görünür
  static SYN_CORRECT_DELAY = 1900;  // eş anlamlı modunda açıklamayı okumaya zaman
  static WRONG_DELAY = 650;         // yanlışta önce şıklar işaretlenir, sonra açıklama gelir
  // Pulların süsü; kelimeyle ilgisi yoktur, cevabı ele vermez
  static MOTIFS = [
    '<circle cx="46" cy="18" r="10"/><path d="M4 34q5-7 10 0t10 0 10 0 10 0 10 0 6 0V52H4z"/>',
    '<path d="M4 52 24 14l12 20 8-10 16 28z"/>',
    '<path d="M29 6v30H15zM34 14v22h13zM11 40h40l-6 12H17z"/>',
    '<path d="M14 50a11 11 0 0 1 1-22 15 15 0 0 1 28-3 13 13 0 0 1 5 25z"/><circle cx="54" cy="16" r="6"/>'
  ];
  constructor() {
    super();
    this.cls = 'mc';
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
    this.tries = new Map();   // parçada kaçan kelime → yanlış sayısı
    this.currentIndex = 0;
    this.base = Infinity;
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
    if (this.retryOnly || this.again) return 'practice';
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
        ${ScopeTour.on ? `<p class="mq-note">${ScopeTour.note('sorulacak')}</p>` : `<h2>Mod</h2>
        <div class="mq-modes">${FlashcardSettings.MODES.map(m => opt('mode', m.id, m.name, m === now, `<span>${range(m)}</span>`, !this.modeWords(m).length)).join('')}</div>`}
        ${this.synMode ? '<p class="mq-note">Eş Anlamlılarla Çalış açık: her soruda kelimenin eş anlamlısı sorulur.</p>' : `
        <h2>Yön</h2>
        <div class="mq-seg">${[['en-to-tr', 'İng → Türk'], ['tr-to-en', 'Türk → İng'], ['mixed', 'Karışık']].map(([v, l]) => opt('dir', v, l, s.direction === v)).join('')}</div>`}
        ${ScopeTour.on ? '' : `<h2>Soru sayısı <small id="quiz-from"></small></h2>
        <div class="mq-seg">${QuizSettings.SIZES.map(n => opt('size', n, n, s.size === n)).join('')}</div>`}
        ${mouse ? `<label class="mq-check"><input type="checkbox" id="quiz-shortcuts-toggle" ${s.shortcutsEnabled ? 'checked' : ''}><span>Klavyeyle cevapla (1-4, dinlemek için R)</span></label>` : ''}
      </div>
      <button type="button" class="mq-main" id="quiz-start">Başla</button>`)) return;
    const from = () => { if (!ScopeTour.on) document.getElementById('quiz-from').textContent = `${uniqueWords(this.modeWords(this.activeMode())).length.toLocaleString('tr')} kelimeden`; };
    from();
    this.root.querySelectorAll('[data-group]').forEach(btn => btn.addEventListener('click', () => {
      const g = btn.dataset.group, v = btn.dataset.value;
      this.root.querySelectorAll(`[data-group="${g}"]`).forEach(x => { x.classList.toggle('on', x === btn); x.setAttribute('aria-pressed', x === btn); });
      if (g === 'mode') s.mode = v; else if (g === 'dir') s.direction = v; else s.size = Number(v);
      s.save();
      from();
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

  // Parçada kaçan kelimeler asıl soruların arkasına eklenir; toplam değişmez
  get again() { return this.currentIndex >= this.base; }

  _topHtml() {
    const all = Math.min(this.base, this.words.length), again = this.again, n = again ? this.words.length - all : all, i = this.currentIndex + 1 - (again ? all : 0);
    return `<div class="mq-top">${this.exitHtml()}
      <div class="mq-bar" aria-hidden="true"><i style="transform:scaleX(${again ? 1 : i / n})"></i></div>
      <span class="mq-no" aria-label="${again ? 'Tekrar' : 'Soru'} ${i} / ${n}">${again ? 'Tekrar ' : ''}${i}/${n}</span>
      <button type="button" class="mq-round" id="quiz-star-btn">${this.icon('star')}</button></div>`;
  }

  _listenHtml() { return `<button type="button" class="mq-round" id="quiz-listen-btn" aria-label="Dinle">${this.icon('sound')}</button>`; }

  _motif(i) { return `<svg class="mc-motif" viewBox="0 0 64 56" fill="currentColor" aria-hidden="true">${MultipleChoiceGame.MOTIFS[i % 4]}</svg>`; }

  // Zarf: üstte pulun yeri, altında sorulan kelime. Cevaptan sonra yalnızca pulun yeri dolar, zarf yerinden oynamaz.
  _letterHtml(en, slot, title, extra = '') {
    return `<div class="mc-env">
        <div class="mq-word">
          <div class="mc-row"><div class="mc-side">${en ? this._listenHtml() : ''}</div><div class="mc-slot ${slot ? 'open' : ''}" id="mc-slot">${slot}</div></div>
          ${title}${extra}
        </div>
      </div>`;
  }

  _stampHtml(i, body, cls = '') { return `<div class="mc-stamp ${cls}" data-pul="${i % 4}"><div>${body}</div>${this._motif(i)}</div>`; }

  // Doğru pul zarfa yapışır. Yazısı pula sığmayacak kadar uzunsa pul resimli yapışır, anlam listede kalır (hiçbir anlam kesilmez).
  _stick(btn, i, html, en) {
    const slot = document.getElementById('mc-slot');
    if (!slot) return;
    slot.innerHTML = `${this._stampHtml(i, `<span ${en ? '' : 'lang="en"'}>${html}</span>`, 'on')}<svg class="mc-mark" viewBox="0 0 96 64" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g stroke-width="2"><circle cx="64" cy="32" r="29"/><circle cx="64" cy="32" r="23"/><path d="M0 17q8-6 16 0t14 0M0 27q8-6 16 0t12 0M0 37q8-6 16 0t12 0M0 47q8-6 16 0t14 0"/></g><path stroke-width="4.5" d="m53 33 8 8 14-17"/></svg>`;
    const text = slot.querySelector('.mc-stamp > div');
    const over = () => text.scrollHeight > text.clientHeight + 1 || text.scrollWidth > text.clientWidth + 1;
    let f = parseFloat(getComputedStyle(text).fontSize);
    while (over() && f > 14) text.style.fontSize = `${--f}px`;
    if (over()) { text.innerHTML = ''; slot.classList.add('pic'); } else btn.classList.add('gone');
  }

  // Uzun anlamda önce kelime, sonra zarftaki pulun yazısı küçülür
  fit() {
    super.fit();
    const low = this.root && this.root.querySelector('.mq-opts'), up = this.root && this.root.querySelector('.mq-word');
    const over = (e) => e.scrollHeight > e.clientHeight + 1;
    if (low) for (let f = parseFloat(low.style.fontSize) || 20; f < 20; f++) {   // zarfa yer açmadıysa pul yazısı geri büyür
      const was = over(up); low.style.fontSize = `${f + 1}px`;
      if (over(low) || (over(up) && !was)) { low.style.fontSize = `${f}px`; break; }
    }
    const t = this.root && this.root.querySelector('.mc-stamp.big > div'), box = this.root && this.root.querySelector('.mq-word');
    if (!t) return;
    t.style.fontSize = '';
    for (let f = parseFloat(getComputedStyle(t).fontSize); f > 15 && box.scrollHeight > box.clientHeight + 1;) t.style.fontSize = `${--f}px`;
  }

  render() {
    if (!this.words.length) {
      this.frame(2, `<div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>Kelime bulunamadı</h1></div></div><div class="mq-page"><p class="mq-note">Bu test için uygun kelime yok.</p></div>`);
      return;
    }
    this.phase = 'play';
    const q = this._ensureQuestion(), w = q.word, en = q.isEnToTr;
    const ask = q.syn ? 'Eş anlamlısıyla yola çıksın' : 'Hangi pulla yola çıksın?';
    const optLang = q.syn || !en ? 'lang="en"' : '';
    updateGameScore(this.score);
    if (!this.frame(this.levelOf(w), `
      <div class="mq-up">${this._topHtml()}
        ${this._letterHtml(en, '', `<h1 ${en ? 'lang="en"' : ''}>${trHtml(en ? w.en : askTr(w))}</h1>`, en && w.ipa ? `<p class="mq-ipa">[${escapeHtml(w.ipa)}]</p>` : '')}
        <div class="mq-ask" id="mq-ask"><span>${this.retryOnly || this.again ? 'Tekrar · ' : ''}${ask}</span></div>
      </div>
      <div class="mq-opts" id="quiz-options-container">
        ${q.options.map((o, i) => `<button type="button" class="mq-opt" data-pul="${i}" data-correct="${!!o.isCorrect}" data-index="${i}"><span ${optLang}>${trHtml(o.text)}</span><em>${this._motif(i)}<i>${i + 1}</i></em></button>`).join('')}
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
      star.setAttribute('aria-label', 'Favorilerimde');
    };
    paint();
    this.on('quiz-star-btn', () => {
      const added = WordStore.toggleStudyList(w.en);
      showToast(added ? 'Kelime favorilerinize eklendi.' : 'Kelime favorilerinizden çıkarıldı.', 'info');
      paint();   // yalnızca yıldız güncellenir: soru ve şıklar AYNI kalır
    });
    this.on('quiz-listen-btn', () => this.speakCurrent());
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
    const again = this.again;
    if (!again) this.answers.push({ word, isCorrect });

    if (isCorrect) {
      this.score += 10 * (1 + Math.min(4, Math.floor(this.streak / 3)));
      this.streak++;
      this.maxCombo = Math.max(this.maxCombo, this.streak);
      if (!again) this.correctCount++;
      WordStore.recordSuccess(word.id, 'multiple-choice', this._skillForCurrent());
    } else {
      this.streak = 0;
      if (ScopeTour.part) {
        const key = WordProgress.key(word), n = (this.tries.get(key) || 0) + 1;
        this.tries.set(key, n);
        if (n <= ScopeTour.REPEATS) this.words.push(...ScopeTour.between(this.words.slice(0, this.base), word, this.words.length - 1 - this.currentIndex), word);
      }
      if (!again) { this.wrongCount++; this.wrongWords.push(word); }
      // Zorlu Kelimeler istatistiği: kelime başına bir kez, anında (tekrar turunda ikinci kez yazılmaz)
      if (!this.retryOnly && !again) {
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
      this._stick(btn, index, trHtml(q.options[index].text), !q.syn && q.isEnToTr);
      if (!q.syn) document.getElementById('mq-ask').innerHTML = '<span>Doğru</span>';
      if (q.syn) {
        document.getElementById('mq-ask').outerHTML = `<p id="quiz-syn-note" class="mq-ask">${trHtml(synonymExplainText(q.syn))}</p>`;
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
    const at = q.options.findIndex(o => o.isCorrect), pick = this.answered.index;
    const stamp = this._stampHtml(at, q.syn ? `<span lang="en">${escapeHtml(q.syn.correct)}</span>` : q.isEnToTr ? Meanings.html(w.tr) : `<span lang="en">${escapeHtml(w.en)}</span>`, 'big');
    this.frame(this.levelOf(w), `
      <div class="mq-up">${this._topHtml()}
        <p class="mc-title">Yanlış. Doğrusu bu pul:</p>
        ${this._letterHtml(true, stamp, q.isEnToTr ? `<h1 lang="en">${escapeHtml(w.en)}</h1>` : `<h1>${Meanings.html(w.tr)}</h1>`)}
      </div>
      <div class="mq-why kr" data-level="${WkCard.color(w)}" id="mc3d-back">
        ${q.syn ? `<p id="quiz-syn-note">${trHtml(synonymExplainText(q.syn))}</p>` : '<div id="mq-sent"></div>'}
        <div class="mq-chosen"><div class="mc-stamp mini" data-pul="${pick}">${this._motif(pick)}</div><div><strong>Seçtiğiniz pul:</strong><span><b lang="en">${escapeHtml(cw ? cw.en : chosen.text)}</b>${cw ? ` = ${trHtml(cw.tr)}` : ''}</span></div></div>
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
    if (this.currentIndex >= this.words.length - 1) { this.renderComplete(); return; }
    this.currentIndex++;
    if (this.again) this.currentQuestion = null;   // aynı kelime art arda gelirse şıklar yeniden karışsın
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
    this.words = ScopeTour.on ? ScopeTour.take({ gameType: 'multiple-choice' }) : this._pickNewWords(this.settings.size);
    this.base = this.words.length;
    this.render();
  }

  _retryWrongs() {
    if (!this.wrongWords.length) return;
    const retryWords = shuffleArray([...this.wrongWords]);
    this._resetSessionState();
    this.words = retryWords;
    this.base = retryWords.length;
    this.retryOnly = true;
    this.render();
  }

  // Küçük havuzda (ör. günün 60 kelimesi) kaç kelimenin henüz sorulmadığı
  _leftText() {
    if (ScopeTour.on) return `<br>${ScopeTour.left()}`;
    if (this.retryOnly || this.allWords.length > 500) return '';
    const n = uniqueWords(this.allWords).filter(w => !this.seenSessionWordIds.has(String(w.id))).length;
    return `<br>${n ? `Sorulmayan ${n} kelime kaldı` : 'Bütün kelimeler soruldu, yeni test baştan başlar'}`;
  }

  // ------------------------------------------------------------------ Sonuç
  renderComplete() {
    this.phase = 'done';
    this.locked = false;
    const total = this.answers.length, wrong = this.wrongWords, right = this.answers.filter(a => a.isCorrect).map(a => a.word);
    if (!this.frame(2, `
      <div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>Pul albümünüz</h1></div>
        <div class="mc-sum"><p class="mq-big">${this.correctCount}/${total}</p>
          <p class="mq-sum">${this.retryOnly ? 'Bu kez bulduğunuz pul' : 'İlk seferde bulduğunuz pul'}<br>Puan ${this.score} · En uzun seri ${this.maxCombo}${this._leftText()}</p></div>
      </div>
      <div class="mq-page">
        ${wrong.length ? `<h2>Bir daha bakalım</h2><div class="mc-album">${wrong.map(w => `
          <div class="mc-empty"><b lang="en">${escapeHtml(w.en)}</b><span>${trHtml(w.tr)}</span>
            <button type="button" class="mq-round quiz-wrong-speak" data-word="${escapeHtml(w.en)}" aria-label="${escapeHtml(w.en)}: dinle">${this.icon('sound')}</button></div>`).join('')}</div>
          ${!this.retryOnly && wrong.some(w => isWordInHardList(w)) ? '<p class="mq-note">Zorlandığınız kelimeler Zorlu listenizde.</p>' : ''}`
        : '<p class="mq-note">Hepsini bildiniz.</p>'}
        ${right.length ? `<h2>Bulduğunuz pullar</h2><div class="mc-album">${right.map((w, i) => this._stampHtml(i, `<b lang="en">${escapeHtml(w.en)}</b><span>${trHtml(w.tr)}</span>`, 'item')).join('')}</div>` : ''}
      </div>
      ${endFoot({ missed: wrong.length, study: 'quiz-retry-btn', home: 'quiz-home-btn', again: 'quiz-next-test-btn', label: ScopeTour.on ? ScopeTour.button() : 'Yeni test', tour: ScopeTour.more })}`)) return;
    this.on('quiz-home-btn', () => closeGame());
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
// Kelime Kartları'nın kartı (.wk): önce İngilizce, "Anlamını gör" ile anlamların tamamı ve örnek cümle. İlerleme YAZMAZ;
// yalnızca "Listeden çıkar" (learnHardWord) listeyi değiştirir. Tur açılıştaki listeyle döner, çıkarılan kelime desteden düşer.
class DifficultWordsGame extends MqScreen {
  constructor() {
    super();
    this.cls = 'rv dg';
    this.deck = WordStore.getDifficultWords().slice();   // "words" değil: resetModuleCaches havuzla ezmesin
    this.currentIndex = 0;
    this.isFlipped = false;
    this.onResize = () => { if (this.root && document.getElementById('wk-card')) WkCard.size(this.isFlipped); };
  }

  init() {
    setGameHeader('Zorlu Kelimeler', 'Zorlandığınız kelimeler burada toplanır');
    window.addEventListener('resize', this.onResize);
    SentenceBank.load().then(() => this._sentence());   // cümle dosyası inmezse kart cümlesiz çalışır
    this.render();
  }

  get word() { return this.deck[this.currentIndex]; }

  render() {
    if (!this.deck.length) { this._renderEnd('Zorlu listeniz boş.'); return; }
    if (this.currentIndex >= this.deck.length) { this._renderEnd('Hepsine baktınız.'); return; }
    this.isFlipped = false;
    const word = this.word, n = this.currentIndex + 1, total = this.deck.length;
    const listen = `<button type="button" class="wk-sound dg-listen" aria-label="Dinle" title="Dinle">${this.icon('sound')}</button>`;
    const next = [this.deck[n], this.deck[n + 1]];
    if (!this.frame(this.levelOf(word), `
      <div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}
        <div class="mq-bar" aria-hidden="true"><i style="transform:scaleX(${n / total})"></i></div>
        <span class="mq-no" aria-label="Kart ${n} / ${total}">${n}/${total}</span></div></div>
      ${WkCard.html({ word, next, front: WkCard.wordFront(word, listen), back: WkCard.back(word, listen, ''), know: '', hard: '' })}
      <div class="dg-nav">
        <button type="button" class="wk-dark" id="diff-prev-btn" ${this.currentIndex ? '' : 'disabled'}>Önceki</button>
        <button type="button" class="wk-dark" id="diff-mastered-btn">Listeden çıkar</button>
        <button type="button" class="wk-main" id="diff-main-btn">Anlamını gör</button>
      </div>`)) return;
    this._sentence();
    WkCard.size(false);
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (this.word === word && document.getElementById('wk-card')) WkCard.size(this.isFlipped); });
    this.root.querySelectorAll('.dg-listen').forEach(b => b.addEventListener('click', () => AudioService.speak(word.en)));
    document.getElementById('wk-card').addEventListener('click', (e) => { if (!e.target.closest('button')) this._flip(); });
    this.on('diff-main-btn', () => (this.isFlipped ? this._go(1) : this._flip()));
    this.on('diff-prev-btn', () => this._go(-1));
    this.on('diff-mastered-btn', () => this._remove());
  }

  _sentence() {
    if (this.root && document.getElementById('wk-card') && this.word) {
      WkCard.sentence(SentenceBank.get(this.word));
      WkCard.size(this.isFlipped);
    }
  }

  _flip() {
    const main = document.getElementById('diff-main-btn');
    if (!main) return;
    this.isFlipped = !this.isFlipped;
    WkCard.turn(this.isFlipped);
    WkCard.size(this.isFlipped);
    main.textContent = this.isFlipped ? 'Sonraki' : 'Anlamını gör';
    TapGuard.arm(main);   // çift dokunuş "Sonraki"ye geçip kartı atlatmasın
  }

  _go(step) {
    this.currentIndex = Math.max(0, this.currentIndex + step);
    this.render();
  }

  _remove() {
    const word = this.word;
    if (!word) return;
    const count = word.wrongCount, at = this.currentIndex;
    WordStore.learnHardWord(word);
    this.deck.splice(at, 1);
    // kelimenin adı yazılmaz; geri alınca kart desteye döner ve gösterilir
    showToast('Kelime zorlu listenizden çıkarıldı.', 'success', () => {
      if (!WordStore.relistHardWord(word, count)) return;
      updateHeaderBadges();
      if (currentGameInstance !== this) return;
      this.currentIndex = Math.min(at, this.deck.length);
      this.deck.splice(this.currentIndex, 0, word);
      this.render();
    });
    updateHeaderBadges();
    this.render();
  }

  _renderEnd(title) {
    if (!this.frame(2, `<div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>Zorlu kelimeler</h1></div></div>
      <div class="ls-state"><h2>${title}</h2></div>
      <div class="ls-foot">
        <button type="button" class="wk-main" id="diff-review-btn">Günlük tekrara geç</button>
        <button type="button" class="wk-dark" id="diff-home-btn">Bitir</button>
      </div>`)) return;
    this.say(title);
    this.on('diff-review-btn', () => launchGame('review-center'));
    this.on('diff-home-btn', () => closeGame());
  }

  destroy() { window.removeEventListener('resize', this.onResize); }
}



// ============================================================================
// MODÜL 5: KELİME AĞACI (EŞLEŞTİRME) — 2D (.mq + .mt)
// ============================================================================
// Kelime Ağacı (eski adı Kelime Kulesi):
//  * Tahtada en çok 5 çift durur (telefonda kaydırma gerekmez); 2 çift çözülünce yerine 2 yeni çift gelir.
//  * Her doğru çift ağaca bir yaprak, turun her beşte biri resme bir parça ekler. Hareket beklenmez.
//  * Aynı sütundan ikinci kart seçmek yalnızca seçimi değiştirir, YANLIŞ SAYILMAZ.
//  * Yanlışta süre durur, iki kelimenin de tüm anlamları gösterilir ve "Devam" beklenir; +3 sn ceza (rasgele tıklama
//    rekor kırmasın). Zorlu listesine yalnızca ilk seçilen (sorulan) kelime, turda bir kez yazılır.
//  * Cevabı açıklamada görülen kelimeler ve mecburen doğru olan son çift 'practice' ile kaydedilir (aşama atlatmaz).
//  * Eş anlamlı modunda "kelime ≈ eş anlamlısı" eşleştirilir.
class MatchingGame extends MqScreen {
  static DIFFICULTIES = {
    easy:   { key: 'easy',   label: 'Kolay', pairs: 6, rows: 4 },
    medium: { key: 'medium', label: 'Orta',  pairs: 10, rows: 5 },
    hard:   { key: 'hard',   label: 'Zor',   pairs: 14, rows: 5 }
  };
  static BEST_KEY = 'matching_best_times_v1';
  static SOUND_KEY = 'matching_speak_v1';
  static LEVEL_KEY = 'matching_level_v1';
  static LEAVES = ['#a6d2ff', '#a9ecbc', '#ffc7a6', '#dccbff', '#ffd0de'];   // sıraya bağlı süs; ipucu değildir
  static PENALTY_MS = 3000;
  static KEYS = { en: ['1', '2', '3', '4', '5'], tr: ['q', 'w', 'e', 'r', 't'] };

  constructor() {
    super();
    this.cls = 'mt';
    const all = WordStore.getWords();
    const syn = synonymModeWords(all);
    this.synMode = !!syn && uniqueWords(syn).length >= MatchingGame.DIFFICULTIES.easy.pairs;
    this.pool = uniqueWords(this.synMode ? syn : all);
    this.difficulty = 'medium';
    try { const d = localStorage.getItem(MatchingGame.LEVEL_KEY); if (MatchingGame.DIFFICULTIES[d]) this.difficulty = d; } catch (e) { /* depolama kapalı */ }
    this.phase = 'select';     // select | play | explain | ending | result | destroyed
    this.timers = [];
    this.timerId = null;
    this.elapsed = 0;          // birikmiş süre (ceza dahil)
    this.startedAt = null;     // null: sayaç duruyor
    this.saved = null;
    this.score = 0;
    this.built = [];           // ağaca eklenen çiftler (alttan üste, önce sol)
    this.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    try { this.speakOn = localStorage.getItem(MatchingGame.SOUND_KEY) !== '0'; } catch (e) { this.speakOn = true; }
    this.keyHandler = (e) => this.onKey(e);
    this.visibilityHandler = () => {
      if (this.phase !== 'play') return;
      if (document.hidden) this._pause(); else this._resume();
    };
  }

  init() {
    setGameHeader('Kelime Ağacı', this.synMode ? 'Kelimeyi eş anlamlısıyla eşleştirin'
      : 'Kelimeyi anlamıyla eşleştirin');
    if (SynonymMode.on && !this.synMode && synonymModeWords(this.pool)) {
      showToast('Seçili kelimelerin 6\'dan azının eş anlamlısı var; bu oyun Türkçe anlamlarla açılıyor.', 'warning');
    }
    window.addEventListener('keydown', this.keyHandler);
    document.addEventListener('visibilitychange', this.visibilityHandler);
    this.renderDifficultySelect();
  }

  _later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
  _clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; }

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

  // Yaprağın rengi eklenme sırasından gelir; seçilen kart, ekleyeceği yaprağın rengini alır
  static leaf(k) { return MatchingGame.LEAVES[(k * 2) % 5]; }

  // Ağaç ve resim: n toplam çift, words eklenenler (alttan üste, sol-sağ aynı hizada).
  // Resmin beş parçası (tepe ve çiçekler, ev, bulut, güneş, kuşlar) turun beşte birlerinde gelir. mini: seçim ekranındaki küçük ağaç
  treeHtml(n, words, { mini = false, fresh = false } = {}) {
    const on = words.length, rows = Math.ceil(on / 2), all = Math.ceil(n / 2);
    const gap = all > 5 ? 27.5 : 38, half = all > 5 ? 13 : 17, y = (row) => 232 - row * gap;
    const parts = (k) => Math.floor(k * 5 / n + 1e-9), now = parts(on), before = parts(on - 1);
    const part = (k, svg) => (!mini && now >= k ? `<g data-part="${k}" ${fresh && before < k ? 'class="new"' : ''}>${svg}</g>` : '');
    const top = rows ? y(rows - 1) - 16 : 0;
    const bird = (x, h) => `<path d="M${x} ${h}q6-7 11 0 5-7 11 0"/>`;
    const leaves = words.map((w, k) => {
      const L = k % 2 ? 1 : -1, h = y(k >> 1), f = mini ? { w: 104 } : this._leafText(w, half), a = 195 + L * 18, b = a + L * f.w, X = (t) => (a + (b - a) * t).toFixed(1);
      return `<g class="mt-leaf" data-k="${k}"><path d="M195 ${h + 17}q${L * 4}-13 ${L * 22}-17" fill="none" stroke="#c79d7c" stroke-width="5" stroke-linecap="round"/>
        <path d="M${a} ${h}Q${X(.18)} ${h - half - 2} ${X(.54)} ${h - half}Q${X(.8)} ${h - half + 4} ${b} ${h}Q${X(.8)} ${h + half - 4} ${X(.54)} ${h + half}Q${X(.18)} ${h + half + 2} ${a} ${h}z" fill="${MatchingGame.leaf(k)}"/>${
        mini ? '' : f.lines.map((t, i) => `<text x="${X(.49)}" y="${(h + f.size * .34 + (i - (f.lines.length - 1) / 2) * f.size * 1.02).toFixed(1)}" font-size="${f.size}">${escapeHtml(t)}</text>`).join('')}</g>`;
    }).join('');
    return `<svg class="mt-tree" viewBox="${mini ? `65 ${y(all - 1) - 34} 260 ${286 - y(all - 1) + 34}` : '0 0 390 306'}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      ${part(4, '<circle cx="350" cy="106" r="22" fill="#ffe9ad"/>')}
      ${part(1, '<path d="M-1200 238H0q70-46 150-14t240-20H1600V330H-1200z" fill="#28577f"/>')}
      ${part(3, '<path d="M14 108a14 14 0 0 1 4-27 18 18 0 0 1 34-3 15 15 0 0 1 6 30z" fill="#cfe0f0"/>')}
      ${part(5, `<g fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${bird(264, 46)}${bird(248, 28)}${bird(122, 34)}</g>`)}
      ${Array.from({ length: rows }, (_, k) => `<ellipse cx="195" cy="${y(k) - 6}" rx="${[92, 104, 100, 90, 78, 66, 54][k]}" ry="32" fill="#2f6d78"/>`).join('')}
      ${mini ? '' : '<path d="M-1200 284H0q195-18 390 0H1600V600H-1200z" fill="#17364f"/>'}
      <path d="${mini ? 'M100 277h190' : 'M-1200 284H0q195-18 390 0H1600'}" fill="none" stroke="#3b7f8a" stroke-width="6" stroke-linecap="round"/>
      ${part(2, '<path d="M326 278v-34h46v36z" fill="#fde6dc"/><path d="M318 246l31-24 31 24z" fill="#e8a98b"/><rect x="333" y="254" width="11" height="11" rx="2" fill="#1f4468"/><path d="M353 279v-22h11v23z" fill="#8a5f4a"/>')}
      ${part(1, [[26, 276, '#ffd0de'], [46, 272, '#fff'], [66, 277, '#ffc7a6']].map(([x, h, c]) => `<path d="M${x} ${h + 3}v-13" stroke="#7dbf97" stroke-width="3"/><circle cx="${x}" cy="${h - 13}" r="5.500" fill="${c}"/>`).join(''))}
      ${rows ? `<path d="M181 277Q188 230 192 ${top}h6Q202 230 209 277z" fill="#c79d7c"/>`
        : '<path d="M191 277Q193 250 194 236h3Q198 250 200 277z" fill="#c79d7c"/><path d="M195 240Q176 240 170 222Q190 218 195 240zM196 236Q212 236 220 216Q198 212 196 236z" fill="#7dbf97"/>'}
      ${leaves}</svg>`;
  }

  // Yaprağa sığan yazı: önce yaprak uzar (en çok 150), sonra iki satır olur, en son küçülür. Kelime kesilmez.
  _leafText(w, half) {
    const c = this._ruler || (this._ruler = document.createElement('canvas').getContext('2d'));
    c.font = `700 100px 'Atkinson Next', system-ui, sans-serif`;
    const len = (t) => c.measureText(t).width / 100, big = half > 15 ? 16 : 14.5, words = w.split(' ');
    let best = null;
    for (let i = 1; i <= words.length; i++) {
      const lines = i === words.length ? [w] : [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      const two = lines.length > 1, wide = Math.max(...lines.map(len));
      const size = Math.min(big, (two ? 104 : 118) / wide, two ? half * .72 : 99);
      if (!best || size > best.size + .01 || (size > best.size - .01 && wide < best.wide)) best = { lines, size, wide };
    }
    best.size = Math.floor(best.size * 10) / 10;
    best.w = Math.round(Math.max(108, best.wide * best.size + (best.lines.length > 1 ? 46 : 32)));
    return best;
  }

  // --- Yaprak sayısı seçimi ---
  renderDifficultySelect() {
    this._reset();
    this.phase = 'select';
    updateGameScore(0);
    const have = this.pool.length, L = Object.values(MatchingGame.DIFFICULTIES);
    const can = L.filter(d => have >= d.pairs);
    const now = can.find(d => d.key === this.difficulty) || can[can.length - 1];   // az kelimede seçim silinmez
    if (!this.frame(1, `
      <div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>Kelime Ağacı</h1></div></div>
      <div class="mq-page">
        <h2>Ağacınız kaç yapraklı olsun?</h2>
        <div class="mt-levels">
          ${L.map(d => `<button type="button" class="matching-diff-btn ${d === now ? 'on' : ''}" aria-pressed="${d === now}" data-diff="${d.key}" ${have >= d.pairs ? '' : 'disabled'}>
            ${this.treeHtml(d.pairs, Array(d.pairs).fill(''), { mini: true })}<b>${d.pairs} yaprak</b><span>${have >= d.pairs ? d.label : `En az ${d.pairs} kelime`}</span></button>`).join('')}
        </div>
        <p class="mq-note" id="mt-best"></p>
        <p class="mq-note">Bir kelimeye, sonra ${this.synMode ? 'eş anlamlısına' : 'anlamına'} dokunun. Her doğru eşleşme ağaca bir yaprak ekler. Yanlış eşleştirme süreye 3 saniye ekler.</p>
      </div>
      <button type="button" class="mq-main" id="mt-start" ${now ? '' : 'disabled'}>Başla</button>`)) return;
    this.root.classList.remove('mt-wide');
    const pick = (key) => {
      this.difficulty = key;
      this.root.querySelectorAll('.matching-diff-btn').forEach(b => { const on = b.dataset.diff === key; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      const best = this._bestFor(key);
      document.getElementById('mt-best').textContent = best ? `Bu ağaçtaki rekorunuz ${MatchingGame.formatTime(best)}.` : 'Bu ağaçta henüz rekorunuz yok.';
    };
    if (now) pick(now.key);
    this.root.querySelectorAll('.matching-diff-btn').forEach(btn => btn.addEventListener('click', () => {
      pick(btn.dataset.diff);
      try { localStorage.setItem(MatchingGame.LEVEL_KEY, this.difficulty); } catch (e) { /* yoksay */ }
    }));
    this.on('mt-start', () => this.startGame());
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
    if (ScopeTour.part) shuffleArray(WordStore.scope.left()).forEach(tryAdd);   // önce daha bilinmemiş kelimeler; kalan yapraklar parçanın gerisinden
    const first = ScopeTour.ranked ? ScopeTour.sorted(this.pool) : WordProgress.order(this.pool, { gameType: 'matching', limit: Math.min(this.pool.length, n * 4), size: n });
    first.forEach(tryAdd);
    if (ScopeTour.ranked) out.forEach(p => ScopeTour.mark(p.word));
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
  }

  startGame() {
    this._reset();
    const { pairs: want, rows } = MatchingGame.DIFFICULTIES[this.difficulty];
    const pairs = this._pickPairs(want);
    if (pairs.length < 2) {
      showToast('Seçili kelimelerin anlamları birbirine çok yakın; eşleştirme için başka kelimeler seçin.', 'warning');
      this.renderDifficultySelect();
      return;
    }
    this.total = pairs.length;
    this.fullRound = pairs.length === want;   // eksik turda rekor yazılmaz
    this.queue = pairs;
    this.all = pairs.slice();
    this.rows = Math.min(rows, this.total);
    this.board = { en: Array(this.rows).fill(null), tr: Array(this.rows).fill(null) };
    this.selected = null;
    this.matched = this.moves = this.wrong = this.streak = this.maxStreak = this.score = this.clean = 0;
    this.built = [];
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
    const slot = (side, i) => `<div class="mt-slot" data-side="${side}" data-i="${i}"></div>`;
    const col = (side) => `<div class="mt-col ${side}" id="${side}-column">${Array.from({ length: this.rows }, (_, i) => slot(side, i)).join('')}</div>`;
    if (!this.frame(1, `
      <div class="mq-top mt-top">${this.exitHtml()}<button type="button" class="mq-round" id="mt-sound"></button>
        <p class="mt-time"><b id="matching-timer">00:00</b><span class="mq-no" id="mt-count"></span><span class="mt-delta" id="mt-delta"></span></p></div>
      <div class="mt-area">
        <div class="mt-scene" id="mt-scene"></div>
        <div class="mt-board ${this.synMode ? '' : 'tr-wide'}" id="mt-board">${col('en')}${col('tr')}</div>
        <div id="mt-explain" class="mt-explain hidden"></div>
      </div>`)) return;
    this.root.classList.add('mt-wide');
    this._scene();
    this._columns();
    this._soundLabel();
    this._stats();
    this.on('mt-sound', () => {
      this.speakOn = !this.speakOn;
      try { localStorage.setItem(MatchingGame.SOUND_KEY, this.speakOn ? '1' : '0'); } catch (e) { /* yoksay */ }
      this._soundLabel();
    });
    document.getElementById('mt-board').addEventListener('click', (e) => {
      const slotEl = e.target.closest('.mt-card') && e.target.closest('.mt-slot');
      if (!slotEl) return;
      if (e.detail) e.target.closest('.mt-card').blur();
      this.select(slotEl.dataset.side, Number(slotEl.dataset.i));
    });
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (this.phase === 'play') this._fitAll(); });
  }

  // Telefonda sol sütun, turdaki en uzun İngilizce sözcük bölünmeden sığacak kadar; kalanı uzun Türkçe anlamlara
  _columns() {
    const board = document.getElementById('mt-board');
    if (!board || this.synMode) return;
    const st = getComputedStyle(board), free = board.clientWidth - parseFloat(st.paddingLeft) * 2 - parseFloat(st.columnGap);
    const c = this._ruler || (this._ruler = document.createElement('canvas').getContext('2d'));
    c.font = `700 14px 'Atkinson Next', system-ui, sans-serif`;
    const need = Math.max(...this.all.flatMap(p => p.word.en.split(/[\s/-]+/)).map(x => c.measureText(x).width)) + 28;
    board.style.setProperty('--en', `${Math.round(Math.min(free * 0.55, Math.max(free * 0.42, need)))}px`);
  }

  _soundLabel() {
    const b = document.getElementById('mt-sound');
    if (!b) return;
    b.innerHTML = this.icon(this.speakOn ? 'sound' : 'mute');
    b.setAttribute('aria-pressed', String(this.speakOn));
    b.setAttribute('aria-label', 'Kelimeyi seslendir');
  }

  _slotEl(side, i) { return document.querySelector(`#mt-board .mt-slot[data-side="${side}"][data-i="${i}"]`); }

  // Boş yerlere yeni çiftler (en az ikişer: tek çift gelirse eşi hemen belli olur; geriye de tek çift bırakılmaz)
  _refill() {
    const free = (side) => this.board[side].map((p, i) => (p ? -1 : i)).filter(i => i >= 0);
    const en = free('en'), tr = free('tr');
    const n = Math.min(this.queue.length, en.length, tr.length);
    if (!n || (n === 1 && this.queue.length > 1) || (this.queue.length - n === 1 && en.length < this.rows)) return;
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
    el.innerHTML = `<button type="button" class="mt-card" aria-pressed="false"><i class="mt-ring" aria-hidden="true"></i><em>${MatchingGame.KEYS[side][i].toUpperCase()}</em><span ${side === 'en' || this.synMode ? 'lang="en"' : ''}>${trHtml(text).replace(/\/(?=\S)/g, '/<wbr>')}</span></button>`;
    const card = el.firstElementChild;
    this._fitCard(card, side);
    card.style.setProperty('--d', `${order * 35}ms`);
    card.classList.add('in');           // giriş hareketi ölçümden sonra
  }

  // Yazı kutusuna sığana kadar küçülür (kesilmez); en küçükte de sığmazsa satır büyür, tahta kayar
  _fitCard(card, side) {
    const board = document.getElementById('mt-board'), t = card.lastElementChild;
    if (!board) return;
    const st = getComputedStyle(board), rows = this.rows;
    const room = (board.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom) - 9 * (rows - 1)) / rows - 10;
    let f = side === 'en' ? 21 : 18;
    t.style.fontSize = f + 'px';
    while (f > (side === 'en' ? 12 : 13) && (t.offsetHeight > room || t.scrollWidth > t.clientWidth + 1 || this._split(t))) { f -= 1; t.style.fontSize = f + 'px'; }
  }
  // Tek bir sözcük satıra sığmayıp ortasından bölünüyor mu?
  _split(t) {
    const c = this._ruler || (this._ruler = document.createElement('canvas').getContext('2d')), s = getComputedStyle(t);
    c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    return t.textContent.split(/[\s/-]+/).some(x => c.measureText(x).width > t.clientWidth - 3);
  }
  _fitAll() { this._columns(); document.querySelectorAll('#mt-board .mt-card').forEach(c => this._fitCard(c, c.parentElement.dataset.side)); }

  // --- Seçim ---
  select(side, i) {
    if (this.phase !== 'play') return;
    const pair = this.board[side][i];
    if (!pair || pair.gone) return;
    const el = this._slotEl(side, i).firstElementChild;
    const s = this.selected;
    const isEnglish = side === 'en' || this.synMode;
    if (s && s.side === side) {
      this._press(s.el, false);
      this.selected = null;
      if (s.i === i) return;        // aynı karta ikinci dokunuş: seçimi bırak
    }
    if (this.speakOn && isEnglish) AudioService.speak(side === 'en' ? pair.word.en : pair.right);
    if (!this.selected) {
      this.selected = { side, i, pair, el };
      this._press(el, true);
      return;
    }
    this.selected = null;
    this.moves++;
    this._press(s.el, false);
    if (s.pair === pair) this._match(pair, s, { side, i, el });
    else this._miss(s, { side, i, pair, el });
  }

  _press(el, on) { el.style.setProperty('--leaf', MatchingGame.leaf(this.built.length)); el.classList.toggle('selected', on); el.setAttribute('aria-pressed', on); }

  _match(pair, a, b) {
    const word = pair.word, key = pair.key, color = MatchingGame.leaf(this.built.length);
    const forced = this.total > 1 && this.matched === this.total - 1;     // son çift: başka seçenek yoktu
    const known = !this.revealed.has(key);
    WordStore.recordSuccess(word.id, 'matching', forced || !known ? 'practice' : '');
    if (known) this.clean++;
    this.matched++;
    this.built.push(pair);
    this.streak++;
    this.maxStreak = Math.max(this.maxStreak, this.streak);
    this.score += 10 * (1 + Math.min(4, Math.floor(this.streak / 3)));
    updateGameScore(this.score);
    this._stats();
    const last = this.matched === this.total;
    if (last) {
      this._pause();
      this.phase = 'ending';
      this._clock();
      this._save(true);
    }
    for (const t of [a, b]) {
      this.board[t.side][t.i] = { gone: true };
      t.el.style.setProperty('--leaf', color);
      t.el.classList.add('correct');
      t.el.disabled = true;
      t.el.firstElementChild.innerHTML = this.icon('ok');
    }
    this._scene(true);               // yaprak hemen görünür
    this.say('Doğru');
    const wait = this.reducedMotion ? 200 : 430;
    this._later(() => {
      for (const t of [a, b]) {
        this.board[t.side][t.i] = null;
        const el = this._slotEl(t.side, t.i);
        if (el) el.innerHTML = '';
      }
      if (last) this._later(() => this.renderComplete(), this.reducedMotion ? 300 : 700);
      else if (this.board.en.filter(p => !p).length >= 2) this._refill();
    }, wait);
  }

  _scene(fresh = false) {
    const el = document.getElementById('mt-scene');
    if (el) el.innerHTML = this.treeHtml(this.total, this.built.map(p => p.word.en), { fresh });
  }

  _miss(first, second) {
    this._pause();
    this.elapsed += MatchingGame.PENALTY_MS;
    this.phase = 'explain';
    this.wrong++;
    this.streak = 0;
    this._clock();
    this._stats();
    const asked = first.pair;
    if (!this.missed.has(asked.key)) {
      this.missed.set(asked.key, asked.word);
      WordStore.recordMistake(asked.word.id, 'matching');
    }
    this.revealed.add(asked.key);
    this.revealed.add(second.pair.key);
    const delta = document.getElementById('mt-delta');
    if (delta) { delta.textContent = '+3 sn'; this._later(() => { delta.textContent = ''; }, 2500); }
    for (const t of [first, second]) { t.el.classList.add('wrong'); t.el.firstElementChild.innerHTML = this.icon('x'); }
    this.bad = [first, second];
    this._later(() => this._explain(first.pair, second.pair), this.reducedMotion ? 0 : 550);
  }

  // İki kelimenin de anlamlarının tamamı; "Devam" beklenir, süre durur
  _explain(...pairs) {
    const box = document.getElementById('mt-explain');
    if (this.phase !== 'explain' || !box) return;
    box.innerHTML = `
      <div class="mq-page"><h2>Bu ikisi eş değil</h2>
        ${pairs.map(p => `<div class="mq-miss"><div><b lang="en">${escapeHtml(p.word.en)}${this.synMode ? ` ≈ ${escapeHtml(p.right)}` : ''}</b>${Meanings.html(p.word.tr)}</div>
          <button type="button" class="mq-round mt-say" data-word="${escapeHtml(p.word.en)}" aria-label="${escapeHtml(p.word.en)}: dinle">${this.icon('sound')}</button></div>`).join('')}
        <p class="mq-note">Süreye 3 saniye eklendi. Siz okurken süre durur.</p></div>
      <button type="button" class="mq-main" id="mt-continue">Devam</button>`;
    box.classList.remove('hidden');
    TapGuard.arm(box);
    document.getElementById('mt-board').inert = true;
    this.say(`Yanlış. ${pairs.map(p => `${p.word.en}: ${p.word.tr}`).join('. ')}`);
    box.querySelectorAll('.mt-say').forEach(b => b.addEventListener('click', (e) => { if (e.detail) b.blur(); AudioService.speak(b.dataset.word); }));
    this.on('mt-continue', () => this._continue());
    document.getElementById('mt-continue').focus({ preventScroll: true });
  }

  _continue() {
    const box = document.getElementById('mt-explain');
    if (this.phase !== 'explain' || !box || box.classList.contains('hidden')) return;
    box.classList.add('hidden');
    document.getElementById('mt-board').inert = false;
    TapGuard.arm(document.getElementById('mt-board'));
    (this.bad || []).forEach(t => { t.el.classList.remove('wrong'); t.el.firstElementChild.innerHTML = ''; });
    this.phase = 'play';
    if (!document.hidden) this._resume();
  }

  _stats() {
    const c = document.getElementById('mt-count');
    if (c) { c.textContent = `${this.matched} / ${this.total}`; c.setAttribute('aria-label', `${this.total} yaprağın ${this.matched} tanesi tamam`); }
  }

  onKey(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (this.phase === 'explain') {
      const other = t && t.closest && t.closest('button');
      if (other && other.id !== 'mt-continue') return;   // odaktaki düğme (dinle, geri) kendi işini yapsın
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._continue(); }
      return;
    }
    if (this.phase !== 'play') return;
    const k = String(e.key).toLowerCase();
    for (const side of ['en', 'tr']) {
      const i = MatchingGame.KEYS[side].indexOf(k);
      if (i >= 0 && i < this.rows) { e.preventDefault(); this.select(side, i); return; }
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
    if (this.phase !== 'ending') return;
    this.phase = 'result';
    clearInterval(this.timerId);
    const { time, prev, isRecord } = this.saved, T = MatchingGame.formatTime;
    const missed = Array.from(this.missed.values()), n = this.built.length;
    const more = ScopeTour.part && WordStore.scope.left().length > 0;
    const record = isRecord ? (prev ? `Yeni rekorunuz, eskisi ${T(prev)}` : 'İlk rekorunuz') : prev ? `Rekorunuz ${T(prev)}` : '';
    if (!this.frame(1, `
      <div class="mq-top mt-top">${this.exitHtml()}</div>
      <div class="mq-page mt-end">
        <div class="mt-scene">${this.treeHtml(n, this.built.map(p => p.word.en))}</div>
        <h1>Ağacınız tamamlandı</h1>
        <p class="mq-sum">${n} kelime, süreniz ${T(time)}${record ? `<br>${record}` : ''}<br>${this.wrong ? `${this.wrong} yanlış eşleştirme` : 'Hiç karıştırmadınız'}, ${this.score} puan${more ? `<br>${WordStore.scope.left().length} kelime kaldı` : ''}</p>
        ${missed.length ? `<h2>Bir daha bakalım</h2>${missed.map(w => `
          <div class="mq-miss"><div><b lang="en">${escapeHtml(w.en)}</b><span>${trHtml(w.tr)}</span></div>
            <button type="button" class="mq-round mt-say" data-word="${escapeHtml(w.en)}" aria-label="${escapeHtml(w.en)}: dinle">${this.icon('sound')}</button></div>`).join('')}` : ''}
        <button type="button" class="ta-link" id="matching-diff-btn2">Yaprak sayısını değiştir</button>
      </div>
      ${endFoot({ missed: missed.length, study: 'matching-study-btn', home: 'matching-home-btn', again: 'matching-new-btn', label: more ? 'Sıradaki ağaç' : 'Yeni ağaç', tour: more })}`)) return;
    this.on('matching-home-btn', () => closeGame());
    this.root.classList.remove('mt-wide');
    this.root.querySelectorAll('.mt-say').forEach(b => b.addEventListener('click', () => AudioService.speak(b.dataset.word)));
    this.on('matching-new-btn', () => this.startGame());
    this.on('matching-diff-btn2', () => this.renderDifficultySelect());
    this.on('matching-study-btn', () => {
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
// Eş/zıt anlamlı olarak geçen ama listede kendi başına bulunmayan kelimelerin Türkçesi (`vendor/ek-anlam.json`: { özet: türkçe }).
// Anahtar api/_levels.js'teki özettir (liste repoya açık yazılmaz). Kelime listesi DEĞİLDİR: soru, şık ve listeye girmez;
// listedeki anlam önceliklidir. Tek istisna çift karşılığıdır (`pair`, özet "başlık|ilişkili"): kelimenin listedeki anlamı o ilişkiye
// uymuyorsa yalnızca o başlığın yanında uygun anlam yazar (average ≈ mean: "ortalama"). İçerik değişince `?v=` artar (üretici: tests/araclar/ek-anlam-uret.js).
const ExtraMeanings = {
  URL: 'vendor/ek-anlam.json?v=1.1',
  map: null,
  loading: null,
  // İnmezse boş döner, sonraki açılışta yeniden denenir
  load() {
    if (this.map) return Promise.resolve(this.map);
    if (!this.loading) {
      this.loading = fetch(this.URL).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(j => { this.map = j; })
        .catch(e => { console.warn('Ek anlamlar yüklenemedi:', e); })
        .then(() => { this.loading = null; return this.map; });
    }
    return this.loading;
  },
  key(en) { return String(en || '').toLowerCase().replace(/[‘’´`]/g, "'").replace(/\(\s+/g, '(').split(/\s+/).filter(Boolean).join(' '); },
  hash(key) {
    let h = 2166136261;
    for (const b of new TextEncoder().encode(key)) h = Math.imul(h ^ b, 16777619) >>> 0;
    return h.toString(36).padStart(7, '0');
  },
  get(en) { return (this.map && this.map[this.hash(this.key(en))]) || ''; },
  pair(head, en) { return (this.map && this.map[this.hash(this.key(head) + '|' + this.key(en))]) || ''; }
};

// Cümle bankası: `sentences.json` ({ kelime: [[cümle, çeviri, [3 çeldirici], cevap?], …] }, boşluk "_").
// Cümleler bu uygulama için özgün yazıldı; kelime listesi DEĞİLDİR: soru havuzu her zaman WordStore'dan
// gelir, bankada karşılığı olmayan kelime anlamından sorulur.
const SentenceBank = {
  map: null,
  loading: null,
  partial: false,   // veritabanındaki cümleler alınamadı: sonraki açılışta yeniden denenir
  load() {
    if (this.map && !this.partial) return Promise.resolve(this.map);
    if (!this.loading) {
      // Kelimeye veritabanında yazılı cümle varsa dosyadakinin önüne geçer (anlamı o kelimeye göredir)
      const own = AuthStore.user ? apiFetch('/api/words?sentences=1').then(r => r.ok ? r.json() : null).catch(() => null) : Promise.resolve(null);
      this.loading = Promise.all([fetch('sentences.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }), own])
        .then(([j, d]) => {
          const map = new Map(Object.entries(j));
          this.partial = !!AuthStore.user && !(d && d.sentences);
          ((d && d.sentences) || []).forEach(([en, s]) => map.set(this._key({ en }), [s]));
          this.map = map; this.loading = null;
          return map;
        })
        .catch(e => { console.warn('Cümleler yüklenemedi:', e); this.loading = null; return new Map(); });
    }
    return this.loading;
  },
  // "access (to)" ile "access to" aynı girdidir; parantezin içi ATILMAZ ("aim (at)" ≠ "aim")
  _key(word) { return String((word && word.en) || '').trim().toLowerCase().replace(/\s+/g, ' '); },
  all(word) { if (word && word.sentences) return word.sentences; const k = this._key(word); return this.map ? this.map.get(k) || this.map.get(k.replace(/[()]/g, '')) : null; },
  get(word) {
    const k = this._key(word), list = this.all(word);
    if (!list || !list.length) return null;
    // 4. alan (isteğe bağlı): kayıt edatlıysa ("accuse of", "abduct by, from") boşluğa gelen sözcük.
    const no = Math.floor(Math.random() * list.length), [text, tr, distractors, answer] = list[no];
    return { no, text, tr, distractors, answer: answer || (this.map.has(k) ? k : k.replace(/[()]/g, '')) };
  },
  // Boşluğu dolu, kelimesi kalın cümle (HTML)
  filled(s) {
    const [a, b] = s.text.split('_');
    return `${escapeHtml(a)}<b>${escapeHtml(FillBlanksGame.prototype._cased(s.answer, a))}</b>${escapeHtml(b)}`;
  },
  plain(s) { const [a, b] = s.text.split('_'); return a + FillBlanksGame.prototype._cased(s.answer, a) + b; }
};

// Boşluk Doldurma (2D, .mq + .fb): cümle + dört şık; seçim ekranında Alıştırma / Mini deneme.
//  * Cümlesi olan kelime cümle içinde sorulur ('context': Bağlamda/Usta aşamaları yalnızca buradan açılır);
//    Türkçe çeviri ipucu alınırsa 'recall' sayılır. Cümlesi olmayan kelime anlamından sorulur ('recall').
//  * Eş anlamlı modunda cümledeki kelimenin eş anlamlısı sorulur ('recognition').
//  * Cümle sorusunda çeviri okunabilsin diye doğruda da "Devam" beklenir.
class FillBlanksGame extends MqScreen {
  static SIZE = 15;           // seçilmediyse
  static SIZE_KEY = 'fb_size_v1';
  static size() {
    let n = 0;
    try { n = Number(localStorage.getItem(this.SIZE_KEY)); } catch (e) { /* yoksay */ }
    return QuizSettings.SIZES.includes(n) ? n : this.SIZE;
  }
  static REPEAT_GAP = 4;
  static MAX_REPEATS = 2;
  static CORRECT_DELAY = 1300;
  static WRONG_DELAY = 650;   // yanlışta önce şıklar işaretlenir, sonra açıklama gelir

  constructor(retryWords = null, { practice = false } = {}) {
    super();
    this.cls = 'fb';
    this.retryWords = retryWords && retryWords.length ? retryWords : null;
    this.practice = practice;   // seçim ekranı atlanır ("Yeni tur")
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
    this.keyHandler = (e) => this._onKey(e);
    this.resizeHandler = () => { if (this.phase === 'play') { this.size = this.high = 0; this.fit(); } };   // telefon döndürülünce yeniden sığdırılır
  }

  // Eş anlamlı modunda ve belirli kelimelerle açılışta seçim sorulmaz
  init() {
    if (this.retryWords || this.practice || SynonymMode.on) this._startPractice();
    else this._renderMenu();
  }

  _headHtml(title) { return `<div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>${title}</h1></div></div>`; }

  // Alıştırma / Mini deneme seçimi
  _renderMenu() {
    setGameHeader('Boşluk Doldurma', 'Alıştırma ya da mini deneme');
    updateGameScore(0);
    this.phase = 'menu';
    this.timed = true;
    if (!this.frame(2, `${this._headHtml('Boşluk doldurma')}
      <div class="mq-page fb-menu">
        <section>
          <h2>Alıştırma</h2>
          <p>Doğrusunu hemen görürsünüz; yanlışınız az sonra yeniden sorulur. ${ScopeTour.on ? ScopeTour.note('sorulacak') : `${uniqueWords(WordStore.getWords()).length.toLocaleString('tr')} kelimeden kaç soru olsun?`}</p>
          ${ScopeTour.on ? '' : `<div class="mq-seg" role="group" aria-label="Soru sayısı">${QuizSettings.SIZES.map(n => `<button type="button" data-size="${n}" class="${n === FillBlanksGame.size() ? 'on' : ''}" aria-pressed="${n === FillBlanksGame.size()}">${n}</button>`).join('')}</div>`}
          <button type="button" id="fb-practice-btn" class="mq-main">Alıştırmaya başla</button>
        </section>
        <section>
          <h2>Mini deneme</h2>
          <p>Sınav gibi: doğrular en sonda gösterilir.</p>
          <div class="mq-seg" role="group" aria-label="Süre">
            <button type="button" data-timed="1" class="on" aria-pressed="true">Süreli</button>
            <button type="button" data-timed="0" aria-pressed="false">Süresiz</button>
          </div>
          <p id="fb-exam-why" class="fb-why">Cümleler hazırlanıyor…</p>
          <button type="button" id="fb-exam-btn" class="mq-main two" disabled>Denemeye başla</button>
        </section>
      </div>`)) return;
    this.on('fb-practice-btn', () => this._startPractice());
    this.root.querySelectorAll('.mq-seg button').forEach(b => b.addEventListener('click', () => {
      [...b.parentNode.children].forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      if (b.dataset.size) { try { localStorage.setItem(FillBlanksGame.SIZE_KEY, b.dataset.size); } catch (e) { /* yoksay */ } return; }
      this.timed = b.dataset.timed === '1';
      this._menuNote();
    }));
    this.on('fb-exam-btn', () => {
      this.destroy();
      currentGameInstance = new MiniExamGame(this.timed);
      currentGameInstance.init();
    });
    SentenceBank.load().then(() => { if (this.phase === 'menu') this._menuNote(); });
  }

  // Mini deneme kaç soruluk olacak; açılamıyorsa nedeni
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
    this.frame(2, `${this._headHtml('Boşluk doldurma')}<div class="ls-state"><p>Cümleler hazırlanıyor…</p></div>`);
    window.addEventListener('keydown', this.keyHandler);
    window.addEventListener('resize', this.resizeHandler);
    SentenceBank.load().then(() => {
      if (this.phase !== 'loading') return;   // yüklenirken oyundan çıkıldı
      this.words = this._pick();
      this.queue = this.words.map(word => ({ word, repeat: 0 }));
      if (!this.queue.length) {
        this.frame(2, `${this._headHtml('Boşluk doldurma')}<div class="ls-state"><p>Aktif havuzda kelime yok.</p></div>
          <button type="button" class="mq-main" id="fb-home-btn">Geri dön</button>`);
        this.on('fb-home-btn', () => closeGame());
        return;
      }
      this.phase = 'play';
      this.render();
    });
  }

  // Önce cümlesi olan kelimeler; yetmezse kalan yer anlamdan sorularla dolar
  _pick() {
    if (this.retryWords) return shuffleArray(uniqueWords(this.retryWords));
    if (ScopeTour.on) return ScopeTour.take({ gameType: 'fill-blanks', skill: 'context' });
    const active = WordStore.getWords();
    const pool = uniqueWords(synonymModeWords(active) || active);
    const size = FillBlanksGame.size();
    const withSentence = [], without = [];
    pool.forEach(w => (SentenceBank.get(w) ? withSentence : without).push(w));
    const out = WordProgress.order(withSentence, { gameType: 'fill-blanks', skill: 'context', limit: size, size });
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

  // Defterdeki yazı: boşluklu cümle, anlam ya da eş anlamı sorulan (altı çizili) kelime. note: boşluğa yapışan not
  _sentenceHtml(q, note = '') {
    const gap = note || '<span class="ls-gap" role="img" aria-label="boşluk"></span>';
    if (q.kind === 'meaning') return `<h1>${trHtml(askTr(q.word))}</h1><p class="fb-row">${gap}</p>`;
    if (q.kind === 'sentence') return `<h1 class="ls-sent"><span lang="en">${escapeHtml(q.sentence.text).replace('_', () => gap)}</span></h1>`;
    if (!q.sentence) return `<h1 lang="en">${escapeHtml(q.word.en)}</h1><p class="fb-row">≈ ${gap}</p>`;
    const [a, b] = q.sentence.text.split('_');
    return `<h1 class="ls-sent"><span lang="en">${escapeHtml(a)}<u>${escapeHtml(this._cased(q.sentence.answer, a))}</u>${escapeHtml(b)}</span></h1><p class="fb-row"><span lang="en">${escapeHtml(q.sentence.answer)}</span> ≈ ${gap}</p>`;
  }

  // Doğru not, listedeki rengiyle (renk sıraya bağlı süstür, cevabı ele vermez)
  _noteHtml(q) {
    const i = q.options.findIndex(o => o.correct), t = q.options[i].text;
    return `<b class="fb-note" lang="en" data-not="${i}">${trHtml(q.kind === 'sentence' ? this._cased(t, q.sentence.text.split('_')[0]) : t)}</b>`;
  }

  // Boşluk cümle başındaysa ilk harf büyür
  _cased(text, before) {
    return /(^|[.!?]\s)$/.test(before) ? text.charAt(0).toUpperCase() + text.slice(1) : text;
  }

  _topHtml() { return `<div class="mq-top">${this.exitHtml()}${this._countHtml('Soru')}</div>`; }

  render() {
    const q = this.q = this._buildQuestion(this.queue[this.index]);
    const { word, entry, kind } = q;
    this.size = this.high = 0;
    this.locked = false;
    this.answered = false;
    this.awaitingContinue = false;
    this.hintUsed = false;
    const label = kind === 'syn' ? 'Eş anlamlısını boşluğa yapıştırın.' : kind === 'sentence' ? 'Doğru notu boşluğa yapıştırın.' : 'İngilizcesini boşluğa yapıştırın.';
    if (!this.frame(this.levelOf(word), `
      <div class="mq-up">${this._topHtml()}
        <div class="mq-word fb-page" id="fb-page">
          ${this._sentenceHtml(q)}
          ${q.sentence ? '<div class="fb-help" id="fb-help"><button type="button" class="fb-hint" id="fb-hint" title="İpucu (H)">Türkçesini göster</button></div>' : `<div id="fb-hard" class="ls-hard${isWordInHardList(word) ? ' yer' : ''}"></div>`}
        </div>
        <div class="mq-ask" id="fb-ask"><span>${entry.repeat ? 'Bir daha · ' : ''}${label}</span></div>
      </div>
      <div class="mq-opts" id="blank-options-container">
        ${q.options.map((o, i) => `<button type="button" class="mq-opt" data-i="${i}" data-not="${i}"><em>${i + 1}</em><span lang="en">${trHtml(o.text)}</span></button>`).join('')}
      </div>`)) return;
    this.root.querySelectorAll('.mq-opt').forEach(b => b.addEventListener('click', () => this._answer(Number(b.dataset.i))));
    this.on('fb-hint', () => this._hint());
    if (kind === 'sentence' && LevelFocus.rung() < 3 && WordProgress.stageOf(word) < 2) this._hint();     // başlangıçta cümlenin Türkçesi görünür; kelime "Biliyor" olunca destek kalkar
    this.fit();
    document.getElementById('blank-options-container').classList.add('mq-enter');
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (this.phase === 'play' && this.q === q && !this.answered) this.fit(); });
  }

  _hint() {
    if (this.locked || this.hintUsed || !this.q || !this.q.sentence) return;
    this.hintUsed = true;
    const help = document.getElementById('fb-help');
    if (help) help.innerHTML = `<p class="fb-tr">${escapeHtml(this.q.sentence.tr)}</p>`;
    this.fit();
  }

  _onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || this.phase !== 'play') return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const key = String(e.key || '').toLowerCase();
    const enter = key === 'enter' || key === ' ';
    // Basılı tutulan tuş sonraki soruyu cevaplamasın, açıklamayı atlatmasın
    if (e.repeat) { if (enter) e.preventDefault(); return; }
    if (this.awaitingContinue) {
      const other = e.target && e.target.closest && e.target.closest('button');
      if (enter && other && other.id !== 'fb-continue') return;   // odaktaki düğme kendi işini yapsın
      if (enter || key === 'arrowright') { e.preventDefault(); this._advance(); }
      else if (key === 'r') { e.preventDefault(); this._speak(); }
      return;
    }
    if (this.locked) return;
    if (key === 'h') { e.preventDefault(); this._hint(); return; }
    const i = { 1: 0, 2: 1, 3: 2, 4: 3 }[key];
    if (i !== undefined && this.q && this.q.options[i]) { e.preventDefault(); this._answer(i); }
  }

  _speak() {
    const q = this.q;
    if (q) AudioService.speak(q.sentence ? q.sentence.text.replace('_', q.sentence.answer) : q.word.en);
  }

  _later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }

  _answer(i) {
    const q = this.q, chosen = q && q.options[i];
    if (this.locked || this.phase !== 'play' || !chosen) return;
    this.locked = true;
    this.answered = true;
    const { word, entry, kind } = q;
    const correct = !!chosen.correct;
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
        q.met = WordStore.firstMiss === WordProgress.key(word);   // ilk tanışma: hata gibi gösterilmez
        // Yalnızca anlam soruları: cümle sorusunun çeldiricileri elle yazılmıştır
        if (kind === 'meaning') Confused.add(word, chosen.word);
      }
      q.again = ScopeTour.part ? entry.repeat < ScopeTour.REPEATS : (entry.repeat < FillBlanksGame.MAX_REPEATS && this.queue.filter(e => e.repeat).length < Math.max(4, Math.ceil(this.queue.filter(e => !e.repeat).length / 2)));   // tur en çok yarısı kadar uzar
      if (q.again) {
        if (ScopeTour.part) this.queue.push(...ScopeTour.between(this.queue.filter(e => !e.repeat).map(e => e.word), word, this.queue.length - 1 - this.index).map(w => ({ word: w, repeat: ScopeTour.REPEATS })));
        this.queue.splice(Math.min(this.queue.length, this.index + FillBlanksGame.REPEAT_GAP), 0, { word, repeat: entry.repeat + 1 });
      }
    }
    const after = WordProgress.stageOf(word);
    if (!entry.repeat) this.results.push({ word, correct, before, after });
    updateGameScore(this.score);
    this._mark('blank-options-container', q.options, i);
    this.say(correct ? 'Doğru' : q.met ? 'Yeni bir kelime' : 'Yanlış');
    const move = after > before ? `${WordProgress.STAGE_NAMES[after]} aşamasına geçti`
      : after < before ? `${WordProgress.STAGE_NAMES[after]} aşamasına döndü` : '';
    if (!correct) {
      q.note = [move, q.again ? 'Bu turda bir daha sorulacak' : ''].filter(Boolean).join(' · ');
      this._later(() => this._explain(i), FillBlanksGame.WRONG_DELAY);
    } else {
      // Kelimenin kendi anlamı hemen üstte yazar: notta yalnızca eş anlamlısı
      const syn = q.syn ? trHtml(q.sentence ? synonymPairText(q.syn) : synonymExplainText(q.syn)) : '';
      this._right([entry.repeat ? 'Bu sefer oldu' : 'Doğru', syn, move].filter(Boolean).join(' · '));
    }
  }

  // Doğru: not beklemeden boşluğa yapışır. Cümle sorusunda çevirisi ve "Devam" gelir; anlam sorusu kendiliğinden ilerler
  _right(note) {
    const q = this.q;
    this.awaitingContinue = true;
    if (q.kind !== 'meaning') { this._answerPage(note); return; }
    const hard = document.getElementById('fb-hard'), gap = this.root.querySelector('.ls-gap');
    if (hard) { hard.innerHTML = hardWordLearnButtonHtml(q.word); TapGuard.arm(hard); if (window.lucide) window.lucide.createIcons(); }
    if (gap) gap.outerHTML = this._noteHtml(q);
    const on = this.root.querySelector('.mq-opt.correct');
    if (on) on.classList.add('gone');
    const ask = document.getElementById('fb-ask');
    if (ask) { ask.innerHTML = `<span>${note}</span>${this._listenHtml('fb-listen')}`; this.on('fb-listen', () => this._speak()); }
    this.fit();
    this._later(() => this._advance(), FillBlanksGame.CORRECT_DELAY);
  }

  // Cevap sayfası: cümle yerinde kalır, boşlukta doğru not; altında Türkçesi, büyük notta kelime ve anlamların TAMAMI.
  // i verilirse yanlış cevaptır: seçilen not ve anlamı da yazar. "Devam" beklenir.
  _answerPage(note, i = -1) {
    const q = this.q, w = q.word, s = q.sentence, at = q.options.findIndex(o => o.correct), o = i < 0 ? null : q.options[i];
    const page = document.getElementById('fb-page'), list = document.getElementById('blank-options-container');
    if (!page || !list) return;
    const cw = o && o.word, tr = o && (cw ? cw.tr : o.tr);
    page.dataset.not = at;
    page.innerHTML = `${this._sentenceHtml(q, this._noteHtml(q))}${s ? `<div class="ls-tr"><p>${TrMark.html(w.tr, s.tr)}</p></div>` : ''}`;
    page.scrollTop = 0;
    document.getElementById('fb-ask').innerHTML = `<span>${note}</span>`;
    list.outerHTML = `<div class="fb-why" id="fb-why">
        <div class="fb-card" data-not="${at}"><div class="fb-word"><b lang="en">${escapeHtml(w.en)}</b>${this._listenHtml('fb-listen')}</div>${Meanings.html(w.tr)}</div>
        ${o && q.syn ? `<p class="fb-syn">${trHtml(synonymExplainText(q.syn))}</p>` : ''}
        ${o ? `<div class="mq-chosen"><i class="fb-mini" data-not="${i}">${q.met ? '' : this.icon('x')}</i><div><strong>${q.met ? 'Yeni bir kelime' : 'Yanlış'}. Seçtiğiniz:</strong><span><b lang="en">${escapeHtml(cw ? cw.en : o.text)}</b>${tr ? ` = ${trHtml(tr)}` : ''}</span></div></div>` : hardWordLearnButtonHtml(w)}
      </div>
      <button type="button" class="mq-main" id="fb-continue">Devam</button>`;
    TapGuard.arm(document.getElementById('fb-why'));
    if (window.lucide) window.lucide.createIcons();
    this.on('fb-listen', () => this._speak());
    this._bindContinue();
    this.fit();
  }

  // Yazılar sığana kadar küçülür: önce notların boyu, sonra defter yazısı, sonra alttaki metin. Defterin çizgileri yazıyla birlikte
  // daralır (--r). Kelime bölünmez; dört nottaki yazı hep aynı boydadır. En küçükte de sığmazsa sayfa kendi içinde kayar.
  fit() {
    const page = document.getElementById('fb-page');
    if (!page) { super.fit(); return; }
    const root = this.root, opts = root.querySelector('.mq-opts'), low = opts || document.getElementById('fb-why');
    if (!low) return;
    low.classList.remove('mq-enter');
    page.classList.remove('ara');
    const n = page.querySelector('h1').textContent.length;
    // Aynı soruda yazı ve notlar yeniden büyümez: göz yerini kaybetmesin
    let f = this.size || (n > 110 ? 22 : n > 70 ? 24 : 26), h = this.high || 92, t = 18;
    const set = () => {
      page.style.setProperty('--s', `${f}px`);
      page.style.setProperty('--r', `${Math.round(f * 1.55)}px`);
      low.style.setProperty('--h', `${h}px`);
      low.style.fontSize = `${t}px`;
    };
    // 4 px pay: çevirideki boyalı sözcük satır sonunda 3 px dışarı taşar, bu kesilme değildir
    const wide = () => [...page.querySelectorAll('.fb-note, h1, .ls-tr p, .fb-tr')].some(e => e.scrollWidth > e.clientWidth + 4);
    const over = () => wide() || page.scrollHeight > page.clientHeight + 1 || low.scrollHeight > low.clientHeight + 1;
    set();
    if (opts) {
      let w = 23;
      const words = [...opts.querySelectorAll('button > span')], big = () => words.some(e => e.scrollWidth > e.clientWidth + 1);
      const put = () => opts.style.setProperty('--w', `${w}px`);
      put();
      while (big() && w > 12) { w -= 1; put(); }
    }
    while (opts && over() && h > 66) { h -= 4; set(); }
    while (over() && f > 20) { f -= 1; set(); }
    while (!opts && over() && t > 15) { t -= 1; set(); }
    while (opts && over() && h > 50) { h -= 4; set(); }
    while (over() && f > 17) { f -= 1; set(); }
    if (opts) { this.size = f; this.high = h; }
    page.classList.add('ara');
    if (over()) page.classList.remove('ara');
  }

  _bindContinue() {
    this.on('fb-continue', () => this._advance());
    const go = document.getElementById('fb-continue');
    if (!go) return;
    TapGuard.arm(go);
    go.focus({ preventScroll: true });
  }

  _explain(i) {
    if (this.phase !== 'play' || !this.answered) return;
    this.awaitingContinue = true;
    this._answerPage(this.q.note || 'Doğrusu yapıştırıldı', i);
  }

  _advance() {
    if (this.phase !== 'play' || !this.awaitingContinue) return;
    this.awaitingContinue = false;
    this.answered = false;
    this._clearTimers();
    this.index++;
    if (this.index >= this.queue.length) this.renderComplete();
    else this.render();
  }

  renderComplete() {
    this.phase = 'done';
    const total = this.results.length;
    const ok = this.results.filter(r => r.correct).length;
    const up = this.results.filter(r => r.after > r.before).length;
    const missed = this.results.filter(r => !r.correct).map(r => r.word);
    const again = ScopeTour.on ? ScopeTour.button() : 'Yeni tur';
    try { if (AuthStore && AuthStore.user && AuthStore.user.id) AuthStore.recordStatToBackend('fill-blanks', this.score, []); } catch (e) { /* yoksay */ }
    WordProgress.flush();
    // Bilinenler panoda renkli not, kaçanlar boş yer
    const row = (r, i) => {
      const note = [this.fixed.has(WordProgress.key(r.word)) ? 'Bu turda düzeltildi' : '', r.after !== r.before ? `${WordProgress.STAGE_NAMES[r.before]} → ${WordProgress.STAGE_NAMES[r.after]}` : ''].filter(Boolean).join(' · ');
      return `<div ${r.correct ? `data-not="${i % 4}"` : 'class="bos"'}><b lang="en">${escapeHtml(r.word.en)}</b><span>${trHtml(r.word.tr)}</span>${note ? `<small>${note}</small>` : ''}</div>`;
    };
    const list = (title, items) => items.length ? `<h2>${title}</h2><div class="fb-board">${items.map(row).join('')}</div>` : '';
    if (!this.frame(2, `${this._headHtml('Tur bitti')}
      <div class="mq-page">
        <p class="mq-big" id="fb-score">${ok}/${total}</p>
        <p class="mq-sum">İlk seferde bildiğiniz kelime${ScopeTour.on ? `<br>${ScopeTour.left()}` : ''}</p>
        ${up ? `<p class="mq-sum">${up} kelime bir aşama ilerledi.</p>` : ''}
        ${list('Bir daha bakalım', this.results.filter(r => !r.correct))}
        ${list('Bildikleriniz', this.results.filter(r => r.correct))}
      </div>
      ${endFoot({ missed: missed.length, study: 'blank-retry-btn', home: 'fb-home-btn', again: 'blank-new-btn', label: again, tour: ScopeTour.more })}`)) return;
    this.on('blank-retry-btn', () => this._restart(missed));
    this.on('blank-new-btn', () => this._restart(null));
    this.on('fb-home-btn', () => closeGame());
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
    window.removeEventListener('keydown', this.keyHandler);
    window.removeEventListener('resize', this.resizeHandler);
  }
}

// ============================================================================
// MODÜL 8b: YDS MİNİ DENEME (Boşluk Doldurma'nın seçim ekranından)
// ============================================================================
// Sınav gibi: cümle soruları, 4 şık (cümle bankasındaki elle yazılmış çeldiriciler), doğrular en sonda.
// Cevaplar _commit() ile TEK SEFERDE ve yalnızca denemeyi başlatan hesaba kaydedilir: bitişte,
// yarıda çıkışta ve sayfa kapanırken. Boş soru kaydedilmez. Doğru şık DOM'a işaretlenmez.
class MiniExamGame extends MqScreen {
  static SIZE = 20;
  static last = new Set();   // bir önceki denemenin kelimeleri
  static MIN = 5;
  static MINUTE = 60000;   // süreli denemede soru başına
  static WARN_MS = 60000;
  static POINTS = 15;

  static pool() { return uniqueWords(WordStore.getWords()).filter(w => SentenceBank.get(w)); }

  constructor(timed = true) {
    super();
    this.cls = 'me';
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
    this.warned = false;
    this.keyHandler = (e) => this._onKey(e);
    this.tickHandler = () => this._tick();
    this.hideHandler = (e) => {
      if (e.persisted || this.phase !== 'exam') return;   // geri dönülebilecek sayfa: deneme sürer
      this._commit();
      WordProgress.flush(true);
    };
  }

  _headHtml(title) { return `<div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>${title}</h1></div></div>`; }

  init() {
    setGameHeader('Mini Deneme', 'Doğrular ve yanlışlar deneme bitince gösterilir');
    updateGameScore(0);
    this.frame(2, `${this._headHtml('Mini deneme')}<div class="ls-state"><p>Cümleler hazırlanıyor…</p></div>`);
    SentenceBank.load().then(() => { if (this.phase === 'loading') this._start(); });
  }

  _start() {
    if (!this._owner()) { closeGame(); return; }   // yüklenirken oturum değişti
    const pool = MiniExamGame.pool();
    if (pool.length < MiniExamGame.MIN) {
      this.frame(2, `${this._headHtml('Mini deneme')}<div class="ls-state"><p>Deneme için yeterli cümleli kelime yok.</p></div>
        <button type="button" class="mq-main" id="me-home-btn">Geri dön</button>`);
      this.on('me-home-btn', () => closeGame());
      return;
    }
    // Arka arkaya iki denemede aynı cümleler gelmesin (yeterince başka kelime varsa)
    const other = pool.filter(w => !MiniExamGame.last.has(WordProgress.key(w)));
    this.questions = WordProgress.order(other.length >= MiniExamGame.SIZE ? other : pool, { gameType: 'fill-blanks', skill: 'context', limit: MiniExamGame.SIZE })
      .map(word => this._build(word));
    MiniExamGame.last = new Set(this.questions.map(q => WordProgress.key(q.word)));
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

  // Çerçeve deneme boyunca bir kez kurulur: gezinirken çift dokunuş koruması yeniden başlamaz
  _frame() {
    if (!this.frame(2, `
      <div class="me-top">
        ${this.exitHtml()}
        <div class="me-clock"><b id="me-timer" class="me-timer"></b><span id="me-warn" class="me-warn" hidden>Son 1 dakika</span></div>
        <span class="mq-no" id="me-no"></span>
        <button type="button" id="me-finish" class="me-finish">Bitir</button>
      </div>
      <div class="me-map" id="me-map" role="group" aria-label="Soru haritası">
        ${this.questions.map((q, i) => `<button type="button" data-q="${i}"><span>${i + 1}</span>${this.icon('flag')}</button>`).join('')}
      </div>
      <p class="me-legend" id="me-legend">Dolu kutu: cevaplandı · boş çerçeve: cevapsız · bayrak: sonra bak</p>
      <div class="mq-up"><div class="mq-word"><h1 class="ls-sent" id="me-sentence"></h1></div></div>
      <div class="mq-opts" id="me-options"></div>
      <div class="me-nav">
        <button type="button" id="me-prev" class="wk-dark">Önceki</button>
        <button type="button" id="me-flag" class="wk-dark" aria-pressed="false">Sonra bak</button>
        <button type="button" id="me-next" class="wk-main">Sonraki</button>
      </div>
      <div id="me-confirm" class="me-confirm" role="dialog" aria-modal="true" aria-labelledby="me-confirm-text" hidden>
        <div>
          <p id="me-confirm-text"></p>
          <button type="button" id="me-yes" class="wk-main">Evet, bitir</button>
          <button type="button" id="me-cancel" class="wk-dark">Vazgeç</button>
        </div>
      </div>`)) return;
    this.on('me-prev', () => this._go(this.index - 1));
    this.on('me-next', () => (this.index === this.questions.length - 1 ? this._ask() : this._go(this.index + 1)));
    this.on('me-flag', () => this._flag());
    this.on('me-finish', () => this._ask());
    this.on('me-cancel', () => this._closeAsk());
    this.on('me-yes', () => (this.leaving ? closeGame() : this._finish()));
    this.root.querySelectorAll('#me-map button').forEach(b => b.addEventListener('click', (e) => {
      if (e.detail) b.blur();
      this._go(Number(b.dataset.q));
    }));
    this._tick();
  }

  // Ekrandaki soru
  _paint() {
    const q = this.questions[this.index];
    const box = document.getElementById('me-options');
    if (!box) return;
    box.innerHTML = q.options.map((text, i) => `
      <button type="button" class="mq-opt" data-index="${i}"><em>${i + 1}</em><span lang="en">${trHtml(text)}</span></button>`).join('');
    box.querySelectorAll('button').forEach(b => b.addEventListener('click', (e) => {
      if (e.detail) b.blur();
      this._choose(Number(b.dataset.index));
    }));
    const no = document.getElementById('me-no');
    no.textContent = `${this.index + 1}/${this.questions.length}`;
    no.setAttribute('aria-label', `Soru ${this.index + 1} / ${this.questions.length}`);
    document.getElementById('me-prev').disabled = this.index === 0;
    document.getElementById('me-next').textContent = this.index === this.questions.length - 1 ? 'Denemeyi bitir' : 'Sonraki';
    document.getElementById('me-legend').hidden = this.index !== 0;
    this._marks();
    this._fitQuestion();
    // Haritada şu anki soru görünür alana gelir
    const map = document.getElementById('me-map'), now = map.children[this.index];
    map.scrollLeft = now.offsetLeft - (map.clientWidth - now.offsetWidth) / 2;
  }

  _fitQuestion() {
    const box = document.getElementById('me-options');
    box.style.fontSize = '';   // önceki sorunun küçültmesi kalmasın
    this.fit();
  }

  // Seçim, işaret ve harita (tuşlar yeniden kurulmaz: odak kalır)
  _marks() {
    const q = this.questions[this.index];
    const picked = q.choice === null ? '' : q.options[q.choice];
    document.getElementById('me-sentence').innerHTML = `<span lang="en">${escapeHtml(q.before)}<span class="ls-gap ${picked ? 'me-filled' : ''}" id="me-slot" ${picked ? '' : 'role="img" aria-label="boşluk"'}>${picked ? escapeHtml(FillBlanksGame.prototype._cased(picked, q.before)) : ''}</span>${escapeHtml(q.after)}</span>`;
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
    const low = left <= MiniExamGame.WARN_MS;
    if (timer) { timer.textContent = this._clock(sec); timer.classList.toggle('low', low); }
    if (warn) warn.hidden = !low;
    if (low && !this.warned && this.root) { this.warned = true; this.say('Son 1 dakika'); }
    return false;
  }

  _clock(sec) { return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }

  _choose(i) {
    if (this._tick() || this.confirming) return;
    const q = this.questions[this.index];
    if (i < 0 || i >= q.options.length) return;
    q.choice = q.choice === i ? null : i;   // aynı şıkka basınca boşalır
    this._marks();
    this._fitQuestion();   // seçilen kelime cümleyi uzatabilir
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

  // Üstteki çıkış oku: cevap verildiyse yanlışlıkla çıkılmasın diye sorar
  leave() { if (this.phase === 'exam' && this.questions.some(q => q.choice !== null)) this._ask(true); else closeGame(); }

  // Telefonun geri tuşu oktan farksızdır; onay açıkken yalnızca onu kapatır. true: oyun açık kalır (BackButton.popped)
  onBack() {
    if (this.confirming) { this._closeAsk(); return true; }
    if (this.phase !== 'exam' || !this.questions.some(q => q.choice !== null)) return false;
    this._ask(true);
    return true;
  }

  _ask(leave = false) {
    if (this._tick()) return;
    this.leaving = leave;
    const blank = this.questions.filter(q => q.choice === null).length;
    const flagged = this.questions.filter(q => q.flag).length;
    const parts = [blank ? `${blank} boş` : '', flagged ? `${flagged} işaretli` : ''].filter(Boolean).join(', ');
    document.getElementById('me-yes').textContent = leave ? 'Evet, çık' : 'Evet, bitir';
    document.getElementById('me-confirm-text').textContent = leave ? 'Denemeden çıkılsın mı? Cevaplarınız kaydedilir, sonuç gösterilmez.' : parts ? `${parts} sorunuz var. Bitirilsin mi?` : 'Bütün soruları cevapladınız. Bitirilsin mi?';
    this.confirming = true;
    const box = document.getElementById('me-confirm');
    this._inert(true);
    box.hidden = false;
    TapGuard.arm(box);   // "Bitir"e çift dokunuş onayı atlatmasın
    document.getElementById('me-cancel').focus({ preventScroll: true });
  }

  _closeAsk() {
    this.confirming = false;
    this._inert(false);
    const box = document.getElementById('me-confirm');
    if (box) box.hidden = true;
  }

  // Onay açıkken arkadaki düğmeler kullanılamaz
  _inert(on) {
    if (this.root) [...this.root.children].forEach(el => { if (el.id !== 'me-confirm') el.inert = on; });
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

  // Önce yanlış ve boş sorular, sonra doğrular; soru numarası yazılı kalır
  _renderResult(timeUp) {
    const total = this.questions.length;
    const right = this.questions.filter(q => this._right(q)).length;
    const blank = this.questions.filter(q => q.choice === null).length;
    const missed = this.questions.filter(q => !this._right(q)).map(q => q.word);
    const byEn = new Map(WordStore.getAllWords().map(w => [WordProgress.key(w), w]));
    const row = ({ q, i }) => {
      const kind = q.choice === null ? 'blank' : this._right(q) ? 'ok' : 'bad';
      const chosen = kind === 'bad' ? q.options[q.choice] : '';
      const mean = chosen && byEn.get(chosen);
      return `<li class="me-res ${kind}" data-q="${i}">
        <p class="me-res-head">${kind === 'ok' ? this.icon('ok') : kind === 'bad' ? this.icon('x') : ''}<b>${kind === 'ok' ? 'Doğru' : kind === 'bad' ? 'Yanlış' : 'Boş'}</b><span>Soru ${i + 1}</span></p>
        <p class="me-res-sent" lang="en">${escapeHtml(q.before)}<b>${escapeHtml(FillBlanksGame.prototype._cased(q.answer, q.before))}</b>${escapeHtml(q.after)}</p>
        <p class="me-res-tr">${escapeHtml(q.tr)}</p>
        <p class="me-res-mean"><b lang="en">${escapeHtml(q.word.en)}</b> = ${trHtml(q.word.tr)}</p>
        ${chosen ? `<p class="me-res-mine">Seçtiğiniz: <b lang="en">${escapeHtml(chosen)}</b>${mean ? ` = ${trHtml(mean.tr)}` : ''}</p>` : ''}
      </li>`;
    };
    const rows = this.questions.map((q, i) => ({ q, i })).sort((a, b) => this._right(a.q) - this._right(b.q));
    if (!this.frame(2, `${this._headHtml(timeUp ? 'Süre doldu' : 'Deneme bitti')}
      <div class="mq-page">
        <p class="mq-big" id="me-score">${right}/${total}</p>
        <p class="mq-sum" id="me-sum">${total - right - blank} yanlış · ${blank} boş · ${this._clock(Math.round(this.usedMs / 1000))}</p>
        <ol class="me-list">${rows.map(row).join('')}</ol>
      </div>
      ${endFoot({ missed: missed.length, study: 'me-study-btn', home: 'me-home-btn', again: 'me-again-btn', label: 'Yeni deneme' })}`)) return;
    const open = (game) => { this.destroy(); currentGameInstance = game; game.init(); };
    this.on('me-study-btn', () => open(new FillBlanksGame(missed)));
    this.on('me-again-btn', () => open(new MiniExamGame(this.timed)));
    this.on('me-home-btn', () => closeGame());
  }

  destroy() {
    if (this.phase === 'exam') { this._commit(); this._stopExam(); }
    this.phase = 'destroyed';
  }
}

GAMES['matching'] = MatchingGame;
GAMES['fill-blanks'] = FillBlanksGame;

// ============================================================================
// MODÜL: İKİZLER KÖPRÜSÜ (twin-bridge) — yazımı birbirine benzeyen kelimeleri ayırma
// Oyunlar bölümünde satırı YOK: Günlük Tekrar'ın giriş ekranından açılır.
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

// Akış: 4 çiftin tanıtım kartları (kayıt YAZMAZ) → aynı çiftlerin 8 kelimesi karışık sorulur (Türkçe anlam → iki şık).
// İki şıkta şans %50 olduğundan beceri düşük tutulur: 'self' (en çok Tanıdık), "Biliyor" ve üstünde 'practice'.
// Ekran .mq ailesindendir (2D). Üstteki küçük köprüde kelime başına bir tahta vardır.
class TwinBridgeGame extends MqScreen {
  static PAIRS = 8;
  static GROUP = 4;
  static MIN_PAIRS = 2;
  static REPEAT_GAP = 4;
  static MAX_REPEATS = 2;
  static CORRECT_DELAY = 1200;
  static WRONG_DELAY = 650;   // yanlışta önce şıklar işaretlenir, sonra açıklama gelir
  static BANK_WAIT = 3000;

  constructor(pairs = null) {
    super();
    this.cls = 'tb';
    this.given = pairs;
    this.pairs = [];
    this.queue = [];
    this.index = 0;
    this.score = 0; this.streak = 0;
    this.asked = 0;
    this.first = new Map();      // kelime → ilk cevap doğru mu
    this.planks = [];            // sorulma sırasıyla: 'on' | 'miss' | 'fixed'
    this.plankOf = new Map();    // kelime → tahta sırası
    this.phase = 'loading';
    this.q = null;
    this.timers = new Set();
    this.listeners = [];
    this.saved = false;
  }

  _listen(t, type, fn) { t.addEventListener(type, fn); this.listeners.push(() => t.removeEventListener(type, fn)); }
  _later(fn, ms) { const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms); this.timers.add(id); }

  init() {
    setGameHeader('İkizler Köprüsü', 'Birbirine benzeyen kelimeleri ayırın');
    updateGameScore(0);
    this.pairs = this.given || TwinPairs.find(WordStore.getWords(), TwinBridgeGame.PAIRS);
    if (this.pairs.length < (this.given ? 1 : TwinBridgeGame.MIN_PAIRS)) { this._renderEmpty(); return; }
    this.queue = this._buildQueue(this.pairs);
    this.total = this.pairs.length * 2;
    this._listen(window, 'keydown', (e) => this._onKey(e));
    const start = () => {
      if (this.phase !== 'loading') return;   // beklerken oyundan çıkıldı
      this.phase = 'play';
      this._next();
    };
    if (SentenceBank.map) { start(); return; }
    this.frame(2, `${this._headHtml('İkizler Köprüsü')}<div class="ls-state"><p>Kartlar hazırlanıyor…</p></div>`);
    Promise.race([SentenceBank.load(), new Promise(r => this._later(r, TwinBridgeGame.BANK_WAIT))]).then(start);
  }

  _headHtml(title) { return `<div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>${title}</h1></div></div>`; }

  _renderEmpty() {
    this.phase = 'empty';
    if (!this.frame(2, `${this._headHtml('İkizler Köprüsü')}
      <div class="ls-state"><h2>Henüz yeterli ikiz kelime yok</h2><p>Bu oyun daha önce gördüğünüz kelimelerin benzerlerini sorar. Birkaç ders yaptıktan sonra buraya gelebilirsiniz.</p></div>
      <div class="ls-foot">
        <button type="button" class="wk-main" id="tb-review">Derse başla</button>
        <button type="button" class="wk-dark" id="tb-home">Geri dön</button>
      </div>`)) return;
    this.on('tb-review', () => launchGame('step-by-step-lessons', { lesson: true }));
    this.on('tb-home', () => closeGame());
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
  // Köprü: kelime başına bir tahta. Dolu = ilk seferde bilindi, boş çerçeve = kaçtı, çizgili = sonra düzeltildi (renk tek bilgi değil)
  _bridgeHtml() {
    const n = this.total, w = n * 10 + 12;
    const planks = Array.from({ length: n }, (_, i) => {
      const x = 7 + i * 10, st = this.planks[i] || '';
      return `<g class="tb-plank ${st}" data-i="${i}"><rect x="${x}" y="17" width="7" height="9"/>${st === 'fixed' ? `<path d="M${x} 26L${x + 7} 17"/>` : ''}</g>`;
    }).join('');
    return `<svg class="tb-bridge" viewBox="0 0 ${w} 30" preserveAspectRatio="none" aria-hidden="true">
      <path class="tb-rope" d="M3 4Q${w / 2} 24 ${w - 3} 4M3 2V28M${w - 3} 2V28"/>${planks}</svg>`;
  }

  _topHtml(n) {
    const c = this.queue[this.index].repeat ? this._count() : { text: `${n}/${this.total}`, label: `Kelime ${n} / ${this.total}` };
    return `<div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}${this._bridgeHtml()}
      <span class="mq-no" id="tb-count" aria-label="${c.label}">${c.text}</span></div></div>`;
  }

  // Yazımda farklı kalan harfler altı çizili ve kalın
  _marked(word, other) {
    const a = String(word.en || ''), b = String(other.en || '');
    const [p, s] = TwinPairs.edges(a.toLowerCase(), b.toLowerCase());
    if (p + s < Math.min(a.length, b.length) * 0.5) return escapeHtml(a);       // yazımı benzemeyen (anlamı karıştırılan) çift
    const mid = a.slice(p, a.length - s);
    return mid ? `${escapeHtml(a.slice(0, p))}<mark>${escapeHtml(mid)}</mark>${escapeHtml(a.slice(a.length - s))}` : escapeHtml(a);
  }

  // Büyük İngilizce yazı: en uzun sözcük satıra sığsın, ortasından bölünmesin
  _fontFor(words, room, max) {
    const len = Math.max(...words.flatMap(w => String(w.en).split(/[\s-]+/).map(t => t.length)), 1);
    return Math.max(16, Math.min(max, Math.floor((Math.min(window.innerWidth, 460) - room) / (len * 0.6))));
  }

  _sideHtml(word, other, label = '') {
    const s = SentenceBank.get(word);
    return `<div class="tb-side">
      ${label}
      <div class="mq-line"><h3 lang="en" style="font-size:${this._fontFor([word, other], 100, 32)}px">${this._marked(word, other)}</h3><button type="button" class="mq-round tb-say" data-say="${escapeHtml(word.en)}" aria-label="${escapeHtml(word.en)}: dinle">${this.icon('sound')}</button></div>
      <p class="tb-tr">${trHtml(word.tr)}</p>${s ? `<p class="tb-sent" lang="en">${SentenceBank.filled(s)}</p>` : ''}</div>`;
  }

  // Tanıtım ve açıklama: aynı sayfa düzeni, altta her zaman görünen "Devam"
  _page(title, sides, then) {
    if (!this.frame(2, `${this._topHtml(this.asked)}
      <div class="mq-page"><h2>${title}</h2>${sides}</div>
      <button type="button" class="mq-main" id="tb-continue">Devam</button>`)) return;
    this.root.querySelectorAll('.tb-say').forEach(b => b.addEventListener('click', () => AudioService.speak(b.dataset.say)));
    this.on('tb-continue', then);
    document.getElementById('tb-continue').focus({ preventScroll: true });
  }

  _next() {
    if (this.phase === 'destroyed') return;
    const e = this.queue[this.index];
    if (!e) { this._finish(); return; }
    if (e.teach) this._teach(e.pair); else this._ask(e);
  }

  _advance() { this.index++; this._next(); }

  _teach(pair) {
    this.phase = 'teach';
    this.q = null;
    this._page('Bu ikisini ayırın', this._sideHtml(pair[0], pair[1]) + this._sideHtml(pair[1], pair[0]), () => this._advance());
  }

  _ask(e) {
    this.phase = 'ask';
    const sides = shuffleArray([...e.pair]);
    this.q = { ...e, sides, right: sides.indexOf(e.word) };
    const size = this._fontFor(sides, 122, 30);
    if (!this.frame(2, `${this._topHtml(e.repeat ? this.asked : this.asked + 1)}
      <div class="mq-up">
        <div class="mq-word">
          <h1>${trHtml(askTr(e.word))}</h1>
          <div class="mq-ask" id="tb-ask"><span>${e.repeat ? 'Bir daha · ' : ''}Hangisi?</span></div>
        </div>
      </div>
      <div class="mq-opts" id="tb-options" style="font-size:${size}px">
        ${sides.map((w, i) => `<button type="button" class="mq-opt" data-side="${i}"><em>${i + 1}</em><span lang="en">${this._marked(w, sides[1 - i])}</span></button>`).join('')}
      </div>`)) return;
    this.root.querySelectorAll('[data-side]').forEach(b => b.addEventListener('click', () => this._answer(Number(b.dataset.side))));
    this.fit();
    document.getElementById('tb-options').classList.add('mq-enter');
    const q = this.q;
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (this.phase === 'ask' && this.q === q) this.fit(); });
  }

  _answer(i) {
    if (this.phase !== 'ask') return;
    this.phase = 'locked';
    const { word, pair, repeat, sides, right } = this.q, ok = i === right, k = WordProgress.key(word);
    this._mark('tb-options', sides.map((w, j) => ({ ok: j === right })), i);
    this.say(ok ? 'Doğru' : 'Yanlış');
    if (!repeat) {
      this.first.set(k, ok);
      this.plankOf.set(k, this.asked);
      this.planks[this.asked++] = ok ? 'on' : 'miss';
    } else if (ok) this.planks[this.plankOf.get(k)] = 'fixed';
    const bridge = this.root.querySelector('.tb-bridge');
    if (bridge) bridge.outerHTML = this._bridgeHtml();
    if (ok) {
      WordStore.recordSuccess(word.id, 'twin-bridge', repeat || WordProgress.stageOf(word) >= 2 ? 'practice' : undefined);
      if (!repeat) {
        this.streak++;
        this.score += 10 * (1 + Math.min(4, Math.floor(this.streak / 3)));
        updateGameScore(this.score);
        if (pair.every(w => this.first.get(WordProgress.key(w)))) Confused.ease(pair[0], pair[1]);
      }
      const ask = document.getElementById('tb-ask');
      if (ask) ask.innerHTML = '<span>Doğru</span>';
      this._later(() => this._advance(), TwinBridgeGame.CORRECT_DELAY);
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
    this._later(() => {
      this.phase = 'explain';
      this._page('Farkına bir daha bakın',
        this._sideHtml(word, sides[i], `<p class="tb-label">${this.icon('ok')}Doğrusu</p>`)
        + this._sideHtml(sides[i], word, `<p class="tb-label">${this.icon('x')}Seçtiğiniz</p>`), () => this._advance());
    }, TwinBridgeGame.WRONG_DELAY);
  }

  _onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const enter = e.key === 'Enter' || e.key === ' ';
    // Basılı tutulan tuş açıklamayı atlatmasın, sonraki soruyu cevaplamasın
    if (e.repeat) { if (enter) e.preventDefault(); return; }
    const go = document.getElementById('tb-continue');
    if (enter) {
      const other = e.target && e.target.closest && e.target.closest('button');
      if (go && !(other && other !== go)) { e.preventDefault(); go.click(); }   // odaktaki başka düğme kendi işini yapsın
      return;
    }
    const side = { 1: 0, 2: 1, ArrowLeft: 0, ArrowRight: 1 }[e.key];
    if (side !== undefined && this.phase === 'ask') { e.preventDefault(); this._answer(side); }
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
    const right = this.pairs.flat().filter(okOf).length;
    const missed = this.pairs.filter(p => !p.every(okOf)), clean = this.pairs.filter(p => p.every(okOf));
    const row = (p) => `<div class="tb-row ${p.every(okOf) ? '' : 'bad'}">${p.map((w, i) => `<div><b lang="en">${this._marked(w, p[1 - i])}</b><span>${trHtml(w.tr)}</span></div>`).join('')}</div>`;
    const list = (title, items) => items.length ? `<h2>${title}</h2>${items.map(row).join('')}` : '';
    if (!this.frame(2, `${this._headHtml('Tur bitti')}
      <div class="mq-page">
        <p class="mq-big" id="tb-score">${right}/${this.total}</p>
        <p class="mq-sum">${this.pairs.length} çiftin ${clean.length} tanesini hatasız ayırdınız.</p>
        ${this._bridgeHtml()}
        ${list('Bir daha bakalım', missed)}
        ${list('Ayırdıklarınız', clean)}
      </div>
      ${endFoot({ missed: missed.length, study: 'tb-retry', home: 'tb-home', again: 'tb-new', label: 'Yeni tur' })}`)) return;
    const start = (pairs) => { this.destroy(); currentGameInstance = new TwinBridgeGame(pairs); currentGameInstance.init(); };
    this.on('tb-retry', () => start(missed));
    this.on('tb-new', () => start(null));
    this.on('tb-home', () => closeGame());
  }

  _cleanup() {
    this.timers.forEach(clearTimeout); this.timers.clear();
    this.listeners.forEach(off => off()); this.listeners = [];
  }

  destroy() {
    this._save();          // yarıda çıkılırsa da puan yazılır (bir kez)
    this.phase = 'destroyed';
    this._cleanup();
  }
}

GAMES['twin-bridge'] = TwinBridgeGame;

// ============================================================================
// MODÜL: GÜNLÜK TEKRAR MERKEZİ (review-center) — hafıza motoruyla çalışır (2D, .mq + .rv)
// ----------------------------------------------------------------------------
//  * Oturum (10/20/30 kelime): önce zamanı gelen tekrarlar, sonra zorlu
//    kelimeler, kalan yer WordProgress.order() ile (yeni + beceriye uygun).
//    Günlük yeni kelime hedefi dolduysa (filtre kapalı) ve turda en az 5 görülmüş kelime varsa yeni eklenmez.
//  * Soru türü: "Biliyor" ve üstü + bankada cümlesi olan kelime boşluklu cümle ('context'); diğerleri aşamaya göre
//    Yeni/Tanıdık → EN→TR (tanıma), Biliyor ve üstü → karışık (TR→EN = hatırlama). 4 şık.
//  * Yanlış kelime 4 kart sonra aynı turda tekrar gelir ('practice': aşamayı ilerletmez).
//  * Yanlışta açıklama (anlamların tamamı, örnek cümle, seçilenin anlamı) "Devam" beklenir.
//  * Yanlışlar anında WordStore.recordMistake(id, 'review-center') ile işlenir.
// ============================================================================
class ReviewCenterGame extends MqScreen {
  static SIZES = [10, 20, 30];
  static SIZE_KEY = 'review_session_size_v1';
  static CORRECT_DELAY = 1300;
  static SYN_CORRECT_DELAY = 1900;
  static WRONG_DELAY = 650;   // yanlışta önce şıklar işaretlenir, sonra açıklama gelir
  static REPEAT_GAP = 4;      // yanlış kelime 4 kart sonra aynı turda tekrar gelir
  static MAX_REPEATS = 2;
  static SEEN_MIN = 5;        // hedef doluyken turda bu kadar görülmüş kelime varsa yeni eklenmez
  static BANK_WAIT = 3000;    // cümle dosyası bu kadar beklenir, sonra cümlesiz başlanır

  constructor(retryWords = null) {
    super();
    this.cls = 'rv';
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
    this.answered = false;
    this.awaitingContinue = false;
    this.q = null;
    this.timer = null;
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
    let picked = [];
    const add = (w) => { picked.push(w); ids.add(String(w.id)); };
    const due = this.pool.filter(w => WordProgress.isDue(WordProgress.get(w), now))
      .sort((a, b) => WordProgress.get(a).due - WordProgress.get(b).due);
    due.slice(0, this.size).forEach(add);
    const dueIds = new Set(ids);
    const hard = shuffleArray(this.pool.filter(w => {
      if (!((w.wrongCount || 0) > 0) || ids.has(String(w.id))) return false;
      const p = WordProgress.get(w);
      return !p || !p.seen || now - p.seen >= WordProgress.RECENT_MS;
    }));
    const hardPicked = hard.slice(0, Math.min(Math.ceil(this.size * 0.3), this.size - picked.length));
    hardPicked.forEach(add);
    const hardIds = new Set(hardPicked.map(w => String(w.id)));
    if (picked.length < this.size) {
      WordProgress.order(this.pool.filter(w => !ids.has(String(w.id))), { gameType: 'review-center', limit: this.size - picked.length }).forEach(add);
    }
    const isSeen = (w) => !!(WordProgress.get(w) || {}).seen;
    // Günlük yeni kelime hedefi dolduysa (filtrede sınır yoktur) tur kısa kalabilir
    if (DailyGoal.left() === 0) {
      const seen = picked.filter(w => isSeen(w) || (w.wrongCount || 0) > 0);   // ilerleme kaydı olmayan eski zorlu kelime yeni değildir
      if (seen.length >= ReviewCenterGame.SEEN_MIN) picked = seen;
    }
    // Başlangıç düzeyinde tur yeni kelimeyle dolmaz (order); az önce çalışılanla şişirmek yerine kısa kalır
    if (LevelFocus.beginner()) {
      const p = (w) => WordProgress.get(w) || {}, k = picked.filter(w => dueIds.has(String(w.id)) || hardIds.has(String(w.id)) || (p(w).seen && now - p(w).seen >= WordProgress.RECENT_MS));
      if (k.length >= ReviewCenterGame.SEEN_MIN) picked = k;
    }
    const nDue = picked.filter(w => dueIds.has(String(w.id))).length;
    const nHard = picked.filter(w => hardIds.has(String(w.id))).length;
    const nNew = picked.filter(w => !dueIds.has(String(w.id)) && !hardIds.has(String(w.id)) && !isSeen(w)).length;
    this.plan = { due: nDue, dueTotal: due.length, hard: nHard, fresh: nNew, other: picked.length - nDue - nHard - nNew };
    return shuffleArray(picked);
  }

  init() {
    setGameHeader('Günlük Tekrar', 'Zamanı gelen kelimeler, zorlu kelimeler ve yeni kelimelerle kısa tur');
    updateGameScore(0);
    if (this.words.length === 0) {
      this.frame(2, `${this._headHtml('Günlük tekrar')}<div class="ls-state"><p>Aktif havuzda kelime yok.</p></div>
        <button type="button" class="mq-main" id="review-home-btn">Geri dön</button>`);
      this.on('review-home-btn', () => closeGame());
      return;
    }
    window.addEventListener('keydown', this.keyHandler);
    if (!SynonymMode.on) SentenceBank.load();   // soru ve açıklama cümleleri
    if (this.retryMode) this._start(); else this.renderIntro();
  }

  _headHtml(title) { return `<div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>${title}</h1></div></div>`; }

  // ------------------------------------------------------------------ Giriş
  renderIntro() {
    this.phase = 'intro';
    const stubborn = SynonymMode.on || WordStore.scope ? 0 : this._stubbornWords().length;   // öğretme turu eş anlamlı sorusu sormaz
    const row = (id, title, text) => `<button type="button" class="rv-row" id="${id}"><b>${title}</b><span>${text}</span></button>`;
    if (!this.frame(2, `${this._headHtml('Günlük tekrar')}
      <div class="mq-page rv-intro">
        <p class="rv-count" id="rv-count"></p>
        <p class="rv-mix" id="rv-mix"></p>
        <p class="rv-rest" id="rv-rest"></p>
        <div class="mq-seg" role="group" aria-label="Tur uzunluğu">
          ${ReviewCenterGame.SIZES.map(n => `<button type="button" class="rv-size" data-size="${n}">${n} kelime</button>`).join('')}
        </div>
        <p class="rv-daily" id="rv-daily">${DailyGoal.text()} kelime</p>
      </div>
      <button type="button" class="mq-main" id="review-start-btn">Başla</button>
      <div class="rv-more">
        ${stubborn ? row('review-stubborn-btn', `İnatçı kelimeler (${stubborn})`, 'Sık unuttuklarınız: önce hatırlatılır, sonra sorulur.') : ''}
        ${SynonymMode.on || WordStore.scope || !this._twinReady() ? '' : row('review-twin-btn', 'İkizler Köprüsü', 'Birbirine benzeyen kelimeleri ayırma oyunu.')}
      </div>`)) return;
    this._paintIntro();
    this.root.querySelectorAll('.rv-size').forEach(b => b.addEventListener('click', () => {
      this.size = Number(b.dataset.size);
      try { localStorage.setItem(ReviewCenterGame.SIZE_KEY, String(this.size)); } catch (e) { /* yoksay */ }
      this.words = this._pickSession();
      this.queue = this.words.map(word => ({ word, repeat: 0 }));
      this._paintIntro();   // ekran yeniden kurulmaz: yalnızca sayılar değişir
    }));
    this.on('review-start-btn', () => this._start());
    this.on('review-twin-btn', () => launchGame('twin-bridge'));
    this.on('review-stubborn-btn', () => {
      this.destroy();
      currentGameInstance = new StubbornReviewGame();
      currentGameInstance.init();
    });
  }

  _paintIntro() {
    const p = this.plan, rest = p.dueTotal - p.due;
    const put = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    put('rv-count', `${this.words.length} kelime`);
    put('rv-mix', [[p.due, 'zamanı gelen'], [p.hard, 'zorlu'], [p.fresh, 'yeni'], [p.other, 'pekiştirme']].filter(x => x[0] > 0).map(x => `${x[0]} ${x[1]}`).join(' · '));
    put('rv-rest', rest <= 0 ? '' : rest > WordProgress.BACKLOG_LIMIT ? 'Kalanlar sonraki turlarda gelecek; hepsini bugün bitirmeniz gerekmiyor.' : `Bu turdan sonra ${rest} tekrar daha bekliyor.`);
    this.root.querySelectorAll('.rv-size').forEach(b => {
      const on = Number(b.dataset.size) === this.size;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  }

  // Aktif havuzdaki inatçılar: en çok unutulan önce, eşitlikte en uzun süredir görülmeyen
  _stubbornWords() {
    const p = (w) => WordProgress.get(w);
    return this.pool.filter(w => WordProgress.isStubborn(p(w))).sort((a, b) => p(b).lapses - p(a).lapses || p(a).seen - p(b).seen);
  }

  // İkizler Köprüsü görülmüş kelimelerin benzerlerini sorar: ilk derslerden önce düğmesi çıkmaz
  _twinReady() { const s = WordProgress.summary(this.pool); return s.total - s.fresh >= 20; }

  _endNote() { return ''; }

  // Cümle dosyası en çok 3 sn beklenir; gelmezse eski soru türleriyle başlanır
  _start() {
    if (SentenceBank.map || SynonymMode.on) { this._play(); return; }
    this.phase = 'loading';
    this.frame(2, `${this._headHtml('Günlük tekrar')}<div class="ls-state"><p>Kartlar hazırlanıyor…</p></div>`);
    const wait = new Promise(resolve => { this.timer = setTimeout(resolve, ReviewCenterGame.BANK_WAIT); });
    Promise.race([SentenceBank.load(), wait]).then(() => {
      if (this.phase !== 'loading') return;   // beklerken oyundan çıkıldı
      clearTimeout(this.timer);
      this._play();
    });
  }

  _play() {
    this.phase = 'play';
    this.render();
  }

  // ------------------------------------------------------------------- Soru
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
    // Tekrar kartı ilk sorunun türünde kalır (cümle yine cümle)
    const s = entry.s || SentenceBank.get(word);
    if (s && (entry.dir ? entry.dir === 'sentence' : WordProgress.stageOf(word) >= 2)) {
      const byEn = new Map(WordStore.getAllWords().map(w => [normEn(w.en), w]));
      // Şıklar bankanın elle yazılmış çeldiricileri: rastgele kelime cümleye uyabilirdi (iki doğru şık)
      return { word, entry, dir: 'sentence', s, options: shuffleArray([
        { text: s.answer, correct: true, word },
        ...s.distractors.map(d => ({ text: d, correct: false, word: byEn.get(normEn(d)) || null }))
      ]) };
    }
    const dir = entry.dir && entry.dir !== 'sentence' ? entry.dir : this._dirFor(word);
    const side = dir === 'en-to-tr' ? 'tr' : 'en';
    const options = shuffleArray([
      { text: side === 'tr' ? askTr(word) : word.en, correct: true, word },
      ...pickDistractorWords(WordStore.getQuizDistractorPool(), word, 3, side).map(d => ({ text: side === 'tr' ? askTr(d) : d.en, correct: false, word: d }))
    ]);
    return { word, entry, dir, s, options };
  }

  _topHtml() { return `<div class="mq-top">${this.exitHtml()}${this._countHtml('Kart')}</div>`; }

  render() {
    const q = this.q = this._buildQuestion(this.queue[this.index]);
    const { word, entry, dir } = q;
    this.currentDir = dir;
    this.locked = false;
    this.answered = false;
    this.awaitingContinue = false;
    const p = WordProgress.get(word);
    const tag = entry.repeat ? 'Bir daha' : WordProgress.isDue(p) ? 'Tekrar zamanı' : (!p || !p.seen) ? 'Yeni kelime' : word.wrongCount > 0 ? 'Zorlu' : 'Pekiştirme';
    const label = { syn: 'Eş anlamlısı hangisi?', sentence: 'Boşluğa hangisi gelir?', 'en-to-tr': 'Türkçesi hangisi?', 'tr-to-en': 'İngilizcesi hangisi?' }[dir];
    const english = dir === 'en-to-tr' || dir === 'syn';
    const h1 = dir === 'sentence' ? this._blankHtml(q.s)
      : `<h1 ${english ? 'lang="en"' : ''}>${trHtml(english ? word.en : askTr(word))}</h1>`;
    if (!this.frame(this.levelOf(word), `
      <div class="mq-up">${this._topHtml()}
        <div class="mq-word">
          ${h1}
          ${english && word.ipa ? `<p class="mq-ipa">[${escapeHtml(word.ipa)}]</p>` : ''}
          <div class="mq-ask" id="rv-ask"><span>${tag} · ${label}</span>${english ? this._listenHtml('review-listen') : ''}</div>
        </div>
      </div>
      <div class="mq-opts" id="review-options">
        ${q.options.map((o, i) => `<button type="button" class="mq-opt" data-i="${i}"><em>${i + 1}</em><span ${english && dir !== 'syn' ? '' : 'lang="en"'}>${trHtml(o.text)}</span></button>`).join('')}
      </div>
      <div id="rv-hard" class="ls-hard"></div>`)) return;
    this.root.querySelectorAll('.mq-opt').forEach(b => b.addEventListener('click', () => this._answer(Number(b.dataset.i))));
    this.on('review-listen', () => AudioService.speak(word.en));
    this.fit();
    document.getElementById('review-options').classList.add('mq-enter');
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (this.phase === 'play' && this.q === q && !this.answered) this.fit(); });
  }

  _onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;   // Ctrl+R, Ctrl+1 gibi tarayıcı kısayolları çalışsın
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const key = String(e.key || '').toLowerCase();
    if (this.phase !== 'play' || !this.q) return;
    const enter = key === 'enter' || key === ' ';
    // Basılı tutulan tuş sonraki soruyu cevaplamasın, açıklamayı atlatmasın
    if (e.repeat) { if (enter) e.preventDefault(); return; }
    if (this.awaitingContinue) {
      const other = e.target && e.target.closest && e.target.closest('button');
      if (enter && other && other.id !== 'review-continue') return;   // odaktaki düğme kendi işini yapsın
      if (enter || key === 'arrowright') { e.preventDefault(); this._advance(); return; }
    }
    // TR→EN ve cümle sorusunda cevaptan önce dinletmek cevabı verir
    if (key === 'r' && (this.locked || this.q.dir === 'en-to-tr' || this.q.dir === 'syn')) { e.preventDefault(); AudioService.speak(this.q.word.en); return; }
    if (this.locked) return;
    const i = { 1: 0, 2: 1, 3: 2, 4: 3, a: 0, b: 1, c: 2, d: 3 }[key];
    if (i !== undefined && this.q.options[i]) { e.preventDefault(); this._answer(i); }
  }

  _answer(i) {
    const q = this.q, o = q && q.options[i];
    if (this.locked || this.phase !== 'play' || !o) return;
    this.locked = true;
    this.answered = true;
    const { word, entry, dir } = q;
    const skill = dir === 'sentence' ? 'context' : dir === 'tr-to-en' ? 'recall' : 'recognition';
    const before = WordProgress.stageOf(word);
    const correct = o.correct;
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
        q.met = WordStore.firstMiss === WordProgress.key(word);     // ilk tanışma: hata gibi gösterilmez
        // Eş anlamlı sorusu ve elle yazılmış cümle çeldiricisi karıştırma sayılmaz
        if (dir !== 'syn' && dir !== 'sentence') Confused.add(word, o.word);
      }
      q.again = entry.repeat < ReviewCenterGame.MAX_REPEATS && this.queue.filter(e => e.repeat).length < Math.max(4, Math.ceil(this.queue.filter(e => !e.repeat).length / 2));   // tur en çok yarısı kadar uzar
      if (q.again) {
        this.queue.splice(Math.min(this.queue.length, this.index + ReviewCenterGame.REPEAT_GAP), 0,
          { word, dir, s: dir === 'sentence' ? q.s : undefined, repeat: entry.repeat + 1 });
      }
    }
    const after = WordProgress.stageOf(word);
    if (!entry.repeat) this.results.push({ word, correct, before, after });
    updateGameScore(this.score);
    this._mark('review-options', q.options, i);
    this.say(correct ? 'Doğru' : q.met ? 'Yeni bir kelime' : 'Yanlış');
    const move = after > before ? `${WordProgress.STAGE_NAMES[after]} aşamasına geçti`
      : after < before ? `${WordProgress.STAGE_NAMES[after]} aşamasına döndü` : '';
    if (!correct) {
      q.note = [move, q.again ? 'Bu turda bir daha sorulacak' : ''].filter(Boolean).join(' · ');
      this.timer = setTimeout(() => this._explain(i), ReviewCenterGame.WRONG_DELAY);
    } else this._right([q.syn ? trHtml(synonymExplainText(q.syn)) : '', move, entry.repeat ? 'Bu sefer oldu' : this._nextText(word)].filter(Boolean).join(' · ') || 'Doğru');
  }

  _nextText(word) {
    const p = WordProgress.get(word);
    if (!p || !p.due) return '';
    const days = Math.round((p.due - Date.now()) / 86400000);
    return days <= 0 ? '' : days === 1 ? 'Sıradaki tekrar: yarın' : `Sıradaki tekrar: ${days} gün sonra`;
  }

  // Doğru: kısa not ve kendiliğinden ilerleme; cümle sorusunda çeviri okunsun diye "Devam" beklenir
  _right(note) {
    const q = this.q, w = q.word;
    const hard = document.getElementById('rv-hard');
    if (hard) { hard.innerHTML = hardWordLearnButtonHtml(w); TapGuard.arm(hard); if (window.lucide) window.lucide.createIcons(); }
    const bind = () => this.on('review-listen', () => AudioService.speak(w.en));
    if (q.dir === 'sentence') {
      this.awaitingContinue = true;
      this._showSentence({ sentence: q.s, word: w, listId: 'review-options', askId: 'rv-ask', note, listenId: 'review-listen', mainId: 'review-continue',
        bind: () => { bind(); this._bindContinue(); } });
      return;
    }
    const ask = document.getElementById('rv-ask');
    if (ask) { ask.innerHTML = `<span>${note}</span>${this._listenHtml('review-listen')}`; bind(); }
    this.fit();
    this.timer = setTimeout(() => this._advance(), q.syn ? ReviewCenterGame.SYN_CORRECT_DELAY : ReviewCenterGame.CORRECT_DELAY);
  }

  _bindContinue() {
    this.on('review-continue', () => this._advance());
    const go = document.getElementById('review-continue');
    if (!go) return;
    TapGuard.arm(go);
    go.focus({ preventScroll: true });
  }

  // Yanlıştan sonra: doğrusu (anlamların TAMAMI), örnek cümle, seçilenin anlamı. "Devam" beklenir.
  _explain(i) {
    if (this.phase !== 'play' || !this.answered) return;
    const q = this.q, w = q.word, english = q.dir === 'en-to-tr' || q.dir === 'syn';
    this.frame(this.levelOf(w), `
      <div class="ls-back">
        <div class="mq-up">${this._topHtml()}
          <div class="mq-word">
            ${english ? '' : '<p class="mq-over">Doğrusu</p>'}
            <div class="mn-card kr" data-level="${WkCard.color(w)}"><div class="mq-line"><h1 lang="en">${escapeHtml(w.en)}</h1>${this._listenHtml('review-listen')}</div>
            <div class="mq-right">${english ? '<small>Doğrusu</small>' : ''}${q.syn ? `<span lang="en">${escapeHtml(q.syn.correct)}</span>` : Meanings.html(w.tr)}</div></div>
          </div>
        </div>
        <div class="mq-why kr" data-level="${WkCard.color(w)}" id="rv-why">
          <div>${q.syn ? `<p>${trHtml(synonymExplainText(q.syn))}</p>` : q.s ? this._sentencePair(q.s) : ''}</div>
          ${this._chosenHtml(q.options[i], q.met)}
          ${q.note ? `<p class="rv-next">${q.note}</p>` : ''}
        </div>
      </div>
      <button type="button" class="mq-main" id="review-continue">Devam</button>`);
    this.awaitingContinue = true;
    this.on('review-listen', () => AudioService.speak(w.en));
    this.fit();
    document.getElementById('rv-why').classList.add('mq-enter');
    this._bindContinue();
  }

  _advance() {
    if (this.phase !== 'play' || !this.answered) return;
    clearTimeout(this.timer);
    this.answered = false;
    this.awaitingContinue = false;
    this.index++;
    if (this.index >= this.queue.length) this.renderEnd();
    else this.render();
  }

  // ------------------------------------------------------------------ Sonuç
  renderEnd() {
    this.phase = 'done';
    window.removeEventListener('keydown', this.keyHandler);
    const total = this.results.length;
    const ok = this.results.filter(r => r.correct).length;
    const up = this.results.filter(r => r.after > r.before).length;
    const missed = this.results.filter(r => !r.correct).map(r => r.word);
    const tomorrow = new Date(); tomorrow.setHours(0, 0, 0, 0); tomorrow.setDate(tomorrow.getDate() + 2);
    const next = this.pool.filter(w => { const p = WordProgress.get(w); return p && p.seen && p.due > 0 && p.due < tomorrow.getTime(); }).length;
    try { if (AuthStore && AuthStore.user && AuthStore.user.id) AuthStore.recordStatToBackend('review-center', this.score, []); } catch (e) { /* yoksay */ }
    WordProgress.flush();
    const row = (r) => this._missHtml(r.word, [this.fixed.has(WordProgress.key(r.word)) ? 'Bu turda düzeltildi' : '',
      r.after !== r.before ? `${WordProgress.STAGE_NAMES[r.before]} → ${WordProgress.STAGE_NAMES[r.after]}` : ''].filter(Boolean).join(' · '));
    const list = (title, items) => items.length ? `<h2>${title}</h2>${items.map(row).join('')}` : '';
    const sum = [up ? `${up} kelime bir aşama ilerledi.` : '', next ? `Yarın akşama kadar ${next} tekrar gelecek.` : ''].filter(Boolean).join(' ');
    if (!this.frame(2, `${this._headHtml('Tur bitti')}
      <div class="mq-page">
        <p class="mq-big" id="rv-score">${ok}/${total}</p>
        <p class="mq-sum">İlk seferde bildiğiniz kelime</p>
        ${sum ? `<p class="mq-sum">${sum}</p>` : ''}
        ${this._endNote()}
        ${list('Bir daha bakalım', this.results.filter(r => !r.correct))}
        ${list('Bildikleriniz', this.results.filter(r => r.correct))}
      </div>
      ${endFoot({ missed: missed.length, study: 'review-retry-btn', home: 'review-home-btn', again: 'review-new-btn', label: 'Yeni tur' })}`)) return;
    this.on('review-retry-btn', () => this._restart(missed));
    this.on('review-new-btn', () => this._restart(null));
    this.on('review-home-btn', () => closeGame());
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
    if (!this.words.length) { this._restart(null); return; }
    window.addEventListener('keydown', this.keyHandler);
    this._start();
  }

  render() {
    const entry = this.queue[this.index];
    if (entry.teach) this._renderTeach(entry.word);
    else super.render();
  }

  // Öğretme kartı: Kelime Kartları'nın kartı, iki yüzü baştan açık (eş/zıt anlamlı gösterilmez)
  _renderTeach(word) {
    this.q = { word, teach: true };
    this.locked = true;
    this.answered = false;
    this.awaitingContinue = false;
    const other = Confused.partner(word);
    const side = (w) => `<div><b lang="en">${escapeHtml(w.en)}</b><span>${trHtml(w.tr)}</span></div>`;
    const listen = `<button type="button" class="wk-sound" id="st-listen" aria-label="Dinle" title="Dinle (R)">${this.icon('sound')}</button>`;
    const mix = other ? `<div class="rv-mix-box"><h3>Bunu şununla karıştırıyorsunuz</h3><div class="rv-pair">${side(word)}${side(other)}</div></div>` : '';
    if (!this.frame(this.levelOf(word), `
      <div class="mq-up mq-head">${this._topHtml()}</div>
      ${WkCard.html({ word, next: [], front: '<div class="wk-ask"></div>', back: WkCard.back(word, listen, '', mix), know: '', hard: '' })}
      <button type="button" class="mq-main" id="st-continue">Devam</button>`)) return;
    WkCard.sentence(SentenceBank.get(word));
    WkCard.turn(true);
    WkCard.size(true);
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (this.q && this.q.teach && this.q.word === word) WkCard.size(true); });
    this.on('st-listen', () => AudioService.speak(word.en));
    this.on('st-continue', () => this._nextCard());
  }

  _nextCard() {
    if (this.phase !== 'play' || !this.queue[this.index] || !this.queue[this.index].teach) return;
    this.index++;
    this.render();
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
    return { word, entry, dir: 'tr-to-en', s: SentenceBank.get(word), options };
  }

  _endNote() {
    const out = this.words.filter(w => !WordProgress.isStubborn(WordProgress.get(w))).length;
    return `<p class="mq-note" id="rv-out">${out ? `${out} kelime inatçı listesinden çıktı.` : 'Henüz listeden çıkan yok; üst üste 3 kez bildiğinizde çıkar.'}</p>`;
  }
}

// ============================================================================
// MODÜL: İNFİLAK (2D, .mq + .ta; kimliği, eski kayıtlar yüzünden 'time-attack' kaldı)
//  * Elden ele bomba: bilince arkadaşa geçer, yanmaya devam ederek yeni kelimeyle geri gelir. Doğru cevap fitili SÖNDÜRMEZ.
//  * Son 4 saniyede bilinirse bomba arkadaşın elinde patlar (hak gitmez). Yanlışta ya da fitil bitince sizde patlar; 3 bombada tur biter.
//  * Yanlışta süre durur, anlamların tamamı "Devam" denene kadar kalır; kelime aynı turda yeniden sorulur.
//  * Yanlış kelime turda 1 kez "Zorlu Kelimeler"e yazılır; süresi yetmeyen kelime (6 sn'den az) yanlış SAYILMAZ.
// ============================================================================

// Karanlık oda: üç arkadaş, masa, bomba. Alt katman (oda) → karanlık (.ta-gece, ışık alevi izler) → üst katman (bomba, eller, lamba).
const BombRoom = {
  FRIENDS: [
    { at: 'Defne’de', x: 58, y: 206, ten: '#c98a5e', sac: '#3a2a2a', giysi: ['#9a89cc', '#7665ab'] },
    { at: 'Kerem’de', x: 180, y: 176, ten: '#e0a67c', sac: '#1f1f2b', giysi: ['#f0b45c', '#cd9038'] },
    { at: 'Can’da', x: 302, y: 206, ten: '#e0a67c', sac: '#7a4a2e', giysi: ['#5fb0a2', '#41897d'] }
  ],
  BX: 180, BY: 352, R: 72,          // sizdeki bombanın yeri ve boyu
  FUSE: 'M0-80C0-108 36-117 58-96S96-76 116-98 136-122 146-94',

  // Yüzler: 1 sakin, 2 tedirgin, 3 korkmuş, 4 gülüyor. Hepsi çizilidir, hangisinin görüneceğini CSS seçer.
  _face(f, big) {
    const S = f.sac, N = '#17324d', M = '#7a3328', dx = Math.sign(180 - f.x) * 3;
    const eyes = '<circle cx="-12" cy="0" r="3.4" fill="' + N + '"/><circle cx="12" cy="0" r="3.4" fill="' + N + '"/>';
    const wide = `<circle cx="-12" cy="-1" r="8.5" fill="#fff"/><circle cx="12" cy="-1" r="8.5" fill="#fff"/><circle cx="${dx - 12}" cy="3" r="3" fill="${N}"/><circle cx="${dx + 12}" cy="3" r="3" fill="${N}"/><path d="M-22-14L-6-19M22-14L6-19" stroke="${S}" stroke-width="3.2" stroke-linecap="round"/>`;
    const drop = '<path d="M33-34q7 10 0 13q-7-3 0-13zM-37-18q6 8 0 11q-6-3 0-11z" fill="#9fd3ea"/>';
    return `<g class="y1">${eyes}<path d="M-10 13Q0 23 10 13" fill="none" stroke="${M}" stroke-width="3" stroke-linecap="round"/></g>
      <g class="y2">${wide}${drop}<path d="M-11 20q4-7 7-1t7-1 8 2" fill="none" stroke="${M}" stroke-width="3.5" stroke-linecap="round"/></g>
      <g class="y3">${wide}${drop}<ellipse cx="0" cy="19" rx="9" ry="10" fill="${M}"/><path d="M-7 13h14v3H-7z" fill="#fff"/></g>
      <g class="y4">${eyes}<path d="M-12 11H12Q10 25 0 25T-12 11z" fill="${M}"/><path d="M-9 11H9v4H-9z" fill="#fff"/></g>
      <g class="is" fill="#2b2b33" opacity=".5"><circle cx="-15" cy="13" r="6"/><circle cx="17" cy="-6" r="5"/><circle cx="4" cy="22" r="4"/></g>`;
  },

  person(i) {
    const f = this.FRIENDS[i], S = f.sac, [K, Kd] = f.giysi, T = f.ten;
    const hair = [
      [`<g fill="${S}">${[[-30, -14], [-34, 4], [-24, -32], [-8, -42], [10, -43], [26, -32], [33, -14], [34, 4]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="15"/>`).join('')}</g>`,
        `<g fill="${S}"><circle cx="-18" cy="-27" r="12"/><circle cx="0" cy="-31" r="12"/><circle cx="18" cy="-27" r="12"/></g>`],
      ['', `<path d="M-33-2C-40-46 0-52 14-42 34-42 36-20 33-2L27-16C12-14-8-18-18-26-20-18-26-12-28-4z" fill="${S}"/><path d="M-31 4C-28 20-20 14-10 10H10C20 14 28 20 31 4 34 30 16 42 0 42S-34 30-31 4z" fill="${S}"/>`],
      ['', '<path d="M-34-12C-34-50 34-50 34-12z" fill="#9a89cc"/><path d="M-36-14H50q0 8-10 8H-36z" fill="#7665ab"/>']][i];
    return `<g class="kisi" data-i="${i}" style="--gx:${(i - 1) * 14}px"><g transform="translate(${f.x} ${f.y}) scale(.92)">${hair[0]}
      <path d="M-12 26h24v26h-24z" fill="${T}"/><path d="M-12 32q12 10 24 0v8q-12 8-24 0z" opacity=".1"/>
      <path d="M-60 100Q-60 50-24 46-12 58 0 58T24 46Q60 50 60 100z" fill="${K}"/><path d="M-24 46Q-12 58 0 58T24 46" stroke="${Kd}" stroke-width="5" fill="none"/>
      <circle cx="-33" cy="2" r="6" fill="${T}"/><circle cx="33" cy="2" r="6" fill="${T}"/><path d="M-32-6C-32-42 32-42 32-6V6C32 24 16 36 0 36S-32 24-32 6z" fill="${T}"/>${hair[1]}
      <g fill="#e98468" opacity=".4"><circle cx="-21" cy="10" r="5"/><circle cx="21" cy="10" r="5"/></g>${this._face(f)}
      <g class="el"><path d="M-52 88Q-78 44-42 4M52 88Q78 44 42 4" stroke="${Kd}" stroke-width="19" stroke-linecap="round" fill="none"/><ellipse cx="-37" cy="0" rx="11" ry="14" fill="${T}"/><ellipse cx="37" cy="0" rx="11" ry="14" fill="${T}"/></g></g></g>`;
  },

  people() { return [0, 1, 2].map(i => this.person(i)).join(''); },

  room() {
    const bars = Array.from({ length: 14 }, (_, i) => `<rect x="${i * 60 - 250}" y="-600" width="26" height="1100" fill="#fff" opacity=".045"/>`).join('');
    const shade = this.FRIENDS.map(f => `<g><circle cx="${f.x}" cy="${f.y - 44}" r="46"/><path d="M${f.x - 74} ${f.y + 90}q0-92 74-92t74 92z"/></g>`).join('');
    return `<rect class="duvar" x="-300" y="-600" width="960" height="1100"/>${bars}
      <path class="lamba" d="M158-20L-10 470H370L202-20z" fill="#ffe3a6" opacity=".2"/><g class="golge">${shade}</g>${this.people()}
      <ellipse cx="180" cy="470" rx="300" ry="190" fill="#5d3a2b"/><ellipse cx="180" cy="460" rx="300" ry="188" fill="#8a573c"/><ellipse cx="180" cy="460" rx="270" ry="166" fill="none" stroke="#a06a4a" stroke-width="3"/>`;
  },

  bomb() {
    const r = this.R, crack = [['#ee7a4c', 7], ['#ffd98a', 2.8]].map(([c, w]) => `<path d="M-69-9l14 9 2-17 14 4M-40 58l6-17 14 3 4-16M68 19l-16 7-1 16-16 1M14-68l4 16 15 1 3 14M7 70l4-14 12-1 4-13" stroke="${c}" stroke-width="${w}"/>`).join('');
    return `<g class="lamba"><path d="M180-600V72" stroke="#0d1b30" stroke-width="4"/><path d="M134 98Q140 68 180 68T226 98z" fill="#41897d"/><ellipse cx="180" cy="98" rx="46" ry="6" fill="#ffe9b5"/></g>
      <g class="kol"><g class="sol"><path d="M30 520Q30 430 58 386" stroke="#2f5f8c" stroke-width="42" stroke-linecap="round" fill="none"/><circle cx="62" cy="372" r="20" fill="#f2c7a2"/></g><g class="sag"><path d="M330 520Q330 430 302 386" stroke="#2f5f8c" stroke-width="42" stroke-linecap="round" fill="none"/><circle cx="298" cy="372" r="20" fill="#f2c7a2"/></g></g>
      <g class="bomba"><ellipse cx="0" cy="${r + 8}" rx="${r * .8}" ry="9" fill="#0c1a2b" opacity=".35"/>
        <path d="${this.FUSE}" stroke="#0c1a2b" stroke-opacity=".5" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="1 11"/>
        <path class="fitil" d="${this.FUSE}" stroke="#f0dfb8" stroke-width="8" fill="none"/><path class="orgu" d="${this.FUSE}" stroke="#b98f56" stroke-width="8" fill="none"/>
        <rect x="-17" y="-86" width="34" height="23" rx="6" fill="#8fa3b3"/><rect x="-17" y="-86" width="34" height="8" rx="4" fill="#b9cad6"/>
        <circle r="${r}" fill="#14273e"/><path d="M25-67A${r} ${r} 0 0 1-43 58 76 76 0 0 0 25-67z" fill="#0c1a2b"/><path class="kor" d="M-68 24A${r} ${r} 0 0 0 68 24Q0 52-68 24z" fill="#ee7a4c"/>
        <path d="M-50-20Q-43-45-19-55" stroke="#fff" stroke-width="6.5" stroke-linecap="round" fill="none" opacity=".85"/><g class="catlak" fill="none" stroke-linecap="round" stroke-linejoin="round">${crack}</g>
        <g class="alev"><g><path d="M0-26C10-14 17-8 15 4 13 14 6 18 0 18S-13 14-15 4C-17-6-6-10 0-26z" fill="#ee7a4c"/><path d="M0-12C6-5 9-1 8 5 7 11 3 13 0 13S-7 11-8 5C-9-1-3-4 0-12z" fill="#ffd98a"/><g fill="#ffd98a"><circle cx="-24" cy="-8" r="2.5"/><circle cx="22" cy="-14" r="2.5"/><circle cx="-18" cy="-24" r="2.5"/><circle cx="26" cy="6" r="2.5"/></g></g></g></g>
      <g class="tutan"><circle cx="-38" cy="6" r="12"/><circle cx="38" cy="6" r="12"/></g><g class="kucuk">${this.burst(0, 0, 62)}</g>`;
  },

  burst(x, y, r) {
    const star = (a, b, n, fill, o) => {
      let d = '';
      for (let i = 0; i < n * 2; i++) { const t = (i * 180 / n + o) * Math.PI / 180, q = i % 2 ? b : a * (1 + ((i * 7) % 5 - 2) * .05); d += `${i ? 'L' : 'M'}${(x + q * Math.cos(t)).toFixed(1)} ${(y + q * Math.sin(t) * .86).toFixed(1)}`; }
      return `<path d="${d}z" fill="${fill}" stroke="${fill}" stroke-width="${r / 20}" stroke-linejoin="round"/>`;
    };
    return `<g fill="#dfe8ee">${[[-1.05, -.35, .34], [1.02, -.45, .36], [-.95, .5, .32], [.98, .48, .34], [-.4, -.88, .3], [.5, -.86, .28]].map(([a, b, q]) => `<circle cx="${x + a * r}" cy="${y + b * r}" r="${q * r}"/>`).join('')}</g>`
      + star(r * 1.2, r * .86, 13, '#ee7a4c', 0) + star(r * 1.02, r * .74, 13, '#f5b155', 9) + star(r * .86, r * .7, 12, '#fffaf0', 4);
  },

  // Bomba sizde patladı: bütün alan ışın, ortada kelimenin yazılacağı boşluk
  blast() {
    const rays = Array.from({ length: 18 }, (_, i) => { const p = (g) => `${(180 + 700 * Math.cos(g * Math.PI / 180)).toFixed(0)} ${(244 + 700 * Math.sin(g * Math.PI / 180)).toFixed(0)}`; return `<path d="M180 244L${p(i * 20)}L${p(i * 20 + 10)}z" fill="#ee7a4c"/>`; }).join('');
    const at = [[44, 372], [180, 92], [316, 372]];
    return `<rect x="-400" y="-400" width="1160" height="1300" fill="#6b3038"/>${rays}${[0, 1, 2].map(i => { const f = this.FRIENDS[i]; return `<g class="uc${i}" transform="translate(${at[i][0] - f.x * .76} ${at[i][1] - f.y * .76}) scale(.76)">${this.person(i)}</g>`; }).join('')}${this.burst(180, 244, 128)}`;
  },

  html() {
    const s = (cls, h) => `<svg class="${cls}" focusable="false">${h}</svg>`;
    return `<div class="ta-oda" id="ta-oda" data-p="1" data-is="sakin" aria-hidden="true">${s('ta-a', this.room())}<div class="ta-gece"></div>${s('ta-b', this.bomb())}${s('ta-p', this.blast())}</div>`;
  },

  get el() { return document.getElementById('ta-oda'); },

  // Sahne, ekrandaki yer tutucunun (.mq-up) tam arkasına oturur. alt: görünen en alt birim, en: en az bu kadar birim yükseklik görünsün
  fit(box, alt = 466, en = 400) {
    const el = this.el;
    if (!el || !box) return;
    const p = el.parentNode.getBoundingClientRect(), r = box.getBoundingClientRect(), w = r.width || 1, h = r.height || 1;
    Object.assign(el.style, { left: `${r.left - p.left}px`, top: `${r.top - p.top}px`, width: `${w}px`, height: `${h}px` });
    const vh = Math.max(en, 360 * h / w), vw = vh * w / h, y = alt - vh;
    this.k = h / vh; this.y0 = y; this.x0 = 180 - vw / 2;
    el.querySelectorAll('.ta-a, .ta-b').forEach(s => s.setAttribute('viewBox', `${this.x0} ${y} ${vw} ${vh}`));
    const ph = Math.max(300, 360 * h / w), pw = ph * w / h;
    this.pk = h / ph;
    el.querySelector('.ta-p').setAttribute('viewBox', `${180 - pw / 2} ${244 - ph / 2} ${pw} ${ph}`);
    el.classList.toggle('kisa', ph < 360);
    this.fuse(this.ratio == null ? 1 : this.ratio);
  },

  state(name) { const el = this.el; if (el) { el.dataset.is = name; this.fuse(this.ratio == null ? 1 : this.ratio); } },
  phase(p) { const el = this.el; if (el && el.dataset.p !== String(p)) el.dataset.p = p; },

  // Eller etiketin iki kenarında dursun
  hands(px) { const el = this.el; if (el) el.style.setProperty('--el', `${Math.max(0, px / this.k / 2 - 118)}px`); },

  // Fitilin kalanı (0..1): örgü kısalır, alev ucunda durur, ışık alevi izler
  fuse(ratio) {
    const el = this.el;
    if (!el) return;
    this.ratio = ratio;
    const path = el.querySelector('.fitil');
    if (this._path !== path) { this._path = path; try { this._len = path.getTotalLength(); } catch (e) { this._len = 260; } }
    const n = Math.max(6, this._len * ratio), q = path.getPointAtLength(n);
    path.setAttribute('stroke-dasharray', `${n} 999`);
    el.querySelector('.orgu').setAttribute('stroke-dasharray', `${'2 4 '.repeat(Math.floor(n / 6))}0 999`);
    el.querySelector('.alev').style.transform = `translate(${q.x}px, ${q.y}px)`;
    const f = this.FRIENDS[this.holder], s = f ? .5 : [1, 1, 1.12, 1.3][el.dataset.p] || 1, x = f ? f.x : this.BX, y = f ? f.y + 108 : this.BY;
    el.style.setProperty('--ix', `${(x + q.x * s * (this.holder === 2 ? -1 : 1) - this.x0) * this.k}px`);
    el.style.setProperty('--iy', `${(y + q.y * s - this.y0) * this.k}px`);
    el.style.setProperty('--ir', `${(f ? 175 : 285) * this.k}px`);
  },

  // Bomba kimde: null = sizde. blast: onun elinde patladı (yüzünde is kalır)
  give(i, blast = false) {
    const el = this.el;
    this.holder = i;
    if (!el) return;
    const f = this.FRIENDS[i];
    el.classList.toggle('gitti', !!f);
    el.classList.toggle('patladi', !!f && blast);
    el.classList.toggle('ters', i === 2);   // sağdaki arkadaşta fitil ekrandan taşmasın
    if (f) { el.style.setProperty('--bx', `${f.x}px`); el.style.setProperty('--by', `${f.y + 108}px`); el.style.setProperty('--ten', f.ten); }
    el.querySelectorAll('.kisi').forEach(k => {
      const mine = Number(k.dataset.i) === i;
      k.classList.toggle('sira', !!f && mine);
      if (blast && mine) k.classList.add('isli');
    });
    this.fuse(this.ratio == null ? 1 : this.ratio);
  },

  reset() { this.holder = null; this.ratio = 1; const el = this.el; if (el) { el.className = 'ta-oda'; el.dataset.p = '1'; el.querySelectorAll('.kisi').forEach(k => k.classList.remove('sira', 'isli')); } }
};

class TimeAttackGame extends MqScreen {
  static NAME = 'İnfilak';
  static SEEN_MIN = 20;   // daha azıyla turda aynı kelimeler döner
  static BEST_KEY = 'time_attack_best_v1';     // 'bomba20' → kaç kez elden ele; eski puan kayıtları (60, can15…) durur
  static SEC_KEY = 'time_attack_sec_v1';       // { bomba: 20 }: son seçilen fitil
  static LIVES = 3;
  static FUSES = [[12, 'Kısa', '12 saniye'], [20, 'Orta', '20 saniye'], [30, 'Uzun', '30 saniye'], [0, 'Sürpriz', 'Belli değil']];
  static SURPRISE = [12, 28];
  static PASS = 4000;     // bu kadar ya da daha az kalmışken bilinirse bomba arkadaşta patlar
  static FAIR = 6000;     // kelime geldiğinde fitil bundan azsa süre dolması yanlış sayılmaz
  static SHOW = 5;        // sürpriz fitilde sayı son bu kadar saniyede görünür
  static FASTER = .92;    // arkadaşta her patlamada yeni fitil biraz kısalır
  static MIN_FUSE = 8;
  static LIMIT = 60;      // tur en çok bu kadar doğruda biter
  static GO = 420;        // bomba arkadaşta görünme süresi (fitil bu arada bekler)
  static GO_BLAST = 950;

  constructor() {
    super();
    this.cls = 'ta';
    this.back = BombRoom.html();
    this.fuse = 20;              // seçilen fitil (sn), 0 = sürpriz
    this.duration = 20;          // eldeki bombanın fitili
    this.lives = 0;
    this.endTime = 0;
    this.pausedLeft = null;
    this.tick = null;
    this.timers = [];
    this.awaitingContinue = false;
    this.keyHandler = (e) => this.onKey(e);
    this.resizeHandler = () => { if (this.root && this.root === this._root) this.fit(); };
    // Sekme/uygulama arka plana geçince süre durur, dönünce kaldığı yerden akar
    this.visibilityHandler = () => {
      if (this.phase !== 'play') return;
      if (document.hidden) { if (this.pausedLeft == null) { this.autoPaused = true; this.pauseClock(); } }
      else if (this.autoPaused) { this.autoPaused = false; if (!this.awaitingContinue) this.resumeClock(); }
    };
  }

  bestKey() { return 'bomba' + this.fuse; }

  loadBest() {
    try { return JSON.parse(localStorage.getItem(TimeAttackGame.BEST_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  _secs() { try { return JSON.parse(localStorage.getItem(TimeAttackGame.SEC_KEY) || '{}') || {}; } catch (e) { return {}; } }

  init() {
    setGameHeader(TimeAttackGame.NAME, 'Patlamadan elinizden çıkarın');
    window.addEventListener('keydown', this.keyHandler);
    window.addEventListener('resize', this.resizeHandler);
    document.addEventListener('visibilitychange', this.visibilityHandler);
    const old = this._secs().bomba;
    if (TimeAttackGame.FUSES.some(f => f[0] === old)) this.fuse = old;
    if (WordStore.getWords().length === 0 || WordStore.getAllWords().length < 4) {
      this.phase = 'empty';
      this.frame(1, `<div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>${TimeAttackGame.NAME}</h1></div></div>
        <div class="mq-page"><p class="mq-note">Bu oyun için en az 4 kelime gerekli.</p></div>`);
      BombRoom.state('yok');
      return;
    }
    this.renderSetup();
  }

  // ------------------------------------------------------------- Ayar ekranı
  renderSetup() {
    this.phase = 'select';
    const best = this.loadBest()[this.bestKey()];
    if (!this.frame(1, `
      <div class="mq-up ta-kisa"><div class="mq-top">${this.exitHtml()}</div></div>
      <div class="mq-page">
        <h1 class="ta-ad">${TimeAttackGame.NAME}</h1>
        <p class="mq-note">Kelimeyi bilin, bomba arkadaşınıza geçsin. Fitil sönmez, bomba geri gelir. Üç bomba elinizde patlarsa tur biter.</p>
        <h2>Fitil ne kadar uzun olsun?</h2>
        <div class="mq-modes ta-fuses">${TimeAttackGame.FUSES.map(([n, ad, not]) => `<button type="button" class="ta-dur ${n === this.fuse ? 'on' : ''}" aria-pressed="${n === this.fuse}" data-duration="${n}">${ad}<span>${not}</span></button>`).join('')}</div>
        ${synonymModeWords(WordStore.getWords()) ? '<p class="mq-note" id="ta-syn-note">Eş Anlamlılarla Çalış açık: her soruda kelimenin eş anlamlısı sorulur.</p>' : ''}
        ${best ? `<p class="mq-note" id="ta-best">Bu fitille rekorunuz: ${best} kez elden ele.</p>` : ''}
      </div>
      <button type="button" class="mq-main" id="ta-start">Başla</button>`)) return;
    BombRoom.reset();
    BombRoom.state('sakin');
    this.fit();
    this.root.querySelectorAll('.ta-dur').forEach(b => b.addEventListener('click', () => {
      this.fuse = Number(b.dataset.duration);
      try { localStorage.setItem(TimeAttackGame.SEC_KEY, JSON.stringify({ ...this._secs(), bomba: this.fuse })); } catch (e) { /* yoksay */ }
      this.renderSetup();
      TapGuard.release(this.root);     // aynı ekran: ikinci seçim bekletilmez
      const on = this.root.querySelector('.ta-dur.on');
      if (on) on.focus({ preventScroll: true });
    }));
    this.on('ta-start', () => this.startRound());
  }

  startRound(fuse = this.fuse) {
    this.phase = 'play';
    this.fuse = fuse;
    this.correctCount = 0;        // kaç kez elden ele: oyunun skoru budur
    this.wrongCount = 0;
    this.blasts = 0;              // arkadaşların elinde patlayanlar
    this.lives = TimeAttackGame.LIVES;
    this.missed = new Map();      // kelime anahtarı → kelime (turda yanlış yapılanlar)
    this.fixed = new Set();       // kaçırılıp aynı turda doğru bilinenler
    this.saved = null;
    this.awaitingContinue = false;
    this.autoPaused = false;
    this.tries = new Map();       // kelime → bu turdaki yanlış sayısı
    this.wasRetry = false;
    this.last = null;
    this.friend = null;
    this.retryQueue = [];         // { word, dueAt } — birkaç soru sonra tekrar
    this.asked = 0;
    this.synMode = !!synonymModeWords(WordStore.getWords());
    this.queue = this._order();
    BombRoom.reset();
    this._light();
    clearInterval(this.tick);
    this.tick = setInterval(() => this.updateClock(), 100);
    this.nextQuestion();
  }

  get score() { return this.correctCount; }

  // ------------------------------------------------------------------- Fitil
  // Yeni bomba. Arkadaşta patladıkça fitil kısalır: iyi oynayan için de tur gerilir
  _light() {
    const [a, b] = TimeAttackGame.SURPRISE, base = this.fuse || a + Math.random() * (b - a);
    this.duration = Math.max(TimeAttackGame.MIN_FUSE, base * TimeAttackGame.FASTER ** this.blasts);
    this.endTime = Date.now() + this.duration * 1000;
    this.pausedLeft = null;
    if (document.hidden) { this.autoPaused = true; this.pauseClock(); }
  }

  timeLeftMs() {
    return this.pausedLeft != null ? this.pausedLeft : Math.max(0, this.endTime - Date.now());
  }
  pauseClock() { if (this.pausedLeft == null) this.pausedLeft = this.timeLeftMs(); }
  resumeClock() { if (this.pausedLeft != null) { this.endTime = Date.now() + this.pausedLeft; this.pausedLeft = null; } }

  updateClock() {
    if (this.phase !== 'play' || this.awaitingContinue) return;
    const left = this.timeLeftMs(), sec = Math.ceil(left / 1000), p = left <= TimeAttackGame.PASS ? 3 : left <= this.duration * 550 ? 2 : 1;
    const lbl = document.getElementById('ta-sec');
    if (lbl) {
      const t = this.fuse || sec <= TimeAttackGame.SHOW ? String(sec) : '';
      if (lbl.textContent !== t) lbl.textContent = t;
      lbl.dataset.p = p;
    }
    if (BombRoom.holder == null) BombRoom.phase(p);
    BombRoom.fuse(Math.min(1, left / (this.duration * 1000)));
    if (left <= 0 && this.pausedLeft == null) this._timeUp();
  }

  _timeUp() {
    if (!this.q || this.q.locked) return;
    this.q.locked = true;
    this._mark(-1);
    this._miss(null);
  }

  // ------------------------------------------------------------------- Soru
  pickWord() {
    // Önce zamanı gelmiş tekrarlar; iki tekrar arka arkaya gelmez, araya yeni kelime girer (çok yanlışta tur aynı birkaç kelimeye takılmasın)
    const i = this.retryQueue.findIndex(r => r.dueAt <= this.asked && r.word !== this.last);
    if (i >= 0 && !this.wasRetry) { this.wasRetry = true; return (this.last = this.retryQueue.splice(i, 1)[0].word); }
    this.wasRetry = false;
    if (!this.queue.length) this.queue = this._order();
    if (this.queue.length > 1 && this.queue[0] === this.last) this.queue.push(this.queue.shift());
    const word = this.queue.shift();
    if (word && ScopeTour.ranked) ScopeTour.mark(word);
    return (this.last = word);
  }

  // Eş Anlamlılarla Çalış açıksa yalnızca eş anlamlısı olan kelimeler
  // Süre baskısında yeni kelime öğretilmez: başlangıç düzeyinde en az 20 görülmüş kelime varsa yalnızca onlar sorulur
  _order() {
    // Parçada önce bilinmemiş kelimeler; hepsi bilinince (ya da kaçanlar sırasını beklerken) parçanın tamamı döner
    const wait = new Set(this.retryQueue.map(r => r.word));
    if (ScopeTour.ranked && !this.synMode) { const l = ScopeTour.sorted(this.roundPool()), free = l.filter(w => !wait.has(w)); return free.length ? free : l; }
    const left = ScopeTour.part ? WordStore.scope.left().filter(w => !wait.has(w)) : [];
    const order = WordProgress.order(left.length ? left : this.roundPool(), { gameType: 'time-attack', limit: 400 }), idle = order.filter(w => !wait.has(w)), all = idle.length ? idle : order;
    if (!LevelFocus.beginner()) return all;
    const seen = all.filter(w => { const p = WordProgress.get(w); return p && p.seen; });
    return seen.length < TimeAttackGame.SEEN_MIN ? all : seen;
  }

  roundPool() {
    return uniqueWords((this.synMode && synonymModeWords(WordStore.getWords())) || WordStore.getWords());
  }

  nextQuestion() {
    if (this.phase !== 'play') return;
    const word = this.pickWord();
    if (!word) { this.finish(); return; }
    this.asked++;
    this.q = this._question(word);
    this.q.from = this.timeLeftMs();
    this.render();
  }

  _question(word) {
    if (this.synMode) {
      const sq = buildSynonymQuestion(word, 4);
      if (sq) return { word, dir: 'syn', syn: sq, options: sq.options, locked: false };
    }
    const dir = WordProgress.stageOf(word) >= 2 && Math.random() < 0.5 ? 'tr-to-en' : 'en-to-tr';
    const side = dir === 'en-to-tr' ? 'tr' : 'en';
    const distractors = pickDistractorWords(WordStore.getQuizDistractorPool(), word, 3, side);
    const options = shuffleArray([
      { text: side === 'tr' ? askTr(word) : word.en, correct: true, word },
      ...distractors.map(d => ({ text: side === 'tr' ? askTr(d) : d.en, correct: false, word: d }))
    ]);
    return { word, dir, options, locked: false };
  }

  _livesHtml() {
    return `<span class="ta-lives" id="ta-lives" role="img" aria-label="Kalan bomba hakkı: ${this.lives}">${Array.from({ length: TimeAttackGame.LIVES }, (_, i) => this.mini(i < this.lives)).join('')}</span>`;
  }

  mini(full) {
    return full
      ? '<svg class="full" width="30" height="34" viewBox="-14 -23 34 38" aria-hidden="true"><path d="M6-14q4-8 11-6" stroke="#e6cfa0" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="0" y="-16" width="10" height="7" rx="2" fill="#8fa3b3" transform="rotate(18 5 -12)"/><circle r="12" fill="#0f2136" stroke="#cfe0ec" stroke-width="2"/><path d="M-6-3q2-4 6-5" stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none"/></svg>'
      : '<svg width="30" height="34" viewBox="-14 -23 34 38" aria-hidden="true"><circle r="11" fill="none" stroke="#cfe0ec" stroke-width="2" stroke-dasharray="4 3.5"/></svg>';
  }

  render() {
    const { word, dir, options } = this.q, en = dir !== 'tr-to-en';
    const ask = dir === 'syn' ? 'Eş anlamlısı hangisi?' : en ? 'Türkçesi hangisi?' : 'İngilizcesi hangisi?';
    if (!this.frame(1, `
      <div class="mq-up"><div class="mq-top">${this.exitHtml()}${this._livesHtml()}</div>
        <b class="ta-sec" id="ta-sec" aria-hidden="true"></b><p class="ta-kimde" id="ta-kimde"></p>
        <div class="mq-word ta-tag" id="ta-tag"><h1 id="ta-word" ${en ? 'lang="en"' : ''}>${trHtml(en ? word.en : askTr(word))}</h1><p class="${dir === 'syn' ? 'ta-ask' : 'mq-sr'}">${ask}</p></div>
      </div>
      <div class="mq-opts" id="ta-options">
        ${options.map((o, i) => `<button type="button" class="mq-opt" data-i="${i}"><em>${i + 1}</em><span ${dir === 'en-to-tr' ? '' : 'lang="en"'}>${trHtml(o.text)}</span></button>`).join('')}
      </div>`)) return;
    this.root.querySelectorAll('.mq-opt').forEach(b => b.addEventListener('click', () => this.answer(Number(b.dataset.i))));
    BombRoom.give(null);
    BombRoom.state('oyun');
    this.updateClock();
    this.fit();
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (this.phase === 'play') this.fit(); });
    updateGameScore(this.score);
  }

  // Yazılar sığana kadar küçülür (şıklar, sonra etiket), sahne kalan yere oturur; hiçbir yazı kesilmez
  fit() {
    const root = this.root, up = root && root.querySelector('.mq-up');
    if (!up) return;
    const low = root.querySelector('.mq-opts, .mq-why'), tag = root.querySelector('.ta-tag'), hole = root.querySelector('.ta-delik'), h = up.querySelector('h1');
    if (low) {
      low.style.fontSize = '';
      let t = parseFloat(getComputedStyle(low).fontSize);
      while (low.scrollHeight > low.clientHeight + 1 && t > 15) low.style.fontSize = `${--t}px`;
    }
    if (this.phase === 'over' || this.phase === 'select') { BombRoom.fit(up, 330, 230); return; }
    BombRoom.fit(up);
    const H = up.clientHeight, k = BombRoom.k, n = h ? h.textContent.length : 0;
    if (tag) {
      const cap = H < 260 ? H - 24 : H * .5, w = Math.min(up.clientWidth - 24, (n > 34 ? 330 : 226) * k);
      tag.style.width = `${w}px`;
      let f = h.lang ? 40 * Math.min(1.25, k) : n > 60 ? 21 : n > 28 ? 25 : 30;
      h.style.fontSize = `${f}px`;
      while ((h.scrollWidth > h.clientWidth + 1 || tag.scrollHeight > cap) && f > 15) h.style.fontSize = `${--f}px`;
      tag.style.maxHeight = `${cap}px`;
      tag.style.bottom = `${Math.max(10, (466 - BombRoom.BY) * k - tag.offsetHeight / 2)}px`;
      BombRoom.hands(w);
      // Sayaç, ortadaki arkadaşın başının üstünde kalır
      up.style.setProperty('--bas', `${Math.max(30, (126 - BombRoom.y0) * k - 8)}px`);
    }
    if (hole) {
      const w = 176 * BombRoom.pk;
      hole.style.width = `${w}px`; hole.style.height = `${w * .72}px`;
      let f = 46 * Math.min(1.2, BombRoom.pk);
      h.style.fontSize = `${f}px`;
      while ((h.scrollWidth > h.clientWidth + 1 || h.offsetHeight > w * .72) && f > 14) h.style.fontSize = `${--f}px`;
    }
  }

  answer(i) {
    if (!this.q || this.q.locked || this.phase !== 'play' || !this.q.options[i] || document.hidden) return;
    const left = this.timeLeftMs();
    if (left <= 0) { this._timeUp(); return; }
    this.q.locked = true;
    const { word, dir, options } = this.q;
    const key = WordProgress.key(word);
    this._mark(i);
    if (!options[i].correct) { this._miss(options[i]); return; }
    this.correctCount++;
    if (this.missed.has(key)) this.fixed.add(key);
    // Bu turda kaçırılmış kelimenin cevabı az önce görüldü: hafızayı ilerletmez
    WordStore.recordSuccess(word.id, 'time-attack', this.missed.has(key) ? 'practice' : dir === 'tr-to-en' ? 'recall' : 'recognition');
    updateGameScore(this.score);
    this._pass(left <= TimeAttackGame.PASS);
  }

  // Bomba arkadaşa geçer; fitil bitmek üzereyse onun elinde patlar ve yeni bomba yanar
  _pass(blast) {
    this.pauseClock();
    const next = [0, 1, 2].filter(i => i !== this.friend);
    this.friend = next[Math.floor(Math.random() * next.length)];
    const at = BombRoom.FRIENDS[this.friend].at, note = document.getElementById('ta-kimde');
    if (blast) this.blasts++;
    BombRoom.give(this.friend, blast);
    this.root.querySelector('.mq-up').classList.add('gitti');
    if (note) note.innerHTML = blast ? `${at} patladı` : `${this.icon('ok')}${at}`;
    this.say(`Doğru. ${at}${blast ? ' patladı' : ''}`);
    this._later(() => {
      if (this.phase !== 'play') return;
      if (this.correctCount >= TimeAttackGame.LIMIT) { this.finish(); return; }
      if (blast) this._light();
      else if (!document.hidden) this.resumeClock();
      else this.autoPaused = true;
      this.nextQuestion();
    }, blast ? TimeAttackGame.GO_BLAST : TimeAttackGame.GO);
  }

  _mark(i) {
    this.root.querySelectorAll('.mq-opt').forEach((b, k) => {
      const right = this.q.options[k].correct;
      b.classList.add(right ? 'correct' : k === i ? 'wrong' : 'dim');
      if (right || k === i) b.querySelector('em').innerHTML = this.icon(right ? 'ok' : 'x');
    });
  }

  // chosen: seçilen yanlış şık; fitil bittiyse null
  _miss(chosen) {
    const { word, dir } = this.q;
    const key = WordProgress.key(word);
    this.q.short = !chosen && this.q.from < TimeAttackGame.FAIR;   // okumaya süre yetmedi
    if (!this.q.short) {
      this.wrongCount++;
      if (!this.missed.has(key)) {
        this.missed.set(key, word);
        WordStore.recordMistake(word.id, 'time-attack', dir === 'tr-to-en' ? 'recall' : 'recognition'); // turda kelime başına 1 kez
        if (chosen && dir !== 'syn') Confused.add(word, chosen.word);
      }
    }
    // Kaçan kelime önce 3, sonra 8 soru sonra gelir; üçüncü yanlışta bu turda yeniden araya girmez
    const n = this.tries.get(key) || 0;
    this.tries.set(key, n + 1);
    if (n < 2) this.retryQueue.push({ word, dueAt: this.asked + (n ? 8 : 3) });
    this.pauseClock();                       // öğrenme anı: "Devam" denene kadar yeni fitil yanmaz
    this.lives--;
    this._later(() => this._explain(chosen), 550);
  }

  _explain(chosen) {
    if (!this.q || this.phase !== 'play') return;
    const { word, syn, short } = this.q, cw = chosen && chosen.word, last = this.lives <= 0;
    const note = last ? 'Üç bomba da patladı.' : `${this.lives} bomba kaldı.`;
    this.awaitingContinue = true;
    this.frame(1, `
      <div class="mq-up"><div class="mq-top">${this.exitHtml()}${this._livesHtml()}</div>
        <div class="ta-delik"><h1 lang="en">${escapeHtml(word.en)}</h1></div></div>
      <div class="mq-why kr" data-level="${WkCard.color(word)}" id="ta-explain">
        <div class="mn-card kr" data-level="${WkCard.color(word)}"><div class="ta-anlam"><div class="mq-right">${syn ? `<span lang="en">${escapeHtml(syn.correct)}</span>` : Meanings.html(word.tr)}</div><button type="button" class="mq-round" id="ta-listen" aria-label="Dinle">${this.icon('sound')}</button></div></div>
        ${syn ? `<p>${trHtml(synonymExplainText(syn))}</p>` : ''}
        ${chosen ? `<div class="mq-chosen">${this.icon('x')}<div><strong>Yanlış. Seçtiğiniz:</strong><span>${escapeHtml(cw ? cw.en : chosen.text)}${cw ? ` = ${trHtml(cw.tr)}` : ''}</span></div></div>`
        : `<p><strong>Fitil bitti.</strong>${short ? ' Bu kelimeye süreniz yetmedi, yanlış sayılmadı.' : ''}</p>`}
        <p class="ta-note">${note}${last ? '' : ' Bu kelime birazdan yine sorulacak.'}</p>
      </div>
      <button type="button" class="mq-main" id="ta-continue">${last ? 'Sonucu gör' : 'Devam'}</button>`);
    BombRoom.state('patladi');
    this.fit();
    this.say(`${chosen ? 'Yanlış' : 'Fitil bitti'}. Doğrusu: ${word.en}, ${syn ? syn.correct : word.tr}. ${note}`);
    this.on('ta-listen', () => AudioService.speak(word.en));
    this.on('ta-continue', () => this._continue());
    document.getElementById('ta-continue').focus({ preventScroll: true });
  }

  _continue() {
    if (!this.awaitingContinue || this.phase !== 'play') return;
    this.awaitingContinue = false;
    if (this.lives <= 0) { this.finish(); return; }
    BombRoom.phase(1);
    this._light();
    this.nextQuestion();
  }

  _later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
  _clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; }

  onKey(e) {
    // e.repeat: tuşa basılı tutmak sonraki soruları kendiliğinden cevaplamasın
    if (this.phase !== 'play' || !this.q || e.ctrlKey || e.metaKey || e.altKey) return;
    const enter = e.key === 'Enter' || e.key === ' ';
    if (e.repeat) { if (enter) e.preventDefault(); return; }
    if (this.awaitingContinue) {
      const other = e.target && e.target.closest && e.target.closest('button');
      if (enter && other && other.id !== 'ta-continue') return;   // odaktaki düğme (dinle, geri) kendi işini yapsın
      if (enter || e.key === 'ArrowRight') { e.preventDefault(); this._continue(); }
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
    const prev = best[this.bestKey()] || 0;
    this.saved = { prev, isRecord: this.score > prev };
    if (this.saved.isRecord) {
      best[this.bestKey()] = this.score;
      try { localStorage.setItem(TimeAttackGame.BEST_KEY, JSON.stringify(best)); } catch (e) { /* yoksay */ }
    }
    try { if (AuthStore && AuthStore.user && AuthStore.user.id) AuthStore.recordStatToBackend('time-attack', this.score * 10, []); } catch (e) { /* yoksay */ }
    WordProgress.flush();
    return this.saved;
  }

  // ------------------------------------------------------------------- Sonuç
  finish() {
    if (this.phase !== 'play') return;
    this.phase = 'over';
    this.awaitingContinue = false;
    clearInterval(this.tick);
    this._clearTimers();
    const { prev, isRecord } = this._save();
    const missed = Array.from(this.missed.values());
    const record = isRecord ? (prev ? `Yeni rekorunuz, eskisi ${prev} idi.` : 'İlk rekorunuz.') : prev ? `Rekorunuz ${prev}.` : '';
    if (!this.frame(1, `
      <div class="mq-up ta-kisa"><div class="mq-top">${this.exitHtml()}</div></div>
      <div class="mq-page">
        <h1 class="ta-ad">${this.score ? `${this.score} kez elden ele` : 'Tur bitti'}</h1>
        <p class="mq-note">${[record, this.blasts ? `${this.blasts} bomba arkadaşlarınızın elinde patladı.` : ''].filter(Boolean).join(' ')}</p>
        ${missed.length ? `<h2>Bir daha bakalım</h2>${missed.map(w => `
          <div class="mq-miss"><div><b lang="en">${escapeHtml(w.en)}</b><span>${trHtml(w.tr)}</span>${this.fixed.has(WordProgress.key(w)) ? '<small>Sonra doğru bildiniz</small>' : ''}</div>
            <button type="button" class="mq-round ta-speak" data-word="${escapeHtml(w.en)}" aria-label="${escapeHtml(w.en)}: dinle">${this.icon('sound')}</button></div>`).join('')}` : ''}
        <button type="button" class="ta-link" id="ta-change">Fitili değiştir</button>
      </div>
      ${endFoot({ missed: missed.length, study: 'ta-study', home: 'ta-home', again: 'ta-replay', label: 'Yeniden oyna' })}`)) return;
    BombRoom.give(null);
    BombRoom.state('son');
    this.fit();
    this.on('ta-home', () => closeGame());
    this.root.querySelectorAll('.ta-speak').forEach(b => b.addEventListener('click', () => AudioService.speak(b.dataset.word)));
    this.on('ta-replay', () => this.startRound());
    this.on('ta-change', () => this.renderSetup());
    this.on('ta-study', () => {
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
    window.removeEventListener('keydown', this.keyHandler);
    window.removeEventListener('resize', this.resizeHandler);
    document.removeEventListener('visibilitychange', this.visibilityHandler);
  }
}

GAMES['time-attack'] = TimeAttackGame;


// Kolaydan Zora (Zirve Tırmanışı): seviye haritası → 10 öğrenme kartı → 10 soruluk test → sonuç.
//  * Kartlar ÖĞRETİR, puan/ilerleme yazmaz; ilerlemeyi test yazar (WordStore.recordMistake/recordSuccess).
//  * Test: elle yazılmış cümlesi olan kelime cümle içinde, diğerleri yarı yarıya EN→TR / TR→EN. Yanlışta "Devam" beklenir,
//    kelime testin sonunda bir kez daha sorulur ('practice', puana girmez).
//  * %80 ilk seferde doğru = geçti; yalnızca ilk seferde bilinen kelimeler tamamlanmış sayılır, kaçırılanlar yeni derste gelir.
//  * Seviye yalnızca sunucu leveled_up döndürünce yükselir. Sonuç kaydedilemezse cihazda bekletilir ve sonra gönderilir.
// Kolaydan Zora: seviyeler → öğrenme kartları → test → sonuç. Tam ekran 2D, Kelime Kartları / Çoktan Seçmeli ile aynı çerçeve (.ls).
class StepByStepLessonsGame extends MqScreen {
  static LEVELS = ['Başlangıç', 'Temel', 'Orta', 'İleri', 'Zirve'];
  static ABOUT = ['Günlük hayatın ilk kelimeleri', 'Sık kullanılan temel kelimeler', 'Okuduğunuzu anlamak için', 'Sınav metinlerinin kelimeleri', 'Nadir ve ileri kelimeler'];
  static PASS = 0.8;
  static CORRECT_DELAY = 1300;   // anlam sorusunda doğru bu kadar görünür
  static WRONG_DELAY = 650;      // yanlışta önce şıklar işaretlenir, sonra açıklama gelir

  constructor() {
    super();
    this.cls = 'ls';
    this.phase = 'loading';       // loading | map | cards | quiz | result | destroyed
    this.run = 0;                 // geç dönen isteklerin eski ekranı çizmesini önler
    this.levels = [];
    this.userLevel = 1;
    this.level = 1;
    this.lessonWords = [];
    this.claimed = new Set();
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
    setGameHeader('Kolaydan Zora', 'Kelimeleri öğrenin, testi geçin');
    FlashcardSettings.load();
    updateGameScore(0);
    if (opts.level) { this.level = opts.level; await this.startLesson(opts.level); return; }   // Seviyemi Bul sonucundan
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
        asked: [...this.asked], missed: [...this.missed.values()].map(id), claimed: [...this.claimed], before: [...this.stageBefore]
      }));
    } catch (e) { /* yoksay */ }
  }
  // Bu cihazda en az bir ders sonuna kadar götürüldü mü (Bugün'deki "Seviyemi bul" önerisi o zaman kalkar)
  static anyFinished(uid) { try { return localStorage.getItem(`lesson_done_v1_${uid}`) === '1'; } catch (e) { return true; } }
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
    this.claimed = new Set(o.claimed || []);
    this.deck = o.deck.map(([id, repeat]) => ({ word: w(id), repeat })).filter(d => d.word);
    if (o.phase === 'quiz' || !this.deck.length) { this.startQuiz(); return true; }
    this.phase = 'cards';
    this.cardIndex = Math.min(this.deck.length - 1, Math.max(0, o.card));
    this._renderCard();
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

  _on(id, fn) { this.on(id, fn); }
  get heading() { return 'Kolaydan Zora'; }

  _exitTitle(title) { return `<div class="mq-up mq-head"><div class="mq-top">${this.exitHtml()}<h1>${title}</h1></div></div>`; }

  _loading(text) {
    this.phase = 'loading';
    this._clearTimers();
    this.frame(2, `${this._exitTitle(this.heading)}<div class="ls-state"><p role="status">${text}</p></div>`);
  }

  _error(title, message, retry) {
    this.phase = 'error';
    this.frame(2, `${this._exitTitle(this.heading)}
      <div class="ls-state"><h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p></div>
      <div class="ls-foot">
        ${retry ? '<button type="button" id="lesson-error-retry" class="wk-main">Tekrar dene</button>' : ''}
        <button type="button" id="lesson-exit" class="wk-link">Geri dön</button>
      </div>`);
    this._on('lesson-error-retry', retry);
    this._on('lesson-exit', () => closeGame());
  }

  // ---------------------------------------------------------------- HARİTA
  async openMap(first = false) {
    const run = ++this.run;
    this._loading('Seviyeler hazırlanıyor...');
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
  }

  _open(n) { const l = this.levels[n - 1]; return !!l && l.total > 0; }

  // Basamak: seviyenin 100 kelimelik dilimi. 2.000 kelimelik seviye göz korkutmasın, hedef hep yakın olsun.
  static STEP = 100;
  static step(l) {
    const S = this.STEP, of = Math.max(1, Math.ceil(l.total / S)), n = Math.min(of, Math.floor(l.done / S) + 1), from = (n - 1) * S;
    return { n, of, done: l.done - from, size: Math.min(S, l.total - from) };
  }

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
    this._clearTimers();
    const allDone = this.levels.every(l => l.done >= l.total);
    const fresh = !LevelTestGame.last(this._uid) && this.levels.every(l => !l.done);     // hiç başlamamış: test öne çıkar
    const filtered = WordStore.useOnlyStudyList || WordStore.useOnlyDifficult;
    this.frame(2, `${this._exitTitle('Kolaydan Zora')}
      <div class="mq-page">
        ${filtered ? '<p class="mq-note ls-note">Yalnızca seçtiğiniz (özel / zorlu) kelimelerle çalışıyorsunuz.</p>' : ''}
        <div class="ls-levels" role="radiogroup" aria-label="Seviye">
          ${this.levels.map((l, i) => `<button type="button" class="ls-level" data-level="${l.level}" role="radio" ${l.total ? '' : 'disabled'}>
              <span class="ls-no kr" data-level="${l.level}" aria-hidden="true">${l.level}</span>
              <span class="ls-name">Seviye ${l.level} · ${StepByStepLessonsGame.LEVELS[i]}<small>${StepByStepLessonsGame.ABOUT[i]}</small></span>
              <span class="ls-count">${l.total ? (s => l.done >= l.total ? 'Tamam' : s.of > 1 ? `Basamak ${s.n} / ${s.of}` : `${l.done} / ${l.total}`)(StepByStepLessonsGame.step(l)) : 'kelime yok'}</span>
              ${l.total ? this._stairs(l) : ''}
            </button>`).join('')}
        </div>
      </div>
      <div class="ls-foot">
        <button type="button" id="lesson-start-btn" class="wk-main"></button>
        <p class="ls-hint" id="lesson-hint"></p>
        <button type="button" id="lesson-test-btn" class="wk-link ${fresh ? 'new' : ''}">${fresh ? 'Nereden başlayacağınızı bilmiyor musunuz? Seviyemi bul' : 'Seviyemi bul'}</button>
        ${allDone ? '<button type="button" id="lesson-reset-btn" class="wk-link">Bütün seviyeler bitti. Baştan başla</button>' : ''}
      </div>`);
    this.root.querySelectorAll('.ls-level').forEach(b => b.addEventListener('click', () => this._select(Number(b.dataset.level))));
    this._on('lesson-start-btn', () => this._startFromMap());
    this._on('lesson-reset-btn', () => this.reset());
    this._on('lesson-test-btn', () => launchGame('level-test'));
    this._select(this.level);
  }

  // Seçili seviyede yarım ders varsa ondan sürer
  _openHere() { const o = StepByStepLessonsGame.openLesson(); return !!o && o.level === this.level; }
  async _startFromMap() { if (!(this._openHere() && await this._resume())) await this.startLesson(this.level); }

  _select(n) {
    if (this.phase !== 'map' || !this._open(n)) return;
    this.level = n;
    this.root.querySelectorAll('.ls-level').forEach(b => { const on = Number(b.dataset.level) === n; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    const l = this.levels[n - 1], go = document.getElementById('lesson-start-btn'), s = StepByStepLessonsGame.step(l), left = s.size - s.done;
    if (go) go.textContent = this._openHere() ? 'Derse devam et' : left > 0 ? 'Derse başla' : 'Tekrar dersine başla';
    const hint = document.getElementById('lesson-hint');
    if (hint) hint.textContent = left > 0 ? `${s.of > 1 ? 'Bu basamakta' : 'Bu seviyede'} ${left} kelime kaldı, yaklaşık ${Math.ceil(left / 10)} ders` : 'Bu seviye bitti; istediğiniz kadar tekrar edebilirsiniz';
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
    showToast(ok ? 'Yeni tur başladı.' : 'Sıfırlanamadı, bağlantınızı kontrol edip tekrar deneyin.', ok ? 'success' : 'warning');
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
    this.claimed = new Set();     // "Zaten biliyorum" denenler: kartı geçilir, testte bir kez sorulur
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
    this._renderCard();
  }

  _renderCard() {
    this._clearTimers();
    this.busy = false;
    this.flipped = false;
    this._saveOpen();
    const h0 = WkCard.before();
    const d = this.deck[this.cardIndex], w = d.word, total = this.deck.length;
    const listen = `<button type="button" class="wk-sound" data-say aria-label="Dinle" title="Dinle (S)">${this.icon('sound')}</button>`;
    const front = `${WkCard.info(w, this.levelOf(w), d.repeat)}
              ${WkCard.wordFront(w, listen)}`;
    const next = [1, 2].map(k => this.deck[this.cardIndex + k] && this.deck[this.cardIndex + k].word);
    this.frame(this.levelOf(w), `
      <div class="mq-up mq-head">
        <div class="mq-top">${this.exitHtml()}
          <div class="mq-bar" aria-hidden="true"><i style="transform:scaleX(${this.cardIndex / total})"></i></div>
          <span class="mq-no" aria-label="Kart ${this.cardIndex + 1} / ${total}">${this.cardIndex + 1}/${total}</span>
          <button type="button" class="mq-round" id="lesson-star-btn" aria-label="Favorilere ekle ya da çıkar">${this.icon('star')}</button></div>
      </div>
      ${WkCard.html({ word: w, next, front, back: WkCard.back(w, listen, '', hardWordLearnButtonHtml(w)), know: 'Sıradaki', hard: 'Tekrar göster' })}
      <div class="wk-foot" id="wk-foot"></div>
      <div class="ls-skip">${!d.repeat && WordProgress.canClaim(w) ? '<button type="button" id="lesson-claim-btn" class="wk-link">Zaten biliyorum</button>' : ''}<button type="button" id="lesson-skip-btn" class="wk-link">Teste geç</button></div>`);
    if (window.lucide) window.lucide.createIcons();
    d.sentence = d.sentence || SentenceBank.get(w);
    WkCard.sentence(d.sentence);
    WkCard.size(false);
    this._renderStar(w);
    this._renderFoot();
    this._bindCard(w);
    WkCard.enter(h0);
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (this.phase === 'cards') WkCard.size(this.flipped); });
    if (FlashcardSettings.autoSpeak) this._later(() => AudioService.speak(w.en), 350);
  }

  _renderStar(w) {
    const b = document.getElementById('lesson-star-btn') || document.getElementById('quiz-star');
    if (!b) return;
    const on = WordStore.isInStudyList(w.en);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  }

  // Anlam görülmeden kart geçilmez
  _renderFoot() {
    const foot = document.getElementById('wk-foot');
    if (!foot) return;
    foot.innerHTML = this.flipped ? `
      <button type="button" id="lesson-again-btn" class="wk-dark wk-again" title="Tekrar göster (←)">Tekrar göster</button>
      <button type="button" id="lesson-prev-btn" class="wk-dark wk-undo" aria-label="Önceki kart" title="Önceki kart (B)" ${this.cardIndex ? '' : 'disabled'}>${this.icon('undo')}</button>
      <button type="button" id="lesson-known-btn" class="wk-main" title="Sıradaki (→)">Sıradaki</button>`
      : '<button type="button" id="lesson-flip-btn" class="wk-main" title="Anlamını gör (Boşluk)">Anlamını gör</button>';
    this._on('lesson-flip-btn', () => this._flip());
    this._on('lesson-again-btn', () => this._card(false));
    this._on('lesson-known-btn', () => this._card(true));
    this._on('lesson-prev-btn', () => this._prevCard());
  }

  _bindCard(w) {
    const card = document.getElementById('wk-card');
    this._on('lesson-skip-btn', () => this.startQuiz());
    this._on('lesson-claim-btn', () => this._claim());
    this._on('lesson-star-btn', () => { toggleStudyListHandler(w.en); this._renderStar(w); });
    card.querySelectorAll('[data-say]').forEach(b => b.addEventListener('click', (e) => { if (e.detail) b.blur(); AudioService.speak(w.en); }));
    WkCard.bind(card, { busy: () => this.busy, flipped: () => this.flipped, swipe: (right) => this._card(right), tap: () => this._flip() });
  }

  _flip() {
    if (this.busy || this.phase !== 'cards') return;
    this.flipped = !this.flipped;
    // Anlamı gören artık "zaten biliyorum" diyemez (geri dönüp bakan da)
    const claim = document.getElementById('lesson-claim-btn');
    if (claim) claim.remove();
    if (this.claimed.delete(WordProgress.key(this.deck[this.cardIndex].word))) this._saveOpen();
    WkCard.turn(this.flipped);
    WkCard.size(this.flipped);
    this._renderFoot();
    TapGuard.arm(document.getElementById('wk-card'));     // arka yüzdeki düğmeler
    TapGuard.arm(document.getElementById('wk-foot'));     // karar düğmeleri
  }

  _prevCard() { if (this.busy || !this.cardIndex) return; this.cardIndex--; this._renderCard(); }

  // "Zaten biliyorum": kart açılmadan geçilir. Karar testte verilir: doğruysa 30 gün sorulmaz, yanlışsa her kelime gibi öğretilir.
  _claim() {
    const w = this.deck[this.cardIndex] && this.deck[this.cardIndex].word;
    if (this.busy || this.flipped || this.phase !== 'cards' || !w || !WordProgress.canClaim(w)) return;
    this.busy = true;
    if (!this.claimed.size) showToast('Kart geçildi. Bu kelime testte bir kez sorulacak.', 'info');
    this.claimed.add(WordProgress.key(w));
    this._leaveCard(true);
  }

  // known=false: kart destenin sonunda bir kez daha gösterilir (kelime başına en çok 2 tekrar)
  _card(known) {
    if (this.busy || !this.flipped) return;
    this.busy = true;
    const cur = this.deck[this.cardIndex];
    if (!known && cur.repeat < 2 && !this.deck.slice(this.cardIndex + 1).some(d => d.word === cur.word)) this.deck.push({ word: cur.word, repeat: cur.repeat + 1 });
    this._leaveCard(known);
  }

  _leaveCard(known) {
    const go = () => { if (this.cardIndex >= this.deck.length - 1) this.startQuiz(); else { this.cardIndex++; this._renderCard(); } };
    if (this.reducedMotion) { this._later(go, 80); return; }
    // Kart uçarken yeterince süre geçti: yeni karta basan bilerek basmıştır
    WkCard.fly(known, (fn, ms) => this._later(fn, ms), () => { go(); if (this.phase === 'cards') TapGuard.release(this.root); });
  }

  // ---------------------------------------------------------------- TEST
  startQuiz() {
    this._clearTimers();
    this.phase = 'quiz';
    this.score = 0;                 // ilk seferde doğru sayısı = çıkılan basamak
    this.answers = [];
    this.known = [];
    this.slip = new Set();          // yalnızca bu testte kaçanlar (yarım kalan ya da kalınan testin kaçanları missed'dedir)
    // Kademe: ilk 100 kelimede cümle sorulmaz, üç sorunun ikisi anlamı tanımadır; sonra cümle Türkçesiyle, en son tek başına
    this.rung = this.level > 2 ? 3 : LevelFocus.rung();
    let n = Math.floor(Math.random() * 6);
    this.queue = shuffleArray(this.lessonWords.slice()).map(word => {
      const s = this.rung > 1 && SentenceBank.get(word);
      return { word, repeat: false, kind: s ? 'sentence' : (++n % (this.rung > 1 ? 2 : 3)) ? 'en-tr' : 'tr-en' };
    });
    this.total = this.queue.length;
    this.index = 0;
    this._saveOpen();
    this._ask();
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

  _quizTop(q) {
    return `<div class="mq-top">${this.exitHtml()}${this._countHtml('Soru')}
      <button type="button" class="mq-round" id="quiz-star" aria-label="Favorilere ekle ya da çıkar">${this.icon('star')}</button></div>`;
  }

  _bindStar(q) {
    this._renderStar(q.word);
    this._on('quiz-star', () => {
      const added = WordStore.toggleStudyList(q.word.en);
      // Kelimenin adı yazılmaz: Türkçeden sorulan ve cümleli soruda cevabı verirdi
      showToast(added ? 'Kelime favorilerinize eklendi.' : 'Kelime favorilerinizden çıkarıldı.', 'info');
      this._renderStar(q.word);
    });
  }

  _ask() {
    const q = this.q = this._makeQuestion(this.queue[this.index]);
    const w = q.word;
    this.locked = false;
    this.waiting = false;
    this.explained = false;
    const asked = q.kind === 'en-tr' ? w.en : q.kind === 'tr-en' ? askTr(w) : '';
    const label = q.kind === 'sentence' ? 'Boşluğa hangisi gelir?' : q.kind === 'en-tr' ? 'Türkçesi hangisi?' : 'İngilizcesi hangisi?';
    const h1 = q.kind === 'sentence'
      ? this._blankHtml(q.s)
      : `<h1 ${q.kind === 'en-tr' ? 'lang="en"' : ''}>${trHtml(asked)}</h1>`;
    const optLang = q.kind === 'en-tr' ? '' : 'lang="en"';
    this.frame(this.levelOf(w), `
      <div class="mq-up">${this._quizTop(q)}
        <div class="mq-word">
          ${this.index === 0 ? `<p class="ls-need">Geçmek için ${Math.ceil(this.total * StepByStepLessonsGame.PASS)} doğru</p>` : ''}
          ${h1}
          ${q.kind === 'sentence' && this.rung < 3 ? `<div class="ls-need fb-help" id="ls-help"><p class="fb-tr">${escapeHtml(q.s.tr)}</p></div>` : ''}
          <div class="mq-ask" id="ls-ask"><span>Seviye ${this.levelOf(w)} · ${q.repeat ? 'Tekrar · ' : ''}${label}</span>${q.kind === 'en-tr' ? this._listenHtml('lesson-listen-btn') : ''}</div>
        </div>
      </div>
      <div class="mq-opts" id="ls-opts">
        ${q.options.map((o, i) => `<button type="button" class="mq-opt" data-i="${i}"><em>${i + 1}</em><span ${optLang}>${trHtml(o.text)}</span></button>`).join('')}
      </div>
      <div id="ls-hard" class="ls-hard"></div>`);
    this._bindStar(q);
    this.root.querySelectorAll('.mq-opt').forEach(b => b.addEventListener('click', () => this.answer(Number(b.dataset.i))));
    this._on('lesson-listen-btn', () => AudioService.speak(w.en));
    // Çok küçük ekranda uzun cümle Türkçesiyle sığmazsa Türkçesi kalkar (cevaptan sonra zaten yazar)
    const fit = () => {
      this.fit();
      const help = document.getElementById('ls-help'), box = this.root.querySelector('.mq-word'), list = document.getElementById('ls-opts');
      if (help && (box.scrollHeight > box.clientHeight + 1 || list.scrollHeight > list.clientHeight + 1)) { help.remove(); this.fit(); }
    };
    fit();
    document.getElementById('ls-opts').classList.add('mq-enter');
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (this.phase === 'quiz' && this.q === q && !this.explained) fit(); });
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
      WordStore.recordSuccess(w.id, 'lessons', !fresh || q.repeat ? 'practice' : this.claimed.has(key) ? 'known' : q.kind === 'en-tr' ? 'recognition' : 'recall');
      if (!q.repeat) { this.score++; this.known.push(w.en); }
    } else {
      this.slip.add(key);
      if (!this.missed.has(key)) {
        this.missed.set(key, w);
        const taught = !this.claimed.has(key);      // kartı açılmadan geçilen kelime öğretilmedi: ilk tanışma sayılır
        WordStore.recordMistake(w.id, 'lessons', q.kind === 'en-tr' ? 'recognition' : 'recall', { taught });
        if (taught && q.kind !== 'sentence' && !q.repeat) Confused.add(w, o.word);
      }
      if (!q.repeat) this.queue.push({ word: w, repeat: true, kind: q.kind });
    }
    this._saveOpen();
    this._mark('ls-opts', q.options, i);
    const live = document.getElementById('mq-live');
    if (live) live.textContent = ok ? 'Doğru' : 'Yanlış';
    this.waiting = !ok || q.kind === 'sentence';       // cümlede çeviri okunabilsin diye doğruda da beklenir
    const hard = document.getElementById('ls-hard');
    if (hard && ok) { hard.innerHTML = hardWordLearnButtonHtml(w); if (window.lucide) window.lucide.createIcons(); }
    if (!ok) this._later(() => this._explain(i), StepByStepLessonsGame.WRONG_DELAY);
    else if (q.kind === 'sentence') this._sentenceDone();
    else { this.fit(); this._later(() => this.next(true), StepByStepLessonsGame.CORRECT_DELAY); }
  }

  // Doğru cümle sorusu: cümle tamamlanır, çevirisi yazar, "Devam" beklenir
  _sentenceDone() {
    this.explained = true;
    this._showSentence({ sentence: this.q.s, word: this.q.word, listId: 'ls-opts', askId: 'ls-ask', note: 'Doğru',
      listenId: 'lesson-back-listen', mainId: 'lesson-continue', bind: () => this._bindExplain(this.q.word) });
  }

  // Yanlıştan sonra: doğrusu (anlamların TAMAMI), varsa cümle, seçilenin anlamı. "Devam" beklenir.
  _explain(i) {
    if (this.phase !== 'quiz' || !this.locked || this.explained) return;
    const q = this.q, w = q.word, o = q.options[i], tr = q.kind !== 'en-tr';
    this.explained = true;
    this.frame(this.levelOf(w), `
      <div class="ls-back" id="mc3d-back">
        <div class="mq-up">${this._quizTop(q)}
          <div class="mq-word">
            ${tr ? '<p class="mq-over">Doğrusu</p>' : ''}
            <div class="mn-card kr" data-level="${WkCard.color(w)}"><div class="mq-line"><h1 lang="en">${escapeHtml(w.en)}</h1>${this._listenHtml('lesson-back-listen')}</div>
            <div class="mq-right">${tr ? '' : '<small>Doğrusu</small>'}${Meanings.html(w.tr)}</div></div>
          </div>
        </div>
        <div class="mq-why kr" data-level="${WkCard.color(w)}">
          <div>${q.kind === 'sentence' ? this._sentencePair(q.s) : ''}</div>
          ${this._chosenHtml(o)}
        </div>
      </div>
      <button type="button" class="mq-main" id="lesson-continue">Devam</button>`);
    this._bindStar(q);
    this._bindExplain(w);
    this.fit();
    this.root.querySelector('.mq-why').classList.add('mq-enter');
  }

  _bindExplain(w) {
    this._on('lesson-continue', () => this.next());
    this._on('lesson-back-listen', () => AudioService.speak(w.en));
    this.fit();
    const c = document.getElementById('lesson-continue');
    if (!c) return;
    TapGuard.arm(c);      // şıkka çift dokunuş açıklamayı atlatmasın
    c.focus({ preventScroll: true });
  }

  next(auto) {
    if (this.phase !== 'quiz' || !this.locked || (!auto && !this.waiting)) return;
    this.waiting = false;
    this._clearTimers();          // bekleyen açıklama sonraki sorunun üstüne yazmasın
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
    try { localStorage.setItem(`lesson_done_v1_${this._uid}`, '1'); } catch (e) { /* yoksay */ }
    this._push({
      action: 'complete', level_number: this.level, correct_count: this.score, total_questions: this.total,
      completed_words: passed ? this.known : [],     // yalnızca ilk seferde bilinenler tamamlanır
      study_only: WordStore.useOnlyStudyList === true, difficult_only: WordStore.useOnlyDifficult === true
    });
    AuthStore.recordStatToBackend('lessons', this.score * 10, []);
    const res = await this._sync();
    if (run !== this.run || this.phase === 'destroyed') return;
    const was = this.levels[this.level - 1];
    this.stepWas = was ? StepByStepLessonsGame.step(was).n : 0;
    if (res) this._setLevels(res.levels, res.new_level, res.level_ready);
    this._renderResult(passed, res);
  }

  // Seçili seviyenin basamağı: her çubuk bir ders (10 kelime), soldan sağa yükselir; dolu = bitti, çerçeveli = sıradaki
  _stairs(l) {
    const s = StepByStepLessonsGame.step(l), n = Math.max(1, Math.ceil(s.size / 10)), done = Math.floor(s.done / 10);
    return `<span class="ls-stairs" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i < done || s.done >= s.size ? 'done' : i === done ? 'now' : ''}" style="height:${Math.round(30 + 70 * (i + 1) / n)}%"></i>`).join('')}</span>`;
  }

  _stepText(lv) {
    const s = StepByStepLessonsGame.step(lv), left = s.size - s.done;
    if (lv.done >= lv.total) return `Seviye ${this.level} tamam: ${lv.total} kelime.`;
    if (s.of < 2) return `Seviye ${this.level}: ${lv.done} / ${lv.total} kelime tamam.`;
    return s.n > this.stepWas && this.stepWas ? `Seviye ${this.level}, ${this.stepWas}. basamak tamam. Sırada ${s.n}. basamak var.` : `Seviye ${this.level}, ${s.n}. basamak: ${s.done} / ${s.size} kelime tamam.`;
  }

  _renderResult(passed, res) {
    this.phase = 'result';
    this._clearTimers();
    const missed = Array.from(this.missed.values()), up = !!(res && res.leveled_up);
    const lv = this.levels[this.level - 1] || { done: 0, total: 0 };
    const need = Math.ceil(this.total * StepByStepLessonsGame.PASS);
    const isMissed = (w) => this.missed.has(WordProgress.key(w));
    const words = [...this.lessonWords.filter(isMissed), ...this.lessonWords.filter(w => !isMissed(w))];
    const end = new Date(); end.setHours(0, 0, 0, 0); end.setDate(end.getDate() + 2);
    const soon = this.lessonWords.filter(w => { const p = WordProgress.get(w); return p && p.seen && p.due > 0 && p.due < end.getTime(); }).length;
    const row = (w) => this._missHtml(w, !isMissed(w) ? '' : this.slip.has(WordProgress.key(w)) ? 'Tekrar edilecek' : 'Bu kez bildiniz');
    this.frame(2, `${this._exitTitle(passed ? 'Ders tamam' : 'Bir tur daha iyi gelir')}
      <div class="mq-page">
        <p class="mq-big" id="ls-score">${this.score}/${this.total}</p>
        <p class="mq-sum">${passed
          ? `${res ? this._stepText(lv) : ''}${up ? ` Seviye ${res.new_level} açıldı.` : ''}`
          : `Geçmek için ${need} doğru gerekiyor. Aynı kelimeler bir kez daha sorulacak.`}</p>
        ${passed && soon ? `<p class="mq-sum" id="ls-soon">Unutmamanız için ${soon} kelime yarın akşama kadar Günlük Tekrar'da sorulacak.</p>` : ''}
        ${res ? '' : '<div class="ls-warn" id="lesson-unsaved"><span>Sonuç sunucuya kaydedilemedi; bu cihazda bekliyor, sonra yeniden gönderilecek.</span><button type="button" id="lesson-resend">Şimdi dene</button></div>'}
        <h2>Bu dersin kelimeleri</h2>
        ${words.map(row).join('')}
      </div>
      <div class="ls-foot">
        ${passed ? '<button type="button" id="lesson-next-btn" class="wk-main">Sonraki ders</button>' : '<button type="button" id="lesson-retry-btn" class="wk-main">Dersi tekrar et</button>'}
        <button type="button" id="lesson-home-btn" class="wk-dark">Bitir</button>
        <div class="ls-links">
          <button type="button" id="lesson-map-btn" class="wk-link">Seviyeler</button>
          ${passed && missed.length ? '<button type="button" id="lesson-study-btn" class="wk-link">Kaçırdıklarımı çalış</button>' : ''}
        </div>
      </div>`);
    this._on('lesson-next-btn', () => { if (up || (lv.total && lv.done >= lv.total)) this.level = this._suggest(); this.startLesson(this.level); });
    // Aynı dersin kelimeleri: önce kaçırılanların kartları, sonra 10 kelimenin testi
    this._on('lesson-retry-btn', () => this.startCards(missed.length ? missed : this.lessonWords));
    this._on('lesson-study-btn', () => { this.destroy(); currentGameInstance = new ReviewCenterGame(missed); currentGameInstance.init(); });
    this._on('lesson-home-btn', () => closeGame());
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
      else if (k === 'enter' && !onButton) hit(() => this._startFromMap());
    } else if (this.phase === 'cards') {
      if (k === ' ' || (k === 'enter' && !onButton)) hit(() => this._flip());
      else if (k === 'arrowright') hit(() => this._card(true));
      else if (k === 'arrowleft') hit(() => this._card(false));
      else if (k === 'b') hit(() => this._prevCard());
      else if (k === 's') hit(() => AudioService.speak(this.deck[this.cardIndex].word.en));
    } else if (this.phase === 'quiz') {
      const i = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
      if (this.waiting && this.explained && (k === 'enter' || k === ' ')) hit(() => this.next());
      else if (!this.locked && k.length === 1 && i >= 0) hit(() => this.answer(i));
      else if (k === 'r' && (this.locked || this.q.kind === 'en-tr')) hit(() => AudioService.speak(this.q.word.en));
    }
  }

  destroy() {
    this.phase = 'destroyed';
    this.run++;
    this._clearTimers();
    window.removeEventListener('keydown', this.keyHandler);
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
    let clean = all.filter(w => !w.en.includes('.'));   // "b. c" gibi noktalı kayıtlar sorulmaz (veri değişmez)
    if (clean.length < this.SMALL) clean = all;
    let short = clean.filter(w => w.tr.length <= 70 && w.en.length <= 26);
    if (short.length < this.SMALL) short = clean;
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

  constructor() {
    super();
    this.cls = 'ls lt';
  }

  get heading() { return 'Seviyemi bul'; }

  async init() {
    setGameHeader('Seviyemi Bul', 'Size uygun başlangıç seviyesi');
    updateGameScore(0);
    this.intro();
  }

  intro() {
    this.phase = 'intro';
    this._clearTimers();
    const all = uniqueWords(WordStore.getAllWords().filter(w => w && w.en && w.tr));
    this.sizes = [1, 2, 3, 4, 5].map(L => all.filter(w => (Number(w.ydsLevel) || 1) === L).length);
    if (all.length < LevelTestGame.SMALL) { this._error('Kelime Az', `Seviyenizi ölçebilmek için listenizde en az ${LevelTestGame.SMALL} kelime olmalı (şu an ${all.length}).`); return; }
    this.bank = LevelTestGame.bank(all);
    const last = LevelTestGame.last(this._uid);
    this.frame(2, `${this._exitTitle(this.heading)}
      <div class="ls-state">
        <p>En fazla ${LevelEstimator.MAX} soru.</p>
        <p>Bilmiyorsanız “Bilmiyorum” deyin, tahmin etmeyin.</p>
        <p>Sonuç kelime ilerlemenizi değiştirmez.</p>
        ${last ? `<p class="lt-last">Son sonucunuz: Seviye ${last.level} · ${StepByStepLessonsGame.LEVELS[last.level - 1]} (${new Date(last.at).toLocaleDateString('tr-TR')})</p>` : ''}
      </div>
      <div class="ls-foot">
        <button type="button" id="lt-start" class="wk-main">Başla</button>
        <button type="button" id="lt-map" class="wk-link">Seviyeler</button>
      </div>`);
    this._on('lt-start', () => this.startTest());
    this._on('lt-map', () => this._lessons());
  }

  // Bu ekrandan sonrası Kolaydan Zora (kendi ekranlarıyla): harita (level verilmezse) ya da doğrudan o seviyenin dersi
  _lessons(level) {
    this.destroy();
    currentGameInstance = new StepByStepLessonsGame();
    currentGameInstance.init(level ? { level } : {});
  }

  startTest() {
    this.phase = 'test';
    this.log = [];                 // { level, result, word, picked }
    this.found = null;
    this._question();
  }

  // Soru sayısı baştan belli değildir: toplam yazılmaz, çubuk en çok soruya göre dolar
  _question() {
    this.q = LevelTestGame.question(this.bank, this.log);
    if (!this.q) { this._verdict(); return; }             // kelimeler tükendi (çok küçük liste)
    const q = this.q, n = this.log.length;
    this.locked = false;
    this.frame(2, `
      <div class="mq-up">
        <div class="mq-top">${this.exitHtml()}
          <div class="mq-bar" aria-hidden="true"><i style="transform:scaleX(${n / LevelEstimator.MAX})"></i></div>
          <span class="mq-no">${n + 1}. soru</span></div>
        <div class="mq-word">
          <h1 lang="en">${escapeHtml(q.word.en)}</h1>
          <div class="mq-ask"><span>Türkçesi hangisi?</span></div>
        </div>
      </div>
      <div class="mq-opts" id="lt-opts">
        ${q.options.map((o, i) => `<button type="button" class="mq-opt" data-i="${i}"><em>${i + 1}</em><span>${trHtml(o.text)}</span></button>`).join('')}
      </div>
      <button type="button" class="lt-idk" id="lt-idk">Bilmiyorum</button>`);
    this.root.querySelectorAll('.mq-opt').forEach(b => b.addEventListener('click', () => this.answer(Number(b.dataset.i))));
    this._on('lt-idk', () => this.answer(-1));
    this.fit();
    document.getElementById('lt-opts').classList.add('mq-enter');
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (this.phase === 'test' && this.q === q && !this.locked) this.fit(); });
  }

  // i = şık, -1 = Bilmiyorum
  answer(i) {
    if (this.phase !== 'test') { super.answer(i); return; }
    const o = i < 0 ? null : this.q.options[i];
    if (this.locked || (i >= 0 && !o)) return;
    this.locked = true;
    const result = !o ? 'idk' : o.ok ? 'ok' : 'bad';
    this.log.push({ level: this.q.level, result, word: this.q.word, picked: o && o.word });
    this._mark('lt-opts', this.q.options, i);
    const idk = document.getElementById('lt-idk');
    if (idk) idk.disabled = true;
    this.say(result === 'ok' ? 'Doğru' : result === 'bad' ? 'Yanlış' : 'Doğrusu işaretlendi');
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
    const none = !this.log.some(x => x.result === 'ok');     // hiç bilinmediyse sıfır dolu yüzde satırları gösterilmez
    const why = L === 1 ? 'Temeli sağlam kuralım: en kolay kelimelerden başlıyoruz.'
      : L === 5 && r.known[4] >= 80 ? 'Listenin en zor kelimelerini bile büyük ölçüde biliyorsunuz. Geriye eksikleri tamamlamak kaldı.'
      : 'Daha kolay seviyelerdeki kelimelerin çoğunu biliyorsunuz; yeni kelime kazancınız en çok burada olur.';
    this.frame(2, `${this._exitTitle(this.heading)}
      <div class="mq-page">
        <p class="lt-over">Başlangıç noktanız</p>
        <p class="mq-big">Seviye ${L}</p>
        <p class="lt-name">${StepByStepLessonsGame.LEVELS[L - 1]}</p>
        <p class="mq-sum">${why}</p>
        ${saved ? '' : '<div class="ls-warn" id="lt-unsaved"><span>Sonuç sunucuya kaydedilemedi; bu cihazda bekliyor, sonra yeniden gönderilecek.</span><button type="button" id="lt-resend">Şimdi dene</button></div>'}
        ${none ? '' : `<h2>Tahminen bildiğiniz oran</h2>
        <div class="ls-levels">
          ${r.known.map((p, i) => (this.sizes[i] ? `<div class="ls-level ${i === L - 1 ? 'on' : ''}">
              <span class="ls-name">Seviye ${i + 1} · ${StepByStepLessonsGame.LEVELS[i]}</span><span class="ls-count">%${p}</span>
              <span class="ls-line" aria-hidden="true"><i style="width:${p}%"></i></span>
            </div>` : '')).join('')}
        </div>`}
        <p class="lt-note">${r.count >= total * 0.05 ? `Listedeki ${total.toLocaleString('tr-TR')} kelimenin yaklaşık ${Math.min(total, r.count).toLocaleString('tr-TR')} tanesini tanıyorsunuz (${r.n} sorudan tahmin). ` : ''}Oyunlarda yeni kelimelerin çoğu artık bu seviyeden gelecek; ana ekrandan kapatabilirsiniz.</p>
        ${missed.length ? `<h2>Tanışacağınız kelimeler</h2><div class="lt-missed">${missed.map(x => `<div class="mq-miss"><div><b lang="en">${escapeHtml(x.word.en)}</b><span>${trHtml(x.word.tr)}</span></div></div>`).join('')}</div>` : ''}
      </div>
      <div class="ls-foot">
        <button type="button" id="lt-go" class="wk-main">Seviye ${L} dersine başla</button>
        <button type="button" id="lt-home" class="wk-dark">Bitir</button>
        <div class="ls-links">
          <button type="button" id="lt-map" class="wk-link">Seviyeler</button>
          ${missed.length ? '<button type="button" id="lt-cards" class="wk-link">Bilmediklerimi çalış</button>' : ''}
        </div>
      </div>`);
    this._on('lt-go', () => this._lessons(L));
    this._on('lt-home', () => closeGame());
    this._on('lt-map', () => this._lessons());
    this._on('lt-cards', () => { this.destroy(); currentGameInstance = new FlashcardsGame(missed.map(x => x.word)); currentGameInstance.init(); });
    this._on('lt-resend', async (e) => {
      const b = e.currentTarget;
      b.disabled = true;
      const run = this.run, res = await this._sync() || LessonQueue.sentAlready(this._uid);   // arka planda gitmiş olabilir
      if (run !== this.run || this.phase !== 'verdict') return;
      b.disabled = false;
      if (res) { this._setLevels(res.levels, res.new_level, true); this._renderVerdict(true); } else showToast('Hâlâ bağlanılamıyor.', 'warning');
    });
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
    'Temeli sağlam kuralım: en kolay kelimelerden başlıyoruz.',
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
    if (!document.querySelector('.modal-backdrop:not(.hidden), dialog[open]')) this.el.querySelector('h1').focus({ preventScroll: true });
  },
  _on(id, fn) { const b = document.getElementById(id); if (b) b.addEventListener('click', fn); },
  // Hızlı çift dokunuş, yeni açılan sayfanın şıkkını seçmesin
  _tap(fn) { return () => { if (Date.now() - this.drawn < 300) return; fn(); }; },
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
      ${this.mailed ? '<p class="wl-note wl-mail">E-postanıza doğrulama bağlantısı gönderdik. Uygun olduğunuzda onaylayın.</p>' : ''}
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
    if (document.querySelector('.modal-backdrop:not(.hidden), dialog[open]')) return;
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

  // Hesap pencereleri: kelime kartı ve havuz paneliyle aynı aile (<dialog class="hs-sheet">)
  simpleModal(id, title, bodyHtml) {
    const old = document.getElementById(id);
    if (old) old.remove();
    const modal = document.createElement('dialog');
    modal.id = id;
    modal.className = 'hs-sheet hs-form';
    modal.setAttribute('aria-labelledby', `${id}-title`);
    modal.innerHTML = `
      <div>
        <div class="sh-top"><h2 id="${id}-title">${title}</h2><button type="button" class="am-close sh-x" aria-label="Kapat">✕</button></div>
        ${bodyHtml}
      </div>`;
    document.body.appendChild(modal);
    const close = () => modal.close();
    modal.addEventListener('close', () => modal.remove());
    modal.querySelector('.am-close').addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });   // perdeye dokunma
    Sheet.open(modal);
    return { modal, close };
  },

  openForgotModal() {
    const prefill = (document.getElementById('gate-username') || {}).value || '';
    const { modal } = this.simpleModal('forgot-modal', 'Şifremi Unuttum', `
      <p class="sh-text">Hesabınıza eklediğiniz e-posta adresini ya da kullanıcı adınızı yazın. E-postanıza <b>30 dakika geçerli</b> bir şifre yenileme bağlantısı gönderelim.</p>
      <form id="fg-form">
        <label for="fg-id">E-posta ya da kullanıcı adı</label>
        <input type="text" id="fg-id" required autocomplete="email" autocapitalize="none" value="${escapeHtml(prefill)}">
        <p id="fg-msg" class="sh-msg" role="status" hidden></p>
        <button type="submit" id="fg-submit" class="hs-go">Yenileme bağlantısı gönder</button>
      </form>
      <p class="sh-rule">Bağlantı, kayıtta yazdığınız ya da Hesabım bölümünde doğruladığınız adrese gider.</p>`);
    const msg = modal.querySelector('#fg-msg');
    modal.querySelector('#fg-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = modal.querySelector('#fg-submit');
      const show = (t, ok) => { msg.textContent = t; msg.classList.toggle('hata', !ok); msg.hidden = false; };
      btn.disabled = true;
      try {
        const resp = await fetch('/api/auth/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'request_reset', identifier: modal.querySelector('#fg-id').value })
        });
        const data = await resp.json().catch(() => null);
        if (data && data.success) { show(data.message, true); btn.textContent = 'Tekrar gönder'; }
        else show((data && data.error) || 'İstek gönderilemedi. Lütfen tekrar deneyin.', false);
      } catch (err) {
        show('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.', false);
      } finally { btn.disabled = false; }
    });
    const input = modal.querySelector('#fg-id');
    if (input) input.focus();
  },

  openResetModal(token) {
    const { modal, close } = this.simpleModal('reset-modal', 'Yeni Şifre Belirle', `
      <p class="sh-text">E-postanızdaki bağlantı doğrulandıktan sonra şifreniz değişir ve oturumunuz açılır. Diğer cihazlardaki oturumlar kapanır.</p>
      <form id="rs-form">
        <label for="rs-new">Yeni şifre</label>
        <input type="password" id="rs-new" required autocomplete="new-password" aria-describedby="rs-rule">
        <p class="sh-rule" id="rs-rule">En az 8 karakter, bir harf ve bir rakam</p>
        <label for="rs-new2">Yeni şifre (tekrar)</label>
        <input type="password" id="rs-new2" required autocomplete="new-password">
        <p id="rs-msg" class="sh-msg hata" role="alert" hidden></p>
        <button type="submit" id="rs-submit" class="hs-go">Şifremi kaydet</button>
      </form>`);
    const msg = modal.querySelector('#rs-msg');
    const showErr = (t) => { msg.textContent = t; msg.hidden = false; };
    modal.querySelector('#rs-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      msg.hidden = true;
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
    const { modal, close } = this.simpleModal('email-prompt-modal', 'E-posta Adresini Ekle', `
      <p class="sh-text">Şifrenizi unutursanız e-postanıza yenileme bağlantısı gönderebilmemiz için bir e-posta adresi ekleyin. Adresinizi kimse görmez; yalnızca şifre yenilemede kullanılır.</p>
      <form id="ep-form">
        <label for="ep-email">E-posta adresi</label>
        <input type="email" id="ep-email" required maxlength="254" autocomplete="email" autocapitalize="none" placeholder="ornek@gmail.com">
        <p id="ep-msg" class="sh-msg hata" role="alert" hidden></p>
        <div class="sh-pair">
          <button type="button" id="ep-later" class="sh-second">Şimdi değil</button>
          <button type="submit" id="ep-save" class="hs-go">Kaydet</button>
        </div>
      </form>
      <p class="sh-rule">Sonradan Ben bölümünden de ekleyebilirsiniz.</p>`);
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
        else { msg.textContent = (data && data.error) || 'Kaydedilemedi.'; msg.hidden = false; }
      } catch (err) {
        msg.textContent = 'Sunucuya ulaşılamadı.'; msg.hidden = false;
      } finally { btn.disabled = false; }
    });
  },

  // Hesabım penceresindeki e-posta bölümü
  async loadEmailSection(modal) {
    const box = modal.querySelector('#cp-email-box');
    if (!box) return;
    const status = box.querySelector('#cp-email-status');
    const msg = box.querySelector('#cp-email-msg');
    const show = (t, ok) => { msg.textContent = t; msg.classList.toggle('hata', !ok); msg.hidden = false; };
    msg.hidden = true;
    status.textContent = 'Yükleniyor…';
    try {
      const resp = await apiFetch('/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'account' })
      });
      const data = await resp.json().catch(() => null);
      if (!data || !data.success) { status.textContent = 'Hesap bilgisi alınamadı.'; return; }
      if (data.email_verified && data.email) {
        status.innerHTML = `<b>✓ ${escapeHtml(data.email)}</b> doğrulandı. <button type="button" id="cp-email-remove" class="sh-link">Kaldır</button>`;
        const rm = box.querySelector('#cp-email-remove');
        if (rm) rm.addEventListener('click', async () => {
          await apiFetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'remove_email' }) }).catch(() => null);
          this.loadEmailSection(modal);
        });
      } else if (data.pending_email) {
        status.innerHTML = `<b>${escapeHtml(data.pending_email)}</b> doğrulama bekliyor. E-postanızdaki bağlantıya dokunun ya da aşağıdan "Doğrula" ile yeniden gönderin.`;
        const inp = box.querySelector('#cp-email');
        if (inp && !inp.value) inp.value = data.pending_email;
      } else {
        status.innerHTML = 'Henüz e-posta eklenmedi. Şifrenizi unutursanız yenileyebilmek için ekleyin.';
      }
      if (!data.mail_enabled) status.innerHTML += '<br>E-posta gönderimi henüz ayarlanmadı (SMTP ayarları eklenince çalışır).';
    } catch (e) {
      status.textContent = 'Sunucuya ulaşılamadı.';
    }
    const save = box.querySelector('#cp-email-save');
    if (save && !save.dataset.bound) {
      save.dataset.bound = '1';
      save.addEventListener('click', async () => {
        const email = box.querySelector('#cp-email').value.trim();
        if (!email) return show('E-posta adresinizi yazın.', false);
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

  // fieldId verilirse uyarı o kutunun altında çıkar ve kutu işaretlenir; verilmezse ana düğmenin üstünde
  showGateError(message, fieldId = '') {
    const errorBox = document.getElementById('gate-auth-error');
    const errorText = document.getElementById('gate-auth-error-text');
    const input = fieldId && document.getElementById(fieldId);
    if (errorBox && errorText) {
      if (input) {
        (input.closest('.gate-pw') || input).after(errorBox);
        input.setAttribute('aria-invalid', 'true');
        input.focus();
      } else document.getElementById('gate-auth-submit-btn').before(errorBox);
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
    const { modal, close } = this.simpleModal('change-password-modal', 'Hesabım', `
        <p id="cp-info" class="sh-msg" hidden></p>
        <div id="cp-email-box">
          <h3>E-posta <small>(şifremi unutursam)</small></h3>
          <div id="cp-email-status" class="sh-rule" role="status"></div>
          <label for="cp-email">E-posta adresi</label>
          <div class="sh-inline">
            <input type="email" id="cp-email" autocomplete="email" autocapitalize="none" placeholder="ornek@gmail.com">
            <button type="button" id="cp-email-save" class="sh-second">Doğrula</button>
          </div>
          <p id="cp-email-msg" class="sh-msg" role="status" hidden></p>
        </div>
        <h3>Şifremi değiştir</h3>
        <form id="cp-form">
          <label for="cp-current">Mevcut şifre</label>
          <input type="password" id="cp-current" required autocomplete="current-password">
          <label for="cp-new">Yeni şifre</label>
          <input type="password" id="cp-new" required autocomplete="new-password" aria-describedby="cp-rule">
          <p class="sh-rule" id="cp-rule">En az 8 karakter, bir harf ve bir rakam</p>
          <label for="cp-new2">Yeni şifre (tekrar)</label>
          <input type="password" id="cp-new2" required autocomplete="new-password">
          <p id="cp-error" class="sh-msg hata" role="alert" hidden></p>
          <button type="submit" id="cp-submit" class="hs-go">Şifreyi güncelle</button>
        </form>`);
    modal.querySelector('#cp-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = modal.querySelector('#cp-error');
      const btn = modal.querySelector('#cp-submit');
      const current = modal.querySelector('#cp-current').value;
      const next = modal.querySelector('#cp-new').value;
      const next2 = modal.querySelector('#cp-new2').value;
      const showErr = (m) => { errEl.textContent = m; errEl.hidden = false; };
      errEl.hidden = true;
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
    const info = modal.querySelector('#cp-info');
    if (forcedMessage) { info.textContent = forcedMessage; info.hidden = false; }
    this.loadEmailSection(modal);
  },

  // Geri alınamaz: şifre sorulur, sarı ana düğme "Vazgeç"tir
  openDeleteModal() {
    const { modal, close } = this.simpleModal('delete-account-modal', 'Hesabımı sil', `
      <p class="sh-text"><b>${escapeHtml(this.user && this.user.username)}</b> hesabı kalıcı olarak silinir: kelime ilerlemeniz, seçtiğiniz ve zorlu kelimeler, istatistikleriniz, seviyeniz ve e-posta adresiniz. Bu işlem geri alınamaz.</p>
      <form id="da-form" novalidate>
        <label for="da-pass">Onaylamak için şifreniz</label>
        <input type="password" id="da-pass" autocomplete="current-password" aria-describedby="da-rule da-error">
        <p class="sh-rule" id="da-rule">Hatırlamıyorsanız çıkış yapıp "Şifremi unuttum"a dokunun.</p>
        <p id="da-error" class="sh-msg hata" role="alert" hidden></p>
        <button type="button" id="da-cancel" class="hs-go">Vazgeç</button>
        <button type="submit" id="da-submit" class="sh-second sh-wide">Hesabımı kalıcı olarak sil</button>
      </form>`);
    const err = modal.querySelector('#da-error'), btn = modal.querySelector('#da-submit'), pass = modal.querySelector('#da-pass');
    const show = (m) => { err.textContent = m; err.hidden = false; };
    modal.querySelector('#da-cancel').addEventListener('click', close);
    modal.querySelector('#da-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      err.hidden = true;
      if (!pass.value) { show('Şifrenizi yazın.'); pass.focus(); return; }
      const uid = this.user && this.user.id;
      btn.disabled = true;
      try {
        const resp = await apiFetch('/api/auth/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'delete_account', password: pass.value })
        });
        const data = await resp.json().catch(() => null);
        if (data && data.success) this._deleted(uid);
        else show((data && data.error) || 'Hesap silinemedi. Lütfen tekrar deneyin.');
      } catch (e2) {
        show('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.');
      } finally { btn.disabled = false; }
    });
  },

  // Hesap sunucuda silindi: bu cihazdaki izleri de (bekleyen kuyruklar dahil) kalmasın
  _deleted(uid) {
    if (!this.user || this.user.id !== uid) return;
    WordProgress.reset();
    this.user = null;
    localStorage.removeItem(this.USER_STORAGE_KEY);
    this._forget(uid);
    delete ListSync.mem[uid];
    Object.keys(localStorage).filter(k => k.endsWith('_' + uid)).forEach(k => localStorage.removeItem(k));
    WordStore.setWords([]);
    ['gate-username', 'gate-email', 'gate-password'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    this.showGate();
    showToast('Hesabınız ve çalışmalarınız silindi.', 'info');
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

  // Sunucu ve veritabanı kullanılmayınca uyur, ilk istek 1-2 sn sürer. Giriş ekranı açılınca (ve form uzun süre bekleyip
  // yeniden dokunulunca) uyandırılır; şifre yazılana kadar hazır olur. Kimlik göndermez, sonucu önemsizdir.
  WAKE_MS: 240000,
  _wokeAt: 0,
  wake() {
    if (this.user || Date.now() - this._wokeAt < this.WAKE_MS) return;
    this._wokeAt = Date.now();
    fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"action":"wake"}' }).catch(() => {});
    fetch('/api/words?wake=1').catch(() => {});
  },

  showGate() {
    this.wake();
    Sheet.closeAll();
    Welcome.close();
    if (typeof AdminPanel !== 'undefined') AdminPanel.close();
    this.updateAdminButtons();
    const gateView = document.getElementById('auth-gate-view');
    const appContainer = document.getElementById('app-authenticated-container');
    if (gateView) gateView.classList.remove('hidden');
    if (appContainer) appContainer.classList.add('hidden');
    Dictionary.reset();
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
    if (form) form.addEventListener('focusin', () => this.wake());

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
        if (pw) { pw.autocomplete = isRegisterMode ? 'new-password' : 'current-password'; pw.minLength = isRegisterMode ? 8 : 4; }
        form.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
        if (errorBox) errorBox.classList.add('hidden');
      });
    }

    const forgotBtn = document.getElementById('gate-forgot-btn');
    if (forgotBtn) forgotBtn.addEventListener('click', () => this.openForgotModal());

    if (form) {
      // Uyarılar tarayıcının değil bizim: Türkçe, ilgili kutunun hemen altında, ilk hatadan başlayarak
      form.noValidate = true;
      const field = (id) => document.getElementById(id);
      const fieldError = () => {
        const u = field('gate-username').value.trim(), pw = field('gate-password').value, mail = field('gate-email').value.trim();
        if (!u) return ['gate-username', isRegisterMode ? 'Bir kullanıcı adı yazın.' : 'Kullanıcı adınızı ya da e-postanızı yazın.'];
        if (isRegisterMode) {
          if (/\s/.test(u)) return ['gate-username', 'Kullanıcı adında boşluk olamaz.'];
          if (u.length < 3 || u.length > 30) return ['gate-username', 'Kullanıcı adı 3-30 karakter olmalıdır.'];
          if (!/^[a-z0-9_.-]+$/i.test(u)) return ['gate-username', 'Kullanıcı adında ç, ğ, ı, ö, ş, ü ve özel işaret olamaz.'];
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return ['gate-email', mail ? 'E-posta adresi eksik ya da hatalı görünüyor.' : 'E-posta adresinizi yazın.'];
        }
        if (!pw) return ['gate-password', isRegisterMode ? 'Bir şifre belirleyin.' : 'Şifrenizi yazın.'];
        const policy = isRegisterMode && this.passwordPolicyError(pw);
        return policy ? ['gate-password', policy] : null;
      };
      form.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); if (errorBox) errorBox.classList.add('hidden'); } });
      const eye = field('gate-eye');
      if (eye) eye.addEventListener('click', () => {
        const pw = field('gate-password'), show = pw.type === 'password';
        pw.type = show ? 'text' : 'password';
        eye.textContent = show ? 'Gizle' : 'Göster';
        eye.setAttribute('aria-label', show ? 'Şifreyi gizle' : 'Şifreyi göster');
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('gate-username').value.trim();
        const password = document.getElementById('gate-password').value;

        if (errorBox) errorBox.classList.add('hidden');

        form.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
        const wrong = fieldError();
        if (wrong) { this.showGateError(wrong[1], wrong[0]); return; }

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
            if (eye && field('gate-password').type === 'text') eye.click();     // sonraki girişte şifre açık kalmasın
            Welcome.mailed = isRegisterMode && !!data.email_sent;     // karşılama bunu kendi sayfasında yazar
            this.showApp();
            await this.fetchUserWords();
            if (data.weak_password) {
              this.openChangePasswordModal('Şifreniz yeni güvenlik kuralına uymuyor. Hesabınızı korumak için lütfen daha güçlü bir şifre belirleyin.');
            } else if (data.needs_email) {
              this.openEmailPromptModal();
            }
            if (isRegisterMode && data.email_sent && !Welcome.open) {
              showToast('E-postanıza doğrulama bağlantısı gönderildi.', 'info');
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
    const deleteBtn = document.getElementById('delete-account-btn');
    if (deleteBtn) deleteBtn.addEventListener('click', () => this.openDeleteModal());
    document.querySelectorAll('.admin-panel-btn').forEach(btn => {
      btn.addEventListener('click', () => AdminPanel.open());
    });
  },

  // --- Kelimelerin yüklenmesi -------------------------------------------------
  wordState: null,     // null (oturum yok) | 'yukleniyor' | 'ulasilamadi' | 'hazir'
  degraded: null,      // kayıtlı kelimelerle çalışılıyorsa nedeni: 'kopya' (sunucu yanıtı yolda, şerit yok) | 'yavas' | 'ag' | 'sunucu'
  deferred: false,     // oyun açıkken ertelenen tazeleme
  SLOW_MS: 10000,      // kopyayla açıkken bu sürede yanıt gelmezse "Bağlantı yavaş" yazılır (istek sürer)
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
      box.classList.toggle('late', state === 'yukleniyor');   // kısa beklemede yazı hiç görünmez
      if (text) text.textContent = state === 'ulasilamadi' ? 'Kelimelere ulaşılamadı' : 'Kelimeler yükleniyor…';
      if (retry) { retry.hidden = state !== 'ulasilamadi'; retry.onclick = () => this.fetchUserWords(); }
    }
    if (strip) {
      strip.hidden = !(this.degraded && this.degraded !== 'kopya' && state === 'hazir');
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
    // Ekranda liste yoksa sunucu beklenmeden cihaz kopyasından aç; istek arkada sürer, yanıt gelince liste tazelenir
    let answered = false, slow = null;
    const settle = () => { answered = true; clearTimeout(slow); };
    if (!inMemory()) {
      this.wordState = 'yukleniyor';
      this.renderWordState();
      let late = false;
      slow = setTimeout(() => {
        late = true;
        if (answered || !same() || this.degraded !== 'kopya') return;
        this.degraded = 'yavas';
        this.renderWordState();
      }, this.SLOW_MS);
      OfflineCopy.read(uid).then((copy) => {
        if (!copy || answered || !same() || inMemory()) return;
        this.degraded = late ? 'yavas' : 'kopya';
        this._applyWords(uid, copy.words, copy.wrong, copy.study, copy, copy.progress, true);
      }).catch(e => console.warn('Offline copy skipped:', e));
    }

    // 0. Önceki açılışta gönderilememiş yıldız/zorlu işaretleri önce gitsin (bağlantı yavaşsa bekletme)
    await Promise.race([Promise.all([ListSync.flush().catch(() => {}), LessonQueue.send(uid)]), new Promise(r => setTimeout(r, 3000))]);
    if (!same()) return;

    // 1. Kullanıcının Kelimelerini Çek
    const since = Date.now();
    let data = null, reason = 'sunucu', hash = OfflineCopy.libraryHash();
    for (let again = true; again;) {
      again = false;
      try {
        const resp = await apiFetch(`/api/words?user_id=${uid}${hash ? `&lib=${hash}` : ''}`, { signal: requestTimeout(45000) });
        if (resp.status === 401) return settle();
        if (resp.ok) data = await resp.json();
      } catch (e) {
        if (!e || e.name !== 'SyntaxError') reason = 'ag';
      }
      if (!same()) return settle();
      // Kütüphane değişmemiş: cihazdakiyle birleştirilir. Cihazdaki okunamazsa tamamı istenir.
      if (data && data.library && data.library.same && Array.isArray(data.words)) {
        const lib = await OfflineCopy.library();
        if (lib && lib.hash === data.library.hash && Array.isArray(lib.words)) {
          data.words = [...data.words, ...lib.words.map(w => ({ ...w, library: !data.library.own }))].sort((a, b) => b.id - a.id);
        } else { data = null; hash = ''; again = true; }
      } else if (data && data.library && Array.isArray(data.words)) {
        OfflineCopy.saveLibrary(data.library.hash, data.library.own ? data.words : data.words.filter(w => w.library));
      }
    }
    if (!same()) return settle();
    if (!data || !data.success || !Array.isArray(data.words)) { settle(); return this._openCopy(uid, same, reason); }

    // 2. Zorlu (yanlış bilinen) kelimeler ve özel çalışma listesi kelimelerle aynı yanıtta gelir
    //    (ayrı uçların her biri uykudan ayrı uyanır). Gelmediyse kendi ucundan; o da okunamazsa null.
    const getList = async (url, field) => {
      try {
        const r = await apiFetch(url, { signal: requestTimeout() });
        const d = r.ok ? await r.json() : null;
        if (d && d.success && Array.isArray(d[field])) return d[field].map(w => String(w || '').toLowerCase());
      } catch (e) { console.warn('List fetch error:', e); }
      return null;
    };
    const lower = (list) => Array.isArray(list) ? list.map(w => String(w || '').toLowerCase()) : null;
    let wrong = lower(data.wrong_words) || await getList(`/api/words/wrong?user_id=${uid}`, 'wrongWords');
    if (!same()) return settle();
    let study = lower(data.study_list) || await getList(`/api/study-list?user_id=${uid}`, 'studyList');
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
      ease: w.ease == null ? 1e6 : Number(w.ease),   // seviye içi sıra: küçük = daha kolay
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

// Yeni sürüm: telefonda uygulama günlerce kapanmadan durur, öne gelince eski sürümle sürerdi. Öne gelişte yenisi sorulur;
// kullanıcıyı bölmeden (oyun, pencere, yazı kutusu açık değilken ve ekrana dokunmadan önce ya da uygulama arkadayken) sayfa bir kez yenilenir.
const AppUpdate = {
  EVERY: 60000, QUIET: 10000,   // iki sorgu arası; öne gelişten sonra yenilemenin göze batmayacağı süre
  reg: null, ready: false, asked: Date.now(), front: Date.now(), touched: false,
  ask() {
    if (!this.reg || Date.now() - this.asked < this.EVERY) return;
    this.asked = Date.now();
    this.reg.update().catch(() => { /* internet yok */ });
  },
  // Açık sayfa zaten yeni sürümse (ağdan yeni açıldıysa) yenilenmez
  async check() {
    try {
      const r = await fetch('/index.html'), html = r.ok ? await r.text() : '';
      const mine = [...document.querySelectorAll('script[src*="?v="], link[href*="?v="]')].map(e => e.getAttribute('src') || e.getAttribute('href')).filter(u => /^(app|style|yds|vendor)\b/.test(u));
      this.ready = /app\.js\?v=/.test(html) && mine.some(u => !html.includes(`"${u}"`));
    } catch (e) { return; }
    this.apply();
  },
  apply() {
    if (!this.ready || currentGameInstance || Sheet.anyOpen() || AdminPanel.el || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) return;
    if (!Welcome.el.hidden || (!AuthStore.user && [...document.querySelectorAll('#auth-gate input, form input')].some(i => i.value))) return;   // yarım yazılmış giriş silinmesin
    if (!document.hidden && (this.touched || Date.now() - this.front > this.QUIET)) return;   // arkaya geçince yenilenir
    this.ready = false;
    location.reload();
  },
  watch(reg) {
    this.reg = reg;
    let first = !navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (first) first = false; else this.check(); });
    document.addEventListener('pointerdown', () => { this.touched = true; }, true);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { this.front = Date.now(); this.touched = false; this.ask(); }
      this.apply();
    });
  }
};

// PWA Service Worker Kaydı (Progressive Web App Registration)
function registerPwaServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => {
          console.log('PWA ServiceWorker kayıt başarılı, scope:', reg.scope);
          AppUpdate.watch(reg);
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
            <button data-tab="reports">Bildirimler</button>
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
    this.fetchLibrary(true).catch(() => { /* Kütüphane sekmesi açılınca söylenir */ });   // sekmeye basılana kadar insin
    this.show(tab || 'users');
    this.call('report_list').then(r => this.reportCount(r.reports)).catch(() => { /* sayı yan bilgi */ });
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
    else if (tab === 'library') this.openLibrary();
    else if (tab === 'reports') this.renderReports();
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
        <div class="admin-section"><h5>Favori kelimeleri (${d.study_list.length})</h5><div class="admin-chips">${chips(d.study_list, 'star')}</div></div>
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
  // Liste birkaç MB'tır: ekran onu beklemez. Aynı anda tek istek; değişiklikten sonra "fresh" ile yenisi istenir, eskisinin yanıtı yok sayılır.
  libJob: null, libLoaded: false, libAt: 0,
  fetchLibrary(fresh = false) {
    if (!fresh && this.libJob) return this.libJob;
    if (!fresh && this.libLoaded && Date.now() - this.libAt < 60000) return Promise.resolve();
    const job = this.call('library_list').then((r) => {
      if (this.libJob === job) { this.library = r.words; this.libLoaded = true; this.libAt = Date.now(); }
    }).finally(() => { if (this.libJob === job) this.libJob = null; });
    this.libJob = job;
    return job;
  },
  // Kelimeleri değiştiren, silen ya da dosyaya yazan her işlem önce bunu bekler: ekrandaki ilk liste geçicidir (eş anlamlılar eksik olabilir)
  async libraryReady() {
    if (!this.libJob && this.libLoaded) return;
    showToast('Kelimeler hazırlanıyor, birkaç saniye…', 'info');
    while (this.libJob || !this.libLoaded) await this.fetchLibrary();
  },
  async openLibrary() {
    const job = this.fetchLibrary();
    if (!this.libLoaded) this.library = WordStore.getAllWords().filter(w => w.isLibrary)
      .map(w => ({ id: Number(w.id), english: w.en, turkish: w.tr, yds_level: w.ydsLevel })).sort((a, b) => (a.english < b.english ? -1 : 1));
    this.renderLibrary(false);
    let failed = null;
    try { await job; } catch (e) { failed = e; }
    if (this.tab !== 'library' || !this.body()) return;
    const search = this.body().querySelector('#lib-search'), list = this.body().querySelector('#lib-list');
    if (!search || !list) return;
    if (failed && !this.libLoaded) { list.innerHTML = `<div class="admin-empty">${escapeHtml(failed.message)}</div>`; return; }
    search.placeholder = `Kütüphanede ara (${this.library.length} kelime)…`;
    this.drawLibrary();
  },

  async renderLibrary(reload = true) {
    if (reload) {
      this.loading();
      try {
        await this.fetchLibrary(true);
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
    b.querySelector('#lib-sel-all').addEventListener('click', async () => { try { await this.libraryReady(); } catch (e) { showToast(e.message, 'error'); return; } this.filteredLibrary().forEach(w => this.libSelected.add(w.id)); this.drawLibrary(); });
    b.querySelector('#lib-sel-none').addEventListener('click', () => { this.libSelected.clear(); this.drawLibrary(); });
    b.querySelector('#lib-export').addEventListener('click', () => this.libraryReady().then(() => this.exportLibrary()).catch(e => showToast(e.message, 'error')));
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
        await this.libraryReady();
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
      try { await this.libraryReady(); } catch (e) { setStatus(`<p class="admin-note danger-text">${escapeHtml(e.message)}</p>`); return null; }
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
        await this.fetchLibrary(true);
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
        await this.fetchLibrary(true);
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
  async deleteWords(ids, before = null) {
    if (!ids.length) return;
    try { await this.libraryReady(); } catch (e) { showToast(e.message, 'error'); return; }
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
    if (!list.length) { box.innerHTML = `<div class="admin-empty">${this.libLoaded || this.library.length ? 'Kelime bulunamadı.' : 'Kelimeler geliyor…'}</div>`; this.updateSelection(list); return; }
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

  async editWord(id) {
    try { await this.libraryReady(); } catch (e) { showToast(e.message, 'error'); return; }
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
      if (this.tab === 'reports') await this.renderReports(); else await this.renderLibrary(true);
      if (AuthStore.fetchUserWords) AuthStore.fetchUserWords();
    }, 'Kaydet');
  },

  // ------------------------------------------------------- KELİME HATA BİLDİRİMLERİ
  reportCount(reports) {
    const b = this.el && this.el.querySelector('[data-tab="reports"]'), n = new Set(reports.map(r => r.word_key)).size;
    if (b) b.textContent = `Bildirimler${n ? ` (${n})` : ''}`;
  },

  async renderReports() {
    this.loading();
    try {
      const [{ reports }] = await Promise.all([this.call('report_list'), SentenceBank.load()]);
      if (this.tab !== 'reports' || !this.body()) return;
      this.reportCount(reports);
      const names = { anlam: 'Anlam', cumle: 'Cümle', yazim: 'Yazım' }, words = new Map();
      reports.forEach(r => { if (!words.has(r.word_key)) words.set(r.word_key, []); words.get(r.word_key).push(r); });
      const sent = (r) => {
        const all = SentenceBank.all({ en: r.word_key }) || [];
        return r.reason !== 'cumle' ? '' : (r.sentences || []).map(n => all[n]).filter(Boolean).map(s => `<div class="admin-note">${escapeHtml(s[0])}<br>${escapeHtml(s[1])}</div>`).join('');
      };
      this.body().innerHTML = words.size ? `<p class="admin-note">Kullanıcıların "Hata bildir" ile gönderdikleri. Hiçbir kelime kendiliğinden değişmez. Örnek cümleler panelden değil, cümle dosyasından düzeltilir.</p>
        <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Kelime</th><th>Bildirilen</th></tr></thead>
        <tbody>${[...words].map(([key, list]) => `<tr data-key="${escapeHtml(key)}" data-id="${list[0].word_id || ''}">
          <td><b class="text-white">${escapeHtml(key)}</b><br>${list[0].word_id ? escapeHtml(list[0].turkish) : 'Kütüphaneden silinmiş'}</td>
          <td>${list.map(r => `${names[r.reason] || escapeHtml(r.reason)}: ${r.people} kişi${sent(r)}`).join('<br>')}<div class="admin-note">${this.fmtDate(list[0].last_at)}</div>${list[0].word_id ? '<button class="admin-btn rp-edit">Düzenle</button> ' : ''}<button class="admin-btn rp-done">Kapat</button></td></tr>`).join('')}</tbody></table></div>`
        : '<div class="admin-empty">Bekleyen bildirim yok.</div>';
      this.body().querySelectorAll('tr[data-key]').forEach(tr => {
        const edit = tr.querySelector('.rp-edit'), done = tr.querySelector('.rp-done');
        if (edit) edit.addEventListener('click', async () => {
          edit.disabled = true;
          try { await this.fetchLibrary(true); this.editWord(Number(tr.dataset.id)); } catch (e) { showToast(e.message, 'error'); }
          edit.disabled = false;
        });
        done.addEventListener('click', async () => {
          done.disabled = true;
          try { await this.call('report_close', { word_key: tr.dataset.key }); await this.renderReports(); } catch (e) { showToast(e.message, 'error'); done.disabled = false; }
        });
      });
    } catch (e) { this.error(e); }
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
        library_delete: 'Kütüphaneden silindi', library_import: 'Sözlükten içe aktarıldı', report_close: 'Hata bildirimi kapatıldı'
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
