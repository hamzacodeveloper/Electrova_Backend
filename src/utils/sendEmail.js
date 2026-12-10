// Email delivery for Electrova transactional messages.
const { getEmailTransporter } = require('../config/emailTransporter');
let warnedMissingConfig = false;

function isEmailConfigured() {
  return Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);
}

function getFromAddress() {
  return `Electrova <${process.env.EMAIL_USER}>`;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendEmail({ to, subject, text, html }) {
  if (!isEmailConfigured()) {
    if (!warnedMissingConfig) {
      console.warn(
        'Email is not configured (EMAIL_USER/EMAIL_PASS). Transactional email is disabled.'
      );
      warnedMissingConfig = true;
    }
    return { delivered: false, reason: 'not-configured' };
  }

  try {
    const info = await getEmailTransporter().sendMail({
      from: getFromAddress(),
      to,
      subject,
      text,
      html,
    });
    return { delivered: true, messageId: info.messageId };
  } catch (error) {
    console.error('Failed to send email:', error.code || error.name);
    return { delivered: false, reason: 'send-failed' };
  }
}

async function sendPasswordResetEmail({ to, name, resetUrl, expiresInMinutes }) {
  const safeName = escapeHtml(name || 'there');
  const safeUrl = escapeHtml(resetUrl);
  const expiryMinutes = Number(expiresInMinutes) || 30;

  return sendEmail({
    to,
    subject: 'Reset your Electrova password',
    text: `Hi ${name || 'there'},\n\nWe received a request to reset your Electrova password.\n\nOpen this link to choose a new password (valid for ${expiryMinutes} minutes):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.\n`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#111c2e">
  <h1 style="font-size:20px;margin:0 0 16px;color:#071d45">Reset your Electrova password</h1>
  <p style="font-size:14px;line-height:22px;margin:0 0 16px">Hi ${safeName},</p>
  <p style="font-size:14px;line-height:22px;margin:0 0 24px">We received a request to reset your password. This link is valid for ${expiryMinutes} minutes and can be used once.</p>
  <p style="margin:0 0 24px">
    <a href="${safeUrl}" style="display:inline-block;background:#d9652b;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:10px">Choose a new password</a>
  </p>
  <p style="font-size:12px;line-height:20px;color:#5b6475;margin:0 0 8px">If the button does not work, copy this link:</p>
  <p style="font-size:12px;line-height:20px;word-break:break-all;color:#5b6475;margin:0 0 24px">${safeUrl}</p>
  <p style="font-size:12px;line-height:20px;color:#5b6475;margin:0">If you did not request this, you can safely ignore this email.</p>
</div>`,
  });
}

async function sendPasswordChangedEmail({ to, name }) {
  const safeName = escapeHtml(name || 'there');

  return sendEmail({
    to,
    subject: 'Your Electrova password was changed',
    text: `Hi ${name || 'there'},\n\nYour Electrova password was changed successfully. If you did not make this change, contact support immediately.\n`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#111c2e">
  <h1 style="font-size:20px;margin:0 0 16px;color:#071d45">Your password was changed</h1>
  <p style="font-size:14px;line-height:22px;margin:0 0 16px">Hi ${safeName},</p>
  <p style="font-size:14px;line-height:22px;margin:0 0 16px">Your Electrova account password was changed successfully.</p>
  <p style="font-size:14px;line-height:22px;margin:0">If you did not make this change, contact support immediately.</p>
</div>`,
  });
}

module.exports = {
  isEmailConfigured,
  sendEmail,
  sendPasswordResetEmail,
  sendPasswordChangedEmail,
};
