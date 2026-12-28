import { NextResponse } from 'next/server';
import { articles as legacyArticles } from '@/lib/blog';
import { Article } from '@/models';
import { normalizeArticleInput } from '@/models/Article';
import { ARTICLE_STATUSES, type ArticleStatus } from '@/lib/article-validation';
import {
  actorFromRequest,
  badRequest,
  conflict,
  ensureDb,
  isDuplicateKeyError,
  isValidId,
  parseJsonBody,
  recordArticleRevision,
  requireKnowledgeAdmin,
  serializeArticle,
  unauthorizedResponse,
} from '@/lib/knowledge-admin';
import { safeRevalidateKnowledge } from '@/lib/knowledge-revalidate';

export const dynamic = 'force-dynamic';

const LEGACY_SLUGS = new Set(legacyArticles.map((article) => article.slug));

export async function GET(request: Request) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const url = new URL(request.url);
  const status = (url.searchParams.get('status') || '').trim();
  const categoryId = (url.searchParams.get('categoryId') || '').trim();
  const q = (url.searchParams.get('q') || '').trim().slice(0, 120);
  const from = (url.searchParams.get('from') || '').trim();
  const to = (url.searchParams.get('to') || '').trim();
  const limit = Math.min(Math.max(Number.parseInt(url.searchParams.get('limit') || '50', 10) || 50, 1), 100);
  const page = Math.max(Number.parseInt(url.searchParams.get('page') || '1', 10) || 1, 1);

  const filter: Record<string, unknown> = {};
  if (status && ARTICLE_STATUSES.includes(status as ArticleStatus)) filter.status = status;
  if (categoryId && isValidId(categoryId)) filter.categoryId = categoryId;
  if (q) filter.title = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (/^\d{4}-\d{2}-\d{2}$/.test(from) || /^\d{4}-\d{2}-\d{2}$/.test(to)) {
    const updatedAt: Record<string, Date> = {};
    if (/^\d{4}-\d{2}-\d{2}$/.test(from)) updatedAt.$gte = new Date(`${from}T00:00:00.000Z`);
    if (/^\d{4}-\d{2}-\d{2}$/.test(to)) updatedAt.$lte = new Date(`${to}T23:59:59.999Z`);
    filter.updatedAt = updatedAt;
  }

  const [articles, total, statusGroups] = await Promise.all([
    Article.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Article.countDocuments(filter),
    Article.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const statusCounts: Record<string, number> = {};
  for (const group of statusGroups) {
    if (group?._id) statusCounts[String(group._id)] = Number(group.count) || 0;
  }

  return NextResponse.json({
    articles: articles.map(serializeArticle),
    total,
    page,
    limit,
    statusCounts,
  });
}

export async function POST(request: Request) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const body = await parseJsonBody(request);
  const input = normalizeArticleInput(body);
  if (!input) return badRequest('Invalid article input (raw HTML, missing title or invalid slug)');

  // Generated drafts never publish themselves and never overwrite verified legacy URLs.
  if (LEGACY_SLUGS.has(input.slug)) {
    return conflict('Slug is reserved by a published legacy article');
  }

  const actor = actorFromRequest(request);
  try {
    const created = await Article.create({
      ...input,
      status: 'Draft',
      createdBy: actor,
      updatedBy: actor,
      revision: 1,
    });
    await recordArticleRevision(String(created._id), 'Draft', created.toObject(), actor, 'Created draft');
    safeRevalidateKnowledge();
    return NextResponse.json({ article: serializeArticle(created) }, { status: 201 });
  } catch (error) {
    if (isDuplicateKeyError(error)) return conflict('An article with this slug already exists');
    console.error('Create knowledge article error:', error);
    return badRequest('Could not create article', 500);
  }
}
