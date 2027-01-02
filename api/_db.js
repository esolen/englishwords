const crypto = require('crypto');
let Pool = null;
try {
  Pool = require('pg').Pool;
} catch (e) {
  // pg may not be installed locally in offline/test environment, but will be installed on Vercel
}

// Vercel Serverless Global Connection Pool Caching
let cachedPool = global.__neon_pool || null;

function getPool() {
  if (!Pool) return null;
  if (!cachedPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      return null;
    }
    cachedPool = new Pool({
      connectionString,
      ssl: { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000  // Neon uyku modundan uyanırken birkaç saniye sürebilir
    });
    global.__neon_pool = cachedPool;
  }
  return cachedPool;
}

let ready = null;

// Uykudan uyanan sunucuda aynı anda gelen istekler tek kurulumu bekler. Hata olursa sıradaki istek yeniden dener.
async function ensureTables() {
  const p = getPool();
  if (!p) return false;
  if (!ready) ready = migrate(p).catch((e) => { ready = null; throw e; });
  return ready;
}

async function migrate(p) {

  const createQuery = `
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(100) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS user_words (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      english VARCHAR(255) NOT NULL,
      turkish VARCHAR(255) NOT NULL,
      pronunciation VARCHAR(255) DEFAULT '',
      example_en TEXT DEFAULT '',
      example_tr TEXT DEFAULT '',
      pos VARCHAR(50) DEFAULT '',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_user_words_user_id ON user_words(user_id);
    CREATE INDEX IF NOT EXISTS idx_user_words_user_english ON user_words(user_id, english);

    -- Mevcut kurulumlar için eksik alanları tamamla
    ALTER TABLE user_words ADD COLUMN IF NOT EXISTS example_en TEXT DEFAULT '';
    ALTER TABLE user_words ADD COLUMN IF NOT EXISTS example_tr TEXT DEFAULT '';
    ALTER TABLE user_words ADD COLUMN IF NOT EXISTS pos VARCHAR(50) DEFAULT '';

    -- YDS (Yabancı Dil Bilgisi Seviye Tespit Sınavı) bazlı kalıcı sınıflandırma alanları
    ALTER TABLE user_words ADD COLUMN IF NOT EXISTS yds_level INTEGER DEFAULT 0;
    ALTER TABLE user_words ADD COLUMN IF NOT EXISTS part_of_speech VARCHAR(50) DEFAULT '';
    ALTER TABLE user_words ADD COLUMN IF NOT EXISTS synonyms JSONB DEFAULT '[]'::jsonb;
    -- Zıt anlamlılar (ör. YDS sözlüğünden içe aktarılan) ve uzun anlam listeleri için TEXT
    ALTER TABLE user_words ADD COLUMN IF NOT EXISTS antonyms JSONB DEFAULT '[]'::jsonb;
    DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_name = 'user_words' AND column_name = 'turkish' AND data_type <> 'text') THEN
        ALTER TABLE user_words ALTER COLUMN turkish TYPE TEXT;
      END IF;
    END $$;

    -- Kelimeye özel cümle [cümle, çeviri, [3 çeldirici], cevap]; sentences.json'daki kaydın önüne geçer
    ALTER TABLE user_words ADD COLUMN IF NOT EXISTS sentence JSONB;

    CREATE INDEX IF NOT EXISTS idx_user_words_yds_level ON user_words(user_id, yds_level);

    CREATE TABLE IF NOT EXISTS user_statistics (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game_type VARCHAR(100) NOT NULL,
      score INTEGER DEFAULT 0,
      wrong_words JSONB DEFAULT '[]'::jsonb,
      wrong_counts JSONB DEFAULT '{}'::jsonb,
      current_level INTEGER DEFAULT 1,
      completed_word_ids JSONB DEFAULT '[]'::jsonb,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    ALTER TABLE user_statistics ADD COLUMN IF NOT EXISTS current_level INTEGER DEFAULT 1;
    ALTER TABLE user_statistics ADD COLUMN IF NOT EXISTS completed_word_ids JSONB DEFAULT '[]'::jsonb;
    ALTER TABLE user_statistics ADD COLUMN IF NOT EXISTS wrong_counts JSONB DEFAULT '{}'::jsonb;

    CREATE INDEX IF NOT EXISTS idx_user_stats_user_game ON user_statistics(user_id, game_type);

    -- Kolaydan Zora modülü için kullanıcı bazlı ders ilerleme takibi
    CREATE TABLE IF NOT EXISTS lesson_progress (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      level_number INTEGER NOT NULL DEFAULT 1,
      completed_word_ids JSONB DEFAULT '[]'::jsonb,
      current_cycle INTEGER DEFAULT 1,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id)
    );

    -- Seviye "Seviyemi bul" testiyle belirlendi mi (1. seviye çıkanı hiç başlamamış olandan ayırır)
    ALTER TABLE lesson_progress ADD COLUMN IF NOT EXISTS level_set BOOLEAN NOT NULL DEFAULT FALSE;

    CREATE INDEX IF NOT EXISTS idx_lesson_progress_user ON lesson_progress(user_id);

    CREATE TABLE IF NOT EXISTS user_study_list (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      english VARCHAR(255) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, english)
    );

    CREATE INDEX IF NOT EXISTS idx_user_study_list_uid ON user_study_list(user_id);

    -- Oturum anahtarları (yalnızca SHA-256 özeti saklanır)
    CREATE TABLE IF NOT EXISTS user_sessions (
      token_hash CHAR(64) PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      expires_at TIMESTAMP WITH TIME ZONE NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);

    -- Kelime hafıza motoru: kullanıcıya özel kelime yolculuğu (aralıklı tekrar)
    -- word_key = english (küçük harf). Kütüphane kelimelerine dokunmaz; yalnızca ilerleme tutar.
    CREATE TABLE IF NOT EXISTS word_progress (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      word_key VARCHAR(255) NOT NULL,
      stage SMALLINT NOT NULL DEFAULT 0,
      interval_days REAL NOT NULL DEFAULT 0,
      due_at TIMESTAMP WITH TIME ZONE,
      streak INTEGER NOT NULL DEFAULT 0,
      lapses INTEGER NOT NULL DEFAULT 0,
      correct_total INTEGER NOT NULL DEFAULT 0,
      wrong_total INTEGER NOT NULL DEFAULT 0,
      last_seen_at TIMESTAMP WITH TIME ZONE,
      last_advance_day VARCHAR(10),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, word_key)
    );

    -- Gün gün çalışma sayıları (İstatistik). Cihaz başına bir satır: aynı günün tekrar gönderimi iki kez saymaz.
    CREATE TABLE IF NOT EXISTS study_days (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day VARCHAR(10) NOT NULL,
      device VARCHAR(16) NOT NULL,
      answers INTEGER NOT NULL DEFAULT 0,
      fresh INTEGER NOT NULL DEFAULT 0,
      moved INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, day, device)
    );

    -- "Hata bildir": kütüphane kelimesinde anlam / cümle / yazım hatası. Serbest metin tutulmaz.
    CREATE TABLE IF NOT EXISTS word_reports (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      word_key VARCHAR(255) NOT NULL,
      reason VARCHAR(10) NOT NULL,
      sentence_no SMALLINT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, word_key, reason)
    );

    -- Kaba kuvvet koruması için giriş/kayıt denemeleri
    CREATE TABLE IF NOT EXISTS auth_attempts (
      id SERIAL PRIMARY KEY,
      kind VARCHAR(20) NOT NULL,
      key VARCHAR(255) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_auth_attempts_lookup ON auth_attempts(kind, key, created_at);

    -- Şifre yenileme için doğrulanmış e-posta (isteğe bağlı)
    ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(254);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS pending_email VARCHAR(254);      -- doğrulama bekleyen adres
    ALTER TABLE users ADD COLUMN IF NOT EXISTS email_prompted BOOLEAN NOT NULL DEFAULT FALSE; -- girişte bir kez soruldu mu
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(LOWER(email));

    -- Tek kullanımlık e-posta bağlantıları (yalnızca SHA-256 özeti saklanır)
    --   purpose: 'reset' (şifre yenileme, 30 dk) | 'verify' (e-posta doğrulama, 24 saat)
    CREATE TABLE IF NOT EXISTS email_tokens (
      token_hash CHAR(64) PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      purpose VARCHAR(10) NOT NULL,
      email VARCHAR(254) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
      used_at TIMESTAMP WITH TIME ZONE
    );
    CREATE INDEX IF NOT EXISTS idx_email_tokens_user ON email_tokens(user_id, purpose);

    -- Yönetim paneli: hesap dondurma, son giriş zamanı ve yönetici işlem kaydı
    ALTER TABLE users ADD COLUMN IF NOT EXISTS disabled BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE;
    CREATE TABLE IF NOT EXISTS admin_log (
      id SERIAL PRIMARY KEY,
      admin_username VARCHAR(100) NOT NULL,
      action VARCHAR(40) NOT NULL,
      target VARCHAR(255) DEFAULT '',
      detail TEXT DEFAULT '',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `;

  // Tablolar bu betikle kurulmuşsa betik hiç çalışmaz. Çalışacaksa sırayla: ayrı uyanan iki sunucu aynı tabloları
  // aynı anda değiştirince birbirini kilitliyor (deadlock) ve isteklerin bir kısmı 500 alıyordu.
  const mark = crypto.createHash('sha1').update(createQuery).digest('hex');
  const now = await p.query('SELECT mark FROM schema_mark WHERE id = 1').catch(() => null);
  if (now && now.rows[0] && now.rows[0].mark === mark) return true;
  await p.query(`SELECT pg_advisory_xact_lock(727401); ${createQuery}
    CREATE TABLE IF NOT EXISTS schema_mark (id INTEGER PRIMARY KEY, mark VARCHAR(40) NOT NULL);
    INSERT INTO schema_mark (id, mark) VALUES (1, '${mark}') ON CONFLICT (id) DO UPDATE SET mark = EXCLUDED.mark;`);
  return true;
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'object') return req.body;
  try {
    return JSON.parse(req.body);
  } catch (e) {
    return {};
  }
}

