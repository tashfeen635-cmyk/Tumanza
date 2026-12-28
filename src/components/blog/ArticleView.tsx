import Image from 'next/image';
import Link from 'next/link';
import ArticleBlocks, { ArticleFigure } from '@/components/blog/ArticleBlocks';
import ArticleDisclaimer from '@/components/blog/ArticleDisclaimer';
import ArticleRelated, { type RelatedProductCard } from '@/components/blog/ArticleRelated';
import ArticleToc, { type TocEntry } from '@/components/blog/ArticleToc';
import { categoryHref, formatArticleDate } from '@/lib/article-urls';
import { EVIDENCE_LIMITATIONS, evidenceLabelClass } from '@/lib/evidence';
import type { ArticleSectionView, ArticleView } from '@/lib/article-view-types';
import type { EvidenceLevel } from '@/lib/article-validation';

interface Props {
  article: ArticleView;
  relatedArticles?: ArticleView[];
  relatedProducts?: RelatedProductCard[];
  preview?: boolean;
  showBreadcrumb?: boolean;
}

function SectionHeading({ heading, level }: { heading: string; level?: EvidenceLevel | null }) {
  return (
    <div className="knowledge-section-heading-row">
      <h2>{heading}</h2>
      {level && (
        <div className={`knowledge-evidence-badge ${evidenceLabelClass(level)}`}>
          <span className="knowledge-evidence-name">{level}</span>
          <span className="knowledge-evidence-limit">{EVIDENCE_LIMITATIONS[level]}</span>
        </div>
      )}
    </div>
  );
}

