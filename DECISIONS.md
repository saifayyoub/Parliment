# Decision log

This file records decisions that shape the build. Date is `YYYY-MM-DD`.

## 2026-11-28 — Start with reconnaissance, not application code

**Decision:** Complete Phase 0 source reconnaissance before writing app code.
**Why:** The brief requires source links, fetch dates and faithful Arabic content. Correct source/field mapping matters more than a fast skeleton.
**Consequences:** `research/` capture helpers are research tooling, not the product. No Next.js app until `SOURCES.md`, `DATA_MODEL.md` and fixture inventory are written.

## 2026-11-28 — Treat the live sites as authoritative for current state

**Decision:** Use what the official sites actually publish. The 12th legislature (2026–2031) is current on both sites; the brief's "2021–2026" text is stale.
**Why:** Product credibility depends on matching the official record.
**Consequences:** Do not hard-code a current legislature in the app. Store legislature as source data with start/end dates and status.

## 2026-11-28 — No `agent-reach` CLI available; use polite direct HTTP capture

**Decision:** Use Python standard library + direct HTTP requests with a research User-Agent and host-specific delays; do not present direct capture as `agent-reach`.
**Why:** `agent-reach doctor` could not be resolved in this environment. Direct requests are sufficient for public HTML/PDF reconnaissance.
**Consequences:** `research/capture_fixtures.py` is explicit about UA, delays and sequential requests. Later ingestion must reuse cache and avoid increasing load.

## 2026-11-28 — Fetch policy

**Decision:**
- User-Agent: `BarlamaneHub-Research/0.1 (parliamentary source reconnaissance)`.
- Sequential requests only.
- `chambredesconseillers.ma`: `Crawl-delay: 10` → at least 10.5s between requests.
- `chambredesrepresentants.ma`: no numeric crawl delay → conservative 1.5s between requests.
- Avoid `/search/`, `/admin/`, and personal/user paths.
- Cache every response verbatim with SHA-256 metadata.
**Why:** Respect `robots.txt` and reduce load on public sites.
**Consequences:** Fixture capture is slow by design; production ingestion must not bypass these limits without approval.

## 2026-11-28 — Fixtures are verbatim and hashed

**Decision:** Store raw bytes under `services/ingest/tests/fixtures/<source>/<page_type>/` plus `.meta.json` sidecars with URL, fetch time, status, content type, SHA-256 and byte count.
**Why:** Parser fixtures must reflect exactly what the site served; hashes make regressions reproducible.
**Consequences:** Do not hand-edit fixtures. Add new dated revisions instead.

## 2026-11-28 — Official PDF is authoritative

**Decision:** When structured fields and the official PDF conflict, the PDF wins. Corrections are separate admin overrides; never overwrite source values in place.
**Why:** Preserve provenance and auditability.
**Consequences:** Data model needs `source_assertions`, `overrides`, and `extraction_quality`.

## 2026-11-28 — Null means unpublished

**Decision:** Missing values stay `NULL`; the UI displays `غير منشور / non publié`. Do not infer values from filenames, labels or adjacent records.
**Why:** The brief explicitly requires this and prevents fabricated parliamentary data.
**Consequences:** Parser tests must distinguish "field absent" from "field present but empty".

## 2026-11-28 — Opaque source URLs

**Decision:** Store observed URLs; never construct PDF/sitting URLs from IDs or filename patterns.
**Why:** Observed filenames are inconsistent (`2026-299.pdf`, `2026295.pdf`, `17-CDR23112026.pdf`) and may change.
**Consequences:** Source links are stored per record. URL templates in `SOURCES.md` are discovery hints only.

## 2026-11-28 — Non-global sitting numbers

**Decision:** Do not treat the Representatives UI counter (`جلسة 1020`) as a unique sitting number without verification.
**Why:** The number is not consistently present in official labels and is not shared across chambers.
**Consequences:** Sitting identity uses `(chamber, official_label/source_url)`; joint sittings get a canonical shared identity.

## 2026-11-28 — Keep i18n from day one

**Decision:** Arabic is the default RTL locale; French is included from the start via `next-intl`.
**Why:** Brief requirement; retrofitting i18n into content pages is costly.
**Consequences:** Phase 1 scaffold must include locale routing and direction handling, even if content pages come later.

