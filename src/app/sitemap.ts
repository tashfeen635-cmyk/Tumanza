import type { MetadataRoute } from 'next';
import { getAllProducts } from '@/lib/products';
import { productSlug, resolveProductImage } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';
import { categoryHref, safeCanonicalPath } from '@/lib/article-urls';
import { getKnowledgeCategories, getPublishedArticleViews } from '@/lib/article-view';

export const dynamic = 'force-dynamic';

/** Latest valid modification date from a list of ISO date strings, or null when unknown. */
function latestDate(dates: Array<string | null | undefined>): Date | null {
  let maxMs = -Infinity;
  for (const value of dates) {
    if (!value) continue;
    const ms = Date.parse(value);
    if (!Number.isNaN(ms) && ms > maxMs) maxMs = ms;
  }
  return maxMs === -Infinity ? null : new Date(maxMs);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Only Published articles and categories with published content are listed.
  const [publishedArticles, knowledgeCategories] = await Promise.all([
    getPublishedArticleViews(),
    getKnowledgeCategories(),
  ]);

  let products: Awaited<ReturnType<typeof getAllProducts>> = [];
  try {
    products = await getAllProducts();
  } catch (err) {
    console.error('Sitemap product fetch failed:', err);
  }

  // Use real modification dates only. Omit lastmod where no reliable date exists
  // (Google ignores lastmod values that change on every fetch).
  const blogLastModified = latestDate(publishedArticles.map((a) => a.updatedAt || a.publishedAt));
  const catalogLastModified = latestDate(products.map((p) => p.updatedAt));

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl('/'),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: absoluteUrl('/products'),
      ...(catalogLastModified ? { lastModified: catalogLastModified } : {}),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: absoluteUrl('/about'),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: absoluteUrl('/contact'),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: absoluteUrl('/blog'),
      ...(blogLastModified ? { lastModified: blogLastModified } : {}),
      changeFrequency: 'weekly',
      priority: 0.6,
    },
  ];

  const blogRoutes: MetadataRoute.Sitemap = publishedArticles
    // Articles marked noindex in SEO settings are also excluded from the XML sitemap.
    .filter((article) => !article.seo.robots.startsWith('noindex'))
    .map((article) => {
      const path = safeCanonicalPath(article.seo.canonical, `/blog/${article.slug}`);
      const modified = article.updatedAt || article.publishedAt;
      const lastModified = modified && !Number.isNaN(Date.parse(modified)) ? new Date(modified) : null;
      return {
        url: absoluteUrl(path),
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: 'monthly',
        priority: 0.5,
        ...(article.image?.url
          ? { images: [article.image.url.startsWith('http') ? article.image.url : absoluteUrl(article.image.url)] }
          : {}),
      };
    });

  const categoryRoutes: MetadataRoute.Sitemap = knowledgeCategories.map((category) => {
    const categoryLastModified = latestDate(
      publishedArticles
        .filter((article) => article.categorySlug === category.slug)
        .map((article) => article.updatedAt || article.publishedAt)
    );
    return {
      url: absoluteUrl(categoryHref(category.slug)),
      ...(categoryLastModified ? { lastModified: categoryLastModified } : {}),
      changeFrequency: 'weekly',
      priority: 0.55,
    };
  });

  const productRoutes: MetadataRoute.Sitemap = products.map((p) => {
    const mainImg = resolveProductImage(p);
    const extraImgs = Array.isArray(p.images) ? p.images : [];
    const rawImgs = Array.from(new Set([mainImg, ...extraImgs].filter(Boolean)));
    const images = rawImgs.map((img) => (img.startsWith('http') ? img : absoluteUrl(img)));
    const productLastModified = p.updatedAt && !Number.isNaN(Date.parse(p.updatedAt)) ? new Date(p.updatedAt) : null;

    return {
      url: absoluteUrl(`/product/${productSlug(p)}`),
      ...(productLastModified ? { lastModified: productLastModified } : {}),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
      images,
    };
  });

  return [...staticRoutes, ...categoryRoutes, ...blogRoutes, ...productRoutes];
}
