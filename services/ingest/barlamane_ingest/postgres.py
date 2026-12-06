"""Direct-URL Postgres adapters and read-only verification.

No `psycopg` import happens until an adapter is actually used, so the offline test path
does not need optional database dependencies.
"""

from __future__ import annotations

import json
from typing import Any
from urllib.parse import urlparse

from .config import CHAMBER_NAMES, SOURCES
from .models import IngestReport
from .store import DatabaseWriter


def require_unpooled_dsn(dsn: str) -> str:
    """Fail closed on pooled Neon URLs and non-Postgres schemes."""
    if not dsn:
        raise ValueError("a direct Postgres URL is required")
    parsed = urlparse(dsn)
    if parsed.scheme not in {"postgres", "postgresql"}:
        raise ValueError("database URL must use postgres:// or postgresql://")
    if not parsed.hostname:
        raise ValueError("database URL has no host")
    if "-pooler" in parsed.hostname:
        raise ValueError("use the direct (unpooled) Neon URL, not the pooled runtime URL")
    return dsn


def build_write_plan(report: IngestReport) -> dict[str, list[dict[str, Any]]]:
    """Map a normalized report onto Drizzle table columns without assigning UUIDs."""
    raw_by_sha = {item.sha256: item for item in report.raw_artifacts}
    plan: dict[str, list[dict[str, Any]]] = {
        "sources": [],
        "chambers": [],
        "raw_artifacts": [],
        "documents": [],
        "sittings": [],
        "questions": [],
        "gazette_issues": [],
        "bills": [],
        "bill_documents": [],
        "reports": [],
        "sitting_documents": [],
        "source_assertions": [],
        "warnings": [],
    }

    for code, source in SOURCES.items():
        plan["sources"].append(
            {
                "code": code,
                "base_url": source.base_url,
                "crawl_delay_seconds": int(source.crawl_delay_seconds),
                "user_agent": source.user_agent,
            }
        )
    for code, names in CHAMBER_NAMES.items():
        plan["chambers"].append(
            {"code": code, "name_ar": names["ar"], "name_fr": names["fr"]}
        )

    for item in report.raw_artifacts:
        plan["raw_artifacts"].append(
            {
                "sha256": item.sha256,
                "source_code": item.source,
                "source_url": item.source_url,
                "content_type": item.content_type,
                "bytes": item.bytes,
                "fetched_at": item.fetched_at,
                "storage_uri": item.storage_uri,
                "http_status": item.http_status,
            }
        )

    documents_by_url: dict[str, dict[str, Any]] = {}
    for doc in report.documents:
        if doc.source_url in documents_by_url:
            continue
        if doc.raw_sha256 not in raw_by_sha:
            plan["warnings"].append(
                f"document has no observed raw artifact: {doc.source_url}"
            )
        documents_by_url[doc.source_url] = {
            "document_type": doc.document_type,
            "original_filename": doc.original_filename,
            "source_url": doc.source_url,
            "source_fetched_at": doc.source_fetched_at,
            "raw_sha256": doc.raw_sha256,
            "mime_type": doc.mime_type,
            "published_date": doc.published_date,
            "text_ar": doc.text_ar,
            "ocr_applied": doc.ocr_applied,
            "extraction_quality": doc.extraction_quality,
            "needs_review": doc.needs_review,
            "is_authoritative": doc.is_authoritative,
        }
    plan["documents"] = list(documents_by_url.values())

    for sitting in report.sittings:
        if sitting.raw_sha256 not in raw_by_sha:
            plan["warnings"].append(f"sitting has no observed raw artifact: {sitting.source_url}")
        plan["sittings"].append(
            {
                "entity_ref": sitting.entity_ref,
                "chamber_code": sitting.chamber_code,
                "kind": sitting.kind,
                "sub_type": sitting.sub_type,
                "official_number": sitting.official_number,
                "official_label_ar": sitting.official_label_ar,
                "sitting_date": sitting.sitting_date,
                "title_ar": sitting.title_ar,
                "agenda_text_ar": sitting.agenda_text_ar,
                "presiding_officer": sitting.presiding_officer,
                "secretary": sitting.secretary,
                "source_url": sitting.source_url,
                "source_fetched_at": sitting.source_fetched_at,
                "raw_sha256": sitting.raw_sha256,
                "extraction_quality": sitting.extraction_quality,
                "ocr_applied": sitting.ocr_applied,
                "needs_review": sitting.needs_review,
            }
        )
        for doc in sitting.documents:
            plan["sitting_documents"].append(
                {
                    "sitting_ref": sitting.entity_ref,
                    "source_url": doc.source_url,
                    "role": doc.document_type,
                }
            )

    for question in report.questions:
        if question.raw_sha256 not in raw_by_sha:
            plan["warnings"].append(f"question has no observed raw artifact: {question.source_url}")
        plan["questions"].append(
            {
                "entity_ref": question.entity_ref,
                "chamber_code": question.chamber_code,
                "question_type": question.question_type,
                "official_number": question.official_number,
                "subject_ar": question.subject_ar,
                "body_ar": question.body_ar,
                "asked_date": question.asked_date,
                "answer_date": question.answer_date,
                "answer_text_ar": question.answer_text_ar,
                "status": question.status,
                "ministry": question.ministry,
                "source_url": question.source_url,
                "source_fetched_at": question.source_fetched_at,
                "raw_sha256": question.raw_sha256,
                "extraction_quality": question.extraction_quality,
                "needs_review": question.needs_review,
            }
        )

    for gazette in report.gazettes:
        if gazette.raw_sha256 not in raw_by_sha:
            plan["warnings"].append(f"gazette has no observed raw artifact: {gazette.source_url}")
        plan["gazette_issues"].append(
            {
                "entity_ref": gazette.entity_ref,
                "chamber_code": gazette.chamber_code,
                "issue_number": gazette.issue_number,
                "published_date": gazette.published_date,
                "index_text_ar": gazette.index_text_ar,
                "document_url": gazette.document.source_url if gazette.document else None,
                "source_url": gazette.source_url,
                "source_fetched_at": gazette.source_fetched_at,
                "raw_sha256": gazette.raw_sha256,
            }
        )

    bills_by_url: dict[str, dict[str, Any]] = {}
    bill_documents: list[dict[str, Any]] = []
    for bill in report.bills:
        if bill.source_url in bills_by_url:
            continue
        if bill.raw_sha256 not in raw_by_sha:
            plan["warnings"].append(f"bill has no observed raw artifact: {bill.source_url}")
        bills_by_url[bill.source_url] = {
            "entity_ref": bill.entity_ref,
            "chamber_code": bill.chamber_code,
            "bill_number_ar": bill.bill_number_ar,
            "title_ar": bill.title_ar,
            "title_fr": bill.title_fr,
            "origin": bill.origin,
            "stage_label_ar": bill.stage_label_ar,
            "source_url": bill.source_url,
            "source_fetched_at": bill.source_fetched_at,
            "raw_sha256": bill.raw_sha256,
            "extraction_quality": bill.extraction_quality,
            "needs_review": bill.needs_review,
        }
        for document in bill.documents:
            bill_documents.append(
                {
                    "bill_ref": bill.entity_ref,
                    "source_url": document.source_url,
                    "role": document.document_type,
                }
            )
    plan["bills"] = list(bills_by_url.values())
    plan["bill_documents"] = bill_documents

    reports_by_url: dict[str, dict[str, Any]] = {}
    for report_record in report.reports:
        if report_record.source_url in reports_by_url:
            continue
        if report_record.raw_sha256 not in raw_by_sha:
            plan["warnings"].append(
                f"report has no observed raw artifact: {report_record.source_url}"
            )
        reports_by_url[report_record.source_url] = {
            "entity_ref": report_record.entity_ref,
            "chamber_code": report_record.chamber_code,
            "report_kind": report_record.report_kind,
            "title_ar": report_record.title_ar,
            "title_fr": report_record.title_fr,
            "section_label_ar": report_record.section_label_ar,
            "committee_name_ar": report_record.committee_name_ar,
            "published_date": report_record.published_date,
            "bill_number_ar": report_record.bill_number_ar,
            "document_url": (
                report_record.document.source_url if report_record.document else None
            ),
            "source_url": report_record.source_url,
            "source_fetched_at": report_record.source_fetched_at,
            "raw_sha256": report_record.raw_sha256,
            "extraction_quality": report_record.extraction_quality,
            "needs_review": report_record.needs_review,
        }
    plan["reports"] = list(reports_by_url.values())

    for assertion in report.assertions:
        plan["source_assertions"].append(
            {
                "entity_table": assertion.entity_table,
                "entity_ref": assertion.entity_ref,
                "field": assertion.field,
                "value_json": json.dumps(assertion.value, ensure_ascii=False),
                "source_url": assertion.source_url,
                "raw_sha256": assertion.raw_sha256,
                "fetched_at": assertion.fetched_at,
                "confidence": assertion.confidence,
            }
        )
    return plan


