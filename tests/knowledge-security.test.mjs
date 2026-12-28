import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');
const nextDir = path.join(root, 'node_modules', 'next');

// Hard safety rails for tests: never touch a real MongoDB or external SITE_URL.
process.env.MONGO_URI = 'mongodb://127.0.0.1:59999/tumanza-unit-tests-never-connect';
process.env.SITE_URL = 'https://tumanza.com';
delete process.env.KNOWLEDGE_CRON_TOKEN;

function resolveSourcePath(basePath, nextResolve, context) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    `${basePath}.js`,
    path.join(basePath, 'index.ts'),
    path.join(basePath, 'index.tsx'),
    path.join(basePath, 'index.js'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return nextResolve(pathToFileURL(candidate).href, context);
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server' || specifier === 'next/server.js') {
      return nextResolve(pathToFileURL(path.join(nextDir, 'server.js')).href, context);
    }
    if (specifier === 'next/cache' || specifier === 'next/cache.js') {
      return nextResolve(pathToFileURL(path.join(nextDir, 'cache.js')).href, context);
    }
    if (specifier.startsWith('@/')) {
      const base = path.join(srcDir, specifier.slice(2).replace(/\.js$/, ''));
      const hit = resolveSourcePath(base, nextResolve, context);
      if (hit) return hit;
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith(pathToFileURL(srcDir + path.sep).href)
    ) {
      const base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier.replace(/\.js$/, ''));
      const hit = resolveSourcePath(base, nextResolve, context);
      if (hit) return hit;
    }
    return nextResolve(specifier, context);
  },
});

const importSrc = (rel) => import(pathToFileURL(path.join(srcDir, rel)).href);

const {
  PREVIEW_TOKEN_TTL_SECONDS,
  createPreviewToken,
  verifyPreviewToken,
  hashPreviewToken,
  isPreviewTokenConfigured,
} = await importSrc('lib/preview-token.ts');

const {
  KNOWLEDGE_IMAGE_MAX_BYTES,
  KNOWLEDGE_IMAGE_MIN_DIMENSION,
  detectImageSignature,
  validateKnowledgeImage,
} = await importSrc('lib/image-validation.ts');

const { isSafeCanonicalPath, safeCanonicalPath } = await importSrc('lib/article-urls.ts');
const { buildArticleMetadata, buildArticleJsonLd } = await importSrc('lib/article-metadata.ts');
const { isAuthorized, POST: runScheduledPost } = await importSrc('app/api/admin/knowledge/run-scheduled/route.ts');
const { rateLimitBucket } = await importSrc('lib/knowledge-admin.ts');
const { headingToAnchor, getLegacyArticleViews } = await importSrc('lib/article-view-types.ts');

const ARTICLE_ID = '66a1b2c3d4e5f60718293a4b';
const OTHER_ARTICLE_ID = '66a1b2c3d4e5f60718293a4c';
const PREVIEW_SECRET = 'unit-test-preview-secret-0123456789abcdef';

