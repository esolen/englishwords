// ============================================================================
// E-posta gönderimi (şifre sıfırlama ve e-posta doğrulama)
// ----------------------------------------------------------------------------
// Vercel ortam değişkenleri (hiçbiri koda yazılmaz):
//   SMTP_USER  : gönderen hesap (ör. Gmail adresi)
//   SMTP_PASS  : SMTP şifresi (Gmail için 16 haneli "Uygulama şifresi")
//   SMTP_HOST  : varsayılan smtp.gmail.com
//   SMTP_PORT  : varsayılan 465 (SSL)
//   MAIL_FROM  : görünen gönderen, varsayılan "İngilizce Kelime Dünyası <SMTP_USER>"
//   APP_URL    : bağlantılardaki site adresi, varsayılan https://englishwords-theta.vercel.app
// Bağlantı adresi istekteki Host başlığından ALINMAZ (sahte başlıkla sıfırlama
// bağlantısını başka siteye yönlendirme saldırısını önlemek için).
// ============================================================================
const DEFAULT_APP_URL = 'https://englishwords-theta.vercel.app';

function appUrl() {
  const u = String(process.env.APP_URL || DEFAULT_APP_URL).trim().replace(/\/+$/, '');
  return /^https?:\/\//.test(u) ? u : DEFAULT_APP_URL;
}

function mailConfigured() {
  return !!(process.env.SMTP_USER && process.env.SMTP_PASS);
}

let transporter = null;
function getTransport() {
  if (transporter) return transporter;
  const nodemailer = require('nodemailer');
  const port = Number(process.env.SMTP_PORT || 465);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  return transporter;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function layout(title, intro, buttonText, link, footer) {
  return `<!doctype html><html><body style="margin:0;background:#0f172a;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:480px;margin:0 auto;padding:28px 20px;">
    <div style="background:#1e293b;border:1px solid #334155;border-radius:16px;padding:24px;color:#e2e8f0;">
      <h2 style="margin:0 0 12px;color:#fff;font-size:20px;">${esc(title)}</h2>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;">${intro}</p>
      <p style="text-align:center;margin:0 0 20px;">
        <a href="${esc(link)}" style="display:inline-block;background:#7c3aed;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:12px;">${esc(buttonText)}</a>
      </p>
      <p style="margin:0 0 8px;font-size:12px;color:#94a3b8;">Buton çalışmazsa bu adresi tarayıcınıza yapıştırın:</p>
      <p style="margin:0 0 16px;font-size:12px;word-break:break-all;"><a href="${esc(link)}" style="color:#a78bfa;">${esc(link)}</a></p>
      <p style="margin:0;font-size:12px;color:#94a3b8;">${footer}</p>
    </div>
    <p style="text-align:center;font-size:11px;color:#64748b;margin-top:14px;">İngilizce Kelime Dünyası</p>
  </div></body></html>`;
}

async function send(to, subject, html, text) {
  const from = process.env.MAIL_FROM || `İngilizce Kelime Dünyası <${process.env.SMTP_USER}>`;
  await getTransport().sendMail({ from, to, subject, html, text });
}

async function sendPasswordReset(to, username, token) {
  const link = `${appUrl()}/?reset=${encodeURIComponent(token)}`;
  const html = layout('Şifre yenileme', `Merhaba <b>${esc(username)}</b>, hesabınız için şifre yenileme isteği aldık. Yeni şifrenizi belirlemek için aşağıdaki düğmeye dokunun. Bağlantı <b>30 dakika</b> geçerlidir ve yalnızca bir kez kullanılabilir.`,
    'Yeni şifre belirle', link, 'Bu isteği siz yapmadıysanız bu e-postayı dikkate almayın; şifreniz değişmez.');
  const text = `Merhaba ${username},\n\nYeni şifrenizi belirlemek için bu bağlantıyı açın (30 dakika geçerli, tek kullanımlık):\n${link}\n\nBu isteği siz yapmadıysanız bu e-postayı dikkate almayın.`;
  await send(to, 'Şifre yenileme bağlantınız', html, text);
}

async function sendEmailVerification(to, username, token) {
  const link = `${appUrl()}/?verify_email=${encodeURIComponent(token)}`;
  const html = layout('E-posta adresinizi doğrulayın', `Merhaba <b>${esc(username)}</b>, bu adresi şifre yenileme için hesabınıza eklemek istediniz. Onaylamak için aşağıdaki düğmeye dokunun. Bağlantı <b>24 saat</b> geçerlidir.`,
    'E-postamı doğrula', link, 'Bu isteği siz yapmadıysanız bu e-postayı dikkate almayın; adres hesaba eklenmez.');
  const text = `Merhaba ${username},\n\nE-posta adresinizi doğrulamak için bu bağlantıyı açın (24 saat geçerli):\n${link}`;
  await send(to, 'E-posta adresinizi doğrulayın', html, text);
}

module.exports = { mailConfigured, sendPasswordReset, sendEmailVerification, appUrl };
