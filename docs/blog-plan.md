# Tumanza — Natural Products Knowledge Library: Audit & Technical Architecture Plan

**Status:** Read-only audit and implementation plan. No application code, configuration, content, database or deployment was modified.  
**Repository:** `https://github.com/tashfeen635-cmyk/Tumanza`  
**Production website:** `https://tumanza.com`  
**Branch used for this document:** `feature/natural-products-knowledge-library` (created from clean `perf/phase1-ssr-storefront` at `3bb5ef6`)  
**Date:** 2026-12-26

---

## 1. Executive summary

The current `/blog` is a **static, code-defined "Tumanza Journal"** with two long-form articles stored in `src/lib/blog.ts` and rendered by two small server components (`src/app/blog/page.tsx`, `src/app/blog/[slug]/page.tsx`). There is no database model for articles, no admin publishing interface, no category pages, no search, no pagination, no draft/preview workflow, no product links from articles, and no health disclaimer. Articles are compiled into the Next.js build (`generateStaticParams` + `dynamicParams = false`), so publishing a new article requires a code change and redeployment.

The good news is that the existing foundation is compatible with the target architecture: Next.js 16 App Router server rendering, Mongoose with a cached connection, an authenticated admin dashboard with a shared `requireAdmin()` guard, an existing admin image upload endpoint using Sharp and `UPLOAD_DIR`, existing JSON-LD/metadata helpers, dynamic sitemap generation, and PM2 deployments from `main`.

**Recommended approach:** keep `/blog` and both existing article URLs intact, add three new MongoDB collections (`Article`, `Category`, `Contributor`) plus one optional `ArticleRevision` collection for editorial history, render public pages from MongoDB using cached server components, manage content through a new Knowledge section in the existing admin panel, publish via explicit human approval, schedule with VPS cron calling a secret-protected internal endpoint, and revalidate Next.js caches when an article publishes. Existing article content is migrated **only after** scientific references are checked; no reference is assumed verified.

**Critical production risks found:** static build-time-only articles; no role separation in admin auth; raw `JSON.stringify` in JSON-LD script tags; duplicated `| Tumanza` title suffix on article pages; missing `/images/shilajit.png` referenced by code; `Tumuru` vs `Tumoro` naming inconsistency; local-disk uploads ignored by Git with unverified VPS backup; deploy script `scripts/deploy.py` runs `git stash`; no scheduler in the repository; and unverified medical/scientific claims in existing articles.

---

## 2. Verified existing architecture

Every item below was verified by reading repository files only. **No database connection was opened and no production server was accessed.**

### 2.1 Stack and scripts (`package.json`)
- Next.js `^16.4.3`, React `^19.3.1`, TypeScript `^7.0.2`, Tailwind CSS `^3.4.17`, Mongoose `^8.9.5`, Sharp `^0.35.5`, `lucide-react`, `nodemailer`, `web-push`, `dotenv`.
- Scripts: `dev`, `build`, `start`, `check` (`next build`), `typecheck` (`tsc --noEmit`), `smoke` (`node scripts/smoke-test.js`).
- **No ESLint configuration or lint script exists in the repository** — `[NEEDS REVIEW]` if the testing checklist requires ESLint.
- Only one automated test file exists: `tests/finance-calc.test.mjs` (finance calculator unit tests).

### 2.2 Existing blog (`src/app/blog/`, `src/lib/blog.ts`)

| File | Symbol / behaviour | Verified current behaviour |
| --- | --- | --- |
| `src/lib/blog.ts` | `Article`, `ArticleSource`, `articles` | Hard-coded TypeScript array with **2 articles**. Fields: `slug`, `title`, `h1`, `description`, `excerpt`, `category` (plain string), `publishedAt`, `updatedAt`, `evidenceReviewedAt`, `readingTime`, `author` (plain string `'Tumanza Editorial Team'`), `image`, `keywords: string[]`, `keyTakeaways: string[]`, `sections: { heading, paragraphs, bullets? }[]`, `faqs: { question, answer }[]`, `sources: { label, publisher, url, note }[]`. No `tags`, `relatedProducts`, `reviewer`, `evidenceLevel`, DOI, source type, verification status, or health disclaimer. |
| `src/app/blog/layout.tsx` | `metadata`, `BlogLayout` | Imports `./blog.css`. Static title `'Tumanza Journal — Wellness & Organic Living'`, canonical `'/blog'`, description mentions Shilajit, dry fruits, herbs, teas. No dynamic metadata. |
| `src/app/blog/page.tsx` | `BlogHubPage` | Static server component. Maps `articles` into cards with `next/image` (`400x200`, `priority` on first card), category label, `publishedAt`, `readingTime`, excerpt. **No search, category navigation, featured section, pagination, or product discovery.** |
| `src/app/blog/[slug]/page.tsx` | `generateStaticParams`, `generateMetadata`, `ArticlePage`, `headingId` | `export const dynamicParams = false`; `generateStaticParams()` returns only the 2 slugs from `articles`. `generateMetadata()` sets title `` `${article.title} | Tumanza Journal` ``, description, keywords, canonical `/blog/${slug}`, Open Graph (`type: 'article'`, `publishedTime`, `modifiedTime`, `authors`, `tags`, image), Twitter card. Renders TOC, Quick Answers list, sections (`<section id=headingId>`, `<h2>`, `<p>`, `<ul>`), "Evidence & Sources" `<ol>`, `<details>` FAQs, and 2 related-article cards sorted by same category. Emits 3 JSON-LD blocks: `BlogPosting`, `FAQPage`, `BreadcrumbList`. `BlogPosting.author` is `Organization` with name `'Tumanza Editorial Team'`; `citation` maps `sources`. |
| `src/app/blog/blog.css` | Blog styles | Complete hub and article styling (hero, grid, cards, TOC, quick answer, body, sources, FAQ accordion, related cards, mobile breakpoint at `768px`). Reusable as the design base. |

**Verified internal entry points to `/blog`:**
- `src/components/layout/Header.tsx` lines 50 and 126 (`<Link href="/blog">`, active state `pathname === '/blog'`).
- `src/components/layout/Footer.tsx` line 92 (`<Link href="/blog">Journal</Link>`).
- `public/llms.txt` (`Journal: https://tumanza.com/blog`).
- No other file in `src/` links to `/blog/<slug>`; there are **zero links between blog articles and product pages**.

### 2.3 SEO and rendering (`src/app/layout.tsx`, `src/lib/seo.ts`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/components/seo/JsonLd.tsx`)

- `src/app/layout.tsx`: `metadataBase: new URL(getSiteUrl())`, `title.template: '%s | Tumanza'`, root canonical `'/'`, Open Graph/Twitter using `/img/hero.jpg`, `robots: { index: true, follow: true }`, Google Fonts `Marcellus` + `Open_Sans`, `organizationJsonLd()` emitted on **every page** from `src/lib/seo.ts`. `Header`, `Footer`, and dynamic modals are mounted globally.
- `src/lib/site.ts`: `getSiteUrl()` returns `process.env.SITE_URL || 'https://tumanza.com'` with trailing slash removed; `absoluteUrl(path)`; `BRAND` includes Facebook and Instagram `sameAs`.
- `src/lib/seo.ts`: `slugify()` (max 80 chars), `productSlug()` (`slugify(name) + '-' + last 8 chars of ObjectId`), `extractIdSuffixFromSlug()`, `resolveProductImage()` (falls back to `/images/product-pack.jpg`; replaces `unsplash` URLs with `/images/shilajit.png` for Shilajit or `/images/product-pack.jpg`), `organizationJsonLd()`, `breadcrumbJsonLd(items)`, `productJsonLd(product)` (includes `aggregateRating` only when `reviewCount > 0`), `faqJsonLd(faqs)`.
- `src/app/sitemap.ts`: `export const dynamic = 'force-dynamic'`. Emits static routes (`/`, `/products`, `/about`, `/contact`, `/blog`), blog routes from `articles` (`lastModified: new Date(a.updatedAt)`, `changeFrequency: 'monthly'`, `priority: 0.5`), and product routes from `getAllProducts()` with image entries. **No category URLs, no pagination URLs, no status filtering.**
- `src/app/robots.ts`: allows `/`, disallows `/tumanza-control-7x9p` and `/api/`, sitemap `${base}/sitemap.xml`, host `base`.
- `src/components/seo/JsonLd.tsx`: renders `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />`. **Risk:** `JSON.stringify` does not escape `<`, so any future untrusted string containing `</script>` could break out of the script tag.

### 2.4 MongoDB and Mongoose (`src/lib/db.ts`, `src/models/`)

- `src/lib/db.ts`: `connectDB()` caches the Mongoose connection in `global.mongooseCache`, accepts `MONGO_URI`, `MONGODB_URI`, or `DATABASE_URL`, loads `.env`, `.env.production`, and `/var/www/Tumanza/.env` as fallbacks, uses `bufferCommands: false`, `serverSelectionTimeoutMS: 10000`, `connectTimeoutMS: 10000`.
- `src/models/index.ts` exports all 17 models: `Product`, `Order`, `User`, `Review`, `Wishlist`, `Subscriber`, `Revenue`, `Tokens`, `LoginAttempt`, `RateLimit`, `Counter`, `SignatureProduct`, `Setting`, `PushSubscription`, `Expense`, `InventoryPurchase`, `InventoryMovement`, plus `seedData`.
- Hot-reload pattern: `mongoose.models.X || mongoose.model<IX>('X', schema)` used across models; `src/models/SignatureProduct.ts` additionally deletes and recompiles the cached model if a new path is missing.
- Timestamp convention: explicit `createdAt`/`updatedAt` Date fields with `default: Date.now` (for example `Review.ts`, `SignatureProduct.ts`, `Expense.ts`, `InventoryMovement.ts`), **not** Mongoose `{ timestamps: true }`. `src/models/Product.ts` and `src/models/Setting.ts` have no timestamp fields.
- Index conventions verified: `Setting.key` unique (`Setting.ts`); `User.email` unique (`User.ts`); `Review` has `{ userId: 1, productId: 1 }` unique and `{ productId: 1 }` (`Review.ts`); `Tokens.token` unique with TTL `expires: 86400` (`Tokens.ts`). `src/models/Product.ts` defines no explicit indexes beyond `_id`.
- Caching pattern: `src/lib/products.ts` wraps `getAllProducts()` in `unstable_cache(..., ['all-products-cache'], { revalidate: 60, tags: ['products'] })`. `getProductBySlug()` matches trailing `_id` suffix or full ObjectId. Cache invalidation uses `revalidateTag('products', 'default')` and `revalidatePath(...)` in `src/app/api/products/route.ts`, `src/app/api/products/[id]/route.ts`, `src/app/api/categories/route.ts`, `src/app/api/tags/route.ts`, `src/app/api/instagram-feed/route.ts`, and `src/app/api/signature-product/route.ts`.
- `src/models/Setting.ts` stores admin-managed key/value lists used by `/api/categories` (`collection_categories`) and `/api/tags` (`quick_search_tags`).

