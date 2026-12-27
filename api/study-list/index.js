const { getPool, ensureTables, fetchStudyList } = require('../_db');
const { requireUser } = require('../_auth');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const pool = getPool();
  if (!pool) {
    return res.status(200).json({ success: true, studyList: [] });
  }

  try {
    await ensureTables();
    const authUser = await requireUser(req, res, pool);
    if (!authUser) return;
    const userId = authUser.id;
    return res.status(200).json({ success: true, studyList: await fetchStudyList(pool, userId) });
  } catch (err) {
    console.error('Fetch study list error:', err);
    return res.status(500).json({ success: false, error: 'Özel çalışma listesi getirilemedi.', studyList: [] });
  }
};
