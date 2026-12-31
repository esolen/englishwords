// Fotoğraftan kelimeler: tablo ya da düz İngilizce metin okunur, kelimeler Sözlük'ten bulunur, kendi listesi olarak beş oyunla çalışılır.
// Yalnızca yöneticinin açtığı hesapta görünür (`s:foto`). Fotoğraf cihazdan ÇIKMAZ: okuyucu (vendor/oku-7, Tesseract) cihazda çalışır.
// Liste hesapta durur: `s:foto:<kimlik>` = { n: ad, t: gün, w: [[İngilizce, ek anlam], … ya da [İngilizce, anlam, 1] (Sözlük'te olmayan)] }.
(function () {
'use strict';
const T = window.YdsTab, { Store, YolPage, Art } = T;
const $ = (id) => document.getElementById(id), num = (n) => Number(n).toLocaleString('tr-TR'), esc = escapeHtml;
const DIR = 'vendor/oku-7/', MAX = 300, BIG = 3000;
const low = (s) => String(s || '').toLowerCase().replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim();
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const fold = (s) => String(s || '').toLocaleLowerCase('tr').replace(/[ıİ]/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ---------------------------------------------------------------------------------------------- Kelime bulma
const IRREGULAR = `be:am is are was were been being|have:has had having|do:does did done|go:goes went gone|say:said|see:saw seen|take:took taken|give:gave given|come:came|get:got gotten|make:made|know:knew known|think:thought|find:found|tell:told|become:became|leave:left|feel:felt|bring:brought|begin:began begun|keep:kept|hold:held|write:wrote written|stand:stood|hear:heard|mean:meant|meet:met|run:ran running|pay:paid|sit:sat|speak:spoke spoken|lead:led|grow:grew grown|lose:lost|fall:fell fallen|send:sent|build:built|understand:understood|draw:drew drawn|break:broke broken|spend:spent|rise:rose risen|drive:drove driven|buy:bought|wear:wore worn|choose:chose chosen|seek:sought|throw:threw thrown|catch:caught|deal:dealt|win:won|forget:forgot forgotten|lay:laid|lie:lay lain lying|sell:sold|fight:fought|teach:taught|eat:ate eaten|sing:sang sung|strike:struck stricken|hang:hung|shake:shook shaken|ride:rode ridden|feed:fed|shoot:shot|drink:drank drunk|hide:hid hidden|arise:arose arisen|fly:flew flown flies|sleep:slept|blow:blew blown|withdraw:withdrew withdrawn|undergo:underwent undergone|undertake:undertook undertaken|overcome:overcame|bind:bound|bend:bent|swim:swam swum|breed:bred|flee:fled|freeze:froze frozen|steal:stole stolen|sink:sank sunk|spring:sprang sprung|spin:spun|swear:swore sworn|tear:tore torn|wake:woke woken|weave:wove woven|wind:wound|bear:bore borne born|beat:beaten|bite:bit bitten|bleed:bled|cling:clung|creep:crept|dig:dug|forbid:forbade forbidden|forgive:forgave forgiven|foresee:foresaw foreseen|grind:ground|kneel:knelt|lend:lent|light:lit|mislead:misled|mistake:mistook mistaken|ring:rang rung|shrink:shrank shrunk|slide:slid|stick:stuck|sting:stung|stink:stank stunk|sweep:swept|swing:swung|uphold:upheld|withhold:withheld|withstand:withstood|overtake:overtook overtaken|show:shown|prove:proven|man:men|woman:women|child:children|foot:feet|tooth:teeth|goose:geese|mouse:mice|person:people|life:lives|knife:knives|wife:wives|leaf:leaves|half:halves|shelf:shelves|self:selves|thief:thieves|wolf:wolves|loaf:loaves|good:better best|bad:worse worst|far:farther further farthest furthest|phenomenon:phenomena|criterion:criteria|analysis:analyses|crisis:crises|basis:bases|thesis:theses|hypothesis:hypotheses|datum:data|medium:media|bacterium:bacteria|die:dying|tie:tying`;
const BASE = new Map(IRREGULAR.split('|').flatMap(x => { const [b, f] = x.split(':'); return f.split(' ').map(v => [v, b]); }));
// Sözlükte aranmayan ama İngilizce satırı tanıtan sözcükler
const STOP = new Set('a an the of to in and is are was were be been am it he she they we you i that this these those with for on at by from as not have has had do does did but or if his her their its our my your which who whom whose what when where while will would can could may might should must shall there here than then so such no nor into about over under after before between through during because although though however therefore more most some any each every other another one two three all both many much very also only just even still yet up out off down him them us me'.split(' '));
const TR = new Set('bu ve bir icin ile da de cok daha sonra once her en ne mi gibi kadar olan olarak var yok ise ya hem ama fakat cunku veya diye su o ben sen biz siz onlar kendi degil iki uc gun kelime cumle anlam'.split(' '));

// Kelimenin çekimsiz olabilecek hâlleri, en olasısı önce
function bases(t) {
  const out = [t], add = (v) => { if (v.length > 1 && !out.includes(v)) out.push(v); }, s = t.replace(/'(s|re|ve|ll|d|m|t)?$/, '');
  add(s);
  if (BASE.has(s)) out.unshift(BASE.get(s));
  if (/ies$/.test(s)) add(s.slice(0, -3) + 'y');
  if (/ves$/.test(s)) { add(s.slice(0, -3) + 'f'); add(s.slice(0, -3) + 'fe'); }
  if (/(s|x|z|ch|sh|o)es$/.test(s)) add(s.slice(0, -2));
  if (/s$/.test(s) && !/(ss|us|is)$/.test(s)) add(s.slice(0, -1));
  if (/ied$/.test(s)) add(s.slice(0, -3) + 'y');
  for (const e of ['ed', 'ing', 'er', 'est']) if (s.endsWith(e) && s.length > e.length + 2) {
    const r = s.slice(0, -e.length);
    if (!/[aeiouy]/.test(r)) continue;
    if (/([b-df-hj-np-tv-z])\1$/.test(r)) add(r.slice(0, -1));
    if (/i$/.test(r)) add(r.slice(0, -1) + 'y');
    if (/([^aeiou][aeiou][^aeiouwxy]|[cgvsz]|[^aeiou]l|u|r)$/.test(r)) { add(r + 'e'); add(r); } else { add(r); add(r + 'e'); }
  }
  // İngiliz / Amerikan yazımı
  [...out].forEach(b => { if (/i[sz]e$/.test(b)) add(b.replace(/i([sz])e$/, (_, c) => `i${c === 's' ? 'z' : 's'}e`)); if (/y[sz]e$/.test(b)) add(b.replace(/y([sz])e$/, (_, c) => `y${c === 's' ? 'z' : 's'}e`)); if (/[a-z]{3}our/.test(b)) add(b.replace('our', 'or')); else if (/[a-z]{3}or(able|ite)?$/.test(b)) add(b.replace(/or(able|ite)?$/, 'our$1')); });
  return out;
}

// Sözlük dizini: açılan her sayfada güncel listeden kurulur
const Book = {
  from: null, map: new Map(), tr: new Set(), long: 1,
  open() {
    T.build();
    const words = T.byKey.size ? [...T.byKey.values()] : WordStore.getAllWords();
    if (this.from === T.byKey && this.size === words.length) return;
    this.from = T.byKey; this.size = words.length; this.map = new Map(); this.tr = new Set(TR); this.long = 1;
    const later = [];
    words.forEach(w => {
      const k = low(w.en);
      if (!this.map.has(k)) this.map.set(k, w);
      later.push([k.replace(/[()]/g, ''), w], [k.replace(/\s*\([^)]*\)/g, ''), w], [k.split(',')[0], w]);
      fold(w.tr).split(/[^a-z]+/).forEach(t => { if (t.length > 2) this.tr.add(t); });
      this.long = Math.max(this.long, Math.min(5, k.split(' ').length));
    });
    later.forEach(([k, w]) => { const n = low(k); if (n && !this.map.has(n)) this.map.set(n, w); });   // tam yazım her zaman önce gelir
  },
  exact(s) { return this.map.get(low(s)) || null; },
  // Tek sözcük: önce kendisi, sonra çekimsiz hâli (düzensizlerde çekimsiz hâl önce: "saw" → see)
  one(t) {
    const s = low(t), l = bases(s).map(b => this.map.get(b)).filter(Boolean), lv = (w) => Number(w.ydsLevel) || 3;
    // "considered" hem ayrı kelime (iyice düşünülmüş) hem consider'ın hâli: daha kolay olanı kastedilmiştir
    if (l.length > 1 && low(l[0].en) === s && /(ed|ing)$/.test(s) && lv(l[1]) < lv(l[0])) return l[1];
    return l[0] || null;
  },
  find(s) {
    const k = low(s).replace(/^(to|a|an|the) (?=\S)/, (m) => (this.map.has(low(s)) ? m : ''));
    return this.map.get(k) || (k.includes(' ') ? this.phrase(k.split(' ')) : this.one(k));
  },
  phrase(t) { const rest = t.slice(1).join(' '); for (const b of bases(t[0])) { const w = this.map.get(b + ' ' + rest); if (w) return w; } return null; },
  isEn(t) { return STOP.has(t) || !!this.one(t); },
  isTr(t) { const f = fold(t); return this.tr.has(f) || (f.length > 4 && /(lar|ler|mak|mek|lik|nin|dan|den|yor|dir|tir|mis|sin|siz|ci|si|li|de|da|ma|me)$/.test(f) && !this.isEn(t)); },
  // Yazı İngilizce mi? 1 = İngilizce, -1 = Türkçe, 0 = belli değil
  lang(text) {
    const t = low(text).split(/[^\p{L}']+/u).filter(x => x.length > 1);
    let e = 0, r = 0;
    t.forEach(x => { if (/[çğışöü]/.test(x)) r += 1.5; else { const en = this.isEn(x), tr = this.isTr(x); if (en && !(tr && !STOP.has(x) && x.length < 4)) e++; if (tr) r += en ? .5 : 1; } });
    return !t.length || e === r ? 0 : e > r ? 1 : -1;
  },
  // Bir harfi yanlış okunmuş kelime ("acqulre"): tek karşılığı varsa o
  near(t) {
    if (t.length < 5) return null;
    let hit = null;
    for (const [k, w] of this.map) {
      if (Math.abs(k.length - t.length) > 1 || k.includes(' ') || k[0] !== t[0] && k[1] !== t[1]) continue;
      let i = 0, a = k.length, b = t.length;
      while (i < a && i < b && k[i] === t[i]) i++;
      while (a > i && b > i && k[a - 1] === t[b - 1]) { a--; b--; }
      if (Math.max(a, b) - i > 1) continue;
      if (hit && hit !== w) return null;
      hit = w;
    }
    return hit;
  }
};

// Bulanık okunan satırda aynı anlamı taşıyan en yakın kelime: "grve rise to" + "yol açmak" → give rise to
function twin(t, mean) {
  const a = low(t), max = a.length > 5 ? 2 : 1;
  if (a.length < 3 || !mean) return null;
  const want = senses(mean);
  let hit = null, best = max + 1;
  for (const [k, w] of Book.map) {
    if (Math.abs(k.length - a.length) > max) continue;
    let row = Array.from({ length: k.length + 1 }, (_, j) => j), least = 0;
    for (let i = 1; i <= a.length && least <= max; i++) { const r = [i]; least = i; for (let j = 1; j <= k.length; j++) { r[j] = Math.min(row[j] + 1, r[j - 1] + 1, row[j - 1] + (a[i - 1] === k[j - 1] ? 0 : 1)); least = Math.min(least, r[j]); } row = r; }
    const d = row[k.length];
    if (least > max || d >= best || !senses(w.tr).some(m => want.includes(m))) continue;
    hit = w; best = d;
  }
  return hit;
}
// Karşılaştırma için anlamlar; okuyucunun düşürdüğü nokta ve şapkalar önemsizdir
const senses = (tr) => [...quizMeanings(tr)].map(fold);
// Hocanın yazdığı, Sözlük'te olmayan anlamlar. Yarım okunmuş söz ("kü anlamlı") alınmaz.
const root = (t) => { for (let n = t.length - 1; n >= 4 && n >= t.length * .6; n--) if (Book.tr.has(t.slice(0, n)) || Book.tr.has(t.slice(0, n - 1) + 'k') && t[n - 1] === 'g') return true; return false; };
const known = (s) => fold(s).split(/[^a-z]+/).filter(Boolean).every(t => Book.tr.has(t) || root(t) || t.length > 3 && Book.isTr(t) || /^(de|da|ta|te|den|dan|ten|tan|si|mi|ne|na|ya|ye|yi|a|e|i|u|o|me|ma|dir|di|li|la|le|ki|en|an)$/.test(t));
// trust: elle yazılan ya da kaydedilmiş anlam, elenmez
function extras(w, tr, trust = false) {
  const has = senses(w.tr);
  return String(tr || '').split(/\s*[;,]\s*(?![^()]*\))/).filter(m => { const p = senses(m); return p.length && p.some(x => !has.includes(x)) && (trust || known(m)) && !/^[-\s]*$/.test(m); }).join(', ');
}

// Okuyucunun sık düşürdüğü çizgiler: "e rağmen" → "-e rağmen"
const fixTr = (s) => String(s || '').replace(/[|\[\]{}_]/g, ' ').replace(/(^|[,;/(]\s*)[<~—–=*«\-]*\s*([eaiıuü])(?=[\s,;)]|$)/g, '$1-$2').replace(/(^|[,;/(]\s*)[<~—–]+\s*(?=\p{L})/gu, '$1-').replace(/\s+([,;.)])/g, '$1').replace(/(\p{L}{2})\.\s+(?=\p{L})/gu, '$1, ').replace(/^[\s.,;:'"“”‘’*•]+|[\s.,:'"“”‘’*•]+$/g, '').replace(/\s+/g, ' ').trim();
const fixEn = (s) => String(s || '').replace(/^\s*[1l|]\s*(?=\/)/, 'I ').replace(/[|\[\]{}_“”"*•~—=<>]/g, ' ').replace(/^[^\p{L}]+/u, '').replace(/[^\p{L}).]+$/u, '').replace(/\.$/, '').replace(/\s+/g, ' ').trim();

// Tablo satırı → bir ya da birkaç kelime: { en, tr, w, sure }. w: Sözlük'teki kelime
function rowWords(en, tr, ce = 100, ct = 100) {
  const text = fixEn(en), mean = fixTr(tr), whole = Book.exact(text), clean = text.replace(/\([^)]*\)?/g, ' ').replace(/\s+/g, ' ').trim();
  const one = (t, w) => {
    // Sözlük'te varsa ve ya net okunduysa ya da fotoğraftaki anlam onunkiyle örtüşüyorsa kesindir
    if (!w && t) w = twin(t, mean);
    const share = w && mean && senses(w.tr).some(m => senses(mean).includes(m)), real = low(t).split(/[^a-z']+/).filter(x => x.length > 1).every(x => Book.isEn(x));
    return { en: w ? w.en : t, tr: mean, w, sure: !!t && (w ? ce >= 60 || !!share : real && ce >= 80 && !!mean && (ct >= 88 || ct >= 75 && known(mean))), clear: ct >= 80 };
  };
  if (!text) return [one('', null)];
  if (whole) return [one(text, whole)];
  const parts = clean.split(/\s*[\/,;]\s*/).map(x => x.trim()).filter(Boolean), hit = parts.map(p => Book.find(p));
  if (hit.some(Boolean)) return parts.map((p, i) => one(p, hit[i]));
  return [one(text, null)];
}

// Düz metin → { words: [{ en, tr:'', w, sure, box }], lost: [sözlükte olmayanlar] }. lines: [{ para, words: [{ t, c, box }] }]
function textWords(lines) {
  const out = new Map(), lost = new Map(), flow = [];
  lines.forEach(l => {
    // Aynı satırda yan yana duran bölümler ayrı değerlendirilir (iki sütunlu sayfa)
    const h = l.words.length ? l.words.reduce((s, x) => s + x.box[3] - x.box[1], 0) / l.words.length : 0, parts = [];
    l.words.forEach((x, i) => { if (!i || x.box[0] - l.words[i - 1].box[2] > h * 1.8) parts.push([]); parts[parts.length - 1].push(x); });
    parts.forEach(p => { if (Book.lang(p.map(x => x.t).join(' ')) > 0) flow.push({ para: l.para, words: p }); });
  });
  // Satır sonunda bölünen sözcük birleşir; deyim alt satıra taşabilir
  const tokens = [];
  flow.forEach((l, i) => l.words.forEach((x, j) => {
    const last = tokens[tokens.length - 1];
    if (!j && last && last.cut && last.para === l.para) { last.t += x.t; last.cut = /[-‐]$/.test(x.t); last.t = last.t.replace(/[-‐]$/, ''); last.c = Math.min(last.c, x.c); return; }
    const cut = j === l.words.length - 1 && /\p{L}[-‐]$/u.test(x.t);
    tokens.push({ t: cut ? x.t.slice(0, -1) : x.t, c: x.c, box: x.box, para: l.para, cut, first: !tokens.length || /[.!?:]["”']?$/.test(tokens[tokens.length - 1].raw || ''), raw: x.t });
  }));
  // Tire ya da eğik çizgiyle bağlı iki sözcük ayrı da aranır
  const all = tokens.flatMap(x => { const t = x.t.replace(/[’‘]/g, "'"), core = t.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''); if (!core) return [{ ...x, t: '', stop: true }]; const whole = low(core); if (/[-/–—]/.test(core) && !Book.one(whole)) return core.split(/[-/–—]+/).filter(Boolean).map(p => ({ ...x, t: p, stop: false })); return [{ ...x, t: core, stop: /[.,;:!?)]$/.test(t) }]; });
  const put = (w, x, sure) => { const k = low(w.en), o = out.get(k); if (!o) out.set(k, { en: w.en, tr: '', w, sure, box: x.box }); else if (sure) o.sure = true; };
  for (let i = 0; i < all.length; i++) {
    const x = all[i], t = low(x.t);
    if (!t) continue;
    let done = false;
    for (let n = Math.min(Book.long, all.length - i); n > 1 && !done; n--) {
      const p = all.slice(i, i + n);
      if (p.some((y, j) => !y.t || y.para !== x.para || (j < n - 1 && y.stop))) continue;
      const w = Book.phrase(p.map(y => low(y.t)));
      if (w && low(w.en).replace(/[()]/g, '').split(' ').length > 1) { put(w, x, p.every(y => y.c >= 45)); i += n - 1; done = true; }
    }
    if (done || t.length < 2 && t !== 'i') continue;
    const w = Book.one(t);
    if (w) { put(w, x, x.c >= 50 || t.length > 4); continue; }
    if (STOP.has(t) || t.length < 3 || /'/.test(t)) continue;
    const name = !x.first && /^\p{Lu}/u.test(x.t), near = !name && x.c < 85 ? Book.near(t) : null;
    if (near) put(near, x, false);
    else if (!name && x.c >= 60 && t.length > 3 && !Book.isTr(t) && /[aeiouy]/.test(t)) lost.set(bases(t).pop() && t, x);
  }
  return { words: [...out.values()], lost: [...lost.keys()].filter(t => !out.has(t)).slice(0, 30) };
}

// ---------------------------------------------------------------------------------------------- Fotoğrafı okuma (hepsi cihazda)
const Reader = {
  lib: null, live: [], pool: {}, gen: 0,
  script() {
    return this.lib = this.lib || new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = DIR + 'tesseract.min.js';
      s.onload = ok; s.onerror = () => { this.lib = null; s.remove(); no(new Error('ag')); };
      document.head.append(s);
    });
  },
  simd() { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (e) { return false; } },
  async worker(lang) {
    const gen = this.gen;
    await this.script();
    const url = new URL(DIR, document.baseURI).href;
    let bad; const failed = new Promise((_, no) => { bad = no; });
    const w = await Promise.race([Tesseract.createWorker(lang, 1, { workerPath: url + 'worker.min.js', corePath: `${url}tesseract-core${this.simd() ? '-simd' : ''}-lstm.wasm.js`, langPath: url.slice(0, -1), workerBlobURL: false, cacheMethod: 'none', gzip: true, errorHandler: () => bad(new Error('ag')) }), failed]);
    if (gen !== this.gen) { w.terminate().catch(() => {}); throw new Error('dur'); }   // bu arada sayfadan çıkıldı
    this.live.push(w);
    return w;
  },
  // Dilin okuyucusu; güçlü telefonda ikincisi arkadan katılır (dosyası inmiş olduğundan yeniden indirilmez, gelmezse biri yeter)
  reader(lang) {
    const p = this.pool, gen = this.gen;
    if (!p[lang]) {
      const o = p[lang] = { all: [], add: null };
      o.first = this.worker(lang).then(w => {
        o.all.push(w);
        if ((navigator.hardwareConcurrency || 1) >= 6 && (navigator.deviceMemory || 0) >= 4) this.worker(lang).then(x => { o.all.push(x); if (o.add) o.add(x); }, () => {});
        return w;
      });
      o.first.catch(() => { if (this.gen === gen) delete p[lang]; });
    }
    return p[lang].first;
  },
  // İşler boşta olan okuyucuya sırayla verilir
  async each(lang, items, alive, fn) {
    await this.reader(lang);
    const o = this.pool[lang]; let i = 0, open = 0;
    if (!o || !items.length) return;
    await new Promise((ok, no) => {
      const go = async (w) => {
        if (i >= items.length) return;
        open++;
        try { while (i < items.length && alive()) await fn(w, items[i++]); } catch (e) { no(e); }
        if (!--open) ok();
      };
      o.add = go; o.all.forEach(go);
    });
    o.add = null;
  },
  stop() { this.gen++; this.pool = {}; this.live.splice(0).forEach(w => w.terminate().catch(() => {})); if (this.eye) { this.eye.terminate(); this.eye = null; } },
  async image(file, box) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {
      src = await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('resim')); }; i.src = u; });
    }
    // box: fotoğrafın yalnızca bu bölümü (0-1 arası)
    const [x0, y0, x1, y1] = box || [0, 0, 1, 1], w0 = src.width * (x1 - x0), h0 = src.height * (y1 - y0), k = Math.min(3, BIG / Math.max(w0, h0)), c = document.createElement('canvas');
    if (!w0 || !h0) throw new Error('resim');
    c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(src, src.width * x0, src.height * y0, w0, h0, 0, 0, c.width, c.height);
    if (src.close) src.close();
    return c;
  },
  spin(c, deg, max = 0) {
    const k = max ? Math.min(1, max / Math.max(c.width, c.height)) : 1, w = Math.round(c.width * k), h = Math.round(c.height * k), o = document.createElement('canvas'), x = o.getContext('2d', { willReadFrequently: true });
    const a = Math.abs(deg % 180) * Math.PI / 180, si = Math.sin(a), co = Math.abs(Math.cos(a));
    o.width = Math.round(w * co + h * si); o.height = Math.round(w * si + h * co);
    if (deg % 90) { x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); }
    x.translate(o.width / 2, o.height / 2); x.rotate(deg * Math.PI / 180); x.imageSmoothingQuality = 'high'; x.drawImage(c, -w / 2, -h / 2, w, h);
    return o;
  },
  known(text, all = text.split(/[^\p{L}']+/u).filter(t => t.length > 3)) { const n = all.filter(t => Book.isEn(low(t)) || Book.tr.has(fold(t))).length; return { n, part: all.length ? n / all.length : 0 }; },
  // Tablo düz mü: sayfaya yayılmış on iki hücrede tanıdık sözcük aranır
  async probe(tables, alive) {
    const all = tables.flatMap(t => t.rows.flat()).filter(c => c && c.img), pick = all.filter((_, i) => i % Math.max(1, Math.floor(all.length / 12)) === 0).slice(0, 12), got = [];
    await this.each('eng', pick, alive, async (w, c) => {
      if (w.mode !== '6') { await w.setParameters({ tessedit_pageseg_mode: '6' }); w.mode = '6'; }
      const { data } = await w.recognize(this.paint(c.img)), t = data.text.replace(/\s+/g, ' ').trim();
      if (data.confidence >= 60 && /\p{L}/u.test(t)) { c.read = [t, Math.round(data.confidence)]; got.push(t); }
    });
    return got.filter(t => this.known(t).n).length >= Math.max(1, pick.length * .3);
  },
  // Tabloyu arar. Uzaktan çekilen sayfa yaklaştırılır, eğik duran düzeltilir: hücreler ancak o zaman bulunuyor
  async settle(c, file) {
    let seen = await this.look(c);
    const b = seen.box, room = b && [Math.max(0, b[0] - .02), Math.max(0, b[1] - .02), Math.min(1, b[2] + .02), Math.min(1, b[3] + .02)];
    if (file && !seen.tables.length && room && Math.max(room[2] - room[0], room[3] - room[1]) < .8 && (room[2] - room[0]) * (room[3] - room[1]) > .03) { const t = await this.image(file, room), s = await this.look(t); if (s.tables.length || s.skew) { c = t; seen = s; } }
    if (Math.abs(seen.skew) >= 2.5 || seen.skew && !seen.tables.length && Math.abs(seen.skew) >= 1) {
      const t = this.spin(c, -seen.skew), s = await this.look(t), n = (x) => x.tables.reduce((a, t) => a + t.rows.length, 0);
      if (n(s) && n(s) >= n(seen)) { c = t; seen = s; }
    }
    return { c, seen };
  },
  // Yan ya da ters çekilmiş sayfa düzeltilir: küçük bir kopyada en çok tanıdık sözcük hangi yönde okunuyorsa o
  async upright(c, eng) {
    if (eng.mode !== '11') { await eng.setParameters({ tessedit_pageseg_mode: '11' }); eng.mode = '11'; }
    // Önce yalnızca sayfanın ortası okunur (hızlı); orada karar çıkmazsa tamamı
    const k = Math.min(1, 1700 / Math.max(c.width, c.height)), mid = document.createElement('canvas');
    mid.width = Math.round(c.width * k * .6); mid.height = Math.round(c.height * k * .5);
    mid.getContext('2d').drawImage(c, c.width * .2, c.height * .25, c.width * .6, c.height * .5, 0, 0, mid.width, mid.height);
    const score = async (deg, s = c) => this.known((await eng.recognize(this.spin(s, deg, 1700))).data.text);
    // Doğru yönde sözcüklerin en az üçte biri tanıdık çıkıyor, yanlış yönde yedide birini geçmiyor
    for (const deg of [0, 180, 90, 270]) { const m = await score(deg, mid); if (m.n >= 4 && m.part >= .3) return deg ? this.spin(c, deg) : c; }
    let best = 0, n = (await score(0)).n;
    if (n >= 12) return c;
    for (const deg of [90, 270, 180]) { const m = (await score(deg)).n; if (m > n * 1.5 + 1) { n = m; best = deg; } if (n >= 12 && best) break; }
    return best ? this.spin(c, best) : c;
  },
  look(c, whole) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height);
    return new Promise((ok, no) => {
      const w = this.eye = this.eye || new Worker(T.FOTO_GOZ);
      w.onmessage = (e) => (e.data.error ? no(new Error(e.data.error)) : ok(e.data));
      w.onerror = () => { this.eye = null; no(new Error('ag')); };
      w.postMessage({ data: d.data.buffer, w: c.width, h: c.height, whole }, [d.data.buffer]);
    });
  },
  paint({ w, h, d }) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), o = x.createImageData(w, h);
    for (let i = 0; i < d.length; i++) { o.data[i * 4] = o.data[i * 4 + 1] = o.data[i * 4 + 2] = d[i]; o.data[i * 4 + 3] = 255; }
    x.putImageData(o, 0, 0);
    return c;
  },
  // Kısa kelimede ("in") satır aranırken yazı kaçabiliyor: tek satır, sonra tek sözcük olarak yeniden okunur
  async cell(w, img) {
    if (!img) return ['', 0];
    let c = img.getContext ? img : this.paint(img);
    let best = ['', 0];
    for (const mode of ['6', '7', '8', '13']) {
      if (mode === '8' && !best[0]) { const b = document.createElement('canvas'), k = 1.6; b.width = c.width * k; b.height = c.height * k; b.getContext('2d').drawImage(c, 0, 0, b.width, b.height); c = b; }   // çok kısa kelime büyütülünce okunur
      if (w.mode !== mode) { await w.setParameters({ tessedit_pageseg_mode: mode }); w.mode = mode; }
      const { data } = await w.recognize(c), t = data.text.replace(/\s+/g, ' ').trim();
      if (/\p{L}/u.test(t) && data.confidence > best[1]) best = [t, Math.round(data.confidence)];
      if (best[1] >= 60) break;
    }
    return best;
  },
  // Dönen: { rows: [{ en, tr, w, sure, pic }], lost, kind: 'tablo' | 'metin' }
  async read(file, step, alive) {
    step('Fotoğraf hazırlanıyor', 0);
    let c = await this.image(file);
    if (!alive()) return null;
    step('Okuyucu hazırlanıyor', .03);
    // Okuyucu açılırken fotoğraftaki tablo aranır
    const ready = this.reader('eng'); ready.catch(() => {});
    let { c: page, seen } = await this.settle(c, file); c = page;
    if (seen.tables.length) this.reader('tur').catch(() => {});
    const eng = await ready;
    if (!alive()) return null;
    // Tablonun örnek hücrelerinde tanıdık sözcük çıkıyorsa sayfa düzdür; yoksa yönüne ayrıca bakılır
    if (!await this.probe(seen.tables, alive)) {
      if (!alive()) return null;
      const t = await this.upright(c, eng);
      if (!alive()) return null;
      if (t !== c) ({ c, seen } = await this.settle(t));
    }
    if (!alive()) return null;
    const pairs = await this.columns(seen.tables, alive);
    const pic = (b) => {   // emin olunmayan satırda fotoğraftaki hâli gösterilir
      const x = Math.max(0, b[0]), y = Math.max(0, b[1]), w = Math.min(c.width, b[2]) - x, h = Math.min(c.height, b[3]) - y, k = Math.min(1, 640 / w), o = document.createElement('canvas');
      o.width = Math.max(1, Math.round(w * k)); o.height = Math.max(1, Math.round(h * k));
      const g = o.getContext('2d', { willReadFrequently: true });
      g.drawImage(c, x, y, w, h, 0, 0, o.width, o.height);
      // Sütunların arasındaki boşluk kısaltılır: kesit karta sığarken yazısı okunacak boyda kalsın
      const W = o.width, H = o.height, p = g.getImageData(0, 0, W, H).data, keep = [], gap = Math.max(6, Math.round(H * .6));
      for (let i = 0, run = 0; i < W; i++) {
        let lo = 255, hi = 0;
        for (let j = Math.round(H * .15); j < H * .85; j++) { const v = p[(j * W + i) * 4 + 1]; if (v < lo) lo = v; if (v > hi) hi = v; }
        run = hi - lo < 45 ? run + 1 : 0;
        if (run <= gap) keep.push(i);
      }
      if (keep.length < W && keep.length > H) {
        const n = document.createElement('canvas'), q = n.getContext('2d'); n.width = keep.length; n.height = H;
        for (let a = 0; a < keep.length;) { let e = a + 1; while (e < keep.length && keep[e] === keep[e - 1] + 1) e++; q.drawImage(o, keep[a], 0, e - a, H, a, 0, e - a, H); a = e; }
        return n.toDataURL('image/jpeg', .8);
      }
      return o.toDataURL('image/jpeg', .8);
    };
    if (!alive()) return null;
    const rows = [], jobs = pairs.flatMap(p => p.rows);
    if (jobs.length) {
      let n = 0; const tick = () => step('Kelimeler okunuyor', .1 + .9 * ++n / (jobs.length * 2));
      await Promise.all([
        this.each('eng', jobs, alive, async (w, r) => { r.en = r.e.read || await this.cell(w, r.e.img); tick(); }),
        pairs.some(p => p.tr) ? this.each('tur', jobs, alive, async (w, r) => { r.tr = r.t ? await this.cell(w, r.t.img) : ['', 0]; tick(); }) : jobs.forEach(r => { r.tr = ['', 0]; tick(); })]);
      if (!alive()) return null;
      jobs.forEach(r => {
        const guess = r.e.cell.guess && (!r.t || r.t.cell.guess);
        if (!r.en[0] && !r.tr[0] || guess && (!r.en[0] || !r.tr[0])) return;                       // boş satır ya da tablonun arasındaki başlık
        const list = rowWords(r.en[0], r.tr[0], r.en[1], r.tr[1]);
        if (!list.some(x => x.w) && (Book.lang(r.en[0]) < 0 || /^(english|t[uü]rk[cç]e|words?|kelime(ler)?|meanings?|anlam[iı]?|[iıİ]ngilizce(si)?)$/i.test(fixEn(r.en[0])))) return;   // sütun başlığı
        const a = r.e.cell, b = r.t ? r.t.cell : a, box = [Math.min(a.x, b.x), Math.min(a.y, b.y) - 4, Math.max(a.x + a.w, b.x + b.w), Math.max(a.y + a.h, b.y + b.h) + 4];
        list.forEach(x => rows.push({ ...x, pic: x.sure ? '' : pic(box) }));
      });
      if (rows.length) return { rows, lost: [], kind: 'tablo' };
    }
    // Tablo yok: sayfadaki İngilizce metin
    step('Metin okunuyor', .15);
    if (!seen.page) seen = await this.look(c, true);
    const data = await this.whole(eng, c, seen);
    if (!alive()) return null;
    let para = 0;
    const lines = (data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => { para++; return p.lines.map(l => ({ para, words: l.words.map(w => ({ t: w.text, c: w.confidence, box: [w.bbox.x0, w.bbox.y0, w.bbox.x1, w.bbox.y1] })) })); }));
    // Çizgisiz iki sütunlu liste ya da "kelime - anlam" satırları: Türkçesi de alınır
    const list = this.pairs(lines);
    if (list.length) {
      const page = this.paint({ w: c.width, h: c.height, d: seen.page }), got = []; let n = 0;
      await this.each('tur', list.map((l, i) => ({ l, i })), alive, async (w, { l, i }) => {
        const cut = document.createElement('canvas'), b = [l.tr[0] - 14, l.tr[1] - 10, l.tr[2] + 14, l.tr[3] + 10];
        cut.width = b[2] - b[0]; cut.height = b[3] - b[1];
        const x = cut.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cut.width, cut.height); x.drawImage(page, b[0], b[1], cut.width, cut.height, 0, 0, cut.width, cut.height);
        const m = await this.cell(w, cut);
        if (!alive()) return;
        step('Kelimeler okunuyor', .4 + .6 * ++n / list.length);
        if (Book.lang(l.en) < 0 && !Book.find(fixEn(l.en))) return;
        got[i] = []; rowWords(l.en, m[0], l.c, m[1]).forEach(x => got[i].push({ ...x, pic: x.sure || Math.abs(data.rotateRadians || 0) > .002 ? '' : pic([l.box[0] - 10, l.box[1] - 8, l.box[2] + 10, l.box[3] + 8]) }));
      });
      if (!alive()) return null;
      const out = got.flat();
      if (out.length) return { rows: out, lost: [], kind: 'liste' };
    }
    const r = textWords(lines);
    return { rows: r.words.map(x => ({ ...x, pic: x.sure || Math.abs(data.rotateRadians || 0) > .002 ? '' : pic([x.box[0] - 60, x.box[1] - 12, x.box[2] + 60, x.box[3] + 12]) })), lost: r.lost, kind: 'metin' };
  },
  // Sayfanın tamamı
  async whole(eng, c, seen) {
    if (eng.mode !== '3') { await eng.setParameters({ tessedit_pageseg_mode: '3' }); eng.mode = '3'; }
    return (await eng.recognize(this.paint({ w: c.width, h: c.height, d: seen.page }), { rotateAuto: true }, { blocks: true, text: true })).data;
  },
  // Satırların çoğu "İngilizce | Türkçe" ise o çiftler: [{ en, c, tr: kutu, box }]
  pairs(lines) {
    const box = (w) => [Math.min(...w.map(x => x.box[0])), Math.min(...w.map(x => x.box[1])), Math.max(...w.map(x => x.box[2])), Math.max(...w.map(x => x.box[3]))], text = (w) => w.map(x => x.t).join(' '), out = [];
    let full = 0;
    // Okuyucu sütunları ayrı bölüm sayabilir: aynı hizadaki parçalar tek satır yapılır
    const rows = [];
    lines.flatMap(l => (l.words.length ? [{ words: l.words, b: box(l.words) }] : [])).sort((a, b) => a.b[1] + a.b[3] - b.b[1] - b.b[3]).forEach(l => {
      const o = rows.find(r => { const y = (l.b[1] + l.b[3]) / 2, h = Math.min(l.b[3] - l.b[1], r.b[3] - r.b[1]); return Math.abs(y - (r.b[1] + r.b[3]) / 2) < h * .5 && (l.b[0] > r.b[2] || l.b[2] < r.b[0]); });
      if (o) { o.words = [...o.words, ...l.words].sort((a, b) => a.box[0] - b.box[0]); o.b = box(o.words); } else rows.push(l);
    });
    rows.forEach(l => {
      const w = l.words.filter(x => /[\p{L}\-–—=:]/u.test(x.t)), h = median(w.map(x => x.box[3] - x.box[1])), seg = [[]];
      w.forEach((x, i) => {
        if (/^[-–—=:]+$/.test(x.t)) { seg.push([]); return; }
        if (i && x.box[0] - w[i - 1].box[2] > h * 1.5) seg.push([]);
        seg[seg.length - 1].push(x);
        if (/\p{L}[:=]$/u.test(x.t)) { x.t = x.t.slice(0, -1); seg.push([]); }
      });
      const s = seg.filter(x => x.length);
      if (!s.length) return;
      full++;
      for (let i = 0; i + 1 < s.length; i++) {
        const [a, b] = [s[i], s[i + 1]], en = (y) => y.length <= 5 && (!!Book.find(fixEn(text(y))) || Book.lang(text(y)) > 0), tr = (y) => !en(y) || Book.lang(text(y)) < 0;
        const e = en(a) && tr(b) ? a : en(b) && tr(a) ? b : null;
        if (!e) continue;
        const o = e === a ? b : a;
        out.push({ en: text(e), c: Math.min(...e.map(x => x.c)), tr: box(o), box: box([...a, ...b]) });
        i++;
      }
    });
    return out.length >= 3 && out.length >= full * .55 ? out : [];
  },
  // Hangi sütun İngilizce, hangisi Türkçe: birkaç hücresi okunup bakılır; sütunun yeri önemli değildir
  async columns(tables, alive) {
    const out = [], six = (t, k) => { const full = t.rows.map(r => r[k]).filter(c => c && c.img); return { full, pick: full.filter((_, i) => i % Math.max(1, Math.floor(full.length / 6)) === 0).slice(0, 7) }; };
    const all = tables.flatMap(t => Array.from({ length: t.cols }, (_, k) => six(t, k).pick)).flat();
    await this.each('eng', all, alive, async (w, c) => { c.read = c.read || await this.cell(w, c.img); });
    if (!alive()) return out;
    for (const t of tables) {
      const kind = [];
      for (let k = 0; k < t.cols; k++) {
        const { full, pick } = six(t, k);
        let e = 0, r = 0, n = 0;
        for (const c of pick) { const x = c.read[0], l = rowWords(x, '')[0].w ? 1.2 : Book.lang(x); n += x.split(' ').length; if (l > 0) e += l; else if (l < 0) r++; }
        kind[k] = !pick.length ? '' : n / pick.length > 7 ? 'uzun' : e > r && e >= pick.length * .4 ? 'en' : r ? 'tr' : '';
        if (kind[k] !== 'en') full.forEach(c => { c.read = null; });
      }
      const used = new Set();
      kind.forEach((v, k) => {
        if (v !== 'en') return;
        const m = [k + 1, k - 1, k + 2, k - 2].find(j => kind[j] === 'tr' && !used.has(j));
        if (m !== undefined) used.add(m);
        out.push({ tr: m !== undefined, rows: t.rows.map(r => ({ e: r[k], t: m !== undefined ? r[m] : null })) });
      });
    }
    // Karşısında Türkçesi olan sütun varken ötekiler (örnek cümle, konu) alınmaz
    return out.some(p => p.tr) ? out.filter(p => p.tr) : out;
  }
};

