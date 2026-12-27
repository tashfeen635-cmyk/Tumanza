import { articles as sourceArticles, type Article } from '@/lib/blog';
import { slugify } from '@/lib/seo';

/**
 * Phase 2 read-only adapter for the Knowledge Library.
 *
 * All entries come from the existing verified `src/lib/blog.ts` dataset. No
 * database connection, seed, migration or write is performed in this phase;
 * when DB-backed articles are approved in later phases, only this module needs
 * to switch its source.
 */
export type KnowledgeArticle = Article;

export interface KnowledgeCategory {
  name: string;
  slug: string;
  articleCount: number;
}

export const ARTICLES_PER_PAGE = 9;

const publishedArticles: KnowledgeArticle[] = [...sourceArticles].sort((a, b) =>
  b.publishedAt.localeCompare(a.publishedAt)
);

export function getPublishedArticles(): KnowledgeArticle[] {
  return publishedArticles;
}

export function getFeaturedArticle(): KnowledgeArticle | null {
  return publishedArticles[0] ?? null;
}

export function categoryToSlug(name: string): string {
  return slugify(name);
}

/** Categories are derived from real published articles; never auto-create empty ones. */
export function getCategories(): KnowledgeCategory[] {
  const counts = new Map<string, { name: string; count: number }>();
  for (const article of publishedArticles) {
    const slug = categoryToSlug(article.category);
    const existing = counts.get(slug);
    if (existing) existing.count += 1;
    else counts.set(slug, { name: article.category, count: 1 });
  }
  return [...counts.entries()]
    .map(([slug, value]) => ({ slug, name: value.name, articleCount: value.count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function getCategoryBySlug(slug: string): KnowledgeCategory | null {
  const normalized = slug.trim().toLowerCase();
  return getCategories().find((category) => category.slug === normalized) ?? null;
}

export function getArticlesByCategory(slug: string): KnowledgeArticle[] {
  const category = getCategoryBySlug(slug);
  if (!category) return [];
  return publishedArticles.filter((article) => categoryToSlug(article.category) === category.slug);
}

function articleSearchText(article: KnowledgeArticle): string {
  return [
    article.title,
    article.h1,
    article.description,
    article.excerpt,
    article.category,
    article.author,
    ...article.keywords,
    ...article.keyTakeaways,
    ...article.sections.flatMap((section) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
    ]),
    ...article.faqs.flatMap((faq) => [faq.question, faq.answer]),
    ...article.sources.flatMap((source) => [source.label, source.publisher]),
  ]
    .join(' ')
    .toLowerCase();
}

/** All terms must match somewhere in the article; optional category slug filters first. */
export function searchArticles(query: string, categorySlug?: string): KnowledgeArticle[] {
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8);

  return publishedArticles.filter((article) => {
    if (categorySlug && categoryToSlug(article.category) !== categorySlug) return false;
    if (terms.length === 0) return true;
    const haystack = articleSearchText(article);
    return terms.every((term) => haystack.includes(term));
  });
}

export function buildBlogHref(params: { q?: string; category?: string; page?: number } = {}): string {
  const search = new URLSearchParams();
  if (params.q?.trim()) search.set('q', params.q.trim());
  if (params.category?.trim()) search.set('category', params.category.trim());
  if (params.page && params.page > 1) search.set('page', String(params.page));
  const suffix = search.toString();
  return suffix ? `/blog?${suffix}` : '/blog';
}

export function categoryHref(slug: string): string {
  return `/blog/category/${encodeURIComponent(slug)}`;
}

/** Stable, UTC-formatted display date for server-rendered metadata. */
export function formatArticleDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}
