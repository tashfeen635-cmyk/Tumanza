import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');

process.env.MONGO_URI = 'mongodb://127.0.0.1:59999/tumanza-migration-tests';
process.env.SITE_URL = 'https://tumanza.com';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      return nextResolve(pathToFileURL(path.join(srcDir, specifier.slice(2)) + '.ts').href, context);
    }
    return nextResolve(specifier, context);
  },
});

const migration = await import(pathToFileURL(path.join(root, 'scripts/migrate-blog-to-knowledge.mjs')).href);
const { normalizeArticleInput } = await import(pathToFileURL(path.join(srcDir, 'models/Article.ts')).href);

const fixtures = migration.loadFixture();

test('fixture contains both legacy articles with verbatim slugs, dates and categories', () => {
  const slugs = fixtures.map((a) => a.slug).sort();
  assert.deepEqual(slugs, ['shilajit-complete-guide-benefits-uses', 'tumuru-tea-benefits-brewing']);
  assert.equal(migration.slugifyCategory('Herbs & Supplements'), 'herbs-supplements');
  assert.equal(migration.slugifyCategory('Teas'), 'teas');
});

test('migration field mapping matches plan §15.1 and normalizes cleanly via Article schema rules', () => {
  const authorObjectId = '66a1b2c3d4e5f60718293a4b';
  const categoryObjectId = '66a1b2c3d4e5f60718293a4c';

  for (const fixture of fixtures) {
    const categoryDoc = migration.toCategoryDoc(fixture);
    assert.equal(categoryDoc.slug, fixture.category === 'Teas' ? 'teas' : 'herbs-supplements');
    assert.equal(categoryDoc.active, true);

    const doc = migration.toArticleDoc(fixture, categoryObjectId, authorObjectId);
    assert.equal(doc.slug, fixture.slug);
    assert.equal(doc.title, fixture.title);
    assert.equal(doc.h1, fixture.h1);
    assert.equal(doc.seo.metaDescription, fixture.description);
    assert.equal(doc.seo.canonical, `/blog/${fixture.slug}`);
    assert.equal(doc.seo.metaTitle.includes('| Tumanza'), false);
    assert.equal(doc.authorId, authorObjectId);
    assert.equal(doc.reviewerId, null);
    assert.equal(doc.legacySource, 'migrated');

    // Dates copied as UTC Dates from fixture, not replaced with "now".
    assert.equal(doc.publishedAt.toISOString(), `${fixture.publishedAt}T00:00:00.000Z`);
    assert.equal(doc.lastReviewedAt.toISOString(), `${fixture.evidenceReviewedAt}T00:00:00.000Z`);
    assert.equal(migration.toUtcDate(fixture.updatedAt).toISOString(), `${fixture.updatedAt}T00:00:00.000Z`);

    // keyTakeaways -> sections[0] quick-answer, followed by original sections with legacy anchors.
    assert.equal(doc.sections[0].type, 'quick-answer');
    assert.equal(doc.sections[0].heading, 'Quick Answers');
    assert.deepEqual(doc.sections[0].content, [{ type: 'bullets', items: fixture.keyTakeaways }]);
    assert.equal(doc.sections.length, fixture.sections.length + 1);
    fixture.sections.forEach((section, index) => {
      const mapped = doc.sections[index + 1];
      assert.equal(mapped.heading, section.heading);
      assert.equal(mapped.slug, migration.headingAnchor(section.heading));
      assert.equal(mapped.type, 'standard');
      assert.equal(mapped.displayOrder, index + 1);
    });

    // Image metadata intentionally empty for missing-metadata editorial review.
    assert.equal(doc.heroImage.alt, '');
    assert.equal(doc.heroImage.caption, '');
    assert.equal(doc.heroImage.source, '');
    assert.equal(doc.heroImage.licence, '');

    // References never auto-verified.
    assert.equal(doc.references.length, fixture.sources.length);
    for (const ref of doc.references) {
      assert.equal(ref.verificationStatus, '[NEEDS REVIEW]');
      assert.deepEqual(ref.claimsSupported, []);
      assert.equal(ref.verifiedAt, null);
      assert.equal(ref.note.length >= 0, true);
      assert.ok(migration.sourceTypeFromUrl(ref.url) === ref.sourceType);
    }

    // Cross-check: full payload passes the same strict normalizer used by admin APIs.
    const normalized = normalizeArticleInput(doc);
    assert.ok(normalized, `normalizeArticleInput accepted migrated ${fixture.slug}`);
    assert.equal(normalized.slug, fixture.slug);
    assert.equal(normalized.seo.canonical, `/blog/${fixture.slug}`);
    assert.equal(normalized.references.length, fixture.sources.length);
    assert.equal(normalized.sections.length, fixture.sections.length + 1);
  }
});