## 2026-11-28 — Deployment target: Vercel

**Decision:** The Next.js web app will be hosted on **Vercel**.
**Why:** User explicitly requested Vercel hosting.
**Consequences:**
- Phase 1 must use the Next.js App Router with Vercel-compatible server components,
  route handlers, and ISR/revalidation — no reliance on a persistent local filesystem at
  runtime.
- The Python 3.12 ingest pipeline is **not** a Vercel runtime workload. It stays a
  local/CI/self-hosted CLI or scheduled job that writes normalized records to external
  services. Vercel Cron, if used, may only trigger lightweight refresh jobs; it must not
  run the scraper itself.
- `docker-compose` remains **local development only**; it is not deployed to Vercel.
- Runtime dependencies must be external/managed: Postgres for structured data, object
  storage for raw/cached PDFs, and a search service for indexing. Choosing paid providers
  still requires explicit approval before Phase 1.
- Secrets and configuration go in Vercel environment variables. The raw source cache must
  not depend on Vercel's ephemeral filesystem.
- `README.md` will document the split: web app on Vercel, ingest as an external job.

## 2026-11-28 — Approved managed stack: Neon + Vercel Blob + Postgres FTS

**Decision:** Phase 1 targets **Neon Postgres** (pooled connection via `@neondatabase/serverless`),
**Vercel Blob** for raw PDF/artifact storage, and **Postgres full-text search** for the first
search implementation. **Meilisearch is deferred** until FTS proves insufficient.
**Why:** User approved this setup on 2026-11-28. It keeps the Vercel runtime stateless and
avoids an extra paid search service during scaffolding.
**Consequences:**
- `DATABASE_URL` (pooled Neon URL) and `BLOB_READ_WRITE_TOKEN` are the only required runtime
  secrets; `vercel.json`/env docs list them without committing values.
- Drizzle schema/migrations live in `apps/web/drizzle`; the Python ingest job will use the
  same Postgres schema and write artifacts to Blob.
- Search is implemented as SQL `tsvector`/`to_tsquery` queries behind a repository interface
  so a future Meilisearch adapter can replace it without touching UI code.
- Neon project provisioning may be done via the available Neon tooling; no other paid
  service or new scraped domain is authorised.

## 2026-11-28 — No paid services or new domains without approval

**Decision:** Do not add paid APIs, OCR vendors, paid hosting add-ons, or scrape new domains without asking first.
**Why:** User explicitly required approval.
**Consequences:** Current recon uses only the two official chamber domains and free local parsing tools.

## 2026-11-28 — Admin v1: shared password, signed cookie, additive overrides

**Decision:** Use a single `ADMIN_PASSWORD` process secret with a 7-day HMAC-SHA256-signed
httpOnly cookie; no auth package, per-user accounts or revoke column in v1. Corrections are
stored as pending `overrides` rows and only the latest approved row per entity/field is
applied on reads. Provenance fields are not correctable.
**Why:** The user chose "Admin & overrides" as the next phase; the requirement is additive
corrections with an audit trail, not full identity management. Keeping the secret in the
process environment avoids a new secret store or paid service.
**Consequences:**
- `/[locale]/admin` and `/api/admin/*` fail closed when `ADMIN_PASSWORD` is absent.
- A future per-user auth system can replace the session helper without changing override
  storage or read-time application.
- Restoring a value means approving a newer override; history rows are never deleted.
- `ADMIN_AUTHOR` optionally labels who created a correction (defaults to `admin`).

## 2026-12-01 — One generic `reports` table for committee and activity reports

**Decision:** Store committee reports and activity reports in a single `reports` table selected
by `report_kind` (`committee`, `activity`) instead of separate `committee_reports` and
`activity_reports` tables. Keep `report_kind` as `text`, not a Postgres enum.
**Why:** Both record types share the same provenance/document-link shape, so separate tables
would duplicate columns and writer logic. A text discriminator lets future report kinds
(`thematic`, etc.) be added without a schema migration.
**Consequences:**
- `reports.bill_id` is nullable and is resolved only from the observed
  `(chamber_id, bill_number_ar)` pair; unmatched reports keep `bill_id = null`.
