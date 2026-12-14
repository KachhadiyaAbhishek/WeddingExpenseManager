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
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  if (!host || !user || !pass) {
    const err = new Error(
      'Email OTP service is not configured. Please set SMTP_HOST, SMTP_USER, and SMTP_PASS.'
    );
    err.statusCode = 503;
    throw err;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    auth: { user, pass },
  });
}

async function sendOtpEmail({ to, subject, heading, bodyHtml, plainText, otp }) {
  const transporter = getTransport();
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

  await transporter.sendMail({
    from,
    to,
    subject,
    text: plainText,
    html,
  });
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
