import Family from '../models/Family.js';
import { verifySessionToken } from '../utils/crypto.js';

export const SESSION_COOKIE_NAME = 'vivahbook_session';
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  };
}

export function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    ...getCookieOptions(),
    maxAge: SESSION_MAX_AGE_MS,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions());
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (!token) {
      return res.status(401).json({ message: 'Authentication required.' });
    }

    let decoded;
    try {
      decoded = verifySessionToken(token);
    } catch {
      clearSessionCookie(res);
      return res.status(401).json({ message: 'Session expired or invalid.' });
    }

    const family = await Family.findById(decoded.familyId);
    if (!family || family.tokenVersion !== decoded.tokenVersion) {
      clearSessionCookie(res);
      return res.status(401).json({ message: 'Session has been invalidated.' });
    }

    req.family = family;
    req.familyId = family._id;
    next();
  } catch (error) {
    next(error);
  }
}
