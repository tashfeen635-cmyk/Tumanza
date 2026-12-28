import mongoose, { Schema } from 'mongoose';
import type { Document, Model } from 'mongoose';
import {
  ARTICLE_LIMITS,
  ARTICLE_STATUSES,
  CALLOUT_TONES,
  CONTENT_BLOCK_TYPES,
  EVIDENCE_LEVELS,
  REFERENCE_CLASSIFICATIONS,
  REFERENCE_SOURCE_TYPES,
  REFERENCE_VERIFICATION_STATUSES,
  SECTION_TYPES,
  cleanArticleString,
  headingToAnchor,
  isValidArticleImageUrl,
  isValidArticleReferenceUrl,
  slugifyArticle,
} from '@/lib/article-validation';
import { isSafeCanonicalPath } from '@/lib/article-urls';
import type {
  ArticleSectionType,
  ArticleStatus,
  CalloutTone,
  EvidenceLevel,
  ReferenceClassification,
  ReferenceSourceType,
  ReferenceVerificationStatus,
} from '@/lib/article-validation';

export const ARTICLE_HEALTH_DISCLAIMER =
  'This article is for general education only and is not medical advice, diagnosis, or treatment. Consult a qualified healthcare professional before using any herbal or nutritional product, especially if you take medication, are pregnant or breastfeeding, or have a medical condition.';

export interface IArticleImage {
  url: string;
  storageKey: string;
  alt: string;
  caption: string;
  source: string;
  licence: string;
  width: number | null;
  height: number | null;
  format: string;
  displayOrder: number;
}

export interface IArticleTable {
  caption: string;
  headers: string[];
  rows: string[][];
  displayOrder: number;
}

export interface IArticleCallout {
  tone: CalloutTone;
  title: string;
  text: string;
  displayOrder: number;
}

export interface IContentBlock {
  type: (typeof CONTENT_BLOCK_TYPES)[number];
  text?: string;
  items?: string[];
  caption?: string;
  headers?: string[];
  rows?: string[][];
  tone?: CalloutTone;
  title?: string;
  image?: IArticleImage | null;
  productId?: mongoose.Types.ObjectId | null;
  label?: string;
}

export interface IArticleSection {
  sectionId: string;
  heading: string;
  slug: string;
  type: ArticleSectionType;
  content: IContentBlock[];
  images: IArticleImage[];
  tables: IArticleTable[];
  callouts: IArticleCallout[];
  evidenceLevel?: EvidenceLevel | null;
  displayOrder: number;
}

export interface IArticleFaq {
  question: string;
  answer: string;
  displayOrder: number;
}

export interface IScientificReference {
  title: string;
  authors: string[];
  publication: string;
  publicationDate: string;
  doi: string;
  url: string;
  sourceType: ReferenceSourceType;
  evidenceClassification: ReferenceClassification;
  claimsSupported: string[];
  verificationStatus: ReferenceVerificationStatus;
  verifiedAt: Date | null;
  verifiedBy: string;
  note: string;
}

export interface IRelatedProduct {
  productId: mongoose.Types.ObjectId;
  label: string;
}

export interface IArticleSeo {
  metaTitle: string;
  metaDescription: string;
  canonical: string;
  ogImage: string;
  keywords: string[];
  robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
}

