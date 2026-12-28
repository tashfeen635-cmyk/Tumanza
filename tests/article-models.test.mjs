import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import mongoose from 'mongoose';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');

// Resolve the '@/' TypeScript path alias for Node's native type stripping.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const resolved = path.join(srcDir, specifier.slice(2)) + '.ts';
      return nextResolve(pathToFileURL(resolved).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const validation = await import(pathToFileURL(path.join(srcDir, 'lib/article-validation.ts')).href);
const { Article, normalizeArticleInput, containsRawHtml, ARTICLE_HEALTH_DISCLAIMER } = await import(
  pathToFileURL(path.join(srcDir, 'models/Article.ts')).href
);
const { ArticleCategory, normalizeArticleCategoryInput } = await import(
  pathToFileURL(path.join(srcDir, 'models/ArticleCategory.ts')).href
);
const { Contributor, normalizeContributorInput } = await import(
  pathToFileURL(path.join(srcDir, 'models/Contributor.ts')).href
);
const { ArticleRevision, normalizeArticleRevisionInput } = await import(
  pathToFileURL(path.join(srcDir, 'models/ArticleRevision.ts')).href
);

const objectId = new mongoose.Types.ObjectId().toHexString();

test('status transition matrix prevents generated drafts from publishing directly', () => {
  assert.equal(validation.canTransitionArticleStatus('Draft', 'Published'), false);
  assert.equal(validation.canTransitionArticleStatus('Draft', 'In Review'), true);
  assert.equal(validation.canTransitionArticleStatus('In Review', 'Published'), true);
  assert.equal(validation.canTransitionArticleStatus('Scheduled', 'Published'), true);
  assert.equal(validation.canTransitionArticleStatus('Published', 'Archived'), true);
  assert.equal(validation.canTransitionArticleStatus('Published', 'Published'), true);
  assert.equal(validation.canTransitionArticleStatus('Archived', 'Draft'), true);
});

test('validation helpers enforce URL, anchor, timezone and JSON-LD escaping rules', () => {
  assert.equal(validation.isValidArticleImageUrl('/uploads/hero.webp'), true);
  assert.equal(validation.isValidArticleImageUrl('//evil.example/x.png'), false);
  assert.equal(validation.isValidArticleImageUrl('/uploads/../secret.png'), false);
  assert.equal(validation.isValidArticleImageUrl('https://example.com/a.jpg'), true);
  assert.equal(validation.isValidArticleImageUrl('javascript:alert(1)'), false);
  assert.equal(validation.isValidArticleReferenceUrl('/local/reference'), false);
  assert.equal(validation.isValidArticleReferenceUrl('https://pubmed.ncbi.nlm.nih.gov/123/'), true);
  assert.equal(validation.headingToAnchor('What is Shilajit?'), 'what-is-shilajit');
  assert.deepEqual(
    validation.karachiWallTimeToUtc('2026-05-01', '09:30')?.toISOString(),
    '2026-05-01T04:30:00.000Z'
  );
  assert.equal(validation.karachiWallTimeToUtc('2026-02-30'), null);
  assert.match(validation.formatKarachiDateTime('2026-05-01T04:30:00.000Z'), /01\/05\/2026,?\s*09:30/);
  assert.ok(!validation.escapeJsonLd({ text: '</script><script>' }).includes('</script>'));
  assert.ok(ARTICLE_HEALTH_DISCLAIMER.includes('not medical advice'));
});

test('normalizeArticleInput rejects raw HTML and invalid identifiers', () => {
  assert.equal(normalizeArticleInput(null), null);
  assert.equal(normalizeArticleInput({}), null); // no title
  assert.equal(normalizeArticleInput({ title: '<script>alert(1)</script>' }), null);
  assert.equal(
    normalizeArticleInput({ title: 'Safe title', sections: [{ heading: 'A', content: [{ type: 'paragraph', text: '<b>hi</b>' }] }] }),
    null
  );
  assert.equal(normalizeArticleInput({ title: 'Safe title', slug: 'Bad Slug!' }), null);
});

test('normalizeArticleInput and category normalizer reject unsafe canonical and image URLs', () => {
  const externalCanonical = normalizeArticleInput({
    title: 'Safe title',
    seo: { canonical: 'https://evil.example/phish', ogImage: 'javascript:alert(1)' },
  });
  assert.equal(externalCanonical.seo.canonical, '');
  assert.equal(externalCanonical.seo.ogImage, '');

  const protocolRelative = normalizeArticleInput({
    title: 'Safe title',
    seo: { canonical: '//evil.example/phish' },
  });
  assert.equal(protocolRelative.seo.canonical, '');

  const localCanonical = normalizeArticleInput({
    title: 'Safe title',
    seo: { canonical: '/blog/custom-path', ogImage: '/uploads/og.webp' },
  });
  assert.equal(localCanonical.seo.canonical, '/blog/custom-path');
  assert.equal(localCanonical.seo.ogImage, '/uploads/og.webp');

  const badCategory = normalizeArticleCategoryInput({
    name: 'Teas',
    seo: { canonical: 'https://evil.example/teas', ogImage: 'data:text/html,hi' },
  });
  assert.equal(badCategory.seo.canonical, '');
  assert.equal(badCategory.seo.ogImage, '');
});

test('normalizeArticleInput produces bounded, plain-text structured content', () => {
  const normalized = normalizeArticleInput({
    title: '  Shilajit Guide  ',
    excerpt: 'A guide',
    status: 'Scheduled',
    scheduledAt: '2026-06-01T04:30:00.000Z',
    heroImage: { url: '/uploads/hero.webp', alt: 'Hero', licence: 'Owned' },
    categoryId: objectId,
    authorId: objectId,
    reviewerId: objectId,
    tags: ['shilajit', ' '],
    relatedProducts: [{ productId: objectId, label: 'Shilajit' }, { productId: 'bad' }],
    sections: [
      {
        heading: 'Quick Answer',
        type: 'quick-answer',
        evidenceLevel: 'Traditional use',
        content: [
          { type: 'paragraph', text: 'Plain text' },
          { type: 'bullets', items: ['One', 'Two'] },
          {
            type: 'table',
            caption: 'Comparison',
            headers: ['A', 'B'],
            rows: [['1', '2']],
          },
          { type: 'image', image: { url: '/uploads/a.png', alt: 'A' } },
          { type: 'productLink', productId: objectId, label: 'Link' },
          { type: 'unknown', text: 'dropped' },
        ],
        callouts: [{ tone: 'warning', title: 'Caution', text: 'Consult a doctor' }],
        images: [{ url: '/uploads/b.png' }, { url: 'ftp://bad/x.png' }],
        tables: [{ caption: 'T', headers: ['H'], rows: [['V']] }],
        faqs: [{ question: 'Q', answer: 'A' }],
      },
    ],
    faqs: [{ question: 'Is it safe?', answer: 'Ask a professional' }, { question: '', answer: '' }],
    references: [
      { title: 'Study', url: 'https://pubmed.ncbi.nlm.nih.gov/1/', verificationStatus: '[NEEDS REVIEW]' },
      { title: 'Invalid', url: 'javascript:void(0)' },
    ],
    seo: { metaTitle: 'SEO title', keywords: ['a', 'b'] },
  });

  assert.equal(normalized.title, 'Shilajit Guide');
  assert.equal(normalized.slug, 'shilajit-guide');
  assert.equal(normalized.h1, 'Shilajit Guide');
  assert.equal(normalized.status, 'Scheduled');
  assert.equal(normalized.scheduledAt.toISOString(), '2026-06-01T04:30:00.000Z');
  assert.deepEqual(normalized.tags, ['shilajit']);
  assert.equal(normalized.relatedProducts.length, 1);
  assert.equal(normalized.sections.length, 1);
  assert.equal(normalized.sections[0].slug, 'quick-answer');
  assert.equal(normalized.sections[0].content.length, 5);
  assert.equal(normalized.sections[0].content[2].caption, 'Comparison');
  assert.equal(normalized.sections[0].content[4].label, 'Link');
  assert.equal(normalized.sections[0].images.length, 1);
  assert.equal(normalized.sections[0].callouts.length, 1);
  assert.equal(normalized.faqs.length, 1);
  assert.equal(normalized.references.length, 1);
  assert.equal(normalized.references[0].verificationStatus, '[NEEDS REVIEW]');
  assert.equal(normalized.seo.metaTitle, 'SEO title');
  assert.equal(containsRawHtml(normalized), false);
});

test('Article schema enforces required fields, enums, URL rules and indexes', () => {
  const empty = new Article({});
  assert.ok(empty.validateSync().errors.title);
  assert.ok(empty.validateSync().errors.slug);

  const valid = new Article({
    title: 'Tumuru Tea',
    slug: 'tumuru-tea-benefits-brewing',
    heroImage: { url: '/uploads/tumuru.webp', alt: 'Tumuru tea' },
    references: [
      { title: 'Reference', url: 'https://pubmed.ncbi.nlm.nih.gov/1/' },
    ],
  });
  assert.equal(valid.validateSync(), undefined);
  assert.equal(valid.status, 'Draft');
  assert.equal(valid.revision, 1);

  const badImage = new Article({
    title: 'Bad',
    slug: 'bad',
    heroImage: { url: 'javascript:alert(1)' },
  });
  assert.match(
    badImage.validateSync()?.errors?.heroImage?.message ?? badImage.validateSync()?.errors?.['heroImage.url']?.message ?? '',
    /Invalid hero image URL/
  );

  const badReference = new Article({
    title: 'Bad',
    slug: 'bad',
    references: [{ title: 'Bad', url: 'not-a-url' }],
  });
  assert.ok(badReference.validateSync()?.errors?.references);

  const indexes = Article.schema.indexes();
  assert.ok(indexes.some(([fields, opts]) => fields.slug === 1 && opts.unique === true));
  assert.ok(indexes.some(([fields]) => fields.status === 1 && fields.publishedAt === -1));
  assert.ok(indexes.some(([fields]) => fields.status === 1 && fields.scheduledAt === 1));
  assert.ok(indexes.some(([fields]) => fields.lastReviewedAt === -1));
  assert.ok(indexes.some(([fields]) => fields['relatedProducts.productId'] === 1));
  assert.ok(indexes.some(([, opts]) => opts.name === 'article_text_search'));
});

test('Category, Contributor and ArticleRevision schemas and normalizers behave as specified', () => {
  const categoryInput = normalizeArticleCategoryInput({
    name: 'Teas',
    slug: 'TEAS',
    image: { url: '/uploads/tea.webp', alt: 'Tea' },
    displayOrder: '2',
  });
  const category = new ArticleCategory(categoryInput);
  assert.equal(category.validateSync(), undefined);
  assert.equal(category.slug, 'teas');
  assert.equal(category.displayOrder, 2);
  assert.equal(category.active, true);
  assert.ok(ArticleCategory.schema.indexes().some(([f, o]) => f.slug === 1 && o.unique));
  assert.ok(new ArticleCategory({ name: 'X', slug: 'x', image: { url: 'bad' } }).validateSync());

  const contributorInput = normalizeContributorInput({
    name: 'Tumanza Editorial Team',
    slug: 'tumanza-editorial-team',
    credentials: ['Verified'],
    role: 'Reviewer',
    verified: true,
    profileUrl: 'https://tumanza.example/about',
  });
  const contributor = new Contributor(contributorInput);
  assert.equal(contributor.validateSync(), undefined);
  assert.equal(contributor.role, 'Reviewer');
  assert.deepEqual(contributor.credentials, ['Verified']);
  assert.ok(Contributor.schema.indexes().some(([f, o]) => f.slug === 1 && o.unique));
  assert.ok(new Contributor({ name: 'X', slug: 'x', profileUrl: 'ftp://bad' }).validateSync());

  const revisionInput = normalizeArticleRevisionInput({
    status: 'In Review',
    actor: 'admin',
    note: 'Initial draft',
  });
  const revision = new ArticleRevision({
    ...revisionInput,
    articleId: objectId,
    version: 1,
    snapshot: { title: 'Tumuru Tea' },
  });
  assert.equal(revision.validateSync(), undefined);
  assert.equal(revision.status, 'In Review');
  assert.ok(ArticleRevision.schema.indexes().some(([f, o]) => f.articleId === 1 && f.version === 1 && o.unique));
  assert.ok(new ArticleRevision({ articleId: objectId, version: 1 }).validateSync().errors.status);
});
