// Sends the 6-digit codes (sign-up and password reset) by email. Pick ONE provider with environment variables:
//   1. Brevo web API  (BREVO_API_KEY + MAIL_FROM)   - works on Render's free tier
//   2. SMTP, e.g. Gmail (SMTP_USER + SMTP_PASS)     - works on your computer, but Render's free tier blocks SMTP
//   3. Nothing set: the code is printed in the server terminal (local testing only, never in production)
const FROM_NAME = () => process.env.MAIL_FROM_NAME || 'OmniShelf';
const FROM_EMAIL = () => process.env.MAIL_FROM || process.env.SMTP_USER;

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function mailError(message, status = 502) {
  const e = new Error(message);
  e.status = status;
  return e;
}

// purpose: 'signup' (default) or 'reset'
function build(name, code, purpose) {
  const reset = purpose === 'reset';
  const subject = reset ? `${code} is your OmniShelf password reset code` : `${code} is your OmniShelf code`;
  const intro = reset ? 'use this code to reset your password:' : 'use this code to finish creating your account:';
  const outro = reset
    ? "If you didn't ask to reset your password, you can ignore this email. Your password has not been changed."
    : "If you didn't try to sign up, you can ignore this email.";
  const text = `Hi ${name},\n\nUse this code to ${reset ? 'reset your OmniShelf password' : 'finish creating your OmniShelf account'}: ${code}\nIt expires in 10 minutes.\n\n${outro}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;color:#1b2433">
  <h2 style="margin:0 0 12px;color:#0f1b2d">OmniBookshelf <span style="font-weight:400;color:#5e6b7c">- The Library</span></h2>
  <p>Hi ${esc(name)}, ${intro}</p>
  <p style="font-size:34px;letter-spacing:8px;font-weight:700;background:#f3f5f7;padding:14px 18px;border-radius:8px;text-align:center;margin:18px 0">${code}</p>
  <p style="color:#5e6b7c;font-size:14px">The code expires in 10 minutes. ${outro}</p>
</div>`;
  return { subject, text, html };
}

async function sendOtp(to, name, code, purpose = 'signup') {
  const { subject, text, html } = build(name, code, purpose);

  if (process.env.BREVO_API_KEY) {
    if (!FROM_EMAIL()) throw mailError('MAIL_FROM is not set on the server', 503);
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: FROM_NAME(), email: FROM_EMAIL() },
        to: [{ email: to, name }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });
    if (!res.ok) {
      console.error('Brevo error', res.status, await res.text().catch(() => ''));
      throw mailError("We couldn't send the email. Please try again in a moment.");
    }
    return;
  }

  if (process.env.SMTP_USER) {
    const nodemailer = require('nodemailer');
    const port = Number(process.env.SMTP_PORT || 465);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 15000,
    });
    try {
      await transporter.sendMail({ from: `"${FROM_NAME()}" <${FROM_EMAIL()}>`, to, subject, text, html });
    } catch (e) {
      console.error('SMTP error', e.message);
      throw mailError("We couldn't send the email. Please try again in a moment.");
    }
    return;
  }

  if (process.env.NODE_ENV !== 'production') {
    console.log(`\n[DEV] Email is not set up, so the code is shown here. Code for ${to}: ${code}\n`);
    return;
  }
  throw mailError('Email sending is not set up on the server.', 503);
}

module.exports = { sendOtp };
.. update accordingly