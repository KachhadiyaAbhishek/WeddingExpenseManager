import mongoose from 'mongoose';

const familyInvitationSchema = new mongoose.Schema(
  {
    familyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Family',
      required: [true, 'Family ID is required'],
      index: true,
    },
    tokenHash: {
      type: String,
      required: [true, 'Token hash is required'],
      unique: true,
    },
    label: {
      type: String,
      default: 'WhatsApp Family Invite',
      trim: true,
      maxlength: [100, 'Label cannot exceed 100 characters'],
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiration time is required'],
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'family_invitations',
  }
);

familyInvitationSchema.index({ familyId: 1, createdAt: -1 });
familyInvitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const FamilyInvitation =
  mongoose.models.FamilyInvitation ||
  mongoose.model('FamilyInvitation', familyInvitationSchema);

export default FamilyInvitation;
