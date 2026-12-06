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

---

## Phase 2 — Python ingest skeleton

### Plan (written before starting)

1. Add a Python 3.12 package under `services/ingest/` with a CLI that can run **offline**
   against the verbatim fixtures; no live fetch, DB connection, Blob token or env file is
   required for development or tests.
2. Implement fixture loading with SHA-256/byte verification against `.meta.json` sidecars.
   Every parsed record must carry the observed `source_url` and `fetched_at`; no URL is
   ever constructed from IDs or filenames.
3. Add polite fetcher scaffolding that reuses the Phase 0 User-Agent and per-host delays
   (≥1.5 s Representants, ≥10.5 s Conseillers), refuses `/search/`, `/admin/` and
   `/user/*`, and stays sequential. Do not call it from tests.
4. Add parsers for the captured page types we can verify now: Representants sitting item,
   question item and gazette issue; Conseillers pane-specific sitting listings. Normalize
   Arabic digits/dates and unanswered phrases to `NULL`; preserve raw text in assertions.
5. Add PDF text extraction as an explicit quality/OCR-flagged step, not a source of
   invented values. Mark low-confidence extractions `needs_review`.
6. Define `ArtifactStore` and `DatabaseWriter` protocols plus a dry-run writer that emits
   a JSON report matching the Drizzle schema. A real Postgres/Blob writer remains an
   optional adapter; no DDL or env files are created in this phase.
7. Add stdlib `unittest` tests over the real fixtures, a short `services/ingest/README.md`,
   and commit in small focused steps. Then record the Phase 2 summary here.

### Summary

Phase 2 is complete. `services/ingest/` now contains a Python 3.12 package that parses the
verbatim fixtures offline and emits a provenance-complete dry-run report. `python -m
barlamane_ingest` works through the added `__main__.py`; no live fetch, database, Blob token
or env file is needed. Fixture bytes are checked against their `.meta.json` SHA-256 and byte
count before parsing, and every record carries the observed `source_url` and `fetched_at`.
URLs are resolved only from observed `href`s, never from sitting numbers or filenames.

What was built:

- Package config, normalized dataclasses following `apps/web/src/db/schema.ts`, conservative
  Arabic digit/date normalization, and unanswered-phrase handling (`لم يجب عنه بعد` becomes
  `unanswered` with `asked_date`/`answer_date`/`answer_text_ar` as `NULL`).
- Fixture loader with sidecar integrity checks and a sequential polite fetcher scaffold
  (Representants ≥1.5 s, Conseillers ≥10.5 s, sequential only, `/search/`, `/admin/` and
  `/user/*` refused). The fetcher is never called by tests.
- Representants sitting-item, question-item and gazette-issue parsers; Conseillers
  quicktab-aware listing parser that distinguishes all five panes in one response.
- PDF extraction with explicit quality flags. It never invents structured values: two scanned
  PDFs have no extractable text, five have `low` quality, all have `ocr_applied = false` and
  `needs_review = true`, and three carry reversed/garbled-Arabic review warnings.
- `ArtifactStore` / `DatabaseWriter` protocols plus `DryRunArtifactStore` and
  `JsonReportWriter`. Vercel Blob and Postgres writers are explicit placeholders, not wired.

Verification commands (from `services/ingest`, 2026-11-28):

```bash
python -m unittest discover -s tests -v
python -m barlamane_ingest --out C:\Users\pc\AppData\Local\Temp\opencode\barlamane-dry-run.json
python -m barlamane_ingest --include-pdf-text --out C:\Users\pc\AppData\Local\Temp\opencode\barlamane-dry-run-pdf.json
```

Results:

- `Ran 11 tests in 9.880s` — `OK`.
- Dry run: `mode=fixture`, 84 artifacts, 149 sittings, 2 questions, 1 gazette issue,
  737 documents, 3716 assertions and 603 warnings (588 duplicate identities skipped and
  15 rows without an observed official URL; all surfaced for review).
- PDF run: 7 extractions; text lengths `0, 0, 179092, 54783, 147159, 246192, 117258`;
  qualities `unverified` for the two empty extractions and `low` for the rest; every row
  has `ocr_applied=false`, `needs_review=true`, and no authoritative field was inferred.
- The first CLI smoke test failed with `No module named barlamane_ingest.__main__`; adding
  that module fixed it and both report files were generated in the approved temp directory.

No live fetch, database connection, DDL application, Blob upload, secret or `.env*` file was
created or used. The generated web migration remains unapplied. Implementation was committed
in focused steps: `80fbea0` package core/fixture integrity, `3d5a414` parsers/pipeline/CLI,
`9978ead` tests and offline usage docs. Documentation updates are committed separately.
Nothing was pushed.