function SectionContent({ section }: { section: ArticleSectionView }) {
  return (
    <>
      <ArticleBlocks blocks={section.content} />
      {section.images.map((image, index) => <ArticleFigure key={`img-${index}`} image={image} />)}
      {section.tables.map((table, index) =>
        table.headers.length || table.rows.length ? (
          <div className="knowledge-table-wrap" key={`table-${index}`}>
            <table className="knowledge-table">
              {table.caption && <caption>{table.caption}</caption>}
              {table.headers.length > 0 && (
                <thead>
                  <tr>{table.headers.map((header, i) => <th key={i} scope="col">{header}</th>)}</tr>
                </thead>
              )}
              <tbody>
                {table.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) =>
                      c === 0 && table.headers.length > 0
                        ? <th key={c} scope="row">{cell}</th>
                        : <td key={c}>{cell}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null
      )}
      {section.callouts.map((callout, index) =>
        callout.text ? (
          <aside
            key={`callout-${index}`}
            className={`knowledge-callout knowledge-callout-${callout.tone}`}
            aria-label={callout.title || 'Editorial note'}
          >
            {callout.title && <p className="knowledge-callout-title">{callout.title}</p>}
            <p>{callout.text}</p>
          </aside>
        ) : null
      )}
    </>
  );
}

function FaqList({ faqs }: { faqs: { question: string; answer: string }[] }) {
  return (
    <div className="faq-accordion knowledge-faq-list">
      {faqs.map((faq, index) => (
        <details key={`${faq.question}-${index}`} className="faq-item">
          <summary>{faq.question}</summary>
          <p>{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}

function ReferencesList({ article }: { article: ArticleView }) {
  return (
    <>
      <p className="knowledge-sources-intro">
        We prioritise peer-reviewed studies, regulator guidance and official research databases.
        External links open in a new tab. Evidence labels on this page distinguish traditional use,
        laboratory, animal and human clinical research.
      </p>
      <ol className="article-source-list knowledge-source-list">
        {article.references.map((ref, index) => {
          const publisherLine = [ref.publication || ref.publisher, ref.publicationDate].filter(Boolean).join(' · ');
          return (
            <li key={`${ref.url}-${index}`}>
              <a href={ref.url} target="_blank" rel="noopener noreferrer">
                {ref.title}
              </a>
              {ref.evidenceClassification && ref.verificationStatus === 'Verified' && (
                <span className="knowledge-source-class">{ref.evidenceClassification}</span>
              )}
              {publisherLine && <span className="source-publisher">{publisherLine}</span>}
              {ref.authors.length > 0 && (
                <span className="source-publisher">{ref.authors.join(', ')}</span>
              )}
              {ref.doi && <span className="source-publisher">DOI: {ref.doi}</span>}
              {ref.note && <span className="source-note">{ref.note}</span>}
            </li>
          );
        })}
      </ol>
    </>
  );
}

function RelatedProductsGrid({ products }: { products: RelatedProductCard[] }) {
  return (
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
          <span className="article-read-more">View product →</span>
        </Link>
      ))}
    </div>
  );
}

function sectionHasBody(section: ArticleSectionView): boolean {
  return Boolean(
    section.content.length ||
    section.images.length ||
    section.tables.length ||
    section.callouts.length
  );
}

export default function ArticleViewComponent({
  article,
  relatedArticles = [],
  relatedProducts = [],
  preview = false,
  showBreadcrumb = true,
}: Props) {
  const reviewDate = article.lastReviewedAt || article.evidenceReviewedAt;
  const hasFaqData = article.faqs.length > 0;
  const hasRefData = article.references.length > 0 || article.source === 'legacy';
  const hasProductData = relatedProducts.length > 0;

  const hasSectionContent = (section: ArticleSectionView): boolean => {
    if (!section.heading) return false;
    if (sectionHasBody(section)) return true;
    if (section.type === 'faq') return hasFaqData;
    if (section.type === 'references') return hasRefData;
    if (section.type === 'related-products') return hasProductData;
    return false;
  };

  const quickSection = article.sections.find(
    (section) => section.type === 'quick-answer' && sectionHasBody(section)
  );
  const hasQuickAnswer = Boolean(quickSection) || article.keyTakeaways.length > 0;

  // Keep canonical landmark anchors (#sources, #faq, #related-products) on the first positioned
  // special section of each kind, and guarantee every DOM id is unique.
  const reservedIds = new Set(['quick-answer']);
  const usedLandmarks = new Set<string>();
  const landmarkByType: Record<string, string> = {
    references: 'sources',
    faq: 'faq',
    'related-products': 'related-products',
  };
  const positionedSections = article.sections
    .filter((section) => section.type !== 'quick-answer' && hasSectionContent(section))
    .map((section) => {
      const landmark = landmarkByType[section.type];
      const base = section.sectionId || section.slug || section.type || 'section';
      const candidates = landmark && !usedLandmarks.has(landmark) ? [landmark, base] : [base];
      let anchor = candidates.find((candidate) => !reservedIds.has(candidate)) || '';
      if (!anchor) {
        let suffix = 2;
        while (reservedIds.has(`${base}-${suffix}`)) suffix += 1;
        anchor = `${base}-${suffix}`;
      }
      if (landmark && anchor === landmark) usedLandmarks.add(landmark);
      reservedIds.add(anchor);
      return { section, anchor };
    });

  const positionedTypes = new Set(
    positionedSections
      .filter(({ section }) => ['faq', 'references', 'related-products'].includes(section.type))
      .map(({ section }) => section.type)
  );

  const showStandaloneSources = !positionedTypes.has('references') && hasRefData;
  const showStandaloneFaq = !positionedTypes.has('faq') && hasFaqData;
  const showStandaloneProducts = !positionedTypes.has('related-products') && hasProductData;

  const tocEntries: TocEntry[] = [
    ...(hasQuickAnswer
      ? [{ id: 'quick-answer', label: quickSection?.heading || 'Quick Answers', kind: 'quick-answer' as const }]
      : []),
    ...positionedSections.map(({ section, anchor }) => ({
      id: anchor,
      label: section.heading,
      kind: 'section' as const,
    })),
    ...(showStandaloneSources
      ? [{ id: 'sources', label: 'Evidence & Sources', kind: 'sources' as const }]
      : []),
    ...(showStandaloneFaq
      ? [{ id: 'faq', label: 'Frequently Asked Questions', kind: 'faq' as const }]
      : []),
    ...(showStandaloneProducts
      ? [{ id: 'related-products', label: 'Related Tumanza Products', kind: 'products' as const }]
      : []),
  ];

  const authorLabel = article.authorProfile?.verified && article.authorProfile.name
    ? article.authorProfile.name
    : article.author;
  const reviewerLabel = article.reviewerProfile?.name || '';
  const authorBio = article.authorProfile?.biography?.trim() || '';
  const reviewerBio = article.reviewerProfile?.biography?.trim() || '';

  return (
    <div className={`knowledge-article ${preview ? 'is-preview' : ''}`}>
      {preview && (
        <div className="knowledge-preview-banner" role="status">
          <strong>Private draft preview</strong> — Not published, not indexed, and excluded from search,
          categories and the sitemap.
        </div>
      )}

      <div className="knowledge-article-shell container">
        {showBreadcrumb && (
          <nav className="knowledge-breadcrumb knowledge-article-breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li><Link href="/">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href="/blog">Knowledge Library</Link></li>
              {article.category && article.categorySlug && (
                <>
                  <li aria-hidden="true">/</li>
                  <li><Link href={categoryHref(article.categorySlug)}>{article.category}</Link></li>
                </>
              )}
              <li aria-hidden="true">/</li>
              <li aria-current="page">{article.h1 || article.title}</li>
            </ol>
          </nav>
        )}

        {!preview && (
          <Link href="/blog" className="article-back knowledge-article-back">
            ← All guides
          </Link>
        )}

        <header className="knowledge-article-header">
          {article.category && article.categorySlug && (
            <Link href={categoryHref(article.categorySlug)} className="knowledge-article-category">
              {article.category}
            </Link>
          )}
          <h1>{article.h1 || article.title}</h1>
          {article.excerpt && <p className="knowledge-article-lead">{article.excerpt}</p>}
          <div className="knowledge-article-meta">
            <div className="knowledge-article-byline">
              <span className="knowledge-article-byline-label">By</span>
              <span>{authorLabel}</span>
              {article.authorProfile?.verified && article.authorProfile.credentials.length > 0 && (
                <span className="knowledge-credential">{article.authorProfile.credentials.join(', ')}</span>
              )}
            </div>
            {reviewerLabel && (
              <div className="knowledge-article-byline">
                <span className="knowledge-article-byline-label">Reviewed by</span>
                <span>{reviewerLabel}</span>
                {article.reviewerProfile?.verified && article.reviewerProfile.credentials.length > 0 && (
                  <span className="knowledge-credential">{article.reviewerProfile.credentials.join(', ')}</span>
                )}
              </div>
            )}
            <div className="knowledge-article-facts">
              {article.publishedAt && (
                <span>
                  Published <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time>
                </span>
              )}
              {reviewDate && (
                <span>
                  Evidence reviewed <time dateTime={reviewDate}>{formatArticleDate(reviewDate)}</time>
                </span>
              )}
              <span>{article.readingTime} read</span>
            </div>
          </div>
          {(authorBio || reviewerBio) && (
            <div className="knowledge-author-bios">
              {authorBio && (
                <p className="knowledge-author-bio">
                  <strong>{authorLabel}:</strong> {authorBio}
                </p>
              )}
              {reviewerBio && (
                <p className="knowledge-author-bio">
                  <strong>{reviewerLabel || 'Reviewer'}:</strong> {reviewerBio}
                </p>
              )}
            </div>
          )}
        </header>

        {article.image?.url && (
          <figure className="knowledge-article-hero">
            <div className="knowledge-article-hero-media">
              <Image
                src={article.image.url}
                alt={article.image.alt || article.h1 || article.title}
                fill
                sizes="(max-width: 1100px) 100vw, 1040px"
                className="knowledge-article-hero-img"
                priority
              />
            </div>
            {(article.image.caption || article.image.source || article.image.licence) && (
              <figcaption className="knowledge-figure-caption">
                {article.image.caption && <span>{article.image.caption}</span>}
                {(article.image.source || article.image.licence) && (
                  <span className="knowledge-figure-attribution">
                    {[
                      article.image.source && `Source: ${article.image.source}`,
                      article.image.licence && `Licence: ${article.image.licence}`,
                    ].filter(Boolean).join(' · ')}
                  </span>
                )}
              </figcaption>
            )}
          </figure>
        )}

        <div className="knowledge-article-content">
          <ArticleToc entries={tocEntries} />

          <div className="knowledge-article-body">
            {hasQuickAnswer && (
              <section id="quick-answer" className="knowledge-quick-answer" aria-labelledby="quick-answer-heading">
                <p className="knowledge-quick-answer-label">At a glance</p>
                <h2 id="quick-answer-heading">{quickSection ? quickSection.heading : 'Quick Answers'}</h2>
                {quickSection ? (
                  <SectionContent section={quickSection} />
                ) : (
                  <ul>
                    {article.keyTakeaways.map((takeaway, index) => <li key={index}>{takeaway}</li>)}
                  </ul>
                )}
              </section>
            )}

            {positionedSections.map(({ section, anchor }) => {
              if (section.type === 'faq') {
                return (
                  <section key={anchor} id={anchor} className="knowledge-article-faq">
                    <SectionHeading heading={section.heading} level={section.evidenceLevel} />
                    {sectionHasBody(section) && <SectionContent section={section} />}
                    <FaqList faqs={article.faqs} />
                  </section>
                );
              }
              if (section.type === 'references') {
                return (
                  <section key={anchor} id={anchor} className="knowledge-article-sources">
                    <SectionHeading heading={section.heading} level={section.evidenceLevel} />
                    {reviewDate && (
                      <p className="knowledge-reviewed-stamp">
                        Sources last reviewed <time dateTime={reviewDate}>{formatArticleDate(reviewDate)}</time>
                      </p>
                    )}
                    {sectionHasBody(section) && <SectionContent section={section} />}
                    {hasRefData && <ReferencesList article={article} />}
                  </section>
                );
              }
              if (section.type === 'related-products') {
                return (
                  <section key={anchor} id={anchor} className="knowledge-article-products">
                    <SectionHeading heading={section.heading} level={section.evidenceLevel} />
                    {sectionHasBody(section) && <SectionContent section={section} />}
                    {hasProductData && <RelatedProductsGrid products={relatedProducts} />}
                  </section>
                );
              }
              return (
                <section key={anchor} id={anchor} className="knowledge-article-section">
                  <SectionHeading heading={section.heading} level={section.evidenceLevel} />
                  <SectionContent section={section} />
                </section>
              );
            })}

            {showStandaloneSources && (
              <section id="sources" className="knowledge-article-sources">
                <div className="knowledge-section-heading-row">
                  <h2>Evidence &amp; Sources</h2>
                  {reviewDate && (
                    <p className="knowledge-reviewed-stamp">
                      Sources last reviewed <time dateTime={reviewDate}>{formatArticleDate(reviewDate)}</time>
                    </p>
                  )}
                </div>
                <ReferencesList article={article} />
              </section>
            )}

            {showStandaloneFaq && (
              <section id="faq" className="knowledge-article-faq">
                <h2>Frequently Asked Questions</h2>
                <FaqList faqs={article.faqs} />
              </section>
            )}

            {showStandaloneProducts && (
              <section id="related-products" className="knowledge-article-products">
                <h2>Related Tumanza Products</h2>
                <RelatedProductsGrid products={relatedProducts} />
              </section>
            )}

            <ArticleDisclaimer reviewedAt={reviewDate} />
          </div>
        </div>

        <ArticleRelated articles={relatedArticles} />
      </div>
    </div>
  );
}
