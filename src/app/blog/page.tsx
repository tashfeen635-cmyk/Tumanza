import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import ArticleCard from '@/components/blog/ArticleCard';
import CategoryNav from '@/components/blog/CategoryNav';
import FeaturedGuide from '@/components/blog/FeaturedGuide';
import JsonLd from '@/components/seo/JsonLd';
import KnowledgePagination from '@/components/blog/KnowledgePagination';
import KnowledgeSearch from '@/components/blog/KnowledgeSearch';
import {
  ARTICLES_PER_PAGE,
  buildBlogHref,
  categoryHref,
  formatArticleDate,
  getArticlesByCategory,
  getCategories,
  getCategoryBySlug,
  getPublishedArticles,
  searchArticles,
  singleSearchParam,
} from '@/lib/articles';
import { absoluteUrl } from '@/lib/site';

type RawParams = Record<string, string | string[] | undefined>;
type Props = { searchParams: Promise<RawParams> };

function parseQuery(params: RawParams) {
  const q = singleSearchParam(params.q, 120);
  const category = singleSearchParam(params.category, 80).toLowerCase();
  const parsedPage = Number.parseInt(singleSearchParam(params.page, 10), 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.min(parsedPage, 1000) : 1;
  return { q, category, page };
}

const DEFAULT_DESCRIPTION =
  'Evidence-reviewed guides to Himalayan herbs, wild teas, nuts and spices in the Tumanza Natural Products Knowledge Library.';

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q, category, page } = parseQuery(await searchParams);
  const categoryData = await getCategoryBySlug(category);
  const isFiltered = Boolean(q || category);

  if (!isFiltered && page === 1) {
    return {
      title: 'Natural Products Knowledge Library',
      description: DEFAULT_DESCRIPTION,
      alternates: { canonical: '/blog' },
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

  // Self-canonical indexable pagination (page 2+); out-of-range pages are never indexable.
  if (!q && !category && page > 1) {
    const publishedCount = Math.max(0, (await getPublishedArticles()).length - 1);
    const totalPages = Math.max(1, Math.ceil(publishedCount / ARTICLES_PER_PAGE));
    if (page > totalPages) {
      return {
        title: 'Page Not Found',
        alternates: { canonical: null },
        robots: { index: false, follow: true },
      };
    }
    const canonical = buildBlogHref({ page });
    return {
      title: `Natural Products Knowledge Library — Page ${page}`,
      description: DEFAULT_DESCRIPTION,
      alternates: { canonical },
      robots: { index: true, follow: true },
    };
  }

  if (categoryData && !q) {
    const canonical = page > 1 ? `${categoryHref(categoryData.slug)}?page=${page}` : categoryHref(categoryData.slug);
    return {
      title: `${categoryData.name} Guides`,
      description: DEFAULT_DESCRIPTION,
      alternates: { canonical },
      robots: { index: true, follow: true },
    };
  }

  // Search results (?q=) and unknown filter combinations: noindex + follow, no canonical tag.
  return {
    title: q ? 'Search the Knowledge Library' : 'Category Not Found',
    description: DEFAULT_DESCRIPTION,
    alternates: { canonical: null },
    robots: { index: false, follow: true },
  };
}

export default async function BlogHubPage({ searchParams }: Props) {
  const { q, category, page } = parseQuery(await searchParams);
  const categoryData = category ? await getCategoryBySlug(category) : null;
  // Consolidate clean category filter URLs onto the canonical category page.
  if (categoryData && !q) {
    const target = categoryHref(categoryData.slug);
    permanentRedirect(page > 1 ? `${target}?page=${page}` : target);
  }

  const categories = await getCategories();
  const totalArticles = (await getPublishedArticles()).length;

  const hasInvalidCategory = Boolean(category && !categoryData);
  const matched = hasInvalidCategory ? [] : await searchArticles(q, categoryData?.slug);
  const isDefaultView = !q && !category && page === 1;
  const featured = isDefaultView ? (matched[0] ?? null) : null;
  // Keep pagination offsets consistent across page 1 (which features list[0]) and pages 2+.
  const listSource = !q && !category ? matched.slice(1) : matched;
  const totalPages = Math.max(1, Math.ceil(listSource.length / ARTICLES_PER_PAGE));
  if (!q && !category && page > totalPages) notFound();
  const currentPage = Math.min(page, totalPages);
  const pageArticles = listSource.slice(
    (currentPage - 1) * ARTICLES_PER_PAGE,
    currentPage * ARTICLES_PER_PAGE
  );

  const categoryPanels = await Promise.all(
    categories.map(async (cat) => {
      const articles = await getArticlesByCategory(cat.slug);
      return { ...cat, lead: articles[0] ?? null };
    })
  );

  const heading = q
    ? `Search results for “${q}”`
    : categoryData
      ? `${categoryData.name} guides`
      : category
        ? 'Category not found'
        : 'All guides';

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Tumanza Natural Products Knowledge Library',
    itemListElement: matched.map((article, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: article.h1 || article.title,
      url: absoluteUrl(`/blog/${article.slug}`),
    })),
  };

  return (
    <div className="knowledge-page blog-page container">
      {isDefaultView && <JsonLd data={itemListJsonLd} />}

      {isDefaultView ? (
        <header className="knowledge-hero">
          <div className="knowledge-hero-content">
            <span className="knowledge-eyebrow">TUMANZA NATURAL PRODUCTS KNOWLEDGE LIBRARY</span>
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
              <a href="#knowledge-guides" className="btn btn-primary knowledge-btn">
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
          <Link href="/blog" className="article-back knowledge-article-back">
            ← Back to Knowledge Library
          </Link>
          <span className="knowledge-eyebrow">TUMANZA NATURAL PRODUCTS KNOWLEDGE LIBRARY</span>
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
          activeCategory={categoryData?.slug ?? ''}
          totalArticles={totalArticles}
        />
      </section>

      {featured && <FeaturedGuide article={featured} />}

      <section id="knowledge-guides" className="knowledge-listing" aria-labelledby="knowledge-guides-heading">
        <div className="knowledge-section-head">
          <h2 id="knowledge-guides-heading" className="knowledge-section-title">
            {q ? 'Matching guides' : featured ? 'Explore all guides' : 'Guides'}
          </h2>
          <p className="knowledge-section-kicker" role="status" aria-live="polite">
            {matched.length} {matched.length === 1 ? 'guide' : 'guides'}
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
            <Link href="/blog" className="btn btn-primary knowledge-btn">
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

      {isDefaultView && categoryPanels.length > 0 && (
        <section className="knowledge-topics" aria-labelledby="knowledge-topics-heading">
          <div className="knowledge-section-head">
            <h2 id="knowledge-topics-heading" className="knowledge-section-title">
              Browse by topic
            </h2>
            <p className="knowledge-section-kicker">Curated collections</p>
          </div>
          <div className="knowledge-topic-grid">
            {categoryPanels.map((panel) => (
              <Link key={panel.slug} href={categoryHref(panel.slug)} className="knowledge-topic-card">
                {panel.lead?.image?.url && (
                  <div className="knowledge-topic-media">
                    <Image
                      src={panel.lead.image.url}
                      alt={panel.lead.image.alt || panel.lead.title}
                      fill
                      sizes="(max-width: 900px) 100vw, 50vw"
                      className="knowledge-topic-img"
                    />
                  </div>
                )}
                <div className="knowledge-topic-body">
                  <span className="knowledge-eyebrow">{panel.articleCount} guides</span>
                  <h3>{panel.name}</h3>
                  {panel.lead && (
                    <p className="knowledge-topic-lead">
                      Latest: <span>{panel.lead.h1 || panel.lead.title}</span>
                    </p>
                  )}
                  {panel.lead?.publishedAt && (
                    <p className="knowledge-topic-date">
                      Reviewed <time dateTime={panel.lead.lastReviewedAt || panel.lead.evidenceReviewedAt || panel.lead.publishedAt}>
                        {formatArticleDate(panel.lead.lastReviewedAt || panel.lead.evidenceReviewedAt || panel.lead.publishedAt)}
                      </time>
                    </p>
                  )}
                  <span className="article-read-more">
                    Explore {panel.name.toLowerCase()} <span aria-hidden="true">→</span>
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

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