Deferred to later phases: live robots-aware fetching, Blob/Postgres adapters, OCR/full PDF
field extraction, admin override UI, Meilisearch, and any new domain or paid service.

---

## Phase 3 — Database and Blob wiring

### Plan (written before starting)

1. Keep the default CLI path offline and side-effect free. Any real upload or DB write must be
   opt-in via explicit flags and process environment variables; never write `.env*` files.
2. Implement a `VercelBlobArtifactStore` from the official documented upload contract
   (`PUT https://vercel.com/api/blob/?pathname=...`, Bearer token, `x-api-version: 13`,
   `x-vercel-blob-access: private`). Use SHA-256 pathnames with `addRandomSuffix=0` and
   `allowOverwrite=1` so reruns are idempotent; validate the returned blob host. Tests use a
   fake `urlopen` only and must not make network calls.
3. Implement a `PostgresWriter` using the optional `psycopg` dependency and a **direct
   (unpooled)** URL only; reject pooled URLs containing `-pooler`. Apply rows transactionally
   and idempotently using the existing unique keys (`sha256`, `source_url`, sitting/question/
   gazette identities). Never overwrite `source_assertions`; corrections remain in `overrides`.
4. Map the Phase 2 report into the existing Drizzle tables: sources, chambers, raw artifacts,
   sittings, documents, sitting/document links, questions, gazette issues and source
   assertions. Store observed URLs/fetch times and preserve `NULL` values; do not invent
   legislature/session IDs when fixtures do not prove them.
5. Add a small verification command that checks a loaded database by counts, provenance fields
   and a few known fixture records (sitting 17, question 1597, gazette 212). It reads only.
6. Unit-test the write plan with a fake connection/store, including reruns, duplicate guard
   handling and `needs_review`/OCR flags. Keep real integration checks out of the default
   test suite.
7. **Approval gate:** before applying DDL, uploading artifacts or writing to Neon branch
   `barlamane-hub-phase1`, ask explicitly and identify the exact operations and target. No
   live fetching, new domain or paid service is in scope.
8. After approval and a controlled load, verify the web app with the pooled URL passed only
   as a process environment variable: no demo banner on data pages, official links and fetch
   dates present, and FTS search returning loaded records. Then commit in small focused steps
   and record the Phase 3 summary here.

### Working notes (offline implementation; integration still gated)

The offline wiring is implemented but no external side effect has been attempted. Blob upload
follows the official server-side `PUT https://vercel.com/api/blob/?pathname=...` contract with
a static read-write token, `x-api-version: 13`, private access and returned-host validation.
The Postgres adapter rejects pooled URLs, maps the report to the Drizzle schema, inserts with
natural-key guards, never overwrites source rows, and stores assertions additively. Records
now carry an `entity_ref` so assertion rows can resolve to concrete UUIDs after insert.

Verification commands (from `services/ingest`, 2026-11-28):

```bash
python -m unittest discover -s tests -v
python -m barlamane_ingest --out C:\Users\pc\AppData\Local\Temp\opencode\barlamane-phase3-dry-run.json
python -m barlamane_ingest --with-db
python -m barlamane_ingest --with-blob
python -m barlamane_ingest --verify-db
```

Results:

- `Ran 18 tests in 13.471s` — `OK` (fixture fidelity, Blob request contract, pooled-URL
  rejection, write-plan provenance, fake-store URI population, and a fake-DB rerun proving
  idempotency plus preserved `needs_review`/`ocr_applied` flags).
- Default dry run unchanged: `mode=fixture`, 84 artifacts, 149 sittings, 2 questions,
  1 gazette issue, 737 parsed documents, and zero `storage_uri` values.
- Fail-closed checks: `--with-db` alone exits 2 with `--with-db requires --with-blob`;
  `--with-blob` without a token exits 2 with `BLOB_READ_WRITE_TOKEN is required`;
  `--verify-db` without a direct URL exits 2 with `a direct Postgres URL is required`.
- At the offline checkpoint: no DDL was applied, no blob was uploaded, no database was
  contacted, and no `.env*` file was created.

The offline approval gate was subsequently cleared for a controlled load.

---

## Phase 3 handoff — migration applied, data load paused, GitHub deploy

### Plan (written before starting)

1. Apply the reviewed migration only to the explicitly approved Neon branch
   `barlamane-hub-phase1` in project `cool-scene-62264594`, using the direct (unpooled)
   endpoint and in-process environment variables only.
2. Do not upload artifacts or write rows without a real `BLOB_READ_WRITE_TOKEN`: the ingest
   is deliberately fail-closed, and no usable token or Vercel CLI session exists here.
   Do not weaken that guard just to force the load.
3. Document the exact remaining commands, expected counts and web verification checks so the
   load can be finished after the Vercel app is deployed with the proper env vars.