function normalizeWordKey(value) {
  return String(value || '').trim().toLowerCase();
}

/**
 * YDS sınıflandırma zenginleştirmesi (kalıcı, veri kaybı olmadan).
 *
 * Veritabanındaki tüm kelimeleri _yds motoruyla sınıflandırır ve şu alanları
 * günceller: yds_level, part_of_speech, synonyms, example_en, example_tr.
 * - Hiçbir satır SİLİNMEZ; yalnızca boş/yapay alanlar doldurulur.
 * - Kullanıcının elle girdiği dolu örnek cümleler ve tüm diğer alanlar korunur.
 * - `force=false` iken yalnızca yds_level atanmamış (0) kelimeler işlenir.
 *
 * @returns {{ scanned:number, updated:number, distribution:Object }}
 */
async function backfillYdsLevels(pool, { userId = null, force = false, maxRows = 0 } = {}) {
  const yds = require('./_yds');

  const where = ['(yds_level IS NULL OR yds_level = 0 OR $1::boolean = true)'];
  const params = [force];
  if (userId) {
    where.push(`user_id = $${params.length + 1}`);
    params.push(userId);
  }

  const limitClause = maxRows > 0 ? ` LIMIT ${parseInt(maxRows, 10)}` : '';
  const selectSql = `
    SELECT id, user_id, english, turkish, pronunciation, example_en, example_tr, pos
      FROM user_words
     WHERE ${where.join(' AND ')}
     ORDER BY id ASC${limitClause}
  `;

  const rows = (await pool.query(selectSql, params)).rows;
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  if (rows.length === 0) {
    // Yine de mevcut dağılımı raporla
    const dist = await ydsDistribution(pool, userId);
    return { scanned: 0, updated: 0, distribution: dist };
  }

  // Eş anlamlı eşleştirmesi için tüm havuzu (kullanıcı bazlı) yükle
  const poolSql = userId
    ? 'SELECT english, turkish FROM user_words WHERE user_id = $1'
    : 'SELECT english, turkish FROM user_words';
  const allWords = (await pool.query(poolSql, userId ? [userId] : [])).rows;

  let updated = 0;
  const ids = [];
  const levels = [];
  const posList = [];
  const synList = [];
  const exEnList = [];
  const exTrList = [];

  for (const row of rows) {
    const result = yds.classifyWord(row, allWords);
    distribution[result.yds_level] = (distribution[result.yds_level] || 0) + 1;
    ids.push(row.id);
    levels.push(result.yds_level);
    posList.push(result.part_of_speech);
    synList.push(JSON.stringify(result.synonyms));
    exEnList.push(result.example_en);
    exTrList.push(result.example_tr);
    updated++;
  }

  // Tek toplu UPDATE: satır başına sorgu yerine unnest ile tek gidiş-dönüş.
  if (ids.length > 0) {
    await pool.query(
      `UPDATE user_words AS uw
          SET yds_level = v.yds_level,
              part_of_speech = v.part_of_speech,
              synonyms = (SELECT COALESCE(jsonb_agg(DISTINCT e), '[]'::jsonb)
                            FROM jsonb_array_elements(COALESCE(uw.synonyms, '[]'::jsonb) || v.synonyms::jsonb) e),
              example_en = v.example_en,
              example_tr = v.example_tr,
              pos = CASE WHEN uw.pos IS NULL OR uw.pos = '' THEN v.part_of_speech ELSE uw.pos END
         FROM (
           SELECT * FROM unnest($1::int[], $2::int[], $3::text[], $4::text[], $5::text[], $6::text[])
             AS t(id, yds_level, part_of_speech, synonyms, example_en, example_tr)
         ) AS v
        WHERE uw.id = v.id`,
      [ids, levels, posList, synList, exEnList, exTrList]
    );
  }

  const fullDist = await ydsDistribution(pool, userId);
  return { scanned: rows.length, updated, distribution: fullDist };
}

