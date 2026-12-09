import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { articles } from '@/lib/blog';
import JsonLd from '@/components/seo/JsonLd';
import { absoluteUrl } from '@/lib/site';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  return articles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = articles.find((a) => a.slug === slug);
  if (!article) return { title: 'Not Found' };

  const path = `/blog/${article.slug}`;

  return {
    title: `${article.title} | Tumanza Journal`,
    description: article.description,
    keywords: article.keywords,
    alternates: { canonical: path },
    openGraph: {
      title: article.title,
      description: article.description,
      url: absoluteUrl(path),
      type: 'article',
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [article.author],
      tags: article.keywords,
      images: [{ url: absoluteUrl(article.image), alt: article.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description: article.description,
      images: [absoluteUrl(article.image)],
    },
  };
}

function headingId(heading: string) {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = articles.find((a) => a.slug === slug);
  if (!article) notFound();

  const path = `/blog/${article.slug}`;
  const related = articles
    .filter((item) => item.slug !== article.slug)
    .sort((a, b) => Number(b.category === article.category) - Number(a.category === article.category))
    .slice(0, 2);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.h1,
    description: article.description,
    image: absoluteUrl(article.image),
    url: absoluteUrl(path),
    mainEntityOfPage: { '@type': 'WebPage', '@id': absoluteUrl(path) },
    author: { '@type': 'Organization', name: article.author },
    publisher: {
      '@type': 'Organization',
      name: 'Tumanza',
      logo: { '@type': 'ImageObject', url: absoluteUrl('/img/tumanza-logo.webp') },
    },
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    inLanguage: 'en',
    keywords: article.keywords.join(', '),
    articleSection: article.category,
    about: article.keywords.map((keyword) => ({ '@type': 'Thing', name: keyword })),
    citation: article.sources.map((source) => ({
      '@type': 'CreativeWork',
      name: source.label,
      url: source.url,
      publisher: { '@type': 'Organization', name: source.publisher },
      description: source.note,
    })),
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    url: absoluteUrl(path),
    mainEntity: article.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
      { '@type': 'ListItem', position: 2, name: 'Journal', item: absoluteUrl('/blog') },
      { '@type': 'ListItem', position: 3, name: article.title, item: absoluteUrl(path) },
    ],
  };

  return (
    <article className="article-page container">
      <JsonLd data={[jsonLd, faqJsonLd, breadcrumbJsonLd]} />

      <Link href="/blog" className="article-back">
        ← Back to Journal
      </Link>

      <header className="article-header">
        <span className="article-category">{article.category}</span>
        <h1 className="section-title">{article.h1}</h1>
        <div className="article-meta">
          <span>{article.author}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={article.publishedAt}>{article.publishedAt}</time>
          <span aria-hidden="true">·</span>
          <span>{article.readingTime} read</span>
          <span aria-hidden="true">·</span>
          <span>Evidence reviewed {article.evidenceReviewedAt}</span>
        </div>
      </header>

      <Image
        src={article.image}
        alt={article.title}
        width={800}
        height={400}
        className="article-hero-img"
        priority
      />

      <nav className="article-toc" aria-label="On this page">
        <p className="article-toc-title">On this page</p>
        <ul>
          {article.sections.map((section) => (
            <li key={section.heading}>
              <a href={`#${headingId(section.heading)}`}>{section.heading}</a>
            </li>
          ))}
          <li>
            <a href="#sources">Evidence &amp; Sources</a>
          </li>
          <li>
            <a href="#faq">Frequently Asked Questions</a>
          </li>
        </ul>
      </nav>

      <div className="quick-answer">
        <h2>Quick Answers</h2>
        <ul>
          {article.keyTakeaways.map((takeaway) => (
            <li key={takeaway}>{takeaway}</li>
          ))}
        </ul>
      </div>

      <div className="article-body">
        {article.sections.map((section) => (
          <section key={section.heading} id={headingId(section.heading)}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {section.bullets && section.bullets.length > 0 && (
              <ul>
                {section.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <section id="sources" className="article-sources">
          <h2>Evidence &amp; Sources</h2>
          <p className="source-intro">
            Evidence last reviewed on {article.evidenceReviewedAt}. We prioritize peer-reviewed studies, regulator guidance, and
            official research databases. External links open in a new tab.
          </p>
          <ol className="article-source-list">
            {article.sources.map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.label}
                </a>
                <span className="source-publisher">{source.publisher}</span>
                <span className="source-note">{source.note}</span>
              </li>
            ))}
          </ol>
        </section>

        <section id="faq" className="faq-accordion">
          <h2>Frequently Asked Questions</h2>
          {article.faqs.map((faq) => (
            <details key={faq.question} className="faq-item">
              <summary>{faq.question}</summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </section>
      </div>

      {related.length > 0 && (
        <section className="article-related">
          <h2>Keep reading</h2>
          <div className="article-related-grid">
            {related.map((item) => (
              <Link key={item.slug} href={`/blog/${item.slug}`} className="article-related-card">
                <span className="article-category">{item.category}</span>
                <h3>{item.title}</h3>
                <p>{item.excerpt}</p>
                <span className="article-read-more">Read article →</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
