const nodemailer = require('nodemailer');
const { smtp, env, otp, mail } = require('../config/env');

// Hosts such as Render (free plan) block outbound SMTP ports, so HTTPS e-mail APIs (Brevo / Resend) are supported too.
const SUBJECTS = {
  register: 'Verify your account',
  reset_password: 'Reset your password',
  change_profile: 'Confirm your profile change',
};

const parseFrom = (value) => {
  const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(value);
  return m ? { name: m[1].trim() || 'Chat System', email: m[2].trim() } : { name: 'Chat System', email: value.trim() };
};

const buildContent = (code) => ({
  text: `Your verification code is ${code}. It expires in ${otp.expiryMinutes} minutes. If you did not request this, ignore this email.`,
  html: `<p>Your verification code is:</p><h2 style="letter-spacing:4px">${code}</h2><p>It expires in ${otp.expiryMinutes} minutes. If you did not request this, you can ignore this email.</p>`,
});

async function postJson(url, headers, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), mail.timeoutMs);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: controller.signal });
    if (!res.ok) throw new Error(`Mail API responded ${res.status}: ${(await res.text()).slice(0, 300)}`);
  } finally {
    clearTimeout(timer);
  }
}

let smtpTransport = null;
const getSmtp = () => {
  if (!smtpTransport) {
    smtpTransport = nodemailer.createTransport({
      host: smtp.host, port: smtp.port, secure: smtp.port === 465,
      auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
      // fail fast instead of hanging for minutes when the host blocks the port
      connectionTimeout: mail.timeoutMs, greetingTimeout: mail.timeoutMs, socketTimeout: mail.timeoutMs,
    });
  }
  return smtpTransport;
};

if (mail.provider === 'console' && env === 'production') console.warn('No mail provider configured: OTP e-mails cannot be delivered in production.');
console.log(`Mail provider: ${mail.provider}`);

async function sendOtpEmail(to, code, purpose) {
  const subject = SUBJECTS[purpose] || 'Your verification code';
  const { text, html } = buildContent(code);
  const from = parseFrom(smtp.from);

  switch (mail.provider) {
    case 'brevo':
      return postJson('https://api.brevo.com/v3/smtp/email', { 'api-key': mail.brevoApiKey, accept: 'application/json' }, {
        sender: from, to: [{ email: to }], subject, htmlContent: html, textContent: text,
      });
    case 'resend':
      return postJson('https://api.resend.com/emails', { Authorization: `Bearer ${mail.resendApiKey}` }, {
        from: `${from.name} <${from.email}>`, to: [to], subject, html, text,
      });
    case 'smtp':
      return getSmtp().sendMail({ from: smtp.from, to, subject, text, html });
    default: // development fallback: print the OTP instead of sending it
      console.log(`[DEV MAIL] to=${to} | ${subject} | OTP=${code}`);
      return undefined;
  }
}

module.exports = { sendOtpEmail };