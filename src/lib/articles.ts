import {
  getArticleViewBySlug as getArticleViewBySlugImpl,
  getKnowledgeCategories as getKnowledgeCategoriesImpl,
  getPublishedArticleViews,
  getPublishedArticleViewsByCategory,
  searchArticleViews,
} from '@/lib/article-view';
import type { ArticleView } from '@/lib/article-view-types';
import { ARTICLES_PER_PAGE } from '@/lib/article-urls';

export {
  ARTICLES_PER_PAGE,
  buildBlogHref,
  categoryHref,
  categoryToSlug,
  formatArticleDate,
  singleSearchParam,
  type KnowledgeCategory,
} from '@/lib/article-urls';

export type KnowledgeArticle = ArticleView;

/**
 * Phase 3+ read adapter. Returns published views from MongoDB when enabled and
 * falls back to the verified `src/lib/blog.ts` dataset so existing URLs and SEO
 * value are never lost. Never performs a write.
 */
export async function getPublishedArticles(): Promise<KnowledgeArticle[]> {
  return getPublishedArticleViews();
}

export async function getFeaturedArticle(): Promise<KnowledgeArticle | null> {
  const views = await getPublishedArticleViews();
  return views[0] ?? null;
}

export async function getCategories() {
  return getKnowledgeCategoriesImpl();
}

export async function getCategoryBySlug(slug: string) {
  const normalized = slug.trim().toLowerCase();
  return (await getKnowledgeCategoriesImpl()).find((category) => category.slug === normalized) ?? null;
}

export async function getArticlesByCategory(slug: string): Promise<KnowledgeArticle[]> {
  return getPublishedArticleViewsByCategory(slug);
}

export async function searchArticles(query: string, categorySlug?: string): Promise<KnowledgeArticle[]> {
  return searchArticleViews(query, categorySlug);
}

export async function getArticleBySlug(slug: string): Promise<KnowledgeArticle | null> {
  return getArticleViewBySlugImpl(slug);
}