### 2.5 Admin and authentication (`src/app/tumanza-control-7x9p/`, `src/lib/auth.ts`, `src/app/api/`)

- `src/app/tumanza-control-7x9p/page.tsx`: modular shell wiring 15 sections defined in `src/components/admin/AdminSidebar.tsx` (grouped collapsible sidebar with counts and mobile drawer). Shared primitives in `src/components/admin/admin-ui.tsx`, types in `admin-types.ts`. Login form, 3-failure lockout, `/api/admin/account` session check, `?section=` URL sync, notification bell, toasts, session expiry.
- `src/lib/auth.ts`:
  - `requireAdmin(request)` requires `Authorization: Bearer <token>`, hashes token with SHA-256 (`hashToken`), looks it up in `Token` collection and enforces 24h `ADMIN_TOKEN_TTL_MS`, or accepts `process.env.ADMIN_SECRET_TOKEN` via `safeEqual`.
  - `getStoredAdminCredentials()` reads `Setting` key `admin_credentials` (scrypt `passwordHash` + `salt`) and **takes precedence over** `ADMIN_USERNAME`/`ADMIN_PASSWORD` in env.
  - Helpers: `escapeHtml`, `cleanStr`, `isValidEmail`, `safeEqual`, `hashPassword`, `verifyPassword`, `verifyAdminPassword`, `verifyAdminLogin`, `sanitizeProduct`.
  - **No roles or permissions model exists.** The admin identity is a single shared account. `[NEEDS REVIEW]` if editor/reviewer roles are required.
- `src/app/api/login/route.ts`: validates credentials, uses `src/lib/loginThrottle.ts` (3 failures → 429 + `Retry-After`), creates a 32-byte random token stored hashed in `Token`.
- `src/app/api/logout/route.ts`: deletes the hashed token.
- `src/app/api/admin/account/route.ts`: GET returns username; PUT changes username/password and deletes all tokens.
- All existing write APIs (`/api/products`, `/api/products/[id]`, `/api/categories`, `/api/tags`, `/api/signature-product`, `/api/instagram-feed`, `/api/admin/upload`, etc.) call `requireAdmin(request)` on the server before writing and return 401 otherwise. This is the pattern future knowledge write endpoints must follow.
- `src/app/api/admin/upload/route.ts` (verified in detail in Section 12).

### 2.6 Hosting and deployment (repository evidence only)

| Source | Verified fact |
| --- | --- |
| `ecosystem.config.cjs` | PM2 app `tumanza`, `script: node_modules/next/dist/bin/next`, `args: 'start'`, `instances: 1`, `exec_mode: 'fork'`, `autorestart: true`, `watch: false`, `max_memory_restart: '1G'`, `env_file: .env`, `NODE_ENV: 'production'`. |
| `.github/workflows/deploy.yml` | On push to `main`: SSH via `appleboy/ssh-action@master`, `cd /var/www/Tumanza`, `git pull origin main`, `npm install`, `npm run build`, `chown -R tumanza:tumanza /var/www/Tumanza/.next`, `su -s /bin/bash tumanza -c 'cd /var/www/Tumanza && pm2 restart tumanza || pm2 start ecosystem.config.cjs'`, `pm2 save`. Comment states app must run under `tumanza` user PM2 (`systemd: pm2-tumanza.service`), never root PM2. |
| `.github/workflows/ci.yml` | Node 20, `npm ci`, `npm run check` (= `next build`). |
| `scripts/deploy.py` | Manual Paramiko deploy helper. **Line 33 runs `git stash` before `git pull origin main`** — a risk if uncommitted server-side changes exist. |
| `scripts/diagnose-deploy.py` | Inspects root/tumanza PM2 lists, `pm2-tumanza.service`, and `nginx -T | grep ...`. Confirms Nginx exists on the server but **no Nginx config file is stored in the repository**. |
| `next.config.js` | `compress: true`, `reactStrictMode: true`, `images.formats: ['image/avif', 'image/webp']`, security headers on `/(.*)`, `Cache-Control: public, max-age=31536000, immutable` on `/img/:path*`, `/images/:path*`, `/uploads/:path*`. |
| `.gitignore` | `/public/uploads/*` ignored except `.gitkeep`; `.env`, `.env*.local`, `.env.production` ignored. |
| `.env.example` | Documents `MONGO_URI`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SITE_URL=https://tumanza.com`, `PORT=3000`, `TRUST_PROXY=false`, `ADMIN_SECRET_TOKEN`, `UPLOAD_DIR=/var/www/Tumanza/public/uploads`, VAPID keys. No secrets are printed in this document. |
| Grep of `scripts/`, `.github/`, `ecosystem.config.cjs`, `README.md` | **No cron job, scheduled task, or background worker exists in the repository.** |

`[NEEDS SERVER CONFIRMATION]`: Nginx proxy cache rules, static `/uploads` handling, TLS termination, actual `UPLOAD_DIR` value, crontab entries, backup schedule for `/var/www/Tumanza/public/uploads`, and MongoDB Atlas cluster/backup configuration.

---

## 3. Existing features worth reusing

1. **Server-rendered blog layout and CSS** — `src/app/blog/blog.css` already provides an editorial, mobile-responsive visual language consistent with Tumanza; extend rather than replace.
2. **Article page structure** — TOC, Quick Answers, sections with anchor IDs, `<details>` FAQ accordion, numbered source list, related-article cards in `src/app/blog/[slug]/page.tsx` map cleanly to the new `sections`, `faqs`, and `references` embedded arrays.
3. **Metadata and canonical helpers** — `getSiteUrl()`, `absoluteUrl()`, `breadcrumbJsonLd()`, `faqJsonLd()`, `organizationJsonLd()` in `src/lib/site.ts` and `src/lib/seo.ts`; `generateMetadata` pattern in `src/app/blog/[slug]/page.tsx`.
4. **Dynamic sitemap** — `src/app/sitemap.ts` already runs per request (`force-dynamic`), so switching `articles` to a DB query will update the sitemap automatically on next request (subject to CDN/proxy cache — `[NEEDS SERVER CONFIRMATION]`).
5. **Admin authentication and UI shell** — `requireAdmin()` in `src/lib/auth.ts`, login/throttle/logout APIs, grouped admin sidebar and shared UI primitives in `src/components/admin/`.
6. **Upload infrastructure** — `getUploadsDir()` in `src/lib/uploadPaths.ts`, Sharp in `src/app/api/admin/upload/route.ts`, immutable cache headers in `next.config.js`.
7. **Revalidation pattern** — `revalidatePath` / `revalidateTag` already used across product and settings APIs.
8. **Existing evidence-first writing style** — `src/lib/blog.ts` already distinguishes human trials from laboratory and traditional evidence and includes PubMed/PMC/NIH/EMA sources; this is a strong editorial base to formalise with evidence labels and verification status.

---

## 4. Technical risks and limitations

| # | Risk / limitation | Evidence | Recommended improvement |
| --- | --- | --- | --- |
| 1 | Articles are build-time static; publishing requires code + redeploy | `src/app/blog/[slug]/page.tsx` (`dynamicParams = false`, `generateStaticParams`), `src/lib/blog.ts` | Move articles to MongoDB; public pages become dynamic or ISR with `revalidatePath`/tag invalidation on publish. |
| 2 | Admin has one shared identity; no role separation | `src/lib/auth.ts` (`requireAdmin`), `Setting` key `admin_credentials` | Reuse `requireAdmin` for every write; add role model only if owner requires editor/reviewer separation. Never rely on hiding a UI button. |
| 3 | Unsafe JSON-LD injection surface | `src/components/seo/JsonLd.tsx` uses raw `JSON.stringify` | Escape `<`, `>`, `&`, U+2028/U+2029 (`replace(/</g, '\\u003c')`) before rendering; only emit verified data. |
| 4 | Duplicated title suffix | Root `title.template: '%s | Tumanza'` in `src/app/layout.tsx`; article sets `${article.title} | Tumanza Journal` → renders `... | Tumanza Journal | Tumanza` | Use plain `article.title` (or set `title: { absolute: ... }`) and define a consistent suffix. |
| 5 | No health disclaimer, evidence labels, reviewer identity, or dosage policy | `src/app/blog/[slug]/page.tsx`, `src/lib/blog.ts` | Add mandatory disclaimer block, per-benefit evidence classification, reviewer field, and "no established safe dose" fallback. |
| 6 | No links between knowledge articles and real products | `src/lib/blog.ts`, `src/app/blog/[slug]/page.tsx` | Add `relatedProducts` ObjectId references resolved to live `/product/<slug>` URLs and `productJsonLd`-compatible cards. |
| 7 | Missing referenced image | `src/lib/seo.ts` and `src/lib/signature.ts` reference `/images/shilajit.png`; `public/images/` contains only `himalayan-wellness-collection.png`, `product-pack.jpg`, `showcase.png` | Restore/confirm the asset or change fallback to a verified local file; track in missing-image list. |
| 8 | Naming inconsistency `Tumuru` vs `Tumoro` | `src/lib/blog.ts`, `src/app/about/page.tsx` use `Tumuru`; `src/models/seedData.ts`, `src/app/original-styles.css` use `Tumoro` | Owner decision on canonical spelling; use one spelling across articles, product records, and navigation, with the other as alias/search keyword. |
| 9 | Unverified scientific claims/citations | `src/lib/blog.ts` sources (12 URLs) were **not** fetched or verified during this audit; e.g. a 2026 trial citing PubMed `42930530` and "84+ minerals" marketing copy in `src/lib/signature.ts` | Verify every reference against PubMed/PMC/Crossref/agency sources before migration; mark unresolved `[NEEDS REVIEW]`. |
| 10 | Local-disk uploads not in Git; backup unknown | `.gitignore`, `src/lib/uploadPaths.ts`, `.env.example` | Confirm persistent `UPLOAD_DIR`, ownership (`tumanza` user), backup/restore procedure, and unique immutable filenames. |
| 11 | `scripts/deploy.py` runs `git stash` | `scripts/deploy.py` line 33 | Use `.github/workflows/deploy.yml` for deploys; do not run `deploy.py` when server-side uncommitted work may exist. |
| 12 | No scheduler in repository | Grep of `scripts/`, `.github/`, `ecosystem.config.cjs` | Add VPS cron + secret-protected internal endpoint with atomic DB publication claim. |
| 13 | Search currently client-side product-only | `src/components/modals/SearchOverlay.tsx` filters `allProducts` from StoreContext | Add dedicated server-side article search (MongoDB text index) without breaking existing product search. |
| 14 | No ESLint config | `package.json`, root file list | Decide whether to add ESLint during implementation if required by acceptance checklist. |

---

## 5. Real product inventory

