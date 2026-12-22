/**
 * Kolaydan Zora - Ders Motoru (5 seviye)
 *
 * Sabit kelime dizisi içermez; kelimeler çağıran taraftan (veritabanı havuzu) gelir. İşleri:
 *   1. Kelimenin seviyesi (1..5): kalıcı `yds_level`, yoksa otomatik zorluk puanı
 *   2. Tekrarsız kelime seçimi (zorlu kelimelere öncelik)
 * Test soruları, şıklar ve cümleler istemcide üretilir (app.js → StepByStepLessonsGame): cümleler yalnızca elle
 * yazılmış sentences.json bankasından gelir. Şablon/otomatik örnek cümle ve dış servis çağrısı KULLANILMAZ.
 */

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
// 1. Otomatik zorluk sınıflandırma (5 seviye)
// ---------------------------------------------------------------------------
const COMMON_A1_A2 = new Set([
  'daily', 'study', 'accept', 'achieve', 'improve', 'decide', 'important', 'modern',
  'learn', 'begin', 'start', 'finish', 'create', 'change', 'choose', 'listen',
  'speak', 'write', 'read', 'think', 'understand', 'remember', 'travel', 'follow',
  'happen', 'provide', 'continue', 'include', 'expect', 'develop', 'require',
  'simple', 'useful', 'future', 'friend', 'family', 'people', 'action', 'reason',
  'water', 'house', 'school', 'happy', 'small', 'great', 'place', 'time', 'work',
  'book', 'food', 'money', 'music', 'city', 'country', 'problem', 'answer', 'question'
]);

const ACADEMIC_C1_C2 = new Set([
  'furthermore', 'nevertheless', 'subsequently', 'notwithstanding', 'consequently',
  'moreover', 'nonetheless', 'predominantly', 'inevitably', 'comprehensive',
  'sustainability', 'implementation', 'sophistication', 'accommodation', 'hypothesis',
  'paradigm', 'ubiquitous', 'meticulous', 'ambiguous', 'coherent', 'empirical',
  'resilient', 'courageous', 'preliminary', 'inherent', 'arbitrary', 'profound'
]);

const ACADEMIC_SUFFIXES = [
  'tion', 'sion', 'ment', 'ance', 'ence', 'ible', 'able', 'tude', 'logy',
  'eous', 'ious', 'ness', 'ship', 'ical', 'ism', 'ity', 'ency', 'ate', 'ous'
];

/**
 * Bir kelimenin dinamik zorluk puanını üretir (yüksek puan = zor).
 * Puan; harf uzunluğu, phrasal/türemiş yapı, YDS akademik ağırlığı ve
 * kullanıcının geçmiş yanlış istatistiklerinden hesaplanır.
 */
function difficultyScore(word) {
  const en = normalizeWord(word.english || word.en || '');
  const letters = en.replace(/[^a-z]/g, '');
  const len = letters.length;
  const wrongCount = Number(word.wrongCount || word.wrong_count || 0);

  let score = 0;

  // 1) Harf uzunluğu (temel ayraç)
  if (len <= 5) score += 0;
  else if (len <= 7) score += 1;
  else if (len <= 9) score += 2;
  else if (len <= 11) score += 3;
  else score += 4;

  // 2) Phrasal / birleşik yapılar (take off, well-known ...)
  if (en.includes(' ') || en.includes('-')) score += 2;

  // 3) Akademik / türetilmiş yapı
  if (ACADEMIC_SUFFIXES.some(s => letters.endsWith(s))) score += 1;

  // 4) Sıklık (CEFR) ipuçları
  if (COMMON_A1_A2.has(en)) score -= 2;
  if (ACADEMIC_C1_C2.has(en)) score += 4;

  // 5) Kullanıcının geçmiş yanlış istatistikleri (zorlu kelimeler üst seviyeye taşınır)
  score += Math.min(3, wrongCount);

  return score;
}

/**
 * Kelimeyi tam olarak 1..5 arası bir seviyeye atar.
 *   Seviye 1 (Başlangıç):  en temel, kısa ve yaygın kelimeler
 *   Seviye 2 (Temel-Orta): temel fiil/sıfat/isimler
 *   Seviye 3 (Orta):       birden fazla anlamlı / bağlaç-zarf yapıları
 *   Seviye 4 (Orta-İleri): soyut ve YDS düzeyinde akademik kelimeler
 *   Seviye 5 (İleri):      en zorlu, nadir akademik ve phrasal yapılar
 */
function classifyDifficultyLevel(word) {
  const score = difficultyScore(word);
  if (score <= 0) return 1;
  if (score <= 2) return 2;
  if (score <= 4) return 3;
  if (score <= 6) return 4;
  return 5;
}

/**
 * Kelimenin seviyesi yalnızca kelimenin kendisine bağlıdır; havuzun (filtrenin) büyüklüğüne göre DEĞİŞMEZ.
 * (Eskiden küçük havuzlar beş parçaya bölünüyor, aynı kelime filtreye göre başka seviyede sayılıyordu.)
 */
function levelOf(word) {
  const y = Number(word && word.yds_level);
  return y >= 1 && y <= LEVEL_COUNT ? y : classifyDifficultyLevel(word || {});
}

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
// 2. Tekrarsız kelime seçimi (zorlu kelime öncelikli)
// ---------------------------------------------------------------------------
function selectSessionWords(pool, completedSet, wrongCounts, size) {
  const limit = size || LEVEL_SIZE;
  const weightFn = (word) => {
    const key = normalizeWord(word.english);
    const wc = Number((wrongCounts && wrongCounts[key]) || word.wrongCount || 0);
    return 1 + wc * 2; // "Zorlu Kelimeler" öncelik kazanır
  };

  const unseen = pool.filter(w => !completedSet.has(normalizeWord(w.english)));
  if (unseen.length === 0) {
    // Tüm kelimeler tamamlandı: tekrar dersi. Tamamlanma kaydı SİLİNMEZ.
    return { words: fisherYates(weightedSample(pool, weightFn, limit)), review: true };
  }

  const words = fisherYates(weightedSample(unseen, weightFn, limit));
  return { words, review: false };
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
