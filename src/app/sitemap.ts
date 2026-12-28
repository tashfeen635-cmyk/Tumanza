import type { MetadataRoute } from 'next';
import { getAllProducts } from '@/lib/products';
import { productSlug, resolveProductImage } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';
import { categoryHref, safeCanonicalPath } from '@/lib/article-urls';
import { getKnowledgeCategories, getPublishedArticleViews } from '@/lib/article-view';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl('/'),
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: absoluteUrl('/products'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: absoluteUrl('/about'),
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: absoluteUrl('/contact'),
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: absoluteUrl('/blog'),
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.6,
    },
  ];

  // Only Published articles and categories with published content are listed.
  const [publishedArticles, knowledgeCategories] = await Promise.all([
    getPublishedArticleViews(),
    getKnowledgeCategories(),
  ]);

  const blogRoutes: MetadataRoute.Sitemap = publishedArticles
    // Articles marked noindex in SEO settings are also excluded from the XML sitemap.
    .filter((article) => !article.seo.robots.startsWith('noindex'))
    .map((article) => {
      const path = safeCanonicalPath(article.seo.canonical, `/blog/${article.slug}`);
      const modified = article.updatedAt || article.publishedAt;
      return {
        url: absoluteUrl(path),
        lastModified: modified && !Number.isNaN(Date.parse(modified)) ? new Date(modified) : now,
        changeFrequency: 'monthly',
        priority: 0.5,
        ...(article.image?.url
          ? { images: [article.image.url.startsWith('http') ? article.image.url : absoluteUrl(article.image.url)] }
          : {}),
      };
    });

  const categoryRoutes: MetadataRoute.Sitemap = knowledgeCategories.map((category) => ({
    url: absoluteUrl(categoryHref(category.slug)),
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.55,
  }));

  let productRoutes: MetadataRoute.Sitemap = [];
  try {
    const products = await getAllProducts();
    productRoutes = products.map((p) => {
      const mainImg = resolveProductImage(p);
      const extraImgs = Array.isArray(p.images) ? p.images : [];
      const rawImgs = Array.from(new Set([mainImg, ...extraImgs].filter(Boolean)));
      const images = rawImgs.map((img) => (img.startsWith('http') ? img : absoluteUrl(img)));

      return {
        url: absoluteUrl(`/product/${productSlug(p)}`),
        lastModified: now,
        changeFrequency: 'weekly' as const,
        priority: 0.8,
        images,
      };
    });
  } catch (err) {
    console.error('Sitemap product fetch failed:', err);
  }

  return [...staticRoutes, ...categoryRoutes, ...blogRoutes, ...productRoutes];
}