**Source of truth inspected:** `src/models/seedData.ts` (`seedProducts`, 23 entries), `src/models/Product.ts`, `src/models/SignatureProduct.ts`, `src/lib/signature.ts`, `src/components/admin/SignatureProductEditor.tsx`, `src/lib/seo.ts`, `src/app/product/[slug]/page.tsx`.

**Important limitation:** No database connection was opened. The 23 items below are **products defined in source code**, not a confirmed live catalog. Live catalog, prices, images, and ObjectIds require database confirmation — `[NEEDS REVIEW]`. Exact product URLs cannot be listed because `productSlug(product)` in `src/lib/seo.ts` appends the last 8 characters of the MongoDB `_id` to the slugified name; URL pattern is `/product/<name-slug>-<last8ObjectId>`.

Image availability column refers to files actually present in `public/images/` or `public/uploads/`.

### 5.1 Products in `src/models/seedData.ts`

| # | Exact product name | Category | Source | URL | Image availability | Educational article exists? | Further info required |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Organic Almonds | Nuts | `seedData.ts:2` | `/product/organic-almonds-<id8>` `[NEEDS REVIEW]` | `/images/product-pack.jpg` present (generic pack) | No | Live listing, real product photo, origin |
| 2 | Raw Cashews | Nuts | `seedData.ts:3` | pattern above | `/images/showcase.png` present (generic) | No | Live listing, real photo, origin |
| 3 | Roasted Pistachios | Nuts | `seedData.ts:4` | pattern above | `/images/product-pack.jpg` present | No | Live listing, real photo |
| 4 | Brazil Nuts | Nuts | `seedData.ts:5` | pattern above | `/images/showcase.png` present | No | Live listing; description makes selenium/thyroid claim `[NEEDS REVIEW]` |
| 5 | Walnut Halves | Nuts | `seedData.ts:6` | pattern above | `/images/product-pack.jpg` present | No | Live listing, real photo |
| 6 | Macadamia Nuts | Nuts | `seedData.ts:7` | pattern above | `/images/showcase.png` present | No | Live listing, real photo |
| 7 | Pecan Pieces | Nuts | `seedData.ts:8` | pattern above | `/images/product-pack.jpg` present | No | Live listing, real photo |
| 8 | Hazelnut Premium | Nuts | `seedData.ts:9` | pattern above | `/images/showcase.png` present | No | Live listing, real photo |
| 9 | Shilajit Resin | Herbs & Supplements | `seedData.ts:10` | pattern above | `/images/shilajit.png` **missing from `public/images/`** | Partial topic coverage: `shilajit-complete-guide-benefits-uses` (no product link) | Live listing, real photo, batch lab report, resolve "84+ minerals" claim |
| 10 | Shilajit Capsules | Herbs & Supplements | `seedData.ts:11` | pattern above | `/images/shilajit.png` **missing** | Partial topic coverage as above (no capsule-specific article) | Live listing, capsule composition/lab test |
| 11 | Ashwagandha | Herbs & Supplements | `seedData.ts:12` | pattern above | `/images/product-pack.jpg` present | No | Live listing, real photo, part used |
| 12 | Panax Ginseng | Herbs & Supplements | `seedData.ts:13` | pattern above | `/images/showcase.png` present | No | Live listing, species/part |
| 13 | Triphala | Herbs & Supplements | `seedData.ts:14` | pattern above | `/images/product-pack.jpg` present | No | Live listing, composition |
| 14 | Boswellia | Herbs & Supplements | `seedData.ts:15` | pattern above | `/images/showcase.png` present | No | Live listing, resin specification |
| 15 | Maca Root | Herbs & Supplements | `seedData.ts:16` | pattern above | `/images/product-pack.jpg` present | No | Live listing, origin |
| 16 | Gotu Kola | Herbs & Supplements | `seedData.ts:17` | pattern above | `/images/showcase.png` present | No | Live listing; stock marked Out of Stock in seed |
| 17 | Tumoro Wild Thyme Tea | Teas | `seedData.ts:18` | pattern above | `/images/product-pack.jpg` present | Partial topic coverage: `tumuru-tea-benefits-brewing` (spelling mismatch, no product link) | Resolve `Tumoro`/`Tumuru`, live listing, real photo |
| 18 | Tumoro Tea Loose Leaf | Teas | `seedData.ts:19` | pattern above | `/images/showcase.png` present | Partial topic coverage as above | Resolve spelling, live listing, real photo |
| 19 | Honey Roast Mix | Mixes & Butters | `seedData.ts:20` | pattern above | `/images/product-pack.jpg` present | No | Live listing, ingredient list, honey source |
| 20 | Trail Mix Deluxe | Mixes & Butters | `seedData.ts:21` | pattern above | `/images/showcase.png` present | No | Live listing, ingredient percentages |
| 21 | Mixed Nut Butter | Mixes & Butters | `seedData.ts:22` | pattern above | `/images/product-pack.jpg` present | No | Live listing, ingredients; description says "single-ingredient" but name implies mixed — `[NEEDS REVIEW]` |
| 22 | Turmeric Curcumin | Spices | `seedData.ts:23` | pattern above | `/images/showcase.png` present | No | Live listing, curcumin percentage |
| 23 | Cinnamon (Dal Chini) | Spices | `seedData.ts:24` | pattern above | `/images/product-pack.jpg` present | No | Live listing, species (Ceylon vs cassia) |

### 5.2 Signature product (separate model)

| Exact product name | Source | Category | URL | Image availability | Educational article exists? | Further info required |
| --- | --- | --- | --- | --- | --- | --- |
| `Tumanza Shilajit` (default `mainHeading` in `src/lib/signature.ts:10`); editor fallback `'Tumanza Shilajit Gold'` / `'Tumanza Pure Shilajit Gold Resin'` in `src/components/admin/SignatureProductEditor.tsx:72,82` | `src/models/SignatureProduct.ts`, `src/lib/signature.ts`, `src/app/api/signature-product/route.ts` | `Signature Product` | Displayed on home/signature section; also exposed via `/api/signature-product` and `SearchOverlay` as modal product (`_id: 000000000000000000000001`) | `config.images?.[0] || '/images/shilajit.png'` — **`/images/shilajit.png` missing**; `public/uploads/` contains many `product-*.jpg/png` Shilajit uploads | Partial topic coverage via `shilajit-complete-guide-benefits-uses` (no link to signature product) | Confirm live name, real image, exact hash/lab verification, consistent naming across `signature.ts` and editor |

### 5.3 Actual products vs educational topics

**General educational topics with no exact storefront product found in repository:** edible oils, seeds as standalone SKUs (only mentioned inside `Trail Mix Deluxe` description), dry fruits beyond nuts, generic herbal remedies, nutrition guides. Do **not** create product links for these until the owner confirms live SKUs. Category vocabulary actually configured in code: `PRODUCT_CATEGORIES` in `src/lib/constants.ts` = `Nuts`, `Herbs & Supplements`, `Teas`, `Mixes & Butters`, `Spices`; overridable at runtime via `Setting` key `collection_categories` (`src/app/api/categories/route.ts`). Quick-search tags default: `Almonds`, `Seeds`, `Herbs`, `Tea`, `Shilajit` (`src/app/api/tags/route.ts`, `src/context/StoreContext.tsx`).

---

## 6. Existing article URL inventory

Both URLs are served from `src/lib/blog.ts` via `generateStaticParams()` in `src/app/blog/[slug]/page.tsx` and listed in `src/app/sitemap.ts`.

| # | Existing URL | Content source | Current images | Current metadata | Proposed DB representation | Missing information | Migration risks |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `/blog/shilajit-complete-guide-benefits-uses` | `src/lib/blog.ts:29-179` | `/images/product-pack.jpg` (card `400x200`, hero `800x400`, alt = `article.title`) | `title`: `'Shilajit in Pakistan: Benefits, Uses, Dosage & Quality Guide'`, `h1`: `'Shilajit: The Complete Guide to Benefits, Uses & Quality in Pakistan'`, `description`, `keywords` (7), canonical `/blog/shilajit-complete-guide-benefits-uses`, OG article type, Twitter large image, `BlogPosting` + `FAQPage` + `BreadcrumbList` JSON-LD, `author: 'Tumanza Editorial Team'` (Organization) | `Article` with `slug` unchanged; 6 existing `sections` → typed sections; 5 `faqs`; 6 `sources` → `references` with `[NEEDS REVIEW]` until checked; `keyTakeaways` → Quick Answer section; `relatedProducts` → Tumanza Shilajit / Shilajit Resin / Shilajit Capsules `[NEEDS REVIEW]` | Verified source/doi/author/evidence-classification for 6 references; named author & reviewer; health disclaimer; product links; proper subject-specific image + alt/caption/licence; `lastReviewedAt` | Citation accuracy (including human-trial claims and "studied dose" language) must be re-checked before migration; preserve exact slug, canonical, published/modified dates, internal anchor links `#sources`, `#faq`, and TOC heading IDs. |
| 2 | `/blog/tumuru-tea-benefits-brewing` | `src/lib/blog.ts:180-323` | `/images/showcase.png` (card + hero, alt = `article.title`) | `title`: `'Tumuru (Wild Thyme) Tea: Benefits, Brewing & Buying Guide'`, `h1`: `'Tumuru (Wild Thyme) Tea: The Hidden Gem of Gilgit-Baltistan'`, `description`, `keywords` (7), canonical `/blog/tumuru-tea-benefits-brewing`, same JSON-LD pattern, `author: 'Tumanza Editorial Team'` | `Article` with `slug` unchanged; 5 `sections`; 5 `faqs`; 6 `sources` → `references` `[NEEDS REVIEW]`; `relatedProducts` → Tumoro Wild Thyme Tea / Tumoro Tea Loose Leaf `[NEEDS REVIEW]` | Reference verification (including 2026 trial PubMed `42930530`), `Tumuru`/`Tumoro` naming decision, author/reviewer, disclaimer, subject-specific image metadata | Same as above plus spelling reconciliation with product names in `src/models/seedData.ts:18-19` without changing the existing URL slug. |

---

## 7. Proposed MongoDB schemas

**Smallest maintainable design:** three primary collections (`articles`, `categories`, `contributors`) plus one justified audit collection (`articlerevisions`). Register in `src/models/index.ts` using the existing `mongoose.models.X || mongoose.model(...)` pattern and explicit `createdAt`/`updatedAt` Date fields to match `src/models/` conventions.

### A. `Article` (`src/models/Article.ts`)

```ts
export type ArticleStatus = 'Draft' | 'In Review' | 'Scheduled' | 'Published' | 'Archived';
export type EvidenceLevel = 'Traditional use' | 'Laboratory research' | 'Animal research' | 'Human clinical research';

interface ArticleSection {
  sectionId: string;          // stable anchor ID
  heading: string;
  slug: string;               // TOC anchor
  type: 'quick-answer' | 'standard' | 'how-to' | 'comparison' | 'safety' | 'faq' | 'references' | 'related-products';
  content: ContentBlock[];     // structured blocks, no raw HTML
  images: ArticleImage[];
  tables: ArticleTable[];
  callouts: ArticleCallout[];
  evidenceLevel?: EvidenceLevel; // required for any benefit/health claim section
  displayOrder: number;
}
```