function craftToken(articleId, expiresEpoch, revision, secret) {
  const payload = `${articleId}.${expiresEpoch}.${revision}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

test('preview tokens: happy path, article binding, revision revocation and expiry', (t) => {
  process.env.KNOWLEDGE_PREVIEW_SECRET = PREVIEW_SECRET;
  t.after(() => { process.env.KNOWLEDGE_PREVIEW_SECRET = PREVIEW_SECRET; });

  assert.equal(isPreviewTokenConfigured(), true);
  const token = createPreviewToken(ARTICLE_ID, 3);
  assert.ok(token);
  assert.equal(verifyPreviewToken(token, ARTICLE_ID, 3).valid, true);
  assert.equal(verifyPreviewToken(token, ARTICLE_ID).valid, true, 'signature-only pre-check passes');

  assert.deepEqual(verifyPreviewToken(token, ARTICLE_ID, 4), { valid: false, reason: 'revoked' });
  assert.deepEqual(verifyPreviewToken(token, OTHER_ARTICLE_ID, 3), { valid: false, reason: 'revoked' });

  const parts = token.split('.');
  const last = parts[3];
  const replacement = last.endsWith('A') ? 'B' : 'A';
  const tampered = `${parts[0]}.${parts[1]}.${parts[2]}.${last.slice(0, -1)}${replacement}`;
  assert.deepEqual(verifyPreviewToken(tampered, ARTICLE_ID, 3), { valid: false, reason: 'mismatch' });

  const tamperedRevision = `${parts[0]}.${parts[1]}.99.${parts[3]}`;
  assert.equal(verifyPreviewToken(tamperedRevision, ARTICLE_ID, 99).valid, false);

  const past = Math.floor(Date.now() / 1000) - 10;
  const expired = craftToken(ARTICLE_ID, past, 3, PREVIEW_SECRET);
  assert.deepEqual(verifyPreviewToken(expired, ARTICLE_ID, 3), { valid: false, reason: 'expired' });

  const clamped = createPreviewToken(ARTICLE_ID, 3, 999999);
  const clampedExpires = Number(clamped.split('.')[1]);
  const expectedMax = Math.floor(Date.now() / 1000) + PREVIEW_TOKEN_TTL_SECONDS;
  assert.ok(clampedExpires <= expectedMax, 'TTL is clamped to maximum');

  for (const bad of ['', 'abc', 'a.b.c', `${token}.extra`, 'x'.repeat(400), null, undefined]) {
    assert.equal(verifyPreviewToken(bad, ARTICLE_ID, 3).valid, false);
  }

  const hash = hashPreviewToken(token);
  assert.match(hash, /^[0-9a-f]{16}$/);
  assert.ok(!token.includes(hash));
});

test('preview tokens: missing or short secret never issues or verifies tokens', () => {
  const previous = process.env.KNOWLEDGE_PREVIEW_SECRET;
  try {
    for (const secret of ['', 'too-short', undefined]) {
      if (secret === undefined) delete process.env.KNOWLEDGE_PREVIEW_SECRET;
      else process.env.KNOWLEDGE_PREVIEW_SECRET = secret;
      assert.equal(isPreviewTokenConfigured(), false);
      assert.equal(createPreviewToken(ARTICLE_ID, 1), null);
      assert.equal(verifyPreviewToken(craftToken(ARTICLE_ID, 9999999999, 1, 'whatever-1234567890'), ARTICLE_ID, 1).valid, false);
    }
    process.env.KNOWLEDGE_PREVIEW_SECRET = PREVIEW_SECRET;
    assert.equal(createPreviewToken('not-an-object-id', 1), null);
  } finally {
    if (previous === undefined) delete process.env.KNOWLEDGE_PREVIEW_SECRET;
    else process.env.KNOWLEDGE_PREVIEW_SECRET = previous;
  }
});

test('image validation: real magic bytes, MIME match, Sharp decode and size/dimension limits', async () => {
  const png = await sharp({
    create: { width: 800, height: 800, channels: 3, background: { r: 110, g: 25, b: 45 } },
  }).png().toBuffer();
  const jpeg = await sharp({
    create: { width: 900, height: 700, channels: 3, background: { r: 240, g: 235, b: 225 } },
  }).jpeg().toBuffer();
  const webp = await sharp({
    create: { width: 800, height: 800, channels: 3, background: { r: 30, g: 60, b: 40 } },
  }).webp().toBuffer();

  assert.equal(detectImageSignature(png), 'png');
  assert.equal(detectImageSignature(jpeg), 'jpeg');
  assert.equal(detectImageSignature(webp), 'webp');
  assert.equal(detectImageSignature(Buffer.from('GIF89a' + 'x'.repeat(20))), null);
  assert.equal(detectImageSignature(Buffer.from('RIFFxxxxNOTWEB')), null);
  assert.equal(detectImageSignature(Buffer.from('tiny')), null);

  const okPng = await validateKnowledgeImage(png, 'image/png');
  assert.equal(okPng.ok, true);
  assert.deepEqual(okPng.value, { format: 'png', mime: 'image/png', width: 800, height: 800 });

  const okJpeg = await validateKnowledgeImage(jpeg, 'image/jpg');
  assert.equal(okJpeg.ok, true);
  assert.equal(okJpeg.value.format, 'jpeg');

  assert.equal((await validateKnowledgeImage(png, 'image/jpeg')).ok, false, 'PNG renamed as JPEG rejected');
  assert.equal((await validateKnowledgeImage(jpeg, 'image/png')).ok, false, 'JPEG declared PNG rejected');

  const textFile = Buffer.from('This is plain text pretending to be an image file, not a valid stream at all.', 'utf8');
  assert.equal((await validateKnowledgeImage(textFile, 'image/png')).ok, false);

  const forgedHeader = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('forged body that passes magic bytes but is not a decodable PNG stream'),
  ]);
  assert.equal(detectImageSignature(forgedHeader), 'png');
  assert.equal((await validateKnowledgeImage(forgedHeader, 'image/png')).ok, false, 'Sharp decode rejects forged PNG');

  const small = await sharp({
    create: { width: KNOWLEDGE_IMAGE_MIN_DIMENSION - 50, height: 800, channels: 3, background: { r: 1, g: 2, b: 3 } },
  }).png().toBuffer();
  const smallResult = await validateKnowledgeImage(small, 'image/png');
  assert.equal(smallResult.ok, false);
  assert.match(smallResult.error, /600/);

  const oversized = Buffer.alloc(KNOWLEDGE_IMAGE_MAX_BYTES + 64, 0);
  png.copy(oversized, 0, 0, 32);
  const sizeResult = await validateKnowledgeImage(oversized, 'image/png');
  assert.equal(sizeResult.ok, false);
  assert.match(sizeResult.error, /4 MB/);
});

test('rate limit buckets bind to credentials, not spoofable x-admin-actor headers', () => {
  const reqA1 = new Request('http://localhost/api', { headers: { authorization: 'Bearer token-A', 'x-admin-actor': 'alice' } });
  const reqA2 = new Request('http://localhost/api', { headers: { authorization: 'Bearer token-A', 'x-admin-actor': 'bob-rotated' } });
  const reqB = new Request('http://localhost/api', { headers: { authorization: 'Bearer token-B' } });
  assert.equal(rateLimitBucket(reqA1, 'upload'), rateLimitBucket(reqA2, 'upload'));
  assert.notEqual(rateLimitBucket(reqA1, 'upload'), rateLimitBucket(reqB, 'upload'));
  assert.notEqual(rateLimitBucket(reqA1, 'upload'), rateLimitBucket(reqA1, 'preview'));
});

test('legacy article anchors, sources and reading times preserve legacy SEO contract', () => {
  const legacyHeadingId = (heading) =>
    heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const views = getLegacyArticleViews();
  assert.ok(views.length >= 2);
  for (const expectedSlug of ['shilajit-complete-guide-benefits-uses', 'tumuru-tea-benefits-brewing']) {
    assert.ok(views.some((view) => view.slug === expectedSlug));
  }
  for (const view of views) {
    assert.equal(view.seo.canonical, `/blog/${view.slug}`);
    assert.ok(view.references.length >= 5);
    assert.ok(view.references.every((r) => r.verificationStatus === '[NEEDS REVIEW]' && r.publisher && r.note));
    view.sections.forEach((section, i) => {
      assert.equal(section.slug, legacyHeadingId(section.heading));
      assert.equal(section.anchor, undefined);
      assert.equal(view.sections[i].heading, section.heading);
    });
    assert.match(view.readingTime, /^\d+ min$/);
    assert.equal(view.readingTime, estimateReadingTimeForView(view));
  }
});

function estimateReadingTimeForView(view) {
  const words = [
    view.excerpt,
    ...view.keyTakeaways,
    ...view.sections.flatMap((s) => [
      s.heading,
      ...s.content.flatMap((b) => b.text ? [b.text] : (b.items || [])),
      ...s.tables.flatMap((t) => [t.caption, ...t.headers, ...t.rows.flat()]),
      ...s.callouts.flatMap((c) => [c.title, c.text]),
    ]),
    ...view.faqs.flatMap((f) => [f.question, f.answer]),
  ].join(' ').trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 220))} min`;
}