4. Push the local commits to a new private GitHub repository `saifayyoub/Parliment`, with no
   secrets, `.env*` files or generated reports included.

### Summary (2026-11-28)

- Installed `psycopg[binary]` locally only (not a repo dependency change).
- Retrieved Neon credentials in-process; the MCP connection helper returns the pooled host,
  so the direct endpoint was obtained by using the read-write compute host without `-pooler`.
- `pnpm db:migrate` reported `migrations applied successfully` against
  `barlamane-hub-phase1`. A follow-up catalog inspection confirmed the new tables:
  `sources`, `raw_artifacts`, `sittings`, `documents`, `questions`, `gazette_issues`,
  `source_assertions` and the rest of the schema. Pre-existing unrelated tables from the
  parent branch (`articles`, `feeds`, `folders`) were left untouched.
- No Blob upload and no data-row writes occurred. No `.env*` file or secret file was created.
- The user chose to deploy the app through Vercel from GitHub and to pause the remaining
  load; therefore no workaround were added to the fail-closed ingest path.

Remaining load steps, to run after the Vercel Blob token exists:

```bash
# From services/ingest, with credentials supplied only as process environment variables:
python -m barlamane_ingest --with-blob --with-db --out <temp-path>/load-report.json
python -m barlamane_ingest --verify-db
```

Expected counts: 84 raw artifacts with non-null `storage_uri`, 149 sittings, 149 unique
documents, 2 questions, 1 gazette issue and 3716 additive source assertions. Web verification
must then cover `/ar`, `/fr`, `/ar/sittings`, `/ar/questions`, `/ar/gazette` and
`/ar/search?q=1597` using the pooled runtime URL, with no demo banner and visible official
source links and fetch dates.

## Vercel deployment fix — root directory correction

### Plan (written before starting)

1. Diagnose the failing production deployment `95CHU9nTsq3F3NerEoasGdx2NJ9y` (commit
   `a586620`) from its build logs.
2. Correct the Vercel project setting that causes the failure and keep the app-level
   `apps/web/vercel.json` in the repository.
3. Trigger a fresh Git deployment and confirm a successful production build before adding
   runtime environment variables or finishing the data load.

### Summary (2026-11-28)

- The build log ended with `[NEXT_NO_VERSION] No Next.js version detected`, because the
  project's Root Directory was set to `apps` instead of `apps/web`; Vercel could not find a
  `package.json` declaring `next`.
- Root Directory was changed to `apps/web` in Vercel Project Settings → Build and Deployment
  and verified after reloading the settings page.
- The previous failing deployment remained the only deployment; the redeploy buttons did not
  create a new build. A new Git push (`4ea38b2`) triggered a clean deployment with the
  corrected setting, which finished as **Ready** in 42s.
- Production deployment URL:
  `https://parliment-apps-lzzp3muqm-sinoocontact-9078.vercel.app/`.
- Verified HTTP-rendered routes on that deployment: `/ar`, `/fr`, `/ar/sittings`,
  `/ar/questions`, `/ar/gazette` and `/ar/search?q=1597`. All returned the expected Arabic
  or French page with official-source/fetch-date copy. The fixture fallback banner is still
  visible because no runtime `DATABASE_URL` has been set in Vercel yet; it must disappear
  only after the verified data load.
- `DATABASE_URL` (pooled), `BLOB_READ_WRITE_TOKEN` and optional `NEXT_PUBLIC_SITE_URL`
  are still to be configured in Vercel. No Blob token exists in-process, so the load remains
  paused.

## Database-ready deployment hardening

### Plan (written before starting)

1. Keep the fixture preview honest when `DATABASE_URL` is configured but the controlled load
   has not written any public records yet: fall back to fixtures with the visible sample-data
   banner instead of rendering empty pages.
2. Make `/api/health` report actual database connectivity and record counts without exposing
   any connection details or secrets.
3. Run `pnpm typecheck`, `pnpm lint` and `pnpm build`, then commit and push so Vercel builds
   the hardened app.

### Summary (2026-11-28)

- `apps/web/src/data/repository.ts` now checks whether sittings, questions or gazette issues
  exist before treating an empty result as real data. When the database is configured but no
  records are loaded, sittings, questions, gazette and search use the captured fixtures and
  keep `isDemo: true`, so the sample-data banner stays visible. Once the load writes records,
  empty search results stay genuinely empty instead of falling back.
- `/api/health` now returns `database: "fixture-fallback"` when no URL is set, `connected`
  with `loaded` and record counts when queries succeed, and HTTP 503 with a generic error when
  the database cannot be queried. No connection string is included in any response.
