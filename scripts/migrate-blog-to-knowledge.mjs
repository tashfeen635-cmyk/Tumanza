#!/usr/bin/env node
/**
 * Phase 7 — Idempotent legacy blog migration (NON-DESTRUCTIVE).
 *
 * What it does
 * - Reads checked-in scripts/fixtures/blog-articles.json (derived from src/lib/blog.ts).
 * - Writes pre-run backup JSON to --backup-dir before touching MongoDB.
 * - Creates missing ArticleCategory and Contributor records (unverified, no invented credentials).
 * - Inserts Article documents by immutable slug; existing slugs are SKIPPED unless --force is given.
 * - keyTakeaways -> sections[0] (type: 'quick-answer', heading 'Quick Answers').
 * - publishedAt / updatedAt / lastReviewedAt copied as UTC dates from the fixture.
 * - Legacy references are marked [NEEDS REVIEW] with claimsSupported: [] (never auto-verified).
 *
 * Safety
 * - DOES NOT touch MongoDB unless BOTH --run AND --confirm MIGRATE_TUMANZA_BLOG are passed.
 * - Without --run it performs a dry-run against the fixture only (no DB connection, no writes).
 * - MONGO_URI must be supplied explicitly in the environment for a live run (this script does not
 *   read .env files automatically, so it cannot accidentally target an unintended database).
 * - Never run against production without explicit owner approval and a verified backup.
 *
 * Usage (dry run):
 *   node scripts/migrate-blog-to-knowledge.mjs
 *
 * Usage (live, explicit, only after owner approval):
 *   MONGO_URI="..." node scripts/migrate-blog-to-knowledge.mjs --run --confirm MIGRATE_TUMANZA_BLOG --backup-dir ./backups/blog-migration
 */

import fs from 'fs';
import path from 'path';
import process from 'process';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_PATH = path.join(__dirname, 'fixtures', 'blog-articles.json');
const CONFIRMATION_PHRASE = 'MIGRATE_TUMANZA_BLOG';
const ACTOR = 'migration:blog-legacy';

