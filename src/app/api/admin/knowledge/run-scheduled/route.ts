import { NextResponse } from 'next/server';
import { Article } from '@/models';
import { safeEqual } from '@/lib/auth';
import {
  ensureDb,
  hasUnverifiedReferences,
  publicationGateEnabled,
  recordArticleRevision,
} from '@/lib/knowledge-admin';
import { safeRevalidateKnowledge } from '@/lib/knowledge-revalidate';

export const dynamic = 'force-dynamic';

function isAuthorized(request: Request): boolean {
  const expected = process.env.KNOWLEDGE_CRON_TOKEN;
  if (!expected || expected.length < 16) return false;
  const header = request.headers.get('authorization') || '';
  if (!header.startsWith('Bearer ')) return false;
  const token = header.slice(7).trim();
  return Boolean(token) && safeEqual(token, expected);
}

function safeRevalidate(slug: string): boolean {
  return safeRevalidateKnowledge({ slug });
}

async function retryPendingRevalidations(limit: number): Promise<number> {
  const pending = await Article.find({ status: 'Published', revalidationPending: true })
    .limit(limit)
    .select('slug')
    .lean();
  let cleared = 0;
  for (const article of pending) {
    if (!safeRevalidate(String(article.slug))) continue;
    await Article.updateOne({ _id: article._id }, { $set: { revalidationPending: false } });
    cleared += 1;
  }
  return cleared;
}

export async function POST(request: Request) {
  // Never run without a distinct, strong cron token (never ADMIN_SECRET_TOKEN).
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Invalid or missing cron token' }, { status: 401 });
  }
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const now = new Date();
  const published: string[] = [];
  const skippedUnverified: string[] = [];

  // Bounded batch so a large backlog never blocks the event loop indefinitely.
  const due = await Article.find({ status: 'Scheduled', scheduledAt: { $lte: now } })
    .sort({ scheduledAt: 1 })
    .limit(50)
    .select('_id slug title scheduledAt references')
    .lean();

  const gateEnabled = publicationGateEnabled();

  for (const candidate of due) {
    // Optional owner gate applies equally to scheduled publication.
    if (gateEnabled && hasUnverifiedReferences(candidate)) {
      skippedUnverified.push(String(candidate.slug));
      console.warn('[Knowledge scheduler] Skipped scheduled article with unverified references:', candidate.slug);
      continue;
    }
    // Atomic claim: if another cron tick or admin already transitioned this document,
    // the filter matches nothing and this loop iteration does nothing.
    const claimed = await Article.findOneAndUpdate(
      { _id: candidate._id, status: 'Scheduled', scheduledAt: { $lte: now } },
      {
        $set: { status: 'Published', publishedAt: now, updatedBy: 'scheduler:cron' },
        $unset: { scheduledAt: '' },
        $inc: { revision: 1 },
      },
      { new: true }
    );
    if (!claimed) continue;

    try {
      await recordArticleRevision(
        String(claimed._id),
        'Published',
        claimed.toObject(),
        'scheduler:cron',
        `Scheduled publication executed (scheduledAt ${candidate.scheduledAt ? new Date(candidate.scheduledAt).toISOString() : 'n/a'} UTC)`
      );
    } catch (error) {
      console.error('[Knowledge scheduler] Failed to record revision for', claimed.slug, error);
    }

    // Revalidate after DB publication. Status stays Published (never double-published).
    if (!safeRevalidate(String(claimed.slug))) {
      await Article.updateOne({ _id: claimed._id }, { $set: { revalidationPending: true } });
    }
    published.push(String(claimed.slug));
  }

  const clearedRevalidations = await retryPendingRevalidations(20);
  return NextResponse.json({
    ranAt: now.toISOString(),
    claimed: published.length,
    publishedSlugs: published,
    skippedUnverifiedSlugs: skippedUnverified,
    clearedPendingRevalidations: clearedRevalidations,
  });
}

export { isAuthorized };
