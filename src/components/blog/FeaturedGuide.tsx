import Image from 'next/image';
import Link from 'next/link';
import { formatArticleDate, type KnowledgeArticle } from '@/lib/articles';

interface Props {
  article: KnowledgeArticle;
}

export default function FeaturedGuide({ article }: Props) {
  return (
    <section className="knowledge-featured" aria-labelledby="knowledge-featured-heading">
      <div className="knowledge-section-head">
        <h2 id="knowledge-featured-heading" className="knowledge-section-title">
          Featured guide
        </h2>
        <p className="knowledge-section-kicker">Start here</p>
      </div>
      <Link href={`/blog/${article.slug}`} className="knowledge-featured-card">
        <div className="knowledge-featured-media">
          <Image
            src={article.image.url}
            alt={article.image.alt || article.h1 || article.title}
            fill
            sizes="(max-width: 768px) 100vw, 55vw"
            className="knowledge-featured-img"
            priority
          />
          <span className="knowledge-featured-tag">Evidence-reviewed</span>
        </div>
        <div className="knowledge-featured-body">
          {article.category && <span className="article-category">{article.category}</span>}
          <h3 className="knowledge-featured-title">{article.h1 || article.title}</h3>
          <p className="knowledge-featured-excerpt">{article.excerpt}</p>
          <div className="article-meta knowledge-featured-meta">
            <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time>
            <span aria-hidden="true">·</span>
            <span>{article.readingTime} read</span>
            {article.evidenceReviewedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>Evidence reviewed {formatArticleDate(article.evidenceReviewedAt)}</span>
              </>
            )}
          </div>
          <span className="knowledge-featured-cta">
            Read the full guide <span aria-hidden="true">→</span>
          </span>
        </div>
      </Link>
    </section>
  );
}
