import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import mongoose from 'mongoose';
import ArticleViewComponent from '@/components/blog/ArticleView';
import { getArticleViewByIdForPreview } from '@/lib/article-view';
import { getAllProducts } from '@/lib/products';
import { requireAdmin } from '@/lib/auth';
import { verifyPreviewToken } from '@/lib/preview-token';
import { absoluteUrl } from '@/lib/site';
import { productSlug } from '@/lib/seo';
import type { RelatedProductCard } from '@/components/blog/ArticleRelated';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
};

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Private Article Preview',
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

async function isBearerAdmin(authorization: string): Promise<boolean> {
  try {
    return await requireAdmin(new Request(absoluteUrl('/'), { headers: { authorization } }));
  } catch {
    return false;
  }
}

export default async function PreviewPage({ params, searchParams }: Props) {
  const { id } = await params;
  const rawToken = (await searchParams).token;
  const token = (Array.isArray(rawToken) ? rawToken[0] : rawToken)?.trim() ?? '';
  const headerList = await headers();
  const authorization = headerList.get('authorization') || '';
  const hasBearer = authorization.startsWith('Bearer ') && authorization.length > 7;

  // Reject unauthenticated / malformed requests BEFORE touching the database.
  if (!mongoose.isValidObjectId(id) || token.length > 300) notFound();
  if (!token && !hasBearer) notFound();
  if (token && !verifyPreviewToken(token, id).valid) notFound();

  const article = await getArticleViewByIdForPreview(id);
  if (!article) notFound();

  const allowed = token
    ? verifyPreviewToken(token, id, article.revision).valid
    : await isBearerAdmin(authorization);
  if (!allowed) notFound();

  let relatedProducts: RelatedProductCard[] = [];
  if (article.relatedProducts.length) {
    try {
      const products = await getAllProducts();
      const byId = new Map(products.map((p) => [String(p._id), p]));
      relatedProducts = article.relatedProducts
        .map((rel) => {
          const product = byId.get(rel.productId);
          return product
            ? {
                productId: rel.productId,
                label: rel.label,
                name: product.name,
                href: `/product/${productSlug(product)}`,
                image: product.image,
              }
            : null;
        })
        .filter(Boolean) as RelatedProductCard[];
    } catch {
      relatedProducts = [];
    }
  }

  return (
    <ArticleViewComponent
      article={article}
      relatedProducts={relatedProducts}
      preview
      showBreadcrumb={false}
    />
  );
}