export interface IArticle extends Document {
  title: string;
  slug: string;
  h1: string;
  excerpt: string;
  heroImage: IArticleImage | null;
  categoryId: mongoose.Types.ObjectId | null;
  tags: string[];
  relatedProducts: IRelatedProduct[];
  authorId: mongoose.Types.ObjectId | null;
  reviewerId: mongoose.Types.ObjectId | null;
  status: ArticleStatus;
  sections: IArticleSection[];
  faqs: IArticleFaq[];
  references: IScientificReference[];
  seo: IArticleSeo;
  publishedAt: Date | null;
  scheduledAt: Date | null;
  lastReviewedAt: Date | null;
  legacySource: string;
  createdBy: string;
  updatedBy: string;
  revision: number;
  revalidationPending: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const positiveInt = (fallback = 0) => ({
  type: Number,
  default: fallback,
  min: 0,
});

const articleImageSchema = new Schema<IArticleImage>(
  {
    url: { type: String, required: true, maxlength: ARTICLE_LIMITS.url },
    storageKey: { type: String, default: '', maxlength: ARTICLE_LIMITS.url },
    alt: { type: String, default: '', maxlength: ARTICLE_LIMITS.alt },
    caption: { type: String, default: '', maxlength: ARTICLE_LIMITS.caption },
    source: { type: String, default: '', maxlength: ARTICLE_LIMITS.source },
    licence: { type: String, default: '', maxlength: ARTICLE_LIMITS.licence },
    width: { type: Number, default: null, min: 1 },
    height: { type: Number, default: null, min: 1 },
    format: { type: String, default: '', maxlength: 20 },
    displayOrder: positiveInt(),
  },
  { _id: false }
);

const articleTableSchema = new Schema<IArticleTable>(
  {
    caption: { type: String, default: '', maxlength: ARTICLE_LIMITS.caption },
    headers: { type: [String], default: [] },
    rows: { type: [[String]], default: [] },
    displayOrder: positiveInt(),
  },
  { _id: false }
);

const articleCalloutSchema = new Schema<IArticleCallout>(
  {
    tone: { type: String, enum: CALLOUT_TONES, default: 'note' },
    title: { type: String, default: '', maxlength: 200 },
    text: { type: String, required: true, maxlength: ARTICLE_LIMITS.text },
    displayOrder: positiveInt(),
  },
  { _id: false }
);

const contentBlockSchema = new Schema<IContentBlock>(
  {
    type: { type: String, enum: CONTENT_BLOCK_TYPES, required: true },
    text: { type: String, maxlength: ARTICLE_LIMITS.text },
    items: { type: [String], default: undefined },
    caption: { type: String, maxlength: ARTICLE_LIMITS.caption },
    headers: { type: [String], default: undefined },
    rows: { type: [[String]], default: undefined },
    tone: { type: String, enum: CALLOUT_TONES },
    title: { type: String, maxlength: 200 },
    image: { type: articleImageSchema, default: null },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    label: { type: String, maxlength: 200 },
  },
  { _id: false }
);

const articleSectionSchema = new Schema<IArticleSection>(
  {
    sectionId: { type: String, required: true, maxlength: ARTICLE_LIMITS.slug },
    heading: { type: String, required: true, maxlength: ARTICLE_LIMITS.heading },
    slug: { type: String, required: true, maxlength: ARTICLE_LIMITS.slug },
    type: { type: String, enum: SECTION_TYPES, default: 'standard' },
    content: { type: [contentBlockSchema], default: [] },
    images: { type: [articleImageSchema], default: [] },
    tables: { type: [articleTableSchema], default: [] },
    callouts: { type: [articleCalloutSchema], default: [] },
    evidenceLevel: { type: String, enum: [...EVIDENCE_LEVELS, null], default: null },
    displayOrder: positiveInt(),
  },
  { _id: false }
);

const articleFaqSchema = new Schema<IArticleFaq>(
  {
    question: { type: String, required: true, maxlength: 500 },
    answer: { type: String, required: true, maxlength: 4000 },
    displayOrder: positiveInt(),
  },
  { _id: false }
);

const scientificReferenceSchema = new Schema<IScientificReference>(
  {
    title: { type: String, required: true, maxlength: 600 },
    authors: { type: [String], default: [] },
    publication: { type: String, default: '', maxlength: 300 },
    publicationDate: { type: String, default: '', maxlength: 40 },
    doi: { type: String, default: '', maxlength: 200 },
    url: { type: String, required: true, maxlength: ARTICLE_LIMITS.url },
    sourceType: { type: String, enum: REFERENCE_SOURCE_TYPES, default: 'other' },
    evidenceClassification: {
      type: String,
      enum: REFERENCE_CLASSIFICATIONS,
      default: 'General education',
    },
    claimsSupported: { type: [String], default: [] },
    verificationStatus: {
      type: String,
      enum: REFERENCE_VERIFICATION_STATUSES,
      default: '[NEEDS REVIEW]',
    },
    verifiedAt: { type: Date, default: null },
    verifiedBy: { type: String, default: '', maxlength: 160 },
    note: { type: String, default: '', maxlength: 1000 },
  },
  { _id: false }
);

const relatedProductSchema = new Schema<IRelatedProduct>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    label: { type: String, default: '', maxlength: 200 },
  },
  { _id: false }
);

