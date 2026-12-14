import mongoose from 'mongoose';

const passwordResetOtpSchema = new mongoose.Schema(
  {
    familyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Family',
      required: [true, 'Family ID is required'],
      index: true,
    },
    purpose: {
      type: String,
      enum: ['password_reset', 'delete_account'],
      default: 'password_reset',
    },
    otpHash: {
      type: String,
      required: [true, 'OTP hash is required'],
    },
    expiresAt: {
      type: Date,
      required: [true, 'OTP expiration is required'],
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastSentAt: {
      type: Date,
      default: Date.now,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    resetTokenHash: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'password_reset_otps',
  }
);

// Automatically remove expired OTP records using MongoDB TTL index
passwordResetOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
passwordResetOtpSchema.index({ familyId: 1, createdAt: -1 });

const PasswordResetOtp =
  mongoose.models.PasswordResetOtp ||
  mongoose.model('PasswordResetOtp', passwordResetOtpSchema);

export default PasswordResetOtp;