- **Top-level fields:** `title`, `slug`, `h1`, `excerpt`, `heroImage: ArticleImage`, `categoryId: ObjectId | null` (ref `Category`), `tags: string[]`, `relatedProducts: { productId: ObjectId; label?: string }[]` (ref `Product`), `authorId: ObjectId | null` (ref `Contributor`), `reviewerId: ObjectId | null` (ref `Contributor`), `status`, `sections`, `faqs`, `references`, `seo` (`metaTitle`, `metaDescription`, `canonical`, `ogImage`, `keywords`, `robots`), `publishedAt: Date | null`, `scheduledAt: Date | null` (**UTC**), `lastReviewedAt: Date | null`, `createdAt`, `updatedAt`, `createdBy`, `updatedBy`, `legacySource?: 'blog.ts'`.
- **`ArticleImage`:** `{ url, storageKey?, alt, caption?, source?, licence?, width?, height?, format?, displayOrder }`. All strings length-limited; URL restricted to local `/uploads/...`, `/images/...`, or explicit approved `https://` domains.
- **`ArticleFaq`:** `{ question, answer, displayOrder }`.
- **`ScientificReference`:** `{ title, authors: string[], publication, publicationDate?, doi?, url, sourceType: 'pubmed' | 'pmc' | 'crossref' | 'government' | 'who' | 'journal' | 'regulator' | 'other', evidenceClassification: EvidenceLevel | 'regulatory guidance' | 'review', claimsSupported: string[], verificationStatus: 'Verified' | '[NEEDS REVIEW]' | 'Unverified', verifiedAt?: Date, verifiedBy?: string }`.
- **`ContentBlock` (safe rich content):** discriminated union — `{ type: 'paragraph', text }`, `{ type: 'bullets', items: string[] }`, `{ type: 'orderedList', items: string[] }`, `{ type: 'table', headers: string[], rows: string[][] }`, `{ type: 'callout', tone: 'note' | 'warning' | 'evidence', title?, text }`, `{ type: 'image', image: ArticleImage }`, `{ type: 'productLink', productId: ObjectId }`. Plain text/strings only; rendered by React components (no `dangerouslySetInnerHTML`).

**Embedded vs referenced:**
- **Embed** `sections`, `images`, `faqs`, `references`, `seo`, `tags`, `relatedProducts` descriptors: they are always read with the article, guaranteeing one query per SSR render and atomic document updates. Arrays stay bounded (e.g. max 30 sections, 20 FAQs, 30 references, 20 images).
- **Reference via ObjectId:** `categoryId` → `Category` (shared category page metadata, rename once), `authorId`/`reviewerId` → `Contributor` (shared bios/credentials), `relatedProducts[].productId` → `Product` (live name, price, stock, image, and `productSlug` resolved at render time; stale links filtered out). Do not duplicate product price/URL in the article.

**Indexes:**
- `articles`: `{ slug: 1 }` **unique**; `{ status: 1, publishedAt: -1 }`; `{ categoryId: 1, status: 1, publishedAt: -1 }`; `{ status: 1, scheduledAt: 1 }` (for due-article cron query); `{ lastReviewedAt: -1 }`; text index `{ title: 'text', excerpt: 'text', tags: 'text', 'sections.heading': 'text' }` (plus flattened search text field for section body if needed, with weights title > excerpt > tags > body).
- `categories`: `{ slug: 1 }` unique; `{ active: 1, displayOrder: 1 }`.
- `contributors`: `{ slug: 1 }` unique (sparse if optional).

**Duplicate slug prevention:** unique index on `articles.slug` plus server-side slug generation from `title` using `slugify()` in `src/lib/seo.ts`, appending a short numeric suffix on collision for new drafts. **Slugs are immutable once `status === 'Published'`** so existing URLs never change; renaming requires a separate human-approved redirect procedure (`[NEEDS REVIEW]` if redirects are desired).

**Category and product relationships:** `Category` is a separate collection because category pages need their own description, image, SEO metadata, and display order. `relatedProducts` uses ObjectId references to `Product` because product URLs depend on `_id` (`src/lib/seo.ts:productSlug`), prices/stock change, and no product data should be duplicated. A future `Product → "Appears in knowledge articles"` reverse lookup can query `articles` by `relatedProducts.productId` using a multikey index if needed.

### B. `Category` (`src/models/ArticleCategory.ts`)

`name`, `slug` (unique), `description`, `image: ArticleImage`, `seo` (`metaTitle`, `metaDescription`, `canonical`, `ogImage`), `parentId: ObjectId | null` (self-reference, optional hierarchy), `displayOrder`, `active: boolean`, `createdAt`, `updatedAt`. Seed only categories matching real editorial topics (Herbs & Supplements, Teas, Nuts & Seeds, Spices, Dry Fruits, Oils, Nutrition & Traditional Food) after owner approval — do not auto-create empty category pages.

### C. `Contributor` (`src/models/Contributor.ts`)

`name`, `slug` (unique), `biography`, `profileImage`, `credentials: string[]`, `role: 'Author' | 'Reviewer' | 'Editor'`, `profileUrl?`, `verified: boolean`, `createdAt`, `updatedAt`. **No credentials are invented**; until real people are confirmed, use `'Tumanza Editorial Team'` as an Organization author (matching existing `src/lib/blog.ts`) and leave `reviewerId` null.

### D. `ArticleRevision` (optional but recommended for Phase 8)

`articleId` (ref `Article`), `version: number`, `status`, `snapshot: Article` (full embedded document snapshot), `actor`, `note`, `createdAt`; unique index `{ articleId: 1, version: 1 }`. **Technical reason:** the published `Article` document is overwritten on each edit, so editorial approval history, "who published what", and content rollback cannot be reconstructed without an immutable revision log. Without human approval/audit requirements this collection can be deferred.

---

## 8. Article content architecture

### 8.1 One reusable, configurable article template

Render **only sections with valid, non-empty content** in `displayOrder`; do not force all 20 sections into every article. Supported section types (configurable in admin):

1. Quick Answer (`quick-answer`)
2. Product Introduction (`standard`)
3. Identification and Appearance (`standard`)
4. Geographical Origin (`standard`)
5. History and Traditional Uses (`standard`)
6. Composition and Nutritional Information (`standard` / `comparison`)
7. Potential Benefits (`standard` — every benefit block carries `evidenceLevel`)
8. Scientific Evidence (`standard` — links to `references`)
9. How to Use (`how-to`)
10. Dosage Information (`standard` — research doses vs consumer guidance clearly separated)
11. Preparation Methods (`how-to`)
12. Side Effects (`safety`)
13. Allergies (`safety`)
14. Medication Interactions (`safety`)
15. Quality and Authenticity (`standard`)
16. Processing and Extraction (`standard`)
17. Storage and Shelf Life (`standard`)
18. Frequently Asked Questions (`faq` — renders from `faqs`)
19. References and Further Reading (`references` — renders from `references`)
20. Related Tumanza Products (`related-products` — renders from `relatedProducts`)

The existing `src/app/blog/[slug]/page.tsx` already renders Quick Answers, sections, sources, and FAQs; extend it with evidence badges, tables, callouts, inline images/captions, related products, and a mandatory disclaimer, while preserving existing anchor IDs (`headingId()` in `src/app/blog/[slug]/page.tsx`) for migrated articles.

### 8.2 Evidence classification

| Classification | Meaning | Limitation to display to readers |
| --- | --- | --- |
| Traditional use | Long-standing culinary or traditional practice; may be supported by regulator monographs (e.g. EMA HMPC). | Not proof of clinical efficacy; traditional use does not establish a medicinal effect. |
| Laboratory research | In vitro / cell / chemical analysis. | Does not demonstrate effect in humans or whole organisms. |
| Animal research | In vivo non-human studies. | Dose and metabolism may not translate to humans. |
| Human clinical research | Controlled human studies/trials; note sample size, design, funding, and population. | Small or single trials are signals, not proof; results apply to the studied population and product form only. |

**Rules:** Every health-related benefit statement must carry one classification label and link to at least one `ScientificReference`. Never describe laboratory or animal results as proven human benefits. No disease cure, prevention, or treatment claims without appropriate scientific and regulatory support.

### 8.3 Dosage and safety rules

- Never invent dosages; distinguish "dose used in a cited human study" from "general consumer recommendation".
- When evidence is insufficient or product standardisation is unknown, display: *"No established safe dose can be recommended from the available evidence. Consult a qualified healthcare professional."*
- Safety block must be relevant to the substance: side effects, allergies, medication interactions, pregnancy, breastfeeding, children, contamination/heavy metals, and product quality. Omit irrelevant warnings rather than adding boilerplate fear text.
- **Every article includes an appropriate health information disclaimer**, for example: *"This article is for general education only and is not medical advice, diagnosis, or treatment. Consult a qualified healthcare professional before using any herbal or nutritional product, especially if you take medication, are pregnant or breastfeeding, or have a medical condition."*

---

## 9. Frontend architecture

Mobile-first, editorial, premium, natural, and consistent with Tumanza branding (`Marcellus` headings + `Open_Sans` body from `src/app/layout.tsx`, existing CSS variables and `src/app/blog/blog.css`). Minimal client-side JavaScript; server components by default.

### A. Main listing `/blog` (`src/app/blog/page.tsx`)
- Editorial hero introducing **Tumanza Natural Products Knowledge Library** (replacing "TUMANZA JOURNAL" eyebrow while keeping the route and navigation link intact).
- Search form (`GET /blog?q=...&category=...&page=...` or debounced client URL update) searching `title`, `excerpt`, `tags`, and category (and article body via MongoDB text index). Reuse no existing search index — product search in `src/components/modals/SearchOverlay.tsx` is client-side over `allProducts` and is unrelated.
- Category navigation chips/links to `/blog/category/<slug>`; category list from `categories` collection (active only).
- Featured articles block, recently published grid, product-related discovery (topics linking to related Tumanza products), empty-search state, and pagination (`page` param, 9–12 per page, canonical/rel handling for page 1).
- Server-rendered result cards using `next/image` with descriptive `alt`, category, published/reviewed dates, and reading time computed from content (not hard-coded).

### B. Category pages `/blog/category/[slug]` (new; preserves existing URLs)
- Category introduction, category image, breadcrumb (`Home › Knowledge Library › <Category>`), related published articles, category-specific metadata and canonical, `BreadcrumbList` JSON-LD.
- Unknown/inactive categories return `notFound()`.