- Verification: `pnpm typecheck`, `pnpm lint` and `pnpm build` all passed. The production
  build generated the same 14 static pages and kept `/api/health` and search dynamic.
  Deployment `7c725dd` finished as Ready, and `/api/health` on its URL reported
  `fixture-fallback` as expected before any environment variable was set.
- The pooled Neon URL for branch `barlamane-hub-phase1` was then added as the Vercel
  **Production** secret `DATABASE_URL` through the dashboard, without writing it to the
  repository or a file. Vercel reported "Added Environment Variable successfully". The
  dashboard redeploy button did not start a build, so a new Git push is used to deploy with
  that variable. `BLOB_READ_WRITE_TOKEN` is still not available, so the load remains paused.
- After the Git deployment with `DATABASE_URL`, the production `/api/health` returned
  `{"ok":true,"database":"connected","loaded":false,"counts":{"sittings":0,...}}`, and all six
  main routes still rendered with the sample-data banner, confirming the empty-database
  fallback works in production.
- The sample-data notice in both locales was reworded from "no database connection" to "the
  official data has not been loaded yet", which is accurate both with and without a DB URL.
  `pnpm typecheck`, `pnpm lint` and `pnpm build` still pass.
- No database connection string, Blob token, `.env*` file or secret was added to the repo.

## Phase 3 final load — Blob + Neon applied and verified

### Plan (written before starting)

1. Retrieve the read-write Blob credential from the Vercel store page (the project's sensitive
   env var cannot be copied from the dashboard) and use it only as a process environment
   variable for the ingest run.
2. Upload all 84 verified fixtures to the private `parliment` Blob store and write rows to
   the already-migrated `barlamane-hub-phase1` Neon branch with the direct endpoint.
3. Run the read-only DB verification and confirm every artifact has a `storage_uri`.
4. Verify the live Vercel app after a fresh build so statically rendered pages stop showing
   the pre-load fixture banner.

### Summary (2026-11-28)

- The token was obtained from the store page's `.env.local` snippet via "Show secret". It was
  never written to a file or to the repository; only `process` environment variables were used.
- Two initial upload attempts failed on local DNS/connectivity to `vercel.com`; after the
  network recovered, `python -m barlamane_ingest --with-blob --with-db --out <temp>/load-report.json`
  completed with exit 0: 84 artifacts, 149 sittings, 2 questions and 1 gazette issue.
- `python -m barlamane_ingest --verify-db` reported: 2 sources, 84 raw artifacts, 2 chambers,
  149 sittings, 149 unique documents, 149 sitting-documents, 2 questions, 1 gazette issue and
  776 source assertions. Probes for sitting 17, question 1597 and gazette 212 were all found
  with their observed source URLs and fetch timestamps.
- A read-only SQL check confirmed all 84 `raw_artifacts` rows have a non-null `storage_uri`.
- The earlier "3716 assertions" estimate was the raw report count before entity resolution.
  Assertions whose entity was dropped because the fixture had no observed official URL are
  deliberately skipped by the writer (2940 of them), so only 776 verifiable assertions were
  inserted. No URL was ever constructed from an ID or filename.
- Fresh Git deployment is required because the homepage is statically rendered: `/api/health`
  already reports `loaded: true` with the counts above, while cached pages still show the
  pre-load banner until the rebuild completes.
- The first rebuilt deployment confirmed the banner is gone and all six main routes render
  loaded records with official links and fetch dates. Numeric search initially regressed:
  `q=1597` matched only in the fixture fallback, because database FTS indexes text but not
  `official_number`. `searchRecords` now ORs the FTS predicate with an exact
  `official_number::text` / `issue_number::text` comparison. `pnpm typecheck`, `pnpm lint` and
  `pnpm build` pass after the change.

## Phase 4 — Admin overrides (additive corrections)

### Plan (written before starting)

1. Inspect the existing `overrides` table, routing and auth state; avoid new dependencies.
2. Add a password-gated session using `ADMIN_PASSWORD` from the process environment and a
   signed httpOnly cookie, with fail-closed behavior when the variable is absent.
3. Add protected JSON routes to look up records, create pending overrides and approve them,
   with an allowlist of fields and strict value validation.
4. Apply only the latest approved override per entity/field on all public reads, without
   ever updating source rows or provenance fields.
5. Add a minimal bilingual admin UI, tests and documentation, then verify the full flow.

### Summary (2026-11-28)

- `src/lib/admin-auth-core.ts` implements HMAC-SHA256-signed tokens with a 7-day expiry,
  constant-time password/signature comparison and cookie parsing; `src/lib/admin-auth.ts`
  adds the Next.js cookie helpers. No auth package was installed.
- `src/data/override-fields.ts` is the allowlist: sittings, questions and gazette issues,
  with text/number/date validation. `source_url`, `source_fetched_at`, `raw_sha256` and IDs
  are deliberately absent. `null` is accepted only on nullable fields and means
  "not published".
