import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import ArticleCard from '@/components/blog/ArticleCard';
import CategoryNav from '@/components/blog/CategoryNav';
import FeaturedGuide from '@/components/blog/FeaturedGuide';
import KnowledgePagination from '@/components/blog/KnowledgePagination';
import KnowledgeSearch from '@/components/blog/KnowledgeSearch';
import {
  ARTICLES_PER_PAGE,
  buildBlogHref,
  categoryHref,
  getCategories,
  getCategoryBySlug,
  getPublishedArticles,
  searchArticles,
} from '@/lib/articles';
import { absoluteUrl } from '@/lib/site';

type RawParams = Record<string, string | string[] | undefined>;
type Props = { searchParams: Promise<RawParams> };

function singleParam(value: string | string[] | undefined, maxLength: number): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === 'string' ? raw.trim().slice(0, maxLength) : '';
}

function parseQuery(params: RawParams) {
  const q = singleParam(params.q, 120);
  const category = singleParam(params.category, 80).toLowerCase();
  const parsedPage = Number.parseInt(singleParam(params.page, 10), 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  return { q, category, page };
}

const DEFAULT_DESCRIPTION =
  'Evidence-reviewed guides to Himalayan herbs, wild teas, organic nuts and spices in the Tumanza Natural Products Knowledge Library.';

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q, category, page } = parseQuery(await searchParams);
  const categoryData = getCategoryBySlug(category);
  const isFiltered = Boolean(q || category);

  let canonical = '/blog';
  if (q || (category && !categoryData)) canonical = '/blog';
  else if (categoryData) canonical = categoryHref(categoryData.slug);
  else if (page > 1) canonical = buildBlogHref({ page });

  if (!isFiltered && page === 1) {
    return {
      title: 'Natural Products Knowledge Library',
      description: DEFAULT_DESCRIPTION,
      alternates: { canonical },
      robots: { index: true, follow: true },
      openGraph: {
        title: 'Natural Products Knowledge Library',
        description: DEFAULT_DESCRIPTION,
        url: absoluteUrl('/blog'),
        type: 'website',
        images: [{ url: absoluteUrl('/img/hero.jpg'), alt: 'Tumanza natural products' }],
      },
      twitter: {
        card: 'summary_large_image',
        title: 'Natural Products Knowledge Library',
        description: DEFAULT_DESCRIPTION,
        images: [absoluteUrl('/img/hero.jpg')],
      },
    };
  }

  const title = q
    ? 'Search the Knowledge Library'
    : categoryData
      ? `${categoryData.name} Guides`
      : 'All Guides';

  return {
    title,
    description: DEFAULT_DESCRIPTION,
    alternates: { canonical },
    robots: { index: !isFiltered, follow: true },
  };
}

