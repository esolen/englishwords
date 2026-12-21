// POST /api/auth/login
//   { username, password }                       → giriş, oturum anahtarı döner
//   { action: 'logout' }            (Bearer)     → oturumu sonlandırır
//   { action: 'change_password', current_password, new_password } (Bearer)
// Not: Vercel Hobby planında en fazla 12 sunucu fonksiyonu olabildiği için
// çıkış ve şifre değiştirme ayrı dosya yerine bu uçta işlenir.
const { getPool, ensureTables, parseBody } = require('../_db');
const auth = require('../_auth');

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

      const row = (await pool.query('SELECT password_hash FROM users WHERE id = $1', [user.id])).rows[0];
      const check = row ? await auth.verifyPassword(current, row.password_hash) : { ok: false };
      if (!check.ok) return res.status(401).json({ success: false, error: 'Mevcut şifre hatalı.' });

      await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await auth.hashPassword(next), user.id]);
      // Diğer cihazlardaki oturumları kapat, bu cihaz için yeni anahtar ver
      await pool.query('DELETE FROM user_sessions WHERE user_id = $1', [user.id]);
      const token = await auth.createSession(pool, user.id);
      return res.status(200).json({ success: true, token, user: { id: user.id, username: user.username } });
    }

    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Kullanıcı adı ve şifre zorunludur.' });
    }

    const ip = auth.clientIp(req);
    if (await auth.isRateLimited(pool, 'login_user', username, 8, 15) ||
        await auth.isRateLimited(pool, 'login_ip', ip, 30, 15)) {
      return res.status(429).json({ success: false, error: 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.' });
    }

    const result = await pool.query('SELECT id, username, password_hash FROM users WHERE username = $1', [username]);
    const user = result.rows[0];
    const check = user ? await auth.verifyPassword(password, user.password_hash) : { ok: false };

    if (!user || !check.ok) {
      await auth.recordAttempt(pool, 'login_user', username);
      await auth.recordAttempt(pool, 'login_ip', ip);
      return res.status(401).json({ success: false, error: 'Kullanıcı adı veya şifre hatalı.' });
    }

    // Eski SHA-256 / NFC olmayan kayıt → sessizce NFC + scrypt'e yükselt
    if (check.needsRehash) {
      await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await auth.hashPassword(check.matched || password), user.id]);
    }
    await auth.clearAttempts(pool, 'login_user', username);

    const token = await auth.createSession(pool, user.id);
    return res.status(200).json({
      success: true,
      token,
      user: { id: user.id, username: user.username },
      // Eski kısa şifreler giriş yapabilir ama kullanıcıya değiştirmesi önerilir
      weak_password: !!auth.passwordPolicyError(password)
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, error: 'Giriş yapılırken bir sunucu hatası oluştu. Lütfen tekrar deneyin.' });
  }
};
