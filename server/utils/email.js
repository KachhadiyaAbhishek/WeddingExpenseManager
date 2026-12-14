import nodemailer from 'nodemailer';

let customTransport = null;

/**
 * Allows automated tests to inject an in-memory/mock nodemailer transport.
 */
export function setMailTransport(transport) {
  customTransport = transport;
}

function getTransport() {
  if (customTransport) return customTransport;

  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT?.trim()) || 587;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const secureEnv = process.env.SMTP_SECURE?.trim().toLowerCase();

  if (!host || !user || !pass) {
    const err = new Error(
      'Email OTP service is not configured. Please set SMTP_HOST, SMTP_USER, and SMTP_PASS (or BREVO_API_KEY / RESEND_API_KEY).'
    );
    err.statusCode = 503;
    throw err;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: secureEnv === 'true' || port === 465,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

async function sendViaBrevo({ from, to, subject, plainText, html }) {
  const apiKey = process.env.BREVO_API_KEY.trim();
  const senderEmail = from.match(/<([^>]+)>/)?.[1] || from;
  const senderName = from.includes('<') ? from.split('<')[0].trim() : 'VivahBook';

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: { name: senderName || 'VivahBook', email: senderEmail },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: plainText,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Brevo API error (${res.status}): ${errBody}`);
  }
}

async function sendViaResend({ from, to, subject, plainText, html }) {
  const apiKey = process.env.RESEND_API_KEY.trim();
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
      text: plainText,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Resend API error (${res.status}): ${errBody}`);
  }
}

async function sendOtpEmail({ to, subject, heading, bodyHtml, plainText, otp }) {
  const from =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'no-reply@vivahbook.app';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background-color: #FAF8F4; border: 1px solid #EDE7DD; border-radius: 16px; color: #261F20;">
      <p style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #8A2D46; font-weight: 700; margin: 0 0 8px;">VivahBook Security</p>
      <h2 style="margin: 0 0 12px; font-size: 22px; color: #261F20;">${heading}</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #4A4340;">
        ${bodyHtml}
      </p>
      <div style="background: #FFFFFF; border: 1px solid #E2DDD5; border-radius: 12px; padding: 16px; text-align: center; margin-bottom: 16px;">
        <span style="font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #822940;">${otp}</span>
      </div>
      <p style="margin: 0; font-size: 12px; color: #736B68;">
        This code expires in <strong>5 minutes</strong>. If you did not initiate this request, secure your family password immediately.
      </p>
    </div>
  `;

  try {
    if (!customTransport && process.env.BREVO_API_KEY?.trim()) {
      await sendViaBrevo({ from, to, subject, plainText, html });
      return;
    }

    if (!customTransport && process.env.RESEND_API_KEY?.trim()) {
      await sendViaResend({ from, to, subject, plainText, html });
      return;
    }

    const transporter = getTransport();
    await transporter.sendMail({
      from,
      to,
      subject,
      text: plainText,
      html,
    });
  } catch (error) {
    console.error('[VivahBook Email Error]', error?.message || error);
    if (error?.statusCode) throw error;
    const wrapped = new Error(
      'Unable to send OTP email right now. Check your email service configuration and server logs.'
    );
    wrapped.statusCode = 502;
    throw wrapped;
  }
}

export async function sendPasswordResetOtpEmail({ to, familyName, otp }) {
  return sendOtpEmail({
    to,
    otp,
    subject: 'VivahBook – Your Password Reset OTP',
    heading: 'Password Reset OTP',
    bodyHtml: `Use the 6-digit verification code below to reset the shared family password for <strong>${familyName}</strong>:`,
    plainText: `Your VivahBook password reset OTP for ${familyName} is ${otp}. This code expires in 5 minutes.`,
  });
}

export async function sendAccountDeletionOtpEmail({ to, familyName, otp }) {
  return sendOtpEmail({
    to,
    otp,
    subject: 'VivahBook – Confirm Permanent Account Deletion',
    heading: 'Confirm Account Deletion',
    bodyHtml: `You requested to <strong>permanently delete</strong> the family account <strong>${familyName}</strong> along with all expenses, transactions, and invitations. Enter this 6-digit OTP to confirm:`,
    plainText: `Your VivahBook permanent account deletion OTP for ${familyName} is ${otp}. This code expires in 5 minutes. All expenses and transactions will be permanently deleted.`,
  });
}
