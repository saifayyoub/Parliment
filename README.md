# Barlamane Hub

Arabic-first, RTL web app for discovering Moroccan parliamentary sittings, agendas,
minutes, videos, committee reports, questions, laws and activity reports, with direct
links to official sources.

> **Status:** Phase 3 Blob/Postgres wiring is implemented offline, but the controlled load
> is awaiting explicit approval; Phase 2 ingest skeleton, Phase 1 web scaffold and Phase 0
> reconnaissance are complete. See `PROGRESS.md` for the phase plans, working notes and
> summaries. Live fetching, OCR/full extraction, admin override UI and Meilisearch remain
> deferred.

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
  src/data/                   Repository layer + fixture-backed preview data
  src/db/                     Drizzle schema (src/db/schema.ts) and Neon HTTP client
  drizzle/                    Generated SQL migrations (currently 0000_*.sql)
  messages/                   Arabic and French UI strings
services/ingest/              Python 3.12 offline ingest skeleton and fixture tests
  tests/fixtures/             Verbatim official HTML/PDF captures + JSON sidecars
research/                     Phase 0 polite capture/analysis helpers
```

## Local development

Node 24+ and pnpm 11+ are expected.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # optional: add Neon + Blob credentials
pnpm dev                                       # http://localhost:3000 → /ar
```

With no `DATABASE_URL`, pages render **fixture-backed sample data**: real values copied
from the captured HTML/PDF files, with their real source URLs and capture timestamps.
A banner marks these pages as sample data. Nothing is fabricated and no DB is required
to preview the UI.

Useful commands:

```bash
pnpm typecheck
pnpm lint
pnpm build
pnpm db:generate     # generate SQL from apps/web/src/db/schema.ts
pnpm db:migrate      # apply migrations using DATABASE_URL_UNPOOLED
```

Migrations must use the **direct (unpooled)** Neon URL; the app uses the pooled URL.
Copy `apps/web/.env.example` to `apps/web/.env.local` and fill both values before
running `pnpm db:migrate`.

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

- Set the Vercel **Root Directory** to `apps/web` (or keep the repo root and let
  `vercel.json` run `pnpm install` / `pnpm build`).
- Add environment variables in Vercel: `DATABASE_URL` (pooled), `BLOB_READ_WRITE_TOKEN`,
  and optionally `NEXT_PUBLIC_SITE_URL`. `DATABASE_URL_UNPOOLED` is only needed for
  migrations, not for the running app.
- Run migrations from a local machine or CI job using the unpooled URL. Do not run the
  Python scraper inside a Vercel function.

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