export default async function BlogHubPage({ searchParams }: Props) {
  const { q, category, page } = parseQuery(await searchParams);
  const categories = getCategories();
  const categoryData = getCategoryBySlug(category);
  const totalArticles = getPublishedArticles().length;

  const hasInvalidCategory = Boolean(category && !categoryData);
  const matched = hasInvalidCategory ? [] : searchArticles(q, categoryData?.slug);
  const isDefaultView = !q && !category && page === 1;
  const featured = isDefaultView ? (matched[0] ?? null) : null;
  const listSource = featured ? matched.slice(1) : matched;
  const totalPages = Math.max(1, Math.ceil(listSource.length / ARTICLES_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const pageArticles = listSource.slice(
    (currentPage - 1) * ARTICLES_PER_PAGE,
    currentPage * ARTICLES_PER_PAGE
  );

  const heading = q
    ? `Search results for “${q}”`
    : categoryData
      ? `${categoryData.name} guides`
      : category
        ? 'Category not found'
        : 'All guides';

  return (
    <div className="knowledge-page blog-page container">
      {isDefaultView ? (
        <header className="knowledge-hero">
          <div className="knowledge-hero-content">
            <span className="blog-eyebrow">TUMANZA NATURAL PRODUCTS KNOWLEDGE LIBRARY</span>
            <h1 className="knowledge-hero-title">Natural wellness, explained with evidence.</h1>
            <p className="knowledge-hero-lead">
              Practical, source-backed guides to Himalayan herbs, wild teas, nuts and spices —
              written for real families, not trends. Learn what the research shows, how to use
              ingredients safely, and what to check for quality.
            </p>
            <p className="knowledge-hero-stats">
              {totalArticles} evidence-reviewed guides · {categories.length} topics
            </p>
            <div className="knowledge-hero-actions">
              <a href="#knowledge-guides" className="btn btn-primary">
                Browse the guides
              </a>
              <Link href="/products" className="knowledge-text-link">
                Explore products <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
          <div className="knowledge-hero-media">
            <Image
              src="/images/himalayan-wellness-collection.png"
              alt="Tumanza Himalayan wellness collection"
              fill
              sizes="(max-width: 900px) 100vw, 42vw"
              className="knowledge-hero-img"
            />
          </div>
        </header>
      ) : (
        <header className="knowledge-compact-header">
          <Link href="/blog" className="article-back">
            ← Back to Knowledge Library
          </Link>
          <span className="blog-eyebrow">TUMANZA NATURAL PRODUCTS KNOWLEDGE LIBRARY</span>
          <h1 className="knowledge-hero-title">{heading}</h1>
          <p className="knowledge-hero-lead">
            {q
              ? 'Search across guide titles, summaries, ingredients and frequently asked questions.'
              : categoryData
                ? `Evidence-reviewed ${categoryData.name.toLowerCase()} guides curated by the Tumanza editorial team.`
                : 'No published categories match this link. Browse all guides below.'}
          </p>
        </header>
      )}

      <section className="knowledge-discovery" aria-label="Search and browse by category">
        <KnowledgeSearch
          q={q}
          category={categoryData?.slug ?? ''}
          clearHref={q ? (categoryData ? categoryHref(categoryData.slug) : '/blog') : undefined}
        />
        <CategoryNav
          categories={categories}
          activeCategory={categoryData?.slug ?? (category ? category : '')}
          totalArticles={totalArticles}
        />
      </section>

      {featured && <FeaturedGuide article={featured} />}

      <section id="knowledge-guides" className="knowledge-listing" aria-labelledby="knowledge-guides-heading">
        <div className="knowledge-section-head">
          <h2 id="knowledge-guides-heading" className="knowledge-section-title">
            {q ? 'Matching guides' : featured ? 'Explore all guides' : 'Guides'}
          </h2>
          <p className="knowledge-section-kicker">
            {listSource.length} {listSource.length === 1 ? 'guide' : 'guides'}
            {totalPages > 1 ? ` · Page ${currentPage} of ${totalPages}` : ''}
          </p>
        </div>

        {pageArticles.length > 0 ? (
          <div className="knowledge-grid">
            {pageArticles.map((article, index) => (
              <ArticleCard key={article.slug} article={article} priority={index === 0 && isDefaultView} />
            ))}
          </div>
        ) : (
          <div className="knowledge-empty" role="status">
            <h3>No guides found</h3>
            <p>
              {q
                ? 'Try a broader search term or browse a category above.'
                : 'There are no published guides in this view yet.'}
            </p>
            <Link href="/blog" className="btn btn-primary">
              View all guides
            </Link>
          </div>
        )}

        <KnowledgePagination
          currentPage={currentPage}
          totalPages={totalPages}
          q={q}
          category={categoryData?.slug ?? ''}
        />
      </section>

      <aside className="knowledge-editorial-note" aria-label="Editorial note">
        <div>
          <h2>Education first, always</h2>
          <p>
            Our guides are for general education only and are not medical advice, diagnosis or
            treatment. Each guide lists its sources and the date those sources were reviewed.
          </p>
        </div>
        <Link href="/products" className="knowledge-note-link">
          Discover Tumanza products <span aria-hidden="true">→</span>
        </Link>
      </aside>
    </div>
  );
}
