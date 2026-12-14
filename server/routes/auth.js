import express from 'express';
import Family from '../models/Family.js';
import FamilyInvitation from '../models/FamilyInvitation.js';
import Expense from '../models/Expense.js';
import ExpenseTransaction from '../models/ExpenseTransaction.js';
import PasswordResetOtp from '../models/PasswordResetOtp.js';
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
} from '../middleware/auth.js';
import {
  generateOtpCode,
  generateSecureToken,
  hashOtp,
  hashPassword,
  sha256,
  signSessionToken,
  validatePasswordStrength,
  verifyOtpHash,
  verifyPassword,
} from '../utils/crypto.js';
import {
  sendAccountDeletionOtpEmail,
  sendPasswordResetOtpEmail,
} from '../utils/email.js';
import { checkRateLimit, resetRateLimit } from '../utils/rateLimit.js';
import { runWithTransaction } from '../utils/dbTransaction.js';

const router = express.Router();

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const OTP_EXPIRY_MS = 5 * 60 * 1000;
const RESET_WINDOW_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

// POST /api/auth/register — Create a new Family account
router.post('/register', async (req, res, next) => {
  try {
    const ip = getClientIp(req);
    const limit = await checkRateLimit({
      key: `register:${ip}`,
      maxAttempts: 10,
      windowMs: FIFTEEN_MINUTES_MS,
    });
    if (!limit.allowed) {
      return res.status(429).json({
        message: `Too many registration attempts. Please try again in ${limit.retryAfterSeconds} seconds.`,
      });
    }

    const familyName =
      typeof req.body?.familyName === 'string' ? req.body.familyName.trim() : '';
    const username =
      typeof req.body?.username === 'string'
        ? req.body.username.trim().toLowerCase()
        : '';
    const recoveryEmail =
      typeof req.body?.recoveryEmail === 'string'
        ? req.body.recoveryEmail.trim().toLowerCase()
        : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string'
        ? req.body.confirmPassword
        : '';

    if (!familyName || familyName.length < 2) {
      return res
        .status(400)
        .json({ message: 'Family name must be at least 2 characters.' });
    }
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return res.status(400).json({
        message:
          'Username must be 3 to 30 characters (letters, numbers, ., _, or -).',
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recoveryEmail)) {
      return res
        .status(400)
        .json({ message: 'Please enter a valid recovery email address.' });
    }

    const pwError = validatePasswordStrength(password);
    if (pwError) {
      return res.status(400).json({ message: pwError });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const existing = await Family.findOne({
      $or: [{ username }, { recoveryEmail }],
    }).lean();

    if (existing) {
      if (existing.username === username) {
        return res
          .status(409)
          .json({ message: 'That family username is already taken.' });
      }
      return res
        .status(409)
        .json({ message: 'That recovery email is already registered.' });
    }

    const passwordHash = await hashPassword(password);
    const family = await Family.create({
      familyName,
      username,
      recoveryEmail,
      passwordHash,
      recoveryEmailVerified: false,
      tokenVersion: 0,
    });

    const token = signSessionToken(family);
    setSessionCookie(res, token);

    res.status(201).json({
      message: 'Family account created successfully.',
      family: family.toJSON(),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res
        .status(409)
        .json({ message: 'Username or recovery email already exists.' });
    }
    next(error);
  }
});

// POST /api/auth/login — Shared Family Login
router.post('/login', async (req, res, next) => {
  try {
    const ip = getClientIp(req);
    const username =
      typeof req.body?.username === 'string'
        ? req.body.username.trim().toLowerCase()
        : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const rateKey = `login:${ip}:${username || 'anon'}`;
    const limit = await checkRateLimit({
      key: rateKey,
      maxAttempts: 10,
      windowMs: FIFTEEN_MINUTES_MS,
    });
    if (!limit.allowed) {
      return res.status(429).json({
        message: `Too many login attempts. Please wait ${limit.retryAfterSeconds} seconds before trying again.`,
      });
    }

    if (!username || !password) {
      return res
        .status(400)
        .json({ message: 'Family username and password are required.' });
    }

    const family = await Family.findOne({ username }).select('+passwordHash');
    if (!family) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    const isMatch = await verifyPassword(password, family.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    await resetRateLimit(rateKey);

    const token = signSessionToken(family);
    setSessionCookie(res, token);

    res.status(200).json({
      message: 'Logged in successfully.',
      family: family.toJSON(),
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/logout — Clear session cookie
router.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.status(200).json({ message: 'Logged out successfully.' });
});

// GET /api/auth/me — Verify active session
router.get('/me', requireAuth, (req, res) => {
  res.status(200).json({
    authenticated: true,
    family: req.family.toJSON(),
  });
});

// POST /api/auth/change-password — Update shared family password & invalidate prior sessions
router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword =
      typeof req.body?.currentPassword === 'string'
        ? req.body.currentPassword
        : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmNewPassword =
      typeof req.body?.confirmNewPassword === 'string'
        ? req.body.confirmNewPassword
        : '';

    if (!currentPassword) {
      return res
        .status(400)
        .json({ message: 'Current password is required.' });
    }

    const pwError = validatePasswordStrength(newPassword);
    if (pwError) {
      return res.status(400).json({ message: pwError });
    }

    if (newPassword !== confirmNewPassword) {
      return res
        .status(400)
        .json({ message: 'New passwords do not match.' });
    }

    const family = await Family.findById(req.familyId).select('+passwordHash');
    if (!family) {
      return res.status(404).json({ message: 'Family account not found.' });
    }

    const isCurrentValid = await verifyPassword(
      currentPassword,
      family.passwordHash
    );
    if (!isCurrentValid) {
      return res
        .status(400)
        .json({ message: 'Current password is incorrect.' });
    }

    family.passwordHash = await hashPassword(newPassword);
    family.tokenVersion = (family.tokenVersion ?? 0) + 1;
    await family.save();

    // Re-issue cookie for the current device so other sessions are invalidated
    const freshToken = signSessionToken(family);
    setSessionCookie(res, freshToken);

    res.status(200).json({
      message:
        'Password updated successfully. All other active family sessions have been signed out.',
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/forgot-password/send-otp — Send 6-digit OTP to registered recovery email
router.post('/forgot-password/send-otp', async (req, res, next) => {
  try {
    const ip = getClientIp(req);
    const recoveryEmail =
      typeof req.body?.recoveryEmail === 'string'
        ? req.body.recoveryEmail.trim().toLowerCase()
        : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recoveryEmail)) {
      return res
        .status(400)
        .json({ message: 'Please enter a valid recovery email address.' });
    }

    // Cooldown enforced uniformly on IP + email hash so account existence is never leaked
    const emailKey = sha256(recoveryEmail);
    const cooldownLimit = await checkRateLimit({
      key: `otp-cooldown:${ip}:${emailKey}`,
      maxAttempts: 1,
      windowMs: OTP_COOLDOWN_MS,
    });
    if (!cooldownLimit.allowed) {
      return res.status(429).json({
        message: `Please wait ${cooldownLimit.retryAfterSeconds} seconds before requesting another OTP.`,
      });
    }

    const windowLimit = await checkRateLimit({
      key: `otp-window:${ip}`,
      maxAttempts: 8,
      windowMs: FIFTEEN_MINUTES_MS,
    });
    if (!windowLimit.allowed) {
      return res.status(429).json({
        message: `Too many OTP requests. Please try again in ${windowLimit.retryAfterSeconds} seconds.`,
      });
    }

    const genericMessage =
      'If an account with that recovery email exists, a 6-digit OTP has been sent.';

    const family = await Family.findOne({ recoveryEmail });
    if (!family) {
      return res.status(200).json({ message: genericMessage });
    }

    const otp = generateOtpCode();
    const otpHash = hashOtp(otp, family._id);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);

    await PasswordResetOtp.deleteMany({
      familyId: family._id,
      purpose: 'password_reset',
    });
    await PasswordResetOtp.create({
      familyId: family._id,
      purpose: 'password_reset',
      otpHash,
      expiresAt,
      attempts: 0,
      lastSentAt: now,
    });

    await sendPasswordResetOtpEmail({
      to: family.recoveryEmail,
      familyName: family.familyName,
      otp,
    });

    res.status(200).json({ message: genericMessage });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/forgot-password/verify-otp — Verify 6-digit OTP
router.post('/forgot-password/verify-otp', async (req, res, next) => {
  try {
    const ip = getClientIp(req);
    const verifyLimit = await checkRateLimit({
      key: `otp-verify:${ip}`,
      maxAttempts: 15,
      windowMs: FIFTEEN_MINUTES_MS,
    });
    if (!verifyLimit.allowed) {
      return res.status(429).json({
        message: `Too many verification attempts. Please try again in ${verifyLimit.retryAfterSeconds} seconds.`,
      });
    }

    const recoveryEmail =
      typeof req.body?.recoveryEmail === 'string'
        ? req.body.recoveryEmail.trim().toLowerCase()
        : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';

    if (!recoveryEmail || !/^\d{6}$/.test(otp)) {
      return res
        .status(400)
        .json({ message: 'Valid recovery email and 6-digit OTP are required.' });
    }

    const family = await Family.findOne({ recoveryEmail });
    if (!family) {
      return res.status(400).json({ message: 'Invalid or expired OTP.' });
    }

    const otpRecord = await PasswordResetOtp.findOne({
      familyId: family._id,
      purpose: 'password_reset',
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!otpRecord) {
      return res.status(400).json({ message: 'Invalid or expired OTP.' });
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        message:
          'Maximum OTP verification attempts exceeded. Please request a new OTP.',
      });
    }

    otpRecord.attempts += 1;

    if (!verifyOtpHash(otp, family._id, otpRecord.otpHash)) {
      await otpRecord.save();
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - otpRecord.attempts);
      return res.status(400).json({
        message:
          remaining > 0
            ? `Invalid OTP. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`
            : 'Maximum OTP verification attempts exceeded. Please request a new OTP.',
      });
    }

    const resetToken = generateSecureToken(24);
    otpRecord.verifiedAt = new Date();
    otpRecord.resetTokenHash = sha256(resetToken);
    otpRecord.expiresAt = new Date(Date.now() + RESET_WINDOW_MS);
    await otpRecord.save();

    res.status(200).json({
      message: 'OTP verified successfully. Please choose a new password.',
      resetToken,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/forgot-password/reset-password — Complete password reset using verified token
router.post('/forgot-password/reset-password', async (req, res, next) => {
  try {
    const recoveryEmail =
      typeof req.body?.recoveryEmail === 'string'
        ? req.body.recoveryEmail.trim().toLowerCase()
        : '';
    const resetToken =
      typeof req.body?.resetToken === 'string' ? req.body.resetToken.trim() : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmNewPassword =
      typeof req.body?.confirmNewPassword === 'string'
        ? req.body.confirmNewPassword
        : '';

    if (!recoveryEmail || !resetToken) {
      return res
        .status(400)
        .json({ message: 'Recovery email and reset token are required.' });
    }

    const pwError = validatePasswordStrength(newPassword);
    if (pwError) {
      return res.status(400).json({ message: pwError });
    }
    if (newPassword !== confirmNewPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const family = await Family.findOne({ recoveryEmail }).select('+passwordHash');
    if (!family) {
      return res
        .status(400)
        .json({ message: 'Invalid or expired password reset session.' });
    }

    const otpRecord = await PasswordResetOtp.findOne({
      familyId: family._id,
      purpose: 'password_reset',
      resetTokenHash: sha256(resetToken),
      verifiedAt: { $ne: null },
      expiresAt: { $gt: new Date() },
    });

    if (!otpRecord) {
      return res.status(400).json({
        message: 'Invalid or expired reset session. Please verify OTP again.',
      });
    }

    family.passwordHash = await hashPassword(newPassword);
    family.recoveryEmailVerified = true;
    family.tokenVersion = (family.tokenVersion ?? 0) + 1;
    await family.save();

    await PasswordResetOtp.deleteMany({
      familyId: family._id,
      purpose: 'password_reset',
    });
    clearSessionCookie(res);

    res.status(200).json({
      message:
        'Password reset successfully. Please sign in with your new family password.',
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/delete-account/send-otp — Verify password & email OTP for permanent deletion
router.post('/delete-account/send-otp', requireAuth, async (req, res, next) => {
  try {
    const ip = getClientIp(req);
    const currentPassword =
      typeof req.body?.currentPassword === 'string'
        ? req.body.currentPassword
        : '';

    if (!currentPassword) {
      return res.status(400).json({ message: 'Current password is required.' });
    }

    const family = await Family.findById(req.familyId).select('+passwordHash');
    if (!family) {
      return res.status(404).json({ message: 'Family account not found.' });
    }

    const isPasswordValid = await verifyPassword(
      currentPassword,
      family.passwordHash
    );
    if (!isPasswordValid) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    const cooldownLimit = await checkRateLimit({
      key: `delete-otp-cooldown:${String(family._id)}`,
      maxAttempts: 1,
      windowMs: OTP_COOLDOWN_MS,
    });
    if (!cooldownLimit.allowed) {
      return res.status(429).json({
        message: `Please wait ${cooldownLimit.retryAfterSeconds} seconds before requesting another deletion OTP.`,
      });
    }

    const windowLimit = await checkRateLimit({
      key: `delete-otp-window:${ip}`,
      maxAttempts: 8,
      windowMs: FIFTEEN_MINUTES_MS,
    });
    if (!windowLimit.allowed) {
      return res.status(429).json({
        message: `Too many requests. Please try again in ${windowLimit.retryAfterSeconds} seconds.`,
      });
    }

    const otp = generateOtpCode();
    const otpHash = hashOtp(otp, `${String(family._id)}:delete_account`);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);

    await PasswordResetOtp.deleteMany({
      familyId: family._id,
      purpose: 'delete_account',
    });
    await PasswordResetOtp.create({
      familyId: family._id,
      purpose: 'delete_account',
      otpHash,
      expiresAt,
      attempts: 0,
      lastSentAt: now,
    });

    await sendAccountDeletionOtpEmail({
      to: family.recoveryEmail,
      familyName: family.familyName,
      otp,
    });

    res.status(200).json({
      message: `A 6-digit confirmation OTP has been sent to ${family.recoveryEmail}.`,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/delete-account/confirm — Permanently delete Family and all isolated data
router.post('/delete-account/confirm', requireAuth, async (req, res, next) => {
  try {
    const currentPassword =
      typeof req.body?.currentPassword === 'string'
        ? req.body.currentPassword
        : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';

    if (!currentPassword) {
      return res.status(400).json({ message: 'Current password is required.' });
    }
    if (!/^\d{6}$/.test(otp)) {
      return res
        .status(400)
        .json({ message: 'Please enter the 6-digit confirmation OTP.' });
    }

    const family = await Family.findById(req.familyId).select('+passwordHash');
    if (!family) {
      return res.status(404).json({ message: 'Family account not found.' });
    }

    const isPasswordValid = await verifyPassword(
      currentPassword,
      family.passwordHash
    );
    if (!isPasswordValid) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    const otpRecord = await PasswordResetOtp.findOne({
      familyId: family._id,
      purpose: 'delete_account',
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!otpRecord) {
      return res
        .status(400)
        .json({ message: 'Invalid or expired confirmation OTP.' });
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        message:
          'Maximum OTP verification attempts exceeded. Please request a new OTP.',
      });
    }

    otpRecord.attempts += 1;
    if (
      !verifyOtpHash(
        otp,
        `${String(family._id)}:delete_account`,
        otpRecord.otpHash
      )
    ) {
      await otpRecord.save();
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - otpRecord.attempts);
      return res.status(400).json({
        message:
          remaining > 0
            ? `Invalid OTP. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`
            : 'Maximum OTP verification attempts exceeded. Please request a new OTP.',
      });
    }

    await runWithTransaction(async (session) => {
      const opt = session ? { session } : undefined;
      await ExpenseTransaction.deleteMany({ familyId: family._id }, opt);
      await Expense.deleteMany({ familyId: family._id }, opt);
      await FamilyInvitation.deleteMany({ familyId: family._id }, opt);
      await PasswordResetOtp.deleteMany({ familyId: family._id }, opt);
      await Family.deleteOne({ _id: family._id }, opt);
    });

    clearSessionCookie(res);

    res.status(200).json({
      message:
        'Your family account and all associated expenses and transactions have been permanently deleted.',
    });
  } catch (error) {
    next(error);
  }
});

export default router;
