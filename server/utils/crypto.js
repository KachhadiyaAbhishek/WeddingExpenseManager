import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const BCRYPT_ROUNDS = 10;
let warnedMissingSecret = false;

export function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }

  if (process.env.NODE_ENV === 'production') {
    const err = new Error('JWT_SECRET environment variable is not configured.');
    err.statusCode = 500;
    throw err;
  }

  if (!warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      '[VivahBook] JWT_SECRET not set in .env; using derived development secret. Set JWT_SECRET in production.'
    );
  }

  const seed = process.env.MONGODB_URI || 'vivahbook-local-dev-secret';
  return crypto.createHmac('sha256', 'vivahbook-dev').update(seed).digest('hex');
}

export async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

export function validatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password cannot exceed 128 characters.';
  }
  return null;
}

export function generateSecureToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(otp, familyId) {
  return crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${String(familyId)}:${String(otp)}`)
    .digest('hex');
}

export function verifyOtpHash(otp, familyId, storedHash) {
  const candidate = hashOtp(otp, familyId);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(String(storedHash || ''), 'hex');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signSessionToken(family) {
  return jwt.sign(
    {
      familyId: String(family._id),
      tokenVersion: family.tokenVersion ?? 0,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function verifySessionToken(token) {
  return jwt.verify(token, getJwtSecret());
}
