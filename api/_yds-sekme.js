// YDS sekmesinin sunucu yanı (yds/OKU.md). Ayrı durur; api/words.js ve api/admin.js yalnızca birer satırla çağırır.
//  yds_state: kullanıcının kararları. item 'w:<kelime>' (k|l|o|b), 'd:<gün>:<cihaz>' (sayılar), 's:<ayar>'. Son yazan kazanır (at).
//  yds_words: yöneticinin yüklediği YDS listesi. Yükleme bitene kadar ready=false durur, eskisi kullanılmaya devam eder.
let made = null;
function tables(pool) {
  if (!made) made = pool.query(`
    CREATE TABLE IF NOT EXISTS yds_state (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      item VARCHAR(270) NOT NULL,
      value JSONB NOT NULL,
      at BIGINT NOT NULL,
      saved BIGINT NOT NULL,
      PRIMARY KEY (user_id, item)
    );
    CREATE INDEX IF NOT EXISTS idx_yds_state_saved ON yds_state(user_id, saved);
    CREATE TABLE IF NOT EXISTS yds_words (
      ready BOOLEAN NOT NULL DEFAULT FALSE,
      pos INTEGER NOT NULL,
      version BIGINT NOT NULL,
      word JSONB NOT NULL,
      PRIMARY KEY (ready, pos)
    );`).catch(e => { made = null; throw e; });
  return made;
}
const listVersion = async (pool) => Number((await pool.query('SELECT version FROM yds_words WHERE ready LIMIT 1')).rows[0]?.version || 0);

// GET /api/words?yds=1&since=…  → kararlar     GET /api/words?yds=liste → kelime listesi
async function get(req, res, pool, userId) {
  await tables(pool);
  res.setHeader('Cache-Control', 'no-store');
  if (req.query.yds === 'liste') {
    const r = await pool.query('SELECT word, version FROM yds_words WHERE ready ORDER BY pos');
    return res.status(200).json({ success: true, version: r.rows.length ? Number(r.rows[0].version) : 0, words: r.rows.map(x => x.word) });
  }
  const since = Math.max(0, Number(req.query.since) || 0), now = Date.now();
  const r = await pool.query('SELECT item, value, at FROM yds_state WHERE user_id = $1 AND saved >= $2', [userId, since]);
  // Aynı anda yazılan kaçmasın diye bir sonraki istek 1 dk geriden okur
  return res.status(200).json({ success: true, items: r.rows.map(x => [x.item, x.value, Number(x.at)]), since: now - 60000, list: await listVersion(pool) });
}

// En iyi sonuç (Quiz, Deneme, Paragraf) ve açılan kilit: yenisi değil büyüğü kalır; geride kalmış cihaz ezemez. Kilitte 1 = hepsi açık. İstemcide: topOf
const top = (t) => `(CASE WHEN ${t}.item !~ '^s:(quiz|den|par|kilit):' OR jsonb_typeof(${t}.value) <> 'number' THEN -1
  WHEN ${t}.item LIKE 's:kilit:%' AND ${t}.value = '1'::jsonb THEN 100 ELSE (${t}.value #>> '{}')::numeric END)`;

