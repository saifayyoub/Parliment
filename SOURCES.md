# Official sources — reconnaissance (Phase 0)

Reconnaissance date: **2026-11-28**. Fixture capture completed the same day: **84 artifacts**
(raw HTML/PDF + `.meta.json` sidecars) across both chambers. Every statement below comes
from the live official sites, their `robots.txt`, or those captured fixtures. Where
something could not be verified it is marked **UNVERIFIED** rather than guessed.

> **URL rule:** URLs below are observed links, not templates for constructing new ones.
> Store the exact `href` on each record. PDF filenames and slugs are inconsistent across
> pages and years.

> The brief was written as if 2021–2026 were the current legislature. The sites now show
> the **12th legislature 2026–2031**, opened on **09/10/2026** (King's speech). We treat
> the sites as authoritative and model both legislatures. Some chamber pages are
> inconsistently updated (see the Conseil groups page note below).

## Source 1 — Chambre des Représentants / مجلس النواب

| Item | Value |
|---|---|
| Base | `https://www.chambredesrepresentants.ma` |
| Language prefixes | `/ar/`, `/fr/`, `/en/`, `/es/`, `/amz/` (switch links like `/fr?q=`) |
| CMS | Drupal (`/sites/default/files/...`, `/ar/node/<id>`, Views-style `?page=N`) |
| Robots | `User-agent: *` → `Allow: /`; named AI/training crawlers disallowed; Cloudflare `Content-Signal: search=yes,ai-train=no,use=reference`; disallow `/search/`, `/admin/`, `/user/*`, `/core/`, `/profiles/` |
| Effective crawl policy for this project | Identify as `BarlamaneHub-Research/0.1`, reference use only, **≥1.5 s between requests**, no `/search/` or `/admin/`, cache raw responses |

### Sections mapped

| Product need | Observed URL | What it contains | Pagination / selector |
|---|---|---|---|
| Sittings / minutes | `/ar/الجلسات-العامة?page=N` | One sitting per `.q-block3 > .q-b3-item`: `رقم الجلسة`, `الدورة التشريعية`, `جدول الأعمال`, `رئيس الجلسة`, `التاريخ` (`<time datetime>`), `محضر الجلسة` (`a.session_ordre_jour`). Exposed filters: `field_type_seance_value`, `field_code_value_1`, `body_format`, `field_annee_legislative_target_id`, `field_date_value[min]`, `field_date_value[max]`. | `?page=N`; 3 rows/page in fixtures |
| Sitting item page | `/ar/seance-pleiniere/<slug>` e.g. `/ar/seance-pleiniere/jlst-alasylt-alshfhyt-alasbwyt-39` | `h1` = `رقم الجلسة: N`; table rows: `الرقم`, `الولاية التشريعية` (2026-2031), `السنة التشريعية` (2026-2027), `الدورة التشريعية`, `رئيس الجلسة`, `أمين الجلسة`, `نوعية الجلسة`, `التاريخ`, `جدول الاعمال`, `محضر الجلسة` (PDF). | n/a |
| Minutes PDF | `/sites/default/files/seances/<opaque>.pdf` e.g. `17-CDR23112026.pdf`, `132.pdf` | Verbatim official minutes (`محضر الجلسة`). Names mix sitting number, CDR prefix and date; **never construct**. | n/a |
| Agenda | `/ar/agenda?page=N`; sidebar also links `/ar/agenda-seances-plenieres` | Upcoming sittings/agenda notices | `?page=N`; 3 fixtures captured |
| Sitting announcement | `/ar/<slug>` e.g. `/ar/Seance201126` | Announcement text, date/time, YouTube live link | n/a |
| Video archive | `/ar/webtv?page=N` | Past sitting videos, usually YouTube embeds | `?page=N`; 3 fixtures captured |
| Committee reports | `/ar/التشريع/تقارير-اللجان?page=N` | `.news-item` cards; title links to a text item, PDF links labelled `تقرير اللجنة في القراءة الأولى`; counter `إظهار النتائج 1 - 2 من 2`. Two records captured, each with a PDF. | Pager markup empty on page 0; pages 1–4 may repeat — de-duplicate by source URL |
| Government bills | `/ar/التشريع/مشاريع-القوانين?page=N` | `.f-item` cards with `.loi-header` stage label, title `<p>`, committee links `.lw-link`. Stage labels observed: `صادق عليه مجلس النواب - القراءة 1`, `قيد الدرس - القراءة 1 – أحيل على اللجنة`. 23 bill cards captured (18 on page 0, 5 on page 1). | `?page=N`; 5 fixtures captured |
| Private members' bills | `/ar/التشريع/لائحة مقترحات القوانين` | Private bills list | UNVERIFIED pagination |
| Adopted texts | `/ar/التشريع/النصوص التي صادق عليها مجلس النواب` | Texts approved by the chamber | UNVERIFIED pagination |
| Weekly oral questions | `/ar/مراقبة-العمل-الحكومي/الأسـئلة-الشفوية?page=N` — note the **tatweel** in `الأسـئلة` | `.q-block3` items: `السؤال`, `التاريخ`, `صاحب(ة) السؤال`; detail page adds `رقم السؤال`, `الموضوع`, `تاريخ الجواب`, group, authors, full question text. | `?page=N`; 3 list + 1 item fixture |
| Monthly oral questions (Head of Government) | `/ar/مراقبة-العمل-الحكومي/الأسـئلة-الشفوية-الشهرية?page=0` | Monthly Head-of-Government sitting/questions | 1 fixture captured; further pagination UNVERIFIED |
| Written questions / answers | `/ar/مراقبة-العمل-الحكومي/الأسـئلة-الكتابية?page=N` | List adds `الوزارة المختصة`; detail page has `رقم السؤال`, `الموضوع`, `تاريخ الجواب` (`لم يجب عنه بعد` = unanswered), group, authors, ministry, question text. Answer text is **not** present when unanswered. | `?page=N`; 3 list + 1 item fixture |
| Fact-finding missions | `/ar/almham-alasttlayt?page=N` | Mission reports | 3 fixtures captured |
| Commissions of inquiry | `/ar/ljan-tqsy-alhqayq?page=N` | Inquiry reports | 3 fixtures captured |
| Public policy evaluation | `/ar/mnaqsht-alsyasat-almwmyt-wtqyymha` | Evaluation sittings/reports | UNVERIFIED |
| Government programme / record | `/ar/ProgrammeGouv19102026`, `/ar/node/445773` | Investiture programme, government record (`الحصيلة`) | n/a |
| Constitutional institutions | `/ar/المؤسسات الدستورية/...` | Cour des comptes, CESE, CNDH, Constitutional Court pages; reports/sittings referenced from here | n/a |
| Official chamber gazette | `/ar/الجريدة-الرسمية?page=N`; issue detail `/ar/الجريدة-الرسمية/<issue_no>`; latest `/ar/الجريدة-الرسمية/آخر عدد للجريدة الرسمية` | `.j-item` cards: `عدد:` + `تاريخ النشر`. Detail page: `العدد`, `بتاريخ`, `الفهرس` (sitting/bill index in Arabic words), PDF e.g. `B.O-CDR-212-10062026.pdf`. | `?q=ar/...&page=N`; 3 list + 1 issue fixture |
| Member archive by legislature | `/ar/arshyf-ada-mjls-alnwab-hsb-alwlayt-altshryyt` | Member directories for 11th (2021-2026) and 10th (2016-2021) legislatures; filter values include `11388` and `5740`. | n/a |
| Sittings archive | `/أرشيف-الجلسات-العامة` (root, no `/ar`) | Older sittings in the same `.q-block3` format; filter values include `11388=2021-2026`, `5740=2016-2021`. | 1 fixture captured |
| Committees (current) | `/ar/PresidentsCommissions26-31` (older: `/ar/node/455570`) | Standing committee names/chairs for 2026–2031 | n/a |
| Groups (current) | `/ar/PresidentsGroupes26-31` (older: `/ar/node/455569`) | Parliamentary groups and groupings for 2026–2031 | n/a |
| Thematic working groups | `/ar/GroupesThematiquesTransition`, `/ar/node/455406` | Thematic working groups | n/a |
| Petitions committee | `/ar/CommissionPetitionsTransition`, `/ar/node/455407` | Petitions body | n/a |

### Sitting-type filter values observed on the minutes listing

`أخرى` · `جلسة عمومية للأسئلة الشفهية الموجهة للحكومة` · `افتتاح/اختتام الدورات التشريعية` ·
`جلسة عمومية للدراسة والتصويت على النصوص التشريعية` · `تقييم السياسات العمومية/رئيس الحكومة` ·
`جلسة الدراسة والتصويت على النصوص التشريعية` · `جلسات تصريحات الحكومة` · `أخرى/مواقف البرلمان` ·
`أخرى/مناقشة مشروع المالية` · `تقييم السياسات العمومية/المجلس الأعلى للحسابات` ·
`تقييم السياسات العمومية/المجلس الوطني لحقوق الانسان` · `أخرى/تقديم`

These map onto a `sitting_type` enum with an explicit `sub_type`; do not collapse all
`أخرى/...` variants into `other`.

### Session / legislature metadata

- The **current listing's** exposed `field_annee_legislative_target_id` options only go up
  to `16091 = 2025-2026` (then 2024-2025, 2023-2024, 2022-2023, 2021-2022). This filter
  lags the live data and must not be used to infer the current legislature.
- Sitting **item pages** are better: the 23/11/2026 item states
  `الولاية التشريعية = 2026-2031`, `السنة التشريعية = 2026-2027`,
  `الدورة التشريعية = دورة أكتوبر 2026`, and `الرقم = 17`.
- The **sittings archive's** filter uses different IDs:
  `11388 = 2021-2026`, `5740 = 2016-2021`, `10849 = 2020-2021`. Taxonomy IDs are not
  portable between the two views.

### Observations
- Sitting numbers restart per legislature: sitting **1** on 09/10/2026 is the opening of
  the 12th legislature, while the previous legislature reached at least sitting **336**
  on 13/07/2026. Numbers are therefore **not globally unique** — key by
  `(chamber, legislature, number)` and keep the source URL.
- The `جلسة 1020` marker in `.f-result-counter` is a **UI counter/artefact**, not a verified
  sitting number. Do not import it as `sitting_number`.
- Published minutes are PDFs; the listing exposes the agenda as plain text but vote
  results are generally **not** published there. Per the brief: store `null`, show
  "غير منشور / non publié".
- PDF filenames are opaque: `132.pdf`, `221.pdf`, `17-CDR23112026.pdf`,
  `15-CDR14112026_1.pdf`. Never derive them from sitting numbers.
- Committee-report pages show a result counter and may repeat across `?page=N`; treat
  `(source_url, pdf_url, title)` as the de-duplication hint and verify before upsert.
- Gazette issue 212 (10/06/2026) has a rich `الفهرس` listing sitting numbers in Arabic
  words and bill numbers, plus PDF `B.O-CDR-212-10062026.pdf`. Store the index verbatim;
  only create cross-links when a match is unambiguous.
- Question detail pages use `لم يجب عنه بعد` ("not answered yet") for `تاريخ الجواب`.
  Normalize this to `answer_date = NULL` and `answer_text = NULL`, not to a placeholder
  string.
- Update frequency: daily-ish during sessions (news items dated 27/11/2026 announce a
  30/11/2026 oral-questions sitting); exact publication SLA **UNVERIFIED**.

---

## Source 2 — Chambre des Conseillers / مجلس المستشارين

| Item | Value |
|---|---|
| Base | `https://www.chambredesconseillers.ma` |
| Language prefixes | `/ar/`, plus `/fr`, `/es`, `/en` switches; some document links are at the host root without `/ar/` |
| CMS | Drupal (`/sites/default/files/...`, quick tabs, Views-style `?page=N`) |
| Robots | `User-agent: *` → **`Crawl-delay: 10`**; disallow `/search/`, `/admin/`, `/user/*`, `/includes/`, `/misc/`, `/modules/`, `/profiles/`, `/scripts/`, `/themes/` |
| Effective crawl policy for this project | **≥10 seconds between requests** to this host, sequential only, cache aggressively, backfill overnight |

### Sections mapped

| Product need | Observed URL | What it contains | Pagination / selector |
|---|---|---|---|
| Sittings (all tabs) | `/ar/الجلسات?field_trimestre_tid=All&qt-jalassat_tabs=<t>&page=N` | **All five panes render in one HTML response**: `#quicktabs-tabpage-jalassat_tabs-0` legislation, `-1` questions, `-2` Head of Government accountability, `-3` public policy, `-4` special. `qt-jalassat_tabs` is not a reliable server-side filter; parse by pane ID. Session filter `field_trimestre_tid` includes `635 = دورة أكتوبر 2026`, `622 = دورة أبريل 2026`, and sessions back to at least 2017 plus extraordinary sessions. | 11 rows per pane. Last-page links observed per pane: `0→59`, `1→77`, `2→5`, `3→4`, `4→23`. **Pager links always use `qt-jalassat_tabs=0`** even inside other panes — keep the pane from the container, not the pager URL. |
| Sitting table columns | shared by all panes | `views-field-field-num-seance`, `views-field-field-date-seance`, `views-field-field-president`, `views-field-field-fichier-programme` (agenda `عرض`), `views-field-field-pv-seance` (minutes `تحميل`). Earlier note about `امين الجلسة`/special-only columns was **not confirmed** in fixtures. | — |
| Sitting item link | root-level e.g. `/جلسة-عامة-تشريعية-بتاريخ-الاثنين-27-محرم-1448هـ،-الموافق-لـ13-يوليو-2026م?c=1` | Opens sitting detail; slug embeds Hijri and Gregorian dates. Store verbatim. | n/a |
| Minutes PDF (modern) | `/docs/seances/<opaque>.pdf` e.g. `2026-299.pdf`, `2026295.pdf`, `311-2026.pdf`, `276.2026.pdf` | Recent minutes. Filename style is inconsistent; **never construct**. | n/a |
| Minutes PDF (archive) | `/docs/seances/archive-<n>.pdf` e.g. `archive-497.pdf`, `archive-283.pdf` | Older minutes, often scanned/OCR'd, mixed Hijri + Gregorian headers | n/a |
| Agenda PDF | `/docs/seances/ordre_du_jour/<filename>.pdf` | Sitting agenda | n/a — UNVERIFIED from fixtures |
| Official gazette / debates | `/ar/bulletin_officiel` (`الجريدة الرسمية للبرلمان` / `نشرة مداولات مجلس المستشارين`) | Numbered issues with published debates | UNVERIFIED |
| Government bills | `/ar/مشاريع-القوانين` | Bills under study | 10 rows with PDF links; one duplicate `25.14.pdf` URL |
| Private bills | `/ar/مقترحات-القوانين-0` | Private members' bills | UNVERIFIED |
| Adopted texts | `/ar/النصوص-0` | Texts voted by the chamber | UNVERIFIED |
| Questions agenda | `/ar/جدول أعمال جلسات الأسئلة?field_trimestre_tid=All&page=N` | Weekly oral-question agendas | Last page observed `49`; 3 fixtures captured |
| Questions record | `/ar/حصيلة-الاسئلة-الشفهية-والكتابية` | Record of oral/written questions | UNVERIFIED |
| Government commitments | `/ar/إلتزامات أعضاء الحكومة-0` | Government pledges | UNVERIFIED |
| Commissions of inquiry | `/ar/لجان-تقصي-الحقائق` | Inquiry reports | UNVERIFIED |
| Public policy evaluation | `/ar/السياسات-العمومية` | Annual evaluation sittings | UNVERIFIED |
| Thematic group reports | `/ar/تقارير-المجموعات-الموضوعاتية-المؤقتة` | Temporary thematic group reports | UNVERIFIED |
| Committees | `/ar/تركيبة-و-أشغال-اللجان` (quick tab `?qt-comp_activ_comm=1`) | Standing committee composition and work | n/a |
| Groups | `/ar/الفرق-والمجموعات-البرلمانية-2021-2027` | Groups page **still labelled 2021–2027** despite the 2026–2031 legislature; treat its date label as stale | n/a |
| Activity report | `/حصيلة-مجلس-المستشارين` (root-level link) | Chamber activity record: accordion headings (e.g. `حصيلة مجلس المستشارين 2024 ـ 2025`) with PDF links. 94 accepted on the approved host; 3 `ebureau.chambredesconseillers.ma` links skipped. | n/a |
| Parliamentary magazine | `/ar/المجلة-البرلمانية-لمجلس-المستشارين-3`, `/docs/jarida/...pdf` | Periodic magazine | UNVERIFIED |
| Internal newsletter | `/ar/النشرة-الداخلية`, `/docs/notes/عدد <n>.pdf` | Internal bulletin | UNVERIFIED |
| Videos | `/ar/video` | Sitting videos | 1 fixture captured |

### Observations
- All five sitting categories are in the same response. Early fixture labels were
  provisional and were corrected on 2026-11-28 (`questions-page*` originally held tab 0
  legislation; `special-page0` held tab 3 public policy). Fixture bytes/hashes are unchanged;
  only slugs and `.meta.json` `slug` fields were relabelled.
- The same sitting number can appear in different panes; numbers are chamber-local and
  may repeat across kinds → key by `(chamber, legislature, number, kind)` and keep the
  source URL.
- **Joint sittings** appear on both chambers' sites (e.g. a 2026 joint sitting on the
  latest developments of the national question, visible as sitting `9` on the
  Representatives listing). A canonical joint-sitting identity is required to avoid
  duplicates — see `DECISIONS.md`.
