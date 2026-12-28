import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ArticleCard from '@/components/blog/ArticleCard';
import CategoryNav from '@/components/blog/CategoryNav';
import JsonLd from '@/components/seo/JsonLd';
import KnowledgePagination from '@/components/blog/KnowledgePagination';
import KnowledgeSearch from '@/components/blog/KnowledgeSearch';
import {
  ARTICLES_PER_PAGE,
  categoryHref,
  getArticlesByCategory,
  getCategories,
  getCategoryBySlug,
  getPublishedArticles,
  searchArticles,
  singleSearchParam,
} from '@/lib/articles';
import { absoluteUrl } from '@/lib/site';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
};

function parsePage(raw: string | string[] | undefined): number {
  const parsed = Number.parseInt(singleSearchParam(raw, 10), 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 1000) : 1;
}

export const dynamicParams = true;

export function generateStaticParams() {
  // Static params use the verified legacy dataset; dynamicParams allows new DB categories.
  return [
    { slug: 'herbs-supplements' },
    { slug: 'teas' },
  ];
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const rawSearch = await searchParams;
  const q = singleSearchParam(rawSearch.q, 120);
  const page = parsePage(rawSearch.page);
  const category = await getCategoryBySlug(slug);
  if (!category) {
    return {
      title: 'Category Not Found',
      robots: { index: false, follow: false },
      alternates: { canonical: null },
    };
  }

  const path = categoryHref(category.slug);
  const title = category.seo?.metaTitle || `${category.name} Guides`;
  const description =
    category.seo?.metaDescription ||
    category.description ||
    `${category.articleCount} evidence-reviewed ${category.name.toLowerCase()} guide${category.articleCount === 1 ? '' : 's'} in the Tumanza Natural Products Knowledge Library.`;
  if (!q && page > 1) {
    const categoryArticles = await getArticlesByCategory(category.slug);
    const totalPages = Math.max(1, Math.ceil(categoryArticles.length / ARTICLES_PER_PAGE));
    if (page > totalPages) {
      return {
        title: 'Page Not Found',
        alternates: { canonical: null },
        robots: { index: false, follow: true },
      };
    }
  }
  const canonical = q ? null : page > 1 ? `${path}?page=${page}` : path;
  const ogImageRaw = category.seo?.ogImage || category.image?.url || '';
  const ogImage = ogImageRaw
    ? ogImageRaw.startsWith('http') ? ogImageRaw : absoluteUrl(ogImageRaw)
    : absoluteUrl('/img/hero.jpg');

  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: !q, follow: true },
    openGraph: {
      title,
      description,
      url: absoluteUrl(page > 1 && !q ? `${path}?page=${page}` : path),
      type: 'website',
      images: [{ url: ogImage, alt: category.image?.alt || category.name }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const rawSearch = await searchParams;
  const q = singleSearchParam(rawSearch.q, 120);
  const page = parsePage(rawSearch.page);
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const path = categoryHref(category.slug);
  const [categoryArticles, categories, allPublished] = await Promise.all([
    getArticlesByCategory(category.slug),
    getCategories(),
    getPublishedArticles(),
  ]);
  const articles = q ? await searchArticles(q, category.slug) : categoryArticles;
  const totalPages = Math.max(1, Math.ceil(articles.length / ARTICLES_PER_PAGE));
  if (!q && page > totalPages) notFound();
  const currentPage = Math.min(page, totalPages);
  const pageArticles = articles.slice((currentPage - 1) * ARTICLES_PER_PAGE, currentPage * ARTICLES_PER_PAGE);
  const totalArticles = allPublished.length;
  const leadArticle = categoryArticles[0] ?? null;
  const headerImageUrl = category.image?.url || leadArticle?.image?.url || '';
  const headerImageAlt = category.image?.alt || leadArticle?.image?.alt || category.name;

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
      { '@type': 'ListItem', position: 2, name: 'Knowledge Library', item: absoluteUrl('/blog') },
      { '@type': 'ListItem', position: 3, name: category.name, item: absoluteUrl(path) },
    ],
  };

  return (
    <div className="knowledge-page knowledge-category-page blog-page container">
      <JsonLd data={breadcrumbJsonLd} />

      <nav className="knowledge-breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li><Link href="/">Home</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link href="/blog">Knowledge Library</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{category.name}</li>
        </ol>
      </nav>

      <header className="knowledge-category-header">
        <div className="knowledge-category-copy">
          <span className="knowledge-eyebrow">KNOWLEDGE LIBRARY · CATEGORY</span>
          <h1 className="knowledge-hero-title">{category.name}</h1>
          <p className="knowledge-hero-lead">
            {category.description ||
              `Evidence-reviewed ${category.name.toLowerCase()} guides from the Tumanza Natural Products Knowledge Library. Each guide lists its sources and review date.`}
          </p>
          <p className="knowledge-hero-stats">
            {category.articleCount} {category.articleCount === 1 ? 'guide' : 'guides'}
          </p>
        </div>
        {headerImageUrl && (
          <Link
            href={leadArticle ? `/blog/${leadArticle.slug}` : path}
            className="knowledge-category-feature"
            aria-label={leadArticle ? `Read ${leadArticle.h1 || leadArticle.title}` : category.name}
          >
            <div className="knowledge-category-feature-media">
              <Image
                src={headerImageUrl}
                alt={headerImageAlt}
                fill
                sizes="(max-width: 900px) 100vw, 260px"
                className="knowledge-category-feature-img"
              />
            </div>
            {leadArticle && (
              <span className="knowledge-category-feature-caption">
                {leadArticle.h1 || leadArticle.title}
              </span>
            )}
          </Link>
        )}
      </header>

      <section className="knowledge-discovery" aria-label="Search and browse by category">
        <KnowledgeSearch
          q={q}
          category={category.slug}
          clearHref={q ? path : undefined}
        />
        <CategoryNav
          categories={categories}
          activeCategory={category.slug}
          totalArticles={totalArticles}
        />
      </section>

      <section className="knowledge-listing" aria-labelledby="knowledge-category-guides-heading">
        <div className="knowledge-section-head">
          <h2 id="knowledge-category-guides-heading" className="knowledge-section-title">
            {q ? `Search results in ${category.name}` : `${category.name} guides`}
          </h2>
          <p className="knowledge-section-kicker" role="status" aria-live="polite">
            {articles.length} {articles.length === 1 ? 'guide' : 'guides'}
            {totalPages > 1 ? ` · Page ${currentPage} of ${totalPages}` : ''}
          </p>
        </div>

        {pageArticles.length > 0 ? (
          <div className="knowledge-grid">
            {pageArticles.map((article, index) => (
              <ArticleCard key={article.slug} article={article} priority={index === 0 && currentPage === 1} />
            ))}
          </div>
        ) : (
          <div className="knowledge-empty" role="status">
            <h3>{category.articleCount === 0 && !q ? 'No published guides yet' : 'No matching guides'}</h3>
            <p>
              {category.articleCount === 0 && !q
                ? 'This topic does not have published guides yet. Explore the rest of the library below.'
                : `Try another search term, or browse all ${category.name.toLowerCase()} guides.`}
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
          category={category.slug}
          basePath={path}
        />
      </section>

      <div className="knowledge-category-footer">
        <Link href="/blog" className="article-back knowledge-article-back">
          ← Back to all guides
        </Link>
      </div>
    </div>
  );
}
