import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import mongoose from 'mongoose';
import { requireAdmin, safeEqual } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { ArticleRevision } from '@/models';
import { containsRawHtml } from '@/models/Article';
import { cleanArticleString, type ArticleStatus } from '@/lib/article-validation';

export const unauthorizedResponse = () =>
  NextResponse.json({ error: 'Authentication required' }, { status: 401 });
export const badRequest = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });
export const conflict = (error: string) =>
  NextResponse.json({ error }, { status: 409 });
export const notFoundJson = () =>
  NextResponse.json({ error: 'Not found' }, { status: 404 });

export async function requireKnowledgeAdmin(request: Request): Promise<boolean> {
  try {
    return await requireAdmin(request);
  } catch {
    return false;
  }
}

export async function ensureDb(): Promise<boolean> {
  try {
    await connectDB();
    return true;
  } catch {
    return false;
  }
}

export function isValidId(id: string): boolean {
  return typeof id === 'string' && mongoose.isValidObjectId(id);
}

export function actorFromRequest(request: Request): string {
  const header = request.headers.get('x-admin-actor');
  return cleanArticleString(header, 120) || 'admin';
}

/**
 * Rate-limit bucket derived from credentials rather than the client-supplied
 * x-admin-actor label (which could otherwise be rotated to evade limits).
 */
export function rateLimitBucket(request: Request, scope: string): string {
  const credential =
    request.headers.get('authorization') || request.headers.get('cookie') || 'session';
  const fingerprint = createHash('sha256').update(credential).digest('hex').slice(0, 24);
  return `${scope}:${fingerprint}`;
}

export function isDuplicateKeyError(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error && (error as { code?: number }).code === 11000);
}

/** Append an immutable audit snapshot; version is derived atomically from existing revisions. */
export async function recordArticleRevision(
  articleId: string,
  status: ArticleStatus,
  snapshot: object,
  actor: string,
  note = ''
): Promise<void> {
  if (!isValidId(articleId)) return;
  const latest = await ArticleRevision.findOne({ articleId }).sort({ version: -1 }).select('version').lean();
  const version = (Number(latest?.version) || 0) + 1;
  await ArticleRevision.create({
    articleId: new mongoose.Types.ObjectId(articleId),
    version,
    status,
    snapshot,
    actor,
    note: cleanArticleString(note, 1000),
  });
}

export function collectEditorialWarnings(doc: any): string[] {
  const warnings: string[] = [];
  if (!doc) return warnings;
  if (containsRawHtml(doc)) warnings.push('Raw HTML detected in article fields.');
  if (!doc.excerpt) warnings.push('Excerpt is empty.');
  if (!doc.lastReviewedAt) warnings.push('Evidence review date (lastReviewedAt) is missing.');
  if (!doc.sections?.length) warnings.push('No content sections have been added.');
  if (!doc.heroImage?.url) warnings.push('Hero image is missing.');
  else if (!doc.heroImage.alt || !doc.heroImage.source || !doc.heroImage.licence) {
    warnings.push('Hero image alt text, source or licence is incomplete.');
  }

  const references = Array.isArray(doc.references) ? doc.references : [];
  const unverified = references.filter((ref: any) => ref.verificationStatus !== 'Verified').length;
  if (unverified > 0) {
    warnings.push(`${unverified} reference${unverified === 1 ? '' : 's'} not marked Verified.`);
  }
  if (references.length === 0 && doc.status === 'Published') {
    warnings.push('Published health content has no listed references.');
  }
  const authorId = doc.authorId ? String(doc.authorId) : '';
  const reviewerId = doc.reviewerId ? String(doc.reviewerId) : '';
  if (!authorId) warnings.push('No named author selected.');
  if (!reviewerId) warnings.push('No named reviewer selected.');
  return warnings;
}

export function publicationGateEnabled(): boolean {
  return process.env.KNOWLEDGE_REQUIRE_VERIFIED_REFERENCES === 'true';
}

/** Optional shared-secret gate for internal revalidation endpoints. */
export function secretAllowed(request: Request, envName: string): boolean {
  const expected = process.env[envName];
  if (!expected) return true;
  const provided = request.headers.get('x-knowledge-secret') || '';
  return Boolean(provided) && safeEqual(provided, expected);
}

export async function parseJsonBody(request: Request): Promise<any | null> {
  try {
    const body = await request.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

export function serializeArticle(doc: any) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  return {
    ...plain,
    _id: String(plain._id),
    categoryId: plain.categoryId ? String(plain.categoryId) : null,
    authorId: plain.authorId ? String(plain.authorId) : null,
    reviewerId: plain.reviewerId ? String(plain.reviewerId) : null,
    relatedProducts: Array.isArray(plain.relatedProducts)
      ? plain.relatedProducts.map((rel: any) => ({ ...rel, productId: String(rel.productId) }))
      : [],
  };
}

export function hasUnverifiedReferences(doc: any): boolean {
  const references = Array.isArray(doc?.references) ? doc.references : [];
  return references.some((ref: any) => ref.verificationStatus !== 'Verified');
}
