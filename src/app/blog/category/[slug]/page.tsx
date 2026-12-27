import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ArticleCard from '@/components/blog/ArticleCard';
import CategoryNav from '@/components/blog/CategoryNav';
import KnowledgeSearch from '@/components/blog/KnowledgeSearch';
import JsonLd from '@/components/seo/JsonLd';
import {
  categoryHref,
  getArticlesByCategory,
  getCategories,
  getCategoryBySlug,
  getPublishedArticles,
  searchArticles,
} from '@/lib/articles';
import { absoluteUrl } from '@/lib/site';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return getCategories().map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category) return { title: 'Category Not Found', robots: { index: false, follow: false } };

  const path = categoryHref(category.slug);
  const description = `${category.articleCount} evidence-reviewed ${category.name.toLowerCase()} guide${category.articleCount === 1 ? '' : 's'} in the Tumanza Natural Products Knowledge Library.`;

  return {
    title: `${category.name} Guides`,
    description,
    alternates: { canonical: path },
    robots: { index: true, follow: true },
    openGraph: {
      title: `${category.name} Guides`,
      description,
      url: absoluteUrl(path),
      type: 'website',
      images: [{ url: absoluteUrl('/img/hero.jpg'), alt: 'Tumanza natural products' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${category.name} Guides`,
      description,
      images: [absoluteUrl('/img/hero.jpg')],
    },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const rawQuery = (await searchParams).q;
  const q = (Array.isArray(rawQuery) ? rawQuery[0] : rawQuery)?.trim().slice(0, 120) ?? '';
  const category = getCategoryBySlug(slug);
  if (!category) notFound();

  const path = categoryHref(category.slug);
  const articles = q
    ? searchArticles(q, category.slug)
    : getArticlesByCategory(category.slug);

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
          <li>
            <Link href="/">Home</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href="/blog">Knowledge Library</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{category.name}</li>
        </ol>
      </nav>

      <header className="knowledge-category-header">
        <span className="blog-eyebrow">KNOWLEDGE LIBRARY · CATEGORY</span>
        <h1 className="knowledge-hero-title">{category.name}</h1>
        <p className="knowledge-hero-lead">
          Evidence-reviewed {category.name.toLowerCase()} guides from the Tumanza Natural Products
          Knowledge Library. Each guide lists its sources and review date.
        </p>
        <p className="knowledge-hero-stats">
          {category.articleCount} {category.articleCount === 1 ? 'guide' : 'guides'}
        </p>
      </header>

      <section className="knowledge-discovery" aria-label="Search and browse by category">
        <KnowledgeSearch q={q} category={category.slug} clearHref={path} />
        <CategoryNav
          categories={getCategories()}
          activeCategory={category.slug}
          totalArticles={getPublishedArticles().length}
        />
      </section>

      <section className="knowledge-listing" aria-labelledby="knowledge-category-guides-heading">
        <div className="knowledge-section-head">
          <h2 id="knowledge-category-guides-heading" className="knowledge-section-title">
            {q ? `Search results in ${category.name}` : `${category.name} guides`}
          </h2>
          <p className="knowledge-section-kicker">
            {articles.length} {articles.length === 1 ? 'guide' : 'guides'}
          </p>
        </div>

        {articles.length > 0 ? (
          <div className="knowledge-grid">
            {articles.map((article, index) => (
              <ArticleCard key={article.slug} article={article} priority={index === 0} />
            ))}
          </div>
        ) : (
          <div className="knowledge-empty" role="status">
            <h3>No matching guides</h3>
            <p>Try another search term, or browse all {category.name.toLowerCase()} guides.</p>
            <Link href={path} className="btn btn-primary">
              View all {category.name} guides
            </Link>
          </div>
        )}
      </section>

      <div className="knowledge-category-footer">
        <Link href="/blog" className="article-back">
          ← Back to all guides
        </Link>
      </div>
    </div>
  );
}
