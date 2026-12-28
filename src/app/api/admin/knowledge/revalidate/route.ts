import { NextResponse } from 'next/server';
import { cleanArticleString } from '@/lib/article-validation';
import {
  badRequest,
  parseJsonBody,
  requireKnowledgeAdmin,
  secretAllowed,
  unauthorizedResponse,
} from '@/lib/knowledge-admin';
import { revalidateKnowledge } from '@/lib/knowledge-revalidate';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!(await requireKnowledgeAdmin(request))) return unauthorizedResponse();
  if (!secretAllowed(request, 'KNOWLEDGE_INTERNAL_SECRET')) {
    return NextResponse.json({ error: 'Invalid internal secret' }, { status: 401 });
  }
  const body = await parseJsonBody(request);
  const slug = cleanArticleString(body?.slug, 120);
  const categorySlug = cleanArticleString(body?.categorySlug, 80);
  revalidateKnowledge({
    slug: slug || undefined,
    categorySlug: categorySlug || undefined,
  });
  return NextResponse.json({ revalidated: true });
}