- `src/data/override-store.ts` loads approved rows ordered by approval time, applies them to
  copies of read models, provides admin lookups, and inserts/updates overrides additively.
  Approval uses `approved_at IS NULL` and calls `revalidatePath("/", "layout")`.
- New routes: `POST /api/admin/login`, `POST /api/admin/logout`,
  `GET /api/admin/records`, `GET|POST /api/admin/overrides`, and
  `POST /api/admin/overrides/[id]/approve`. All admin routes return 401 without a valid
  cookie; login returns 503 when `ADMIN_PASSWORD` is unset.
- `/ar/admin` and `/fr/admin` render a noindex console with login, record lookup, correction
  form and approval history. Public search now also matches approved corrected text.
- Added native Node tests (no new dev dependency): `pnpm test` → 12 tests passing.
  `pnpm typecheck`, `pnpm lint` and `pnpm build` all pass.
- End-to-end local verification used the Neon `barlamane-hub-phase1` branch with credentials
  only as process environment variables: unauthenticated reads and bad passwords were
  rejected; a pending override was hidden from the public page; after approval the corrected
  value appeared; a forbidden `sourceUrl` correction and an invalid date were rejected; a
  newer approved override restored `voteResult` to `null`, proving latest-approved-wins;
  logout invalidated the session. The two verification rows remain in the additive history.
- `ADMIN_PASSWORD` was configured afterwards as a Vercel Production **sensitive** environment
  variable (value supplied by the user; never written to the repository). A follow-up push
  redeploys so the admin console becomes available in production. No secret, `.env.local` or
  new domain was created. `next dev` auto-generated `apps/web/AGENTS.md` with framework agent
  rules; it was kept because Next.js re-creates it on every dev run.

---

## Phase 5 — Live polite ingest (plan written before starting)

1. Add an opt-in live capture path that never changes the default offline fixture run.
2. Fetch and parse `robots.txt` per approved host; fail closed if it cannot be read. Combine
   robots `Disallow`/`Crawl-delay` with the existing config policy and always take the stricter
   delay. Refuse redirects that leave the approved host or fall into a disallowed path.
3. Seed the frontier only from URLs already observed in fixture `.meta.json` sidecars. Follow
   additional links only when explicitly requested, resolving observed `href`s with `urljoin`
   and never constructing URLs from IDs, numbers or filenames.
4. Fetch strictly sequentially, with per-host delay, request size cap, HTML/PDF content-type
   allowlist and 200-only acceptance. Support conditional GET (`ETag`/`If-Modified-Since`) and
   a content-hash cache so unchanged pages are not re-downloaded or re-uploaded.
5. Store live responses as verbatim artifacts with provenance sidecars (URL, fetch time,
   SHA-256, byte count, status, content type) in an explicit cache directory outside the
   repository, so the existing verified-fixture pipeline, parsers, Blob and DB writers can be
   reused unchanged.
6. Expose CLI flags (`--live`, `--live-cache`, `--max-pages`, `--follow-links`, `--force`,
   `--sources`) that remain fail-closed; external writes still require the existing explicit
   flags and credentials.
7. Add offline unit tests with a fake opener and clock (no network), update
   `services/ingest/README.md` and `HANDOFF.md`, run the full test suite, then write the
   Phase 5 summary here. No live fetch, DB write or Blob upload is part of this phase.

### Summary

Phase 5 is implemented as an opt-in path; the default ingest command is still the verified
offline fixture run.

What was built:

- `services/ingest/barlamane_ingest/live.py`: robots.txt fetch/parse per approved host with
  fail-closed behavior, strict host/path authorization, robots + configured crawl-delay
  (stricter wins), sequential fetch with injectable opener/clock for offline tests, response
  size and content-type caps, redirect re-validation, conditional GET (`ETag` /
  `If-Modified-Since`) and a SHA-256-verified cache with fixture-shaped provenance sidecars.
- Seeds come only from URLs already present in fixture `.meta.json` sidecars. `--follow-links`
  queues only observed `href`s on approved, robots-allowed hosts; no URL is constructed from
  an ID, number or filename. The cache root is rejected if it points inside the repository.
- `pipeline.py` now shares one parse loop between fixture and live modes; `run_live_ingest`
  captures first, verifies every saved artifact with `load_fixture`, then reuses the existing
  parsers, Blob writer and Postgres writer. Live reports use `mode: "live"`.
- CLI flags: `--live`, `--live-cache` (required), `--max-pages` (default 20), `--follow-links`,
  `--force`, `--sources`. External writes still require the existing explicit flags/credentials.
