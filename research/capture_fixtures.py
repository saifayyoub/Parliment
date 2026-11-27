"""Phase 0 reconnaissance helper: capture raw official HTML/PDF fixtures.

Polite by design: sequential requests, one host at a time, per-host delay that
honours chambredesconseillers.ma robots.txt (Crawl-delay: 10). Every artifact is
stored verbatim with a JSON sidecar (URL, fetch time, status, SHA-256).

Usage: python research/capture_fixtures.py [output_root]
"""

from __future__ import annotations

import hashlib
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ARGS = [arg for arg in sys.argv[1:] if not arg.startswith("--")]
SKIP_EXISTING = "--missing" in sys.argv
ROOT = Path(ARGS[0]) if ARGS else Path("services/ingest/tests/fixtures")
REPORT_NAME = "fetch_report_additional.json" if SKIP_EXISTING else "fetch_report.json"
UA = "BarlamaneHub-Research/0.1 (educational source reconnaissance)"

REP = "https://www.chambredesrepresentants.ma"
CON = "https://www.chambredesconseillers.ma"

# (source, page_type, slug, path, query string)
MANIFEST: list[tuple[str, str, str, str, str]] = [
    # Chambre des représentants
    *[( "representants", "sittings_listing", f"page{n}", "/ar/الجلسات-العامة", f"page={n}") for n in range(5)],
    *[( "representants", "committee_reports", f"page{n}", "/ar/التشريع/تقارير-اللجان", f"page={n}") for n in range(5)],
    *[( "representants", "bills", f"page{n}", "/ar/التشريع/مشاريع-القوانين", f"page={n}") for n in range(5)],
    *[( "representants", "oral_questions", f"page{n}", "/ar/مراقبة-العمل-الحكومي/الأسـئلة-الشفوية", f"page={n}") for n in range(3)],
    ("representants", "monthly_oral_questions", "page0", "/ar/مراقبة-العمل-الحكومي/الأسـئلة-الشفوية-الشهرية", "page=0"),
    *[( "representants", "written_questions", f"page{n}", "/ar/مراقبة-العمل-الحكومي/الأسـئلة-الكتابية", f"page={n}") for n in range(3)],
    *[( "representants", "agenda", f"page{n}", "/ar/agenda", f"page={n}") for n in range(3)],
    *[( "representants", "videos", f"page{n}", "/ar/webtv", f"page={n}") for n in range(3)],
    *[( "representants", "fact_finding", f"page{n}", "/ar/almham-alasttlayt", f"page={n}") for n in range(3)],
    *[( "representants", "inquiry", f"page{n}", "/ar/ljan-tqsy-alhqayq", f"page={n}") for n in range(3)],
    *[( "representants", "official_gazette", f"page{n}", "/ar/الجريدة-الرسمية", f"page={n}") for n in range(3)],
    ("representants", "legislature_archive", "page0", "/ar/arshyf-ada-mjls-alnwab-hsb-alwlayt-altshryyt", ""),
    ("representants", "sittings_archive", "page0", "/أرشيف-الجلسات-العامة", ""),
    ("representants", "gazette_issue", "issue-212", "/ar/الجريدة-الرسمية/212", ""),
    ("representants", "committees", "current", "/ar/PresidentsCommissions26-31", ""),
    ("representants", "groups", "current", "/ar/PresidentsGroupes26-31", ""),
    ("representants", "sitting_announcement", "Seance201126", "/ar/Seance201126", ""),
    ("representants", "sitting_item", "oral-questions-39", "/ar/seance-pleiniere/jlst-alasylt-alshfhyt-alasbwyt-39", ""),
    ("representants", "sitting_item", "budget-part2", "/ar/seance-pleiniere/jlst-mwmyt-mkhsst-llmnaqsht-alamt-lljz-althany-mn-mshrw-qanwn-almalyt-tqdym-tqaryr", ""),
    ("representants", "oral_question_item", "social-integration", "/ar/مراقبة-العمل-الحكومي/الأسئلة-الشفوية/arsa-mnzwmt-wtnyt-lttb-wtqyym-bramj-aladmaj-alajtmay", ""),
    ("representants", "written_question_item", "sports-facilities", "/ar/مراقبة-العمل-الحكومي/الأسـئلة-الكتابية/hwl-alkhsas-fy-albnyat-waltjhyzat-alryadyt-bmdynt-bwdhnyb", ""),
    ("representants", "pdf", "seance-132", "/sites/default/files/seances/132.pdf", ""),
    ("representants", "pdf", "seance-221", "/sites/default/files/seances/221.pdf", ""),
    ("representants", "pdf", "modern-minutes-17", "/sites/default/files/seances/17-CDR23112026.pdf", ""),
    # Chambre des conseillers — quicktabs 0..4 all render in one response; labels are
    # corrected here: 0 legislation, 1 questions, 2 Head of Government, 3 public policy, 4 special.
    *[( "conseillers", "sittings_listing", f"legislation-page{n}", "/ar/الجلسات", f"field_trimestre_tid=All&qt-jalassat_tabs=0&page={n}") for n in range(3)],
    *[( "conseillers", "sittings_listing", f"questions-page{n}", "/ar/الجلسات", f"field_trimestre_tid=All&qt-jalassat_tabs=1&page={n}") for n in range(3)],
    *[( "conseillers", "sittings_listing", f"head-of-government-page{n}", "/ar/الجلسات", f"field_trimestre_tid=All&qt-jalassat_tabs=2&page={n}") for n in range(3)],
    *[( "conseillers", "sittings_listing", f"public-policy-page{n}", "/ar/الجلسات", f"field_trimestre_tid=All&qt-jalassat_tabs=3&page={n}") for n in range(3)],
    *[( "conseillers", "sittings_listing", f"special-page{n}", "/ar/الجلسات", f"field_trimestre_tid=All&qt-jalassat_tabs=4&page={n}") for n in range(3)],
    ("conseillers", "bills", "page0", "/ar/مشاريع-القوانين", ""),
    ("conseillers", "private_bills", "page0", "/ar/مقترحات-القوانين-0", ""),
    ("conseillers", "adopted_texts", "page0", "/ar/النصوص-0", ""),
    *[( "conseillers", "questions_agenda", f"page{n}", "/ar/جدول أعمال جلسات الأسئلة", f"field_trimestre_tid=All&page={n}") for n in range(3)],
    ("conseillers", "questions_record", "page0", "/ar/حصيلة-الاسئلة-الشفهية-والكتابية", ""),
    ("conseillers", "inquiry", "page0", "/ar/لجان-تقصي-الحقائق", ""),
    ("conseillers", "public_policy", "page0", "/ar/السياسات-العمومية", ""),
    ("conseillers", "thematic_reports", "page0", "/ar/تقارير-المجموعات-الموضوعاتية-المؤقتة", ""),
    ("conseillers", "committees", "current", "/ar/تركيبة-و-أشغال-اللجان", ""),
    ("conseillers", "groups", "2021-2027", "/ar/الفرق-والمجموعات-البرلمانية-2021-2027", ""),
    ("conseillers", "official_gazette", "page0", "/ar/bulletin_officiel", ""),
    ("conseillers", "activity_report", "page0", "/حصيلة-مجلس-المستشارين", ""),
    ("conseillers", "videos", "page0", "/ar/video", ""),
    ("conseillers", "pdf", "archive-497", "/docs/seances/archive-497.pdf", ""),
    ("conseillers", "pdf", "archive-283", "/docs/seances/archive-283.pdf", ""),
    ("conseillers", "pdf", "current-2026-299", "/docs/seances/2026-299.pdf", ""),
    ("conseillers", "pdf", "current-2026295", "/docs/seances/2026295.pdf", ""),
]

