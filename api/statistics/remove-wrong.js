const { getPool, ensureTables, parseBody, withUserLock } = require('../_db');
const { requireUser } = require('../_auth');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const pool = getPool();
  if (!pool) {
    return res.status(200).json({ success: true, message: 'Veritabanı bağlantısı yok, yerel simülasyon.' });
  }

  try {
    await ensureTables();
    const body = parseBody(req);
    const authUser = await requireUser(req, res, pool);
    if (!authUser) return;
    const userId = authUser.id;
    const word = (body.word || req.query.word || '').trim().toLowerCase();

    if (!userId || !word) {
      return res.status(400).json({ success: false, error: 'user_id ve word zorunludur.' });
    }

    await withUserLock(pool, userId, async (db) => {
      // Aktif kullanıcının tüm statistics kayıtlarındaki wrong_words/wrong_counts havuzundan bu kelimeyi temizle
      const records = await db.query(
        'SELECT id, wrong_words, wrong_counts FROM user_statistics WHERE user_id = $1',
        [userId]
      );

      for (const row of records.rows) {
        let changed = false;

        let filtered = row.wrong_words;
        if (Array.isArray(row.wrong_words)) {
          filtered = row.wrong_words.filter(w => {
            if (typeof w === 'string') return w.toLowerCase() !== word;
            if (w && w.english) return w.english.toLowerCase() !== word;
            return true;
          });
          changed = filtered.length !== row.wrong_words.length;
        }

        let counts = row.wrong_counts;
        if (counts && typeof counts === 'object' && counts[word] !== undefined) {
          counts = { ...counts };
          delete counts[word];
          changed = true;
        }

        if (changed) {
          await db.query(
            'UPDATE user_statistics SET wrong_words = $1, wrong_counts = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
            [JSON.stringify(filtered || []), JSON.stringify(counts || {}), row.id]
          );
        }
      }
    });
    return res.status(200).json({
      success: true,
      message: `"${word}" zorlu kelimeler havuzundan kalıcı olarak silindi.`,
      word
    });
  } catch (err) {
    console.error('Remove wrong word error:', err);
    return res.status(500).json({ success: false, error: 'Veritabanı silme hatası.' });
  }
};
