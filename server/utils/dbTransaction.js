import mongoose from 'mongoose';

/**
 * Executes a callback inside a MongoDB multi-document transaction when supported
 * (e.g., MongoDB Atlas replica sets) and falls back cleanly on standalone servers
 * where transactions are unsupported.
 */
export async function runWithTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    const msg = String(error?.message || '');
    const isUnsupported =
      error?.code === 20 ||
      error?.codeName === 'IllegalOperation' ||
      msg.includes('Transaction numbers are only allowed on a replica set member');

    if (isUnsupported) {
      return work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
