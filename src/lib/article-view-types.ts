import { articles as legacyArticles, type Article as LegacyArticle } from '@/lib/blog';
import { categoryToSlug } from '@/lib/article-urls';
import type { EvidenceLevel } from '@/lib/article-validation';

export interface ArticleTextView {
  text: string;
}

export interface ArticleBlockView {
  type:
    | 'paragraph'
    | 'bullets'
    | 'orderedList'
    | 'table'
    | 'callout'
    | 'image'
    | 'productLink';
  text?: string;
  items?: string[];
  caption?: string;
  headers?: string[];
  rows?: string[][];
  tone?: 'note' | 'warning' | 'evidence';
  title?: string;
  image?: ArticleImageView | null;
  productId?: string;
  productName?: string;
  productHref?: string;
  label?: string;
}

export interface ArticleImageView {
  url: string;
  alt: string;
  caption: string;
  source: string;
  licence: string;
  width?: number | null;
  height?: number | null;
}

export interface ArticleTableView {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface ArticleCalloutView {
  tone: 'note' | 'warning' | 'evidence';
  title: string;
  text: string;
}

export interface ArticleSectionView {
  sectionId: string;
  heading: string;
  slug: string;
  type: string;
  evidenceLevel?: EvidenceLevel | null;
  content: ArticleBlockView[];
  images: ArticleImageView[];
  tables: ArticleTableView[];
  callouts: ArticleCalloutView[];
  displayOrder: number;
}

export interface ArticleReferenceView {
  title: string;
  authors: string[];
  publication: string;
  publicationDate: string;
  doi: string;
  url: string;
  publisher?: string;
  note?: string;
  evidenceClassification?: string;
  verificationStatus?: string;
}

export interface ArticlePersonView {
  name: string;
  credentials: string[];
  biography: string;
  role: string;
  verified: boolean;
}

export interface ArticleView {
  source: 'legacy' | 'database';
  id?: string;
  slug: string;
  title: string;
  h1: string;
  description: string;
  excerpt: string;
  category: string;
  categorySlug: string;
  publishedAt: string;
  updatedAt: string;
  evidenceReviewedAt: string;
  lastReviewedAt?: string;
  readingTime: string;
  author: string;
  authorProfile?: ArticlePersonView | null;
  reviewerProfile?: ArticlePersonView | null;
  image: ArticleImageView;
  keywords: string[];
  keyTakeaways: string[];
  sections: ArticleSectionView[];
  faqs: { question: string; answer: string; displayOrder?: number }[];
  references: ArticleReferenceView[];
  relatedProducts: { productId: string; label: string }[];
  seo: {
    metaTitle: string;
    metaDescription: string;
    canonical: string;
    ogImage: string;
    keywords: string[];
    robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
  };
  status: string;
  revision: number;
  legacySource?: string;
}

export function headingToAnchor(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function estimateReadingTime(article: {
  sections: {
    content?: ArticleBlockView[];
    paragraphs?: string[];
    bullets?: string[];
    tables?: { caption?: string; headers?: string[]; rows?: string[][] }[];
    callouts?: { title?: string; text?: string }[];
    heading: string;
  }[];
  excerpt?: string;
  keyTakeaways?: string[];
  faqs?: { question: string; answer: string }[];
}): string {
  const parts: string[] = [article.excerpt ?? '', ...(article.keyTakeaways ?? [])];
  for (const section of article.sections) {
    parts.push(section.heading, ...(section.paragraphs ?? []), ...(section.bullets ?? []));
    for (const table of section.tables ?? []) {
      if (table.caption) parts.push(table.caption);
      if (table.headers) parts.push(...table.headers);
      if (table.rows) parts.push(...table.rows.flat());
    }
    for (const callout of section.callouts ?? []) {
      if (callout.title) parts.push(callout.title);
      if (callout.text) parts.push(callout.text);
    }
    for (const block of section.content ?? []) {
      if (block.text) parts.push(block.text);
      if (block.items) parts.push(...block.items);
      if (block.title) parts.push(block.title);
      if (block.rows) parts.push(...block.rows.flat());
    }
  }
  for (const faq of article.faqs ?? []) parts.push(faq.question, faq.answer);
  const words = parts.join(' ').trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 220))} min`;
}

/** Preserve the exact anchor IDs produced by src/app/blog/[slug]/page.tsx. */
export function legacyArticleToView(article: LegacyArticle): ArticleView {
  const sections: ArticleSectionView[] = article.sections.map((section, index) => {
    const anchor = headingToAnchor(section.heading);
    const content: ArticleBlockView[] = [
      ...section.paragraphs.map((text) => ({ type: 'paragraph' as const, text })),
      ...(section.bullets && section.bullets.length > 0
        ? [{ type: 'bullets' as const, items: section.bullets }]
        : []),
    ];
    return {
      sectionId: anchor,
      heading: section.heading,
      slug: anchor,
      type: 'standard',
      evidenceLevel: null,
      content,
      images: [],
      tables: (section.tables ?? []).map((table) => ({
        caption: table.caption,
        headers: table.headers,
        rows: table.rows,
      })),
      callouts: (section.callouts ?? []).map((callout) => ({
        tone: callout.tone,
        title: callout.title,
        text: callout.text,
      })),
      displayOrder: index,
    };
  });

  return {
    source: 'legacy',
    slug: article.slug,
    title: article.title,
    h1: article.h1,
    description: article.description,
    excerpt: article.excerpt,
    category: article.category,
    categorySlug: categoryToSlug(article.category),
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    evidenceReviewedAt: article.evidenceReviewedAt,
    readingTime: estimateReadingTime(article),
    author: article.author,
    image: {
      url: article.image,
      alt: article.title,
      caption: '',
      source: '',
      licence: '',
    },
    keywords: article.keywords,
    keyTakeaways: article.keyTakeaways,
    sections,
    faqs: article.faqs,
    references: article.sources.map((source) => ({
      title: source.label,
      authors: [],
      publication: source.publisher,
      publicationDate: '',
      doi: '',
      url: source.url,
      publisher: source.publisher,
      note: source.note,
      verificationStatus: '[NEEDS REVIEW]',
    })),
    relatedProducts: [],
    seo: {
      metaTitle: article.title,
      metaDescription: article.description,
      canonical: `/blog/${article.slug}`,
      ogImage: article.image,
      keywords: article.keywords,
      robots: 'index, follow',
    },
    status: 'Published',
    revision: 1,
    legacySource: 'blog.ts',
  };
}

export function getLegacyArticleViews(): ArticleView[] {
  return legacyArticles.map(legacyArticleToView);
}
