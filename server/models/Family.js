import mongoose from 'mongoose';

const familySchema = new mongoose.Schema(
  {
    familyName: {
      type: String,
      required: [true, 'Family name is required'],
      trim: true,
      minlength: [2, 'Family name must be at least 2 characters'],
      maxlength: [100, 'Family name cannot exceed 100 characters'],
    },
    username: {
      type: String,
      required: [true, 'Family username is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[a-z0-9._-]{3,30}$/,
        'Username must be 3 to 30 characters using letters, numbers, dots, underscores, or hyphens',
      ],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    recoveryEmail: {
      type: String,
      required: [true, 'Recovery email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        'Please enter a valid recovery email address',
      ],
    },
    recoveryEmailVerified: {
      type: Boolean,
      default: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    collection: 'families',
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

const Family =
  mongoose.models.Family || mongoose.model('Family', familySchema);

export default Family;
