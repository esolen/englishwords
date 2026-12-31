// POST /api/admin  — YÖNETİM PANELİ (yalnızca yönetici)
// ---------------------------------------------------------------------------
// Yönetici, Vercel ortam değişkeni ADMIN_USERNAME ile belirlenen hesaptır; isim kodda
// yazmaz. Her istek Bearer oturumu + yönetici kontrolünden (requireAdmin) geçer.
// Kütüphane işlemleri YALNIZCA LIBRARY_OWNER_USERNAME hesabının satırlarına yapılır.
// Değişiklik yapan her işlem admin_log tablosuna yazılır.
//
//   { action: 'overview' }                                → sayılar + son işlemler
//   { action: 'users' }                                   → kullanıcı listesi
//   { action: 'user_detail', user_id }                    → kelimeleri ve kişisel ilerlemesi
//   { action: 'set_password', user_id, new_password }     → şifre belirle (oturumlar kapanır)
//   { action: 'send_reset', user_id }                     → doğrulanmış e-postasına yenileme bağlantısı
//   { action: 'logout_user', user_id }                    → tüm oturumlarını kapat
//   { action: 'set_disabled', user_id, disabled }         → hesabı dondur / aç
//   { action: 'delete_user', user_id, confirm_username }  → hesabı ve tüm verisini sil
//   { action: 'library_list' }
//   { action: 'library_add', words: [{english, turkish, ...}] }
//   { action: 'library_update', id, english, turkish, pronunciation, example_en, example_tr, yds_level? }  (seviye yalnızca elle değiştirildiyse gönderilir)
//   { action: 'library_delete', ids: [..] }
//   { action: 'library_import', entries: [{english, turkish, synonyms, antonyms}], dry_run }
//        → sözlük içe aktarma (en çok 400/istek). Yeni kelime eklenir; kütüphanede zaten olan kelimenin
//          ANLAMINA DOKUNULMAZ, yalnızca eksik eş/zıt anlamlıları eklenir. dry_run: yalnızca sayar.
//   { action: 'log' }                                     → son 200 yönetici işlemi
// Not: Vercel Hobby planı 12 fonksiyon sınırı nedeniyle tüm yönetim işlemleri bu tek uçtadır.
const { getPool, ensureTables, parseBody, getLibraryOwnerId } = require('./_db');
const auth = require('./_auth');
const mail = require('./_mail');
const yds = require('./_yds');
const ydsSekme = require('./_yds-sekme');
const { MANUAL, levelOf } = require('./_levels');

const clean = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

async function logAction(pool, admin, action, target, detail) {
  try {
    await pool.query(
      'INSERT INTO admin_log (admin_username, action, target, detail) VALUES ($1, $2, $3, $4)',
      [admin.username, action, clean(target, 255), clean(detail, 2000)]
    );
  } catch (e) {
    console.warn('admin_log yazılamadı:', e && e.message);
  }
}