/**
 * Kullanıcı bazında (veya tümü için) YDS seviye dağılımını döndürür.
 */
async function ydsDistribution(pool, userId = null) {
  const params = [];
  let where = 'yds_level BETWEEN 1 AND 5';
  if (userId) {
    params.push(userId);
    where += ' AND user_id = $1';
  }
  const res = await pool.query(
    `SELECT yds_level, COUNT(*)::int AS count FROM user_words WHERE ${where} GROUP BY yds_level ORDER BY yds_level`,
    params
  );
  const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let total = 0;
  res.rows.forEach(r => { dist[r.yds_level] = r.count; total += r.count; });
  return { levels: dist, total };
}

// Zorlu listesi tek satırda durur ve okunup tamamı geri yazılır: aynı kişinin aynı anda gelen istekleri sıraya girmezse kelime düşer.
// fn içinde yalnızca verilen bağlantı (db) kullanılmalı.
async function withUserLock(pool, userId, fn) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('SELECT pg_advisory_xact_lock(7301, $1)', [userId]);
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

/**
 * Yanlış cevaplanan kelimeleri kullanıcının "Zorlu Kelimeler" istatistiğine işler.
 * Her kelime için wrong_counts +1 artırılır ve wrong_words listesine eklenir.
 * Hem api/statistics/update.js hem de api/lessons/index.js bu yardımcıyı kullanır.
 */