test('canonical path safety rejects external, protocol-relative and traversal URLs', () => {
  assert.equal(isSafeCanonicalPath('/blog/my-guide'), true);
  assert.equal(isSafeCanonicalPath('//evil.example/blog'), false);
  assert.equal(isSafeCanonicalPath('https://evil.example/blog'), false);
  assert.equal(isSafeCanonicalPath('/blog/../../admin'), false);
  assert.equal(isSafeCanonicalPath('/blog\\evil'), false);
  assert.equal(isSafeCanonicalPath(''), false);
  assert.equal(safeCanonicalPath('https://evil.example', '/blog/x'), '/blog/x');
});

const sampleArticle = {
  slug: 'sample-guide',
  title: 'Sample Guide',
  h1: 'Sample Guide Heading',
  description: 'Description',
  excerpt: 'Excerpt',
  category: 'Teas',
  categorySlug: 'teas',
  publishedAt: '2026-11-15',
  updatedAt: '2026-11-18',
  author: 'Tumanza Editorial Team',
  image: { url: '/images/product-pack.jpg', alt: 'Sample hero' },
  keywords: ['wild thyme'],
  references: [
    {
      title: 'Unverified ref',
      authors: [],
      publication: 'PubMed',
      publicationDate: '',
      doi: '',
      url: 'https://pubmed.ncbi.nlm.nih.gov/12345/',
      verificationStatus: '[NEEDS REVIEW]',
    },
  ],
  faqs: [{ question: 'Is it safe?', answer: 'Consult a clinician.' }],
  seo: {
    metaTitle: 'Sample Guide',
    metaDescription: 'Description',
    canonical: '/blog/sample-guide',
    ogImage: '/images/product-pack.jpg',
    keywords: ['wild thyme'],
    robots: 'index, follow',
  },
};

