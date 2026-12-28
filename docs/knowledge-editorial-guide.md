# Tumanza Knowledge Library — Editorial & Publishing Guide

**Status:** Draft operational guide for the Tumanza editorial team. Items that require a business-owner decision are marked **[OWNER DECISION]**.

---

## 1. Scope and non-negotiable rules

- The Knowledge Library (`/blog`) publishes educational guides about natural products.
- **Never** invent product information, health claims, research findings, DOIs, reference titles, author identities, reviewer identities, credentials, image sources or licences.
- Every article is **for general education only and is not medical advice, diagnosis or treatment** (this disclaimer is rendered automatically and must never be removed from templates).
- A generated or migrated draft can **never** publish itself. Publication requires an explicit authenticated admin status action, or the scheduler executing a previously human-approved `Scheduled` article.
- Existing storefront, product, order, account and admin functionality is untouched.

---

## 2. Editorial workflow states

Allowed transitions (enforced server-side by `canTransitionArticleStatus` and `/api/admin/knowledge/articles/[id]/status`):

| From | Allowed next states |
| --- | --- |
| `Draft` | `In Review`, `Scheduled`, `Archived` |
| `In Review` | `Draft`, `Scheduled`, `Published`, `Archived` |
| `Scheduled` | `Draft`, `In Review`, `Published`, `Archived` |
| `Published` | `Draft` (unpublish), `Archived` |
| `Archived` | `Draft` |

1. **Draft** — Initial state for every newly created article. Also the initial state for duplicate (`Duplicate as draft`). Editing never changes `status`; status changes always go through the audited status endpoint.
2. **In Review** — Evidence reviewer verifies every citation, claim, dosage statement, safety warning, image attribution and SEO field.
3. **Scheduled** — Requires a future date/time entered in **Asia/Karachi (PKT, UTC+5)**. Stored as a UTC `Date` in MongoDB.
4. **Published** — Visible at `/blog/<slug>` (unless `seo.robots` is `noindex`), added to `/sitemap.xml` and category listings.
5. **Archived** — Not public, excluded from listings/search/sitemap.

Every status change and every save writes an immutable `ArticleRevision` snapshot (`version`, `status`, `snapshot`, `actor`, `note`, `createdAt`).

> **Admin roles:** At present the single existing admin session (`requireAdmin`) authorises all Knowledge endpoints. Separate Author/Editor/Reviewer roles are an **[OWNER DECISION]** (plan §19.5).

---

## 3. Evidence classification and reference verification

### Evidence levels used on section badges

| Badge | Meaning | Plain-language limitation shown to readers |
| --- | --- | --- |
| Traditional use | Long-standing culinary or traditional practice | Not proof of clinical efficacy |
| Laboratory research | In vitro or chemical analysis | Does not demonstrate an effect in humans |
| Animal research | Non-human studies | Dose and metabolism may not translate to humans |
| Human clinical research | Controlled human studies | Small or single trials are signals, not proof; apply to studied population/form only |

Also permitted on references only: `Regulatory guidance`, `Composition / analysis`, `General education`.

### Reference verification checklist

A reference starts as `[NEEDS REVIEW]` (all migrated references default to `[NEEDS REVIEW]`).

Before changing `verificationStatus` to `Verified`, a reviewer must:

1. Open `url` and confirm it resolves to the actual study/guideline (HTTPS preferred).
2. Verify title, authors, journal/publisher, publication date and DOI against the source page.
3. Read the relevant results — not just the abstract title — and confirm they support the exact claim made in the article.
4. Record the specific supported claims in `claimsSupported` (leave empty until verified).
5. Set `verifiedBy` (name of reviewer) and `verifiedAt`.

Only `Verified` references are included in `BlogPosting.citation` JSON-LD. Unverified references still render visibly in the page's **Evidence & Sources** list so readers can inspect them, but are never represented as verified structured citations.

**Optional publication gate:** Setting `KNOWLEDGE_REQUIRE_VERIFIED_REFERENCES=true` makes the server reject `Published` transitions if any reference is not `Verified`. Whether to enable this is an **[OWNER DECISION]** (plan §19.4).

---

## 4. Authors, reviewers and attribution

- Until a named person and their credentials are verified, leave `authorId`/`reviewerId` unset. The template and `BlogPosting` JSON-LD then fall back to `Tumanza Editorial Team` (`Organization` attribution), with **no invented credentials**.
- Set a contributor's `verified` flag to `true` only after verifying their credentials independently. Only `verified` contributors with credentials are rendered as credentials / `Person` structured data.
- For Organization-only attribution (and for migrated articles), `author` displays `Tumanza Editorial Team` and `BlogPosting.author` is an `Organization`. A `Person` in JSON-LD is emitted **only** when a contributor is `verified`, has a name, **and** has a visible biography rendered on the page.
- [OWNER DECISION] Canonical spelling `Tumuru` vs `Tumoro` (plan §19.1). Existing URL `/blog/tumuru-tea-benefits-brewing` must never change.

