# Proposed data model (Phase 0)

This is a **proposal** derived from the captured fixtures. No application tables exist yet.
It is designed for external managed Postgres (Drizzle) with the Next.js app on Vercel;
the Python ingest job writes to the same database and object storage.

## Global rules

1. **Provenance first.** Every human-facing record carries `source_url`, `source_fetched_at`,
   and `raw_artifact_id`. The official PDF is authoritative over HTML-derived fields.
2. **Null is honest.** Missing/unpublished values are `NULL`. The UI renders
   `غير منشور / non publié`. Do not store sentinel strings like `لم يجب عنه بعد` as data;
   normalize them to `NULL` while preserving the raw phrase in the artifact.
3. **Overrides are additive.** Admin corrections live in `overrides`; they never overwrite
   source rows or `source_assertions`. Effective value = latest approved override for that
   entity/field, else the source value. Pending rows are invisible to public reads.
4. **Opaque URLs.** Store observed `href`s. Never synthesize PDF/sitting URLs from IDs.
5. **Bilingual.** Text fields are stored as `*_ar` (authoritative) and nullable `*_fr`
   translations. `NULL` French falls back to Arabic with a visible locale note.
6. **Quality score.** Every extracted record gets `extraction_quality` (`high` / `medium` /
   `low` / `unverified`) plus `ocr_applied` and `needs_review`.

## Source layer

| Table | Purpose | Key fields |
|---|---|---|
| `sources` | The two official chambers | `code` (`representants` / `conseillers`), `base_url`, `robots_policy`, `crawl_delay_seconds`, `user_agent` |
| `source_sections` | Mapped listing/detail pages from `SOURCES.md` | `source_id`, `section_code`, `url_pattern`, `pane_id`, `parser_name`, `enabled` |
| `fetch_runs` | One polite capture/ingest run | `started_at`, `finished_at`, `mode` (`fixture` / `ingest`), `notes` |
| `raw_artifacts` | Verbatim bytes, content-addressed | `sha256` (unique), `source_id`, `source_url`, `content_type`, `bytes`, `fetched_at`, `storage_uri`, `http_status` |

`pane_id` is needed for Conseillers quicktabs (`quicktabs-tabpage-jalassat_tabs-0..4`).
It is part of the identity of a parsed listing, not of the URL query alone.

## Core parliamentary entities

### `chambers`, `legislatures`, `legislative_years`, `sessions`

- `chambers`: `code` (`representants` / `conseillers`), Arabic/French names.
- `legislatures`: `chamber_id`, `ordinal` (11, 12…), `label_ar`, `start_date`, `end_date`,
  `status` (`current` / `past` / `unknown`). Observed: 11th 2021-2026, 12th 2026-2031.
- `legislative_years`: `legislature_id`, `label` (`2026-2027`), `start_date`, `end_date`.
- `sessions`: `legislature_id`, `external_taxonomy_id`, `label_ar` (`دورة أكتوبر 2026`),
  `kind` (`ordinary` / `extraordinary` / `intersession`). Taxonomy IDs are **view-local**:
  e.g. `11388 = 2021-2026` in the archive but a different value in the current listing.
  Store `(source_section_id, external_taxonomy_id)` as a compound key.

### `sittings` and `sitting_participants`

| Field | Notes |
|---|---|
| `id` | internal UUID |
| `chamber_id` | FK |
| `legislature_id` | nullable; derive only from item page / verified source |
| `legislative_year_id` | nullable; item page gives `السنة التشريعية` |
| `session_id` | nullable; from `الدورة التشريعية` |
| `kind` | `plenary` / `oral_questions` / `monthly_questions` / `legislation` / `head_of_government` / `public_policy` / `special` / `joint` / `other` |
| `sub_type` | nullable; preserves `أخرى/مناقشة مشروع المالية` etc. |
| `official_number` | nullable integer from `رقم الجلسة`; **not globally unique** |
| `official_label_ar` | verbatim label when number is absent |
| `sitting_date` | from `<time datetime>` or normalized PDF header; date only |
| `title_ar` / `title_fr` | agenda/topic summary; nullable |
| `agenda_text_ar` | plain text from listing/item; nullable |
| `presiding_officer` | nullable free text; later link to `members` |
| `secretary` | from `أمين الجلسة`; nullable |
| `vote_result` | always `NULL` until an official PDF states it |
| `source_url`, `source_fetched_at`, `raw_artifact_id` | provenance |
| `extraction_quality`, `ocr_applied`, `needs_review` | quality |

