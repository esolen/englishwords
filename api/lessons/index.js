const { getPool, ensureTables, parseBody, fetchVisibleWords } = require('../_db');
const { requireUser } = require('../_auth');
const engine = require('./_engine');

const { LEVEL_SIZE, LEVEL_COUNT, PASS_RATIO, normalizeWord } = engine;

// ---------------------------------------------------------------------------
// Veritabanı yardımcıları
// ---------------------------------------------------------------------------

// Aktif kelime havuzunu getirir. studyOnly=true ise yalnızca kullanıcının
// özel çalışma listesindeki (yıldızlı) kelimeler döner.
async function fetchWordPool(pool, userId, studyOnly) {
  // Kendi kelimeleri + ortak kütüphane (salt okunur)
  const all = await fetchVisibleWords(pool, userId, { order: 'ASC' });
  if (!studyOnly) return all;
  // Özel çalışma listesi her zaman kullanıcıya özeldir
  const res = await pool.query('SELECT english FROM user_study_list WHERE user_id = $1', [userId]);
  const study = new Set(res.rows.map(r => String(r.english || '').trim().toLowerCase()));
  return all.filter(w => study.has(String(w.english || '').trim().toLowerCase()));
}

// "Zorlu Kelimeler" (yanlış cevaplanan) kelimelerin ağırlık haritasını getirir
async function fetchWrongCounts(pool, userId) {
  const res = await pool.query(
    'SELECT wrong_words, wrong_counts FROM user_statistics WHERE user_id = $1',
    [userId]
  );

  const counts = {};
  for (const row of res.rows) {
    if (row.wrong_counts && typeof row.wrong_counts === 'object') {
      for (const [key, value] of Object.entries(row.wrong_counts)) {
        counts[normalizeWord(key)] = (counts[normalizeWord(key)] || 0) + Number(value || 0);
      }
    }
    if (Array.isArray(row.wrong_words)) {
      for (const w of row.wrong_words) {
        const key = normalizeWord(typeof w === 'string' ? w : (w && w.english));
        if (key) counts[key] = counts[key] || 1;
      }
    }
  }
  return counts;
}

// completed_word_ids JSONB alanını { seviye: [id, ...] } yapısına normalize eder.
// Eski kurulumlardaki düz dizi biçimi (Seviye 1) ile de uyumludur.
function parseLevelCompleted(raw) {
  const result = {};
  for (let i = 1; i <= LEVEL_COUNT; i++) result[i] = [];

  if (Array.isArray(raw)) {
    result[1] = raw.map(normalizeWord).filter(Boolean);
    return result;
  }
  if (raw && typeof raw === 'object') {
    for (let i = 1; i <= LEVEL_COUNT; i++) {
      const val = raw[i] || raw[String(i)];
      if (Array.isArray(val)) result[i] = val.map(normalizeWord).filter(Boolean);
    }
  }
  return result;
}

async function getLessonProgress(pool, userId) {
  const res = await pool.query(
    'SELECT id, level_number, completed_word_ids, current_cycle, level_set FROM lesson_progress WHERE user_id = $1',
    [userId]
  );
  let row;
  if (res.rows.length > 0) {
    row = res.rows[0];
  } else {
    const inserted = await pool.query(
      `INSERT INTO lesson_progress (user_id, level_number, completed_word_ids, current_cycle)
       VALUES ($1, 1, '{}'::jsonb, 1)
       ON CONFLICT (user_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP
       RETURNING id, level_number, completed_word_ids, current_cycle, level_set`,
      [userId]
    );
    row = inserted.rows[0];
  }

  return {
    id: row.id,
    level_number: Math.min(Math.max(1, row.level_number || 1), LEVEL_COUNT),
    level_completed: parseLevelCompleted(row.completed_word_ids),
    current_cycle: row.current_cycle || 1,
    level_set: row.level_set === true
  };
}

// levelSet verilmezse "testle belirlendi" işareti olduğu gibi kalır
async function saveLessonProgress(pool, userId, levelNumber, levelCompleted, cycle, levelSet = null) {
  await pool.query(
    `UPDATE lesson_progress
        SET level_number = $1, completed_word_ids = $2, current_cycle = $3, level_set = COALESCE($5, level_set), updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $4`,
    [levelNumber, JSON.stringify(levelCompleted), cycle, userId, levelSet]
  );
}