// ---------------------------------------------------------------------------------------------- Listeler
const Lists = {
  all() { return Object.keys(Store.items).filter(k => /^s:foto:./.test(k) && Store.items[k].v && Store.items[k].v.w).map(k => ({ id: k.slice(7), ...Store.items[k].v })).sort((a, b) => (a.id < b.id ? 1 : -1)); },
  get(id) { const v = Store.get('s:foto:' + id); return v && v.w ? { id, ...v } : null; },
  save(id, n, w, t = T.today()) { Store.set('s:foto:' + id, { n, t, w }); Store.push(); },
  drop(id) { Store.set('s:foto:' + id, 0); Store.push(); },
  // Seçilen listelerin kelimeleri, çekildikleri sırayla. Aynı kelime bir kez yazılır, yalnızca birinde olan farklı anlam da kalır: { w, same }
  join(ids) {
    const by = new Map(); let same = 0;
    [...ids].sort().map(id => this.get(id)).filter(Boolean).forEach(l => l.w.forEach(([en, tr = '', own]) => {
      const k = low(en), o = by.get(k);
      if (!o) { by.set(k, own ? [en, tr, 1] : [en, tr]); return; }
      same++;
      if (o[2] && !own) { by.set(k, [en, extras(Book.exact(en) || { tr: '' }, [o[1], tr].filter(Boolean).join('; '), true)]); return; }
      const add = String(tr).split(/\s*;\s*/).filter(m => m && [...quizMeanings(m)].some(x => !quizMeanings(o[1]).has(x)));
      if (add.length) o[1] = [o[1], ...add].filter(Boolean).join('; ');
    }));
    return { w: [...by.values()], same };
  },
  // Oyunlara giden kelimeler. Sözlük'teki kelime kendi anlamıyla gelir, hocanın farklı anlamı sonuna eklenir (Sözlük değişmez).
  // Henüz çalışılmamış kelimeye geçici kimlik verilir: ne bilmek ne bilememek günlük planı değiştirir.
  words(list) {
    Book.open();
    return uniqueWords(list.w.map(([en, tr, own]) => {
      const w = own ? null : Book.exact(en);
      if (!w) return own || tr ? { id: 'foto:' + low(en), en, tr, ydsLevel: 2, wrongCount: 0, foto: true } : null;
      const free = T.isFree(w), extra = extras(w, tr, true);
      if (!free && !extra) return w;
      const c = Object.create(w), put = (k, value) => Object.defineProperty(c, k, { value, enumerable: true, writable: true });   // listedeki kelimeye dokunulmaz
      if (free) { put('id', 'foto:' + low(en)); put('wrongCount', 0); }
      if (extra) put('tr', `${w.tr}; ${extra}`);
      return c;
    }).filter(Boolean));
  }
};
const TOO_LONG = 11000;   // sunucudaki tek kayıt sınırının altında