async function incrementWrongWords(pool, userId, wrongWords, gameType = 'difficult_words', { list: add = true } = {}) {
  const words = (wrongWords || [])
    .map(w => normalizeWordKey(typeof w === 'string' ? w : (w && (w.english || w.en))))
    .filter(w => w && w.length <= 255).slice(0, 300);

  if (!userId || words.length === 0) return { added: 0 };

  const existing = await pool.query(
    'SELECT id, wrong_words, wrong_counts FROM user_statistics WHERE user_id = $1 AND game_type = $2',
    [userId, gameType]
  );

  let counts = {};
  let list = [];
  if (existing.rows.length > 0) {
    const row = existing.rows[0];
    counts = (row.wrong_counts && typeof row.wrong_counts === 'object') ? { ...row.wrong_counts } : {};
    list = Array.isArray(row.wrong_words) ? row.wrong_words : [];
  }

  words.forEach(word => {
    counts[word] = (counts[word] || 0) + 1;
  });

  const mergedList = Array.from(new Set([
    ...list.map(normalizeWordKey).filter(Boolean),
    ...(add ? words : [])
  ]));

  if (existing.rows.length > 0) {
    await pool.query(
      'UPDATE user_statistics SET wrong_words = $1, wrong_counts = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
      [JSON.stringify(mergedList), JSON.stringify(counts), existing.rows[0].id]
    );
  } else {
    await pool.query(
      'INSERT INTO user_statistics (user_id, game_type, score, wrong_words, wrong_counts) VALUES ($1, $2, $3, $4, $5)',
      [userId, gameType, 0, JSON.stringify(mergedList), JSON.stringify(counts)]
    );
  }

  return { added: words.length };
}


