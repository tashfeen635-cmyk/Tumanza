import { NextResponse } from 'next/server';
import { Article } from '@/models';
import { ARTICLE_STATUSES, canTransitionArticleStatus, cleanArticleString, type ArticleStatus } from '@/lib/article-validation';
import {
  actorFromRequest,
  badRequest,
  conflict,
  ensureDb,
  hasUnverifiedReferences,
  isValidId,
  notFoundJson,
  parseJsonBody,
  publicationGateEnabled,
  recordArticleRevision,
  requireKnowledgeAdmin,
  serializeArticle,
  unauthorizedResponse,
} from '@/lib/knowledge-admin';
import { safeRevalidateKnowledge } from '@/lib/knowledge-revalidate';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Props) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  const { id } = await params;
  if (!isValidId(id)) return badRequest('Invalid article id');
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const body = await parseJsonBody(request);
  const target = body?.status;
  if (!ARTICLE_STATUSES.includes(target)) return badRequest('Invalid status');
  const nextStatus = target as ArticleStatus;
  const note = cleanArticleString(body?.note, 1000);

  const existing = await Article.findById(id);
  if (!existing) return notFoundJson();
  if (!canTransitionArticleStatus(existing.status, nextStatus)) {
    return conflict(`Transition from ${existing.status} to ${nextStatus} is not allowed`);
  }

  // Optional owner-configured publication gate: block unverified cited references.
  if (nextStatus === 'Published' && publicationGateEnabled() && hasUnverifiedReferences(existing)) {
    return conflict('Publication blocked: one or more references are not marked Verified');
  }

  let scheduledAt: Date | null = null;
  if (nextStatus === 'Scheduled') {
    const raw = body?.scheduledAt;
    scheduledAt = raw ? new Date(String(raw)) : null;
    if (!scheduledAt || Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
      return badRequest('A future scheduledAt date is required when scheduling');
    }
  }

  const actor = actorFromRequest(request);
  const now = new Date();
  const update: Record<string, unknown> = {
    status: nextStatus,
    scheduledAt,
    updatedBy: actor,
  };
  if (nextStatus === 'Published' && !existing.publishedAt) update.publishedAt = now;
  if (nextStatus === 'Scheduled' && body?.scheduledAt) update.publishedAt = null;

  const updated = await Article.findOneAndUpdate(
    { _id: id, status: existing.status },
    { $set: update, $inc: { revision: 1 } },
    { new: true, runValidators: true }
  );
  if (!updated) return conflict('Article status changed concurrently; reload and retry');

  await recordArticleRevision(
    id,
    nextStatus,
    updated.toObject(),
    actor,
    note || `Status changed to ${nextStatus}`
  );
  if (!safeRevalidateKnowledge({ slug: updated.slug }) && nextStatus === 'Published') {
    // Flag for automatic retry on the next scheduler tick (plan §11.6).
    await Article.updateOne({ _id: id }, { $set: { revalidationPending: true } });
  }
  return NextResponse.json({ article: serializeArticle(updated) });
}
