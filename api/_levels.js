/**
 * Kelime zorluk seviyesi (1..5) ve seviye içi sıra — TEK KAYNAK.
 *
 * _levels.json: elle gözden geçirilmiş seviyeler, kolaydan zora SIRALI. Liste repoya açık yazılmasın diye kelimenin kendisi değil
 * 32 bitlik özeti (FNV-1a, 7 karakter base36) durur. Veritabanına hiçbir şey YAZILMAZ; seviye okurken hesaplanır.
 * Öncelik: 1) yöneticinin panelden elle verdiği seviye (yds_level = 10 + seviye) 2) liste 3) edatsız kökün seviyesi
 * ("agree with" → "agree") 4) veritabanındaki eski otomatik seviye 5) basit tahmin.
 */
const DATA = require('./_levels.json');
// Seviye içi sıra (en kolaydan başlar): elle seçilmiş ilk kelimeler, sonra CEFR-J A1/A2, NGSL sıklığı ve sınavda geçme sayısı. Biçimi _levels.json ile aynıdır.
// NGSL 1.2 ve sınav listesi CC BY-SA 4.0'dır, _ease.json da öyle paylaşılır (kaynaklar: yds/OKU.md). Seviyeyi DEĞİŞTİRMEZ, yalnızca sırayı verir.
const EASE_DATA = require('./_ease.json');

const MANUAL = 10;           // yds_level 11..15 = yönetici elle seçti
const UNLISTED = 1e6;        // listede olmayan kelime kendi seviyesinin sonunda gelir
const PARTICLES = new Set('to from by in on for with as of about at against over between into upon and also related or up like that'.split(' '));

const wordKey = (s) => String(s || '').toLowerCase().replace(/[‘’´`]/g, "'").replace(/\(\s+/g, '(').split(/\s+/).filter(Boolean).join(' ');

function hash(text) {
  let h = 2166136261;
  for (const b of Buffer.from(text, 'utf8')) h = Math.imul(h ^ b, 16777619) >>> 0;
  return h.toString(36).padStart(7, '0');
}

const INDEX = new Map();
[1, 2, 3, 4, 5].forEach(level => {
  const s = DATA[level];
  for (let i = 0; i < s.length; i += 7) INDEX.set(s.slice(i, i + 7), { level, rank: INDEX.size });
});

const EASE = new Map();
[1, 2, 3, 4, 5].forEach(level => { const s = EASE_DATA[level]; for (let i = 0; i < s.length; i += 7) EASE.set(s.slice(i, i + 7), { level, rank: i / 7 }); });
const LATER = 1e5;           // sırası yalnızca eski listede olan kelime, yeni sıradakilerin ardından gelir

function guess(word, key) {
  const parts = key.replace(/[()]/g, '').split(/[ ,/]+/).filter(Boolean);
  while (parts.length > 1 && PARTICLES.has(parts[parts.length - 1])) parts.pop();
  const base = parts.join(' ');
  if (base !== key && INDEX.has(hash(base))) return INDEX.get(hash(base));
  if (parts.length > 1) return { level: 4, rank: UNLISTED };
  const y = Number(word.yds_level);
  // Eski otomatik seviye edatlı her kelimeye 5 verirdi ("talk about" = 5); onlarda kullanılmaz
  if (y >= 1 && y <= 5 && base === key) return { level: y, rank: UNLISTED };
  const n = base.length;
  return { level: n <= 5 ? 2 : n <= 9 ? 3 : 4, rank: UNLISTED };
}

// { level: 1..5, rank } — rank küçükse kelime daha kolaydır
function difficultyOf(word) {
  const w = word || {}, key = wordKey(w.english || w.en);
  const found = INDEX.get(hash(key)) || guess(w, key);
  const manual = Number(w.yds_level) - MANUAL;
  const level = manual >= 1 && manual <= 5 ? manual : found.level, ease = EASE.get(hash(key));
  if (ease && ease.level === level) return { level, rank: ease.rank };
  return { level, rank: found.level === level && found.rank < UNLISTED ? LATER + found.rank : UNLISTED };
}

const levelOf = (word) => difficultyOf(word).level;
// İstemciye giden sıra: yalnızca bilinen kelimede (null = sırası yok)
const easeOf = (word) => { const d = difficultyOf(word); return d.rank < UNLISTED ? d.rank : null; };

// Seviye verisinin özeti: cihazdaki kütüphane kopyası, seviyeler değişince eskimiş sayılsın.
// levelOf/easeOf'un HESABI, _yds.js classifyLevel ya da /api/words satırının alanları değişirse baştaki sayı artırılmalı.
const VERSION = '1-' + hash(JSON.stringify([DATA, EASE_DATA]));

module.exports = { MANUAL, VERSION, difficultyOf, levelOf, easeOf };
