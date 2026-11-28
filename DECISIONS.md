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
