import RateLimitEntry from '../models/RateLimitEntry.js';

export async function checkRateLimit({ key, maxAttempts, windowMs }) {
  const now = new Date();
  await RateLimitEntry.deleteOne({ key, expiresAt: { $lte: now } });

  const entry = await RateLimitEntry.findOneAndUpdate(
    { key },
    {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt: new Date(Date.now() + windowMs) },
    },
    { upsert: true, new: true }
  );

  if (entry.count > maxAttempts) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((entry.expiresAt.getTime() - Date.now()) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export async function resetRateLimit(key) {
  await RateLimitEntry.deleteOne({ key });
}
