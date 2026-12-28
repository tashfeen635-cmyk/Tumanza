import { NextResponse } from 'next/server';
import { Article } from '@/models';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  badRequest,
  ensureDb,
  isValidId,
  notFoundJson,
  parseJsonBody,
  rateLimitBucket,
  requireKnowledgeAdmin,
  unauthorizedResponse,
} from '@/lib/knowledge-admin';
import { createPreviewToken, isPreviewTokenConfigured } from '@/lib/preview-token';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  if (!isPreviewTokenConfigured()) {
    return NextResponse.json(
      { error: 'KNOWLEDGE_PREVIEW_SECRET is not configured on this server' },
      { status: 503 }
    );
  }
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const limit = await checkRateLimit(rateLimitBucket(request, 'knowledge-preview-token'), 30, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many preview tokens requested' }, { status: 429 });
  }

  const body = await parseJsonBody(request);
  const id = body?.id;
  if (!isValidId(id)) return badRequest('Invalid article id');

  const article = await Article.findById(id).select('revision').lean();
  if (!article) return notFoundJson();

  const revision = Number(article.revision) || 1;
  const token = createPreviewToken(id, revision);
  if (!token) return badRequest('Could not create preview token', 500);

  return NextResponse.json({
    url: `/blog/preview/${id}?token=${encodeURIComponent(token)}`,
    expiresIn: 2 * 60 * 60,
  });
}
