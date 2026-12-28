import Link from 'next/link';

interface Props {
  q: string;
  /** Category slug kept as a hidden field so search stays scoped on category pages. */
  category?: string;
  /** Shown only when a query is active; lets the page decide what "clear" means. */
  clearHref?: string;
}

/** Server-rendered GET form: works without client JavaScript. */
export default function KnowledgeSearch({ q, category = '', clearHref }: Props) {
  return (
    <div className="knowledge-controls">
      <form action="/blog" method="get" role="search" className="knowledge-search-form">
        <label htmlFor="knowledge-search-input" className="knowledge-search-label">
          Search the Knowledge Library
        </label>
        <div className="knowledge-search-row">
          <svg
            className="knowledge-search-icon"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            id="knowledge-search-input"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Search guides, ingredients or topics"
            autoComplete="off"
            maxLength={120}
            className="knowledge-search-input"
          />
          {category && <input type="hidden" name="category" value={category} />}
          <button type="submit" className="knowledge-search-submit">
            Search
          </button>
        </div>
      </form>
      {q.trim() && clearHref && (
        <Link href={clearHref} className="knowledge-clear-link">
          Clear search
        </Link>
      )}
    </div>
  );
}