class PostgresWriter:
    """Transactional, idempotent writer for the approved Neon schema.

    Existing rows are never overwritten. Assertions are additive; admin corrections belong
    in `overrides` and are applied by a separate future UI/API.
    """

    def __init__(self, dsn: str, artifacts: Any = None) -> None:
        self.dsn = require_unpooled_dsn(dsn)
        self.artifacts = artifacts

    def write(self, report: IngestReport) -> None:
        import psycopg
        from psycopg.errors import UniqueViolation

        plan = build_write_plan(report)
        with psycopg.connect(self.dsn) as conn:
            with conn.cursor() as cur:
                def returning_id(sql: str, params: tuple[Any, ...]) -> str:
                    cur.execute(sql, params)
                    row = cur.fetchone()
                    if row is None:
                        raise RuntimeError("insert did not return an id")
                    return str(row[0])

                def find_or_insert(
                    select_sql: str,
                    select_params: tuple[Any, ...],
                    insert_sql: str,
                    insert_params: tuple[Any, ...],
                    fallback_sql: str | None = None,
                    fallback_params: tuple[Any, ...] = (),
                ) -> str:
                    cur.execute(select_sql, select_params)
                    found = cur.fetchone()
                    if found:
                        return str(found[0])
                    try:
                        cur.execute(insert_sql, insert_params)
                        found = cur.fetchone()
                        if found:
                            return str(found[0])
                        if fallback_sql:
                            cur.execute(fallback_sql, fallback_params)
                            found = cur.fetchone()
                            if found:
                                return str(found[0])
                        raise RuntimeError("insert did not return an id")
                    except UniqueViolation:
                        cur.execute(select_sql, select_params)
                        found = cur.fetchone()
                        if found:
                            return str(found[0])
                        if fallback_sql:
                            cur.execute(fallback_sql, fallback_params)
                            found = cur.fetchone()
                            if found:
                                return str(found[0])
                        raise

                source_ids: dict[str, str] = {}
                for row in plan["sources"]:
                    source_ids[row["code"]] = find_or_insert(
                        "SELECT id FROM sources WHERE code = %s",
                        (row["code"],),
                        "INSERT INTO sources (code, base_url, crawl_delay_seconds, user_agent) "
                        "VALUES (%s, %s, %s, %s) ON CONFLICT (code) DO NOTHING RETURNING id",
                        (
                            row["code"],
                            row["base_url"],
                            row["crawl_delay_seconds"],
                            row["user_agent"],
                        ),
                    )

                chamber_ids: dict[str, str] = {}
                for row in plan["chambers"]:
                    chamber_ids[row["code"]] = find_or_insert(
                        "SELECT id FROM chambers WHERE code = %s",
                        (row["code"],),
                        "INSERT INTO chambers (code, name_ar, name_fr) "
                        "VALUES (%s, %s, %s) ON CONFLICT (code) DO NOTHING RETURNING id",
                        (row["code"], row["name_ar"], row["name_fr"]),
                    )

                raw_ids: dict[str, str] = {}
                for row in plan["raw_artifacts"]:
                    raw_ids[row["sha256"]] = returning_id(
                        "INSERT INTO raw_artifacts "
                        "(sha256, source_id, source_url, content_type, bytes, fetched_at, "
                        "storage_uri, http_status) "
                        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s) "
                        "ON CONFLICT (sha256) DO UPDATE SET "
                        "storage_uri = EXCLUDED.storage_uri, http_status = EXCLUDED.http_status "
                        "RETURNING id",
                        (
                            row["sha256"],
                            source_ids[row["source_code"]],
                            row["source_url"],
                            row["content_type"],
                            row["bytes"],
                            row["fetched_at"],
                            row["storage_uri"],
                            row["http_status"],
                        ),
                    )

                document_ids: dict[str, str] = {}
                for row in plan["documents"]:
                    document_ids[row["source_url"]] = find_or_insert(
                        "SELECT id FROM documents WHERE source_url = %s",
                        (row["source_url"],),
                        "INSERT INTO documents "
                        "(document_type, original_filename, source_url, source_fetched_at, "
                        "raw_artifact_id, mime_type, published_date, text_ar, ocr_applied, "
                        "extraction_quality, needs_review, is_authoritative) "
                        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) "
                        "ON CONFLICT (source_url) DO NOTHING RETURNING id",
                        (
                            row["document_type"],
                            row["original_filename"],
                            row["source_url"],
                            row["source_fetched_at"],
                            raw_ids.get(row["raw_sha256"]),
                            row["mime_type"],
                            row["published_date"],
                            row["text_ar"],
                            row["ocr_applied"],
                            row["extraction_quality"],
                            row["needs_review"],
                            row["is_authoritative"],
                        ),
                    )

                sitting_ids: dict[str, str] = {}
                for row in plan["sittings"]:
                    sitting_ids[row["entity_ref"]] = find_or_insert(
                        "SELECT id FROM sittings WHERE source_url = %s",
                        (row["source_url"],),
                        "INSERT INTO sittings "
                        "(chamber_id, kind, sub_type, official_number, official_label_ar, "
                        "sitting_date, title_ar, agenda_text_ar, presiding_officer, secretary, "
                        "source_url, source_fetched_at, raw_artifact_id, extraction_quality, "
                        "ocr_applied, needs_review) "
                        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) "
                        "ON CONFLICT DO NOTHING RETURNING id",
                        (
                            chamber_ids[row["chamber_code"]],
                            row["kind"],
                            row["sub_type"],
                            row["official_number"],
                            row["official_label_ar"],
                            row["sitting_date"],
                            row["title_ar"],
                            row["agenda_text_ar"],
                            row["presiding_officer"],
                            row["secretary"],
                            row["source_url"],
                            row["source_fetched_at"],
                            raw_ids.get(row["raw_sha256"]),
                            row["extraction_quality"],
                            row["ocr_applied"],
                            row["needs_review"],
                        ),
                        "SELECT id FROM sittings WHERE chamber_id = %s "
                        "AND official_number IS NOT DISTINCT FROM %s "
                        "AND sitting_date IS NOT DISTINCT FROM %s",
                        (
                            chamber_ids[row["chamber_code"]],
                            row["official_number"],
                            row["sitting_date"],
                        ),
                    )

                question_ids: dict[str, str] = {}
                for row in plan["questions"]:
                    question_ids[row["entity_ref"]] = find_or_insert(
                        "SELECT id FROM questions WHERE source_url = %s",
                        (row["source_url"],),
                        "INSERT INTO questions "
                        "(chamber_id, question_type, official_number, subject_ar, body_ar, "
                        "asked_date, answer_date, answer_text_ar, status, ministry, source_url, "
                        "source_fetched_at, raw_artifact_id, extraction_quality, needs_review) "
                        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) "
                        "ON CONFLICT DO NOTHING RETURNING id",
                        (
                            chamber_ids[row["chamber_code"]],
                            row["question_type"],
                            row["official_number"],
                            row["subject_ar"],
                            row["body_ar"],
                            row["asked_date"],
                            row["answer_date"],
                            row["answer_text_ar"],
                            row["status"],
                            row["ministry"],
                            row["source_url"],
                            row["source_fetched_at"],
                            raw_ids.get(row["raw_sha256"]),
                            row["extraction_quality"],
                            row["needs_review"],
                        ),
                        "SELECT id FROM questions WHERE chamber_id = %s "
                        "AND question_type = %s "
                        "AND official_number IS NOT DISTINCT FROM %s",
                        (
                            chamber_ids[row["chamber_code"]],
                            row["question_type"],
                            row["official_number"],
                        ),
                    )

                gazette_ids: dict[str, str] = {}
                for row in plan["gazette_issues"]:
                    gazette_ids[row["entity_ref"]] = find_or_insert(
                        "SELECT id FROM gazette_issues WHERE source_url = %s",
                        (row["source_url"],),
                        "INSERT INTO gazette_issues "
                        "(chamber_id, issue_number, published_date, index_text_ar, document_id, "
                        "source_url, source_fetched_at, raw_artifact_id) "
                        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s) "
                        "ON CONFLICT DO NOTHING RETURNING id",
                        (
                            chamber_ids[row["chamber_code"]],
                            row["issue_number"],
                            row["published_date"],
                            row["index_text_ar"],
                            document_ids.get(row["document_url"]) if row["document_url"] else None,
                            row["source_url"],
                            row["source_fetched_at"],
                            raw_ids.get(row["raw_sha256"]),
                        ),
                        "SELECT id FROM gazette_issues WHERE chamber_id = %s "
                        "AND issue_number = %s",
                        (chamber_ids[row["chamber_code"]], row["issue_number"]),
                    )

                bill_ids: dict[str, str] = {}
                for row in plan["bills"]:
                    bill_ids[row["entity_ref"]] = find_or_insert(
                        "SELECT id FROM bills WHERE source_url = %s",
                        (row["source_url"],),
                        "INSERT INTO bills "
                        "(chamber_id, bill_number_ar, title_ar, title_fr, origin, "
                        "stage_label_ar, source_url, source_fetched_at, raw_artifact_id, "
                        "extraction_quality, needs_review) "
                        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) "
                        "ON CONFLICT DO NOTHING RETURNING id",
                        (
                            chamber_ids[row["chamber_code"]],
                            row["bill_number_ar"],
                            row["title_ar"],
                            row["title_fr"],
                            row["origin"],
                            row["stage_label_ar"],
                            row["source_url"],
                            row["source_fetched_at"],
                            raw_ids.get(row["raw_sha256"]),
                            row["extraction_quality"],
                            row["needs_review"],
                        ),
                        "SELECT id FROM bills WHERE source_url = %s",
                        (row["source_url"],),
                    )

                for row in plan["bill_documents"]:
                    bill_id = bill_ids.get(row["bill_ref"])
                    document_id = document_ids.get(row["source_url"])
                    if not bill_id or not document_id:
                        report.warnings.append(
                            f"skipped bill/document link: {row['bill_ref']} -> "
                            f"{row['source_url']}"
                        )
                        continue
                    cur.execute(
                        "INSERT INTO bill_documents (bill_id, document_id, role) "
                        "VALUES (%s, %s, %s) ON CONFLICT DO NOTHING",
                        (bill_id, document_id, row["role"]),
                    )

                report_ids: dict[str, str] = {}
                for row in plan["reports"]:
                    bill_id = None
                    if row["bill_number_ar"]:
                        cur.execute(
                            "SELECT id FROM bills WHERE chamber_id = %s "
                            "AND bill_number_ar = %s LIMIT 1",
                            (chamber_ids[row["chamber_code"]], row["bill_number_ar"]),
                        )
                        found = cur.fetchone()
                        if found:
                            bill_id = str(found[0])
                    document_id = (
                        document_ids.get(row["document_url"])
                        if row["document_url"]
                        else None
                    )
                    report_ids[row["entity_ref"]] = find_or_insert(
                        "SELECT id FROM reports WHERE source_url = %s",
                        (row["source_url"],),
                        "INSERT INTO reports "
                        "(chamber_id, report_kind, title_ar, title_fr, section_label_ar, "
                        "committee_name_ar, published_date, bill_id, document_id, source_url, "
                        "source_fetched_at, raw_artifact_id, extraction_quality, needs_review) "
                        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) "
                        "ON CONFLICT DO NOTHING RETURNING id",
                        (
                            chamber_ids[row["chamber_code"]],
                            row["report_kind"],
                            row["title_ar"],
                            row["title_fr"],
                            row["section_label_ar"],
                            row["committee_name_ar"],
                            row["published_date"],
                            bill_id,
                            document_id,
                            row["source_url"],
                            row["source_fetched_at"],
                            raw_ids.get(row["raw_sha256"]),
                            row["extraction_quality"],
                            row["needs_review"],
                        ),
                        "SELECT id FROM reports WHERE source_url = %s",
                        (row["source_url"],),
                    )

                for row in plan["sitting_documents"]:
                    sitting_id = sitting_ids.get(row["sitting_ref"])
                    document_id = document_ids.get(row["source_url"])
                    if not sitting_id or not document_id:
                        report.warnings.append(
                            f"skipped sitting/document link: {row['sitting_ref']} -> "
                            f"{row['source_url']}"
                        )
                        continue
                    cur.execute(
                        "INSERT INTO sitting_documents (sitting_id, document_id, role) "
                        "VALUES (%s, %s, %s) ON CONFLICT DO NOTHING",
                        (sitting_id, document_id, row["role"]),
                    )

                entity_ids = {
                    "sittings": sitting_ids,
                    "questions": question_ids,
                    "gazette_issues": gazette_ids,
                    "bills": bill_ids,
                    "reports": report_ids,
                }
                for row in plan["source_assertions"]:
                    entity_id = entity_ids.get(row["entity_table"], {}).get(row["entity_ref"])
                    if not entity_id:
                        report.warnings.append(
                            f"skipped assertion for unresolved {row['entity_table']}/"
                            f"{row['entity_ref']}:{row['field']}"
                        )
                        continue
                    cur.execute(
                        "INSERT INTO source_assertions "
                        "(entity_table, entity_id, field, value_json, source_url, "
                        "raw_artifact_id, fetched_at, confidence) "
                        "VALUES (%s, %s, %s, %s::jsonb, %s, %s, %s, %s)",
                        (
                            row["entity_table"],
                            entity_id,
                            row["field"],
                            row["value_json"],
                            row["source_url"],
                            raw_ids.get(row["raw_sha256"]),
                            row["fetched_at"],
                            row["confidence"],
                        ),
                    )