---

## 5. Images and attribution

Use `POST /api/admin/knowledge/upload` (via **Media & Products** or inline image upload in the admin editor).

- Accepted formats: JPEG, PNG, WebP, AVIF.
- Size limit: **4 MB**.
- Magic bytes are checked (`detectImageSignature`) and decoded by `sharp(buffer).metadata()` — a renamed non-image is rejected.
- Dimension rules: minimum `600×600` for hero images, `400×400` for inline/gallery images, maximum `8000×8000`.
- Output: immutable uniquely hashed files under `UPLOAD_DIR/knowledge/` (default `public/uploads/knowledge/`):
  - `<slug>-<hash>-1200.webp` (quality 82, resized inside 1200×1200)
  - `<slug>-<hash>-1200.jpg` (JPEG fallback)
- Fill **Alt text**, **Source** and **Licence** honestly. Unknown values remain empty — they appear in the admin **Missing image attribution** report, and the UI never invents a source or licence.
- Known asset gap (from audit §19): `/images/shilajit.png` is referenced in `src/lib/seo.ts` and `src/lib/signature.ts` but is **not present** in `public/images/`. Do not link to it in new articles; supply a verified photograph.
- [OWNER DECISION] `UPLOAD_DIR` ownership/permissions (`tumanza` user must be able to write `/var/www/Tumanza/public/uploads/knowledge`), VPS backups for uploaded files, and real photo ownership (plan §19.7).

---

## 6. Draft preview security

- Preview URL: `/blog/preview/<articleId>?token=<token>` generated by `POST /api/admin/knowledge/preview-token` (rate-limited).
- Tokens are HMAC-SHA256 signed with `KNOWLEDGE_PREVIEW_SECRET` (must be ≥ 16 chars, server-only). They contain article id, expiry (max **2 hours**) and `revision`.
- Editing the article increments `revision`, which **revokes previously issued tokens** for that article. Tokens for another article id are rejected.
- Preview pages always emit `robots: { index: false, follow: false }`, no canonical tag, `X-Robots-Tag: noindex, nofollow` and `Cache-Control: private, no-store` headers (see `next.config.js`), plus `Disallow: /blog/preview/` in `robots.txt`. Unauthenticated requests return **404** (never reveal draft existence).

---

## 7. Scheduled publication and VPS cron

- Endpoint: `POST /api/admin/knowledge/run-scheduled`.
- Auth: `Authorization: Bearer <KNOWLEDGE_CRON_TOKEN>` compared with `safeEqual()`. `KNOWLEDGE_CRON_TOKEN` must be **≥ 16 characters** and **different from** `ADMIN_SECRET_TOKEN`. Missing/wrong token → **401**.
- Storage: `scheduledAt` stored in UTC; admin UI accepts `Asia/Karachi` wall time and converts via `karachiLocalToUtcIso` (`+05:00`, no DST in Pakistan).
- Atomic publication: each due article is claimed with a single atomic `findOneAndUpdate({ _id, status: 'Scheduled', scheduledAt: { $lte: now } }, { $set: { status: 'Published', publishedAt: now }, $unset: { scheduledAt: '' }, $inc: { revision: 1 } })`. Overlapping ticks or multiple instances cannot publish the same article twice.
- Downtime catch-up: because due detection is `scheduledAt <= now`, any articles missed during a PM2 restart are published on the next successful tick.
- Revalidation retries: publication writes `status: Published` first (so it is never unpublished by a cache failure). If `revalidateKnowledge()` throws, `revalidationPending` is set to `true` and the next cron tick retries revalidation without changing article status.
- Revision audit: each scheduler publication creates an `ArticleRevision` with `actor: 'scheduler:cron'`.

**Cron is NOT installed by this repository.** To install after owner approval ([OWNER DECISION] §19.6):

1. Add `KNOWLEDGE_CRON_TOKEN=<random-32+-char-secret>` to `/var/www/Tumanza/.env` (owned by `tumanza`, permissions `600`).
2. Confirm `scripts/publish-due-articles.mjs` is deployed (it defaults to `http://127.0.0.1:$PORT/api/admin/knowledge/run-scheduled`, or set `CRON_TARGET_URL`).
3. As user `tumanza`, add to crontab (OS-level cron, independent of PM2 restarts):
   ```cron
   */5 * * * * /usr/bin/node /var/www/Tumanza/scripts/publish-due-articles.mjs >> /var/log/tumanza-knowledge-cron.log 2>&1
   ```
   (Ensure `/var/log/tumanza-knowledge-cron.log` is writable by `tumanza` or use a path under `/var/www/Tumanza/logs/`.)
4. Test manually once with a token-protected `curl` on the server and confirm HTTP 200 JSON.

---

