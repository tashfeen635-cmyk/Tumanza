import { slugify } from '@/lib/seo';

export const ARTICLES_PER_PAGE = 9;

export interface KnowledgeCategoryImage {
  url: string;
  alt: string;
}

export interface KnowledgeCategorySeo {
  metaTitle?: string;
  metaDescription?: string;
  ogImage?: string;
}

export interface KnowledgeCategory {
  name: string;
  slug: string;
  articleCount: number;
  description?: string;
  image?: KnowledgeCategoryImage | null;
  seo?: KnowledgeCategorySeo;
  displayOrder?: number;
}

export function categoryToSlug(name: string): string {
  return slugify(name);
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

export function singleSearchParam(value: string | string[] | undefined, maxLength: number): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === 'string' ? raw.trim().slice(0, maxLength) : '';
}

/** Canonical paths must be local, single-slash paths (never protocol-relative or external). */
export function isSafeCanonicalPath(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048) return false;
  if (!value.startsWith('/') || value.startsWith('//')) return false;
  if (value.includes('\\') || value.includes('..')) return false;
  if (/[\s<>"'`]/.test(value)) return false;
  return true;
}

export function safeCanonicalPath(value: unknown, fallbackPath: string): string {
  return isSafeCanonicalPath(value) ? value : fallbackPath;
}