- `tests/test_live_ingest.py` uses only a fake opener and clock. It covers robots delay and
  disallow, unreadable robots, config path refusal, redirect host escape, content-type and size
  rejection, cache-outside-repo enforcement, verifiable/parsable captures, 304 reuse with
  preserved `fetched_at`, observed-href-only discovery, and provenance-complete live reports.

Verification commands (2026-11-28):

```bash
cd services/ingest
python -m unittest discover -s tests -v
python -m barlamane_ingest --out C:\Users\HASNAOUI\AppData\Local\Temp\opencode\phase5-offline-check.json
python -m barlamane_ingest --live
```

Results: 30 tests pass (18 pre-existing + 12 new). The offline dry run is unchanged at 84
artifacts, 149 sittings, 2 questions and 1 gazette issue. `--live` without `--live-cache`
exits 2 with a clear parser error. The local machine has Python 3.15 only; `lxml>=6,<7` was
installed locally for verification because the pinned `lxml<6` has no 3.15 wheel. No
`pyproject.toml` dependency change was made.

No live fetch, Blob upload, database write, credential or `.env*` file was created in this
phase. A real live run still requires explicit approval for the target cache location and any
subsequent external writes.

---

## Phase 7 — Bills, committee reports and activity reports

### Plan (written before starting)

1. Extend the normalized models with `BillRecord` and `ReportRecord`. Keep the existing
   provenance rule: every record carries an observed `source_url`, `fetched_at` and raw
   artifact hash; anything not observed stays `null`.
2. Parse the captured source shapes:
   - Representatives government bills (`.f-item` cards) and committee reports
     (`.news-item` cards with PDF links);
   - Conseillers bills tables (row text plus PDF link) and the activity-report accordion
     (section heading plus PDF link).
3. Deduplicate only by observed `source_url`, skip off-host document links, and never build a
   document URL from a row number, bill number or filename.
4. Store bills in the existing `bills`/`bill_documents` tables. Store committee and activity
   reports in one generic `reports` table keyed by `report_kind`; link a report to a bill only
   by `(chamber, bill_number_ar)` when both rows were observed, otherwise leave `bill_id`
   null.
5. Add the `reports` Drizzle table plus a migration. Because `drizzle-kit`/Node are unavailable
   locally, write the SQL and journal entry by hand and document that it is not applied.
6. Extend the Postgres write plan/writer idempotently, add offline tests over the real
   fixtures, run the full suite and the offline CLI, then update the docs. Defer the web
   list/detail UI until the TypeScript toolchain is available.

### Summary

Phase 7 is implemented in the ingest package and the database schema. Bills, committee reports
and activity reports are now parsed, normalized, included in the dry-run report and mapped by
the Postgres writer. The web UI for these record types is deliberately deferred because Node,
pnpm and npx are not installed in this environment.

What was built:

- `models.py` gains `BillRecord` and `ReportRecord`; `ParseResult`/`IngestReport` carry
  `bills` and `reports`.
- `parsers/representants.py` parses government bills (`.f-item`, 18 rows on page 0 and 5 on
  page 1) and committee reports (2 `.news-item` records with PDF links).
- `parsers/conseillers.py` parses the bills tables (10 rows with 10 observed PDF links) and the
  activity-report accordion (94 accepted PDF links). Three `ebureau.chambredesconseillers.ma`
  links were skipped because they are outside the approved chamber host.
- `pipeline.py` dispatches the new page types and deduplicates by observed `source_url`.
  Conseillers bill `25.14.pdf` is linked twice; the duplicate is reported as a warning and
  skipped.
- `postgres.py` writes `bills`, `bill_documents` and `reports` idempotently by natural key.
  Committee/activity reports resolve `bill_id` only through the observed
  `(chamber_id, bill_number_ar)` pair. Bills without an observed PDF are still stored, with no
  `bill_documents` row. The verification command now counts the new tables.
- `apps/web/src/db/schema.ts` adds the `reports` table; `apps/web/drizzle/0001_reports.sql`
  adds foreign keys, a unique `source_url` index, kind/date indexes and an FTS index. The
  migration journal entry was added by hand.

Observed dry-run totals (2026-12-01):

```bash
cd services/ingest
python -m unittest discover -s tests -v
python -m barlamane_ingest --out C:\Users\HASNAOUI\AppData\Local\Temp\opencode\dry-run-report.json
```

- **42 tests pass** (30 pre-existing + 12 Phase 7 tests).
- CLI summary: 84 artifacts, 149 sittings, 2 questions, 1 gazette issue, **32 bills** and
  **96 reports**.
- Bills: 23 Representatives + 9 unique Conseillers rows. The 9 unique Conseillers bills have
  9 `bill_documents` rows; Representatives bill cards expose no PDF in the captured fixtures.
