// POST /api/auth/login
//   { username, password }                       → giriş (username: kullanıcı adı ya da e-posta), oturum anahtarı döner
//   { action: 'logout' }            (Bearer)     → oturumu sonlandırır
//   { action: 'change_password', current_password, new_password } (Bearer)
//   { action: 'account' }                           (Bearer) → kullanıcı adı + e-posta durumu
//   { action: 'set_email', email, password? }       (Bearer) → doğrulama bağlantısı gönderir; doğrulanmış adres varsa şifre ister
//   { action: 'remove_email', password }            (Bearer)
//   { action: 'verify_email', token }                         → e-postayı hesaba bağlar
//   { action: 'request_reset', identifier }                   → e-posta veya kullanıcı adı; yenileme bağlantısı
//   { action: 'reset_password', token, new_password }         → yeni şifre, oturum açar
//   { action: 'delete_account', password }                    → (oturumlu) hesabı ve bütün verisini kalıcı siler
// Not: Vercel Hobby planında en fazla 12 sunucu fonksiyonu olabildiği için
// çıkış ve şifre değiştirme ayrı dosya yerine bu uçta işlenir.
const { getPool, ensureTables, parseBody, getLibraryOwnerId } = require('../_db');
const auth = require('../_auth');
const mail = require('../_mail');

// Hiçbir şifreyle eşleşmeyen kayıt (hesap yokken de aynı hesaplama yapılsın diye)
const NOBODY = `scrypt$16384$8$1$${Buffer.alloc(16).toString('base64')}$${Buffer.alloc(64).toString('base64')}`;