def verify_database(dsn: str) -> dict[str, Any]:
    """Read-only verification of a controlled load."""
    import psycopg

    require_unpooled_dsn(dsn)
    counts: dict[str, int] = {}
    probes: dict[str, dict[str, Any]] = {}
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            for table in (
                "sources",
                "raw_artifacts",
                "chambers",
                "sittings",
                "documents",
                "sitting_documents",
                "questions",
                "gazette_issues",
                "bills",
                "bill_documents",
                "reports",
                "source_assertions",
            ):
                cur.execute(f"SELECT count(*) FROM {table}")
                counts[table] = int(cur.fetchone()[0])

            probes["sitting_17"] = _probe(
                cur,
                "SELECT source_url, source_fetched_at FROM sittings WHERE official_number = 17 LIMIT 1",
            )
            probes["question_1597"] = _probe(
                cur,
                "SELECT source_url, source_fetched_at FROM questions WHERE official_number = 1597 LIMIT 1",
            )
            probes["gazette_212"] = _probe(
                cur,
                "SELECT source_url, source_fetched_at FROM gazette_issues WHERE issue_number = 212 LIMIT 1",
            )
            probes["bill_60_26"] = _probe(
                cur,
                "SELECT source_url, source_fetched_at FROM bills "
                "WHERE bill_number_ar = '60.26' ORDER BY source_url LIMIT 1",
            )
            probes["committee_report"] = _probe(
                cur,
                "SELECT source_url, source_fetched_at FROM reports "
                "WHERE report_kind = 'committee' ORDER BY source_url LIMIT 1",
            )
    return {"counts": counts, "probes": probes}


def _probe(cursor: Any, sql: str) -> dict[str, Any]:
    cursor.execute(sql)
    row = cursor.fetchone()
    return {
        "found": row is not None,
        "source_url": row[0] if row else None,
        "source_fetched_at": str(row[1]) if row and row[1] else None,
    }
