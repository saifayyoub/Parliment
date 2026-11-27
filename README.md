# Barlamane Hub

Arabic-first, RTL web app for discovering Moroccan parliamentary sittings, agendas,
minutes, videos, committee reports, questions, laws and activity reports, with direct
links to official sources.

> **Status:** Phase 0 source reconnaissance is in progress. No application code has been
> written yet. See `PROGRESS.md` for the phase plan and live notes.

## Deployment target

The web app is designed to be hosted on **Vercel**.

- **Web:** Next.js App Router, TypeScript, Tailwind, shadcn/ui, `next-intl`
  (Arabic default RTL + French), server components and ISR/revalidation.
- **Ingest:** the Python 3.12 scraper/OCR pipeline runs as a local/CI/self-hosted job,
  not inside the Vercel runtime. Vercel Cron may trigger lightweight refresh jobs only.
- **Data/services:** runtime uses external managed Postgres, object storage for raw
  PDFs/cache, and a managed search service. Provider selection requires explicit
  approval before Phase 1.
- **`docker-compose`:** local development only; it is not the Vercel deployment target.
- **Secrets:** configured as Vercel environment variables; nothing sensitive in the repo.

Source-integrity rules: every record keeps an official source URL and fetch date; the
original PDF is authoritative; unpublished values stay `null` and display
`غير منشور / non publié`; corrections are admin overrides, never in-place edits.

## Documentation

- `PROGRESS.md` — phase plans, working notes, summaries.
- `SOURCES.md` — official site/section map and observed selectors/URLs.
- `DECISIONS.md` — decisions and consequences, including Vercel hosting.
- `services/ingest/tests/fixtures/` — verbatim raw HTML/PDF fixtures with `.meta.json` sidecars.

## Research tooling

`research/` contains Phase 0 capture/analysis helpers. They are not product code and are
polite by design: research User-Agent, sequential requests, per-host delays, no
`/search/` or `/admin/` paths, and verbatim cached responses.
