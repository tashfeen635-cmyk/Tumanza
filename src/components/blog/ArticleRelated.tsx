import Image from 'next/image';
import Link from 'next/link';
import { formatArticleDate, type KnowledgeArticle } from '@/lib/articles';

export interface RelatedProductCard {
  productId: string;
  label: string;
  name: string;
  href: string;
  image: string;
}

interface Props {
  articles: KnowledgeArticle[];
  products?: RelatedProductCard[];
}

export default function ArticleRelated({ articles, products = [] }: Props) {
  const hasArticles = articles.length > 0;
  const hasProducts = products.length > 0;
  if (!hasArticles && !hasProducts) return null;

  return (
    <div className="knowledge-related">
      {hasProducts && (
        <section className="knowledge-related-section" aria-labelledby="knowledge-related-products-heading">
          <div className="knowledge-section-head">
            <h2 id="knowledge-related-products-heading" className="knowledge-section-title">
              Related Tumanza products
            </h2>
            <p className="knowledge-section-kicker">From the collection</p>
          </div>
          <div className="knowledge-related-products">
            {products.map((product) => (
              <Link key={product.productId} href={product.href} className="knowledge-product-card">
                <div className="knowledge-product-media">
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    sizes="(max-width: 640px) 100vw, 220px"
                    className="knowledge-product-img"
                  />
                </div>
                <span className="knowledge-product-name">{product.label || product.name}</span>
                <span className="article-read-more">
                  View product <span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {hasArticles && (
        <section className="knowledge-related-section" aria-labelledby="knowledge-related-articles-heading">
          <div className="knowledge-section-head">
            <h2 id="knowledge-related-articles-heading" className="knowledge-section-title">
              Continue reading
            </h2>
            <p className="knowledge-section-kicker">Knowledge Library</p>
          </div>
          <div className="knowledge-related-grid">
            {articles.map((item) => (
              <Link key={item.slug} href={`/blog/${item.slug}`} className="knowledge-related-card">
                <span className="article-category">{item.category}</span>
                <h3>{item.h1 || item.title}</h3>
                <p>{item.excerpt}</p>
                <div className="article-meta knowledge-related-meta">
                  <time dateTime={item.publishedAt}>{formatArticleDate(item.publishedAt)}</time>
                  <span aria-hidden="true">·</span>
                  <span>{item.readingTime} read</span>
                </div>
                <span className="article-read-more">
                  Read guide <span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
