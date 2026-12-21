// YDS CÜMLE BANKASI
// Her kelime/anlam için Claude ile üretilen YDS tarzı bağlam cümlesi.
// - Sonuçlar AYRI tabloda (yds_sentences) tutulur; user_words satırlarına ASLA yazılmaz.
// - Anahtar: (word_key = english küçük harf, meaning_key = turkish küçük harf). Böylece aynı
//   kelime/anlam için tek cümle üretilir ve kütüphaneyi gören herkes aynı cümleyi kullanır.
// - Üretimi yalnızca kütüphane sahibi (LIBRARY_OWNER_USERNAME) tetikleyebilir; kütüphane
//   tanımlı değilse her kullanıcı kendi kelimeleri için tetikleyebilir.
// - ANTHROPIC_API_KEY yalnızca Vercel ortam değişkeninde durur; koda/istemciye girmez.

const { getLibraryOwnerId, fetchVisibleWords } = require('./_db');

const MODEL = 'claude-opus-5-5';
const BATCH_SIZE = 6;            // tek istekte üretilecek kelime (Vercel süre sınırı için küçük)
const POS_VALUES = ['noun', 'verb', 'adjective', 'adverb', 'phrasal_verb', 'preposition', 'conjunction', 'phrase'];

let tableReady = false;
async function ensureSentenceTable(pool) {
  if (tableReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS yds_sentences (
      word_key VARCHAR(255) NOT NULL,
      meaning_key VARCHAR(500) NOT NULL,
      sentence_en TEXT NOT NULL,
      sentence_tr TEXT NOT NULL,
      answer VARCHAR(255) NOT NULL,
      pos VARCHAR(20) NOT NULL DEFAULT '',
      synonyms JSONB NOT NULL DEFAULT '[]'::jsonb,
      note TEXT NOT NULL DEFAULT '',
      status VARCHAR(12) NOT NULL DEFAULT 'ok',
      model VARCHAR(60) NOT NULL DEFAULT '',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (word_key, meaning_key)
    );
    CREATE INDEX IF NOT EXISTS idx_yds_sentences_created ON yds_sentences(created_at DESC);
  `);
  tableReady = true;
}

const norm = (v) => String(v || '').trim().toLowerCase();
const keyOf = (w) => ({ word_key: norm(w.english).slice(0, 255), meaning_key: norm(w.turkish).slice(0, 500) });

async function canGenerate(pool, userId) {
  const libraryId = await getLibraryOwnerId(pool);
  return !libraryId || libraryId === userId;
}

function apiKeyConfigured() {
  return !!String(process.env.ANTHROPIC_API_KEY || '').trim();
}

// Görünen kelimeler içinde cümlesi olmayanlar (benzersiz kelime/anlam)
async function missingWords(pool, userId) {
  const words = await fetchVisibleWords(pool, userId, { order: 'ASC' });
  const r = await pool.query('SELECT word_key, meaning_key FROM yds_sentences');
  const have = new Set(r.rows.map(x => x.word_key + '|' + x.meaning_key));
  const seen = new Set();
  const missing = [];
  let total = 0;
  for (const w of words) {
    const k = keyOf(w);
    if (!k.word_key || !k.meaning_key) continue;
    const id = k.word_key + '|' + k.meaning_key;
    if (seen.has(id)) continue;
    seen.add(id);
    total++;
    if (!have.has(id)) missing.push({ english: String(w.english).trim(), turkish: String(w.turkish).trim(), ...k });
  }
  return { total, missing, keys: seen };
}

async function sentenceStatus(pool, userId) {
  await ensureSentenceTable(pool);
  const { total, missing, keys } = await missingWords(pool, userId);
  const r = await pool.query('SELECT word_key, meaning_key, status FROM yds_sentences');
  const counts = { ok: 0, rejected: 0, invalid: 0 };
  for (const row of r.rows) {
    if (keys.has(row.word_key + '|' + row.meaning_key) && counts[row.status] !== undefined) counts[row.status]++;
  }
  return {
    total,
    missing: missing.length,
    ...counts,
    can_generate: await canGenerate(pool, userId),
    api_key: apiKeyConfigured(),
    model: MODEL,
    batch_size: BATCH_SIZE
  };
}

const SYSTEM_PROMPT = `You write example sentences for a Turkish learner preparing for the YDS, Turkey's national academic English exam. Each entry gives an English headword and the learner's own Turkish meaning for it. The learner's word list is fixed: never correct or change the headword or the meaning.

For each entry, write one English sentence in the style of YDS vocabulary and reading questions: academic or quality-press prose about science, health, history, economics, the environment, psychology, technology, education or society. Aim for 14 to 28 words.

- The headword must carry exactly the given Turkish meaning. If the word has several senses, use only this one.
- Use the headword exactly once. Use its base form when that is grammatical; otherwise use a natural inflection (plural, past tense, -ing, comparative). Put the exact form you used in "answer".
- The rest of the sentence should make the meaning inferable, so that a student who knows the word could pick it out of five options of the same part of speech. Avoid contexts where many unrelated words would fit equally well.
- Do not use names of living people, direct quotations, or trivia that dates quickly.

"sentence_tr": a natural Turkish translation of the whole sentence (not word for word). Render the headword with the learner's Turkish meaning, inflected as Turkish grammar requires.
"pos": the headword's part of speech in your sentence.
"synonyms": up to 3 English words or short phrases that share this sense and could replace the headword in your sentence. Use an empty list when nothing is close; never pad it.
"note": empty string normally. If the Turkish meaning looks wrong or unclear for the headword, still write the best sentence for the most likely intended sense and explain the problem in one short Turkish sentence here.

Return one item per entry, with the same "id".`;

const OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          sentence_en: { type: 'string' },
          sentence_tr: { type: 'string' },
          answer: { type: 'string' },
          pos: { type: 'string', enum: POS_VALUES },
          synonyms: { type: 'array', items: { type: 'string' } },
          note: { type: 'string' }
        },
        required: ['id', 'sentence_en', 'sentence_tr', 'answer', 'pos', 'synonyms', 'note'],
        additionalProperties: false
      }
    }
  },
  required: ['items'],
  additionalProperties: false
};

let client = null;
function getClient() {
  if (!client) {
    const mod = require('@anthropic-ai/sdk');
    const Anthropic = mod.default || mod;
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 55 * 1000, maxRetries: 1 });
  }
  return client;
}

// Claude'dan bir parti cümle iste. Dönüş: { byId: {id: item}, usage }
async function requestSentences(entries) {
  const payload = entries.map((w, i) => ({ id: String(i), english: w.english, turkish: w.turkish }));
  const response = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: 8000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: OUTPUT_SCHEMA } },
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: 'Entries:\n' + JSON.stringify(payload, null, 1) }]
  });
  if (response.stop_reason === 'refusal') throw new Error('Model isteği reddetti.');
  if (response.stop_reason === 'max_tokens') throw new Error('Yanıt yarıda kesildi (max_tokens).');
  const text = (response.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  let parsed;
  try { parsed = JSON.parse(text); } catch (e) { throw new Error('Yanıt JSON olarak okunamadı.'); }
  const byId = {};
  for (const it of (parsed && Array.isArray(parsed.items) ? parsed.items : [])) byId[String(it.id)] = it;
  return { byId, usage: response.usage || {}, model: response.model || MODEL };
}

function escapeRegExp(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// Üretilen cümleyi denetle; sorun varsa açıklamasını döndür
function validateItem(word, it) {
  if (!it) return 'Model bu kelime için cümle döndürmedi.';
  const en = String(it.sentence_en || '').trim();
  const tr = String(it.sentence_tr || '').trim();
  const answer = String(it.answer || '').trim();
  if (!en || !tr || !answer) return 'Eksik alan.';
  const words = en.split(/\s+/).length;
  if (words < 6 || words > 45) return 'Cümle uzunluğu uygun değil.';
  const re = new RegExp('(^|[^A-Za-z])' + escapeRegExp(answer) + '([^A-Za-z]|$)', 'i');
  if (!re.test(en)) return 'Cevap kelimesi cümlede bulunamadı.';
  const head = norm(word.english).split(/\s+/)[0].slice(0, 3);
  if (head && !norm(answer).includes(head)) return 'Cevap, kelimenin kendisi gibi görünmüyor.';
  return '';
}

// Eksik kelimelerden bir parti üret ve kaydet
async function generateBatch(pool, userId, { limit = BATCH_SIZE } = {}) {
  await ensureSentenceTable(pool);
  if (!(await canGenerate(pool, userId))) {
    const err = new Error('Cümle bankasını yalnızca kütüphane sahibi oluşturabilir.');
    err.status = 403;
    throw err;
  }
  if (!apiKeyConfigured()) {
    const err = new Error('ANTHROPIC_API_KEY ortam değişkeni tanımlı değil.');
    err.status = 400;
    throw err;
  }
  const n = Math.max(1, Math.min(BATCH_SIZE, Number(limit) || BATCH_SIZE));
  const { missing } = await missingWords(pool, userId);
  const batch = missing.slice(0, n);
  if (batch.length === 0) return { generated: [], remaining: 0 };

  const { byId, usage, model } = await requestSentences(batch);
  const generated = [];
  for (let i = 0; i < batch.length; i++) {
    const w = batch[i];
    const it = byId[String(i)];
    const problem = validateItem(w, it);
    const row = {
      word_key: w.word_key,
      meaning_key: w.meaning_key,
      sentence_en: String((it && it.sentence_en) || '').trim().slice(0, 1000),
      sentence_tr: String((it && it.sentence_tr) || '').trim().slice(0, 1000),
      answer: String((it && it.answer) || '').trim().slice(0, 255),
      pos: POS_VALUES.includes(it && it.pos) ? it.pos : '',
      synonyms: Array.isArray(it && it.synonyms)
        ? it.synonyms.map(s => String(s).trim()).filter(Boolean).slice(0, 3) : [],
      note: problem || String((it && it.note) || '').trim().slice(0, 500),
      status: problem ? 'invalid' : 'ok'
    };
    await pool.query(
      `INSERT INTO yds_sentences (word_key, meaning_key, sentence_en, sentence_tr, answer, pos, synonyms, note, status, model)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10)
       ON CONFLICT (word_key, meaning_key) DO NOTHING`,
      [row.word_key, row.meaning_key, row.sentence_en, row.sentence_tr, row.answer, row.pos,
        JSON.stringify(row.synonyms), row.note, row.status, String(model).slice(0, 60)]
    );
    generated.push({ ...row, english: w.english, turkish: w.turkish });
  }
  return {
    generated,
    remaining: Math.max(0, missing.length - batch.length),
    usage: { input_tokens: usage.input_tokens || 0, output_tokens: usage.output_tokens || 0 }
  };
}

// İnceleme listesi (en yeniler önce). filter: all | ok | invalid | rejected | noted
async function listSentences(pool, userId, { filter = 'all', limit = 50, offset = 0 } = {}) {
  await ensureSentenceTable(pool);
  const conds = [];
  if (['ok', 'invalid', 'rejected'].includes(filter)) conds.push(`status = '${filter}'`);
  if (filter === 'noted') conds.push(`note <> ''`);
  const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
  const lim = Math.max(1, Math.min(200, Number(limit) || 50));
  const off = Math.max(0, Number(offset) || 0);
  const r = await pool.query(
    `SELECT word_key, meaning_key, sentence_en, sentence_tr, answer, pos, synonyms, note, status
       FROM yds_sentences ${where} ORDER BY created_at DESC, word_key LIMIT ${lim} OFFSET ${off}`
  );
  return r.rows;
}

// Kütüphane sahibi: bir cümleyi hatalı işaretle / geri al / yeniden üretilecek hale getir
async function updateSentence(pool, userId, { word_key, meaning_key, op }) {
  await ensureSentenceTable(pool);
  if (!(await canGenerate(pool, userId))) {
    const err = new Error('Bu işlem yalnızca kütüphane sahibine açıktır.');
    err.status = 403;
    throw err;
  }
  const params = [norm(word_key), norm(meaning_key)];
  if (op === 'reject') {
    await pool.query(`UPDATE yds_sentences SET status = 'rejected' WHERE word_key = $1 AND meaning_key = $2`, params);
  } else if (op === 'accept') {
    await pool.query(`UPDATE yds_sentences SET status = 'ok' WHERE word_key = $1 AND meaning_key = $2`, params);
  } else if (op === 'regenerate') {
    await pool.query(`DELETE FROM yds_sentences WHERE word_key = $1 AND meaning_key = $2`, params);
  } else if (op === 'regenerate_all_bad') {
    const r = await pool.query(`DELETE FROM yds_sentences WHERE status IN ('rejected','invalid')`);
    return { removed: r.rowCount };
  } else {
    const err = new Error('Geçersiz işlem.');
    err.status = 400;
    throw err;
  }
  return { ok: true };
}

// Oyunlar için: kullanıcının gördüğü kelimelerin geçerli cümleleri
async function sentenceBank(pool, userId) {
  await ensureSentenceTable(pool);
  const words = await fetchVisibleWords(pool, userId, { order: 'ASC' });
  const keys = new Set(words.map(w => { const k = keyOf(w); return k.word_key + '|' + k.meaning_key; }));
  const r = await pool.query(
    `SELECT word_key, meaning_key, sentence_en, sentence_tr, answer, pos, synonyms
       FROM yds_sentences WHERE status = 'ok'`
  );
  return r.rows.filter(row => keys.has(row.word_key + '|' + row.meaning_key));
}

module.exports = {
  ensureSentenceTable,
  sentenceStatus,
  generateBatch,
  listSentences,
  updateSentence,
  sentenceBank,
  validateItem,
  SYSTEM_PROMPT,
  MODEL,
  BATCH_SIZE
};