const articleSeoSchema = new Schema<IArticleSeo>(
  {
    metaTitle: { type: String, default: '', maxlength: ARTICLE_LIMITS.metaTitle },
    metaDescription: { type: String, default: '', maxlength: ARTICLE_LIMITS.metaDescription },
    canonical: { type: String, default: '', maxlength: ARTICLE_LIMITS.url },
    ogImage: { type: String, default: '', maxlength: ARTICLE_LIMITS.url },
    keywords: { type: [String], default: [] },
    robots: {
      type: String,
      enum: ['index, follow', 'noindex, follow', 'noindex, nofollow'],
      default: 'index, follow',
    },
  },
  { _id: false }
);

const articleSchema = new Schema<IArticle>(
  {
    title: { type: String, required: true, trim: true, maxlength: ARTICLE_LIMITS.title },
    slug: { type: String, required: true, lowercase: true, trim: true, maxlength: ARTICLE_LIMITS.slug },
    h1: { type: String, default: '', maxlength: ARTICLE_LIMITS.h1 },
    excerpt: { type: String, default: '', maxlength: ARTICLE_LIMITS.excerpt },
    heroImage: { type: articleImageSchema, default: null },
    categoryId: { type: Schema.Types.ObjectId, ref: 'ArticleCategory', default: null },
    tags: { type: [String], default: [] },
    relatedProducts: { type: [relatedProductSchema], default: [] },
    authorId: { type: Schema.Types.ObjectId, ref: 'Contributor', default: null },
    reviewerId: { type: Schema.Types.ObjectId, ref: 'Contributor', default: null },
    status: { type: String, enum: ARTICLE_STATUSES, default: 'Draft', required: true },
    sections: { type: [articleSectionSchema], default: [] },
    faqs: { type: [articleFaqSchema], default: [] },
    references: { type: [scientificReferenceSchema], default: [] },
    seo: { type: articleSeoSchema, default: () => ({}) },
    publishedAt: { type: Date, default: null },
    scheduledAt: { type: Date, default: null },
    lastReviewedAt: { type: Date, default: null },
    legacySource: { type: String, default: '', maxlength: 80 },
    createdBy: { type: String, default: '', maxlength: 120 },
    updatedBy: { type: String, default: '', maxlength: 120 },
    revision: { type: Number, default: 1, min: 1 },
    revalidationPending: { type: Boolean, default: false },
  },
  { timestamps: true }
);

articleSchema.path('heroImage').validate(function (value: IArticleImage | null) {
  return !value || isValidArticleImageUrl(value.url);
}, 'Invalid hero image URL');

articleSchema.path('references').validate(function (value: IScientificReference[]) {
  return value.every((ref) => isValidArticleReferenceUrl(ref.url));
}, 'Invalid scientific reference URL');

articleSchema.index({ slug: 1 }, { unique: true });
articleSchema.index({ status: 1, publishedAt: -1 });
articleSchema.index({ categoryId: 1, status: 1, publishedAt: -1 });
articleSchema.index({ status: 1, scheduledAt: 1 });
articleSchema.index({ lastReviewedAt: -1 });
articleSchema.index({ 'relatedProducts.productId': 1 });
articleSchema.index(
  { title: 'text', excerpt: 'text', tags: 'text', 'sections.heading': 'text' },
  { weights: { title: 10, excerpt: 5, tags: 4, 'sections.heading': 2 }, name: 'article_text_search' }
);

const HTML_TAG_PATTERN = /<\s*\/?\s*[a-z][^>]*>/i;

export function containsRawHtml(value: unknown): boolean {
  if (typeof value === 'string') return HTML_TAG_PATTERN.test(value);
  if (Array.isArray(value)) return value.some(containsRawHtml);
  if (value && typeof value === 'object') {
    return Object.values(value).some(containsRawHtml);
  }
  return false;
}

