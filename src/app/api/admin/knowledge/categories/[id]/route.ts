import { NextResponse } from 'next/server';
import { ArticleCategory } from '@/models';
import { normalizeArticleCategoryInput } from '@/models/ArticleCategory';
import { cleanArticleString, slugifyArticle } from '@/lib/article-validation';
import {
  badRequest,
  conflict,
  ensureDb,
  isDuplicateKeyError,
  isValidId,
  notFoundJson,
  parseJsonBody,
  requireKnowledgeAdmin,
  unauthorizedResponse,
} from '@/lib/knowledge-admin';
import { revalidateKnowledge } from '@/lib/knowledge-revalidate';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Props) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  const { id } = await params;
  if (!isValidId(id)) return badRequest('Invalid category id');
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }
  const category = await ArticleCategory.findById(id).lean();
  if (!category) return notFoundJson();
  return NextResponse.json({ category });
}

export async function PUT(request: Request, { params }: Props) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  const { id } = await params;
  if (!isValidId(id)) return badRequest('Invalid category id');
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
    const updated = await ArticleCategory.findByIdAndUpdate(
      id,
      { $set: { ...input, slug } },
      { new: true, runValidators: true }
    );
    if (!updated) return notFoundJson();
    revalidateKnowledge();
    return NextResponse.json({ category: updated });
  } catch (error) {
    if (isDuplicateKeyError(error)) return conflict('A category with this slug already exists');
    console.error('Update knowledge category error:', error);
    return badRequest('Could not update category', 500);
  }
}

export async function DELETE(request: Request, { params }: Props) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  const { id } = await params;
  if (!isValidId(id)) return badRequest('Invalid category id');
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }
  await ArticleCategory.deleteOne({ _id: id });
  revalidateKnowledge();
  return NextResponse.json({ deleted: true });
}