function argValue(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
function hasFlag(name) {
  return process.argv.includes(name);
}

const RUN = hasFlag('--run');
const CONFIRM = argValue('--confirm');
const FORCE = hasFlag('--force');
const BACKUP_DIR = path.resolve(argValue('--backup-dir') || path.join(process.cwd(), 'backups', 'blog-migration'));

function fail(message) {
  console.error(`\n[migrate-blog] ${message}\n`);
  process.exit(1);
}

/** Matches src/lib/seo.ts slugify() so category slugs match categoryToSlug(). */
function slugifyCategory(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Matches headingToAnchor() / legacy headingId() so heading anchors stay identical. */
function headingAnchor(heading) {
  return String(heading || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function toUtcDate(value) {
  if (!value) return null;
  const raw = String(value).trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00.000Z`) : new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** URL-only hint for sourceType; never implies verification. */
function sourceTypeFromUrl(url) {
  try {
    const parsed = new URL(String(url || ''));
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();
    if (host === 'pubmed.ncbi.nlm.nih.gov') return 'pubmed';
    if (host === 'pmc.ncbi.nlm.nih.gov' || (host === 'ncbi.nlm.nih.gov' && pathname.startsWith('/pmc'))) return 'pmc';
    if (host === 'who.int' || host.endsWith('.who.int')) return 'who';
    if (host === 'doi.org' || host.endsWith('crossref.org')) return 'crossref';
    if (host.includes('fda.gov') || host.includes('ema.europa.eu') || host.includes('ftc.gov')) return 'regulator';
    if (host.endsWith('.gov') || host.includes('.gov.') || host.endsWith('.gov.pk') || host.endsWith('.gov.uk')) return 'government';
    return 'other';
  } catch {
    return 'other';
  }
}

function loadFixture() {
  if (!fs.existsSync(FIXTURE_PATH)) fail(`Fixture not found: ${FIXTURE_PATH}`);
  const articles = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
  if (!Array.isArray(articles) || articles.length === 0) fail('Fixture is empty or invalid.');
  const slugs = new Set();
  for (const article of articles) {
    if (!article?.slug || !article?.title || !article?.category) {
      fail(`Invalid fixture entry: ${JSON.stringify(article?.slug || article)}`);
    }
    if (slugs.has(article.slug)) fail(`Duplicate slug in fixture: ${article.slug}`);
    slugs.add(article.slug);
  }
  return articles;
}

function toCategoryDoc(article) {
  const name = String(article.category).trim();
  return {
    name,
    slug: slugifyCategory(name),
    description: '',
    image: null,
    seo: { metaTitle: '', metaDescription: '', canonical: '', ogImage: '' },
    parentId: null,
    active: true,
    displayOrder: name === 'Herbs & Supplements' ? 1 : name === 'Teas' ? 2 : 100,
  };
}

function toSections(article) {
  const sections = [];
  const takeaways = (Array.isArray(article.keyTakeaways) ? article.keyTakeaways : []).filter(Boolean);
  if (takeaways.length) {
    sections.push({
      sectionId: 'quick-answer',
      heading: 'Quick Answers',
      slug: 'quick-answer',
      type: 'quick-answer',
      content: [{ type: 'bullets', items: takeaways }],
      images: [],
      tables: [],
      callouts: [],
      evidenceLevel: null,
      displayOrder: 0,
    });
  }

  const usedAnchors = new Set(sections.map((section) => section.slug));
  (Array.isArray(article.sections) ? article.sections : []).forEach((section, index) => {
    const baseAnchor = headingAnchor(section.heading) || `section-${index + 1}`;
    let anchor = baseAnchor;
    let suffix = 2;
    while (usedAnchors.has(anchor)) {
      anchor = `${baseAnchor}-${suffix}`;
      suffix += 1;
    }
    usedAnchors.add(anchor);

    const blocks = [];
    for (const paragraph of section.paragraphs || []) {
      if (paragraph) blocks.push({ type: 'paragraph', text: paragraph });
    }
    if (Array.isArray(section.bullets) && section.bullets.length) {
      blocks.push({ type: 'bullets', items: section.bullets });
    }
    sections.push({
      sectionId: anchor,
      heading: section.heading,
      slug: anchor,
      type: 'standard',
      content: blocks,
      images: [],
      tables: [],
      callouts: [],
      // Evidence labels are assigned during editorial review, never guessed by migration.
      evidenceLevel: null,
      displayOrder: sections.length,
    });
  });
  return sections;
}

function toArticleDoc(article, categoryId, authorId = null) {
  return {
    title: article.title,
    slug: article.slug,
    h1: article.h1 || article.title,
    excerpt: article.excerpt || '',
    heroImage: {
      url: article.image || '/images/product-pack.jpg',
      storageKey: '',
      // Plan §15.1: leave image metadata empty so it lands on the owner's missing-metadata list.
      alt: '',
      caption: '',
      source: '',
      licence: '',
      width: null,
      height: null,
      format: '',
      displayOrder: 0,
    },
    categoryId,
    tags: Array.isArray(article.keywords) ? [...article.keywords] : [],
    relatedProducts: [],
    authorId,
    reviewerId: null,
    status: 'Published',
    sections: toSections(article),
    faqs: (Array.isArray(article.faqs) ? article.faqs : []).map((faq, index) => ({
      question: faq.question,
      answer: faq.answer,
      displayOrder: index,
    })),
    references: (Array.isArray(article.sources) ? article.sources : []).map((source) => ({
      title: source.label,
      authors: [],
      publication: source.publisher || '',
      publicationDate: '',
      doi: '',
      url: source.url,
      sourceType: sourceTypeFromUrl(source.url),
      evidenceClassification: 'General education',
      claimsSupported: [],
      // Never auto-verify migrated references.
      verificationStatus: '[NEEDS REVIEW]',
      verifiedAt: null,
      verifiedBy: '',
      note: source.note || '',
    })),
    seo: {
      metaTitle: article.title,
      metaDescription: article.description || article.excerpt || '',
      canonical: `/blog/${article.slug}`,
      ogImage: article.image || '/images/product-pack.jpg',
      keywords: Array.isArray(article.keywords) ? [...article.keywords] : [],
      robots: 'index, follow',
    },
    publishedAt: toUtcDate(article.publishedAt),
    scheduledAt: null,
    lastReviewedAt: toUtcDate(article.evidenceReviewedAt),
    legacySource: 'migrated',
    createdBy: ACTOR,
    updatedBy: ACTOR,
    revision: 1,
    revalidationPending: false,
  };
}

function printPlan(articles) {
  console.log('\n[migrate-blog] Dry-run plan (no DB connection, no writes):');
  console.log(`  Fixture: ${FIXTURE_PATH}`);
  console.log(`  Articles: ${articles.length}`);
  for (const article of articles) {
    const categorySlug = slugifyCategory(article.category);
    console.log(
      `  - ${article.slug} [${categorySlug}] (${(article.sources || []).length} refs, all [NEEDS REVIEW]; ` +
        `${(article.keyTakeaways || []).length} takeaways -> quick-answer section)`
    );
  }
  console.log('  Author mapping: upsert Contributor (role "Author", verified: false, credentials: []) and link authorId.');
  console.log('  Missing metadata list: heroImage alt/caption/source/licence left empty for editorial review.');
  console.log('  Public reads are unchanged: KNOWLEDGE_DB_READS stays false until verified cutover.');
  console.log(`\n  Live run requires explicit env MONGO_URI plus: --run --confirm ${CONFIRMATION_PHRASE} --backup-dir <dir>`);
  console.log('  Never run against production without owner approval.');
}

async function backupCollections(db, backupDir) {
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const out = {
    createdAt: new Date().toISOString(),
    fixture: FIXTURE_PATH,
    collections: {},
  };
  for (const name of ['articles', 'articlecategories', 'articlerevisions', 'contributors']) {
    try {
      out.collections[name] = await db.collection(name).find({}).toArray();
    } catch {
      out.collections[name] = [];
    }
  }
  const file = path.join(backupDir, `blog-migration-backup-${stamp}.json`);
  fs.writeFileSync(file, JSON.stringify(out, null, 2));
  console.log(`[migrate-blog] Pre-migration backup written: ${file}`);
  return file;
}

async function ensureAuthorContributor(contributorsCollection, authorName, now) {
  const name = String(authorName || 'Tumanza Editorial Team').trim() || 'Tumanza Editorial Team';
  const slug = slugifyCategory(name) || 'tumanza-editorial-team';
  const existing = await contributorsCollection.findOne({ $or: [{ slug }, { name }] });
  if (existing) return existing._id;

  const inserted = await contributorsCollection.insertOne({
    name,
    slug,
    biography: '',
    profileImage: '',
    credentials: [],
    role: 'Author',
    profileUrl: '',
    verified: false,
    createdAt: now,
    updatedAt: now,
  });
  console.log(`[migrate-blog] Contributor created (unverified): ${name} [${slug}]`);
  return inserted.insertedId;
}

async function run(articles) {
  if (CONFIRM !== CONFIRMATION_PHRASE) {
    fail(`Refusing to run without --confirm ${CONFIRMATION_PHRASE}`);
  }
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) fail('Explicit MONGO_URI environment variable is required for --run.');

  console.log('[migrate-blog] Connecting to explicitly supplied MONGO_URI...');
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db;
  if (!db) fail('No MongoDB database handle available.');

  await backupCollections(db, BACKUP_DIR);

  const categories = db.collection('articlecategories');
  const contributors = db.collection('contributors');
  const articlesCollection = db.collection('articles');
  const revisions = db.collection('articlerevisions');
  const now = new Date();
  const authorIds = new Map();

  for (const article of articles) {
    const categoryDoc = toCategoryDoc(article);
    const existingCategory = await categories.findOne({ slug: categoryDoc.slug });
    let categoryId;
    if (existingCategory) {
      categoryId = existingCategory._id;
      console.log(`[migrate-blog] Category exists: ${categoryDoc.slug}`);
    } else {
      const inserted = await categories.insertOne({ ...categoryDoc, createdAt: now, updatedAt: now });
      categoryId = inserted.insertedId;
      console.log(`[migrate-blog] Category created: ${categoryDoc.slug}`);
    }

    const authorName = article.author || 'Tumanza Editorial Team';
    if (!authorIds.has(authorName)) {
      authorIds.set(authorName, await ensureAuthorContributor(contributors, authorName, now));
    }
    const authorId = authorIds.get(authorName);

    const doc = toArticleDoc(article, categoryId, authorId);
    const updatedAtValue = toUtcDate(article.updatedAt) || now;
    const existing = await articlesCollection.findOne({ slug: doc.slug });
    if (existing && !FORCE) {
      console.log(`[migrate-blog] SKIP existing article (use --force to update): ${doc.slug}`);
      continue;
    }

    if (existing) {
      // Preserve existing workflow status on overwrite so --force never republishes an Archived/Draft doc.
      const { status: _status, ...mutableFields } = doc;
      const nextRevision = Number(existing.revision || 1) + 1;
      const nextStatus = existing.status || 'Published';
      const setFields = {
        ...mutableFields,
        revision: nextRevision,
        updatedAt: updatedAtValue,
        updatedBy: ACTOR,
        revalidationPending: false,
      };
      await articlesCollection.updateOne({ _id: existing._id }, { $set: setFields });
      await revisions.insertOne({
        articleId: existing._id,
        version: nextRevision,
        status: nextStatus,
        snapshot: {
          ...setFields,
          status: nextStatus,
          createdAt: existing.createdAt || now,
          migratedFromFixture: true,
        },
        actor: ACTOR,
        note: 'Updated from checked-in legacy fixture (--force); references remain [NEEDS REVIEW]',
        createdAt: now,
      });
      console.log(`[migrate-blog] UPDATED article (status kept ${nextStatus}): ${doc.slug}`);
    } else {
      const fullDoc = {
        ...doc,
        createdAt: doc.publishedAt || now,
        updatedAt: updatedAtValue,
      };
      const inserted = await articlesCollection.insertOne(fullDoc);
      await revisions.insertOne({
        articleId: inserted.insertedId,
        version: 1,
        status: 'Published',
        snapshot: { ...fullDoc, migratedFromFixture: true },
        actor: ACTOR,
        note: 'Imported from checked-in legacy fixture; references [NEEDS REVIEW]',
        createdAt: now,
      });
      console.log(`[migrate-blog] CREATED article: ${doc.slug}`);
    }
  }

  console.log('\n[migrate-blog] Complete. Verify /blog and both legacy article URLs before enabling KNOWLEDGE_DB_READS=true.');
  await mongoose.disconnect();
}

const isMain = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const articles = loadFixture();
  printPlan(articles);
  if (!RUN) process.exit(0);
  run(articles).catch((error) => fail(error?.message || String(error)));
}

export {
  FIXTURE_PATH,
  loadFixture,
  slugifyCategory,
  headingAnchor,
  toUtcDate,
  sourceTypeFromUrl,
  toCategoryDoc,
  toSections,
  toArticleDoc,
};
