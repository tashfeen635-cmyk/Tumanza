import { NextResponse } from 'next/server';
import { ArticleCategory } from '@/models';
import { normalizeArticleCategoryInput } from '@/models/ArticleCategory';
import { cleanArticleString, slugifyArticle } from '@/lib/article-validation';
import {
  badRequest,
  conflict,
  ensureDb,
  isDuplicateKeyError,
  parseJsonBody,
  requireKnowledgeAdmin,
  unauthorizedResponse,
} from '@/lib/knowledge-admin';
import { revalidateKnowledge } from '@/lib/knowledge-revalidate';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }
  const categories = await ArticleCategory.find().sort({ displayOrder: 1, name: 1 }).lean();
  return NextResponse.json({ categories });
}

export async function POST(request: Request) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }
  const body = await parseJsonBody(request);
  const input = normalizeArticleCategoryInput(body);
  const name = cleanArticleString(body?.name, 120);
  const slug = input.slug || slugifyArticle(name);
  if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return badRequest('A category name and valid lowercase slug are required');
  }
  try {
    const created = await ArticleCategory.create({ ...input, slug });
    revalidateKnowledge();
    return NextResponse.json({ category: created }, { status: 201 });
  } catch (error) {
    if (isDuplicateKeyError(error)) return conflict('A category with this slug already exists');
    console.error('Create knowledge category error:', error);
    return badRequest('Could not create category', 500);
  }
}
