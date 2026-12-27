import { slugify } from '@/lib/seo';

export const ARTICLE_STATUSES = [
  'Draft',
  'In Review',
  'Scheduled',
  'Published',
  'Archived',
] as const;
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

export const EVIDENCE_LEVELS = [
  'Traditional use',
  'Laboratory research',
  'Animal research',
  'Human clinical research',
] as const;
export type EvidenceLevel = (typeof EVIDENCE_LEVELS)[number];

export const REFERENCE_CLASSIFICATIONS = [
  ...EVIDENCE_LEVELS,
  'Regulatory guidance',
  'Composition / analysis',
  'General education',
] as const;
export type ReferenceClassification = (typeof REFERENCE_CLASSIFICATIONS)[number];

export const SECTION_TYPES = [
  'quick-answer',
  'standard',
  'how-to',
  'comparison',
  'safety',
  'faq',
  'references',
  'related-products',
] as const;
export type ArticleSectionType = (typeof SECTION_TYPES)[number];

export const CONTENT_BLOCK_TYPES = [
  'paragraph',
  'bullets',
  'orderedList',
  'table',
  'callout',
  'image',
  'productLink',
] as const;

export const CALLOUT_TONES = ['note', 'warning', 'evidence'] as const;
export type CalloutTone = (typeof CALLOUT_TONES)[number];

export const REFERENCE_SOURCE_TYPES = [
  'pubmed',
  'pmc',
  'crossref',
  'government',
  'who',
  'journal',
  'regulator',
  'other',
] as const;
export type ReferenceSourceType = (typeof REFERENCE_SOURCE_TYPES)[number];

export const REFERENCE_VERIFICATION_STATUSES = [
  'Verified',
  '[NEEDS REVIEW]',
  'Unverified',
] as const;
export type ReferenceVerificationStatus = (typeof REFERENCE_VERIFICATION_STATUSES)[number];

export const CONTRIBUTOR_ROLES = ['Author', 'Reviewer', 'Editor'] as const;
export type ContributorRole = (typeof CONTRIBUTOR_ROLES)[number];

export const ARTICLE_LIMITS = {
  title: 200,
  h1: 220,
  excerpt: 500,
  slug: 120,
  heading: 220,
  text: 6000,
  shortText: 1000,
  url: 1000,
  alt: 300,
  caption: 500,
  source: 200,
  licence: 200,
  metaTitle: 160,
  metaDescription: 320,
  keywords: 30,
  sections: 30,
  blocksPerSection: 60,
  listItems: 40,
  tableRows: 30,
  tableCols: 10,
  images: 20,
  tables: 10,
  callouts: 10,
  faqs: 30,
  references: 40,
  relatedProducts: 20,
  tags: 30,
  authors: 20,
} as const;

/** Allowed status transitions. Generated drafts can never jump directly to Published. */
export const ALLOWED_ARTICLE_TRANSITIONS: Record<ArticleStatus, ArticleStatus[]> = {
  Draft: ['In Review', 'Scheduled', 'Archived'],
  'In Review': ['Draft', 'Scheduled', 'Published', 'Archived'],
  Scheduled: ['Draft', 'In Review', 'Published', 'Archived'],
  Published: ['Draft', 'Archived'],
  Archived: ['Draft'],
};

export function canTransitionArticleStatus(from: ArticleStatus, to: ArticleStatus): boolean {
  if (from === to) return true;
  return ALLOWED_ARTICLE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function cleanArticleString(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Local relative paths or approved absolute http(s) URLs only. */
export function isValidArticleImageUrl(value: string): boolean {
  if (!value) return false;
  if (value.startsWith('/') && !value.startsWith('//') && !value.includes('..')) return true;
  return isValidHttpUrl(value);
}

export function isValidArticleReferenceUrl(value: string): boolean {
  return isValidHttpUrl(value);
}

export function slugifyArticle(text: string): string {
  return slugify(text).slice(0, ARTICLE_LIMITS.slug);
}

export function headingToAnchor(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, ARTICLE_LIMITS.slug);
}

/** Convert a Wall-clock date/time string in Asia/Karachi to a UTC Date. */
export function karachiWallTimeToUtc(datePart: string, timePart = '00:00'): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart) || !/^\d{2}:\d{2}$/.test(timePart)) return null;
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  // Reject impossible calendar dates (Date.parse silently rolls Feb 30 into March).
  const calendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day
  ) {
    return null;
  }
  const utcMs = Date.parse(`${datePart}T${timePart}:00+05:00`);
  return Number.isFinite(utcMs) ? new Date(utcMs) : null;
}

export function formatKarachiDateTime(date: Date | string): string {
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(parsed);
}

/** Escape characters that could break out of a <script type="application/ld+json"> tag. */
export function escapeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
