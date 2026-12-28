import type { Metadata } from 'next';
import { absoluteUrl } from '@/lib/site';
import { BRAND } from '@/lib/site';
import { safeCanonicalPath } from '@/lib/article-urls';

function toAbsoluteUrl(pathOrUrl: string): string {
  return /^https?:\/\//i.test(pathOrUrl) ? pathOrUrl : absoluteUrl(pathOrUrl);
}

export function buildArticleMetadata(
  article: {
    slug: string;
    title: string;
    h1: string;
    description: string;
    excerpt: string;
    keywords: string[];
    author: string;
    publishedAt: string;
    updatedAt: string;
    image: { url: string; alt: string };
    seo: {
      metaTitle: string;
      metaDescription: string;
      canonical: string;
      ogImage: string;
      keywords: string[];
      robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
    };
  },
  options: { preview?: boolean } = {}
): Metadata {
  if (options.preview) {
    return {
      title: `Preview: ${article.h1 || article.title}`,
      robots: { index: false, follow: false },
      alternates: { canonical: null },
    };
  }

  const path = safeCanonicalPath(article.seo.canonical, `/blog/${article.slug}`);
  const title = article.seo.metaTitle || article.title;
  const description = article.seo.metaDescription || article.description || article.excerpt;
  const keywords = article.seo.keywords.length ? article.seo.keywords : article.keywords;
  const imageUrl = article.seo.ogImage || article.image.url;
  const [robotsIndex, robotsFollow] = article.seo.robots.split(', ');

  return {
    title,
    description,
    keywords,
    alternates: { canonical: path },
    robots: {
      index: robotsIndex !== 'noindex',
      follow: robotsFollow !== 'nofollow',
    },
    openGraph: {
      title,
      description,
      url: toAbsoluteUrl(path),
      type: 'article',
      publishedTime: article.publishedAt || undefined,
      modifiedTime: article.updatedAt || undefined,
      authors: [article.author],
      tags: keywords,
      images: [{ url: toAbsoluteUrl(imageUrl), alt: article.image.alt || article.h1 }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [toAbsoluteUrl(imageUrl)],
    },
  };
}

export function buildArticleJsonLd(article: {
  slug: string;
  title: string;
  h1: string;
  description: string;
  excerpt: string;
  category: string;
  categorySlug: string;
  publishedAt: string;
  updatedAt: string;
  author: string;
  authorProfile?: { name: string; credentials: string[]; verified: boolean; biography: string } | null;
  image: { url: string; alt: string };
  keywords: string[];
  references: {
    title: string;
    authors: string[];
    publication: string;
    publicationDate: string;
    doi: string;
    url: string;
    verificationStatus?: string;
  }[];
  faqs: { question: string; answer: string }[];
  seo: { canonical: string };
}) {
  const path = safeCanonicalPath(article.seo.canonical, `/blog/${article.slug}`);
  const canonical = toAbsoluteUrl(path);
  // Person attribution requires explicit verification AND a visible biography on the page.
  const verifiedAuthor =
    article.authorProfile?.verified && article.authorProfile.name && article.authorProfile.biography
      ? {
          '@type': 'Person',
          name: article.authorProfile.name,
          ...(article.authorProfile.credentials.length
            ? { jobTitle: article.authorProfile.credentials.join(', ') }
            : {}),
          description: article.authorProfile.biography,
        }
      : { '@type': 'Organization', name: article.author || BRAND.name };

  const verifiedCitations = article.references
    .filter((ref) => ref.verificationStatus === 'Verified')
    .map((ref) => ({
      '@type': 'CreativeWork',
      name: ref.title,
      url: ref.url,
      ...(ref.publication ? { publisher: { '@type': 'Organization', name: ref.publication } } : {}),
    }));

  const blogPosting = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.h1 || article.title,
    description: article.description || article.excerpt,
    image: toAbsoluteUrl(article.image.url),
    url: canonical,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    author: verifiedAuthor,
    // Root layout emits the single Organization entity with this @id.
    publisher: { '@id': absoluteUrl('/#organization') },
    datePublished: article.publishedAt || undefined,
    dateModified: article.updatedAt || undefined,
    inLanguage: 'en',
    keywords: article.keywords.join(', '),
    articleSection: article.category,
    // Only verified references become structured citations; omit when none exist.
    ...(verifiedCitations.length ? { citation: verifiedCitations } : {}),
  };

  const faqPage = article.faqs.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        url: canonical,
        mainEntity: article.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer },
        })),
      }
    : null;

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
      { '@type': 'ListItem', position: 2, name: 'Knowledge Library', item: absoluteUrl('/blog') },
      ...(article.category && article.categorySlug
        ? [{ '@type': 'ListItem', position: 3, name: article.category, item: absoluteUrl(`/blog/category/${article.categorySlug}`) }]
        : []),
      {
        '@type': 'ListItem',
        position: article.category && article.categorySlug ? 4 : 3,
        name: article.h1 || article.title,
        item: canonical,
      },
    ],
  };

  return [blogPosting, ...(faqPage ? [faqPage] : []), breadcrumb];
}