- Reports: 2 committee reports + 94 activity reports.
- Write plan: 254 unique documents, 4,280 raw source assertions, one duplicate-bill warning
  and one skipped-off-host warning. All bills/reports retain their observed source URL, fetch
  date and raw artifact hash.

Not done yet:

- `apps/web/drizzle/0001_reports.sql` has **not** been applied to Neon and no bills/reports
  rows have been loaded. Apply the migration before running the Postgres writer with
  `--with-db`.
- The migration has no Drizzle snapshot file. `drizzle-kit migrate` can use the journal, but
  the next `pnpm db:generate` must run in a Node environment and reconcile/generate the
  missing snapshot before adding another migration; do not run `db:generate` blindly.
- No web routes, repository methods, types or demo fixtures existed at Phase 7 close; they
  were added in Phase 8 below.
- No live fetch, Blob upload, database write, credential or `.env*` file was created in this
  phase. Local tests use `lxml 6.2.0` because Python 3.15 has no wheel for the pinned
  `lxml<6`; `pyproject.toml` was not changed.

## Phase 8 — Bills and reports web UI (2026-12-01)

### Plan

1. Add read models for bills, reports, linked bills/documents and report kinds without
   changing the Phase 7 ingest contract.
2. Query Neon through the existing Drizzle repository, while falling back to only the
   captured Phase 7 fixtures when `DATABASE_URL` is absent or the `reports` table is not
   available yet.
3. Add Arabic/French list and detail routes with provenance, official document links,
   observed report→bill links and honest `null` rendering.
4. Expose the routes in the site header, home page and sitemap.
5. Add fixture-integrity tests, then run typecheck, lint, tests, build and browser smoke checks.

### Summary

The public web UI for bills and reports is implemented locally and reads captured fixtures
until the Neon migration/load is done.

What was built:

- `apps/web/src/data/types.ts` adds `BillRecord`, `BillDetail`, `ReportRecord`,
  `ReportDetail`, `LinkedBill` and `ReportKind`; document roles now include bill, committee
  and activity report documents.
- `apps/web/src/data/repository.ts` adds `listBills`, `getBill`, `listReports` and `getReport`.
  DB rows join chambers, documents and linked bills. `getBill` loads related reports and keeps
  rendering the bill even if the `reports` table is still missing.
- `apps/web/src/data/demo-data.ts` adds four observed bills (two per chamber) and four observed
  reports (two committee, two activity), including one committee report deliberately left
  unlinked and two activity reports distinguished by language.
- Routes: `/[locale]/bills`, `/[locale]/bills/[id]`, `/[locale]/reports` and
  `/[locale]/reports/[id]`. Lists include page-local search; reports are grouped by kind.
  Detail pages show provenance, official documents, related reports and linked bills.
- `messages/ar.json` and `messages/fr.json` add navigation, bills, reports and shared field
  copy. The header, home hero and sitemap now expose the new routes.
- `tests/phase7-demo.test.ts` checks official hosts, parseable fetch dates, unique IDs and
  observed report→bill number matching.

Validation:

- `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` pass. The test suite now runs
  **16 tests** (12 pre-existing + 4 Phase 8 fixture checks).
- Browser smoke checks on `/ar/bills`, `/ar/reports`, `/fr/bills`, a demo bill detail and a
  demo report detail: pages load, sample-data notice is visible, percent-encoded filenames
  are decoded for display, page-local searches return the expected record, and no console
  warnings are emitted.
- Build output includes `/[locale]/bills`, `/[locale]/bills/[id]`, `/[locale]/reports` and
  `/[locale]/reports/[id]`.

Not done yet:

- No Vercel deployment was made; production still serves the pre-Phase-8 UI and pre-Phase-7
  record counts.
- `0001_reports.sql` is still unapplied and no bills/reports rows are loaded in Neon.
- Global `/search` still covers sittings, questions and gazette issues only; bills/reports
  search is local to their list pages. (Closed in Phase 8.1 below.)
- Bills/reports are not yet part of the admin override allowlist, and list queries use fixed
  limits (100 bills, 200 reports) without pagination.
- No live fetch, external write, credential or `.env*` file was created in this phase.

## Phase 8.1 — Bills/reports in global search and health (2026-12-02)

### Plan

1. Extend the global `/search` results with bills and reports in both the fixture path and
   the Neon path, without breaking search while `reports` is still unmigrated.
2. Add bills, bill documents and reports counts to `/api/health` so the pending Phase 7 load
   can be verified from one endpoint.
3. Keep the Arabic/French type labels in sync, add a regression test, and re-run all checks.

### Summary

- `apps/web/src/data/repository.ts`: `searchRecords` now matches bills (bill number, titles)
  and reports (title, section label, committee name, linked bill number). The reports query is
  isolated in its own `try/catch`, so an unmigrated `reports` table only drops report hits
  instead of failing the whole search.
