# Barlamane Hub — progress log

Each phase gets a short plan **before** work starts and a summary **after** it ends.
This file is the durable record; chat responses are only the short version.

---

## Phase 0 — Reconnaissance (no app code)

### Plan (written before starting)
1. Probe both official domains for reachability, language prefixes, `robots.txt`, and sitemaps.
2. Map every section that matters to the product: sittings/sittings lists, agendas, minutes,
   videos, committee reports, bills, questions, activity reports, official gazettes and
   archives by legislature.
3. Save 3–5 raw fixtures per page type under `services/ingest/tests/fixtures/`, each with a
   JSON sidecar (URL, fetch time, status, content type, SHA-256).
4. Write `SOURCES.md`, propose data-model adjustments, and record surprises here.
5. Initialise git and commit reconnaissance as small, meaningful commits.

### Working notes (live findings, 2026-11-28)
- Tooling: `agent-reach` CLI is **not installed** in this environment; used the built-in
  web fetch/search tools plus a small stdlib Python capture script instead. No credentials
  or paid services were used.
- Both official sites are Drupal-based and bilingual/ multilingual via URL prefixes:
  - Representants: `/ar/...`, `/fr/...`, `/en/...`, `/es/...`, `/amz/...`; language switch
    links look like `/fr?q=`. Arabic slugs are percent-encoded in hrefs, some with
    transliterated aliases (e.g. `/ar/Seance201126`, `/ar/almham-alasttlayt`).
  - Conseillers: `/ar/...`, plus `/fr`, `/es`, `/en` switches; some important document
    links live at the domain root without `/ar` (e.g. `/حصيلة-مجلس-المستشارين`).
- **Stale prompt fact:** the sites already show the 12th legislature (2026–2031), opened by
  the King's speech on 09/10/2026. The prompt's "2021–2026 current legislature" is out of
  date. Both legislatures must be modelled; the live site is the source of truth.
- **Stale site fact:** the Conseillers' "groups and parliamentary groupings" page is still
  labelled 2021–2027 while other pages show 2026_activity. Do not infer legislature from
  that page's title; derive it from the sitting/session metadata.
- Robots:
  - Representants: `User-agent: *` → `Allow: /`, but many named AI/training crawlers are
    disallowed; Cloudflare `Content-Signal: search=yes,ai-train=no,use=reference`.
    Our use is reference/linking, not training. Disallowed paths include `/search/`,
    `/admin/`, `/user/*`.
  - Conseillers: `User-agent: *` → `Crawl-delay: 10`. Disallowed paths include `/search/`,
    `/admin/`, `/user/*`, `/includes/`, `/themes/`. Our fetcher waits 10.5 s per request.
- Arabic PDF extraction problem is confirmed by live samples: headings such as
  "الثانية والثالثين بعد المائة محضر الجلسة" and digit order "816محضر الجلسة رقم" appear
  garbled/reversed; Conseillers' archived PDFs also contain OCR noise and Hijri/Gregorian
  mixed dates. Quality check + OCR fallback are genuinely required.
- **Deployment target is Vercel** (user instruction, 2026-11-28). The Next.js app will use
  Vercel-compatible App Router/server components + ISR. The Python ingest pipeline and the
  `docker-compose` stack are local/CI/external jobs, not Vercel runtime services. Managed
  Postgres, object storage and search provider choices still need approval before Phase 1.

### Summary

Phase 0 reconnaissance is complete for the two official chamber domains. **84 raw
HTML/PDF artifacts** with hashed `.meta.json` sidecars now live under
`services/ingest/tests/fixtures/`. No application code was written.

What was confirmed from the fixtures:

- Representatives: `.q-block3` sitting cards with Arabic field labels,
  `/ar/seance-pleiniere/<slug>` item pages carrying legislature/year/session metadata,
  opaque minutes PDF names, corrected tatweel-bearing question URLs, gazette issue detail
  pages with `الفهرس` + PDF, and view-local taxonomy IDs.
- Conseillers: five quicktab panes render in one response (`0` legislation, `1` questions,
  `2` Head of Government, `3` public policy, `4` special). Pager links are inconsistent
  (always `qt-jalassat_tabs=0`) while each pane has its own last page. PDF filenames vary
  (`2026-299.pdf`, `2026295.pdf`, `archive-497.pdf`) and must be stored verbatim.
- Arabic PDFs show reversed/garbled headings and mixed Hijri/Gregorian dates; OCR fallback
  and extraction-quality scoring are genuinely required.
- The UI counter `جلسة 1020` is an artefact, not an importable sitting number.
- Question detail pages use `لمجب عنه بعد` / `لم يجب عنه بعد` to mean unanswered; this maps
  to `NULL` dates and text, not a placeholder value.

Documents written this phase:

- `SOURCES.md` — corrected section map, selectors, filters, URL caveats and fixture count.
- `DECISIONS.md` — source-integrity, scraping, hosting (**Vercel**) and no-paid-service decisions.
- `DATA_MODEL.md` — proposed tables, identity/dedupe keys, provenance/override model and
  Vercel consequences.
- `README.md` — project status and deployment split (web on Vercel, ingest external).
- `research/` — polite capture, probe, summary, tab-analysis and one-time relabel helpers.

Git was initialised and reconnaissance committed in five small commits:
`8d54a52` docs, `b8d4450` research helpers, `ae1a676` Representants fixtures,
`646b4bb` Conseillers fixtures + fetch manifests, `af8547f` byte-exact fixture attributes.