// ---------------------------------------------------------------------------
// ORTAK KELİME KÜTÜPHANESİ
// Vercel ortam değişkeni LIBRARY_OWNER_USERNAME ile belirtilen hesabın kelimeleri
// tüm kullanıcılara SALT OKUNUR olarak gösterilir. Hiçbir API ucu kütüphane
// satırlarını başka bir kullanıcı adına değiştirmez/silmez: tüm yazma işlemleri
// yalnızca oturum sahibinin kendi satırlarına (user_id = oturum) yapılır.
// İlerleme verileri (özel liste, zorlu kelimeler, istatistik, ders ilerlemesi)
// her zaman kullanıcıya özeldir ve kütüphane sahibiyle paylaşılmaz.
// Değişken tanımlı değilse her kullanıcı yalnızca kendi kelimelerini görür.
// ---------------------------------------------------------------------------
let libraryOwnerCache = { name: null, id: null, at: 0 };

async function getLibraryOwnerId(pool) {
  const name = String(process.env.LIBRARY_OWNER_USERNAME || '').trim().toLowerCase();
  if (!name) return null;
  const fresh = Date.now() - libraryOwnerCache.at < 10 * 60 * 1000;
  if (libraryOwnerCache.name === name && fresh) return libraryOwnerCache.id;
  const r = await pool.query('SELECT id FROM users WHERE username = $1', [name]);
  libraryOwnerCache = { name, id: r.rows.length ? r.rows[0].id : null, at: Date.now() };
  return libraryOwnerCache.id;
}

// Kullanıcının görebileceği kelimeler: kendi kelimeleri + ortak kütüphane.
// Aynı kelime/anlam hem kendisinde hem kütüphanede varsa kendi kaydı kullanılır.
// Dönen her satırda `is_library` (salt okunur kütüphane kelimesi mi) bulunur.
async function fetchVisibleWords(pool, userId, { order = 'DESC' } = {}) {
  const dir = order === 'ASC' ? 'ASC' : 'DESC';
  const libraryId = await getLibraryOwnerId(pool);
  const cols = `id, english, turkish, pronunciation, example_en, example_tr, pos,
                yds_level, part_of_speech, synonyms, antonyms`;
  if (!libraryId || libraryId === userId) {
    const r = await pool.query(
      `SELECT ${cols}, false AS is_library FROM user_words WHERE user_id = $1 ORDER BY id ${dir}`,
      [userId]
    );
    return r.rows;
  }
  const r = await pool.query(
    `SELECT ${cols}, (user_id <> $1) AS is_library
       FROM user_words WHERE user_id = $1 OR user_id = $2
      ORDER BY id ${dir}`,
    [userId, libraryId]
  );
  const key = (w) => normalizeWordKey(w.english) + '|' + normalizeWordKey(w.turkish);
  const own = new Set(r.rows.filter(w => !w.is_library).map(key));
  return r.rows.filter(w => !w.is_library || !own.has(key(w)));
}

// Ortak kütüphanenin özeti: satırlar okunmadan, veritabanının içinde hesaplanır (kütüphane 1 MB'tan büyüktür; ücretsiz planda aylık okuma sınırı var).
// Kişisel kelimesi olanda null: aynı kelime kendisinde de varsa kütüphaneninki çıkarılır, liste ona göre değişir.
async function libraryStamp(pool, userId, libraryId) {
  if (!libraryId) return null;
  const r = (await pool.query(
    `SELECT COUNT(*)::int AS n,
            md5(string_agg(md5(ROW(id, english, turkish, pronunciation, example_en, example_tr, pos, yds_level, part_of_speech, synonyms, antonyms)::text), '' ORDER BY id)) AS hash,
            EXISTS (SELECT 1 FROM user_words WHERE user_id = $2 AND user_id <> $1) AS own
       FROM user_words WHERE user_id = $1`, [libraryId, userId])).rows[0];
  return r.n && !r.own ? { count: r.n, hash: r.hash } : null;
}

// Kullanıcının zorlu kelimeleri (bütün istatistik satırlarından, küçük harf, tekrarsız)
async function fetchWrongWords(pool, userId) {
  const r = await pool.query('SELECT wrong_words FROM user_statistics WHERE user_id = $1', [userId]);
  const set = new Set();
  r.rows.forEach(row => (Array.isArray(row.wrong_words) ? row.wrong_words : []).forEach(w => {
    if (typeof w === 'string') set.add(w.toLowerCase());
    else if (w && w.english) set.add(w.english.toLowerCase());
  }));
  return Array.from(set);
}

