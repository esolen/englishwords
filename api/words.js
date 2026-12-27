const { getPool, ensureTables, parseBody, backfillYdsLevels, fetchVisibleWords, fetchProgress, saveProgress, fetchStudyDays, saveStudyDays, saveReport, fetchSentences, fetchWrongWords, fetchStudyList } = require('./_db');
const { requireUser } = require('./_auth');
const { levelOf, easeOf } = require('./_levels');
const ydsSekme = require('./_yds-sekme');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  // GET  /api/words                         → kelimeler (kendi + kütüphane) + kullanıcının ilerleme kayıtları
  // POST /api/words { action: 'progress', items: [...], days: [...] } → hafıza motoru ilerlemesini kaydet
  // POST /api/words { action: 'report', word, reason: 'anlam'|'cumle'|'yazim', sentence_no } → "Hata bildir"
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const pool = getPool();
  if (!pool) {
    // Veritabanı bağlantısı henüz yapılandırılmamışsa boş liste dön
    return res.status(200).json({
      success: true,
      words: [],
      message: 'Veritabanı bağlantısı bekleniyor.'
    });
  }

  // Giriş ekranı açılınca: uykudaki sunucu ve veritabanı uyansın diye. Oturum istemez, hiçbir veri dönmez.
  if (req.method === 'GET' && req.query && req.query.wake) {
    await ensureTables().catch(() => {});
    return res.status(200).json({ success: true });
  }

  try {
    await ensureTables();
    const authUser = await requireUser(req, res, pool);
    if (!authUser) return;
    const userId = authUser.id;

    if (req.method === 'POST') {
      const body = parseBody(req);
      if (body.action === 'yds') return await ydsSekme.save(res, pool, userId, body);
      if (body.action === 'report') {
        const r = await saveReport(pool, userId, body);
        if (r === 'ok') return res.status(200).json({ success: true });
        return r === 'cok' ? res.status(429).json({ success: false, error: 'Bugünlük bildirim sınırına ulaştınız. Yarın yeniden bildirebilirsiniz.' })
          : res.status(400).json({ success: false, error: 'Bu kelime için bildirim gönderilemedi.' });
      }
      if (body.action !== 'progress') {
        return res.status(400).json({ success: false, error: 'Geçersiz işlem.' });
      }
      const { saved, merged } = await saveProgress(pool, userId, body.items);
      // Çalışma günleri yan bilgidir: yazılamazsa ilerleme yine kaydedilmiş sayılır, istemci sonra yeniden gönderir
      let daysSaved = false;
      try { await saveStudyDays(pool, userId, body.days); daysSaved = true; } catch (e) { console.warn('Study days skipped:', e && e.message); }
      return res.status(200).json({ success: true, saved, merged, days_saved: daysSaved });
    }

    if (req.query && req.query.yds) return await ydsSekme.get(req, res, pool, userId);

    // Yalnızca ilerleme: uzun süre açık kalan uygulama başka cihazdaki çalışmayı buradan alır
    if (req.query && req.query.progress) {
      return res.status(200).json({ success: true, progress: await fetchProgress(pool, userId), days: await fetchStudyDays(pool, userId).catch(() => null) });
    }

    // Kelimeye özel cümleler (ayrı istek: kelime listesiyle birlikte yanıt çok büyür)
    if (req.query && req.query.sentences) {
      return res.status(200).json({ success: true, sentences: await fetchSentences(pool, userId) });
    }

    // YDS alanları atanmamış kelimeleri zenginleştir. İşlem tek toplu UPDATE ile ve
    // satır sayısı sınırlı (maxRows) yapılır; böylece büyük listelerde yanıt zaman aşımına
    // uğramaz. Kalan kelimeler sonraki isteklerde kademeli olarak zenginleştirilir.
    try {
      await backfillYdsLevels(pool, { userId, force: false, maxRows: 400 });
    } catch (enrichErr) {
      console.warn('YDS enrichment skipped:', enrichErr && enrichErr.message);
    }

    // Kendi kelimeleri + ortak kütüphane (salt okunur)
    const rows = await fetchVisibleWords(pool, userId, { order: 'DESC' });

    const userWords = rows.map(r => ({
      id: r.id,
      english: r.english,
      turkish: r.turkish,
      pronunciation: r.pronunciation || '',
      example_en: r.example_en || '',
      example_tr: r.example_tr || '',
      pos: r.part_of_speech || r.pos || '',
      yds_level: levelOf(r),
      ease: easeOf(r),
      part_of_speech: r.part_of_speech || r.pos || '',
      synonyms: Array.isArray(r.synonyms) ? r.synonyms : [],
      antonyms: Array.isArray(r.antonyms) ? r.antonyms : [],
      library: !!r.is_library
    }));

    let progress = null;
    try {
      progress = await fetchProgress(pool, userId);
    } catch (progErr) {
      // null = okunamadı. Boş nesne DÖNMEYİN: istemci bütün kelimeleri "yeni" sanır.
      console.warn('Progress fetch skipped:', progErr && progErr.message);
    }

    // Ana ekrandaki "Kolaydan Zora" rozeti için kullanıcının seviyesi
    let lessonLevel = 1, levelReady = false;
    try {
      const lr = await pool.query('SELECT level_number, level_set FROM lesson_progress WHERE user_id = $1', [userId]);
      if (lr.rows[0]) { lessonLevel = lr.rows[0].level_number || 1; levelReady = lr.rows[0].level_set === true || lessonLevel > 1; }
    } catch (lvErr) {
      console.warn('Lesson level skipped:', lvErr && lvErr.message);
    }

    // Hiçbir iz bırakmamış hesap: karşılama ekranı bir kez yalnızca buna açılır. Emin olunamazsa açılmaz.
    let fresh = false;
    try {
      fresh = (await pool.query(`SELECT NOT (
          EXISTS (SELECT 1 FROM word_progress WHERE user_id = $1)
          OR EXISTS (SELECT 1 FROM user_statistics WHERE user_id = $1)
          OR EXISTS (SELECT 1 FROM user_study_list WHERE user_id = $1)
          OR EXISTS (SELECT 1 FROM user_words WHERE user_id = $1)
          OR EXISTS (SELECT 1 FROM lesson_progress WHERE user_id = $1 AND (level_set OR level_number > 1 OR completed_word_ids::text ~ '[[][ ]*["0-9]'))
        ) AS fresh`, [userId])).rows[0].fresh === true;
    } catch (frErr) {
      console.warn('Fresh account check skipped:', frErr && frErr.message);
    }

    // Listeler ayrı istek olmasın (ayrı uçlar ayrı ayrı uyanır). null = okunamadı, boş liste DÖNMEYİN.
    const listOf = (job, name) => job.catch(e => { console.warn(name + ' skipped:', e && e.message); return null; });
    const wrongWords = await listOf(fetchWrongWords(pool, userId), 'Wrong words');
    const studyList = await listOf(fetchStudyList(pool, userId), 'Study list');

    return res.status(200).json({
      success: true,
      wrong_words: wrongWords,
      study_list: studyList,
      words: userWords,
      count: userWords.length,
      lesson_level: lessonLevel,
      level_ready: levelReady,      // seviye biliniyor: test çözülmüş ya da 2. seviyeye ulaşılmış
      fresh_account: fresh,
      days: await fetchStudyDays(pool, userId).catch(() => null),      // null = okunamadı
      progress
    });
  } catch (err) {
    console.error('Fetch words error:', err);
    return res.status(500).json({
      success: false,
      error: 'Kelimeler getirilirken bir hata oluştu.',
      words: []
    });
  }
};