### C. Reusable article template `/blog/[slug]` (`src/app/blog/[slug]/page.tsx`)
- Published articles only; `notFound()` for Draft, In Review, Scheduled, Archived, or missing.
- Hero image with caption/source, title and `h1`, short introduction, author/reviewer names and verified credentials (where available), published and `lastReviewedAt` dates, computed reading time, sticky/compact table of contents, Quick Answer, configured sections with evidence labels, captioned images and accessible tables, FAQs, references with external `rel="noopener noreferrer"`, related articles, related Tumanza product cards linking to `/product/${productSlug(product)}`, and health disclaimer.
- Semantic HTML (`<article>`, `<header>`, `<nav aria-label="On this page">`, `<section>`, `<table>`, `<time dateTime>`), readable line length (`max-width` ~720px for body), restrained animation, and `prefers-reduced-motion` support.

### D. Authenticated draft preview
- `/blog/preview/[id]` (or `/blog/preview/[token]`) server component that validates either an active `requireAdmin()` session or a **short-lived, single-article, signed preview token** stored hashed in a DB collection or HMAC-signed with an expiry (e.g. 2 hours) and revocation check.
- Public pages must never show non-published articles; preview routes always emit `robots: { index: false, follow: false }` and a `noindex` header; preview links are never added to `/sitemap.xml` or to public listing pages.
- Drafts are **excluded** from `/blog`, `/blog/category/[slug]`, `/sitemap.xml`, and search results.

---

## 10. Admin management architecture

Integrate a **Knowledge** group into the existing sidebar (`src/components/admin/AdminSidebar.tsx`) without altering existing sections or authentication. New views under `src/components/admin/knowledge/`: `AdminKnowledgeArticlesView.tsx`, `AdminArticleEditor.tsx`, `AdminArticleCategoriesView.tsx`, `AdminContributorsView.tsx` — built with `src/components/admin/admin-ui.tsx` primitives.

**Required capabilities:**
- Article CRUD, save draft, live preview, publish, schedule publication, unpublish, archive, duplicate.
- Category management and author/reviewer management.
- Related product picker backed by live `Product` data (using `getAllProducts()` or `/api/products`), searchable by name/category.
- SEO metadata editor (`metaTitle`, `metaDescription`, `canonical`, `ogImage`, `keywords`, `robots`).
- Review date (`lastReviewedAt`), reference manager with verification status, image gallery manager with alt/caption/source/licence.
- Filters by status, category, date; visible warnings for incomplete evidence, missing disclaimer, or unverified references before publication.

**Explicit publishing workflow:** `Draft → In Review → Scheduled → Published → Archived`. Every new or generated article starts as `Draft`. **A generated article must never publish itself.** Transition to `Published` requires an explicit authenticated human action (or the scheduler executing a previously human-approved `Scheduled` article). Server rejects direct publication of articles with `verificationStatus !== 'Verified'` on cited health claims if owner enables this gate `[NEEDS REVIEW]`.

**Proposed admin APIs (all new, all under `/api/admin/knowledge/`):**
- `GET/POST /api/admin/knowledge/articles` (list with filters / create draft)
- `GET/PUT/DELETE /api/admin/knowledge/articles/[id]`
- `POST /api/admin/knowledge/articles/[id]/status` (explicit status transitions with validation)
- `GET/POST/PUT/DELETE /api/admin/knowledge/categories` and `[id]`
- `GET/POST/PUT/DELETE /api/admin/knowledge/contributors` and `[id]`
- `POST /api/admin/knowledge/preview-token` (creates short-lived preview token)
- `POST /api/admin/knowledge/upload` (image upload; see Section 12)
- `POST /api/admin/knowledge/revalidate` (internal revalidation helper, admin-auth + secret gated)

**Security on every write endpoint:**
1. `requireAdmin(request)` from `src/lib/auth.ts` (and role check if a role model is later introduced).
2. Strict server-side validation with length limits, enum checks, ObjectId checks (`mongoose.isValidObjectId`), and numeric bounds.
3. Sanitise structured content (allowlisted block types only; no raw HTML; if rich text is added later, server-side sanitisation with an allowlist of `<p>, <br>, <strong>, <em>, <ul>, <ol>, <li>, <blockquote>, <h3>, <h4>, <a href>` and allowed attributes `href, title, target, rel`; reject `style`, `on*`, `<script>`, `<iframe>`, `<svg>`, `javascript:` URLs).
4. Reject unauthorized publication state transitions and invalid `status` values.
5. Enforce content/image limits (max sections, paragraphs, FAQs, references, 4MB images, bounded URL allowlist) and rate limiting on upload/preview endpoints.
6. Escape `<` in JSON-LD output (`src/components/seo/JsonLd.tsx`).

---

## 11. Publishing and scheduling strategy

**Recommended mechanism: Linux cron on the existing Hostinger VPS running as the `tumanza` user**, calling a secret-protected internal Next.js route handler (e.g. `POST /api/admin/knowledge/run-scheduled`). No new service, queue, or dependency is introduced.

1. **Storage:** `scheduledAt` stored as UTC `Date` on `Article`; `status: 'Scheduled'`. Cron runs every 5 minutes (`*/5 * * * *`).
2. **Time calculation & timezone:** admin interface displays and accepts `Asia/Karachi` (matches `CONTACT_INFO.hours` in `src/lib/constants.ts`, PKT); server converts to UTC before saving. Confirm no other established timezone convention `[NEEDS SERVER CONFIRMATION]`.
3. **Due detection:** query `{ status: 'Scheduled', scheduledAt: { $lte: new Date() } }`.
4. **Duplicate prevention:** single atomic `Article.findOneAndUpdate({ _id, status: 'Scheduled', scheduledAt: { $lte: now } }, { $set: { status: 'Published', publishedAt: now }, $unset: { scheduledAt: '' } }, { new: true })`. Even if two cron ticks or multiple Node instances overlap, only one update matches.
5. **Downtime:** if PM2 is restarting when cron fires, the HTTP call fails and is logged; on the next successful tick, the same `$lte: now` query catches up all missed articles (no jobs lost). Add a simple failure counter/alert via existing logging or `src/lib/push.ts` if desired.
6. **Retries:** revalidation failure after DB publication is retried in-process once and on the next tick via a `revalidationPending` flag on the article; status remains `Published` so the article is never double-published.
7. **Sitemap & cache revalidation:** on publication, call shared helper `revalidateKnowledge(article)` that executes `revalidatePath('/blog')`, `revalidatePath('/blog/category/[slug]', 'page')` (or specific category path), `revalidatePath('/blog/[slug]', 'page')` and `revalidatePath('/blog/' + slug)`, `revalidatePath('/sitemap.xml')`, and `revalidateTag('knowledge-articles')`. Because `src/app/sitemap.ts` is `force-dynamic`, status filtering immediately removes drafts and adds published articles.
8. **Authentication of cron:** `Authorization: Bearer <KNOWLEDGE_CRON_TOKEN>` compared with `safeEqual()` against a server-only env variable (never exposed to clients, never committed). Route must return 401 on mismatch. Use a separate secret from `ADMIN_SECRET_TOKEN` so revocation is independent. `[NEEDS SERVER CONFIRMATION]` for adding the env variable to `/var/www/Tumanza/.env` as user `tumanza`.
9. **PM2 restarts:** cron belongs to the OS, not PM2, so `pm2 restart` does not create or remove scheduled tasks. `ecosystem.config.cjs` has `instances: 1`, avoiding duplicate app workers; if scaled later, the atomic DB claim still prevents duplicates.
10. **Alternative considered:** a persistent background worker inside PM2 would need a second PM2 process and memory under `max_memory_restart: '1G'`, adding operational cost and restart edge cases; cron is simpler for 5-minute granularity.

---

## 12. Image management architecture

### 12.1 Verified current upload implementation

| Aspect | Verified fact | Source |
| --- | --- | --- |
| Authorization | `requireAdmin(request)` → 401 | `src/app/api/admin/upload/route.ts:12-15` |
| Accepted MIME | `image/jpeg`, `image/jpg`, `image/png`, `image/webp`, `image/gif`, `image/avif` (MIME string only) | `src/app/api/admin/upload/route.ts:24-38` |
| Size limit | `4 * 1024 * 1024` (4 MB) | `src/app/api/admin/upload/route.ts:40-43` |
| Processing | `sharp(buffer).resize(1200, 1200, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80, progressive: true })` | `src/app/api/admin/upload/route.ts:55-58` |
| Destination | `getUploadsDir()` = `process.env.UPLOAD_DIR` resolved, else `path.join(process.cwd(), 'public', 'uploads')`; filename `product-${Date.now()}-${rand}.jpg`; returns `/uploads/${filename}` | `src/lib/uploadPaths.ts`, `src/app/api/admin/upload/route.ts:45-61` |
| Persistence | `/public/uploads/*` ignored by Git except `.gitkeep`; `.env.example` recommends `UPLOAD_DIR=/var/www/Tumanza/public/uploads`; many `product-*.jpg` files exist locally | `.gitignore`, `.env.example`, `public/uploads/` |
| Caching | `Cache-Control: public, max-age=31536000, immutable` on `/uploads/:path*` | `next.config.js` |
| Next.js image config | `formats: ['image/avif', 'image/webp']`, device/image sizes configured; no custom `remotePatterns` | `next.config.js` |

**Gaps:** no magic-byte/content signature check (only MIME + Sharp decode), no dimension/minimum-resolution check, no WebP/AVIF variants generated (Next.js optimises on demand), no metadata (alt/caption/source/licence/dimensions), no knowledge-specific upload path or delete/replace flow, and no verified VPS backup policy. `[NEEDS SERVER CONFIRMATION]` for `UPLOAD_DIR`, ownership, and backups.

### 12.2 Recommended knowledge image workflow

1. Add a dedicated `POST /api/admin/knowledge/upload` reusing `getUploadsDir()` and same 4 MB limit (do **not** change the existing storefront upload endpoint in this phase).
2. Validate MIME allowlist **and** file contents via `sharp(buffer).metadata()` (format, width, height); reject width/height below 600px for hero images or above 8000px; reject malformed images.
3. Generate optimised WebP (and optional AVIF) variants with unique immutable filenames such as `knowledge/<article-slug>-<hash>-1200.webp` plus a JPEG fallback, using `sharp`; store metadata width/height/format.
4. Persist descriptive metadata in `ArticleImage` (URL, storage key, alt, caption, source attribution, licence information, dimensions, format, displayOrder). **Do not invent licences or sources** — unknown values remain empty and appear on the owner's missing-metadata list.
5. Render with `next/image` (`sizes`, responsive `fill` or explicit width/height, `loading="lazy"` except priority hero, no CLS).
6. **Content rules:** relevant real subject; accurate alt text; caption where useful; source attribution and licence; appropriate dimensions. No irrelevant stock images, fabricated scientific diagrams, or misleading AI-generated images.
7. Maintain a **missing-image and missing-attribution list** for the owner. Known gaps now: `/images/shilajit.png` referenced in `src/lib/seo.ts` and `src/lib/signature.ts` but absent from `public/images/`; both existing articles use generic `/images/product-pack.jpg` and `/images/showcase.png` with `alt = article.title`.
8. **VPS implications:** uploaded files are local disk and not tracked in Git; `/var/www/Tumanza/public/uploads` must be writable by the `tumanza` user, excluded from deployment overwrites (deploy does `git pull`, which does not delete ignored files), included in VPS backups, and served with immutable cache headers only because filenames are unique.

