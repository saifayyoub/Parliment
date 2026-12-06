# Barlamane Hub

Arabic-first, RTL web app for discovering Moroccan parliamentary sittings, agendas,
minutes, videos, committee reports, questions, laws and activity reports, with direct
links to official sources.

> **Status:** The controlled fixture load is complete and verified in production: 84 raw
> artifacts in private Blob storage, 149 sittings, 2 questions and 1 gazette issue on Neon
> branch `barlamane-hub-phase1`. The additive admin override workflow (login, API, approval,
> read-time application) is implemented and verified. Phase 7 adds bills, committee reports
> and activity reports to the ingest and schema, but `0001_reports.sql` is **not applied**
> and those rows are **not loaded**. Phase 8 adds fixture-backed bills/reports list and detail
> pages, navigation and sitemap entries; typecheck, lint, 16 tests and the production build
> pass locally, but the UI is **not deployed** yet. Live fetching, OCR/full extraction and
> Meilisearch remain deferred. See `PROGRESS.md` for phase plans and summaries.

## Deployment target

The web app is designed to be hosted on **Vercel**.

- **Web:** Next.js App Router, TypeScript, Tailwind, shadcn-style UI primitives,
  `next-intl` (Arabic default RTL + French), server components and ISR/revalidation.
- **Ingest:** the Python 3.12 scraper/OCR pipeline runs as a local/CI/self-hosted job,
  not inside the Vercel runtime. Vercel Cron may trigger lightweight refresh jobs only.
- **Data/services (approved):** Neon Postgres (pooled runtime connection), Vercel Blob
  for raw PDF/HTML artifacts, and Postgres full-text search. Meilisearch is deferred.
- **`docker-compose`:** local development only; it is not the Vercel deployment target.
- **Secrets:** configured as Vercel environment variables; nothing sensitive in the repo.

Source-integrity rules: every record keeps an official source URL and fetch date; the
original PDF is authoritative; unpublished values stay `null` and display
`غير منشور / non publié`; corrections are admin overrides, never in-place edits.

## Repository layout

```text
apps/web/                     Next.js app (pnpm workspace package "web")
  src/app/[locale]/           Arabic/French server-rendered routes
  src/components/             UI primitives and shared display components
  src/data/                   Repository layer, fixture preview data and override rules/store
  src/db/                     Drizzle schema (src/db/schema.ts) and Neon HTTP client
  src/lib/                    Admin session signing and Next.js request helpers
  src/app/api/admin/          Protected admin JSON routes
  drizzle/                    0000_*.sql applied; 0001_reports.sql pending
  messages/                   Arabic and French UI strings
  tests/                      Native Node tests for auth, overrides and fixture integrity
services/ingest/              Python 3.12 offline ingest skeleton and fixture tests
  tests/fixtures/             Verbatim official HTML/PDF captures + JSON sidecars
research/                     Phase 0 polite capture/analysis helpers
```

## Local development

Node 24+ and pnpm 11+ are expected.

```bash
pnpm install
pnpm dev             # http://localhost:3000 → /ar
```

Credentials are read **only from process environment variables**; do not create a
`.env.local` or any other secret file. `apps/web/.env.example` lists the variable names
with empty values. For a database-backed preview, export `DATABASE_URL` in the shell
before starting `pnpm dev`; to try the admin console also export `ADMIN_PASSWORD`.

With no `DATABASE_URL` (or an empty database), pages render **fixture-backed sample data**:
real values copied from the captured HTML/PDF files, with their real source URLs and capture
timestamps. A banner marks these pages as sample data. Nothing is fabricated and no DB is
required to preview the UI.

Useful commands:

```bash
pnpm typecheck
pnpm lint
pnpm test            # native Node tests (no extra test dependency)
pnpm build
pnpm db:generate     # generate SQL from apps/web/src/db/schema.ts
pnpm db:migrate      # apply migrations using DATABASE_URL_UNPOOLED
```

Migrations must use the **direct (unpooled)** Neon URL; the app uses the pooled URL. Export
both values in the shell when running the corresponding command.

### Offline ingest

The Python package needs no network, database, Blob token or env file for development:

```bash
cd services/ingest
python -m unittest discover -s tests -v
python -m barlamane_ingest --out <path-outside-the-repo>/dry-run-report.json
python -m barlamane_ingest --include-pdf-text --out <path-outside-the-repo>/dry-run-report-pdf.json
```