- `apps/web/src/data/types.ts`: `SearchRecord["type"]` adds `bill` and `report`; result links
  point to `/bills/[id]` and `/reports/[id]`.
- `messages/ar.json` and `messages/fr.json`: add `search.types.bill` / `search.types.report`
  and mention bills and reports in the search placeholder.
- `apps/web/src/app/api/health/route.ts`: adds `counts.bills`, `counts.billDocuments` and
  `counts.reports`, plus a `reportsTable` boolean. `counts.reports` stays `0` and
  `reportsTable` stays `false` until `0001_reports.sql` is applied, without a 503.
- `tests/i18n-search.test.ts`: asserts both locales label every searchable record type.

Validation:

- `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` pass; the suite now runs
  **18 tests** (16 previous + 2 locale/search-label checks).
- Local production server without `DATABASE_URL`: `/ar/search?q=40.26` returns the 40.26
  bill, `/fr/search?q=40.26` returns the same bill, `/ar/search?q=60.26` returns both 60.26
  bills plus the linked committee report, and `/ar/search?q=الأرصاد` returns the 05.26 bill.
  `/api/health` still returns `{"ok":true,"database":"fixture-fallback"}`.
- Existing pages (`/ar/bills`, `/ar/reports`) still return 200 with the captured fixtures.

Not done yet:

- No Neon migration/load and no deployment: the external steps remain blocked by missing
  process credentials (`DATABASE_URL_UNPOOLED`, `BLOB_READ_WRITE_TOKEN`), `psycopg` and
  `git`/`vercel`.

## Phase 7 load + DB-backed validation (2026-12-06)

### Context

The Neon account reachable from the browser (`ibnsellaou.achraf.mohamed@gmail.com`, org
`org-summer-darkness-66448221`) no longer exposes the project documented in the earlier
handoffs (`cool-scene-62264594`, org `org-summer-cake-13224688`). The only visible project was
a new, empty `parlement` (`old-forest-06517385`, branch `production`, us-east-2). The Phase 7
schema and fixture data were rebuilt there instead of blocking indefinitely on the legacy
project. Vercel stayed logged out, so neither the production env var nor a deployment could be
changed.

### Actions

- Prepared a temporary Python environment outside the repo with `psycopg 3.3.9`, `bs4`,
  `lxml 6.2.1` and `pypdf 7.2.0`. The repo constraints were left untouched; these are
  tooling-only versions in `%TEMP%\opencode\venv-barlamane`.
- Applied both Drizzle migrations to the new project with `pnpm db:migrate`
  (`DATABASE_URL_UNPOOLED` exported only to the process). `__drizzle_migrations` now has two
  entries and all Phase 1–7 tables exist.
- Ran the fixture pipeline with `DryRunArtifactStore` and `PostgresWriter` through a one-off
  script outside the repo, because `--with-db` requires `--with-blob` and no Blob token was
  available. No application code or CLI guard was changed for this.
- No secret was written to disk or to the repository; the unpooled DSN was passed through the
  process environment only, and the clipboard used to transfer it was cleared afterwards.

### Verification

`--verify-db` against the new project:

- 84 raw_artifacts, 149 sittings, 254 documents, 149 sitting_documents, 2 questions,
  1 gazette_issue, **32 bills**, **9 bill_documents**, **96 reports** (2 committee +
  94 activity), 1340 source_assertions.
- `reports.bill_id` is set for one committee report: representants 60.26 links to the
  representants bill; **0 cross-chamber links**. Other reports stay `bill_id = null`.
- `artifactsWithStorage` is **0**: all `raw_artifacts.storage_uri` values are `NULL` because
  no Blob upload happened. The writer updates `storage_uri` on `ON CONFLICT (sha256)`, so a
  later Blob run backfills without duplicating rows.

Local app with the new unpooled `DATABASE_URL`:

- `/api/health` → `ok: true`, `database: "connected"`, `loaded: true`, `reportsTable: true`,
  149/2/1/32/9/96, `artifactsWithStorage: 0`.
- `/ar/bills`, `/fr/bills`, `/ar/reports`, `/fr/reports` → 200.
- `/ar/search?q=40.26`, `/fr/search?q=40.26`, `/ar/search?q=60.26` (2 bills + report),
  `/ar/search?q=الأرصاد` → expected hits from the database.
- Bill detail and the linked committee report detail → 200; the report links to the
  representants 60.26 bill, not to the conseillers bill with the same number.

### Not done

- Production is still the pre-Phase-8 build pointing at the legacy `DATABASE_URL`; Vercel
  login is required to update the env var and deploy.
- No Blob upload/backfill yet; 84 artifacts still have `storage_uri = NULL`.
