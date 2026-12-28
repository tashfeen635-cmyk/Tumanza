'use client';

import type { AdminNotice } from '@/components/admin/admin-types';

export const ARTICLE_STATUSES = ['Draft', 'In Review', 'Scheduled', 'Published', 'Archived'] as const;
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

export const EVIDENCE_LEVELS = [
  'Traditional use',
  'Laboratory research',
  'Animal research',
  'Human clinical research',
] as const;

export const REFERENCE_CLASSIFICATIONS = [
  ...EVIDENCE_LEVELS,
  'Regulatory guidance',
  'Composition / analysis',
  'General education',
] as const;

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

export const REFERENCE_VERIFICATION_STATUSES = ['Verified', '[NEEDS REVIEW]', 'Unverified'] as const;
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
export const CALLOUT_TONES = ['note', 'warning', 'evidence'] as const;

export interface KnowledgeImage {
  url: string;
  storageKey?: string;
  alt: string;
  caption: string;
  source: string;
  licence: string;
  width?: number | null;
  height?: number | null;
  format?: string;
  displayOrder?: number;
}

export interface KnowledgeBlock {
  type: 'paragraph' | 'bullets' | 'orderedList' | 'table' | 'callout' | 'image' | 'productLink';
  text?: string;
  items?: string[];
  caption?: string;
  headers?: string[];
  rows?: string[][];
  tone?: 'note' | 'warning' | 'evidence';
  title?: string;
  image?: KnowledgeImage | null;
  productId?: string | null;
  label?: string;
}

export interface KnowledgeSection {
  sectionId: string;
  heading: string;
  slug: string;
  type: (typeof SECTION_TYPES)[number];
  content: KnowledgeBlock[];
  images: KnowledgeImage[];
  tables: { caption: string; headers: string[]; rows: string[][]; displayOrder: number }[];
  callouts: { tone: 'note' | 'warning' | 'evidence'; title: string; text: string; displayOrder: number }[];
  evidenceLevel: (typeof EVIDENCE_LEVELS)[number] | null;
  displayOrder: number;
}

export interface KnowledgeReference {
  title: string;
  authors: string[];
  publication: string;
  publicationDate: string;
  doi: string;
  url: string;
  sourceType: (typeof REFERENCE_SOURCE_TYPES)[number];
  evidenceClassification: (typeof REFERENCE_CLASSIFICATIONS)[number];
  claimsSupported: string[];
  verificationStatus: (typeof REFERENCE_VERIFICATION_STATUSES)[number];
  verifiedAt?: string | Date | null;
  verifiedBy: string;
  note: string;
}

export interface KnowledgeArticleDraft {
  _id?: string;
  title: string;
  slug: string;
  h1: string;
  excerpt: string;
  heroImage: KnowledgeImage | null;
  categoryId: string;
  tags: string[];
  relatedProducts: { productId: string; label: string }[];
  authorId: string;
  reviewerId: string;
  status: ArticleStatus;
  sections: KnowledgeSection[];
  faqs: { question: string; answer: string; displayOrder: number }[];
  references: KnowledgeReference[];
  seo: {
    metaTitle: string;
    metaDescription: string;
    canonical: string;
    ogImage: string;
    keywords: string[];
    robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
  };
  publishedAt?: string | null;
  scheduledAt?: string | null;
  lastReviewedAt?: string | null;
  legacySource?: string;
  revision?: number;
  updatedAt?: string;
  warnings?: string[];
}

export interface KnowledgeCategory {
  _id?: string;
  name: string;
  slug: string;
  description: string;
  image: KnowledgeImage | null;
  seo: { metaTitle: string; metaDescription: string; canonical: string; ogImage: string };
  displayOrder: number;
  active: boolean;
}

export interface KnowledgeContributor {
  _id?: string;
  name: string;
  slug: string;
  biography: string;
  profileImage: string;
  credentials: string[];
  role: 'Author' | 'Reviewer' | 'Editor';
  profileUrl: string;
  verified: boolean;
}

export function emptyArticle(): KnowledgeArticleDraft {
  return {
    title: '',
    slug: '',
    h1: '',
    excerpt: '',
    heroImage: null,
    categoryId: '',
    tags: [],
    relatedProducts: [],
    authorId: '',
    reviewerId: '',
    status: 'Draft',
    sections: [],
    faqs: [],
    references: [],
    seo: {
      metaTitle: '',
      metaDescription: '',
      canonical: '',
      ogImage: '',
      keywords: [],
      robots: 'index, follow',
    },
    lastReviewedAt: '',
  };
}

export function emptySection(order = 0): KnowledgeSection {
  return {
    sectionId: `section-${order + 1}`,
    heading: '',
    slug: '',
    type: 'standard',
    content: [{ type: 'paragraph', text: '' }],
    images: [],
    tables: [],
    callouts: [],
    evidenceLevel: null,
    displayOrder: order,
  };
}

export function emptyReference(): KnowledgeReference {
  return {
    title: '',
    authors: [],
    publication: '',
    publicationDate: '',
    doi: '',
    url: '',
    sourceType: 'other',
    evidenceClassification: 'General education',
    claimsSupported: [],
    verificationStatus: '[NEEDS REVIEW]',
    verifiedAt: null,
    verifiedBy: '',
    note: '',
  };
}

export interface KnowledgeApiOptions {
  adminToken: string;
  notify: (notice: AdminNotice) => void;
  onSessionExpired: () => void;
}

export async function knowledgeFetch<T>(
  options: KnowledgeApiOptions,
  path: string,
  init: RequestInit = {}
): Promise<T | null> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${options.adminToken}`,
    ...((init.headers as Record<string, string>) || {}),
  };
  if (init.body && !(init.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  try {
    const response = await fetch(`/api/admin/knowledge${path}`, { ...init, headers, cache: 'no-store' });
    if (response.status === 401) {
      options.onSessionExpired();
      options.notify({ type: 'error', text: 'Your admin session has expired. Please sign in again.' });
      return null;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      options.notify({ type: 'error', text: data.error || `Request failed (${response.status})` });
      return null;
    }
    return data as T;
  } catch {
    options.notify({ type: 'error', text: 'Network error while contacting the Knowledge API.' });
    return null;
  }
}

export function parseCommaList(value: string): string[] {
  return value.split(',').map((s) => s.trim()).filter(Boolean);
}

export function karachiInputValue(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

/** Convert an Asia/Karachi wall-clock datetime-local string to a UTC ISO string. */
export function karachiLocalToUtcIso(local?: string): string | null {
  if (!local || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const ms = Date.parse(`${local}:00+05:00`);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export function evidenceWarnings(article: KnowledgeArticleDraft): string[] {
  const warnings: string[] = [];
  if (!article.excerpt) warnings.push('Excerpt is empty.');
  if (!article.lastReviewedAt) warnings.push('Evidence review date is missing.');
  if (!article.sections.length) warnings.push('No content sections have been added.');
  if (!article.heroImage?.url) warnings.push('Hero image is missing.');
  else if (!article.heroImage.alt || !article.heroImage.source || !article.heroImage.licence) {
    warnings.push('Hero image alt, source or licence is incomplete.');
  }
  const unverified = article.references.filter((r) => r.verificationStatus !== 'Verified').length;
  if (unverified) warnings.push(`${unverified} reference${unverified === 1 ? '' : 's'} not marked Verified.`);
  if (!article.authorId) warnings.push('No named author selected.');
  if (!article.reviewerId) warnings.push('No named reviewer selected.');
  return warnings;
}
