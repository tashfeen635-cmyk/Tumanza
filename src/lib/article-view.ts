import { unstable_cache } from 'next/cache';
import { connectDB } from '@/lib/db';
import { Article, ArticleCategory, Contributor } from '@/models';
import { EVIDENCE_LEVELS } from '@/lib/article-validation';
import { getAllProducts } from '@/lib/products';
import { productSlug } from '@/lib/seo';
import { categoryToSlug, safeCanonicalPath, type KnowledgeCategory } from '@/lib/article-urls';
import {
  estimateReadingTime,
  getLegacyArticleViews,
  headingToAnchor,
  type ArticleBlockView,
  type ArticleImageView,
  type ArticlePersonView,
  type ArticleReferenceView,
  type ArticleSectionView,
  type ArticleView,
} from '@/lib/article-view-types';

/** Public reads stay on the legacy verified dataset until the owner enables DB reads. */
export function isKnowledgeDbEnabled(): boolean {
  return process.env.KNOWLEDGE_DB_READS === 'true';
}

function isoDate(value: unknown): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function mapImage(raw: any, fallbackAlt: string): ArticleImageView {
  return {
    url: str(raw?.url),
    alt: str(raw?.alt, fallbackAlt),
    caption: str(raw?.caption),
    source: str(raw?.source),
    licence: str(raw?.licence),
    width: Number.isFinite(Number(raw?.width)) ? Number(raw.width) : null,
    height: Number.isFinite(Number(raw?.height)) ? Number(raw.height) : null,
  };
}

function mapPerson(doc: any): ArticlePersonView | null {
  if (!doc) return null;
  return {
    name: str(doc.name),
    credentials: Array.isArray(doc.credentials) ? doc.credentials.map((c: unknown) => String(c)) : [],
    biography: str(doc.biography),
    role: str(doc.role, 'Author'),
    verified: doc.verified === true,
  };
}

async function resolveProductMap(): Promise<Map<string, { name: string; href: string; image: string }>> {
  const map = new Map<string, { name: string; href: string; image: string }>();
  try {
    const products = await getAllProducts();
    for (const product of products) {
      if (!product?._id) continue;
      map.set(String(product._id), {
        name: product.name,
        href: `/product/${productSlug(product)}`,
        image: product.image,
      });
    }
  } catch {
    // Related products are optional; never fail article rendering on catalog errors.
  }
  return map;
}

