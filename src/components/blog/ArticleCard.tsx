import Image from 'next/image';
import Link from 'next/link';
import { formatArticleDate, type KnowledgeArticle } from '@/lib/articles';

interface Props {
  article: KnowledgeArticle;
  priority?: boolean;
}

export default function ArticleCard({ article, priority = false }: Props) {
  return (
    <article className="knowledge-card">
      <Link href={`/blog/${article.slug}`} className="knowledge-card-link">
        <div className="knowledge-card-media">
          <Image
            src={article.image.url}
            alt={article.image.alt || article.h1 || article.title}
            fill
            sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
            className="knowledge-card-img"
            priority={priority}
          />
          {article.evidenceReviewedAt && (
            <span className="knowledge-card-badge">Evidence-reviewed</span>
          )}
        </div>
        <div className="knowledge-card-body">
          {article.category && <span className="article-category">{article.category}</span>}
          <h3 className="knowledge-card-title">{article.h1 || article.title}</h3>
          <p className="knowledge-card-excerpt">{article.excerpt}</p>
          <div className="article-meta knowledge-card-meta">
            <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time>
            <span aria-hidden="true">·</span>
            <span>{article.readingTime} read</span>
          </div>
          <span className="article-read-more">
            Read guide <span aria-hidden="true">→</span>
          </span>
        </div>
      </Link>
    </article>
  );
}
