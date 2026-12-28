import { ARTICLE_HEALTH_DISCLAIMER } from '@/models/Article';

export default function ArticleDisclaimer({ reviewedAt }: { reviewedAt?: string }) {
  return (
    <aside className="knowledge-disclaimer" aria-label="Health information disclaimer">
      <p className="knowledge-disclaimer-label">Editorial &amp; health information</p>
      <p>{ARTICLE_HEALTH_DISCLAIMER}</p>
      {reviewedAt && (
        <p className="knowledge-disclaimer-date">
          Sources last reviewed <time dateTime={reviewedAt}>{reviewedAt}</time>. Evidence labels distinguish
          traditional use, laboratory, animal and human clinical research.
        </p>
      )}
    </aside>
  );
}
