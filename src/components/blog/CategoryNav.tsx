import Link from 'next/link';
import { categoryHref, type KnowledgeCategory } from '@/lib/articles';

interface Props {
  categories: KnowledgeCategory[];
  activeCategory?: string;
  totalArticles: number;
}

export default function CategoryNav({ categories, activeCategory = '', totalArticles }: Props) {
  return (
    <nav className="knowledge-categories" aria-label="Knowledge categories">
      <ul className="knowledge-category-list">
        <li>
          <Link
            href="/blog"
            className={`knowledge-category-chip ${!activeCategory ? 'is-active' : ''}`}
            aria-current={!activeCategory ? 'page' : undefined}
          >
            All guides <span className="knowledge-count">{totalArticles}</span>
          </Link>
        </li>
        {categories.map((category) => {
          const isActive = activeCategory === category.slug;
          return (
            <li key={category.slug}>
              <Link
                href={categoryHref(category.slug)}
                className={`knowledge-category-chip ${isActive ? 'is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                {category.name} <span className="knowledge-count">{category.articleCount}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