async function mapDatabaseArticle(
  doc: any,
  categoryMap: Map<string, any>,
  contributorMap: Map<string, any>,
  productMap: Map<string, { name: string; href: string; image: string }>
): Promise<ArticleView> {
  const slug = str(doc.slug);
  const title = str(doc.title);
  const h1 = str(doc.h1) || title;
  const excerpt = str(doc.excerpt);
  const publishedAt = isoDate(doc.publishedAt) || isoDate(doc.createdAt);
  const updatedAt = isoDate(doc.updatedAt) || publishedAt;
  const lastReviewedAt = isoDate(doc.lastReviewedAt);
  const categoryDoc = doc.categoryId ? categoryMap.get(String(doc.categoryId)) : null;
  const categoryIsActive = Boolean(categoryDoc) && categoryDoc.active !== false;
  const category = categoryIsActive ? str(categoryDoc?.name) : '';
  const categorySlug = categoryIsActive
    ? str(categoryDoc.slug) || (category ? categoryToSlug(category) : '')
    : '';
  const authorDoc = doc.authorId ? contributorMap.get(String(doc.authorId)) : null;
  const reviewerDoc = doc.reviewerId ? contributorMap.get(String(doc.reviewerId)) : null;
  // Plan §13.2/§13.4: only verified contributors may carry personal bylines/bios/credentials;
  // otherwise attribution is the transparent editorial team and an Organization in JSON-LD.
  const verifiedAuthorDoc = authorDoc?.verified === true && str(authorDoc.name) ? authorDoc : null;
  const verifiedReviewerDoc = reviewerDoc?.verified === true && str(reviewerDoc.name) ? reviewerDoc : null;
  const authorName = verifiedAuthorDoc ? str(verifiedAuthorDoc.name) : 'Tumanza Editorial Team';
  const heroImage = mapImage(doc.heroImage, h1);
  const image = heroImage.url
    ? heroImage
    : { url: '/images/product-pack.jpg', alt: h1, caption: '', source: '', licence: '', width: null, height: null };

  const sections: ArticleSectionView[] = (Array.isArray(doc.sections) ? doc.sections : [])
    .map((raw: any, index: number) => {
      const heading = str(raw?.heading);
      const anchor = str(raw?.slug) || headingToAnchor(heading) || `section-${index + 1}`;
      const content: ArticleBlockView[] = (Array.isArray(raw?.content) ? raw.content : [])
        .map((block: any): ArticleBlockView | null => {
          switch (block?.type) {
            case 'paragraph':
              return str(block.text) ? { type: 'paragraph', text: str(block.text) } : null;
            case 'bullets':
            case 'orderedList': {
              const items = Array.isArray(block.items) ? block.items.map((i: unknown) => String(i)) : [];
              return items.length ? { type: block.type, items } : null;
            }
            case 'table': {
              const headers = Array.isArray(block.headers) ? block.headers.map((h: unknown) => String(h)) : [];
              const rows = Array.isArray(block.rows)
                ? block.rows.map((row: unknown) => Array.isArray(row) ? row.map((c: unknown) => String(c)) : [])
                : [];
              return headers.length || rows.length
                ? { type: 'table', caption: str(block.caption), headers, rows }
                : null;
            }
            case 'callout':
              return str(block.text)
                ? {
                    type: 'callout',
                    tone: ['note', 'warning', 'evidence'].includes(block.tone) ? block.tone : 'note',
                    title: str(block.title),
                    text: str(block.text),
                  }
                : null;
            case 'image': {
              const img = mapImage(block.image, h1);
              return img.url ? { type: 'image', image: img } : null;
            }
            case 'productLink': {
              const id = str(block.productId);
              const product = productMap.get(id);
              return product
                ? { type: 'productLink', productId: id, productName: product.name, productHref: product.href, label: str(block.label) }
                : null;
            }
            default:
              return null;
          }
        })
        .filter(Boolean) as ArticleBlockView[];

      return {
        sectionId: str(raw?.sectionId, anchor),
        heading,
        slug: anchor,
        type: str(raw?.type, 'standard'),
        evidenceLevel: EVIDENCE_LEVELS.includes(raw?.evidenceLevel) ? raw.evidenceLevel : null,
        content,
        images: (Array.isArray(raw?.images) ? raw.images : []).map((img: any) => mapImage(img, h1)).filter((img: ArticleImageView) => img.url),
        tables: (Array.isArray(raw?.tables) ? raw.tables : []).map((table: any) => ({
          caption: str(table?.caption),
          headers: Array.isArray(table?.headers) ? table.headers.map((h: unknown) => String(h)) : [],
          rows: Array.isArray(table?.rows)
            ? table.rows.map((row: unknown) => Array.isArray(row) ? row.map((c: unknown) => String(c)) : [])
            : [],
        })).filter((t: { headers: string[]; rows: string[][] }) => t.headers.length || t.rows.length),
        callouts: (Array.isArray(raw?.callouts) ? raw.callouts : []).map((callout: any) => ({
          tone: ['note', 'warning', 'evidence'].includes(callout?.tone) ? callout.tone : 'note',
          title: str(callout?.title),
          text: str(callout?.text),
        })).filter((c: { text: string }) => c.text),
        displayOrder: Number.isFinite(Number(raw?.displayOrder)) ? Number(raw.displayOrder) : index,
      };
    })
    .filter((section: ArticleSectionView) => section.heading)
    .sort((a: ArticleSectionView, b: ArticleSectionView) => a.displayOrder - b.displayOrder);

  const keyTakeaways = sections
    .filter((section) => section.type === 'quick-answer')
    .flatMap((section) => section.content.flatMap((block) => [block.text ?? '', ...(block.items ?? [])]))
    .filter(Boolean);

  const faqs = (Array.isArray(doc.faqs) ? doc.faqs : [])
    .map((faq: any, index: number) => ({
      question: str(faq?.question),
      answer: str(faq?.answer),
      displayOrder: Number.isFinite(Number(faq?.displayOrder)) ? Number(faq.displayOrder) : index,
    }))
    .filter((faq: { question: string; answer: string }) => faq.question && faq.answer)
    .sort((a: { displayOrder: number }, b: { displayOrder: number }) => a.displayOrder - b.displayOrder);

  const references: ArticleReferenceView[] = (Array.isArray(doc.references) ? doc.references : [])
    .map((ref: any) => ({
      title: str(ref?.title),
      authors: Array.isArray(ref?.authors) ? ref.authors.map((a: unknown) => String(a)) : [],
      publication: str(ref?.publication),
      publicationDate: str(ref?.publicationDate),
      doi: str(ref?.doi),
      url: str(ref?.url),
      publisher: str(ref?.publication),
      note: str(ref?.note),
      evidenceClassification: str(ref?.evidenceClassification),
      verificationStatus: str(ref?.verificationStatus),
    }))
    .filter((ref: ArticleReferenceView) => ref.title && ref.url);

  const relatedProducts = (Array.isArray(doc.relatedProducts) ? doc.relatedProducts : [])
    .map((rel: any) => ({ productId: str(typeof rel === 'string' ? rel : rel?.productId), label: str(rel?.label) }))
    .filter((rel: { productId: string }) => rel.productId && productMap.has(rel.productId));

  const seo = doc.seo || {};
  const seoKeywords = Array.isArray(seo.keywords) ? seo.keywords.map((k: unknown) => String(k)).filter(Boolean) : [];
  const tags = Array.isArray(doc.tags) ? doc.tags.map((t: unknown) => String(t)).filter(Boolean) : [];
  const keywords = [...new Set([...seoKeywords, ...tags])].slice(0, 40);
  const defaultCanonical = `/blog/${slug}`;

  return {
    source: 'database',
    id: String(doc._id),
    slug,
    title,
    h1,
    description: str(seo.metaDescription) || excerpt,
    excerpt,
    category,
    categorySlug,
    publishedAt,
    updatedAt,
    evidenceReviewedAt: lastReviewedAt,
    lastReviewedAt,
    readingTime: estimateReadingTime({ sections, excerpt, keyTakeaways, faqs }),
    author: authorName,
    authorProfile: verifiedAuthorDoc ? mapPerson(verifiedAuthorDoc) : null,
    reviewerProfile: verifiedReviewerDoc ? mapPerson(verifiedReviewerDoc) : null,
    image,
    keywords,
    keyTakeaways,
    sections,
    faqs,
    references,
    relatedProducts,
    seo: {
      metaTitle: str(seo.metaTitle) || title,
      metaDescription: str(seo.metaDescription) || excerpt,
      canonical: safeCanonicalPath(seo.canonical, defaultCanonical),
      ogImage: str(seo.ogImage) || image.url,
      keywords: seoKeywords.length ? keywords : [...tags].slice(0, 40),
      robots: ['index, follow', 'noindex, follow', 'noindex, nofollow'].includes(seo.robots)
        ? seo.robots
        : 'index, follow',
    },
    status: str(doc.status, 'Draft'),
    revision: Number(doc.revision) || 1,
    legacySource: str(doc.legacySource),
  };
}

