# Ingest package (Phases 2–7)

Python 3.12 package for Barlamane Hub ingest. The default path is **offline-first**: fixture
parsing, normalization and dry-run reporting require no network, database, Blob token or env
file.

```bash
cd services/ingest
python -m unittest discover -s tests -v
python -m barlamane_ingest --out <path-outside-the-repo>/dry-run-report.json
python -m barlamane_ingest --include-pdf-text --out <path-outside-the-repo>/dry-run-report-pdf.json
```

The report is derived only from verbatim fixtures under `tests/fixtures/`. Each artifact is
verified against its `.meta.json` (SHA-256 and byte count) before parsing. Every record
carries the observed `source_url` and `fetched_at`; URLs are resolved from observed `href`s
only, never constructed from sitting numbers or filenames.

Implemented:

- verified fixture loading and a sequential polite fetcher scaffold (never called by tests);
- Representants sitting-item, question-item, gazette-issue, government-bill and
  committee-report parsers;
- Conseillers quicktab-aware sitting listing parser (all five panes render in one response),
  bills-table parser and activity-report accordion parser;
- conservative Arabic-digit/date normalization (`لم يجب عنه بعد` → unanswered + `NULL`s,
  Hijri-only dates stay `NULL`);
- PDF text extraction with `low`/`unverified` quality, `ocr_applied = false` and
  `needs_review = true`;
- JSON dry-run writer and an entity-identity map for additive source assertions;
- opt-in Vercel Blob adapter using the documented server-side PUT contract, SHA-256
  pathnames, private access, and returned-URL validation;
- opt-in direct-URL Postgres writer with idempotent inserts, no overwrites of existing
  source rows, additive assertions and pooled-URL rejection;
- Postgres mapping for `bills`, `bill_documents` and the generic `reports` table
  (`report_kind = committee` / `activity`), with report→bill linking only by the observed
  `(chamber, bill_number_ar)` pair;
- read-only `--verify-db` counts/probes;
- opt-in live polite capture with robots checks, sequential fetches, conditional GET and a
  verified cache that feeds the same parsers (Phase 5).

Current offline dry-run totals (2026-12-01): 84 artifacts, 149 sittings, 2 questions,
1 gazette issue, **32 bills** and **96 reports** (2 committee + 94 activity). One duplicate
Conseillers bill source URL is reported and skipped; three activity-report links outside the
approved chamber host are reported and skipped. The full suite has **42 tests**.

External writes are explicit and fail closed when credentials are absent:

```bash
# Only after explicit approval to apply the migration and use the target secrets.
python -m barlamane_ingest --with-blob --with-db --out <path-outside-the-repo>/load-report.json
python -m barlamane_ingest --verify-db
```

`--with-blob` reads `BLOB_READ_WRITE_TOKEN`; `--with-db` and `--verify-db` read
`DATABASE_URL_UNPOOLED`. Nothing is written to `.env*`. Migration `0000_*.sql` is applied to
the Neon branch, but `apps/web/drizzle/0001_reports.sql` (the Phase 7 `reports` table) has
**not** been applied. No Neon/Blob side effects occur unless those flags are used with real
credentials, and `--with-db` will fail if the `reports` migration is still missing.

## Live polite capture (opt-in)

The default path stays offline. A live run requires an explicit cache directory **outside the
repository**; it refuses to write inside the repo so the bundled fixtures stay untouched.

```bash
python -m barlamane_ingest --live --live-cache <path-outside-the-repo>/live-cache --max-pages 20
python -m barlamane_ingest --live --live-cache <path-outside-the-repo>/live-cache \
  --sources representants --follow-links --max-pages 10
```

Policy and provenance:

- `robots.txt` is fetched per approved host and must return 200; unreadable robots fail closed.
  `Disallow` and `Crawl-delay` are combined with the static policy (stricter value wins).
- Only URLs already observed in fixture `.meta.json` sidecars are seeds, ordered so a small
  `--max-pages` budget first covers Representatives item pages. `--follow-links` queues only
  observed `href`s on approved hosts; no URL is ever built from a number or filename.
- Requests are strictly sequential; redirects must remain on the approved host and pass robots.
- Only HTTP 200 with `text/html` or `application/pdf` is stored, with a 20 MB per-response cap.
- Cached responses carry `ETag`/`Last-Modified` on re-fetch; HTTP 304 and identical content keep
  the original `fetched_at` and add `last_checked_at`. `--force` bypasses the cache.
- Captures are written verbatim with fixture-shaped `.meta.json` sidecars, verified by SHA-256
  and byte count, then parsed by the same code as offline fixtures. Live reports use
  `mode: "live"`; no record is parsed from a page that failed verification.
- Live capture alone never writes to Blob or Neon. Add `--with-blob`/`--with-db` only after the
  same explicit credential approval used by the offline load.

Deliberately not wired yet:

- web list/detail pages, repository methods and demo fixtures for bills/reports;
- OCR, full PDF field extraction, admin overrides for the new tables and Meilisearch;
- automatic migration application by the ingest job.

Field names follow `apps/web/src/db/schema.ts`; identity and provenance rules follow
`DATA_MODEL.md`. The Phase 7 migration was written by hand because Node/drizzle-kit is not
available locally; reconcile the missing Drizzle snapshot before the next
`pnpm db:generate`.