Remaining before Phase 1: get approval for managed Postgres/search/storage providers.
Phase 1 will scaffold the Next.js App Router app with Arabic RTL + French `next-intl`
from the start, with Vercel deployment in mind.

---

## Phase 1 — Vercel-ready web scaffold

### Plan (written before starting)

1. Record the approved managed stack (**Neon Postgres + Vercel Blob + Postgres FTS**,
   Meilisearch deferred) in `DECISIONS.md` and `README.md`.
2. Create a **pnpm workspace** (`pnpm-workspace.yaml`, root scripts) with the Next.js app in
   `apps/web`; keep `services/ingest/` and `research/` untouched for now.
3. Scaffold Next.js App Router + TypeScript + Tailwind + shadcn-style UI primitives:
   locale-prefixed routes (`/[locale]`), Arabic default with `dir="rtl"`, French via
   `next-intl`, SEO-friendly server components and ISR-friendly data boundaries.
4. Add the Drizzle schema in `apps/web/drizzle` covering the core of `DATA_MODEL.md`
   (`sources`, `chambers`, `legislatures`, `sittings`, `documents`, `questions`,
   `gazette_issues`, `source_assertions`, `overrides`), plus a Postgres FTS index and a
   first SQL migration. Use the Neon HTTP driver and a pooled `DATABASE_URL`.
5. Add a data-access layer with a **fixture-backed fallback** for local preview when no
   `DATABASE_URL` is set: only real values observed in the captured fixtures, with their
   real source URLs and `fetched_at` from `.meta.json`; clearly labelled as sample data.
   Never fabricate parliamentary values.
6. Build minimal server-rendered pages: home, sittings list, sitting detail, questions and
   gazette issues. Every record shows its official source link and fetch date; missing
   values render `غير منشور / non publié` via a shared i18n-aware component.
7. Add `vercel.json`, `.env.example`, updated README/deployment docs, then run
   `pnpm typecheck`, `pnpm lint`, `pnpm build` and commit in small meaningful steps.
8. Write the Phase 1 summary here with what was built, what is deferred, and the exact
   commands used to verify it.

Out of scope for Phase 1: the Python ingest skeleton, admin override UI, Meilisearch,
OCR/full extraction, and any new external domain or paid service.

### Summary

Phase 1 is complete. The repository now has a Vercel-ready Next.js 16 App Router app in
`apps/web`, with Arabic RTL as the default and French LTR via `next-intl` from day one.

What was built:

- pnpm workspace (`pnpm-workspace.yaml`, root scripts, `vercel.json`, committed lockfile).
  Native dependency build scripts are explicitly allowed in `pnpm-workspace.yaml`.
- Next.js App Router with server components, Tailwind 4 and shadcn-style UI primitives.
  Locale routing is handled by `src/proxy.ts` (the Next 16 `proxy` convention; the
  `createMiddleware(routing)` implementation is unchanged).
- Drizzle schema in `apps/web/src/db/schema.ts` with 16 tables covering sources, chambers,
  legislatures, sessions, sittings, documents, questions, gazette issues, source
  assertions, overrides and bills, including Postgres FTS indexes. The first generated
  migration is `apps/web/drizzle/0000_talented_lenny_balinger.sql`.
- Neon HTTP runtime client using pooled `DATABASE_URL`, plus a data layer with a
  fixture-backed fallback when no database is configured. Fallback values are copied only
  from captured fixtures, with their observed URLs and fetch times, and are labelled as
  sample data in the UI.
- Server-rendered pages: home, sittings list and detail, questions, gazette, search,
  `not-found`, `/api/health`, `robots.txt` and `sitemap.xml`. Every record card includes
  its official source link and fetch date; missing values render through the shared
  `ValueOrUnpublished` component as `غير منشور / non publié`.
- Fixture fidelity fixes: unanswered questions keep `askedDate: null` and use observed
  question bodies, the oral/written question URLs match the exact `.meta.json` URLs
  (including the written-question tatweel variant), and the demo gazette sommaire is
  explicitly labelled as an excerpt.

Verification commands (from the repository root, 2026-11-28):

```bash
pnpm install --network-concurrency 4 --fetch-timeout 600000
pnpm typecheck
pnpm lint
pnpm db:generate
pnpm build
```

All five commands passed. `pnpm build` generated 14 static pages and, after renaming
`src/middleware.ts` to `src/proxy.ts`, no longer emitted the deprecated-middleware
warning. Runtime checks with `pnpm start` returned HTTP 200 for `/ar`, `/fr`,
`/ar/sittings`, `/ar/questions`, `/ar/gazette`, `/ar/search?q=1597` and `/api/health`.
The Arabic pages rendered `dir="rtl"`, French rendered `dir="ltr"`, official source
links and sample-data notices were present, and unpublished values appeared as
`غير منشور / non publié`.

No `.env.local`, secret, or database migration was created or applied in this phase.
Applying the generated DDL to the Neon branch still needs explicit approval.

The scaffold was committed in focused steps: `5683e5d` workspace/config/lockfile,
`45b121e` app/i18n/UI/data/pages, `e588ca7` generated migration. Documentation updates
are committed separately. Nothing was pushed.

Deferred to later phases: Python ingest skeleton aligned with `DATA_MODEL.md`, admin
override UI, Meilisearch, OCR/full extraction, and any new domain or paid service.
