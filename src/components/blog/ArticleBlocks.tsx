import Image from 'next/image';
import Link from 'next/link';
import type { ArticleBlockView, ArticleImageView } from '@/lib/article-view-types';

export function ArticleFigure({ image, priority = false }: { image: ArticleImageView; priority?: boolean }) {
  const hasDimensions = Boolean(image.width && image.height && image.width > 0 && image.height > 0);
  const hasAttribution = Boolean(image.source || image.licence);

  return (
    <figure className="knowledge-figure">
      <div className="knowledge-figure-media">
        {hasDimensions ? (
          <Image
            src={image.url}
            alt={image.alt}
            width={image.width as number}
            height={image.height as number}
            className="knowledge-figure-img"
            sizes="(max-width: 900px) 100vw, 720px"
            priority={priority}
          />
        ) : (
          <Image
            src={image.url}
            alt={image.alt}
            fill
            className="knowledge-figure-img"
            sizes="(max-width: 900px) 100vw, 720px"
            priority={priority}
          />
        )}
      </div>
      {(image.caption || hasAttribution) && (
        <figcaption className="knowledge-figure-caption">
          {image.caption && <span>{image.caption}</span>}
          {hasAttribution && (
            <span className="knowledge-figure-attribution">
              {[image.source && `Source: ${image.source}`, image.licence && `Licence: ${image.licence}`]
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}

export default function ArticleBlocks({ blocks }: { blocks: ArticleBlockView[] }) {
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'paragraph':
            return block.text ? <p key={index}>{block.text}</p> : null;
          case 'bullets':
            return block.items?.length ? (
              <ul key={index}>
                {block.items.map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            ) : null;
          case 'orderedList':
            return block.items?.length ? (
              <ol key={index}>
                {block.items.map((item, i) => <li key={i}>{item}</li>)}
              </ol>
            ) : null;
          case 'table': {
            const headers = block.headers ?? [];
            const rows = block.rows ?? [];
            if (!headers.length && !rows.length) return null;
            return (
              <div className="knowledge-table-wrap" key={index}>
                <table className="knowledge-table">
                  {block.caption && <caption>{block.caption}</caption>}
                  {headers.length > 0 && (
                    <thead>
                      <tr>
                        {headers.map((header, i) => <th key={i} scope="col">{header}</th>)}
                      </tr>
                    </thead>
                  )}
                  <tbody>
                    {rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, c) => (
                          c === 0 && headers.length > 0
                            ? <th key={c} scope="row">{cell}</th>
                            : <td key={c}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          case 'callout':
            return block.text ? (
              <aside
                key={index}
                className={`knowledge-callout knowledge-callout-${block.tone ?? 'note'}`}
                aria-label={block.title || 'Editorial note'}
              >
                {block.title && <p className="knowledge-callout-title">{block.title}</p>}
                <p>{block.text}</p>
              </aside>
            ) : null;
          case 'image':
            return block.image?.url ? <ArticleFigure key={index} image={block.image} /> : null;
          case 'productLink':
            return block.productHref && block.productName ? (
              <div key={index} className="knowledge-inline-product">
                <Link href={block.productHref} className="knowledge-inline-product-link">
                  {block.label || block.productName}
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            ) : null;
          default:
            return null;
        }
      })}
    </>
  );
}
