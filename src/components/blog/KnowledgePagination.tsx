import Link from 'next/link';
import { buildBlogHref, categoryHref } from '@/lib/articles';

interface Props {
  currentPage: number;
  totalPages: number;
  q: string;
  category: string;
  /** Optional category base URL, e.g. /blog/category/teas, so pagination stays on clean URLs. */
  basePath?: string;
}

export default function KnowledgePagination({ currentPage, totalPages, q, category, basePath }: Props) {
  if (totalPages <= 1) return null;

  const href = (page: number) => {
    if (basePath) {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (page > 1) params.set('page', String(page));
      const query = params.toString();
      return query ? `${basePath}?${query}` : basePath;
    }
    if (category && !q) return page > 1 ? `${categoryHref(category)}?page=${page}` : categoryHref(category);
    return buildBlogHref({ q, category, page });
  };
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <nav className="knowledge-pagination" aria-label="Pagination">
      {currentPage > 1 ? (
        <Link href={href(currentPage - 1)} rel="prev" className="knowledge-page-link">
          ← Previous
        </Link>
      ) : (
        <span className="knowledge-page-link is-disabled" aria-hidden="true">
          ← Previous
        </span>
      )}
      <ul className="knowledge-page-list">
        {pages.map((page) => (
          <li key={page}>
            <Link
              href={href(page)}
              className={`knowledge-page-link ${page === currentPage ? 'is-active' : ''}`}
              aria-current={page === currentPage ? 'page' : undefined}
            >
              {page}
            </Link>
          </li>
        ))}
      </ul>
      {currentPage < totalPages ? (
        <Link href={href(currentPage + 1)} rel="next" className="knowledge-page-link">
          Next →
        </Link>
      ) : (
        <span className="knowledge-page-link is-disabled" aria-hidden="true">
          Next →
        </span>
      )}
    </nav>
  );
}
