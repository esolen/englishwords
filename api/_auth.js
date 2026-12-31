// ============================================================================
// Kimlik doğrulama yardımcıları (DB'ye bağımlı, saf Node `crypto`)
// ----------------------------------------------------------------------------
//  * Şifreler kullanıcıya özel tuzla scrypt ile saklanır:
//      scrypt$<N>$<r>$<p>$<salt_b64>$<hash_b64>
//    Eski SHA-256 (sabit tuzlu) kayıtlar girişte doğrulanır ve otomatik olarak
//    scrypt'e yükseltilir (kullanıcı hiçbir şey yapmaz).
//  * Oturum: girişte rastgele 32 baytlık anahtar üretilir; DB'de yalnızca SHA-256
//    özeti tutulur. İstemci her istekte `Authorization: Bearer <anahtar>` gönderir.
//    Sunucu kullanıcıyı YALNIZCA bu anahtardan çözer; istekteki `user_id`
//    alanlarına asla güvenilmez.
// ============================================================================
const crypto = require('crypto');

const SESSION_DAYS = 90;
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };
const LEGACY_SALT = '_englishwords_salt';

function scryptAsync(password, salt, keylen, opts) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

// Türkçe harfler (ş, ç, ğ, ı, ö, ü, İ) bazı klavyelerde tek karakter (NFC), bazılarında
// "harf + işaret" (NFD) olarak gönderilir. Aynı şifre her cihazda aynı sayılsın diye
// şifreler her zaman NFC biçimine çevrilerek saklanır ve karşılaştırılır.
function normPassword(password) {
  return String(password == null ? '' : password).normalize('NFC');
}

