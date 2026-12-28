import { NextResponse } from 'next/server';
import { Contributor } from '@/models';
import { normalizeContributorInput } from '@/models/Contributor';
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

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Props) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  const { id } = await params;
  if (!isValidId(id)) return badRequest('Invalid contributor id');
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }
  const contributor = await Contributor.findById(id).lean();
  if (!contributor) return notFoundJson();
  return NextResponse.json({ contributor });
}

export async function PUT(request: Request, { params }: Props) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  const { id } = await params;
  if (!isValidId(id)) return badRequest('Invalid contributor id');
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }
  const body = await parseJsonBody(request);
  const input = normalizeContributorInput(body);
  const name = cleanArticleString(body?.name, 160);
  const slug = input.slug || slugifyArticle(name);
  if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return badRequest('A contributor name and valid lowercase slug are required');
  }
  try {
    const updated = await Contributor.findByIdAndUpdate(
      id,
      { $set: { ...input, slug } },
      { new: true, runValidators: true }
    );
    if (!updated) return notFoundJson();
    return NextResponse.json({ contributor: updated });
  } catch (error) {
    if (isDuplicateKeyError(error)) return conflict('A contributor with this slug already exists');
    console.error('Update knowledge contributor error:', error);
    return badRequest('Could not update contributor', 500);
  }
}

export async function DELETE(request: Request, { params }: Props) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  const { id } = await params;
  if (!isValidId(id)) return badRequest('Invalid contributor id');
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }
  await Contributor.deleteOne({ _id: id });
  return NextResponse.json({ deleted: true });
}