test('sourceTypeFromUrl hints classify common research sources without implying verification', () => {
  assert.equal(migration.sourceTypeFromUrl('https://pubmed.ncbi.nlm.nih.gov/12345/'), 'pubmed');
  assert.equal(migration.sourceTypeFromUrl('https://pmc.ncbi.nlm.nih.gov/articles/PMC123/'), 'pmc');
  assert.equal(migration.sourceTypeFromUrl('https://www.who.int/publications/i/item/123'), 'who');
  assert.equal(migration.sourceTypeFromUrl('https://doi.org/10.1000/example'), 'crossref');
  assert.equal(migration.sourceTypeFromUrl('https://www.fda.gov/food/example'), 'regulator');
  assert.equal(migration.sourceTypeFromUrl('https://www.nih.gov/health'), 'government');
  assert.equal(migration.sourceTypeFromUrl('https://example.com/article'), 'other');
  assert.equal(migration.sourceTypeFromUrl('not-a-url'), 'other');
});

function runNodeScript(args, env = {}) {
  return spawnSync(process.execPath, args, {
    cwd: root,
    encoding: 'utf8',
    timeout: 30000,
    env: { ...process.env, ...env },
  });
}

test('migration CLI defaults to dry-run and refuses live execution without explicit confirmation', () => {
  const script = path.join(root, 'scripts', 'migrate-blog-to-knowledge.mjs');

  const dryRun = runNodeScript([script], { MONGO_URI: '' });
  assert.equal(dryRun.status, 0, dryRun.stderr);
  assert.match(dryRun.stdout, /Dry-run plan \(no DB connection, no writes\)/);
  assert.ok(dryRun.stdout.includes('shilajit-complete-guide-benefits-uses'));
  assert.ok(dryRun.stdout.includes('tumuru-tea-benefits-brewing'));
  assert.match(dryRun.stdout, /all \[NEEDS REVIEW\]/);

  const missingConfirm = runNodeScript([script, '--run']);
  assert.equal(missingConfirm.status, 1);
  assert.match(missingConfirm.stderr, /Refusing to run without --confirm MIGRATE_TUMANZA_BLOG/);

  const wrongConfirm = runNodeScript([script, '--run', '--confirm', 'yes']);
  assert.equal(wrongConfirm.status, 1);

  // Correct confirmation phrase but no explicit MONGO_URI -> refuses before connecting.
  const missingUri = runNodeScript([script, '--run', '--confirm', 'MIGRATE_TUMANZA_BLOG'], { MONGO_URI: '' });
  assert.equal(missingUri.status, 1);
  assert.match(missingUri.stderr, /MONGO_URI environment variable is required/);
});

test('publish-due-articles CLI enforces token length and calls run-scheduled with Bearer auth', async () => {
  const script = path.join(root, 'scripts', 'publish-due-articles.mjs');

  const missing = runNodeScript([script], { KNOWLEDGE_CRON_TOKEN: '' });
  assert.equal(missing.status, 2);

  const shortToken = runNodeScript([script], { KNOWLEDGE_CRON_TOKEN: 'too-short-token' });
  assert.equal(shortToken.status, 2);

  // Local in-process HTTP server verifies the exact request; no external network used.
  let received = null;
  const server = http.createServer((req, res) => {
    received = { method: req.method, authorization: req.headers.authorization, url: req.url };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ claimed: 0, publishedSlugs: [] }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    const token = 'unit-test-cron-token-0123456789abcdef';
    await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [script], {
        cwd: root,
        env: {
          ...process.env,
          KNOWLEDGE_CRON_TOKEN: token,
          CRON_TARGET_URL: `http://127.0.0.1:${port}/api/admin/knowledge/run-scheduled`,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let stderr = '';
      child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
      child.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`exit ${code}: ${stderr}`));
      });
    });

    assert.ok(received);
    assert.equal(received.method, 'POST');
    assert.equal(received.authorization, `Bearer ${token}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
