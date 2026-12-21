const { getPool, ensureTables, parseBody, backfillYdsLevels, fetchVisibleWords, fetchProgress, saveProgress } = require('./_db');
const { requireUser } = require('./_auth');
const sentences = require('./_sentences');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  // GET  /api/words                         → kelimeler (kendi + kütüphane) + kullanıcının ilerleme kayıtları
  // POST /api/words { action: 'progress', items: [...] } → hafıza motoru ilerlemesini kaydet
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

  try {
    await ensureTables();
    const authUser = await requireUser(req, res, pool);
    if (!authUser) return;
    const userId = authUser.id;

    if (req.method === 'POST') {
      const body = parseBody(req);
      if (typeof body.action === 'string' && body.action.startsWith('sentences_')) {
        return handleSentences(pool, userId, body, res);
      }
      if (body.action !== 'progress') {
        return res.status(400).json({ success: false, error: 'Geçersiz işlem.' });
      }
      const saved = await saveProgress(pool, userId, body.items);
      return res.status(200).json({ success: true, saved });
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
      yds_level: Number(r.yds_level) >= 1 && Number(r.yds_level) <= 5 ? Number(r.yds_level) : 1,
      part_of_speech: r.part_of_speech || r.pos || '',
      synonyms: Array.isArray(r.synonyms) ? r.synonyms : [],
      library: !!r.is_library
    }));

    let progress = {};
    try {
      progress = await fetchProgress(pool, userId);
    } catch (progErr) {
      console.warn('Progress fetch skipped:', progErr && progErr.message);
    }

    return res.status(200).json({
      success: true,
      words: userWords,
      count: userWords.length,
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

// YDS cümle bankası işlemleri (POST /api/words { action: 'sentences_*' })
//   sentences_status   → üretim durumu (herkes)
//   sentences_bank     → oyunlar için geçerli cümleler (herkes; yalnızca gördüğü kelimeler)
//   sentences_list     → inceleme listesi (kütüphane sahibi)
//   sentences_generate → eksiklerden bir parti üret (kütüphane sahibi + ANTHROPIC_API_KEY)
//   sentences_update   → hatalı işaretle / geri al / yeniden üret (kütüphane sahibi)
async function handleSentences(pool, userId, body, res) {
  try {
    switch (body.action) {
      case 'sentences_status':
        return res.status(200).json({ success: true, status: await sentences.sentenceStatus(pool, userId) });
      case 'sentences_bank':
        return res.status(200).json({ success: true, sentences: await sentences.sentenceBank(pool, userId) });
      case 'sentences_list': {
        const status = await sentences.sentenceStatus(pool, userId);
        if (!status.can_generate) return res.status(403).json({ success: false, error: 'Yalnızca kütüphane sahibi.' });
        const items = await sentences.listSentences(pool, userId, body);
        return res.status(200).json({ success: true, items });
      }
      case 'sentences_generate': {
        const result = await sentences.generateBatch(pool, userId, { limit: body.limit });
        return res.status(200).json({ success: true, ...result });
      }
      case 'sentences_update': {
        const result = await sentences.updateSentence(pool, userId, body);
        return res.status(200).json({ success: true, ...result });
      }
      default:
        return res.status(400).json({ success: false, error: 'Geçersiz işlem.' });
    }
  } catch (err) {
    const code = err && err.status ? err.status : 502;
    console.error('Sentence bank error:', err && err.message);
    return res.status(code).json({ success: false, error: (err && err.message) || 'Cümle bankası hatası.' });
  }
}
