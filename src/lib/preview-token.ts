import crypto from 'crypto';
import mongoose from 'mongoose';

export const PREVIEW_TOKEN_TTL_SECONDS = 2 * 60 * 60; // 2 hours

function getSecret(): string | null {
  const secret = process.env.KNOWLEDGE_PREVIEW_SECRET;
  return secret && secret.length >= 16 ? secret : null;
}

function sign(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

export function isPreviewTokenConfigured(): boolean {
  return Boolean(getSecret());
}

/** Single-article, short-lived signed token. Revision is embedded for revocation on edit. */
export function createPreviewToken(
  articleId: string,
  revision: number,
  ttlSeconds = PREVIEW_TOKEN_TTL_SECONDS
): string | null {
  const secret = getSecret();
  if (!secret || !mongoose.isValidObjectId(articleId)) return null;
  const expires = Math.floor(Date.now() / 1000) + Math.min(Math.max(60, ttlSeconds), PREVIEW_TOKEN_TTL_SECONDS);
  const payload = `${articleId}.${expires}.${Math.max(1, Math.floor(revision))}`;
  return `${payload}.${sign(payload, secret)}`;
}

/**
 * Verify signature, expiry and article binding. When `revision` is omitted, only the
 * token's own integrity is checked (useful before loading the article from MongoDB).
 */
export function verifyPreviewToken(
  token: string,
  articleId: string,
  revision?: number
): { valid: boolean; reason?: 'malformed' | 'expired' | 'revoked' | 'mismatch' } {
  const secret = getSecret();
  if (!secret || !token || typeof token !== 'string' || token.length > 300) {
    return { valid: false, reason: 'malformed' };
  }
  const parts = token.split('.');
  if (parts.length !== 4) return { valid: false, reason: 'malformed' };
  const [tokenId, expiresRaw, revisionRaw, signature] = parts;
  if (!mongoose.isValidObjectId(tokenId) || !/^\d+$/.test(expiresRaw) || !/^\d+$/.test(revisionRaw)) {
    return { valid: false, reason: 'malformed' };
  }

  const expected = sign(`${tokenId}.${expiresRaw}.${revisionRaw}`, secret);
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'mismatch' };
  }
  if (Number(expiresRaw) <= Math.floor(Date.now() / 1000)) return { valid: false, reason: 'expired' };
  if (tokenId !== articleId || (revision !== undefined && Number(revisionRaw) !== revision)) {
    return { valid: false, reason: 'revoked' };
  }
  return { valid: true };
}

/** Safe to store in an audit log without exposing the usable token. */
export function hashPreviewToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex').slice(0, 16);
}