// Aktif ders havuzunu döndürür. studyOnly/difficultOnly bayraklarına göre
// özel çalışma listesi ve/veya zorlu (yanlış cevaplanan) kelimelerle sınırlar.
// İkisi birlikte aktifse BİRLEŞİM (union) havuzu kullanılır.
async function fetchActivePool(pool, userId, { studyOnly = false, difficultOnly = false } = {}) {
  const all = await fetchWordPool(pool, userId, false);
  if (!studyOnly && !difficultOnly) return { all, active: all };

  const study = studyOnly ? await fetchWordPool(pool, userId, true) : null;

  let difficult = null;
  if (difficultOnly) {
    const wrongCounts = await fetchWrongCounts(pool, userId);
    difficult = all.filter(w => (wrongCounts[normalizeWord(w.english)] || 0) > 0);
  }

  let active;
  if (studyOnly && difficultOnly) {
    const byId = new Map();
    [...study, ...difficult].forEach(w => byId.set(String(w.id), w));
    active = Array.from(byId.values());
  } else {
    active = studyOnly ? study : difficult;
  }

  return { all, active: active || [] };
}

// Tamamlanan kelimelerin tek kümesi (kelime hangi seviye altında kaydedilmiş olursa olsun)
function completedSetOf(progress) {
  return new Set(Object.values(progress.level_completed).flat());
}

// Her seviye için aktif havuzdaki toplam ve tamamlanan kelime sayısı
function levelSummary(levels, completed) {
  return levels.map(l => ({
    level: l.levelNumber,
    total: l.words.length,
    done: l.words.filter(w => completed.has(normalizeWord(w.english))).length
  }));
}

// ---------------------------------------------------------------------------
// GET ?overview=1 → seviye haritası · GET ?level=N → 10 kelimelik ders. GET hiçbir ilerlemeyi SİLMEZ.
// ---------------------------------------------------------------------------
async function handleGet(req, res, pool) {
  const authUser = await requireUser(req, res, pool);
  if (!authUser) return;
  const userId = authUser.id;
  const flag = (v) => v === 'true' || v === '1';
  const studyOnly = flag(req.query.study_only);
  const difficultOnly = flag(req.query.difficult_only);

  const { all: allPool, active: activePool } = await fetchActivePool(pool, userId, { studyOnly, difficultOnly });
  const baseMeta = {
    study_only: studyOnly,
    difficult_only: difficultOnly,
    total_words: allPool.length,
    pool_words: activePool.length,
    total_levels: LEVEL_COUNT
  };

  if (activePool.length === 0) {
    let error = 'Henüz kelime eklemediniz. Lütfen önce kelime havuzunuza kelime ekleyin.';
    if (allPool.length > 0) {
      if (studyOnly && difficultOnly) error = 'Seçili havuzlarda (Özel + Zorlu) kelime yok. Lütfen kelime seçin veya testlerde yanlış yapın.';
      else if (studyOnly) error = 'Özel çalışma listenizde kelime yok. Lütfen kelime tablosundan yıldız ikonuna basarak kelime seçin.';
      else error = 'Zorlu Kelimeler listenizde kelime yok. Önce testlerde yanlış yaparak zorlu kelime oluşturun.';
    }
    return res.status(200).json({ success: true, lesson: null, ...baseMeta, error });
  }

  const progress = await getLessonProgress(pool, userId);
  const completed = completedSetOf(progress);
  const levels = engine.buildFiveLevels(activePool);
  const meta = { ...baseMeta, user_level: progress.level_number, level_ready: progress.level_set || progress.level_number > 1, levels: levelSummary(levels, completed) };

  if (flag(req.query.overview)) return res.status(200).json({ success: true, ...meta });

  const wanted = Math.min(Math.max(1, parseInt(req.query.level, 10) || progress.level_number), LEVEL_COUNT);
  const level = engine.nearestLevel(levels, wanted);

  // Seçili havuz bir tam dersten küçükse mini ders: seviyelere dağılmış kelimeler dışarıda kalmasın
  const pooled = levels.flatMap(l => l.words);
  const sessionPool = pooled.length < LEVEL_SIZE ? pooled : (level ? levels[level - 1].words : []);
  if (sessionPool.length === 0) {
    return res.status(200).json({ success: true, lesson: null, ...meta, error: 'Ders için uygun kelime bulunamadı.' });
  }

  const wrongCounts = await fetchWrongCounts(pool, userId);
  const { words, review, fresh } = engine.selectSessionWords(sessionPool, completed, wrongCounts, LEVEL_SIZE);

  return res.status(200).json({
    success: true,
    ...meta,
    lesson: {
      level_number: level,
      review,
      new_words: fresh,
      is_mini: words.length < LEVEL_SIZE,
      words_data: words.map(w => ({
        id: w.id,
        english: w.english,
        turkish: w.turkish,
        pronunciation: w.pronunciation || '',
        yds_level: engine.levelOf(w)
      }))
    }
  });
}

