// Testler için uydurma sözlük. Gerçek sözlük telifli olduğundan repoya KONMAZ; buradaki Türkçe "anlamlar" anlamsız hecelerdir.
// İngilizce kelimeler sentences.json anahtarlarıdır (gerçek zorluk seviyeleri ve cümleleriyle eşleşsinler diye). Sonuç her çalıştırmada aynıdır.
const path = require('path');
const { levelOf } = require('../api/_levels');
// Yazımı yalnızca parantezle ayrılanlar ("serve (to)" / "serve to") sunucuda tek kelime sayılır; burada da bir kez bulunsun.
const flat = (w) => w.toLowerCase().replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
const seen = new Set();
const words = Object.keys(require(path.join(__dirname, '../sentences.json'))).filter(w => !seen.has(flat(w)) && seen.add(flat(w)));
let seed = 20261223;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
for (let i = words.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [words[i], words[j]] = [words[j], words[i]]; }

// Testlerin adıyla aradığı kelimeler her zaman "temel" bölümde olsun
const bank = require(path.join(__dirname, '../sentences.json'));
const FIRST = ['delay', 'escape', 'apart from', 'moderate', 'consequently', 'hamper', 'abandon', 'aim', 'aim (at)'];
for (const d of bank['apart from'].flatMap(s => s[2])) if (words.includes(d) && !FIRST.includes(d)) FIRST.push(d);
for (const w of FIRST) { const i = words.indexOf(w); if (i >= 0) words.splice(i, 1); }
words.unshift(...FIRST);
// Elle yazılmış birkaç kayıt: eş/zıt anlamlı ve parantezli yazım denetimleri için
const FIXED = {
  abandon: { tr: 'bırakmak', syn: ['discontinue', 'stop'], ant: ['pursue'] },
  discontinue: { tr: 'son vermek, durdurmak' },
  hamper: { tr: 'zorlaştırmak, köstek olmak', syn: ['impede'] },
  aim: { tr: 'erek, niyet' }, 'aim (at)': { tr: 'nişan almak' }
};

const C = 'b c ç d f g ğ h k l m n p r s ş t v y z'.split(' '), S = 'a e ı i o ö u ü'.split(' ');
const used = new Set();
const meaning = () => { for (;;) { let m = ''; for (let i = 0, n = 2 + Math.floor(rnd() * 3); i < n; i++) m += pick(C) + pick(S); if (rnd() < 0.4) m += pick(['mak', 'lık', 'cı'])  ; if (!used.has(m)) { used.add(m); return m; } } };

const CORE = 3379;
const single = words.filter(w => /^[a-z]+$/.test(w));
const entries = words.map((en, i) => {
  // Çoğu tek/iki anlamlı; %8'i uzun (metnin kesilmediğini ve sığdığını sınamak için)
  if (i === CORE) return { en, tr: Array.from({ length: 40 }, meaning).join(', '), syn: [], ant: [], core: false };  // 255 harften uzun
  const n = rnd() < 0.08 ? 5 : 1 + Math.floor(rnd() * 3);
  const tr = Array.from({ length: n }, meaning).join(pick([', ', ', ', '; ']));
  const others = (k) => Array.from({ length: k }, () => pick(single)).filter(x => x !== en);
  const syn = rnd() < 0.7 ? others(1 + Math.floor(rnd() * 4)) : [];
  const ant = rnd() < 0.15 ? others(1).filter(x => !syn.includes(x)) : [];
  return { en, tr, syn: [...new Set(syn)], ant, core: i < CORE, ...FIXED[en] };
});
module.exports = { format: 1, entries, levelOf };
