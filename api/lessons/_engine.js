/**
 * Kolaydan Zora - Ders Motoru (5 seviye)
 *
 * Sabit kelime dizisi içermez; kelimeler çağıran taraftan (veritabanı havuzu) gelir. İşleri:
 *   1. Havuzu 5 seviyeye bölmek (seviye yalnızca kelimeye bağlıdır: ../_levels.js; filtreye göre DEĞİŞMEZ)
 *   2. Seviye içinde de kolaydan zora, tekrarsız kelime seçimi (yanlış yapılmış kelimelere öncelik)
 * Test soruları, şıklar ve cümleler istemcide üretilir (app.js → StepByStepLessonsGame): cümleler yalnızca elle
 * yazılmış sentences.json bankasından gelir. Şablon/otomatik örnek cümle ve dış servis çağrısı KULLANILMAZ.
 */

const { levelOf, difficultyOf } = require('../_levels');

const LEVEL_SIZE = 10;       // Her ders oturumundaki kelime sayısı
const LEVEL_COUNT = 5;       // Kolaydan Zora toplam seviye sayısı
const PASS_RATIO = 0.8;      // Testi geçme eşiği (%80)

// ---------------------------------------------------------------------------
// 0. Genel yardımcılar
// ---------------------------------------------------------------------------
function normalizeWord(value) {
  return String(value || '').trim().toLowerCase();
}

function fisherYates(array) {
  const arr = Array.isArray(array) ? [...array] : [];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Ağırlıklı, tekrarsız örnekleme (zorlu kelimelere öncelik tanır)
function weightedSample(pool, weightFn, count) {
  const items = pool.map(word => ({ word, weight: Math.max(0.0001, weightFn(word)) }));
  const result = [];
  while (result.length < count && items.length > 0) {
    const total = items.reduce((sum, it) => sum + it.weight, 0);
    let r = Math.random() * total;
    let idx = 0;
    for (; idx < items.length - 1; idx++) {
      r -= items[idx].weight;
      if (r <= 0) break;
    }
    result.push(items[idx].word);
    items.splice(idx, 1);
  }
  return result;
}

// ---------------------------------------------------------------------------
// 1. Seviyeler
// ---------------------------------------------------------------------------
// Havuzu seviyelere böler; aynı İngilizce kelimenin iki kaydı (kütüphane + kendi) tek kelime sayılır.
// Döndürülen: [{ levelNumber, words }, ...] (her zaman 5 eleman; seviye boş olabilir)
function buildFiveLevels(words) {
  const seen = new Set();
  const buckets = Array.from({ length: LEVEL_COUNT }, () => []);
  (Array.isArray(words) ? words : []).forEach(w => {
    const key = normalizeWord(w && w.english);
    if (!key || seen.has(key)) return;
    seen.add(key);
    buckets[levelOf(w) - 1].push(w);
  });
  return buckets.map((bucketWords, i) => ({ levelNumber: i + 1, words: bucketWords }));
}

// İstenen seviye boşsa kelime içeren EN YAKIN seviye (eşit uzaklıkta önce yukarı); hiç kelime yoksa 0
function nearestLevel(levels, wanted) {
  for (let d = 0; d < LEVEL_COUNT; d++) {
    for (const n of [wanted + d, wanted - d]) {
      if (n >= 1 && n <= LEVEL_COUNT && levels[n - 1].words.length > 0) return n;
    }
  }
  return 0;
}

// ---------------------------------------------------------------------------
// 2. Ders kelimelerinin seçimi
// ---------------------------------------------------------------------------
// Seviye içinde de kolaydan zora gidilir: bitmemiş kelimeler zorluk sırasına dizilir ve ders, sıradaki ilk WINDOW kelimeden
// seçilir (dersler hep aynı olmasın diye küçük bir pencere). Yanlış yapılmış kelimeler pencerede öne çıkar.
// Seviyenin son kelimeleri bir dersi doldurmuyorsa ders, o seviyenin bitmiş kelimelerinden tekrarlarla tamamlanır.
const WINDOW = 25;

function selectSessionWords(pool, completedSet, wrongCounts, size) {
  const limit = size || LEVEL_SIZE;
  const weightFn = (word) => 1 + 2 * Number((wrongCounts && wrongCounts[normalizeWord(word.english)]) || 0);
  const isDone = (w) => completedSet.has(normalizeWord(w.english));
  const rank = (w) => { const d = difficultyOf(w); return d.level * 1e7 + d.rank; };

  const unseen = pool.filter(w => !isDone(w)).map(w => ({ w, r: rank(w) })).sort((a, b) => a.r - b.r).map(x => x.w);
  if (unseen.length === 0) {
    // Tüm kelimeler tamamlandı: tekrar dersi. Tamamlanma kaydı SİLİNMEZ.
    return { words: fisherYates(weightedSample(pool, weightFn, limit)), review: true, fresh: 0 };
  }
  const words = weightedSample(unseen.slice(0, Math.max(WINDOW, limit)), weightFn, limit);
  const fresh = words.length;
  if (fresh < limit) words.push(...weightedSample(pool.filter(isDone), weightFn, limit - fresh));
  return { words: fisherYates(words), review: false, fresh };
}

module.exports = {
  LEVEL_SIZE,
  LEVEL_COUNT,
  PASS_RATIO,
  normalizeWord,
  levelOf,
  buildFiveLevels,
  nearestLevel,
  selectSessionWords
};
