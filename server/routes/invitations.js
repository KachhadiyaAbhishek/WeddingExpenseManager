import express from 'express';
import mongoose from 'mongoose';
import FamilyInvitation from '../models/FamilyInvitation.js';
import { requireAuth } from '../middleware/auth.js';
import { generateSecureToken, sha256 } from '../utils/crypto.js';
import { checkRateLimit } from '../utils/rateLimit.js';

const router = express.Router();
const INVITE_TTL_DAYS = 7;

// GET /api/invitations/validate/:token — Public validation (never bypasses login)
router.get('/validate/:token', async (req, res, next) => {
  try {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string' &&
        req.headers['x-forwarded-for'].split(',')[0].trim()) ||
      req.ip ||
      'unknown';

    const limit = await checkRateLimit({
      key: `invite-validate:${ip}`,
      maxAttempts: 30,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return res.status(429).json({
        valid: false,
        message: 'Too many invitation checks. Please try again later.',
      });
    }

    const rawToken = typeof req.params.token === 'string' ? req.params.token.trim() : '';
    if (!rawToken || rawToken.length < 16) {
      return res.status(404).json({
        valid: false,
        message: 'Invitation link is invalid, expired, or has been revoked.',
      });
    }

    const invitation = await FamilyInvitation.findOne({
      tokenHash: sha256(rawToken),
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .populate('familyId', 'familyName')
      .lean();

    if (!invitation || !invitation.familyId) {
      return res.status(404).json({
        valid: false,
        message: 'Invitation link is invalid, expired, or has been revoked.',
      });
    }

    res.status(200).json({
      valid: true,
      familyName: invitation.familyId.familyName,
      expiresAt: invitation.expiresAt,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/invitations — List invitations for authenticated family
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const invitations = await FamilyInvitation.find({
      familyId: req.familyId,
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .select('-tokenHash')
      .lean();

    res.status(200).json({ invitations });
  } catch (error) {
    next(error);
  }
});

// POST /api/invitations — Create a secure invitation link (raw token returned once)
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const label =
      typeof req.body?.label === 'string' && req.body.label.trim()
        ? req.body.label.trim().slice(0, 100)
        : 'WhatsApp Family Invite';

    const inviteToken = generateSecureToken(32);
    const expiresAt = new Date(
      Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000
    );

    const invitation = await FamilyInvitation.create({
      familyId: req.familyId,
      tokenHash: sha256(inviteToken),
      label,
      expiresAt,
    });

    res.status(201).json({
      message: 'Secure family invitation created.',
      inviteToken,
      invitation: {
        _id: invitation._id,
        label: invitation.label,
        expiresAt: invitation.expiresAt,
        revokedAt: invitation.revokedAt,
        createdAt: invitation.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/invitations/:id/revoke — Revoke an invitation link
router.post('/:id/revoke', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid invitation ID.' });
    }

    const updated = await FamilyInvitation.findOneAndUpdate(
      { _id: id, familyId: req.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { new: true }
    )
      .select('-tokenHash')
      .lean();

    if (!updated) {
      return res
        .status(404)
        .json({ message: 'Active invitation not found.' });
    }

    res.status(200).json({
      message: 'Invitation revoked successfully.',
      invitation: updated,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