// POST /api/words { action: 'yds', items: [[item, value, at], …] }
async function save(res, pool, userId, body) {
  await tables(pool);
  const now = Date.now(), rows = new Map();
  for (const x of (Array.isArray(body.items) ? body.items : []).slice(0, 500)) {
    const [item, value, at] = Array.isArray(x) ? x : [];
    if (typeof item !== 'string' || item.length > 270 || !/^[wds]:./.test(item) || value === undefined || value === null) continue;
    if (JSON.stringify(value).length > 12000 || !(Number(at) > 0)) continue;
    rows.set(item, [item, value, Math.min(Math.round(Number(at)), now + 86400000)]);
  }
  const list = [...rows.values()];
  if (list.length) {
    const n = (await pool.query('SELECT COUNT(*)::int AS n FROM yds_state WHERE user_id = $1', [userId])).rows[0].n;
    if (n > 30000) return res.status(400).json({ success: false, error: 'Kayıt sınırına ulaşıldı.' });
    await pool.query(`INSERT INTO yds_state (user_id, item, value, at, saved)
      SELECT $1, x.item, x.value, x.at, $3 FROM jsonb_to_recordset($2::jsonb) AS x(item text, value jsonb, at bigint)
      ON CONFLICT (user_id, item) DO UPDATE SET value = CASE WHEN ${top('yds_state')} > ${top('EXCLUDED')} THEN yds_state.value ELSE EXCLUDED.value END,
        at = GREATEST(yds_state.at, EXCLUDED.at), saved = EXCLUDED.saved
      WHERE CASE WHEN ${top('yds_state')} >= 0 AND ${top('EXCLUDED')} >= 0 THEN TRUE ELSE yds_state.at <= EXCLUDED.at END`,
    [userId, JSON.stringify(list.map(([item, value, at]) => ({ item, value, at }))), now]);
  }
  return res.status(200).json({ success: true, saved: list.length });
}

// Ortak kütüphaneyi yayındaki listeyle değiştirir (tek işlem). Yalnızca kütüphane sahibinin satırları silinir;
// kişisel kelimelere ve ilerlemeye (kelime adıyla durur) dokunulmaz. Seviye yds_level = 10 + seviye olarak yazılır.
async function replaceLibrary(pool, body, ok, fail, log, libraryId) {
  if (!libraryId) return fail(400, 'Ortak kütüphane tanımlı değil.');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(748201)');   // aynı anda ikinci bir değiştirme kütüphaneyi ikiye katlamasın
    const n = (await client.query('SELECT COUNT(*)::int AS n FROM yds_words WHERE ready')).rows[0].n;
    if (!n || n !== Number(body.total)) { await client.query('ROLLBACK'); return fail(400, 'Önce listeyi yükleyin.'); }
    const removed = (await client.query('DELETE FROM user_words WHERE user_id = $1', [libraryId])).rowCount;
    await client.query(`INSERT INTO user_words (user_id, english, turkish, synonyms, antonyms, yds_level, sentence)
      SELECT $1, word->>'en', word->>'tr', COALESCE(word->'syn', '[]'::jsonb), COALESCE(word->'ant', '[]'::jsonb), 10 + (word->>'lv')::int, NULLIF(word->'s', 'null'::jsonb)
        FROM yds_words WHERE ready ORDER BY pos`, [libraryId]);
    await client.query('COMMIT');
    await log('library_replace', `${removed} silindi, ${n} eklendi`);
    return ok({ removed, total: n });
  } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e; } finally { client.release(); }
}