## 8. Migration and public cutover (`KNOWLEDGE_DB_READS`)

Public reads use the verified `src/lib/blog.ts` fallback until **both** are true:

1. The migration script has been run against the target database and verified, **and**
2. `KNOWLEDGE_DB_READS=true` is set on the server.

Migration script (`scripts/migrate-blog-to-knowledge.mjs`):

- **Dry-run (default, no DB access):**
  ```bash
  node scripts/migrate-blog-to-knowledge.mjs
  ```
- **Live run (explicit `MONGO_URI` env + flags required, creates pre-migration JSON backup):**
  ```bash
  MONGO_URI="mongodb://..." node scripts/migrate-blog-to-knowledge.mjs --run --confirm MIGRATE_TUMANZA_BLOG --backup-dir ./backups/blog-migration
  ```
  The script intentionally does **not** load `.env` files by itself, so an unset `MONGO_URI` always aborts rather than silently targeting a database you did not intend.
- Backups are stored under `backups/` (ignored by Git) and never committed. Before any write, full `articles`, `articlecategories`, `articlerevisions`, and `contributors` collections are exported to timestamped JSON.
- Existing MongoDB slugs are **skipped** unless `--force` is passed. Even with `--force`, the document's current workflow `status` is preserved (an Archived or Draft article is never republished by migration).
- Field mapping (plan §15.1):
  - `slug`, `title`, `h1`, `excerpt`, `keywords` (`tags` + `seo.keywords`) copied; `canonical` is `/blog/<slug>`; `metaTitle` has no duplicate `| Tumanza` suffix.
  - `publishedAt` → `publishedAt`, `updatedAt` → `updatedAt`, `evidenceReviewedAt` → `lastReviewedAt`, all stored as UTC `Date` values (timestamps are not reset to migration run time).
  - `category` → upserted `ArticleCategory` with matching slug (`herbs-supplements`, `teas`).
  - `author` → upserted `Contributor` (`role: 'Author'`, `verified: false`, `credentials: []`, empty biography, never invented) linked via `authorId`. Because `verified` is `false`, public attribution stays `Tumanza Editorial Team` / `Organization`.
  - `keyTakeaways` → `sections[0]` (`type: 'quick-answer'`, heading `Quick Answers`, bullet block). Other sections use exact legacy `headingId` anchor rules so TOC links and `#<heading>` anchors match.
  - `heroImage.alt`, `caption`, `source`, `licence` are left **empty** so they appear in the admin missing-metadata warnings and must be completed by an editor.
  - All references copy `label`/`publisher`/`url`/`note` into `ScientificReference` with `verificationStatus: '[NEEDS REVIEW]'`, `claimsSupported: []`, `evidenceClassification: 'General education'`, and a URL-only `sourceType` hint. Structured `citation` JSON-LD is omitted while no references are `Verified`.
  - Every insert/overwrite writes an immutable `ArticleRevision` snapshot (`version` incrementing from the current max `revision`).
- Both legacy URLs are preserved verbatim:
  - `/blog/shilajit-complete-guide-benefits-uses`
  - `/blog/tumuru-tea-benefits-brewing`

### Verification after cutover
- Both legacy URLs return 200 with identical `<link rel="canonical">`.
- Section anchor IDs (`headingToAnchor`) and TOC links match.
- Titles have a single `| Tumanza` suffix (no double suffix).
- `/sitemap.xml` lists published articles and active categories only; no drafts or `/blog/preview/`.

### Rollback
- **Code/read rollback:** set `KNOWLEDGE_DB_READS=false` and restart PM2. Public reads immediately revert to `src/lib/blog.ts` while DB content remains intact.
- **Content rollback:** do **not** restore a full old database snapshot over newer production orders/customers. Revert content by restoring targeted `ArticleRevision` snapshots in admin or via an approved targeted script.

---

## 9. Pre-publication checklist for editors

- [ ] Title, H1 and slug accurate; no medical claims phrased as cures/treatments.
- [ ] `excerpt` written; `lastReviewedAt` set to actual evidence review date.
- [ ] Evidence level set accurately on each section; limitations match badge.
- [ ] Dosage statements only state doses actually studied in cited trials, with safety warnings for pregnancy/breastfeeding, medications and conditions.
- [ ] Every citation checked against checklist in §3; `[NEEDS REVIEW]` items explicitly explained to editor.
- [ ] Author/reviewer either verified contributors or intentionally Organization-attributed.
- [ ] Hero and inline images have descriptive alt text, real source and licence; no irrelevant stock imagery.
- [ ] SEO `metaTitle`, `metaDescription`, `canonical` (`/blog/<slug>`) and `robots` reviewed.
- [ ] Private preview link inspected on desktop and mobile (375px / 768px / 1280px).
- [ ] Transitioned explicitly `Draft → In Review → Published` (or `In Review → Scheduled` for a future publication).