// ---------------------------------------------------------------------------
// POST: Ders sonucu / seviye ilerlemesi / sıfırlama
// ---------------------------------------------------------------------------
async function handlePost(req, res, pool) {
  const authUser = await requireUser(req, res, pool);
  if (!authUser) return;
  const userId = authUser.id;
  const body = parseBody(req);
  const action = String(body.action || 'complete').toLowerCase();

  // --- Sıfırlama: tüm seviye ilerlemesini temizle (yalnızca kullanıcı isteyince) ---
  if (action === 'reset') {
    await getLessonProgress(pool, userId);
    await saveLessonProgress(pool, userId, 1, parseLevelCompleted(null), 1, false);
    return res.status(200).json({ success: true, reset: true, new_level: 1 });
  }

  // --- "Seviyemi bul" testinin sonucu: yalnızca başlangıç seviyesi değişir, tamamlanan kelimelere dokunulmaz ---
  if (action === 'set_level') {
    const wanted = Number(body.level_number);
    if (!Number.isInteger(wanted) || wanted < 1 || wanted > LEVEL_COUNT) return res.status(400).json({ success: false, error: 'Geçersiz seviye.' });
    const progress = await getLessonProgress(pool, userId);
    await saveLessonProgress(pool, userId, wanted, progress.level_completed, progress.current_cycle, true);
    const words = await fetchWordPool(pool, userId, false);
    return res.status(200).json({ success: true, new_level: wanted, level_ready: true, levels: levelSummary(engine.buildFiveLevels(words), completedSetOf(progress)) });
  }
  if (action !== 'complete') return res.status(400).json({ success: false, error: 'Geçersiz işlem.' });

  // --- Sonuç ---
  const level = Math.min(Math.max(1, parseInt(body.level_number, 10) || 1), LEVEL_COUNT);
  const correct = Number(body.correct_count) || 0;
  const total = Number(body.total_questions) || 0;
  const passed = total > 0 && correct / total >= PASS_RATIO;
  const sent = (Array.isArray(body.completed_words) ? body.completed_words : []).slice(0, 50)
    .map(w => normalizeWord(typeof w === 'string' ? w : (w && w.english))).filter(Boolean);

  const { all, active } = await fetchActivePool(pool, userId, {
    studyOnly: body.study_only === true,
    difficultOnly: body.difficult_only === true
  });
  const allLevels = engine.buildFiveLevels(all);
  const progress = await getLessonProgress(pool, userId);
  const done = progress.level_completed;

  // Yalnızca %80+ başarıda ve yalnızca havuzda gerçekten bulunan kelimeler, KENDİ seviyelerine işlenir
  if (passed) {
    const levelByKey = new Map();
    allLevels.forEach(l => l.words.forEach(w => levelByKey.set(normalizeWord(w.english), l.levelNumber)));
    const already = completedSetOf(progress);
    sent.forEach(k => {
      if (!levelByKey.has(k) || already.has(k)) return;
      already.add(k);
      done[levelByKey.get(k)].push(k);
    });
  }

  // Seviye, filtreye değil TÜM kelimelere göre tamamlanır: yıldızlı 3 kelime bitti diye seviye atlanmaz
  const completed = completedSetOf(progress);
  const summary = levelSummary(allLevels, completed);
  const finished = (n) => summary[n - 1].done >= summary[n - 1].total;   // boş seviye bitmiş sayılır
  const levelComplete = summary[level - 1].total > 0 && finished(level);
  let newLevel = progress.level_number;
  if (passed && levelComplete) newLevel = Math.max(newLevel, Math.min(LEVEL_COUNT, level + 1));
  while (passed && newLevel < LEVEL_COUNT && finished(newLevel)) newLevel++;

  await saveLessonProgress(pool, userId, newLevel, done, progress.current_cycle);

  return res.status(200).json({
    success: true,
    passed,
    leveled_up: newLevel > progress.level_number,
    level_complete: levelComplete,
    all_levels_complete: summary.every(l => l.done >= l.total),
    new_level: newLevel,
    level_ready: progress.level_set || newLevel > 1,
    completed_level: level,
    // Haritada gösterilen sayılar aktif filtreye göredir
    levels: levelSummary(engine.buildFiveLevels(active.length ? active : all), completed)
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  const pool = getPool();
  if (!pool) {
    return res.status(200).json({
      success: false,
      error: 'Veritabanı bağlantısı yapılandırılmamış.',
      lesson: null
    });
  }

  try {
    await ensureTables();

    if (req.method === 'GET') {
      return await handleGet(req, res, pool);
    }
    if (req.method === 'POST') {
      return await handlePost(req, res, pool);
    }
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  } catch (err) {
    console.error('Lessons API error:', err);
    return res.status(500).json({
      success: false,
      error: 'Ders yüklenirken bir hata oluştu.',
      lesson: null
    });
  }
};
