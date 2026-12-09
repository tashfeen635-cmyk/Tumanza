import { connectDB } from './db';
import { getClientIp } from './clientIp';
import { LoginAttempt } from '@/models';

const MAX_ATTEMPTS = 3;
const LOCK_MS = 60 * 1000;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;

export function getClientKey(request: Request, username = ''): string {
  return `${getClientIp(request)}:${username.trim().toLowerCase()}`;
}

export async function checkLoginLock(key: string): Promise<{ locked: boolean; retryAfter: number }> {
  await connectDB();
  const record = await LoginAttempt.findOne({ key }).lean();
  if (!record) return { locked: false, retryAfter: 0 };

  const now = Date.now();
  const lockedUntil = record.lockedUntil ? new Date(record.lockedUntil).getTime() : 0;

  if (lockedUntil > now) {
    return { locked: true, retryAfter: Math.ceil((lockedUntil - now) / 1000) };
  }
  if (lockedUntil > 0) {
    await LoginAttempt.deleteOne({ key });
    return { locked: false, retryAfter: 0 };
  }
  if (now - new Date(record.lastFailure).getTime() > FAILURE_WINDOW_MS) {
    await LoginAttempt.deleteOne({ key });
  }
  return { locked: false, retryAfter: 0 };
}

export async function registerLoginFailure(key: string): Promise<{
  locked: boolean;
  retryAfter: number;
  attemptsRemaining: number;
}> {
  await connectDB();
  const now = new Date();
  const record = await LoginAttempt.findOne({ key }).lean();

  let failures = 1;
  let lockedUntil: Date | null = null;

  if (record) {
    const existingLock = record.lockedUntil ? new Date(record.lockedUntil).getTime() : 0;
    if (existingLock > now.getTime()) {
      return {
        locked: true,
        retryAfter: Math.ceil((existingLock - now.getTime()) / 1000),
        attemptsRemaining: 0,
      };
    }
    const expiredWindow =
      now.getTime() - new Date(record.lastFailure).getTime() > FAILURE_WINDOW_MS;
    failures = existingLock > 0 || expiredWindow ? 1 : (record.failures || 0) + 1;
  }

  if (failures >= MAX_ATTEMPTS) {
    lockedUntil = new Date(now.getTime() + LOCK_MS);
  }

  await LoginAttempt.updateOne(
    { key },
    { $set: { key, failures, lastFailure: now, lockedUntil } },
    { upsert: true }
  );

  if (lockedUntil) {
    return { locked: true, retryAfter: Math.ceil(LOCK_MS / 1000), attemptsRemaining: 0 };
  }
  return { locked: false, retryAfter: 0, attemptsRemaining: MAX_ATTEMPTS - failures };
}

export async function clearLoginFailures(key: string): Promise<void> {
  await connectDB();
  await LoginAttempt.deleteOne({ key });
}