// Doğrulamada denenecek biçimler: önce NFC (yeni kayıtlar), sonra eski kayıtlar için
// girildiği gibi ve NFD; son olarak mobil klavyenin eklediği baş/son boşluksuz hâli.
function passwordCandidates(password) {
  const raw = String(password == null ? '' : password);
  const list = [raw.normalize('NFC'), raw, raw.normalize('NFD'), raw.trim().normalize('NFC')];
  return list.filter((v, i) => v && list.indexOf(v) === i);
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scryptAsync(normPassword(password), salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

function safeEqual(a, b) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

// { ok: boolean, needsRehash: boolean, matched?: string }
// matched: eşleşen biçim (yeniden kaydederken bu kullanılır; kullanıcının şifresi değişmez).
// needsRehash: eşleşme eski bir biçimle olduysa (SHA-256 ya da NFC olmayan kayıt) şifre
// girişte NFC + scrypt olarak yeniden kaydedilir. Kayıt tutarlı hâle gelir.
async function verifyPassword(password, stored) {
  const s = String(stored || '');
  const candidates = passwordCandidates(password);
  const nfc = normPassword(password);
  if (s.startsWith('scrypt$')) {
    const parts = s.split('$');
    if (parts.length !== 6) return { ok: false, needsRehash: false };
    const [, N, r, p, saltB64, hashB64] = parts;
    const expected = Buffer.from(hashB64, 'base64');
    for (const c of candidates) {
      const key = await scryptAsync(c, Buffer.from(saltB64, 'base64'), expected.length, {
        N: Number(N), r: Number(r), p: Number(p)
      });
      if (crypto.timingSafeEqual(key, expected)) return { ok: true, needsRehash: c !== nfc, matched: c };
    }
    return { ok: false, needsRehash: false };
  }
  // Eski biçim: sha256(şifre + sabit tuz) hex
  for (const c of candidates) {
    const legacy = crypto.createHash('sha256').update(c + LEGACY_SALT).digest('hex');
    if (safeEqual(legacy, s)) return { ok: true, needsRehash: true, matched: c };
  }
  return { ok: false, needsRehash: false };
}

// Yeni şifreler için kural: en az 8 karakter, en az bir harf ve bir rakam.
function passwordPolicyError(password) {
  const p = normPassword(password);
  if (p.length < 8) return 'Şifre en az 8 karakter olmalıdır.';
  if (p.length > 128) return 'Şifre en fazla 128 karakter olabilir.';
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(p) || !/[0-9]/.test(p)) return 'Şifre en az bir harf ve bir rakam içermelidir.';
  const lower = p.toLowerCase();
  const common = ['12345678', 'password1', 'qwerty123', 'abc12345', 'sifre123', 'parola123', '1q2w3e4r', 'asdf1234'];
  if (common.includes(lower)) return 'Bu şifre çok yaygın, lütfen daha güçlü bir şifre seçin.';
  return null;
}

function usernamePolicyError(username) {
  const u = String(username || '');
  if (u.length < 3 || u.length > 30) return 'Kullanıcı adı 3-30 karakter olmalıdır.';
  if (!/^[a-z0-9_.-]+$/.test(u)) return 'Kullanıcı adı yalnızca küçük harf (a-z), rakam, nokta, tire ve alt çizgi içerebilir.';
  return null;
}

function tokenDigest(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

async function createSession(pool, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await pool.query(
    `INSERT INTO user_sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, CURRENT_TIMESTAMP + ($3 || ' days')::interval)`,
    [tokenDigest(token), userId, String(SESSION_DAYS)]
  );
  return token;
}

function readBearer(req) {
  const h = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  const m = /^Bearer\s+([A-Za-z0-9_-]{20,200})$/.exec(String(h).trim());
  return m ? m[1] : null;
}

// Oturumu doğrular; geçersizse 401 yanıtı gönderip null döner.
async function requireUser(req, res, pool) {
  const token = readBearer(req);
  if (token) {
    const r = await pool.query(
      `SELECT s.user_id, u.username
         FROM user_sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = $1 AND s.expires_at > CURRENT_TIMESTAMP AND NOT u.disabled`,
      [tokenDigest(token)]
    );
    if (r.rows.length > 0) return { id: r.rows[0].user_id, username: r.rows[0].username };
  }
  res.status(401).json({ success: false, error: 'Oturum geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın.', auth_required: true });
  return null;
}

// Yönetici: Vercel ortam değişkeni ADMIN_USERNAME ile belirlenir (kodda isim yazmaz).
function isAdminUsername(username) {
  const admin = String(process.env.ADMIN_USERNAME || '').trim().toLowerCase();
  return !!admin && String(username || '').toLowerCase() === admin;
}

// Oturum + yönetici kontrolü; yetkisizse 401/403 gönderip null döner.
async function requireAdmin(req, res, pool) {
  const user = await requireUser(req, res, pool);
  if (!user) return null;
  if (!isAdminUsername(user.username)) {
    res.status(403).json({ success: false, error: 'Bu işlem için yönetici yetkisi gerekir.' });
    return null;
  }
  return user;
}

async function deleteSession(pool, req) {
  const token = readBearer(req);
  if (!token) return;
  await pool.query('DELETE FROM user_sessions WHERE token_hash = $1', [tokenDigest(token)]);
}

function clientIp(req) {
  const xf = String((req.headers && req.headers['x-forwarded-for']) || '').split(',')[0].trim();
  return xf || (req.socket && req.socket.remoteAddress) || 'unknown';
}

// Basit kaba kuvvet koruması: son `windowMin` dakikada `kind`+`key` için kayıtlı
// deneme sayısı `max`'a ulaştıysa true döner.
async function cleanAttempts(pool) {
  await pool.query(`DELETE FROM auth_attempts WHERE created_at < CURRENT_TIMESTAMP - interval '1 day'`);
  await pool.query('DELETE FROM user_sessions WHERE expires_at < CURRENT_TIMESTAMP');
}

// Denemeyi önce yazar, sonra sayar: aynı anda gelen istekler sınırı aşamaz (önce sayıp sonra yazınca hepsi "sınır dolmadı" görüyordu).
// Sınır dolduysa null döner ve kendi kaydını siler (kilit uzamaz). Şifre doğru çıkarsa kayıt releaseAttempt ile geri alınır.
async function reserveAttempt(pool, kind, key, max, windowMin) {
  // Ağ başına sınırda (…_ip) sıra beklenmez: aynı okuldan aynı anda girenler birbirini bekletirdi, orada birkaç deneme fazlası önemsizdir
  const lock = !/_ip$/.test(kind), c = lock ? await pool.connect() : pool;
  let id, n;
  try {
    if (lock) await c.query('BEGIN');
    // Aynı hesaba tam aynı anda gelen denemeler sıraya girer: kaydı bitmemiş deneme görülmeyince sınır bir ikisiyle aşılıyordu
    if (lock) await c.query('SELECT pg_advisory_xact_lock(7302, hashtext($1))', [`${kind}:${key}`]);
    id = (await c.query('INSERT INTO auth_attempts (kind, key) VALUES ($1, $2) RETURNING id', [kind, String(key)])).rows[0].id;
    // Yalnızca kendinden önceki denemeler sayılır: aynı anda doğru şifreyle girenler (aynı okul ağı) birbirini kilitlemesin
    n = (await c.query(
      `SELECT COUNT(*)::int AS c FROM auth_attempts
        WHERE kind = $1 AND key = $2 AND id <= $3 AND created_at > CURRENT_TIMESTAMP - ($4 || ' minutes')::interval`,
      [kind, String(key), id, String(windowMin)])).rows[0].c;
    if (lock) await c.query('COMMIT');
  } catch (e) {
    if (lock) await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { if (lock) c.release(); }
  if (n > max) { await releaseAttempt(pool, id); return null; }
  if (Math.random() < 0.05) await cleanAttempts(pool);
  return id;
}

async function releaseAttempt(pool, id) {
  if (id) await pool.query('DELETE FROM auth_attempts WHERE id = $1', [id]);
}

async function clearAttempts(pool, kind, key) {
  await pool.query('DELETE FROM auth_attempts WHERE kind = $1 AND key = $2', [kind, String(key)]);
}

// --- Tek kullanımlık e-posta bağlantıları (şifre yenileme / e-posta doğrulama) ---
function normEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function emailPolicyError(email) {
  const e = normEmail(email);
  if (!e || e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return 'Geçerli bir e-posta adresi girin.';
  return null;
}

async function createEmailToken(pool, userId, purpose, email, minutes) {
  const token = crypto.randomBytes(32).toString('base64url');
  await pool.query(
    `INSERT INTO email_tokens (token_hash, user_id, purpose, email, expires_at)
     VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP + ($5 || ' minutes')::interval)`,
    [tokenDigest(token), userId, purpose, normEmail(email), String(minutes)]
  );
  return token;
}

// Geçerliyse bağlantıyı TEK SEFERDE kullanılmış işaretler ve satırı döner; değilse null.
async function consumeEmailToken(pool, token, purpose) {
  const t = String(token || '');
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(t)) return null;
  const r = await pool.query(
    `UPDATE email_tokens SET used_at = CURRENT_TIMESTAMP
      WHERE token_hash = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP
      RETURNING user_id, email`,
    [tokenDigest(t), purpose]
  );
  return r.rows[0] || null;
}

// Hesap silinince: bağlı tablolar (ilerleme, seçimler, oturumlar…) CASCADE ile gider; giriş denemeleri ve yönetici kaydı hesaba
// bağlı olmadığı için ayrıca temizlenir. Tek işlem: yarıda kalırsa hiçbiri silinmez.
async function forgetUser(pool, user) {
  const names = [user.username, user.email, user.pending_email].filter(Boolean).map(x => String(x).toLowerCase());
  await pool.query(
    `WITH u AS (DELETE FROM users WHERE id = $1),
          a AS (DELETE FROM auth_attempts WHERE (kind IN ('login_user', 'reset_id') AND key = ANY($2)) OR (kind IN ('verify_mail', 'delete_account', 'change_password') AND key = $1::text))
     UPDATE admin_log SET target = '(silinen hesap)', detail = ''
      WHERE target = $3 AND action IN ('view_user', 'set_password', 'send_reset', 'logout_user', 'disable_user', 'enable_user')`,
    [user.id, names, user.username]);
}

module.exports = {
  normEmail,
  emailPolicyError,
  createEmailToken,
  consumeEmailToken,
  hashPassword,
  verifyPassword,
  passwordPolicyError,
  usernamePolicyError,
  createSession,
  requireUser,
  requireAdmin,
  isAdminUsername,
  deleteSession,
  clientIp,
  reserveAttempt,
  releaseAttempt,
  forgetUser,
  clearAttempts
};