**Identity / dedupe:** `UNIQUE (chamber_id, source_section_id, official_number, sitting_date)`
where number exists; otherwise `UNIQUE (source_url)`. Do **not** use the
`جلسة 1020` UI counter. Joint sittings are represented by one `sittings` row with
`kind = joint` plus `sitting_chambers` (many-to-many) and `sitting_source_links`
(one row per chamber's official URL).

### `documents` and `sitting_documents`

`documents` is a generic authoritative-file registry:

- `document_type`: `minutes` / `agenda` / `video` / `committee_report` / `bill_text` /
  `gazette_pdf` / `activity_report` / `thematic_report` / `other`.
- `source_url`, `raw_artifact_id`, `storage_uri`, `sha256`, `bytes`, `mime_type`.
- `original_filename` (verbatim), `published_date` (nullable), `language`.
- `text_ar`, `text_fr` extracted text; `ocr_applied`, `extraction_quality`, `needs_review`.
- `is_authoritative = true` for the original official PDF.

`sitting_documents` links a sitting to documents with a `role` (`minutes`, `agenda`, `video`,
`transcript`). A sitting may have zero or many; zero is valid and displays
`غير منشور / non publié`.

## Legislative work

### `bills`, `bill_documents` and `reports` (implemented subset)

`bills` (implemented):

- `chamber_id`, `legislature_id` nullable, `bill_number_ar` (e.g. `60.26`, `05.26`, `011.26`),
  `title_ar` / `title_fr`, `origin`, `stage_label_ar` (verbatim observed stage),
  `source_url` (unique, observed), `source_fetched_at`, `raw_artifact_id`, quality fields.
  Representatives cards expose no origin cell, so `origin` stays `null`; Conseillers rows
  store the verbatim `الجهة التي احالته` value (e.g. `ورد على المجلس من مجلس النواب`) and do
  not collapse it to `government`/`private_member` without an observed distinction.
- De-dupe by `source_url`. A bill card with no observed PDF is still stored; it simply has no
  `bill_documents` row.
- Not implemented yet: `bill_stages` (separate stage history), `bill_committees`, and
  legislature/session inference. The current `stage_label_ar` preserves what the listing
  showed without inventing dates or stage transitions.
- Observed stage labels include `قيد الدرس - القراءة 1 – أحيل على اللجنة` and
  `صادق عليه مجلس النواب - القراءة 1`. Further stages must be added only when observed.

`bill_documents` (implemented): `bill_id`, `document_id`, `role` (`bill_text` in the current
ingest). Unique on `(bill_id, document_id, role)`.

`reports` (one generic table, implemented):

- `chamber_id`, `report_kind` (`committee` / `activity`; `text`, not an enum), `title_ar`,
  `title_fr`, `section_label_ar`, `committee_name_ar`, `published_date` nullable,
  `bill_id` nullable, `document_id` nullable, `source_url` (unique, observed),
  `source_fetched_at`, `raw_artifact_id`, quality fields, `created_at`.
- `bill_id` is resolved only from the observed `(chamber_id, bill_number_ar)` pair. If no bill
  row matches, it stays `null`; no ID is guessed from a title or filename.
- Committee reports store the observed `.news-item` title and PDF. `committee_name_ar` and
  `published_date` stay `null` when the captured card does not expose them.
- Activity reports store the accordion link label in `title_ar` and the accordion heading in
  `section_label_ar` (e.g. `حصيلة مجلس المستشارين 2024 ـ 2025`).
- De-dupe by `source_url`; FTS covers `title_ar`, `section_label_ar` and `committee_name_ar`.
- Not implemented yet: `thematic_reports`, `period_ar`, committee IDs and reading numbers.

The Phase 7 SQL is `apps/web/drizzle/0001_reports.sql`. It is hand-written and **not applied**
to Neon; see `HANDOFF.md` before running the writer.

### `questions`

- `question_type`: `oral` / `written` / `monthly_oral`.
- `official_number` (e.g. `1348`, `1597`) — scoped by `chamber_id + legislature_id`;
  `subject_ar`, `body_ar`, `asked_date`.
- `answer_date` **nullable** (`تاريخ الجواب`), `answer_text_ar` **nullable**, `status`
  (`answered` / `unanswered` / `unknown`). `لم يجب عنه بعد` → `unanswered` + null dates.
- `ministry_id` nullable (oral question detail pages may omit the ministry entirely —
  store `NULL`, do not infer from sitting topic).
- `sitting_id` nullable link, `group_id` nullable.
- `question_authors`: many-to-many to `members`, with `region_ar`, `committee_ar` captured
  as raw text until members are reconciled.

### `gazette_issues`

- `chamber_id`, `issue_number` (`212`), `published_date` (10/06/2026),
  `index_text_ar` (verbatim `الفهرس`), `document_id` (PDF), `source_url`, `latest_flag`.
- The index references sitting numbers in Arabic words and bill numbers. Provide
  `gazette_issue_refs` for explicitly verified links; leave ambiguous mentions unlinked.

## Supporting entities

- `members`: `chamber_id`, `name_ar`, `slug`, `photo_uri`, `region_ar`, `group_id`.
- `groups`: `chamber_id`, `legislature_id`, `label_ar`, `kind` (`party_group` /
  `parliamentary_grouping`), `source_url`. Note the stale 2021-2027 Conseillers label.
- `committees`: `chamber_id`, `legislature_id`, `label_ar`, `chair_member_id`, `source_url`.
- `reports`: the implemented generic report registry described above; use `report_kind` for
  committee and activity reports. `thematic_reports` remain a planned `report_kind`/extension,
  not a separate table yet.
- `videos`: `sitting_id` nullable, `platform` (`youtube` / `local`), `external_id` or
  `embed_url`, `published_date`, `source_url`.

## Provenance and corrections

```text
source_assertions(entity_table, entity_id, field, value_json, source_url,
                  raw_artifact_id, fetched_at, confidence)

overrides(entity_table, entity_id, field, value_json, reason, author,
          created_at, approved_at)
```

- `source_assertions` is append-only; a re-fetch with the same hash is a no-op, a new hash
  creates a new assertion and flags the record for review.
- `overrides` are the only user-editable values. A new row is pending (`approved_at IS NULL`)
  and becomes effective only after approval; the latest approved row wins. There is no revoke
  in v1, so restoring a source value means approving a newer override with the original value.
  Only an allowlist of display fields is editable: `source_url`, `source_fetched_at`,
  `raw_sha256` and IDs are never correctable. `null` means "not published" on nullable fields.
- `extraction_quality` is recomputed from: HTML field completeness, PDF text direction/glyph
  sanity, OCR usage, and date parse confidence. Low-quality records are indexed but marked
  `needs_review`.

## Vercel-specific consequences

- No runtime filesystem writes. `raw_artifacts.storage_uri` points to object storage, not
  a local path.
- Next.js server components read Postgres directly (pooled connection) and call the search
  index for listing/filter pages. ISR/revalidation is keyed by `source_fetched_at`.
- The Python ingest job is the **only** writer to `raw_artifacts`, `source_assertions` and
  extracted tables. Admin overrides are written by a separate password-protected route;
  applying a scoped DB role for that route is deferred.
- Search documents are projections: `{entity_type, id, title_ar, title_fr, date, chamber,
  legislature, source_url, fetched_at}`. The authoritative record remains in Postgres.
