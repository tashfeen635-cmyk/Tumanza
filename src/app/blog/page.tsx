import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { articles } from '@/lib/blog';

export default function BlogHubPage() {
  return (
    <div className="blog-page container">
      <div className="blog-hero">
        <span className="blog-eyebrow">TUMANZA JOURNAL</span>
        <h1 className="section-title">Natural wellness, explained.</h1>
        <p>
          Practical guides to Himalayan herbs, organic nutrition, and sustainable living —
          written for real families, not trends.
        </p>
      </div>

      <div className="blog-grid">
        {articles.map((article, index) => (
          <article key={article.slug} className="article-card">
            <Link href={`/blog/${article.slug}`} className="article-link">
              <div className="article-image-wrap">
                <Image
                  src={article.image}
                  alt={article.title}
                  width={400}
                  height={200}
                  className="article-img"
                  priority={index === 0}
                />
              </div>
              <div className="article-content">
                <span className="article-category">{article.category}</span>
                <h2 className="article-title">{article.title}</h2>
                <p className="article-excerpt">{article.excerpt}</p>
                <div className="article-meta">
                  <time dateTime={article.publishedAt}>{article.publishedAt}</time>
                  <span aria-hidden="true">·</span>
                  <span>{article.readingTime} read</span>
                </div>
                <span className="article-read-more">Read article →</span>
              </div>
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