async function loadTarget(pool, body) {
  const id = parseInt(body.user_id, 10);
  if (!Number.isInteger(id) || id <= 0) return null;
  const r = await pool.query('SELECT id, username, email, pending_email, email_verified, disabled FROM users WHERE id = $1', [id]);
  return r.rows[0] || null;
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method Not Allowed' });

  const pool = getPool();
  if (!pool) return res.status(500).json({ success: false, error: 'Veritabanı bağlantısı yapılandırılmamış.' });

  try {
    await ensureTables();
    const admin = await auth.requireAdmin(req, res, pool);
    if (!admin) return;
    const body = parseBody(req);
    const action = String(body.action || '');
    const libraryId = await getLibraryOwnerId(pool);
    const ok = (data) => res.status(200).json(Object.assign({ success: true }, data));
    const fail = (code, error) => res.status(code).json({ success: false, error });

    if (action === 'yds_list') return await ydsSekme.admin(pool, body, ok, fail, (a, t) => logAction(pool, admin, a, t, ''), libraryId);

    // ------------------------------------------------------------------ özet
    if (action === 'overview') {
      const c = (await pool.query(`
        SELECT (SELECT COUNT(*) FROM users)::int AS users,
               (SELECT COUNT(*) FROM users WHERE disabled)::int AS disabled,
               (SELECT COUNT(*) FROM users WHERE last_login_at > CURRENT_TIMESTAMP - interval '7 days')::int AS active7,
               (SELECT COUNT(*) FROM users WHERE created_at > CURRENT_TIMESTAMP - interval '7 days')::int AS new7,
               (SELECT COUNT(*) FROM users WHERE email_verified)::int AS with_email,
               (SELECT COUNT(*) FROM user_words WHERE user_id = $1)::int AS library_words`, [libraryId || 0])).rows[0];
      const log = (await pool.query('SELECT admin_username, action, target, detail, created_at FROM admin_log ORDER BY id DESC LIMIT 8')).rows;
      return ok({
        counts: c, log,
        library_configured: !!libraryId,
        mail_enabled: mail.mailConfigured()
      });
    }

    // ------------------------------------------------------------- kullanıcılar
    if (action === 'users') {
      const r = await pool.query(`
        SELECT u.id, u.username, u.email, u.email_verified, u.pending_email, u.disabled,
               u.created_at, u.last_login_at,
               (SELECT COUNT(*) FROM user_words w WHERE w.user_id = u.id)::int AS own_words,
               (SELECT COUNT(*) FROM user_study_list s WHERE s.user_id = u.id)::int AS study_count,
               (SELECT COUNT(*) FROM word_progress p WHERE p.user_id = u.id)::int AS progress_count,
               (SELECT COUNT(*) FROM user_sessions x WHERE x.user_id = u.id AND x.expires_at > CURRENT_TIMESTAMP)::int AS sessions
          FROM users u ORDER BY u.last_login_at DESC NULLS LAST, u.id DESC`);
      return ok({
        users: r.rows.map(u => Object.assign(u, {
          is_admin: auth.isAdminUsername(u.username),
          is_library_owner: !!libraryId && u.id === libraryId
        }))
      });
    }

    if (action === 'user_detail') {
      const t = await loadTarget(pool, body);
      if (!t) return fail(404, 'Kullanıcı bulunamadı.');
      const [words, study, stats, progress, lesson] = await Promise.all([
        pool.query('SELECT id, english, turkish, created_at FROM user_words WHERE user_id = $1 ORDER BY id DESC LIMIT 2000', [t.id]),
        pool.query('SELECT english, created_at FROM user_study_list WHERE user_id = $1 ORDER BY english', [t.id]),
        pool.query('SELECT game_type, score, wrong_words, updated_at FROM user_statistics WHERE user_id = $1 ORDER BY updated_at DESC', [t.id]),
        pool.query(`SELECT word_key, stage, due_at, streak, correct_total, wrong_total, last_seen_at
                      FROM word_progress WHERE user_id = $1 ORDER BY last_seen_at DESC NULLS LAST LIMIT 3000`, [t.id]),
        pool.query('SELECT level_number, completed_word_ids FROM lesson_progress WHERE user_id = $1', [t.id])
      ]);
      const hard = new Set();
      stats.rows.forEach(r => (Array.isArray(r.wrong_words) ? r.wrong_words : []).forEach(w => {
        const k = typeof w === 'string' ? w : (w && w.english);
        if (k) hard.add(String(k).toLowerCase());
      }));
      const stages = [0, 0, 0, 0, 0];
      progress.rows.forEach(p => { const s = Math.max(0, Math.min(4, Number(p.stage) || 0)); stages[s]++; });
      await logAction(pool, admin, 'view_user', t.username, 'ilerleme görüntülendi');
      return ok({
        user: t,
        photo: await ydsSekme.hasPhoto(pool, t.id),
        own_words: words.rows,
        study_list: study.rows.map(r => r.english),
        hard_words: Array.from(hard).sort(),
        games: stats.rows.filter(r => r.game_type !== 'difficult_words').map(r => ({ game_type: r.game_type, score: r.score, updated_at: r.updated_at })),
        progress: progress.rows,
        stages,
        lesson_level: lesson.rows[0] ? lesson.rows[0].level_number : null
      });
    }

    if (['set_password', 'send_reset', 'logout_user', 'set_disabled', 'set_photo', 'delete_user'].includes(action)) {
      const t = await loadTarget(pool, body);
      if (!t) return fail(404, 'Kullanıcı bulunamadı.');
      const self = t.id === admin.id;

      if (action === 'set_password') {
        const next = String(body.new_password || '');
        const err = auth.passwordPolicyError(next);
        if (err) return fail(400, err);
        await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await auth.hashPassword(next), t.id]);
        await pool.query('DELETE FROM user_sessions WHERE user_id = $1', [t.id]);
        await auth.clearAttempts(pool, 'login_user', t.username);
        await logAction(pool, admin, 'set_password', t.username, '');
        return ok({ message: `${t.username} için yeni şifre kaydedildi. Açık oturumları kapatıldı.` });
      }

      if (action === 'send_reset') {
        if (!mail.mailConfigured()) return fail(503, 'E-posta gönderimi ayarlı değil (SMTP_USER / SMTP_PASS).');
        if (!t.email_verified || !t.email) return fail(400, 'Bu kullanıcının doğrulanmış bir e-postası yok. "Şifre belirle" seçeneğini kullan.');
        await pool.query(`DELETE FROM email_tokens WHERE user_id = $1 AND purpose = 'reset' AND used_at IS NULL`, [t.id]);
        const token = await auth.createEmailToken(pool, t.id, 'reset', t.email, 30);
        try {
          await mail.sendPasswordReset(t.email, t.username, token);
        } catch (e) {
          console.error('Yönetici yenileme e-postası gönderilemedi:', e && e.message);
          return fail(502, 'E-posta gönderilemedi.');
        }
        await logAction(pool, admin, 'send_reset', t.username, t.email);
        return ok({ message: `${t.email} adresine şifre yenileme bağlantısı gönderildi.` });
      }

      if (action === 'logout_user') {
        const r = await pool.query('DELETE FROM user_sessions WHERE user_id = $1', [t.id]);
        await logAction(pool, admin, 'logout_user', t.username, `${r.rowCount} oturum`);
        return ok({ message: `${t.username}: ${r.rowCount} oturum kapatıldı.` });
      }

      if (action === 'set_disabled') {
        if (self) return fail(400, 'Kendi hesabını donduramazsın.');
        const disabled = !!body.disabled;
        await pool.query('UPDATE users SET disabled = $1 WHERE id = $2', [disabled, t.id]);
        if (disabled) await pool.query('DELETE FROM user_sessions WHERE user_id = $1', [t.id]);
        await logAction(pool, admin, disabled ? 'disable_user' : 'enable_user', t.username, '');
        return ok({ message: disabled ? `${t.username} donduruldu; giriş yapamaz.` : `${t.username} yeniden açıldı.` });
      }

      // Yalnızca açılan hesapta görünen bölüm: Fotoğraftan kelimeler
      if (action === 'set_photo') {
        await ydsSekme.setPhoto(pool, t.id, !!body.on);
        await logAction(pool, admin, body.on ? 'photo_on' : 'photo_off', t.username, '');
        return ok({ message: `${t.username}: Fotoğraftan kelimeler ${body.on ? 'açıldı' : 'kapatıldı'}. Uygulamayı yeniden açınca görünür.` });
      }

      if (action === 'delete_user') {
        if (self) return fail(400, 'Kendi hesabını buradan silemezsin.');
        if (libraryId && t.id === libraryId) return fail(400, 'Bu hesap ortak kütüphanenin sahibi. Silinirse tüm kütüphane kelimeleri de silinir; bu işlem panelden yapılamaz.');
        if (String(body.confirm_username || '').trim().toLowerCase() !== t.username) {
          return fail(400, 'Onay için kullanıcı adını aynen yazmalısın.');
        }
        await auth.forgetUser(pool, t);
        await logAction(pool, admin, 'delete_user', '(silinen hesap)', '');   // gizlilik sayfası: silinen hesabın bilgisi tutulmaz
        return ok({ message: `${t.username} ve tüm verileri silindi.` });
      }
    }

    // ---------------------------------------------------------------- kütüphane
    if (action.startsWith('library_')) {
      if (!libraryId) return fail(400, 'Ortak kütüphane tanımlı değil (Vercel: LIBRARY_OWNER_USERNAME).');

      if (action === 'library_list') {
        // after_import: kelime, ilk sözlük içe aktarmasından sonra mı eklendi? "Fazlalıkları sil" yalnızca bunları seçebilir.
        // Tarih bilinmiyorsa FALSE (dokunma). "Listeyle değiştir" bütün satırları yeniden yazar: ondan önce gelenler (yani listenin kendisi) seçilemez. to_jsonb: created_at sütunu olmayan eski tabloda sorgu hata vermesin.
        const r = await pool.query(
          `SELECT id, english, turkish, pronunciation, example_en, example_tr, yds_level, part_of_speech, synonyms, antonyms,
                  COALESCE((to_jsonb(user_words)->>'created_at')::timestamptz >=
                    (SELECT MIN(created_at) FROM admin_log WHERE action = 'library_import') - INTERVAL '1 minute', FALSE)
                      AND (to_jsonb(user_words)->>'created_at')::timestamptz > COALESCE((SELECT MAX(created_at) FROM admin_log WHERE action = 'library_replace'), '-infinity') AS after_import
             FROM user_words WHERE user_id = $1 ORDER BY english ASC, id ASC`, [libraryId]);
        return ok({ words: r.rows.map(w => ({ ...w, yds_level: levelOf(w) })) });
      }

      if (action === 'library_add') {
        const input = (Array.isArray(body.words) ? body.words : []).slice(0, 1000);
        const existing = new Set((await pool.query('SELECT english, turkish FROM user_words WHERE user_id = $1', [libraryId]))
          .rows.map(w => (w.english + '|' + w.turkish).toLowerCase()));
        let added = 0, skipped = 0;
        for (const w of input) {
          const english = clean(w && w.english, 255), turkish = clean(w && w.turkish, 2000);
          if (!english || !turkish) { skipped++; continue; }
          const key = (english + '|' + turkish).toLowerCase();
          if (existing.has(key)) { skipped++; continue; }
          existing.add(key);
          const cls = yds.classifyWord({ english, turkish, pos: clean(w.pos, 50) }, []);
          await pool.query(
            `INSERT INTO user_words (user_id, english, turkish, pronunciation, example_en, example_tr, pos, yds_level, part_of_speech, synonyms)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [libraryId, english, turkish, clean(w.pronunciation, 255),
             clean(w.example_en, 2000) || cls.example_en, clean(w.example_tr, 2000) || cls.example_tr,
             cls.part_of_speech, cls.yds_level, cls.part_of_speech, JSON.stringify(cls.synonyms || [])]
          );
          added++;
        }
        await logAction(pool, admin, 'library_add', `${added} kelime`, input.slice(0, 20).map(w => w && w.english).join(', '));
        return ok({ added, skipped });
      }

      if (action === 'library_import') {
        const dryRun = !!body.dry_run;
        const norm = (v) => String(v == null ? '' : v).normalize('NFC').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
        // "a great deal (of)" = "a great deal of". Parantezli kısım ATILMAZ: "aim (at)" (hedeflemek) ile
        // "aim" (hedef) farklı kelimelerdir; biri diğerinin yerine geçmemeli.
        const variants = (en) => {
          const k = norm(en);
          return Array.from(new Set([k, norm(k.replace(/[()]/g, ''))])).filter(Boolean);
        };
        const cleanList = (arr) => {
          const out = [];
          for (const x of (Array.isArray(arr) ? arr : []).slice(0, 30)) {
            const v = clean(x, 120);
            if (v && !out.some(o => norm(o) === norm(v))) out.push(v);
          }
          return out;
        };
        const entries = (Array.isArray(body.entries) ? body.entries : []).slice(0, 400);

        const rows = (await pool.query(
          'SELECT id, english, synonyms, antonyms FROM user_words WHERE user_id = $1', [libraryId])).rows;
        const byKey = new Map();
        for (const r of rows) {
          for (const k of variants(r.english)) {
            if (!byKey.has(k)) byKey.set(k, []);
            byKey.get(k).push(r);
          }
        }

        const toInsert = [];
        const updates = new Map();   // id → { synonyms, antonyms, english, added: [] }
        let unchanged = 0, invalid = 0;
        const samples = { added: [], enriched: [] };
        const seenNew = new Map();   // varyant anahtarı → eklenecek kayıt
        for (const e of entries) {
          const english = clean(e && e.english, 255), turkish = clean(e && e.turkish, 2000);
          if (!english || !turkish) { invalid++; continue; }
          const syn = cleanList(e.synonyms), ant = cleanList(e.antonyms);
          const hits = [];
          for (const k of variants(english)) for (const r of (byKey.get(k) || [])) if (!hits.includes(r)) hits.push(r);
          if (!hits.length) {
            // Aynı içe aktarmada "a great deal (of)" / "a great deal of" gibi ikinci yazım: tek kelime olarak birleştir.
            const pending = variants(english).map(k => seenNew.get(k)).find(Boolean);
            if (pending) {
              for (const x of syn) if (!pending.syn.some(y => norm(y) === norm(x))) pending.syn.push(x);
              for (const x of ant) if (!pending.ant.some(y => norm(y) === norm(x))) pending.ant.push(x);
              unchanged++;
              continue;
            }
            const item = { english, turkish, syn, ant };
            for (const k of variants(english)) seenNew.set(k, item);
            toInsert.push(item);
            if (samples.added.length < 15) samples.added.push(`${english} = ${turkish}`);
            continue;
          }
          let changed = false;
          for (const r of hits) {
            const u = updates.get(r.id) || {
              english: r.english,
              synonyms: Array.isArray(r.synonyms) ? r.synonyms.slice() : [],
              antonyms: Array.isArray(r.antonyms) ? r.antonyms.slice() : [],
              added: []
            };
            const self = norm(r.english);
            for (const s of syn) {
              if (norm(s) !== self && !u.synonyms.some(x => norm(x) === norm(s))) { u.synonyms.push(s); u.added.push(s); changed = true; }
            }
            for (const a of ant) {
              if (norm(a) !== self && !u.antonyms.some(x => norm(x) === norm(a))) { u.antonyms.push(a); u.added.push('≠' + a); changed = true; }
            }
            if (u.added.length) updates.set(r.id, u);
          }
          if (!changed) unchanged++;
        }
        for (const [, u] of updates) {
          if (samples.enriched.length < 15) samples.enriched.push(`${u.english}: + ${u.added.join(', ')}`);
        }
        const enrichedIds = Array.from(updates.keys());

        if (!dryRun) {
          if (toInsert.length) {
            const cols = { en: [], tr: [], lvl: [], pos: [], syn: [], ant: [] };
            for (const w of toInsert) {
              const cls = yds.classifyWord({ english: w.english, turkish: w.turkish }, []);
              cols.en.push(w.english); cols.tr.push(w.turkish);
              cols.lvl.push(cls.yds_level); cols.pos.push(cls.part_of_speech || '');
              cols.syn.push(JSON.stringify(w.syn)); cols.ant.push(JSON.stringify(w.ant));
            }
            // Otomatik örnek cümle ÜRETİLMEZ (motorun cümleleri güvenilir değil); boş bırakılır.
            await pool.query(
              `INSERT INTO user_words (user_id, english, turkish, pronunciation, example_en, example_tr, pos, yds_level, part_of_speech, synonyms, antonyms)
               SELECT $1, t.en, t.tr, '', '', '', t.pos, t.lvl, t.pos, t.syn::jsonb, t.ant::jsonb
                 FROM unnest($2::text[], $3::text[], $4::int[], $5::text[], $6::text[], $7::text[]) AS t(en, tr, lvl, pos, syn, ant)`,
              [libraryId, cols.en, cols.tr, cols.lvl, cols.pos, cols.syn, cols.ant]
            );
          }
          if (enrichedIds.length) {
            await pool.query(
              `UPDATE user_words AS uw SET synonyms = v.syn::jsonb, antonyms = v.ant::jsonb
                 FROM unnest($2::int[], $3::text[], $4::text[]) AS v(id, syn, ant)
                WHERE uw.id = v.id AND uw.user_id = $1`,
              [libraryId, enrichedIds, enrichedIds.map(id => JSON.stringify(updates.get(id).synonyms)),
               enrichedIds.map(id => JSON.stringify(updates.get(id).antonyms))]
            );
          }
          if (toInsert.length || enrichedIds.length) {
            await logAction(pool, admin, 'library_import', `${toInsert.length} yeni, ${enrichedIds.length} zenginleştirildi`,
              [...samples.added.slice(0, 8), ...samples.enriched.slice(0, 8)].join(' | '));
          }
        }
        return ok({ dry_run: dryRun, added: toInsert.length, enriched: enrichedIds.length, unchanged, invalid, samples });
      }

      if (action === 'library_update') {
        const id = parseInt(body.id, 10);
        const english = clean(body.english, 255), turkish = clean(body.turkish, 2000);
        if (!english || !turkish) return fail(400, 'İngilizce ve Türkçe alanları boş olamaz.');
        const lvl = parseInt(body.yds_level, 10);
        const before = (await pool.query('SELECT english, turkish FROM user_words WHERE id = $1 AND user_id = $2', [id, libraryId])).rows[0];
        if (!before) return fail(404, 'Kelime kütüphanede bulunamadı.');
        await pool.query(
          `UPDATE user_words SET english = $1, turkish = $2, pronunciation = $3, example_en = $4, example_tr = $5,
                  yds_level = CASE WHEN $6::int > 0 THEN $6::int ELSE yds_level END
            WHERE id = $7 AND user_id = $8`,
          [english, turkish, clean(body.pronunciation, 255), clean(body.example_en, 2000), clean(body.example_tr, 2000),
           lvl >= 1 && lvl <= 5 ? MANUAL + lvl : 0, id, libraryId]
        );
        await logAction(pool, admin, 'library_update', english, `${before.english} = ${before.turkish}  →  ${english} = ${turkish}`);
        // Adı değişen kelimenin yazılı cümlesi eski adı sorardı: kaldırılır (cümle bankasına ya da anlam sorusuna döner). Yalnızca parantez, boşluk farkıysa kalır.
        const plain = (t) => String(t).toLowerCase().replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
        const renamed = before.english.trim().toLowerCase() !== english.toLowerCase();
        const cut = renamed && plain(before.english) !== plain(english) ? (await pool.query('UPDATE user_words SET sentence = NULL WHERE id = $1 AND user_id = $2 AND sentence IS NOT NULL', [id, libraryId])).rowCount : 0;
        if (before.turkish !== turkish) await ydsSekme.fixMeaning(pool, before.english, before.turkish, turkish).catch(e => console.warn('Atölye listesi güncellenemedi:', e && e.message));
        return ok({ message: renamed ? `Kelime güncellendi. İngilizcesi Atölye'de eski yazımıyla kalır.${cut ? ' Eski yazımı soran örnek cümlesi kaldırıldı.' : ''}` : 'Kelime güncellendi.' });
      }

      if (action === 'library_delete') {
        const ids = (Array.isArray(body.ids) ? body.ids : []).map(v => parseInt(v, 10)).filter(n => Number.isInteger(n) && n > 0).slice(0, 1000);
        if (!ids.length) return fail(400, 'Silinecek kelime seçilmedi.');
        const r = await pool.query('DELETE FROM user_words WHERE user_id = $1 AND id = ANY($2::int[]) RETURNING english', [libraryId, ids]);
        await logAction(pool, admin, 'library_delete', `${r.rowCount} kelime`, r.rows.slice(0, 30).map(x => x.english).join(', '));
        return ok({ deleted: r.rowCount });
      }
    }

    // ------------------------------------------------- kelime hata bildirimleri
    // Kimin bildirdiği dönmez; yalnızca kaç kişi, hangi neden ve hangi cümle.
    if (action === 'report_list') {
      const r = await pool.query(`
        SELECT r.word_key, r.reason, COUNT(*)::int AS people, MAX(r.created_at) AS last_at,
               ARRAY_REMOVE(ARRAY_AGG(DISTINCT r.sentence_no), NULL) AS sentences,
               (SELECT STRING_AGG(w.turkish, ' | ' ORDER BY w.id) FROM user_words w WHERE w.user_id = $1 AND LOWER(TRIM(w.english)) = r.word_key) AS turkish,
               (SELECT MIN(w.id) FROM user_words w WHERE w.user_id = $1 AND LOWER(TRIM(w.english)) = r.word_key) AS word_id
          FROM word_reports r GROUP BY r.word_key, r.reason ORDER BY MAX(r.created_at) DESC LIMIT 500`, [libraryId || 0]);
      return ok({ reports: r.rows });
    }
    if (action === 'report_close') {
      const key = String(body.word_key || '').slice(0, 255);
      const r = await pool.query('DELETE FROM word_reports WHERE word_key = $1', [key]);
      if (!r.rowCount) return fail(404, 'Bildirim bulunamadı.');
      await logAction(pool, admin, 'report_close', key, `${r.rowCount} bildirim`);
      return ok({ closed: r.rowCount });
    }

    if (action === 'log') {
      const r = await pool.query('SELECT admin_username, action, target, detail, created_at FROM admin_log ORDER BY id DESC LIMIT 200');
      return ok({ log: r.rows });
    }

    return fail(400, 'Geçersiz işlem.');
  } catch (err) {
    console.error('Admin error:', err);
    return res.status(500).json({ success: false, error: 'Yönetim işlemi sırasında bir sunucu hatası oluştu.' });
  }
};
