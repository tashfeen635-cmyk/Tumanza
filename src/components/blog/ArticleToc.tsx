'use client';

import { useEffect, useState } from 'react';

export interface TocEntry {
  id: string;
  label: string;
  kind?: 'section' | 'quick-answer' | 'sources' | 'faq' | 'products';
}

export default function ArticleToc({ entries }: { entries: TocEntry[] }) {
  const [activeId, setActiveId] = useState(entries[0]?.id ?? '');

  useEffect(() => {
    if (!entries.length || typeof IntersectionObserver === 'undefined') return;
    const elements = entries
      .map((entry) => document.getElementById(entry.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (observed) => {
        const visible = observed
          .filter((item) => item.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: '-110px 0px -65% 0px', threshold: 0 }
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [entries]);

  if (entries.length < 2) return null;

  return (
    <nav className="knowledge-toc" aria-label="On this page">
      <p className="knowledge-toc-label">
        <span className="knowledge-toc-rule" aria-hidden="true" />
        On this page
      </p>
      <ol className="knowledge-toc-list">
        {(() => {
          let sectionNumber = 0;
          return entries.map((entry) => {
            const isSection = !entry.kind || entry.kind === 'section';
            const label = isSection ? String(++sectionNumber).padStart(2, '0') : '•';
            return (
              <li key={entry.id}>
                <a
                  href={`#${entry.id}`}
                  className={activeId === entry.id ? 'is-active' : ''}
                  aria-current={activeId === entry.id ? 'location' : undefined}
                >
                  <span className="knowledge-toc-num" aria-hidden="true">
                    {label}
                  </span>
                  <span>{entry.label}</span>
                </a>
              </li>
            );
          });
        })()}
      </ol>
    </nav>
  );
}