async function fetchDatabaseViews(options: { publishedOnly: boolean; slug?: string; id?: string }): Promise<ArticleView[]> {
  try {
    await connectDB();
    const filter: Record<string, unknown> = {};
    if (options.publishedOnly) filter.status = 'Published';
    if (options.slug) filter.slug = options.slug;
    if (options.id) filter._id = options.id;

    const docs = await Article.find(filter).sort({ publishedAt: -1, createdAt: -1 }).lean();
    if (!docs.length) return [];

    const [categories, contributors, productMap] = await Promise.all([
      ArticleCategory.find().lean(),
      Contributor.find().lean(),
      resolveProductMap(),
    ]);
    const categoryMap = new Map<string, any>(categories.map((c: any) => [String(c._id), c]));
    const contributorMap = new Map<string, any>(contributors.map((c: any) => [String(c._id), c]));
    return Promise.all(docs.map((doc: any) => mapDatabaseArticle(doc, categoryMap, contributorMap, productMap)));
  } catch (error) {
    console.warn('[Knowledge] Database article read unavailable:', error);
    return [];
  }
}

/** Cached published DB reads; invalidated by revalidateTag('knowledge-articles') on publish/edit. */
const loadCachedPublishedViews = unstable_cache(
  async (slug: string) => fetchDatabaseViews({ publishedOnly: true, ...(slug ? { slug } : {}) }),
  ['knowledge-published-views'],
  { tags: ['knowledge-articles'], revalidate: 60 }
);

async function loadDatabaseViews(options: { publishedOnly: boolean; slug?: string; id?: string }): Promise<ArticleView[]> {
  if (options.publishedOnly) {
    if (!isKnowledgeDbEnabled()) return [];
    return loadCachedPublishedViews(options.slug || '');
  }
  // Preview reads are never cached: editors must see their latest saved revision immediately.
  return fetchDatabaseViews(options);
}