// Kullanıcının yıldızlı (özel) çalışma listesi
async function fetchStudyList(pool, userId) {
  const r = await pool.query('SELECT english FROM user_study_list WHERE user_id = $1 ORDER BY id DESC', [userId]);
  return r.rows.map(x => x.english.toLowerCase());
}

// Kütüphanenin ve kullanıcının kendi kelimelerine yazılı cümleler: [[english, [cümle, çeviri, çeldiriciler, cevap]]]
// known = cihazdaki kopyanın özeti: aynıysa birkaç MB ne veritabanından okunur ne de gönderilir (same)
async function fetchSentences(pool, userId, known = '') {
  const libraryId = await getLibraryOwnerId(pool);
  const h = await pool.query("SELECT md5(COALESCE(string_agg(md5(english || '|' || sentence::text), '' ORDER BY id), '')) AS hash FROM user_words WHERE (user_id = $1 OR user_id = $2) AND sentence IS NOT NULL", [userId, libraryId || userId]);
  const hash = h.rows[0].hash;
  if (known && known === hash) return { hash, same: true };
  const r = await pool.query('SELECT english, sentence FROM user_words WHERE (user_id = $1 OR user_id = $2) AND sentence IS NOT NULL', [userId, libraryId || userId]);
  return { hash, sentences: r.rows.map(x => [x.english, x.sentence]) };
}

// ---------------------------------------------------------------------------
// KELİME HAFIZA MOTORU (word_progress)
// Hesaplama istemcide yapılır (app.js → WordProgress); sunucu kullanıcının kendi
// ilerleme kayıtlarını doğrulayıp saklar. Kayıtlar yalnızca oturum sahibine aittir.
// ---------------------------------------------------------------------------
const PROGRESS_COLS = 'word_key, stage, interval_days, due_at, streak, lapses, correct_total, wrong_total, last_seen_at, last_advance_day';

function progressOf(row) {
  return {
    stage: row.stage,
    interval: Number(row.interval_days) || 0,
    due: row.due_at ? new Date(row.due_at).getTime() : 0,
    streak: row.streak,
    lapses: row.lapses,
    correct: row.correct_total,
    wrong: row.wrong_total,
    seen: row.last_seen_at ? new Date(row.last_seen_at).getTime() : 0,
    advDay: row.last_advance_day || ''
  };
}

// İki cihaz aynı kelimeyi birbirinden habersiz çalıştıysa eski veri yeninin üstüne yazmasın.
//  cur: veritabanındaki, inc: gelen; base: istemcinin cevaptan önce bildiği kaydın "seen" değeri (eski istemcide yok);
//  bad: o kayıttan beri yanlış yapıldı mı; was: aynı cihazın yanıtı gelmemiş önceki kayıtları ([görülme, aşama, aralık]; aşaması farklıysa araya öteki cihaz girmiştir). Çakışma yoksa gelen aynen yazılır.
function mergeProgress(cur, inc, base, bad, was = []) {
  if (!cur) return inc;
  const newer = inc.seen >= cur.seen;
  if (base === null) return newer ? inc : cur;
  // Kendi kaydımız ama içinde bizde olmayan cevap var: öteki cihazla birleştirilmiş, yanıtı bize ulaşmamış
  const fuller = cur.correct > inc.correct || cur.wrong > inc.wrong || cur.lapses > inc.lapses;   // toplama bakmayın: 2+1 ile 3+0 eşit görünür, öteki cihazın yanlışı silinirdi
  if (cur.seen === inc.seen) return fuller || cur.stage > inc.stage || cur.interval > inc.interval ? cur : inc;
  if ((cur.seen === base || was.some(([s, g, i]) => s === cur.seen && g === cur.stage && Math.abs(i - cur.interval) < 0.01)) && !fuller) return inc;
  const max = Math.max;
  const out = { ...cur, lapses: max(cur.lapses, inc.lapses), correct: max(cur.correct, inc.correct), wrong: max(cur.wrong, inc.wrong), seen: max(cur.seen, inc.seen) };
  if (bad) {
    // Son cevap bu ve arada yanlış var: güncel aşamadan bir düşer. Eski bir yanlış, sonraki çalışmayı bozmaz.
    if (newer) Object.assign(out, { stage: cur.stage > 0 ? max(1, cur.stage - 1) : inc.stage, interval: inc.interval, due: inc.due, streak: inc.streak, advDay: inc.advDay });
  } else if (cur.stage > 0 && cur.wrong > inc.wrong && inc.correct <= cur.correct) {
    // Öteki cihazda yanlış yapıldı, burada yalnızca karta bakıldı (doğru cevap yok): yanlışın birazdan sorulacak tekrarı silinmez
  } else if (newer || cur.streak > 0) {
    Object.assign(out, { stage: max(cur.stage, inc.stage), interval: max(cur.interval, inc.interval), due: max(cur.due, inc.due), streak: max(cur.streak, inc.streak),
      advDay: inc.advDay > cur.advDay ? inc.advDay : cur.advDay });
  }
  return out;
}