class FotoPage extends YolPage {
  static asked = {};
  static draft = null;      // yarım kalan kontrol: sayfa kapansa da oturum boyunca durur
  static kept = [];         // kaydedilmeden yenisine geçilen listeler: silinmez, ilk sayfada durur
  static hold() { if (FotoPage.draft) FotoPage.kept.unshift(FotoPage.draft); FotoPage.draft = null; }
  open({ list = '' }) { Book.open(); if (FotoPage.draft && FotoPage.draft.uid !== Store.uid) FotoPage.draft = null; FotoPage.kept = FotoPage.kept.filter(d => d.uid === Store.uid); if (list && Lists.get(list)) this.list(list); else this.home(); this.sync(); }
  // Öteki cihazda değişen listeler alınır: sayfa açılınca ve uygulamaya dönünce, en çok dakikada bir. Açık olan liste değiştiyse yeniden çizilir
  async sync() {
    if (Date.now() - Store.pullAt < 60000) return;
    const at = (id) => (Store.items['s:foto:' + id] || {}).at, all = () => Lists.all().map(l => l.id + at(l.id)).join(), old = all(), id = this.step === 'list' && this.now.id, was = id && at(id);
    await (this.getting = Store.pull().finally(() => { this.getting = null; }));
    if (currentGameInstance !== this || all() === old) return;
    if (this.step === 'home' && !this.naming) this.home();
    else if (id && this.step === 'list' && this.now.id === id && at(id) !== was) this.list(id);
  }
  // Yazmadan önce hesaptaki son hâli alınır (bağlantı yavaşsa en çok 2,5 sn): eski kalmış cihaz listenin yeni hâlini ezmesin
  async latest() { if (this.getting || Date.now() - Store.pullAt > 3000) await Promise.race([this.getting || Store.pull(), new Promise(ok => setTimeout(ok, 2500))]); }
  leave() { if (!this.onBack()) closeGame(); }
  onBack() {
    if (this.step === 'home') { if (!this.naming) return false; this.home(); return true; }
    if (this.step === 'read') { this.job = 0; Reader.stop(); }
    if (this.step === 'check' && this.edit) { this.edit = null; this.draw(); return true; }
    if (this.step === 'check' && FotoPage.draft && FotoPage.draft.id) { const id = FotoPage.draft.id; FotoPage.draft = null; this.list(id); return true; }
    this.home();
    return true;
  }
  destroy() { this.job = 0; Reader.stop(); if (Store.foreign) Store.pullAt = 0; }   // öteki cihazda çalışılmış: bölüm çizilirken ilerleme de alınır

