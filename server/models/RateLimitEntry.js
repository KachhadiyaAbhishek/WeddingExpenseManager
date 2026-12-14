import mongoose from 'mongoose';

const rateLimitEntrySchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
    },
    count: {
      type: Number,
      default: 1,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    collection: 'rate_limits',
  }
);

rateLimitEntrySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RateLimitEntry =
  mongoose.models.RateLimitEntry ||
  mongoose.model('RateLimitEntry', rateLimitEntrySchema);

export default RateLimitEntry;