// Kayıtlı adres şifre yenilemenin anahtarıdır: açık kalan bir telefondan değiştirilmesin ya da kaldırılmasın diye şifre sorulur.
// Doğrulanmamış (bekleyen) adres de öyledir: hiç doğrulanmış adres yoksa yenileme bağlantısı ona gider. Aynı bekleyen adrese
// bağlantıyı yeniden göndermek (same) ve hiç adresi olmayanın eklemesi şifre istemez. Sınır, şifre değiştirmeyle ortaktır.
// true = sürsün; değilse yanıt verilmiştir.
async function emailGuard(pool, res, user, password, same = '') {
  const row = (await pool.query('SELECT password_hash, email_verified, pending_email FROM users WHERE id = $1', [user.id])).rows[0];
  if (row && !row.email_verified && (!row.pending_email || (same && row.pending_email.toLowerCase() === same.toLowerCase()))) return true;
  const deny = (code, error) => { res.status(code).json({ success: false, error, password: true }); return false; };
  if (!password) return deny(403, 'Önce şifrenizi yazın.');
  const slot = await auth.reserveAttempt(pool, 'change_password', String(user.id), 8, 15);
  if (!slot) return deny(429, 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.');
  const check = row ? await auth.verifyPassword(password, row.password_hash) : { ok: false };
  if (!check.ok) return deny(403, 'Şifre hatalı.');
  await auth.releaseAttempt(pool, slot);
  return true;
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const pool = getPool();
  if (!pool) {
    return res.status(500).json({ success: false, error: 'Veritabanı bağlantısı yapılandırılmamış.' });
  }

  try {
    await ensureTables();
    const body = parseBody(req);
    const action = String(body.action || 'login');

    // Giriş ekranı açılınca yalnızca uyandırır (bkz. AuthStore.wake); deneme sayılmaz, veri dönmez
    if (action === 'wake') return res.status(200).json({ success: true });

    if (action === 'logout') {
      await auth.deleteSession(pool, req);
      return res.status(200).json({ success: true });
    }

    if (action === 'change_password') {
      const user = await auth.requireUser(req, res, pool);
      if (!user) return;
      const current = String(body.current_password || '');
      const next = String(body.new_password || '');
      const policyErr = auth.passwordPolicyError(next);
      if (policyErr) return res.status(400).json({ success: false, error: policyErr });

      const slot = await auth.reserveAttempt(pool, 'change_password', String(user.id), 8, 15);
      if (!slot) return res.status(429).json({ success: false, error: 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.' });
      const row = (await pool.query('SELECT password_hash FROM users WHERE id = $1', [user.id])).rows[0];
      const check = row ? await auth.verifyPassword(current, row.password_hash) : { ok: false };
      if (!check.ok) return res.status(401).json({ success: false, error: 'Mevcut şifre hatalı.' });
      await auth.clearAttempts(pool, 'change_password', String(user.id));

      await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await auth.hashPassword(next), user.id]);
      // Diğer cihazlardaki oturumları kapat, bu cihaz için yeni anahtar ver
      await pool.query('DELETE FROM user_sessions WHERE user_id = $1', [user.id]);
      const token = await auth.createSession(pool, user.id);
      return res.status(200).json({ success: true, token, user: { id: user.id, username: user.username } });
    }

    // Kullanıcı kendi hesabını siler. Hangi hesap: yalnızca oturumdan; onay: şifre.
    if (action === 'delete_account') {
      const user = await auth.requireUser(req, res, pool);
      if (!user) return;
      if (auth.isAdminUsername(user.username) || user.id === await getLibraryOwnerId(pool)) {
        return res.status(400).json({ success: false, error: 'Bu hesap uygulamanın yönetimine ait olduğu için buradan silinemez.' });
      }
      if (!await auth.reserveAttempt(pool, 'delete_account', String(user.id), 8, 15)) {
        return res.status(429).json({ success: false, error: 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.' });
      }
      const row = (await pool.query('SELECT password_hash, email, pending_email FROM users WHERE id = $1', [user.id])).rows[0];
      const check = row ? await auth.verifyPassword(String(body.password || ''), row.password_hash) : { ok: false };
      if (!check.ok) return res.status(403).json({ success: false, error: 'Şifre hatalı.' });
      await auth.forgetUser(pool, { ...user, email: row.email, pending_email: row.pending_email });
      return res.status(200).json({ success: true });
    }

    if (action === 'account') {
      const user = await auth.requireUser(req, res, pool);
      if (!user) return;
      const row = (await pool.query('SELECT username, email, email_verified, pending_email FROM users WHERE id = $1', [user.id])).rows[0] || {};
      return res.status(200).json({
        success: true,
        username: row.username,
        email: row.email_verified ? row.email : null,
        email_verified: !!row.email_verified,
        pending_email: row.pending_email || null,
        mail_enabled: mail.mailConfigured(),
        is_admin: auth.isAdminUsername(row.username)
      });
    }

    if (action === 'set_email') {
      const user = await auth.requireUser(req, res, pool);
      if (!user) return;
      const email = auth.normEmail(body.email);
      const err = auth.emailPolicyError(email);
      if (err) return res.status(400).json({ success: false, error: err });
      if (!await emailGuard(pool, res, user, String(body.password || ''), email)) return;
      // Adres "doğrulama bekliyor" olarak kaydedilir; doğrulanınca şifre yenilemede kullanılır
      await pool.query('UPDATE users SET pending_email = $1, email_prompted = TRUE WHERE id = $2', [email, user.id]);
      if (!mail.mailConfigured()) {
        return res.status(200).json({ success: true, pending: true, message: `${email} kaydedildi. E-posta gönderimi ayarlanınca buradan doğrulama bağlantısı isteyebilirsiniz.` });
      }
      if (!await auth.reserveAttempt(pool, 'verify_mail', String(user.id), 5, 60)) {
        return res.status(429).json({ success: false, error: 'Çok fazla deneme. Lütfen bir saat sonra tekrar deneyin.' });
      }
      await pool.query(`DELETE FROM email_tokens WHERE user_id = $1 AND purpose = 'verify' AND used_at IS NULL`, [user.id]);
      const token = await auth.createEmailToken(pool, user.id, 'verify', email, 24 * 60);
      try {
        await mail.sendEmailVerification(email, user.username, token);
      } catch (e) {
        console.error('Doğrulama e-postası gönderilemedi:', e && e.message);
        return res.status(502).json({ success: false, error: 'E-posta gönderilemedi. Adresi kontrol edip tekrar deneyin.' });
      }
      return res.status(200).json({ success: true, message: `${email} adresine doğrulama bağlantısı gönderildi. Gelen kutunuzu (ve spam klasörünü) kontrol edin.` });
    }

    if (action === 'remove_email') {
      const user = await auth.requireUser(req, res, pool);
      if (!user) return;
      if (!await emailGuard(pool, res, user, String(body.password || ''))) return;
      await pool.query('UPDATE users SET email = NULL, email_verified = FALSE, pending_email = NULL WHERE id = $1', [user.id]);
      return res.status(200).json({ success: true });
    }

    if (action === 'verify_email') {
      const row = await auth.consumeEmailToken(pool, body.token, 'verify');
      if (!row) return res.status(400).json({ success: false, error: 'Doğrulama bağlantısı geçersiz veya süresi dolmuş. Yeni bağlantı isteyin.' });
      await pool.query('UPDATE users SET email = $1, email_verified = TRUE, pending_email = NULL, email_prompted = TRUE WHERE id = $2', [row.email, row.user_id]);
      return res.status(200).json({ success: true, email: row.email });
    }

    if (action === 'request_reset') {
      const id = String(body.identifier || '').trim().toLowerCase().normalize('NFC');
      if (!id || id.length > 254) return res.status(400).json({ success: false, error: 'E-posta adresinizi veya kullanıcı adınızı girin.' });
      if (!mail.mailConfigured()) return res.status(503).json({ success: false, error: 'E-posta ile şifre yenileme henüz ayarlanmadı (site yöneticisi SMTP ayarlarını eklemeli).' });
      const ip = auth.clientIp(req);
      const ipSlot = await auth.reserveAttempt(pool, 'reset_ip', ip, 10, 60);
      if (!ipSlot || !await auth.reserveAttempt(pool, 'reset_id', id, 3, 60)) {
        await auth.releaseAttempt(pool, ipSlot);   // bir kişinin tekrarı bütün ağın hakkını bitirmesin
        return res.status(429).json({ success: false, error: 'Çok fazla istek. Lütfen bir saat sonra tekrar deneyin.' });
      }
      const users = (await pool.query(
        // Doğrulanmış adresi olan hesapta yalnızca o adres geçerlidir; hiç yoksa kayıtta yazılan (bekleyen) adrese gider.
        // Doğrulanmışlar önce: başkasının adresini yazıp açılan hesaplar gerçek sahibini 5'lik sınırın dışında bırakamasın.
        `SELECT id, username, address FROM (
           SELECT id, username, disabled, (email_verified AND email IS NOT NULL) AS verified,
                  CASE WHEN email_verified AND email IS NOT NULL THEN email ELSE pending_email END AS address
             FROM users WHERE username = $1 OR LOWER(email) = $1 OR LOWER(pending_email) = $1) u
          WHERE address IS NOT NULL AND NOT disabled AND (LOWER(address) = $1 OR username = $1)
          ORDER BY verified DESC, id LIMIT 5`, [id])).rows;
      for (const u of users) {
        try {
          await pool.query(`DELETE FROM email_tokens WHERE user_id = $1 AND purpose = 'reset' AND used_at IS NULL`, [u.id]);
          const token = await auth.createEmailToken(pool, u.id, 'reset', u.address, 30);
          await mail.sendPasswordReset(u.address, u.username, token);
        } catch (e) {
          console.error('Şifre yenileme e-postası gönderilemedi:', e && e.message);
        }
      }
      // Hesap var/yok bilgisi sızdırılmaz: yanıt her durumda aynıdır.
      return res.status(200).json({
        success: true,
        message: 'Bu bilgilere bağlı bir e-posta varsa şifre yenileme bağlantısı gönderildi. Gelen kutunuzu (ve spam klasörünü) kontrol edin. Bağlantı 30 dakika geçerlidir.'
      });
    }

    if (action === 'reset_password') {
      const next = String(body.new_password || '');
      const policyErr = auth.passwordPolicyError(next);
      if (policyErr) return res.status(400).json({ success: false, error: policyErr });
      const row = await auth.consumeEmailToken(pool, body.token, 'reset');
      if (!row) return res.status(400).json({ success: false, error: 'Şifre yenileme bağlantısı geçersiz, kullanılmış veya süresi dolmuş. Lütfen yeni bağlantı isteyin.', expired: true });
      const u = (await pool.query('SELECT id, username, disabled FROM users WHERE id = $1', [row.user_id])).rows[0];
      if (!u) return res.status(400).json({ success: false, error: 'Hesap bulunamadı.' });
      if (u.disabled) return res.status(403).json({ success: false, error: 'Bu hesap yönetici tarafından askıya alındı.' });
      // Bağlantının gittiği adres hâlâ hesabın adresi olmalı (arada değiştirildiyse ya da kaldırıldıysa eski kutudan şifre değişmesin).
      // Bağlantıyı açabilen kişi o adrese ulaşıyordur: bekleyen adres böylece doğrulanmış olur.
      const saved = await pool.query(
        `UPDATE users SET password_hash = $1, email = $3, email_verified = TRUE, email_prompted = TRUE,
                pending_email = CASE WHEN email_verified AND email IS NOT NULL THEN pending_email ELSE NULL END
          WHERE id = $2 AND LOWER(CASE WHEN email_verified AND email IS NOT NULL THEN email ELSE pending_email END) = LOWER($3)`,
        [await auth.hashPassword(next), u.id, row.email]);
      if (!saved.rowCount) return res.status(400).json({ success: false, error: 'Şifre yenileme bağlantısı geçersiz, kullanılmış veya süresi dolmuş. Lütfen yeni bağlantı isteyin.', expired: true });
      await pool.query('DELETE FROM user_sessions WHERE user_id = $1', [u.id]);
      await pool.query(`DELETE FROM email_tokens WHERE user_id = $1 AND purpose = 'reset'`, [u.id]);
      await auth.clearAttempts(pool, 'login_user', u.username);   // kilit varsa kalksın
      const token = await auth.createSession(pool, u.id);
      await pool.query('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = $1', [u.id]);
      return res.status(200).json({ success: true, token, user: { id: u.id, username: u.username }, is_admin: auth.isAdminUsername(u.username) });
    }

    const ident = String(body.username || '').trim().toLowerCase().normalize('NFC');
    const password = String(body.password || '');
    if (!ident || ident.length > 254 || !password) {
      return res.status(400).json({ success: false, error: 'Kullanıcı adı ya da e-posta ve şifre zorunludur.' });
    }

    const ip = auth.clientIp(req);
    // Deneme, şifreye bakılmadan önce yazılır; doğru girişte geri alınır
    const ipSlot = await auth.reserveAttempt(pool, 'login_ip', ip, 30, 15);
    const slot = ipSlot && await auth.reserveAttempt(pool, 'login_user', ident, 8, 15);
    if (!slot) {
      await auth.releaseAttempt(pool, ipSlot);
      return res.status(429).json({ success: false, error: 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.' });
    }

    // E-posta yazıldıysa birden çok hesap olabilir (doğrulanmamış adres herkesçe yazılabilir): önce doğrulanmış olan,
    // en çok 3 hesap; yalnızca şifresi tutan açılır.
    const found = (await pool.query(
      `SELECT id, username, password_hash, email_verified, pending_email, email_prompted, disabled FROM users
        WHERE username = $1 OR ($2 AND ((email_verified AND LOWER(email) = $1) OR LOWER(pending_email) = $1))
        ORDER BY (username = $1) DESC, (email_verified AND LOWER(COALESCE(email, '')) = $1) DESC, id LIMIT 3`,
      [ident, ident.includes('@')])).rows;
    let user = null, check = { ok: false };
    const tried = new Set([ident]), slots = [ipSlot, slot];
    for (const u of found) {
      // Kullanıcı adının kilidi e-postayla aşılamaz. Kilitli hesap sessizce atlanır: ayrı bir hata, adresin hesabı olduğunu belli ederdi.
      if (u.username !== ident) {
        const own = await auth.reserveAttempt(pool, 'login_user', u.username, 8, 15);
        if (!own) continue;
        slots.push(own);
      }
      tried.add(u.username);
      check = await auth.verifyPassword(password, u.password_hash);
      if (check.ok) { user = u; break; }
    }
    if (tried.size === 1 && !found.some(u => u.username === ident)) await auth.verifyPassword(password, NOBODY);   // yanıt süresi de belli etmesin

    if (!user) return res.status(401).json({ success: false, error: 'Kullanıcı adı, e-posta ya da şifre hatalı.' });
    for (const s of slots) await auth.releaseAttempt(pool, s);   // aynı adresli öbür hesaba da hata yazılmaz

    if (user.disabled) {
      return res.status(403).json({ success: false, error: 'Bu hesap yönetici tarafından askıya alındı.' });
    }

    // Eski SHA-256 / NFC olmayan kayıt → sessizce NFC + scrypt'e yükselt
    if (check.needsRehash) {
      await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await auth.hashPassword(check.matched || password), user.id]);
    }
    await auth.clearAttempts(pool, 'login_user', ident);
    if (ident !== user.username) await auth.clearAttempts(pool, 'login_user', user.username);
    await pool.query('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = $1', [user.id]);

    const token = await auth.createSession(pool, user.id);
    // E-postası olmayan mevcut kullanıcılara girişte YALNIZCA BİR KEZ sorulur
    const needsEmail = !user.email_verified && !user.pending_email && !user.email_prompted;
    if (needsEmail) await pool.query('UPDATE users SET email_prompted = TRUE WHERE id = $1', [user.id]);
    return res.status(200).json({
      success: true,
      token,
      user: { id: user.id, username: user.username },
      needs_email: needsEmail,
      is_admin: auth.isAdminUsername(user.username),
      // Eski kısa şifreler giriş yapabilir ama kullanıcıya değiştirmesi önerilir
      weak_password: !!auth.passwordPolicyError(password)
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, error: 'Giriş yapılırken bir sunucu hatası oluştu. Lütfen tekrar deneyin.' });
  }
};
