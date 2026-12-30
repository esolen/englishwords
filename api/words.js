const { getPool, ensureTables, parseBody, backfillYdsLevels, fetchVisibleWords, fetchProgress, saveProgress, fetchStudyDays, saveStudyDays, saveReport, fetchSentences, fetchWrongWords, fetchStudyList, getLibraryOwnerId, libraryStamp } = require('./_db');
const crypto = require('crypto');
const { requireUser } = require('./_auth');
const { levelOf, easeOf, VERSION } = require('./_levels');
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
      const [progress, days, wrong_words, study_list] = await Promise.all([fetchProgress(pool, userId), ...[fetchStudyDays, fetchWrongWords, fetchStudyList].map(f => f(pool, userId).catch(() => null))]);
      return res.status(200).json({ success: true, progress, days, wrong_words, study_list });
    }

    // Kelimeye özel cümleler (ayrı istek: kelime listesiyle birlikte yanıt çok büyür)
    if (req.query && req.query.sentences) {
      return res.status(200).json({ success: true, ...await fetchSentences(pool, userId, String(req.query.h || '')) });
    }

    // Sorgular birbirini beklemez (açılış süresi). null = okunamadı, boş liste DÖNMEYİN: istemci "hepsi yeni / hiç yok" sanır.
    const safe = (job, name, other = null) => job.catch(e => { console.warn(name + ' skipped:', e && e.message); return other; });
    // Özet önce, satırlar sonra: arada kelime değişirse cihazda eski özet kalır ve sıradaki açılışta yeniden iner
    const known = String((req.query && req.query.lib) || '');
    let stamp = null, kept = false;
    const visible = async () => {
      stamp = await libraryStamp(pool, userId, await getLibraryOwnerId(pool)).catch(e => { console.warn('Library stamp skipped:', e && e.message); return null; });
      if (stamp) stamp.hash = crypto.createHash('sha1').update(VERSION + stamp.hash).digest('hex').slice(0, 20);
      if (stamp && known === stamp.hash) { kept = true; return []; }      // cihazdaki kopya güncel: kütüphane hiç okunmaz
      const list = await fetchVisibleWords(pool, userId, { order: 'DESC' });   // kendi kelimeleri + ortak kütüphane (salt okunur)
      // YDS alanı atanmamış kendi kelimesi varsa doldur (en çok 400; kalanı sonraki isteklerde), yoksa hiç uğraşma
      if (!list.some(w => !w.is_library && !Number(w.yds_level))) return list;
      try { await backfillYdsLevels(pool, { userId, force: false, maxRows: 400 }); } catch (e) { console.warn('YDS enrichment skipped:', e && e.message); return list; }
      return fetchVisibleWords(pool, userId, { order: 'DESC' });
    };
    const [rows, libraryId, progress, lesson, wrongWords, studyList, days] = await Promise.all([
      visible(),
      getLibraryOwnerId(pool),
      safe(fetchProgress(pool, userId), 'Progress fetch'),
      safe(pool.query('SELECT level_number, level_set FROM lesson_progress WHERE user_id = $1', [userId]), 'Lesson level'),   // "Kolaydan Zora" rozeti
      safe(fetchWrongWords(pool, userId), 'Wrong words'),       // ayrı istek olmasın: ayrı uçlar ayrı ayrı uyanır
      safe(fetchStudyList(pool, userId), 'Study list'),
      safe(fetchStudyDays(pool, userId), 'Study days')
    ]);
    const lr = lesson && lesson.rows[0];
    const lessonLevel = (lr && lr.level_number) || 1, levelReady = !!lr && (lr.level_set === true || lessonLevel > 1);

    // Alan eklenir ya da çıkarılırsa api/_levels.js VERSION'daki sayı artmalı; yoksa cihazlardaki eski kopya kalır
    const toWord = (r) => ({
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
    });

    // Ortak kütüphane herkese aynı gider ve birkaç MB'tır. Cihazda aynısı varsa (?lib=özet) yeniden gönderilmez.
    // Kütüphane sahibi kendi kelimelerini library:false görür; özet bundan etkilenmesin diye işaret istemcide konur.
    const shared = [], own = [];
    rows.forEach(r => (libraryId && (r.is_library || libraryId === userId) ? shared : own).push(toWord(r)));
    shared.forEach(w => { w.library = true; });
    const hash = stamp ? stamp.hash : shared.length ? crypto.createHash('sha1').update(JSON.stringify(shared)).digest('hex').slice(0, 20) : null;
    const same = !!hash && known === hash;
    if (libraryId === userId) shared.forEach(w => { w.library = false; });
    const userWords = same ? own : rows.length === own.length ? own : [...own, ...shared].sort((a, b) => b.id - a.id);

    return res.status(200).json({
      success: true,
      wrong_words: wrongWords,
      study_list: studyList,
      words: userWords,
      count: kept ? stamp.count : rows.length,
      library: hash && { hash, same, own: libraryId === userId },
      lesson_level: lessonLevel,
      level_ready: levelReady,      // seviye biliniyor: test çözülmüş ya da 2. seviyeye ulaşılmış
      days,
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