function safeDate(value: unknown): Date | null {
  if (value == null || value === '') return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeImage(value: any, displayOrder = 0): IArticleImage | null {
  if (!value || typeof value !== 'object') return null;
  const url = cleanArticleString(value.url, ARTICLE_LIMITS.url);
  if (!isValidArticleImageUrl(url) || containsRawHtml(value)) return null;
  return {
    url,
    storageKey: cleanArticleString(value.storageKey, ARTICLE_LIMITS.url),
    alt: cleanArticleString(value.alt, ARTICLE_LIMITS.alt),
    caption: cleanArticleString(value.caption, ARTICLE_LIMITS.caption),
    source: cleanArticleString(value.source, ARTICLE_LIMITS.source),
    licence: cleanArticleString(value.licence, ARTICLE_LIMITS.licence),
    width: Number.isFinite(Number(value.width)) && Number(value.width) > 0 ? Math.floor(Number(value.width)) : null,
    height: Number.isFinite(Number(value.height)) && Number(value.height) > 0 ? Math.floor(Number(value.height)) : null,
    format: cleanArticleString(value.format, 20),
    displayOrder: Number.isFinite(Number(value.displayOrder)) ? Math.max(0, Math.floor(Number(value.displayOrder))) : displayOrder,
  };
}

function normalizeList(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => cleanArticleString(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function normalizeBlocks(value: unknown): IContentBlock[] {
  if (!Array.isArray(value)) return [];
  const blocks: IContentBlock[] = [];
  for (const raw of value.slice(0, ARTICLE_LIMITS.blocksPerSection)) {
    if (!raw || typeof raw !== 'object') continue;
    if (!CONTENT_BLOCK_TYPES.includes(raw.type) || containsRawHtml(raw)) continue;
    const block: IContentBlock = { type: raw.type };
    switch (raw.type) {
      case 'paragraph':
        block.text = cleanArticleString(raw.text, ARTICLE_LIMITS.text);
        break;
      case 'bullets':
      case 'orderedList':
        block.items = normalizeList(raw.items, ARTICLE_LIMITS.listItems, ARTICLE_LIMITS.shortText);
        break;
      case 'table':
        block.caption = cleanArticleString(raw.caption, ARTICLE_LIMITS.caption);
        block.headers = normalizeList(raw.headers, ARTICLE_LIMITS.tableCols, 300);
        block.rows = Array.isArray(raw.rows)
          ? raw.rows
              .slice(0, ARTICLE_LIMITS.tableRows)
              .map((row: unknown) =>
                Array.isArray(row)
                  ? normalizeList(row, ARTICLE_LIMITS.tableCols, ARTICLE_LIMITS.shortText)
                  : []
              )
          : [];
        break;
      case 'callout':
        block.tone = CALLOUT_TONES.includes(raw.tone) ? raw.tone : 'note';
        block.title = cleanArticleString(raw.title, 200);
        block.text = cleanArticleString(raw.text, ARTICLE_LIMITS.text);
        break;
      case 'image': {
        const image = normalizeImage(raw.image);
        if (image) block.image = image;
        break;
      }
      case 'productLink':
        if (typeof raw.productId === 'string' && mongoose.isValidObjectId(raw.productId)) {
          block.productId = new mongoose.Types.ObjectId(raw.productId);
          block.label = cleanArticleString(raw.label, 200);
        }
        break;
    }
    if (Object.keys(block).length > 1) blocks.push(block);
  }
  return blocks;
}

/** Strictly normalise untrusted admin input into plain, HTML-free article fields. */
export function normalizeArticleInput(body: any) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (containsRawHtml(body)) return null;

  const title = cleanArticleString(body.title, ARTICLE_LIMITS.title);
  if (!title) return null;

  const providedSlug = cleanArticleString(body.slug, ARTICLE_LIMITS.slug).toLowerCase();
  const slug = providedSlug || slugifyArticle(title);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;

  const sections: IArticleSection[] = Array.isArray(body.sections)
    ? body.sections.slice(0, ARTICLE_LIMITS.sections).map((raw: any, index: number) => {
        const heading = cleanArticleString(raw?.heading, ARTICLE_LIMITS.heading);
        const sectionSlug = headingToAnchor(cleanArticleString(raw?.slug, ARTICLE_LIMITS.slug) || heading);
        return {
          sectionId: cleanArticleString(raw?.sectionId, ARTICLE_LIMITS.slug) || sectionSlug || `section-${index + 1}`,
          heading,
          slug: sectionSlug || `section-${index + 1}`,
          type: SECTION_TYPES.includes(raw?.type) ? (raw.type as ArticleSectionType) : 'standard',
          content: normalizeBlocks(raw?.content),
          images: Array.isArray(raw?.images)
            ? raw.images.slice(0, ARTICLE_LIMITS.images).map((img: any, i: number) => normalizeImage(img, i)).filter(Boolean) as IArticleImage[]
            : [],
          tables: Array.isArray(raw?.tables)
            ? raw.tables.slice(0, ARTICLE_LIMITS.tables).map((table: any, i: number) => ({
                caption: cleanArticleString(table?.caption, ARTICLE_LIMITS.caption),
                headers: normalizeList(table?.headers, ARTICLE_LIMITS.tableCols, 300),
                rows: Array.isArray(table?.rows)
                  ? table.rows.slice(0, ARTICLE_LIMITS.tableRows).map((row: unknown) =>
                      Array.isArray(row) ? normalizeList(row, ARTICLE_LIMITS.tableCols, ARTICLE_LIMITS.shortText) : []
                    )
                  : [],
                displayOrder: Number.isFinite(Number(table?.displayOrder)) ? Math.max(0, Math.floor(Number(table.displayOrder))) : i,
              }))
            : [],
          callouts: Array.isArray(raw?.callouts)
            ? raw.callouts.slice(0, ARTICLE_LIMITS.callouts).map((callout: any, i: number) => ({
                tone: CALLOUT_TONES.includes(callout?.tone) ? (callout.tone as CalloutTone) : 'note',
                title: cleanArticleString(callout?.title, 200),
                text: cleanArticleString(callout?.text, ARTICLE_LIMITS.text),
                displayOrder: Number.isFinite(Number(callout?.displayOrder)) ? Math.max(0, Math.floor(Number(callout.displayOrder))) : i,
              })).filter((callout: IArticleCallout) => Boolean(callout.text))
            : [],
          evidenceLevel: EVIDENCE_LEVELS.includes(raw?.evidenceLevel) ? (raw.evidenceLevel as EvidenceLevel) : null,
          displayOrder: Number.isFinite(Number(raw?.displayOrder)) ? Math.max(0, Math.floor(Number(raw.displayOrder))) : index,
        };
      })
    : [];

  const faqs: IArticleFaq[] = Array.isArray(body.faqs)
    ? body.faqs.slice(0, ARTICLE_LIMITS.faqs).map((raw: any, index: number) => ({
        question: cleanArticleString(raw?.question, 500),
        answer: cleanArticleString(raw?.answer, 4000),
        displayOrder: Number.isFinite(Number(raw?.displayOrder)) ? Math.max(0, Math.floor(Number(raw.displayOrder))) : index,
      })).filter((faq: IArticleFaq) => Boolean(faq.question && faq.answer))
    : [];

  const references: IScientificReference[] = Array.isArray(body.references)
    ? body.references.slice(0, ARTICLE_LIMITS.references).map((raw: any) => {
        const url = cleanArticleString(raw?.url, ARTICLE_LIMITS.url);
        if (!isValidArticleReferenceUrl(url)) return null;
        return {
          title: cleanArticleString(raw?.title, 600),
          authors: normalizeList(raw?.authors, ARTICLE_LIMITS.authors, 200),
          publication: cleanArticleString(raw?.publication, 300),
          publicationDate: cleanArticleString(raw?.publicationDate, 40),
          doi: cleanArticleString(raw?.doi, 200),
          url,
          sourceType: REFERENCE_SOURCE_TYPES.includes(raw?.sourceType) ? (raw.sourceType as ReferenceSourceType) : 'other',
          evidenceClassification: REFERENCE_CLASSIFICATIONS.includes(raw?.evidenceClassification)
            ? (raw.evidenceClassification as ReferenceClassification)
            : 'General education',
          claimsSupported: normalizeList(raw?.claimsSupported, 30, ARTICLE_LIMITS.shortText),
          verificationStatus: REFERENCE_VERIFICATION_STATUSES.includes(raw?.verificationStatus)
            ? (raw.verificationStatus as ReferenceVerificationStatus)
            : '[NEEDS REVIEW]',
          verifiedAt: raw?.verifiedAt ? safeDate(raw.verifiedAt) : null,
          verifiedBy: cleanArticleString(raw?.verifiedBy, 160),
          note: cleanArticleString(raw?.note, 1000),
        };
      }).filter(Boolean) as IScientificReference[]
    : [];

  const relatedProducts: IRelatedProduct[] = Array.isArray(body.relatedProducts)
    ? body.relatedProducts.slice(0, ARTICLE_LIMITS.relatedProducts).map((raw: any) => {
        const id = typeof raw === 'string' ? raw : raw?.productId;
        if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) return null;
        return {
          productId: new mongoose.Types.ObjectId(id),
          label: typeof raw === 'object' ? cleanArticleString(raw.label, 200) : '',
        };
      }).filter(Boolean) as IRelatedProduct[]
    : [];

  const status: ArticleStatus = ARTICLE_STATUSES.includes(body.status) ? (body.status as ArticleStatus) : 'Draft';
  const scheduledAt = status === 'Scheduled' ? safeDate(body.scheduledAt) : null;

  return {
    title,
    slug,
    h1: cleanArticleString(body.h1, ARTICLE_LIMITS.h1) || title,
    excerpt: cleanArticleString(body.excerpt, ARTICLE_LIMITS.excerpt),
    heroImage: normalizeImage(body.heroImage),
    categoryId: typeof body.categoryId === 'string' && mongoose.isValidObjectId(body.categoryId)
      ? new mongoose.Types.ObjectId(body.categoryId)
      : null,
    tags: normalizeList(body.tags, ARTICLE_LIMITS.tags, 100),
    relatedProducts,
    authorId: typeof body.authorId === 'string' && mongoose.isValidObjectId(body.authorId)
      ? new mongoose.Types.ObjectId(body.authorId)
      : null,
    reviewerId: typeof body.reviewerId === 'string' && mongoose.isValidObjectId(body.reviewerId)
      ? new mongoose.Types.ObjectId(body.reviewerId)
      : null,
    status,
    sections,
    faqs,
    references,
    seo: {
      metaTitle: cleanArticleString(body.seo?.metaTitle, ARTICLE_LIMITS.metaTitle),
      metaDescription: cleanArticleString(body.seo?.metaDescription, ARTICLE_LIMITS.metaDescription),
      canonical: isSafeCanonicalPath(cleanArticleString(body.seo?.canonical, ARTICLE_LIMITS.url))
        ? cleanArticleString(body.seo?.canonical, ARTICLE_LIMITS.url)
        : '',
      ogImage:
        !body.seo?.ogImage || isValidArticleImageUrl(cleanArticleString(body.seo?.ogImage, ARTICLE_LIMITS.url))
          ? cleanArticleString(body.seo?.ogImage, ARTICLE_LIMITS.url)
          : '',
      keywords: normalizeList(body.seo?.keywords, ARTICLE_LIMITS.keywords, 120),
      robots: ['index, follow', 'noindex, follow', 'noindex, nofollow'].includes(body.seo?.robots)
        ? body.seo.robots
        : 'index, follow',
    },
    publishedAt: safeDate(body.publishedAt),
    scheduledAt,
    lastReviewedAt: safeDate(body.lastReviewedAt),
    legacySource: cleanArticleString(body.legacySource, 80),
  };
}

export const Article: Model<IArticle> =
  (mongoose.models.Article as Model<IArticle>) ||
  mongoose.model<IArticle>('Article', articleSchema);