  home(naming = '') {
    this.step = 'home'; this.naming = naming;
    const all = Lists.all();
    FotoPage.hold();
    const wait = FotoPage.kept;
    this.show({ title: 'Fotoğraftan kelimeler', body: `<p>Tablo ya da İngilizce metin olabilir. Yazılar net ve düz dursun.</p>
      <p class="soluk">Fotoğraf telefonunuzdan çıkmaz.</p>
      ${wait.length ? `<h2>${wait.length > 1 ? 'Yarım kalan listeler' : 'Yarım kalan liste'}</h2>${wait.map((d, i) => this.item('draft', esc(d.name.trim() || 'Fotoğraf'), `${num(d.rows.filter(r => !r.gone && r.on && r.en).length)} kelime. Kontrol edip kaydedin.`, i)).join('')}` : ''}
      ${all.length ? `<h2>Listelerim</h2>${all.map(l => (l.id === naming ? this.nameForm(l) : `<div class="ft-liste">${this.item('list', esc(l.n), `${num(l.w.length)} kelime`, l.id)}<button type="button" class="ft-kalem" data-do="name" data-id="${esc(l.id)}" aria-label="${esc(l.n)}, adını değiştir"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M14.5 6l3.5 3.5"/></svg></button></div>`)).join('')}${all.length > 1 && !naming ? `<div class="ft-son">${this.link('merge', 'Listeleri birleştir')}</div>` : ''}` : ''}
      <input type="file" id="ft-cam" accept="image/*" capture="environment" hidden><input type="file" id="ft-pick" accept="image/*" multiple hidden>`,
      foot: this.main('cam', 'Fotoğraf çek') + this.link('pick', 'Galeriden seç') });
    ['ft-cam', 'ft-pick'].forEach(id => $(id)?.addEventListener('change', (e) => { const f = [...e.target.files].slice(0, 10); e.target.value = ''; if (f.length) this.read(f); }));
  }
  // Birleştirme: listeler seçilir, ortak kelimeler bir kez yazılır; eski listeler durur
  merging() {
    this.step = 'merge'; this.picked = new Set(); this.typed = false;
    this.show({ title: 'Listeleri birleştirin', cls: 'uzun', body: `<p>Birleştireceğiniz listelere dokunun.</p>
      <div role="group" aria-label="Listeler">${Lists.all().map(l => `<button type="button" role="checkbox" class="ys-kutu" data-do="join" data-tap-fast data-id="${esc(l.id)}" aria-checked="false"><b>${esc(l.n)}</b><span>${num(l.w.length)} kelime</span></button>`).join('')}</div>
      <label class="ft-ad" for="ft-name">Yeni listenin adı</label><input type="text" class="ys-ara" id="ft-name" maxlength="60" autocomplete="off" enterkeyhint="done">
      <p id="ft-ozet" aria-live="polite"></p><p class="soluk">Eski listeleriniz silinmez.</p>`, foot: this.main('merged', 'En az iki liste seçin') });
    $('ft-name')?.addEventListener('input', () => { this.typed = true; });
    this.sum();
  }
  sum() {
    this.picked.forEach(id => { if (!Lists.get(id)) this.picked.delete(id); });   // öteki cihazda silinmiş olabilir
    const n = this.picked.size, r = this.joined = Lists.join(this.picked), long = r.w.length > MAX || JSON.stringify(r.w).length > TOO_LONG, b = this.root.querySelector('[data-do="merged"]'), i = $('ft-name');
    this.root.querySelectorAll('[data-do="join"]').forEach(x => x.setAttribute('aria-checked', this.picked.has(x.dataset.id)));
    if (i && !this.typed) i.value = [...this.picked].sort().map(id => Lists.get(id).n).join(' + ').slice(0, 60);
    b.disabled = n < 2 || long;
    b.textContent = n < 2 ? 'En az iki liste seçin' : long ? 'Liste çok uzun' : `${num(n)} listeyi birleştir`;
    $('ft-ozet').textContent = n < 2 ? '' : long ? `Bir listede en çok ${MAX} kelime olur. Daha az liste seçin.` : `Yeni liste ${num(r.w.length)} kelime olur.${r.same ? ` Ortak ${num(r.same)} kelime bir kez yazılır.` : ''}`;
  }
  nameForm(l) { return `<form class="ft-duzelt" id="ft-adform"><label class="ft-ad" for="ft-name">Listenin adı</label><input type="text" class="ys-ara" id="ft-name" maxlength="60" autocomplete="off" enterkeyhint="done" value="${esc(l.n)}"><div><button type="submit" class="ft-ekle">Kaydet</button>${this.link('home', 'Vazgeç')}</div></form>`; }
  // Kutu boş bırakılırsa eski ad kalır
  rename(id) {
    this.home(id);
    const f = $('ft-adform'), i = $('ft-name'), l = Lists.get(id);
    if (!f || !l) return;
    TapGuard.arm(f);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const n = i.value.replace(/\s+/g, ' ').trim();
      if (this.saving) return;
      if (n && n !== l.n) {
        this.saving = true; await this.latest(); this.saving = false;
        if (currentGameInstance !== this || this.naming !== id) return;   // beklerken vazgeçildi
        const now = Lists.get(id);
        if (now) { Lists.save(id, n, now.w, now.t); showToast('Ad değiştirildi.', 'success'); } else showToast('Bu liste öteki cihazda silinmiş.', 'info');
      }
      this.home();
    });
    i.focus(); i.select(); f.scrollIntoView({ block: 'nearest' });
  }
  item(act, t, s, id = '') { return `<button type="button" class="hs-item" data-do="${act}" data-id="${esc(id)}"><span class="hs-t"><b>${t}</b><small>${s}</small></span></button>`; }

  async read(files) {
    const job = this.job = Date.now() + Math.random(), alive = () => this.job === job;
    this.step = 'read';
    this.show({ title: 'Fotoğraf okunuyor', body: '<p id="ft-step">Fotoğraf hazırlanıyor</p><div class="yds-bar" aria-hidden="true"><b id="ft-bar" style="width:0"></b></div><p class="soluk" id="ft-ilk"></p>', foot: this.link('stop', 'Vazgeç') });
    // Okuyucu bu telefonda yoksa söylenir; indiyse "iner" yazmaz
    if (window.caches) caches.match(DIR + 'eng.traineddata.gz').then(x => { const e = $('ft-ilk'); if (e && !x) e.textContent = 'Okuyucu bu telefona bir kez iner. Sonraki fotoğraflarda beklemezsiniz.'; }, () => {});
    const rows = [], lost = new Set(); let bad = '';
    for (let i = 0; i < files.length; i++) {
      try {
        const r = await Reader.read(files[i], (t, p) => { if (!alive() || !$('ft-step')) return; const s = files.length > 1 ? `${i + 1}. fotoğraf: ${t.toLocaleLowerCase('tr')}` : t; if ($('ft-step').textContent !== s) $('ft-step').textContent = s; $('ft-bar').style.width = `${(i + p) / files.length * 100}%`; }, alive);
        if (!alive()) return;
        rows.push(...r.rows); r.lost.forEach(x => lost.add(x)); this.kind = r.kind;
      } catch (e) { console.warn('Fotoğraf okunamadı:', e); if (!alive()) return; bad = e.message === 'resim' ? 'resim' : 'ag'; }
    }
    Reader.stop();
    if (!alive()) return;
    if (!rows.length) return this.fail(bad);
    FotoPage.hold();
    FotoPage.draft = { uid: Store.uid, id: '', name: this.freeName(), rows: this.merge(rows), lost: [...lost], part: bad ? files.length : 0 };
    this.check();
  }
  freeName() { const n = `Fotoğraf, ${new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}`, has = new Set([...Lists.all().map(l => l.n), ...FotoPage.kept.map(d => d.name)]); let i = 1; while (has.has(i > 1 ? `${n} (${i})` : n)) i++; return i > 1 ? `${n} (${i})` : n; }
  fail(bad) {
    this.step = 'fail';
    this.show({ title: bad === 'ag' ? 'Okuyucu açılamadı' : 'Kelime bulunamadı', body: `<p>${bad === 'ag' ? 'İlk kullanımda okuyucunun inmesi için internet gerekir. Bağlantınızı kontrol edip yeniden deneyin.' : bad === 'resim' ? 'Bu dosya açılamadı. Başka bir fotoğraf seçin.' : 'Yazılar bulanık ya da çok küçük olabilir. Sayfaya biraz yaklaşıp, düz tutarak yeniden çekin.'}</p>`, foot: this.main('home', 'Yeniden dene') });
  }
  // Aynı kelime iki kez geçtiyse tek satır; anlamları birleşir
  merge(rows) {
    const by = new Map(), out = [];
    rows.forEach(r => {
      const k = r.en ? low(r.en) : '', o = k && by.get(k);
      if (!o) { if (k) by.set(k, r); out.push(r); return; }
      if (r.sure) o.sure = true;
      if (r.tr && !(o.tr && [...quizMeanings(r.tr)].every(m => quizMeanings(o.tr).has(m)))) o.tr = o.tr ? `${o.tr}; ${r.tr}` : r.tr;
    });
    return out.map(r => ({ ...r, on: !!r.en }));
  }

  // ------------------------------------------------------------------------------------------ Kontrol
  check() {
    const d = FotoPage.draft;
    this.step = 'check'; this.edit = null; this.sure = false;
    this.show({ title: d.id ? 'Listeyi düzenleyin' : 'Kontrol edin', cls: 'uzun', body: `<label class="ft-ad" for="ft-name">Listenin adı</label><input type="text" class="ys-ara" id="ft-name" maxlength="60" autocomplete="off" value="${esc(d.name)}"><div id="ft-list"></div>
      <h2>Eksik kelime var mı?</h2><form id="ft-add" class="ft-form"><input type="text" class="ys-ara" id="ft-en" placeholder="İngilizcesi" aria-label="Eklenecek kelimenin İngilizcesi" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="80"><input type="text" class="ys-ara" id="ft-tr" placeholder="Türkçesi (Sözlük'te yoksa)" aria-label="Eklenecek kelimenin Türkçesi" autocomplete="off" maxlength="200"><button type="submit" class="ft-ekle">Ekle</button></form><p id="ft-lost" class="soluk"></p>${d.id ? '' : `<div class="ft-son">${this.link('toss', 'Kaydetmeden sil')}</div>`}`,
      foot: this.main('save', 'Listeyi kaydet') });
    const box = $('ft-list');
    if (!box) return;
    $('ft-name').addEventListener('input', (e) => { d.name = e.target.value; });
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-ft]'); if (b) this.row(b.dataset.ft, Number(b.dataset.no)); });
    box.addEventListener('submit', (e) => { e.preventDefault(); this.keep(); });
    $('ft-add').addEventListener('submit', (e) => { e.preventDefault(); this.addWord(); });
    $('ft-lost').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $('ft-en').value = b.textContent; $('ft-tr').focus(); });
    $('ft-lost').innerHTML = d.lost && d.lost.length ? `Sözlük'te bulunamayanlar: ${d.lost.map(t => `<button type="button" lang="en">${esc(t)}</button>`).join(' ')}` : '';
    this.draw();
  }
  meaning(r) { const x = r.w && r.clear !== false && extras(r.w, r.tr, r.typed); return r.w ? (x ? `${r.w.tr}; ${x}` : r.w.tr) : r.tr; }
  rowHtml(r, i) {
    if (this.edit === i) return `<form class="ft-duzelt">${r.pic ? `<img src="${r.pic}" alt="Fotoğraftaki satır">` : ''}<input type="text" class="ys-ara" id="ft-e" value="${esc(r.en)}" lang="en" placeholder="İngilizcesi" aria-label="İngilizcesi" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="80"><input type="text" class="ys-ara" id="ft-t" value="${esc(r.tr)}" placeholder="Türkçesi" aria-label="Türkçesi" autocomplete="off" maxlength="200"><div><button type="submit" class="ft-ekle">Tamam</button><button type="button" class="wk-link" data-ft="cancel" data-no="${i}">Vazgeç</button></div></form>`;
    const t = r.on ? 'Çıkar' : 'Ekle', ask = !r.sure && r.on !== false || !r.en;
    return `<div class="ys-kolay ft-sat${ask ? ' sor' : ''}${r.on || ask ? '' : ' yok'}">${r.pic ? `<img src="${r.pic}" alt="">` : ''}<button type="button" class="ft-yazi" data-ft="edit" data-no="${i}" aria-label="${esc(r.en || 'Okunamayan satır')}, düzelt"><b lang="en">${esc(r.en) || 'Okunamadı'}</b><span>${trHtml(this.meaning(r))}</span></button><div class="ft-dug">${ask && r.en ? `<button type="button" data-ft="ok" data-no="${i}" aria-label="${esc(r.en)}: doğru">Doğru</button>` : ''}<button type="button" data-ft="flip" data-no="${i}" aria-label="${esc(r.en || 'Okunamayan satır')}: ${r.en ? t : 'Sil'}">${r.en ? t : 'Sil'}</button></div></div>`;
  }
  draw() {
    const d = FotoPage.draft, box = $('ft-list');
    if (!box) return;
    const at = (f) => d.rows.map((r, i) => [r, i]).filter(([r]) => !r.gone && f(r)), html = (l) => l.map(([r, i]) => this.rowHtml(r, i)).join('');
    const ask = at(r => !r.en || !r.sure && r.on), good = at(r => r.en && r.sure), off = at(r => r.en && !r.sure && !r.on);
    const n = at(r => r.en && r.on).length;
    box.innerHTML = `${ask.length ? `<h2>Emin olamadıklarım</h2><p class="soluk">Fotoğraftaki hâline bakın. Doğruysa "Doğru"ya, değilse yazıya dokunup düzeltin.</p>${html(ask)}` : ''}
      ${good.length ? `<h2>${ask.length ? 'Okunanlar' : 'Kelimeler'}</h2><p class="soluk">Yanlış olan varsa yazıya dokunup düzeltin.</p>${html(good)}` : ''}${off.length ? html(off) : ''}`;
    const save = this.root.querySelector('[data-do="save"]');
    if (save) { save.disabled = !n; save.textContent = n ? `${num(n)} kelimeyi kaydet` : 'Kelime seçin'; }
    if (this.edit !== null && this.edit !== undefined) { const e = $('ft-e'); if (e) { e.focus(); e.scrollIntoView({ block: 'center' }); } }
  }
  row(act, i) {
    const r = FotoPage.draft.rows[i];
    if (act === 'edit') this.edit = i;
    else if (act === 'cancel') this.edit = null;
    else if (act === 'ok') { r.sure = true; r.clear = true; r.on = true; }
    else if (!r.en) r.gone = true;
    else r.on = !r.on;
    this.draw();
    if (act !== 'edit') $('ft-list').querySelector(`[data-no="${i}"][data-ft="${act === 'cancel' ? 'edit' : 'flip'}"]`)?.focus({ preventScroll: true });
  }
  keep() {
    const d = FotoPage.draft, r = d.rows[this.edit], en = $('ft-e').value.trim().replace(/\s+/g, ' '), tr = $('ft-t').value.trim().replace(/\s+/g, ' '), w = en ? Book.exact(en) || Book.find(en) : null;
    if (!en) return showToast('İngilizcesini yazın.', 'info');
    if (!w && !tr) return showToast('Bu kelime Sözlük\'te yok. Türkçesini de yazın.', 'info');
    const i = this.edit;
    Object.assign(r, { en: w ? w.en : en, tr, w, sure: true, clear: true, on: true, typed: true });
    d.rows.forEach((x, k) => { if (k !== i && x.en && low(x.en) === low(r.en)) x.gone = true; });   // düzeltince ikinci kez yazılmış olmasın
    this.edit = null; this.draw();
    $('ft-list').querySelector(`[data-no="${i}"]`)?.focus({ preventScroll: true });
  }
  addWord() {
    const d = FotoPage.draft, en = $('ft-en').value.trim().replace(/\s+/g, ' '), tr = $('ft-tr').value.trim().replace(/\s+/g, ' '), w = en ? Book.exact(en) || Book.find(en) : null;
    if (!en) return showToast('İngilizcesini yazın.', 'info');
    if (!w && !tr) { $('ft-tr').focus(); return showToast('Bu kelime Sözlük\'te yok. Türkçesini de yazın.', 'info'); }
    const k = low(w ? w.en : en), old = d.rows.find(r => !r.gone && low(r.en) === k);
    if (old) { old.on = true; old.sure = true; } else d.rows.push({ en: w ? w.en : en, tr, w, sure: true, clear: true, on: true, typed: true });
    $('ft-en').value = $('ft-tr').value = ''; $('ft-en').focus();
    this.draw();
    showToast(`${w ? w.en : en}: ${old ? 'zaten listede' : 'eklendi'}.`, 'success');
  }
  async save() {
    const d = FotoPage.draft;
    if (this.saving) return;
    if (d.id) {
      this.saving = true; await this.latest(); this.saving = false;
      if (FotoPage.draft !== d) return;   // beklerken geri dönüldü
    }
    const rows = d.rows.filter(r => !r.gone && r.on && r.en), w = rows.map(r => (r.w ? [r.w.en, r.clear === false ? '' : extras(r.w, r.tr, r.typed)] : [r.en, r.tr, 1])).filter(x => !x[2] || x[1]), left = rows.length - w.length;
    if (left) return showToast(`${num(left)} kelimenin Türkçesi yok. Yazıya dokunup ekleyin ya da listeden çıkarın.`, 'info');
    if (!w.length) return;
    if (w.length > MAX || JSON.stringify(w).length > TOO_LONG) return showToast('Liste çok uzun. Bir kısmını çıkarıp kaydedin, kalanı için yeni liste açın.', 'info');
    let id = d.id || Date.now().toString(36), name = d.name.trim() || 'Fotoğraf';
    if (d.id) {
      // Düzenlerken öteki cihazda değişen ya da silinen listenin üstüne yazılmaz: bu hâli ayrı liste olur
      if ((Store.items['s:foto:' + id] || {}).at !== d.at) { id = Date.now().toString(36); if (Lists.all().some(l => l.n === name)) name = `${name.slice(0, 50)} (düzenlenen)`; showToast('Liste öteki cihazda değişmiş. Sizinki ayrı liste olarak kaydedildi.', 'info'); }
    }
    Lists.save(id, name, w);
    FotoPage.draft = null;
    this.list(id);
  }

  // ------------------------------------------------------------------------------------------ Liste ve oyunlar
  list(id) {
    const l = this.now = Lists.get(id);
    if (!l) return this.home();
    this.step = 'list'; this.sure = false;
    const words = this.words = Lists.words(l), n = words.length;
    this.show({ title: esc(l.n), cls: 'uzun', body: `<p>${num(n)} kelime. Bir oyuna dokunun; listenin bütün kelimeleri sorulur.</p>
      <div class="raf bes">${T.GAMES.map(([g, name, , min, ad]) => `<button type="button" data-do="play" data-id="${g}" aria-label="${name}" ${n < min ? 'disabled' : ''}>${Art.game(g)}<b>${ad}</b></button>`).join('')}</div>
      ${n < 6 ? '<p class="soluk">Şıklar, Boşluk ve İnfilak için en az 4, Ağaç için en az 6 kelime gerekiyor.</p>' : ''}
      <h2>Kelimeler</h2>${words.map(w => `<div class="ys-kolay"><div><b lang="en">${esc(w.en)}</b><span>${trHtml(w.tr)}</span></div></div>`).join('')}
      <div class="ft-son">${this.link('edit', 'Listeyi düzenle')}${this.link('drop', 'Listeyi sil')}</div>`, foot: this.main('play', 'Kartlara bak') });
  }
  play(g) {
    const words = shuffleArray([...this.words]), id = this.now.id, scope = T.scope(words, true), k = `${id}|${g}`;
    // Önce bu oyunda daha sorulmamış kelimeler. Ağaç ve İnfilak bir oturuşta bitmez: kapatılıp açılınca kaldığı yerden sürer
    Object.assign(scope, { rank: () => 0, whole: true });
    if (g === 'matching' || g === 'time-attack') scope.asked = FotoPage.asked[k] = FotoPage.asked[k] || new Set();
    closeGame();
    setTimeout(() => { if (currentGameInstance) return; launchGame(g === 'flashcards' ? 'yds-kart' : g, { words, look: 'foto', scope }); T.backToFoto(id); }, 0);
  }
  act(a, b) {
    if (a === 'cam') $('ft-cam').click();
    else if (a === 'pick') $('ft-pick').click();
    else if (a === 'home' || a === 'stop') { this.job = 0; Reader.stop(); this.home(); }
    else if (a === 'draft') { const d = FotoPage.kept.splice(Number(b.dataset.id), 1)[0]; if (!d) return this.home(); FotoPage.hold(); FotoPage.draft = d; this.check(); }
    else if (a === 'toss') {
      if (!this.sure) { this.sure = true; b.textContent = 'Silmek için yeniden dokunun'; TapGuard.arm(b); return; }
      FotoPage.draft = null; this.home();
    }
    else if (a === 'list') this.list(b.dataset.id);
    else if (a === 'name') this.rename(b.dataset.id);
    else if (a === 'merge') this.merging();
    else if (a === 'join') { const id = b.dataset.id; if (!this.picked.delete(id)) this.picked.add(id); this.sum(); }
    else if (a === 'merged') {
      const id = Date.now().toString(36), n = $('ft-name').value.replace(/\s+/g, ' ').trim() || 'Birleşik liste';
      Lists.save(id, n, this.joined.w); showToast('Listeler birleşti.', 'success'); this.list(id);
    }
    else if (a === 'save') this.save();
    else if (a === 'play') this.play(b.dataset.id || 'flashcards');
    else if (a === 'edit') {
      const l = Lists.get(this.now.id);   // sayfa çizildikten sonra öteki cihazdan yeni hâli gelmiş olabilir
      if (!l) return this.home();
      FotoPage.hold();
      FotoPage.draft = { uid: Store.uid, id: l.id, at: (Store.items['s:foto:' + l.id] || {}).at, name: l.n, lost: [], rows: l.w.map(([en, tr, own]) => ({ en, tr: tr || '', w: own ? null : Book.exact(en), sure: true, clear: true, on: true, typed: true })).filter(r => r.w || r.tr) };
      this.check();
    } else if (a === 'drop') {
      if (!this.sure) { this.sure = true; b.textContent = 'Silmek için yeniden dokunun'; TapGuard.arm(b); return; }
      Lists.drop(this.now.id); showToast('Liste silindi.', 'success'); this.home();
    }
  }
}
GAMES['yds-foto'] = FotoPage;
window.Foto = { Book, Lists, Reader, FotoPage, rowWords, textWords, bases, fixTr };
})();
