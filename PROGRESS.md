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
