# Ingest package (Phase 2 + Phase 3 wiring)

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
- Representants sitting-item, question-item and gazette-issue parsers;
- Conseillers quicktab-aware sitting listing parser (all five panes render in one response);
- conservative Arabic-digit/date normalization (`لم يجب عنه بعد` → unanswered + `NULL`s,
  Hijri-only dates stay `NULL`);
- PDF text extraction with `low`/`unverified` quality, `ocr_applied = false` and
  `needs_review = true`;
- JSON dry-run writer and an entity-identity map for additive source assertions;
- opt-in Vercel Blob adapter using the documented server-side PUT contract, SHA-256
  pathnames, private access, and returned-URL validation;
- opt-in direct-URL Postgres writer with idempotent inserts, no overwrites of existing
  source rows, additive assertions and pooled-URL rejection;
- read-only `--verify-db` counts/probes.

External writes are explicit and fail closed when credentials are absent:

```bash
# Only after explicit approval to apply the migration and use the target secrets.
python -m barlamane_ingest --with-blob --with-db --out <path-outside-the-repo>/load-report.json
python -m barlamane_ingest --verify-db
```

`--with-blob` reads `BLOB_READ_WRITE_TOKEN`; `--with-db` and `--verify-db` read
`DATABASE_URL_UNPOOLED`. Nothing is written to `.env*`. The generated web migration has
**not** been applied; no Neon/Blob side effects occur unless those flags are used with real
credentials.

Deliberately not wired yet:

- live fetching and robots-aware scheduling beyond the scaffold;
- OCR, full PDF field extraction, admin overrides and Meilisearch;
- automatic migration application by the ingest job.

Field names follow `apps/web/src/db/schema.ts`; identity and provenance rules follow
`DATA_MODEL.md`.
