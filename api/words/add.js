const { getPool, ensureTables, parseBody } = require('../_db');
const { requireUser } = require('../_auth');
const yds = require('../_yds');

// Sınırlar: tek istek sunucuyu meşgul etmesin, tek hesap depoyu dolduramasın
const MAX_BATCH = 200, MAX_WORDS = 2000;
const text = (v, max) => (typeof v === 'string' ? v : '').trim().slice(0, max);

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const pool = getPool();
  if (!pool) {
    return res.status(500).json({ success: false, error: 'DATABASE_URL is not configured' });
  }

  try {
    await ensureTables();
    const body = parseBody(req);
    const authUser = await requireUser(req, res, pool);
    if (!authUser) return;
    const userId = authUser.id;
    const words = Array.isArray(body.words) ? body.words : [];

    if (!userId) {
      return res.status(401).json({ success: false, error: 'Yetkisiz erişim: user_id gereklidir.' });
    }

    if (words.length === 0) {
      return res.status(400).json({ success: false, error: 'Eklenecek kelime listesi boş.' });
    }

    if (words.length > MAX_BATCH) return res.status(400).json({ success: false, error: `Bir seferde en çok ${MAX_BATCH} kelime eklenebilir.` });
    const have = (await pool.query('SELECT COUNT(*)::int AS c FROM user_words WHERE user_id = $1', [userId])).rows[0].c;
    if (have + words.length > MAX_WORDS) return res.status(400).json({ success: false, error: 'Kelime ekleme sınırına ulaşıldı.' });

    // Filtreleme ve temizleme + YDS sınıflandırması
    const validWords = [];
    for (const w of words) {
      if (!w || typeof w !== 'object') continue;
      const english = text(w.english, 255), turkish = text(w.turkish, 2000), pronunciation = text(w.pronunciation, 255), pos = text(w.pos, 50);
      const enText = text(w.example_en, 1000), trText = text(w.example_tr, 1000);
      if (!english || !turkish) continue;

      // YDS meta alanlarını otomatik üret (kullanıcı vermediyse)
      const cls = yds.classifyWord({ english, turkish, pos, example_en: enText, example_tr: trText }, words);
      const example_en = enText || cls.example_en;
      const example_tr = trText || cls.example_tr;
      const part_of_speech = pos || cls.part_of_speech;
      const yds_level = Number.isInteger(w.yds_level) && w.yds_level >= 1 && w.yds_level <= 5
        ? w.yds_level
        : cls.yds_level;

      validWords.push({
        english, turkish, pronunciation, example_en, example_tr, pos: part_of_speech,
        yds_level, part_of_speech, synonyms: cls.synonyms
      });
    }

    if (validWords.length === 0) {
      return res.status(400).json({ success: false, error: 'Geçerli kelime bulunamadı.' });
    }

    // Toplu ekleme için multi-row parameterized INSERT sorgusu oluşturma
    // Her satır: (user_id, english, turkish, pronunciation, example_en, example_tr, pos, yds_level, part_of_speech, synonyms)
    const valuePlaceholders = [];
    const values = [userId];
    let paramCounter = 2;

    for (const w of validWords) {
      valuePlaceholders.push(
        `($1, $${paramCounter}, $${paramCounter + 1}, $${paramCounter + 2}, $${paramCounter + 3}, $${paramCounter + 4}, $${paramCounter + 5}, $${paramCounter + 6}, $${paramCounter + 7}, $${paramCounter + 8})`
      );
      values.push(
        w.english, w.turkish, w.pronunciation, w.example_en, w.example_tr, w.pos,
        w.yds_level, w.part_of_speech, JSON.stringify(w.synonyms || [])
      );
      paramCounter += 9;
    }

    const insertQuery = `
      INSERT INTO user_words (user_id, english, turkish, pronunciation, example_en, example_tr, pos, yds_level, part_of_speech, synonyms)
      VALUES ${valuePlaceholders.join(', ')}
    `;

    await pool.query(insertQuery, values);

    return res.status(200).json({
      success: true,
      addedCount: validWords.length
    });
  } catch (err) {
    console.error('Batch add words error:', err);
    return res.status(500).json({ success: false, error: 'Kelimeler kaydedilirken bir hata oluştu.' });
  }
};
