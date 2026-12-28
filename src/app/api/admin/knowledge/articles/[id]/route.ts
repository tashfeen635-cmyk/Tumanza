import { NextResponse } from 'next/server';
import { articles as legacyArticles } from '@/lib/blog';
import { Article } from '@/models';
import { normalizeArticleInput } from '@/models/Article';
import {
  actorFromRequest,
  badRequest,
  conflict,
  ensureDb,
  isDuplicateKeyError,
  isValidId,
  notFoundJson,
  parseJsonBody,
  recordArticleRevision,
  requireKnowledgeAdmin,
  serializeArticle,
  unauthorizedResponse,
} from '@/lib/knowledge-admin';
import { safeRevalidateKnowledge } from '@/lib/knowledge-revalidate';

export const dynamic = 'force-dynamic';

const LEGACY_SLUGS = new Set(legacyArticles.map((article) => article.slug));

type Props = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Props) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  const { id } = await params;
  if (!isValidId(id)) return badRequest('Invalid article id');
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const article = await Article.findById(id).lean();
  if (!article) return notFoundJson();
  return NextResponse.json({ article: serializeArticle(article) });
}

export async function PUT(request: Request, { params }: Props) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  const { id } = await params;
  if (!isValidId(id)) return badRequest('Invalid article id');
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const existing = await Article.findById(id);
  if (!existing) return notFoundJson();

  const body = await parseJsonBody(request);
  const input = normalizeArticleInput(body);
  if (!input) return badRequest('Invalid article input (raw HTML, missing title or invalid slug)');

  // Status transitions must go through the dedicated, audited status endpoint.
  if (body?.status && body.status !== existing.status) {
    return conflict('Use the status endpoint to change publication status');
  }
  if (LEGACY_SLUGS.has(input.slug) && existing.legacySource !== 'migrated') {
    return conflict('Slug is reserved by a published legacy article');
  }
  // Slugs are immutable once published so live URLs and external links never break.
  if (input.slug !== existing.slug && (existing.publishedAt || existing.status === 'Published')) {
    return conflict('Slug is immutable after publication');
  }

  const actor = actorFromRequest(request);
  const {
    status: _ignoredStatus,
    legacySource: _legacySource,
    publishedAt: _ignoredPublishedAt,
    scheduledAt: _ignoredScheduledAt,
    ...contentFields
  } = input;
  const content: Record<string, unknown> = {
    ...contentFields,
    slug: existing.publishedAt || existing.status === 'Published' ? existing.slug : input.slug,
    publishedAt: existing.publishedAt || null,
  };
  if (existing.status === 'Scheduled') {
    if (body?.scheduledAt) {
      const nextScheduled = new Date(String(body.scheduledAt));
      if (Number.isNaN(nextScheduled.getTime()) || nextScheduled.getTime() <= Date.now()) {
        return badRequest('scheduledAt must be a valid future date');
      }
      content.scheduledAt = nextScheduled;
    } else {
      content.scheduledAt = existing.scheduledAt || null;
    }
  }

  try {
    const updated = await Article.findOneAndUpdate(
      { _id: id, status: existing.status },
      {
        $set: {
          ...content,
          updatedBy: actor,
        },
        $inc: { revision: 1 },
      },
      { new: true, runValidators: true }
    );
    if (!updated) return conflict('Article changed concurrently; reload and retry');
    await recordArticleRevision(id, existing.status, updated.toObject(), actor, 'Saved article');
    safeRevalidateKnowledge({ slug: updated.slug });
    return NextResponse.json({ article: serializeArticle(updated) });
  } catch (error) {
    if (isDuplicateKeyError(error)) return conflict('An article with this slug already exists');
    console.error('Update knowledge article error:', error);
    return badRequest('Could not update article', 500);
  }
}

export async function DELETE(request: Request, { params }: Props) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  const { id } = await params;
  if (!isValidId(id)) return badRequest('Invalid article id');
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const existing = await Article.findById(id).lean();
  if (!existing) return notFoundJson();
  if (existing.status === 'Published') {
    return conflict('Archive or unpublish a live article before deleting it');
  }

  // Keep the last revision snapshot in ArticleRevision as an audit trail before removing the draft.
  await recordArticleRevision(
    id,
    existing.status,
    existing,
    actorFromRequest(request),
    'Deleted non-published article (snapshot retained)'
  );
  await Article.deleteOne({ _id: id, status: { $ne: 'Published' } });
  safeRevalidateKnowledge({ slug: String(existing.slug) });
  return NextResponse.json({ deleted: true });
}