---

## 13. SEO, AEO and GEO strategy

### 13.1 Technical SEO
- Server-rendered article and listing content from MongoDB (no client-side fetching for core content).
- Unique per-article `generateMetadata`: `title`, `description`, `keywords`, `alternates.canonical` (`/blog/<slug>`), Open Graph (`type: 'article'`, `publishedTime`, `modifiedTime`, `authors`, `images`), Twitter summary_large_image.
- Fix double `| Tumanza` title suffix caused by `src/app/layout.tsx` `title.template` + `src/app/blog/[slug]/page.tsx`.
- Canonical URLs: `/blog`, `/blog/category/<slug>`, `/blog/<slug>?page=n` (page 1 canonical to base URL; other pages self-canonical), no canonical on preview routes.
- Breadcrumb navigation visible in UI and JSON-LD; clean slugs preserved for existing articles; category slugs lowercase hyphenated.
- Dynamic XML sitemap (`src/app/sitemap.ts`) including only `Published` articles and active categories; `lastModified` from `updatedAt`, proper image entries where available.
- Robots directives (`src/app/robots.ts` already disallows admin and `/api/`); preview/draft routes `noindex, nofollow`; validate `robots` metadata on paginated/search results (`noindex` on `?q=` search pages to avoid thin duplicate results).
- Responsive `next/image`, descriptive alt text, stable anchor IDs, efficient pagination.

### 13.2 Structured data
- Emit `BlogPosting` (or `Article`) only for visible, published content: `headline`, `description`, `image`, `datePublished`, `dateModified`, `author` (`Organization` until a real person is verified; `Person` only with verified author info and visible bio), `publisher` (`Organization` — **already emitted globally in `src/app/layout.tsx` via `organizationJsonLd()`, so do not duplicate a second Organization block on article pages**), `citation` from **verified** references only.
- `BreadcrumbList` matching visible breadcrumbs; `FAQPage` only for FAQs visible on the page; `ItemList` for listing pages if useful.
- Escape `<` in `src/components/seo/JsonLd.tsx`.
- **Never** emit fabricated ratings, reviews, medical endorsements, or author credentials.

### 13.3 AEO (Answer Engine Optimisation)
- Clear Quick Answer at the top of each article; concise definitions in the Product Introduction.
- Question-based FAQ headings matching real user questions; accurate, non-speculative answers.
- Comparison tables (e.g. traditional use vs evidence level, product forms, brewing methods), step-by-step preparation instructions, consistent terminology (`Tumuru`/`Tumoro` resolved).
- Evidence labels next to every benefit claim so summaries cannot overstate laboratory or animal data.

### 13.4 GEO (Generative Engine Optimisation)
- Clear publisher identity (`Tumanza`, NAP in `src/lib/constants.ts`, `public/llms.txt`, `organizationJsonLd()`).
- Verifiable named author/reviewer only when real people and credentials are supplied; otherwise transparent editorial team attribution.
- Verifiable citations to PubMed/PMC/Crossref/government/regulator sources with DOI or stable URL and `lastReviewedAt` date.
- Original educational content, accurate geographical origins, descriptive internal links to related articles and real products, and external links to primary sources.
- **Realistic limitation:** GEO is not a ranking guarantee. No implementation can force AI systems to cite Tumanza; the goal is to make content accurate, attributable, and easy to verify.

---

## 14. Scientific research and content verification

**Mandatory rules (apply to migration and all future content):**
- Never invent benefits, dosages, side effects, studies, researchers, authors, publication details, DOIs, medical recommendations, or product certifications.
- Every scientific reference must be checked against the original source or a credible database: PubMed, PubMed Central, Crossref, government health agencies, WHO, official journals, or relevant regulators.
- Record for each reference: exact title, authors, publication year, journal/institution, DOI or stable URL, research type, claims actually supported, and `verificationStatus`.
- If a source cannot be checked, mark `[NEEDS REVIEW]`. Do not treat a working URL as verification.
- Distinguish human trials, animal studies, laboratory studies, traditional knowledge, and unsupported claims.
- Do not produce full articles during this audit; content authoring belongs to Phase 8.

**Status of existing references in `src/lib/blog.ts`:** 12 URLs (6 per article) are present with `label`, `publisher`, `url`, `note`, but **none were verified in this audit** (no external verification performed). All are `[NEEDS REVIEW]`, particularly the 2026 wild-thyme trial citing PubMed `42930530` and the "84+ minerals" / thyroid-health claims in `src/lib/signature.ts` and `src/models/seedData.ts:5`. Do not migrate a health claim as "Verified" until the original record is checked and recorded in `ScientificReference.claimsSupported`.

---

## 15. Migration and rollback plan

**Do not execute migration until Phase 7 and owner approval of content verification.**

### 15.1 Field mapping from `src/lib/blog.ts` to `Article`

| Existing field | New field | Migration rule |
| --- | --- | --- |
| `slug` | `slug` | **Verbatim**, unique index, immutable after publish. |
| `title` | `title` | Copy verbatim; `seo.metaTitle` derived after fixing double suffix. |
| `h1` | `h1` | Copy verbatim. |
| `description` | `seo.metaDescription` | Copy verbatim. |
| `excerpt` | `excerpt` | Copy verbatim. |
| `category` (string) | `categoryId` | Map to a `Category` doc with the same name/slug (`Herbs & Supplements`, `Teas`); create only these two initially. |
| `publishedAt`, `updatedAt`, `evidenceReviewedAt` | `publishedAt`, `updatedAt`, `lastReviewedAt` | Copy as UTC `Date` (source strings are `YYYY-MM-DD`). |
| `readingTime` | computed | Recompute from content; keep old value temporarily if needed for parity. |
| `author` (`'Tumanza Editorial Team'`) | `authorId` | Map to a `Contributor` with `role: 'Author'` and `verified: false`, **no invented credentials**. |
| `image` | `heroImage` | Copy path; `alt`/`caption`/`source`/`licence` empty and added to owner's missing-metadata list. |
| `keywords` | `tags` + `seo.keywords` | Copy verbatim. |
| `keyTakeaways` | `sections[0]` (`type: 'quick-answer'`) | Convert to `ContentBlock` list; preserve "Quick Answers" heading. |
| `sections[].heading`, `.paragraphs`, `.bullets` | `sections[]` | Convert each to `sectionId`, `slug` via existing `headingId()` rules, `type: 'standard'`, `content` blocks, `displayOrder`. Preserve heading text so TOC anchors keep working. Assign `evidenceLevel` per benefit claim during editorial review. |
| `faqs` | `faqs` | Copy with `displayOrder`. |
| `sources` | `references` | Copy into `ScientificReference` with `verificationStatus: '[NEEDS REVIEW]'`, `claimsSupported: []`, `sourceType` inferred from URL only as a hint, `verificationStatus` never set to `Verified` automatically. |

### 15.2 Migration strategy (non-destructive)
1. Export existing `src/lib/blog.ts` content as versioned JSON fixtures in the implementation branch (read-only extraction, checked into the repo).
2. Run an idempotent, one-off migration script keyed by immutable `slug` (`upsert` on `slug` only; never delete existing documents).
3. Keep `src/lib/blog.ts` as a fallback during rollout (feature flag or `status` check) so `/blog` and both `/blog/<slug>` URLs remain reachable if the DB read fails or a document is incomplete.
4. Verify canonical URLs (`/blog/shilajit-complete-guide-benefits-uses`, `/blog/tumuru-tea-benefits-brewing`), existing metadata, TOC anchors (`#sources`, `#faq`), and sitemap entries byte-for-byte before switching the read path.
5. Remove the code-array fallback only after stabilisation and owner sign-off; do **not** delete `src/lib/blog.ts` content without a confirmed backup of its source.

### 15.3 Rollback — code vs content
- **Code rollback:** revert the deployment commit on `main`, redeploy via `.github/workflows/deploy.yml` (or `git revert` + push), which restores the previous `next build` serving `src/lib/blog.ts`. Does not touch the database.
- **Content/database rollback:** before migration, export the full `articles`, `categories`, `contributors`, and `articlerevisions` collections to timestamped JSON files. To undo a bad article edit, restore that single document from its `ArticleRevision` snapshot (targeted restore). **Never restore an old entire MongoDB database snapshot over newer production data** — orders, products, expenses, inventory, subscribers, and credentials may have changed since the snapshot. If a full collection restore is ever required, use a documented per-collection procedure with a fresh pre-restore export and verification of newer records.
- **Backup branch:** `backup/before-tumanza-admin-deploy` (`c2e1646`) and `main`/`perf/phase1-ssr-storefront` (`3bb5ef6`) remain available as prior code states.

---

## 16. Security recommendations

1. **Server-side authorization:** every new write/read-private endpoint calls `requireAdmin(request)` from `src/lib/auth.ts`; never rely on client-side route hiding. Add role checks if editor/reviewer roles are introduced.
2. **Content sanitisation:** structured `ContentBlock` allowlist rendered by React; no `dangerouslySetInnerHTML` for article bodies. If a WYSIWYG editor is added, apply a maintained server-side HTML sanitiser with strict tag/attribute allowlist and URL scheme checks.
3. **XSS in JSON-LD:** fix `src/components/seo/JsonLd.tsx` to escape `<` (`JSON.stringify(data).replace(/</g, '\\u003c')`) before adding any DB-sourced metadata.
4. **Preview security:** authenticated session or short-lived signed token; `noindex, nofollow`; expired/revoked tokens return 404/401; drafts never appear in public routes or sitemap.
5. **Input limits:** max lengths for all strings, bounded arrays (sections/FAQs/references/images), image MIME + magic bytes + dimension + 4MB limits, allowed URL schemes/hosts, ObjectId validation.
6. **Publication safety:** explicit status transition endpoint with server-side allowed-transition matrix; generated content must start as `Draft`; scheduler may only promote human-approved `Scheduled` articles.
7. **Secrets:** `KNOWLEDGE_CRON_TOKEN` server-only env variable, never sent to the browser or committed; keep `.env` ignored by Git (already in `.gitignore`). Do not print credentials or tokens.
8. **Rate limiting / abuse:** reuse `src/lib/rateLimit.ts` pattern for upload and preview-token endpoints; keep search read-only and bounded (`q` max length, `page` max).
9. **Audit trail:** `ArticleRevision` records actor, timestamp, status transition, and snapshot; no silent deletion of published articles (archive instead).
10. **Deployment safety:** avoid `scripts/deploy.py` (runs `git stash`); keep using `.github/workflows/deploy.yml`.