// Yönetici: { action: 'yds_list', step: 'start' | 'add' | 'finish' | 'replace', from, words, total }. Kütüphaneye yalnızca 'replace' dokunur.
async function admin(pool, body, ok, fail, log, libraryId) {
  await tables(pool);
  if (body.step === 'replace') return replaceLibrary(pool, body, ok, fail, log, libraryId);
  if (body.step === 'start') { await pool.query('DELETE FROM yds_words WHERE NOT ready'); return ok({}); }
  if (body.step === 'add') {
    const from = Number(body.from), words = Array.isArray(body.words) ? body.words : [];
    if (!Number.isInteger(from) || from < 0 || from > 50000 || !words.length || words.length > 500) return fail(400, 'Geçersiz paket.');
    const text = (v, n) => typeof v === 'string' && v.trim() && v.length <= n;
    const names = (l) => (Array.isArray(l) ? l : []).filter(x => text(x, 120)).slice(0, 8);
    const clean = words.map((w, i) => {
      const s = w && w.s;
      if (!w || !text(w.en, 255) || !text(w.tr, 2000) || !(w.lv >= 1 && w.lv <= 5)) return null;
      const good = Array.isArray(s) && text(s[0], 600) && s[0].split('_').length === 2 && text(s[1], 600) && Array.isArray(s[2]) && s[2].length === 3 && s[2].every(d => text(d, 120)) && text(s[3], 255);
      return { pos: from + i, word: { en: w.en.trim(), tr: w.tr.trim(), lv: Math.round(w.lv), syn: names(w.syn), ant: names(w.ant), s: good ? s.slice(0, 4) : null } };
    });
    if (clean.includes(null)) return fail(400, `Dosyada eksik kayıt var (${from + clean.indexOf(null) + 1}. kelime).`);
    await pool.query(`INSERT INTO yds_words (ready, pos, version, word) SELECT FALSE, x.pos, 0, x.word FROM jsonb_to_recordset($1::jsonb) AS x(pos int, word jsonb)
      ON CONFLICT (ready, pos) DO UPDATE SET word = EXCLUDED.word`, [JSON.stringify(clean)]);
    return ok({ added: clean.length });
  }
  if (body.step === 'finish') {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const n = (await client.query('SELECT COUNT(*)::int AS n FROM yds_words WHERE NOT ready')).rows[0].n;
      if (!n || n !== Number(body.total)) { await client.query('ROLLBACK'); return fail(400, 'Liste eksik geldi, yeniden yükleyin.'); }
      await client.query('DELETE FROM yds_words WHERE ready');
      await client.query('UPDATE yds_words SET ready = TRUE, version = $1 WHERE NOT ready', [Date.now()]);
      await client.query('COMMIT');
      await log('yds_list', `${n} kelime`);
      return ok({ total: n });
    } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e; } finally { client.release(); }
  }
  return fail(400, 'Geçersiz işlem.');
}

// Panelde düzeltilen anlam, çalışılan listeye de geçer; yoksa düzeltme yalnızca Sözlük'te görünürdü. Aynı başlık iki kez varsa yalnızca eski anlamı tutan satır değişir.
// Kelimenin İngilizcesi burada DEĞİŞMEZ: kararlar kelimenin adıyla durur, ad değişirse öğrenilmiş kelime yeni görünürdü.
async function fixMeaning(pool, english, before, turkish) {
  await tables(pool);
  const r = await pool.query(`UPDATE yds_words y SET word = jsonb_set(word, '{tr}', to_jsonb($3::text)) WHERE ready AND LOWER(word->>'en') = LOWER($1) AND word->>'tr' <> $3
    AND (word->>'tr' = $2 OR (SELECT COUNT(*) FROM yds_words z WHERE z.ready AND LOWER(z.word->>'en') = LOWER($1)) = 1)`, [english.trim(), before, turkish]);
  if (r.rowCount) await pool.query('UPDATE yds_words SET version = GREATEST(version + 1, $1) WHERE ready', [Date.now()]);
  return r.rowCount;
}

// Fotoğraftan kelimeler bölümü hangi hesapta görünür (item 's:foto'); listeler 's:foto:<kimlik>' kayıtlarıdır
async function setPhoto(pool, userId, on) {
  await tables(pool);
  await pool.query(`INSERT INTO yds_state (user_id, item, value, at, saved) VALUES ($1, 's:foto', $2::jsonb, $3, $3)
    ON CONFLICT (user_id, item) DO UPDATE SET value = EXCLUDED.value, at = GREATEST(yds_state.at + 1, EXCLUDED.at), saved = EXCLUDED.saved`, [userId, on ? '1' : '0', Date.now()]);
}
async function hasPhoto(pool, userId) {
  await tables(pool);
  return (await pool.query("SELECT 1 FROM yds_state WHERE user_id = $1 AND item = 's:foto' AND value = '1'::jsonb", [userId])).rowCount > 0;
}

module.exports = { get, save, admin, fixMeaning, setPhoto, hasPhoto };
