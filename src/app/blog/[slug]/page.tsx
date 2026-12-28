import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ArticleViewComponent from '@/components/blog/ArticleView';
import type { RelatedProductCard } from '@/components/blog/ArticleRelated';
import JsonLd from '@/components/seo/JsonLd';
import { getArticleBySlug, getPublishedArticles } from '@/lib/articles';
import { buildArticleJsonLd, buildArticleMetadata } from '@/lib/article-metadata';
import { getAllProducts } from '@/lib/products';
import { productSlug } from '@/lib/seo';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = true;

export async function generateStaticParams() {
  const articles = await getPublishedArticles();
  return articles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) return { title: 'Guide Not Found', robots: { index: false, follow: false } };
  return buildArticleMetadata(article);
}

async function resolveRelatedProducts(article: Awaited<ReturnType<typeof getArticleBySlug>>): Promise<RelatedProductCard[]> {
  if (!article?.relatedProducts.length) return [];
  try {
    const products = await getAllProducts();
    const byId = new Map(products.map((p) => [String(p._id), p]));
    return article.relatedProducts
      .map((rel) => {
        const product = byId.get(rel.productId);
        if (!product) return null;
        return {
          productId: rel.productId,
          label: rel.label,
          name: product.name,
          href: `/product/${productSlug(product)}`,
          image: product.image,
        };
      })
      .filter(Boolean) as RelatedProductCard[];
  } catch {
    return [];
  }
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article || article.status !== 'Published') notFound();

  const [allArticles, relatedProducts] = await Promise.all([
    getPublishedArticles(),
    resolveRelatedProducts(article),
  ]);

  const relatedArticles = allArticles
    .filter((item) => item.slug !== article.slug)
    .sort((a, b) => Number(b.category === article.category) - Number(a.category === article.category))
    .slice(0, 2);

  return (
    <>
      <JsonLd data={buildArticleJsonLd(article)} />
      <ArticleViewComponent
        article={article}
        relatedArticles={relatedArticles}
        relatedProducts={relatedProducts}
      />
    </>
  );
}