---

## 17. Performance and accessibility targets

**Targets (not guaranteed results):** LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.

**Performance practices:**
- Mobile-first server-rendered HTML; minimal client JS (only search interaction, admin editor, and existing global StoreProvider/modals from `src/app/layout.tsx`).
- `next/image` with responsive `sizes`, explicit width/height or `fill` containers, AVIF/WebP (`next.config.js`), `priority` only on the hero image, lazy loading below the fold.
- Efficient MongoDB queries: project only needed fields for list pages; use indexed `{ status: 1, publishedAt: -1 }` and `{ categoryId: 1, status: 1, publishedAt: -1 }`; paginate (9–12 items); avoid N+1 by embedding sections/references and populating `categoryId`, `authorId`, `reviewerId` in one or two queries.
- Cache published article/list queries with `unstable_cache(tags: ['knowledge-articles'])` (same pattern as `src/lib/products.ts`) and invalidate on publish/edit via `revalidateTag`/`revalidatePath`. Avoid request waterfalls by loading article + category + contributors + related products in parallel.
- Avoid blocking SSR on the cron job or on external citation verification (verification is editorial-time, not request-time).

**Accessibility requirements:**
- Semantic landmarks and heading hierarchy (`<h1>` once, `<h2>` sections, `<h3>` subsections); accessible TOC `<nav aria-label="On this page">`.
- Keyboard navigation for search, category chips, TOC, FAQ `<details>`, and pagination; visible focus indicators; skip-to-content consideration.
- Accurate, descriptive `alt` text; decorative images `alt=""`; captions linked to figures (`<figure>`/`<figcaption>`).
- Sufficient colour contrast using Tumanza palette; screen-reader-friendly tables (`<caption>`, `<th scope="col">`, responsive scroll container).
- Accessible search label and empty-state message; `aria-live` for search status.
- `@media (prefers-reduced-motion: reduce)` to disable hover transforms/transitions present in `src/app/blog/blog.css`.

---

## 18. Phased implementation plan

Each phase is independent and reversible. **No phase begins without explicit owner approval.**

### Phase 1 — Architecture and data models
- **Files expected to change (new):** `src/models/Article.ts`, `src/models/ArticleCategory.ts`, `src/models/Contributor.ts`, `src/models/ArticleRevision.ts`; update `src/models/index.ts`; `src/lib/article-validation.ts` (schemas/limits).
- **Dependencies:** None outside current packages.
- **Risks:** Schema changes after content exists; index creation on live DB.
- **Tests:** TypeScript, Mongoose schema/validation unit tests, duplicate-slug index test, index review.
- **Acceptance:** Models compile, indexes defined, no existing model or API touched, no DB writes performed.
- **Rollback:** Delete new files / revert commit; no existing data affected.

### Phase 2 — Knowledge Library listing and category pages
- **Files expected to change:** `src/app/blog/page.tsx`, `src/app/blog/layout.tsx`, `src/app/blog/blog.css`, new `src/app/blog/category/[slug]/page.tsx`, `src/lib/articles.ts` (cached DB reads + text search), `src/components/blog/*` (cards, search, pagination, breadcrumbs).
- **Dependencies:** Phase 1 models; read-only DB collections (empty until Phase 7).
- **Risks:** Empty-state UX before migration; search index not yet populated; header/footer active-link styling for `/blog/category/...`.
- **Tests:** Typecheck, build, `/blog` 200, `/blog?q=...`, `/blog/category/<slug>` 404 when no category, mobile responsive check, no change to `/api/*` or existing storefront routes.
- **Acceptance:** Listing renders from DB with search/category/pagination and no fabricated data; existing `/blog` URL preserved.
- **Rollback:** Revert Phase 2 commit; restore static `blog/page.tsx`.

### Phase 3 — Reusable article rendering system
- **Files expected to change:** `src/app/blog/[slug]/page.tsx`, `src/components/blog/*` (block renderers, evidence badges, disclaimer, related products), `src/components/seo/JsonLd.tsx` (escaping fix), `src/lib/seo.ts` (article helpers if needed), `src/app/blog/preview/[id]/page.tsx` (authenticated preview).
- **Dependencies:** Phases 1–2; verified content in DB (can be tested on local/isolated DB only).
- **Risks:** Anchor compatibility with existing 2 articles; duplicated Organization JSON-LD; title suffix.
- **Tests:** Typecheck, build, published-only visibility, preview auth + `noindex`, XSS escaping in JSON-LD, canonical/title uniqueness, TOC anchor test, mobile readability.
- **Acceptance:** Only configured non-empty sections render; evidence labels and disclaimer appear; no raw HTML; preview is private.
- **Rollback:** Revert Phase 3 commit.

### Phase 4 — Admin content management
- **Files expected to change:** `src/components/admin/AdminSidebar.tsx` (add Knowledge group), new `src/components/admin/knowledge/*`, new `src/app/api/admin/knowledge/articles/...`, `categories/...`, `contributors/...`, `status/...`, `preview-token/route.ts`.
- **Dependencies:** Phases 1–3; existing `requireAdmin()` in `src/lib/auth.ts`.
- **Risks:** Large editor UI; accidental publication; permission assumptions.
- **Tests:** Authorization (401 without token), validation/XSS sanitisation, status-transition matrix, draft never public, preview token expiry/revocation, revalidation on publish, input-limit tests.
- **Acceptance:** Human can create/save/preview/schedule/publish/archive; generated/unapproved articles remain Draft; all write APIs server-authorised.
- **Rollback:** Revert Phase 4 commit; remove new API routes; no storefront impact.

### Phase 5 — Image management
- **Files expected to change:** new `src/app/api/admin/knowledge/upload/route.ts`, image metadata editor in `src/components/admin/knowledge/`, optional `src/lib/image-validation.ts`; `next.config.js` only if new image domains are required (owner approval).
- **Dependencies:** Phase 4; `getUploadsDir()` in `src/lib/uploadPaths.ts`, Sharp.
- **Risks:** VPS disk/permissions/backups; cache headers on changed filenames; invalid image content.
- **Tests:** MIME + magic-byte rejection, 4MB limit, dimension limits, WebP/AVIF generation, metadata persistence, `next/image` loading, missing-image list output.
- **Acceptance:** Uploads produce optimised variants with complete metadata; no existing upload endpoint modified.
- **Rollback:** Revert Phase 5 commit; uploaded files remain on disk (delete only with owner confirmation).

### Phase 6 — SEO, AEO, GEO and structured data
- **Files expected to change:** `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/blog/layout.tsx`, `src/app/layout.tsx` (title suffix fix if approved), `src/lib/seo.ts`, `src/components/seo/JsonLd.tsx`, `public/llms.txt` (optional knowledge link list).
- **Dependencies:** Phases 2–5; verified references and real author/reviewer info.
- **Risks:** Duplicate JSON-LD; unverified credentials/citations; proxy caching of sitemap.
- **Tests:** Sitemap includes only Published articles and active categories; canonical URL tests; `noindex` on previews/search; JSON-LD schema validation; title suffix check; robots directives.
- **Acceptance:** Clean, unique metadata and structured data supported by visible page content; no fabricated claims.
- **Rollback:** Revert Phase 6 commit.

### Phase 7 — Migration of existing articles
- **Files expected to change:** new `scripts/migrate-blog-to-knowledge.mjs` (one-off, idempotent), new fixtures JSON, `src/lib/blog.ts` fallback flag only.
- **Dependencies:** Phases 1–6; **verified** scientific references and owner-approved wording for existing 2 articles.
- **Risks:** Content drift, citation errors, broken internal anchors, duplicate content during fallback switch.
- **Tests:** Exact slug/URL tests for both articles, canonical equality, metadata parity, TOC anchor parity, sitemap parity, duplicate-content check, DB rollback drill on isolated DB.
- **Acceptance:** Both URLs serve identical or improved verified content from MongoDB; zero 404s; zero dropped links.
- **Rollback:** Restore targeted `ArticleRevision` snapshots or revert code to `src/lib/blog.ts` fallback; never restore a full old DB snapshot over newer production data.

### Phase 8 — Content creation and editorial publishing workflow
- **Files expected to change:** new `scripts/publish-due-articles.mjs` or route `src/app/api/admin/knowledge/run-scheduled/route.ts`, `src/lib/knowledge-revalidate.ts`, VPS cron entry (server-side, owner-approved), `ArticleRevision` integration in admin editor, editorial guide document `[NEEDS REVIEW]`.
- **Dependencies:** Phases 1–7; server env `KNOWLEDGE_CRON_TOKEN`; VPS cron permission.
- **Risks:** Cron secret leakage, missed ticks during PM2 restarts, double publication, stale caches.
- **Tests:** Scheduled publication with `Asia/Karachi` → UTC conversion, duplicate-run idempotency, downtime catch-up, revalidation of `/blog`, `/blog/[slug]`, category, sitemap, 401 on bad cron token, human-approval gate on generated drafts.
- **Acceptance:** Only human-approved scheduled articles publish automatically; revalidation works after PM2 restart; full audit trail exists.
- **Rollback:** Disable cron entry; revert Phase 8 commit; use admin Unpublish/Archive for any bad article.

### Required testing checklist (to execute during implementation; none claimed passed in this audit)
- [ ] Production build (`npm run build` / `npm run check`)
- [ ] TypeScript (`npm run typecheck`)
- [ ] ESLint (only if added/approved — no config exists today)
- [ ] Existing unit tests (`node --test tests/finance-calc.test.mjs`)
- [ ] Existing API tests (`npm run smoke` against a test/local server — never blindly against live)
- [ ] Authorization tests (401/403 on every new write and preview endpoint)
- [ ] Input validation tests (lengths, enums, ObjectIds, limits)
- [ ] XSS sanitization tests (article blocks, metadata, JSON-LD escaping)
- [ ] Draft visibility tests (excluded from listing, category, search, sitemap)
- [ ] Preview security tests (auth, expiry, revocation, `noindex`)
- [ ] Scheduled publication tests (UTC storage, PKT UI, idempotency, downtime catch-up)
- [ ] Cache revalidation tests (`/blog`, `/blog/[slug]`, category, sitemap)
- [ ] Sitemap tests (Published only, no drafts/previews)
- [ ] Canonical URL tests (including pagination and search noindex)
- [ ] Existing article URL tests (both slugs, anchors, metadata)
- [ ] Mobile responsive tests (375px, 768px, 1280px)
- [ ] Image loading tests (dimensions, WebP/AVIF, lazy loading, missing images)
- [ ] Performance measurements (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 targets)
- [ ] Accessibility checks (semantic headings, keyboard nav, alt text, contrast, focus, reduced motion)

---

## 19. Missing information and owner decisions