- Modern rows use ISO dates (`2026-07-13`) in `views-field-field-date-seance`; item titles
  and archived PDFs use both Hijri and Gregorian dates, e.g.
  `الاثنين 27 محرم 1448هـ، الموافق لـ13 يوليو 2026م`. The normalizer must accept both
  orders, both calendars and both digit sets.
- Update frequency: the questions tab had rows dated 17/11/2026, 10/11/2026, 03/11/2026
  and 27/10/2026 → weekly during ordinary sessions. Archived issues go back to at least
  1998 (`archive-8.pdf`).

---

## Source 3 — not in scope yet (do not scrape without asking)

`courdescomptes.ma`, `cese.ma`, `cndh.org.ma`, Bulletin officiel / Secrétariat Général du
Gouvernement, `parlement.ma`. The brief explicitly requires asking before adding any new
domain. For now, constitutional-institution reports are captured only when the two
chambers publish or link them.

---

## Fixtures

Raw HTML/PDF samples and JSON sidecars are in
`services/ingest/tests/fixtures/<source>/<page_type>/` (**84 artifacts** as of
2026-11-28). The manifest and the exact fetch policy live in
`research/capture_fixtures.py`; machine-readable per-fixture reports are
`services/ingest/tests/fetch_report.json` (initial pass, 41/46) and
`fetch_report_additional.json` (corrective/completing pass, 84/84 with skips for
already-cached artifacts). `research/relabel_conseillers_fixtures.py` records the one-time
tab-label correction; it did not change fixture bytes or hashes.