export async function getPublishedArticleViews(): Promise<ArticleView[]> {
  const dbViews = await loadDatabaseViews({ publishedOnly: true });
  const dbSlugs = new Set(dbViews.map((a) => a.slug));
  // Legacy articles remain served until verified migration replaces them; DB wins on slug collision.
  const legacyViews = getLegacyArticleViews().filter((a) => !dbSlugs.has(a.slug));
  return [...dbViews, ...legacyViews].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export async function getArticleViewBySlug(slug: string): Promise<ArticleView | null> {
  if (isKnowledgeDbEnabled()) {
    const dbViews = await loadDatabaseViews({ publishedOnly: true, slug });
    if (dbViews.length) return dbViews[0];
  }
  return getLegacyArticleViews().find((a) => a.slug === slug) ?? null;
}

/** Used by authenticated preview only; never called from public routes. */
export async function getArticleViewByIdForPreview(id: string): Promise<ArticleView | null> {
  const views = await loadDatabaseViews({ publishedOnly: false, id });
  return views[0] ?? null;
}

export async function getPublishedArticleViewsByCategory(slug: string): Promise<ArticleView[]> {
  const views = await getPublishedArticleViews();
  return views.filter((article) => article.categorySlug === slug);
}

interface StoredCategoryView {
  name: string;
  slug: string;
  description: string;
  image: { url: string; alt: string } | null;
  seo: { metaTitle?: string; metaDescription?: string; ogImage?: string };
  displayOrder: number;
  active: boolean;
}

async function fetchStoredCategories(): Promise<StoredCategoryView[]> {
  try {
    await connectDB();
    const docs = await ArticleCategory.find().sort({ displayOrder: 1, name: 1 }).lean();
    return docs.map((doc: any) => ({
      name: str(doc.name),
      slug: str(doc.slug),
      description: str(doc.description),
      image: doc.image?.url ? { url: str(doc.image.url), alt: str(doc.image.alt) || str(doc.name) } : null,
      seo: {
        metaTitle: str(doc.seo?.metaTitle),
        metaDescription: str(doc.seo?.metaDescription),
        ogImage: str(doc.seo?.ogImage),
      },
      displayOrder: Number.isFinite(Number(doc.displayOrder)) ? Number(doc.displayOrder) : 0,
      active: doc.active !== false,
    }));
  } catch (error) {
    console.warn('[Knowledge] Category read unavailable:', error);
    return [];
  }
}

const loadCachedStoredCategories = unstable_cache(
  async () => fetchStoredCategories(),
  ['knowledge-categories'],
  { tags: ['knowledge-articles'], revalidate: 60 }
);

export async function getKnowledgeCategories(): Promise<KnowledgeCategory[]> {
  const views = await getPublishedArticleViews();
  const counts = new Map<string, { name: string; count: number }>();
  for (const article of views) {
    if (!article.category || !article.categorySlug) continue;
    const entry = counts.get(article.categorySlug);
    if (entry) entry.count += 1;
    else counts.set(article.categorySlug, { name: article.category, count: 1 });
  }

  const stored = isKnowledgeDbEnabled() ? await loadCachedStoredCategories() : [];
  if (!stored.length) {
    return [...counts.entries()]
      .map(([slug, value]) => ({ slug, name: value.name, articleCount: value.count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  const inactiveSlugs = new Set(stored.filter((cat) => !cat.active).map((cat) => cat.slug));
  const merged = new Map<string, KnowledgeCategory>();
  for (const cat of stored) {
    if (!cat.active || !cat.slug) continue;
    merged.set(cat.slug, {
      slug: cat.slug,
      name: cat.name,
      articleCount: counts.get(cat.slug)?.count ?? 0,
      description: cat.description,
      image: cat.image,
      seo: cat.seo,
      displayOrder: cat.displayOrder,
    });
  }
  // Preserve verified legacy categories that do not belong to a deactivated DB category.
  for (const [slug, value] of counts.entries()) {
    if (merged.has(slug) || inactiveSlugs.has(slug)) continue;
    merged.set(slug, { slug, name: value.name, articleCount: value.count, displayOrder: 100 });
  }

  return [...merged.values()].sort((a, b) => {
    const orderDiff = (a.displayOrder ?? 100) - (b.displayOrder ?? 100);
    return orderDiff !== 0 ? orderDiff : a.name.localeCompare(b.name);
  });
}

export async function searchArticleViews(query: string, categorySlug?: string): Promise<ArticleView[]> {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  const views = await getPublishedArticleViews();
  return views.filter((article) => {
    if (categorySlug && article.categorySlug !== categorySlug) return false;
    if (!terms.length) return true;
    const haystack = [
      article.title,
      article.h1,
      article.description,
      article.excerpt,
      article.category,
      article.author,
      ...article.keywords,
      ...article.seo.keywords,
      ...article.keyTakeaways,
      ...article.sections.flatMap((section) => [
        section.heading,
        ...section.content.flatMap((block) => [block.text ?? '', ...(block.items ?? []), block.caption ?? '']),
      ]),
      ...article.faqs.flatMap((faq) => [faq.question, faq.answer]),
      ...article.references.flatMap((ref) => [ref.title, ref.publication]),
    ]
      .join(' ')
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}