### Missing information (evidence gaps)
- Live MongoDB catalog: exact current `Product` documents, names, categories, prices, `_id`s, and URLs — `[NEEDS REVIEW]` (not accessed by design).
- `/images/shilajit.png` — referenced in `src/lib/seo.ts` and `src/lib/signature.ts`, missing from `public/images/`.
- Subject-specific hero/gallery images, alt text, captions, sources, and licences for both existing articles and all planned topics.
- Named author and reviewer identities and **real** credentials; currently only `'Tumanza Editorial Team'` exists in `src/lib/blog.ts`.
- Verification of 12 existing scientific references in `src/lib/blog.ts` — all `[NEEDS REVIEW]`.
- Nginx proxy cache/TLS/static upload configuration, actual `UPLOAD_DIR`, VPS crontab, and upload backup schedule — `[NEEDS SERVER CONFIRMATION]`.
- Whether roles/permissions beyond the single admin account are needed.
- Whether ESLint should be introduced (no config exists in `package.json` or root).

### Essential owner decisions required before implementation
1. **Canonical spelling:** `Tumuru` (used in `src/lib/blog.ts` and `src/app/about/page.tsx`) or `Tumoro` (used in product names in `src/models/seedData.ts:18-19`)? Keep article slug `/blog/tumuru-tea-benefits-brewing` unchanged either way.
2. **Live product catalogue confirmation:** Which of the 23 `seedProducts` and which signature Shilajit name are actually live, and should only those receive related-product links?
3. **Editorial accountability:** Who is the named author and who is the named reviewer, with verified credentials? If no individual is available, confirm keeping Organization attribution with no credentials.
4. **Reference verification policy:** Should Phase 7 migration be blocked until all 12 existing citations are verified, and should admin publication block articles containing `[NEEDS REVIEW]` references?
5. **Admin roles:** Is the single shared admin account sufficient, or do you need separate Author/Editor/Reviewer roles?
6. **Scheduling confirmation:** Approve VPS cron as `tumanza` user, `Asia/Karachi` admin timezone, and a new server-only `KNOWLEDGE_CRON_TOKEN` env variable.
7. **Image ownership and assets:** Provide or approve real photographs with source/licence information, and confirm VPS backup coverage for `UPLOAD_DIR`.
8. **Approval gate:** Confirm the phase-by-phase order and that no phase starts until you explicitly approve it.

**STOP. This document is the only file created. No implementation, seed content, sample articles, publishing, or deployment has been performed.**

---

## 20. Implementation status (branch `feature/natural-products-knowledge-library`)

Implemented and verified locally without touching production data:

- **Phase 1** — Models (`Article`, `ArticleCategory`, `Contributor`, `ArticleRevision`), validation, status-transition matrix, Karachi → UTC date conversion.
- **Phase 2** — Editorial `/blog` listing, client-friendly search/filter/pagination URLs, `/blog/category/[slug]` pages, responsive cards, `src/lib/articles.ts` adapter (now async and DB/legacy aware via `src/lib/article-view.ts`).
- **Phase 3** — Reusable `ArticleView` template (sticky TOC, Quick Answer, evidence badges with limitations, accessible tables, callouts, captioned figures, FAQs, Evidence & Sources, health disclaimer, related products/articles), private HMAC draft preview at `/blog/preview/[id]`, JSON-LD escaping and `Organization` `@id` reference, single `| Tumanza` title suffix and preserved canonicals/anchors.
- **Phase 4** — Sidebar `Knowledge Library` group and admin views under `src/components/admin/knowledge/`, server-authorised CRUD/status/preview-token/revalidate APIs under `/api/admin/knowledge/` with `requireAdmin`, `ArticleRevision` snapshots and rate limits on preview/upload.
- **Phase 5** — `src/lib/image-validation.ts` and `/api/admin/knowledge/upload` (magic-byte + Sharp metadata checks, 4 MB limit, minimum dimensions, WebP + JPEG fallback variants under `UPLOAD_DIR/knowledge/`), metadata editor (alt/caption/source/licence) and missing-attribution report in the admin UI. Existing `/api/admin/upload` is unchanged.
- **Phase 6** — `sitemap.ts` includes Published articles and active categories only, `robots.ts` disallows `/blog/preview/`, `X-Robots-Tag: noindex, nofollow` and private caching on preview paths, `public/llms.txt`, verified-only citations and verified-author Person attribution.
- **Phase 7** — Checked-in fixture `scripts/fixtures/blog-articles.json` and explicit-confirmation idempotent migration script `scripts/migrate-blog-to-knowledge.mjs` (dry-run by default, pre-run JSON backup, `[NEEDS REVIEW]` references, never overwrites existing DB rows without `--force`). Public DB reads remain gated behind `KNOWLEDGE_DB_READS=true`.
- **Phase 8** — Atomic scheduled publication endpoint `/api/admin/knowledge/run-scheduled` (`Bearer KNOWLEDGE_CRON_TOKEN`, `safeEqual`, downtime catch-up, `revalidationPending` retry, revision snapshots), cron runner script `scripts/publish-due-articles.mjs` and editorial guide `docs/knowledge-editorial-guide.md`. No VPS cron was installed.

### Verification performed (local, no production DB access)

- `npm run typecheck` (`tsc --noEmit`) — passed on the final code.
- `npm run build` — passed (Next.js 16.4.6 / Turbopack, both legacy article URLs statically generated), with process-level safe `MONGO_URI` overrides so build-time page-data collection never connected to the Atlas URI in `.env`. `tsconfig.tsbuildinfo` and `next-env.d.ts` were restored after builds and are not committed.
- `node --test tests/*.test.mjs` — **29/29 tests pass** (`tests/article-models.test.mjs` including `finance-calc` coverage via `tests/finance-calc.test.mjs`, `tests/knowledge-security.test.mjs`, `tests/knowledge-migration.test.mjs`). Covered: schema limits and canonical/URL safety, raw-HTML rejection, status-transition matrix, preview HMAC signature/expiry/revision revocation, image MIME + magic-byte + Sharp dimension + 4 MB checks, JSON-LD `<` escaping, metadata/JSON-LD rules, cron `isAuthorized` and 401-before-DB, migration mapping parity against `normalizeArticleInput`, CLI dry-run/refusals, and cron script HTTP behaviour against an isolated local mock server.
- CLI checks: `node scripts/migrate-blog-to-knowledge.mjs` exits 0 in dry-run mode, creates no `backups/` directory and opens no DB connection; `scripts/publish-due-articles.mjs` exits 2 when `KNOWLEDGE_CRON_TOKEN` is missing.
- Local `next start` HTTP verification (port 3111, `MONGO_URI` pointed at unreachable `127.0.0.1:59999`, `KNOWLEDGE_DB_READS=false`) — 18/18 scenario groups passed plus deep preview-token checks:
  - Both legacy URLs return 200 with exact `/blog/<slug>` canonicals, single `| Tumanza` suffix, one `<h1>`, all legacy `headingId()` anchors plus `#quick-answer`/`#sources`/`#faq`, every TOC `href="#..."` resolving to a DOM `id`, visible publisher/note, disclaimer, external `rel="noopener noreferrer"` links, valid `BlogPosting`/`BreadcrumbList`/`FAQPage` JSON-LD, `publisher` containing only `@id` (`/#organization`), no `citation` while references are `[NEEDS REVIEW]`, and exactly one `Organization` node (`['Organization', 'OnlineStore']` from root layout).
  - `/blog` canonical + `ItemList`; `/blog?q=...` `noindex` with no canonical; `/blog?category=<valid>` 308 → `/blog/category/<slug>` (preserving `?page`); out-of-range `?page=99` returns `noindex` 404 rather than a duplicate self-canonical; unknown category 404.
  - `/sitemap.xml` contains Published articles and active categories only (no preview/search/pagination URLs); `/robots.txt` disallows `/blog/preview/`; `/llms.txt` clean UTF-8 with Islamabad NAP, phone, email and Knowledge links.
  - Preview URLs with missing, bogus, expired, or article-mismatched tokens return 404 in <20 ms without DB queries; valid-signature tokens against an unreachable DB fail closed with 404 (never 500). `X-Robots-Tag: noindex, nofollow` and `Cache-Control: private, no-store` are present even on 404 preview responses.
  - Every `/api/admin/knowledge/*` route returns 401 without auth (including with a bogus Bearer token) before any DB query; `run-scheduled` returns 401 on missing/wrong Bearer and accepts the configured `KNOWLEDGE_CRON_TOKEN` via `safeEqual`.
  - Storefront pages `/`, `/products`, `/about`, `/contact` and `/tumanza-control-7x9p` return 200; `/shop` preserves its pre-existing 307 redirect to `/products`.

**Limitations of local verification:**
- No local `mongod` exists and `.env` `MONGO_URI` points to live Atlas, which was never connected to. DB-backed integration flows (live CRUD, revision persistence, actual scheduled publish writes, `KNOWLEDGE_DB_READS=true` cutover parity, live migration `--run`) must be exercised on an isolated staging MongoDB before production cutover. The public fallback (`KNOWLEDGE_DB_READS=false`) keeps `src/lib/blog.ts` serving unchanged until then.
- ESLint is not configured in this repository (none added). Performance lab metrics (LCP/INP/CLS) and real-device 375/768/1280px browser screenshots were not measured; responsive CSS breakpoints, scroll-wrapped tables, mobile TOC layout, focus-visible rings, `prefers-reduced-motion` and semantic landmarks were reviewed statically.
- Per owner instruction, §19 item 8 (phase-by-phase approval gate) was superseded by explicit authorisation to implement Phases 3–8 sequentially on this branch. Items 1–7 (and item 8's production rollout/migration approval) remain open and are **not** silently assumed:
  1. `Tumuru` vs `Tumoro` canonical spelling (article slug stays `/blog/tumuru-tea-benefits-brewing` either way).
  2. Live product catalogue confirmation and signature Shilajit naming for related-product links.
  3. Named author/reviewer with verified credentials, or confirmation of Organization/editorial-team attribution (current default: unverified contributors never render personal bios/credentials or Person JSON-LD).
  4. Reference verification policy for the 12 legacy `[NEEDS REVIEW]` citations and whether to enable `KNOWLEDGE_REQUIRE_VERIFIED_REFERENCES=true` (off by default).
  5. Admin roles vs the existing single shared admin account (currently reuses `requireAdmin`).
  6. VPS cron installation as `tumanza`, `Asia/Karachi` scheduling convention, and production `KNOWLEDGE_CRON_TOKEN` / `KNOWLEDGE_PREVIEW_SECRET` env vars.
  7. Real photographs with source/licence metadata, `UPLOAD_DIR` backup coverage, `/images/shilajit.png` missing asset decision, and owner approval + isolated-DB rehearsal before running `migrate-blog-to-knowledge.mjs --run` or setting `KNOWLEDGE_DB_READS=true`.
