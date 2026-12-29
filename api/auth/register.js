const { getPool, ensureTables, parseBody } = require('../_db');
const auth = require('../_auth');
const mail = require('../_mail');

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
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Kullanıcı adı ve şifre zorunludur.' });
    }

    const userErr = auth.usernamePolicyError(username);
    if (userErr) return res.status(400).json({ success: false, error: userErr });
    const passErr = auth.passwordPolicyError(password);
    if (passErr) return res.status(400).json({ success: false, error: passErr });
    // Şifre yenileme için e-posta kayıtta zorunludur (doğrulama bağlantısı gönderilir)
    const email = auth.normEmail(body.email);
    const emailErr = auth.emailPolicyError(email);
    if (emailErr) return res.status(400).json({ success: false, error: 'E-posta: ' + emailErr });

    // Sınır ağ başınadır: okul, yurt ve telefon hatları tek adresi paylaşır
    const ip = auth.clientIp(req);
    const slot = await auth.reserveAttempt(pool, 'register_ip', ip, 30, 60);
    if (!slot) {
      return res.status(429).json({ success: false, error: 'Bu ağdan çok fazla hesap oluşturuldu. Lütfen daha sonra tekrar deneyin.' });
    }

    const passwordHash = await auth.hashPassword(password);
    // Eşzamanlı kayıtlarda bile çift kullanıcı oluşmaz (username UNIQUE)
    const result = await pool.query(
      `INSERT INTO users (username, password_hash, pending_email, email_prompted) VALUES ($1, $2, $3, TRUE)
       ON CONFLICT (username) DO NOTHING
       RETURNING id, username`,
      [username, passwordHash, email]
    );
    if (result.rows.length === 0) {
      await auth.releaseAttempt(pool, slot);
      return res.status(409).json({ success: false, error: 'Bu kullanıcı adı zaten alınmış.' });
    }

    const user = result.rows[0];
    const token = await auth.createSession(pool, user.id);
    let emailSent = false;
    if (mail.mailConfigured()) {
      try {
        const vt = await auth.createEmailToken(pool, user.id, 'verify', email, 24 * 60);
        await mail.sendEmailVerification(email, user.username, vt);
        emailSent = true;
      } catch (e) { console.error('Kayıt doğrulama e-postası gönderilemedi:', e && e.message); }
    }
    return res.status(201).json({ success: true, token, user: { id: user.id, username: user.username }, email_sent: emailSent });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ success: false, error: 'Kayıt sırasında bir sunucu hatası oluştu. Lütfen tekrar deneyin.' });
  }
};
