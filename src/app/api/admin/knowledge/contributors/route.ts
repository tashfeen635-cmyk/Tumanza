import { NextResponse } from 'next/server';
import { Contributor } from '@/models';
import { normalizeContributorInput } from '@/models/Contributor';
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

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  if (!(await ensureDb())) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }
  const contributors = await Contributor.find().sort({ name: 1 }).lean();
  return NextResponse.json({ contributors });
}

export async function POST(request: Request) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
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
    const created = await Contributor.create({ ...input, slug });
    return NextResponse.json({ contributor: created }, { status: 201 });
  } catch (error) {
    if (isDuplicateKeyError(error)) return conflict('A contributor with this slug already exists');
    console.error('Create knowledge contributor error:', error);
    return badRequest('Could not create contributor', 500);
  }
}