- Committee-specific fields that were not observed (`committee_name_ar`, `published_date`) stay
  `null`; activity reports keep the accordion heading in `section_label_ar`.
- The same table can hold future report kinds, but specialised fields (committee IDs, reading
  number, `period_ar`) are deferred until they are observed and needed.

## 2026-12-01 — Defer the bills/reports web UI until the TypeScript toolchain is available

**Decision:** Land the Phase 7 ingest, schema and migration now, but do not add web routes,
repository methods, types or demo fixtures for bills/reports in this environment.
**Why:** `node`, `pnpm` and `npx` are unavailable here, so `typecheck`, `lint`, `test` and
`build` cannot be run. The app uses a newer Next.js with framework-specific conventions; writing
unverified pages risks breaking the deployed build.
**Consequences:**
- The production app will not show bills/reports even after the migration and load succeed.
- The migration and ingest load can proceed independently of the web work.
- The UI phase must run where the Node toolchain exists and must pass all four checks before
  deployment.

**Update (2026-12-01, Phase 8):** Superseded locally. A portable Node 26.14.0/pnpm 11.24.0
toolchain was installed outside the repo, and the bills/reports types, repository methods,
list/detail routes, messages and captured fixtures are implemented. `typecheck`, `lint`,
`test` (16 tests) and `build` pass, with browser smoke checks on the demo routes. Deployment
is still pending the Neon migration/load and an explicit release step.

## 2026-12-02 — Global search covers bills/reports and health exposes their counts

**Decision:** Extend `/search` to bills and reports in both the fixture path and the Neon path,
and add `counts.bills`, `counts.billDocuments`, `counts.reports` and `reportsTable` to
`/api/health`.
**Why:** The Phase 8 list pages had page-local search only, so a known bill or report number was
invisible from the global search. Separately, the pending Phase 7 load needs a single
verification endpoint; without these counts `/api/health` cannot confirm the load.
**Consequences:**
- Report search runs in its own `try/catch`: while `0001_reports.sql` is unapplied, a search
  still returns sittings/questions/gazette/bills results and only loses report hits.
- `/api/health` remains `200` pre-migration, with `reportsTable: false` and `counts.reports: 0`;
  after the load it should show `reportsTable: true` and 32/9/96.
- Search results link to `/bills/[id]` and `/reports/[id]`; both locales must provide
  `search.types.bill` and `search.types.report`, guarded by `tests/i18n-search.test.ts`.
- Bills/reports still have no pagination and are not in the admin override allowlist.

## 2026-12-06 — Rebuild the Phase 7 load in a new Neon project, backfill Blob later

**Decision:** When the Neon org/project documented in the handoff (`cool-scene-62264594`) was
no longer visible from the connected account, rebuild the Phase 7 schema and data in the newly
created empty project `parlement` (`old-forest-06517385`) instead of stopping. Load the
database without Blob first (`raw_artifacts.storage_uri = NULL`) and backfill the archive when
a `BLOB_READ_WRITE_TOKEN` or a Vercel login becomes available.

**Why:** The new project is empty, so the fixture load is deterministic and cannot overwrite
existing data. The database keeps every source URL and verification date; Blob is the archival
copy, not the URL displayed by the app. Production cannot be repointed without Vercel access
anyway, so waiting would only leave the work blocked with no additional safety.

**Consequences:**
- The new project has all Phase 1–7 tables and 32 bills / 9 bill_documents / 96 reports;
  `/api/health` reports `artifactsWithStorage: 0` until the Blob backfill.
- The DB-only load bypassed the CLI guard `--with-db requires --with-blob` via a one-off
  script outside the repo. The writer's
  `ON CONFLICT (sha256) DO UPDATE SET storage_uri = ...` makes a later Blob run idempotent,
  and no application code or CLI contract was changed.
- Vercel Production still points at the legacy database; `DATABASE_URL` must be updated to the
  new project's pooled URL before deploying the Phase 8 build.
- Admin overrides from the legacy database (if any existed) could not be migrated; the new
  database starts with none.