async function fetchProgress(pool, userId) {
  const r = await pool.query(
    `SELECT word_key, stage, interval_days, due_at, streak, lapses, correct_total, wrong_total,
            last_seen_at, last_advance_day
       FROM word_progress WHERE user_id = $1`,
    [userId]
  );
  const out = {};
  for (const row of r.rows) {
    out[row.word_key] = progressOf(row);
  }
  return out;
}

// Son 8 günün cihaz başına çalışma sayıları (gün = kullanıcının yerel günü; saat farkı için bir gün fazla)
async function fetchStudyDays(pool, userId) {
  const from = new Date(Date.now() - 8 * 86400000).toISOString().slice(0, 10);
  const r = await pool.query('SELECT day, device, answers, fresh, moved FROM study_days WHERE user_id = $1 AND day >= $2 ORDER BY day LIMIT 400', [userId, from]);
  return r.rows;
}

// Sayaçlar yalnızca büyür: tekrar ya da geç gelen istek bir şeyi bozmaz
async function saveStudyDays(pool, userId, days) {
  const lo = new Date(Date.now() - 40 * 86400000).toISOString().slice(0, 10), hi = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  let saved = 0;
  for (const d of (Array.isArray(days) ? days : []).slice(0, 10)) {
    const day = String((d && d.day) || ''), device = String((d && d.device) || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < lo || day > hi || !/^[a-z0-9]{6,16}$/.test(device)) continue;
    await pool.query(
      `INSERT INTO study_days (user_id, day, device, answers, fresh, moved) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id, day, device) DO UPDATE SET answers = GREATEST(study_days.answers, EXCLUDED.answers),
         fresh = GREATEST(study_days.fresh, EXCLUDED.fresh), moved = GREATEST(study_days.moved, EXCLUDED.moved)`,
      [userId, day, device, clampInt(d.answers, 0, 20000), clampInt(d.fresh, 0, 20000), clampInt(d.moved, 0, 20000)]
    );
    saved++;
  }
  return saved;
}

// "Hata bildir". Yalnızca ortak kütüphanedeki kelime bildirilebilir (kişisel kelime yöneticiye görünmesin).
// Dönen: 'ok' | 'gecersiz' | 'cok'. Aynı bildirimin tekrarı ikinci kez sayılmaz.
const REPORT_REASONS = ['anlam', 'cumle', 'yazim'];
async function saveReport(pool, userId, { word, reason, sentence_no: no }) {
  const key = String(word || '').trim().toLowerCase(), libraryId = await getLibraryOwnerId(pool);
  if (!libraryId || !key || key.length > 255 || !REPORT_REASONS.includes(reason)) return 'gecersiz';
  if (!(await pool.query('SELECT 1 FROM user_words WHERE user_id = $1 AND LOWER(TRIM(english)) = $2 LIMIT 1', [libraryId, key])).rows.length) return 'gecersiz';
  const today = await pool.query("SELECT COUNT(*)::int AS n FROM word_reports WHERE user_id = $1 AND created_at > CURRENT_TIMESTAMP - interval '1 day'", [userId]);
  if (today.rows[0].n >= 30) return 'cok';
  await pool.query('INSERT INTO word_reports (user_id, word_key, reason, sentence_no) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
    [userId, key, reason, reason === 'cumle' && Number.isInteger(no) && no >= 0 && no < 100 ? no : null]);
  return 'ok';
}

function clampInt(v, lo, hi) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
}

function toTs(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return null;
  // Makul aralık: 2020 – şimdi + 2 yıl
  const max = Date.now() + 2 * 365 * 86400000;
  if (n < 1577836800000 || n > max) return null;
  return new Date(n).toISOString();
}

