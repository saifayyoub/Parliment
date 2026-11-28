# Ingest skeleton (Phase 2)

Python 3.12 package for Barlamane Hub ingest. It is **offline-first**: fixture parsing,
normalization and dry-run reporting require no network, database, Blob token or env file.

```bash
cd services/ingest
python -m unittest discover -s tests -v
python -m barlamane_ingest --out dry-run-report.json
python -m barlamane_ingest --include-pdf-text --out dry-run-report-with-pdf.json
```

The report is derived only from verbatim fixtures under `tests/fixtures/`. Each artifact is
verified against its `.meta.json` (SHA-256 and byte count) before parsing. Every record
carries the observed `source_url` and `fetched_at`; URLs are resolved from observed `href`s
only, never constructed from sitting numbers or filenames.

What is implemented:

- verified fixture loading and a sequential polite fetcher scaffold (the fetcher is never
  called by tests);
- Representants sitting-item, question-item and gazette-issue parsers;
- Conseillers quicktab-aware sitting listing parser (all five panes render in one response);
- conservative Arabic-digit/date normalization (`لم يجب عنه بعد` → unanswered + `NULL`s,
  Hijri-only dates stay `NULL`);
- PDF text extraction with `low`/`unverified` quality, `ocr_applied = false` and
  `needs_review = true`;
- `ArtifactStore` / `DatabaseWriter` protocols and a JSON dry-run writer.

What is deliberately not wired yet:

- live fetching and robots-aware scheduling beyond the scaffold;
- Vercel Blob uploads and Postgres writes (the reviewed migration has not been applied);
- OCR, full PDF field extraction, admin overrides and Meilisearch.

Field names follow `apps/web/src/db/schema.ts`; identity and provenance rules follow
`DATA_MODEL.md`.
