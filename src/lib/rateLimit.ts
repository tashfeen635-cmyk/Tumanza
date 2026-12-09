import { connectDB } from './db';
import { RateLimitRecordModel } from '@/models';

export interface RateLimitResult {
  allowed: boolean;
  remaining?: number;
  retryAfter?: number;
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  await connectDB();
  const now = Date.now();
  const record = await RateLimitRecordModel.findOne({ key }).lean();

  if (!record) {
    await RateLimitRecordModel.updateOne(
      { key },
      { $set: { key, count: 1, windowStart: new Date(now) } },
      { upsert: true }
    );
    return { allowed: true, remaining: limit - 1 };
  }

  const elapsed = now - new Date(record.windowStart).getTime();
  if (elapsed >= windowMs) {
    await RateLimitRecordModel.updateOne(
      { key },
      { $set: { count: 1, windowStart: new Date(now) } },
      { upsert: true }
    );
    return { allowed: true, remaining: limit - 1 };
  }

  if (record.count >= limit) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((windowMs - elapsed) / 1000)),
    };
  }

  await RateLimitRecordModel.updateOne({ key }, { $inc: { count: 1 } });
  return { allowed: true, remaining: Math.max(0, limit - record.count - 1) };
}