// Dönen değer: { saved, merged } — merged: başka cihazla birleştirildiği için gönderilenden farklı yazılan kayıtlar
async function saveProgress(pool, userId, items) {
  const list = (Array.isArray(items) ? items : []).slice(0, 300);
  const incoming = new Map();
  for (const it of list) {
    const key = normalizeWordKey(it && it.word);
    if (!key || key.length > 255 || incoming.has(key)) continue;
    const ms = (v) => { const t = toTs(v); return t ? new Date(t).getTime() : 0; };
    incoming.set(key, {
      rec: {
        stage: clampInt(it.stage, 0, 4),
        interval: Math.min(365, Math.max(0, Number(it.interval) || 0)),
        due: ms(it.due),
        streak: clampInt(it.streak, 0, 100000),
        lapses: clampInt(it.lapses, 0, 100000),
        correct: clampInt(it.correct, 0, 1000000),
        wrong: clampInt(it.wrong, 0, 1000000),
        seen: ms(it.seen),
        advDay: /^\d{4}-\d{2}-\d{2}$/.test(String(it.advDay || '')) ? String(it.advDay) : ''
      },
      base: it.base === undefined || it.base === null || !Number.isFinite(Number(it.base)) ? null : Number(it.base),
      bad: it.bad === true,
      was: (Array.isArray(it.was) ? it.was : []).slice(-10).map(w => (Array.isArray(w) ? w.slice(0, 3).map(Number) : []))
    });
  }
  if (incoming.size === 0) return { saved: 0, merged: [] };
  const keys = Array.from(incoming.keys()).sort();   // hep aynı sırada kilitle (karşılıklı bekleme olmasın)
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Aynı kullanıcının eşzamanlı kayıtları sıraya girsin (henüz satırı olmayan kelimeler dahil)
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
    const cur = await client.query(`SELECT ${PROGRESS_COLS} FROM word_progress WHERE user_id = $1 AND word_key = ANY($2::text[])`, [userId, keys]);
    const current = new Map(cur.rows.map(r => [r.word_key, progressOf(r)]));
    const merged = [];
    const rows = keys.map(k => {
      const { rec, base, bad, was } = incoming.get(k);
      const m = mergeProgress(current.get(k), rec, base, bad, was);
      if (m !== rec) merged.push({ word: k, ...m });
      return [k, m.stage, m.interval, toTs(m.due), m.streak, m.lapses, m.correct, m.wrong, toTs(m.seen), m.advDay || null];
    });
    const col = (i) => rows.map(r => r[i]);
    await client.query(
      `INSERT INTO word_progress (user_id, word_key, stage, interval_days, due_at, streak, lapses,
                                  correct_total, wrong_total, last_seen_at, last_advance_day, updated_at)
       SELECT $1, t.k, t.st, t.iv, t.du, t.sk, t.lp, t.co, t.wr, t.se, t.ad, CURRENT_TIMESTAMP
         FROM unnest($2::text[], $3::smallint[], $4::real[], $5::timestamptz[], $6::int[], $7::int[],
                     $8::int[], $9::int[], $10::timestamptz[], $11::text[])
           AS t(k, st, iv, du, sk, lp, co, wr, se, ad)
       ON CONFLICT (user_id, word_key) DO UPDATE SET
         stage = EXCLUDED.stage, interval_days = EXCLUDED.interval_days, due_at = EXCLUDED.due_at,
         streak = EXCLUDED.streak, lapses = EXCLUDED.lapses, correct_total = EXCLUDED.correct_total,
         wrong_total = EXCLUDED.wrong_total, last_seen_at = EXCLUDED.last_seen_at,
         last_advance_day = EXCLUDED.last_advance_day, updated_at = CURRENT_TIMESTAMP`,
      [userId, ...Array.from({ length: 10 }, (_, i) => col(i))]
    );
    await client.query('COMMIT');
    return { saved: rows.length, merged };
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

module.exports = {
  getPool,
  fetchStudyDays,
  saveStudyDays,
  ensureTables,
  parseBody,
  incrementWrongWords,
  withUserLock,
  backfillYdsLevels,
  ydsDistribution,
  getLibraryOwnerId,
  libraryStamp,
  saveReport,
  fetchVisibleWords,
  fetchSentences,
  fetchWrongWords,
  fetchStudyList,
  fetchProgress,
  saveProgress
};