DELAY = {"representants": 1.5, "conseillers": 10.5}
last_fetch: dict[str, float] = {}
report: list[dict] = []


def build_url(base: str, path: str, query: str) -> str:
    return base + urllib.parse.quote(path, safe="/?=&%-_~") + (("?" + query) if query else "")


def fetch(url: str, source: str) -> tuple[bytes, str, int]:
    wait = DELAY[source] - (time.monotonic() - last_fetch.get(source, 0.0))
    if wait > 0:
        time.sleep(wait)
    last_fetch[source] = time.monotonic()
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": UA,
            "Accept": "text/html,application/pdf;q=0.9,*/*;q=0.5",
            "Accept-Language": "ar,fr;q=0.8,en;q=0.5",
        },
    )
    with urllib.request.urlopen(req, timeout=120) as response:
        return response.read(), response.headers.get("Content-Type", ""), response.status


for source, page_type, slug, path, query in MANIFEST:
    base = REP if source == "representants" else CON
    url = build_url(base, path, query)
    suffix = ".pdf" if page_type == "pdf" else ".html"
    folder = ROOT / source / page_type
    folder.mkdir(parents=True, exist_ok=True)
    record = {"source": source, "page_type": page_type, "slug": slug, "url": url}
    artifact = folder / f"{slug}{suffix}"
    if SKIP_EXISTING and artifact.exists() and (folder / f"{slug}{suffix}.meta.json").exists():
        print(f"SKIP {source:14s} {page_type:22s} {slug:24s} already captured", flush=True)
        report.append({**record, "cached": True})
        continue
    try:
        body, content_type, status = fetch(url, source)
        digest = hashlib.sha256(body).hexdigest()
        (folder / f"{slug}{suffix}").write_bytes(body)
        meta = {
            **record,
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "status": status,
            "content_type": content_type,
            "sha256": digest,
            "bytes": len(body),
        }
        (folder / f"{slug}{suffix}.meta.json").write_text(
            json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        record.update(status=status, bytes=len(body), sha256=digest[:12], content_type=content_type)
        print(f"OK   {source:14s} {page_type:22s} {slug:24s} {len(body):>9,d} {digest[:12]}", flush=True)
    except Exception as exc:  # keep harvesting the remaining fixtures
        record.update(error=f"{type(exc).__name__}: {exc}")
        print(f"FAIL {source:14s} {page_type:22s} {slug:24s} {exc}", flush=True)
    report.append(record)

(ROOT.parent / REPORT_NAME).write_text(
    json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
)
print(
    f"\nCaptured {sum('error' not in r for r in report)}/{len(report)} "
    f"fixtures into {ROOT} (report: {REPORT_NAME})"
)