See `services/ingest/README.md` for the current scope and explicit non-goals.

## Vercel deployment

- Import this repository into Vercel and set **Root Directory** to `apps/web`. The root
  `package.json` is only a pnpm workspace manifest and has no `next` dependency, so Vercel
  must point at `apps/web/package.json` (which has it) or it will report
  "No Next.js version detected". The app-level `apps/web/vercel.json` pins the framework,
  install command and build command for that directory.
- Add environment variables in the Vercel dashboard (never in the repository):
  - `DATABASE_URL` — Neon **pooled** URL (hostname contains `-pooler`), used by the app.
  - `BLOB_READ_WRITE_TOKEN` — Vercel Blob read/write token, used by the external ingest job.
  - `ADMIN_PASSWORD` — shared admin password. If absent, `/[locale]/admin` and every
    `/api/admin/*` route fail closed. Use a long, unique value.
  - `ADMIN_AUTHOR` — optional author name recorded on overrides (defaults to `admin`).
  - `NEXT_PUBLIC_SITE_URL` — optional canonical site URL.
  - `DATABASE_URL_UNPOOLED` — only needed for migrations or the ingest writer; not by the app.
- Migration `apps/web/drizzle/0000_*.sql` has already been applied to
  `barlamane-hub-phase1`; do not reapply it blindly. `0001_reports.sql` is hand-written and
  still pending: apply it before running the ingest writer with `--with-db`. It has no Drizzle
  snapshot, so reconcile the snapshot in a Node environment before the next `db:generate`.
- The controlled load was run from `services/ingest` with `--with-blob --with-db` and
  credentials passed only as process environment variables, then `--verify-db`. Verified:
  84 artifacts with `storage_uri`, 149 sittings, 149 unique documents, 2 questions,
  1 gazette issue and 776 additive source assertions. The remaining 2940 report assertions
  were skipped because their rows had no observed official URL; no URL was constructed.
- Verify `/ar`, `/fr`, `/ar/sittings`, `/ar/questions`, `/ar/gazette` and
  `/ar/search?q=1597` against the loaded database. After the Phase 7 migration/load, also
  verify `/ar/bills`, `/fr/bills`, `/ar/reports`, `/fr/reports` and a linked report→bill detail
  page. Pages fall back to fixture-backed preview data only when `DATABASE_URL` is absent or
  the database has no public records. `/api/health` reports `database: "connected"`, `loaded`
  and record counts once the URL is valid.
- Do not run the Python scraper inside a Vercel function.

## Admin overrides

`/ar/admin` and `/fr/admin` are noindex, password-protected consoles. Login posts to
`/api/admin/login` and sets a signed, httpOnly, 7-day cookie (HMAC-SHA256 over an expiry
timestamp with `ADMIN_PASSWORD` as the key). The password itself is never stored in the
cookie or repository. A shared secret is used for v1; per-user accounts are deferred.

Corrections are **additive**: `/api/admin/overrides` inserts a pending row in `overrides`;
an administrator then approves it via `/api/admin/overrides/[id]/approve`. There is no
in-place update and no revoke in v1. Only an allowlist of display fields can be corrected;
`source_url`, `source_fetched_at`, `raw_sha256` and IDs cannot. `null` means "not published"
and is still displayed as `غير منشور / non publié`.

Reads apply the **latest approved** override per entity/field, so restoring a source value is
done by approving a newer override. Pending rows never affect public pages. Approval
revalidates the public routes. Search also matches approved corrected text.

## Documentation

- `PROGRESS.md` — phase plans, working notes, summaries.
- `SOURCES.md` — official site/section map and observed selectors/URLs.
- `DECISIONS.md` — decisions and consequences, including Vercel hosting and provider choice.
- `DATA_MODEL.md` — proposed tables, provenance/override model and identity rules.
- `services/ingest/README.md` — offline ingest usage and current limits.
- `services/ingest/tests/fixtures/` — verbatim raw HTML/PDF fixtures with `.meta.json` sidecars.

## Research tooling

`research/` contains Phase 0 capture/analysis helpers. They are not product code and are
polite by design: research User-Agent, sequential requests, per-host delays, no
`/search/` or `/admin/` paths, and verbatim cached responses.