test('article metadata and JSON-LD follow SEO rules (no double suffix, verified-only citations/Person)', () => {
  const meta = buildArticleMetadata(sampleArticle);
  assert.equal(meta.title, 'Sample Guide');
  assert.ok(!String(meta.title).includes('| Tumanza'), 'title template supplies | Tumanza');
  assert.deepEqual(meta.alternates, { canonical: '/blog/sample-guide' });
  assert.equal(meta.robots.index, true);

  const previewMeta = buildArticleMetadata(sampleArticle, { preview: true });
  assert.equal(previewMeta.alternates.canonical, null);
  assert.equal(previewMeta.robots.index, false);
  assert.equal(previewMeta.robots.follow, false);

  const noindexMeta = buildArticleMetadata({
    ...sampleArticle,
    seo: { ...sampleArticle.seo, robots: 'noindex, follow', canonical: 'https://evil.example' },
  });
  assert.equal(noindexMeta.robots.index, false);
  assert.equal(noindexMeta.robots.follow, true);
  assert.equal(noindexMeta.alternates.canonical, '/blog/sample-guide');

  const jsonLd = buildArticleJsonLd(sampleArticle);
  const blogPosting = jsonLd.find((entry) => entry['@type'] === 'BlogPosting');
  const faqPage = jsonLd.find((entry) => entry['@type'] === 'FAQPage');
  const breadcrumb = jsonLd.find((entry) => entry['@type'] === 'BreadcrumbList');

  assert.ok(blogPosting);
  assert.equal(blogPosting.citation, undefined, 'unverified references never become structured citations');
  assert.deepEqual(blogPosting.publisher, { '@id': 'https://tumanza.com/#organization' });
  assert.equal(blogPosting.publisher['@type'], undefined, 'no duplicate Organization entity emitted');
  assert.equal(blogPosting.author['@type'], 'Organization');
  assert.ok(faqPage && faqPage.mainEntity.length === 1);
  assert.deepEqual(breadcrumb.itemListElement.map((i) => i.position), [1, 2, 3, 4]);

  const verifiedJsonLd = buildArticleJsonLd({
    ...sampleArticle,
    authorProfile: { name: 'Real Reviewer', credentials: ['PhD'], biography: 'Published bio.', verified: true },
    references: [
      { ...sampleArticle.references[0], verificationStatus: 'Verified', publication: 'Journal' },
    ],
    faqs: [],
  });
  const verifiedPosting = verifiedJsonLd.find((entry) => entry['@type'] === 'BlogPosting');
  assert.equal(verifiedPosting.author['@type'], 'Person');
  assert.equal(verifiedPosting.author.name, 'Real Reviewer');
  assert.equal(verifiedPosting.citation.length, 1);
  assert.equal(verifiedJsonLd.some((entry) => entry['@type'] === 'FAQPage'), false);

  const bioMissing = buildArticleJsonLd({
    ...sampleArticle,
    authorProfile: { name: 'No Bio Person', credentials: ['MD'], biography: '', verified: true },
  });
  assert.equal(bioMissing.find((entry) => entry['@type'] === 'BlogPosting').author['@type'], 'Organization');
});

test('scheduler run-scheduled route rejects missing/short/wrong cron tokens with 401 before DB access', async () => {
  const url = 'http://127.0.0.1:1/api/admin/knowledge/run-scheduled';

  delete process.env.KNOWLEDGE_CRON_TOKEN;
  const noConfigRes = await runScheduledPost(new Request(url, { method: 'POST' }));
  assert.equal(noConfigRes.status, 401);

  process.env.KNOWLEDGE_CRON_TOKEN = 'short';
  assert.equal(isAuthorized(new Request(url, { headers: { authorization: 'Bearer short' } })), false);

  const token = 'unit-test-cron-token-0123456789abcdef';
  process.env.KNOWLEDGE_CRON_TOKEN = token;
  try {
    assert.equal(isAuthorized(new Request(url)), false);
    assert.equal(isAuthorized(new Request(url, { headers: { authorization: 'Basic abc' } })), false);
    assert.equal(isAuthorized(new Request(url, { headers: { authorization: `Bearer ${token}x` } })), false);
    assert.equal(isAuthorized(new Request(url, { headers: { authorization: `bearer ${token}` } })), false);
    assert.equal(isAuthorized(new Request(url, { headers: { authorization: `Bearer ${token}` } })), true);

    const res = await runScheduledPost(
      new Request(url, { method: 'POST', headers: { authorization: 'Bearer wrong-token-0123456789' } })
    );
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'Invalid or missing cron token' });
  } finally {
    delete process.env.KNOWLEDGE_CRON_TOKEN;
  }
});
