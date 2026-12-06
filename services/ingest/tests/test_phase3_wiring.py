"""Offline tests for Blob/Postgres wiring. No network or database is contacted."""

from __future__ import annotations

import json
import sys
import types
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from barlamane_ingest.fixtures import load_fixture  # noqa: E402
from barlamane_ingest.pipeline import run_fixture_ingest  # noqa: E402
from barlamane_ingest.postgres import (  # noqa: E402
    PostgresWriter,
    build_write_plan,
    require_unpooled_dsn,
)
from barlamane_ingest.store import VercelBlobArtifactStore  # noqa: E402

FIXTURES = Path(__file__).resolve().parent / "fixtures"


class FakeResponse:
    def __init__(self, payload: dict, status: int = 200) -> None:
        self.status = status
        self._body = json.dumps(payload).encode("utf-8")

    def read(self) -> bytes:
        return self._body

    def __enter__(self) -> "FakeResponse":
        return self

    def __exit__(self, *args: object) -> bool:
        return False


class MemoryArtifactStore:
    def put(self, fixture) -> str:
        return f"memory://{fixture.sha256}"


def capture_opener(record: dict, *, url: str | None = None):
    def opener(request, timeout=None):
        record["url"] = request.full_url
        record["method"] = request.get_method()
        record["headers"] = {key.lower(): value for key, value in request.header_items()}
        record["body"] = request.data
        return FakeResponse(
            {
                "url": url
                or "https://store123.private.blob.vercel-storage.com/barlamane/artifact.bin",
                "pathname": "barlamane/artifact.bin",
                "contentType": "application/pdf",
            }
        )

    return opener


class VercelBlobAdapterTests(unittest.TestCase):
    def test_put_uses_documented_request_contract(self) -> None:
        fixture = load_fixture(
            FIXTURES / "representants" / "pdf" / "modern-minutes-17.pdf"
        )
        record: dict = {}
        store = VercelBlobArtifactStore(
            "vercel_blob_store_abc_TOKEN", opener=capture_opener(record)
        )

        result = store.put(fixture)

        self.assertEqual(
            result,
            "https://store123.private.blob.vercel-storage.com/barlamane/artifact.bin",
        )
        self.assertEqual(record["method"], "PUT")
        self.assertTrue(record["url"].startswith("https://vercel.com/api/blob/?pathname="))
        self.assertIn(fixture.sha256, record["url"])
        self.assertEqual(record["headers"]["authorization"], "Bearer vercel_blob_store_abc_TOKEN")
        self.assertEqual(record["headers"]["x-api-version"], "13")
        self.assertEqual(record["headers"]["x-vercel-blob-access"], "private")
        self.assertEqual(record["headers"]["x-add-random-suffix"], "0")
        self.assertEqual(record["headers"]["x-allow-overwrite"], "1")
        self.assertEqual(record["body"], fixture.body)

    def test_unexpected_return_host_is_rejected(self) -> None:
        fixture = load_fixture(
            FIXTURES / "representants" / "sitting_item" / "oral-questions-39.html"
        )
        record: dict = {}
        store = VercelBlobArtifactStore(
            "vercel_blob_store_abc_TOKEN",
            opener=capture_opener(record, url="https://example.org/stolen"),
        )
        with self.assertRaises(RuntimeError):
            store.put(fixture)


class DatabasePolicyTests(unittest.TestCase):
    def test_pooled_url_is_rejected(self) -> None:
        with self.assertRaises(ValueError):
            require_unpooled_dsn(
                "postgresql://user:pass@ep-cool-scene-62264594-pooler.eu-central-1.aws.neon.tech/db"
            )

    def test_direct_url_is_accepted(self) -> None:
        dsn = "postgresql://user:pass@ep-cool-scene-62264594.eu-central-1.aws.neon.tech/db"
        self.assertEqual(require_unpooled_dsn(dsn), dsn)


class FakeCursor:
    FIELDS = {
        "sources": ("id", "code", "base_url", "crawl_delay_seconds", "user_agent"),
        "chambers": ("id", "code", "name_ar", "name_fr"),
        "raw_artifacts": (
            "id", "sha256", "source_id", "source_url", "content_type", "bytes",
            "fetched_at", "storage_uri", "http_status",
        ),
        "documents": (
            "id", "document_type", "original_filename", "source_url", "source_fetched_at",
            "raw_artifact_id", "mime_type", "published_date", "text_ar", "ocr_applied",
            "extraction_quality", "needs_review", "is_authoritative",
        ),
        "sittings": (
            "id", "chamber_id", "kind", "sub_type", "official_number",
            "official_label_ar", "sitting_date", "title_ar", "agenda_text_ar",
            "presiding_officer", "secretary", "source_url", "source_fetched_at",
            "raw_artifact_id", "extraction_quality", "ocr_applied", "needs_review",
        ),
        "questions": (
            "id", "chamber_id", "question_type", "official_number", "subject_ar", "body_ar",
            "asked_date", "answer_date", "answer_text_ar", "status", "ministry", "source_url",
            "source_fetched_at", "raw_artifact_id", "extraction_quality", "needs_review",
        ),
        "gazette_issues": (
            "id", "chamber_id", "issue_number", "published_date", "index_text_ar",
            "document_id", "source_url", "source_fetched_at", "raw_artifact_id",
        ),
        "bills": (
            "id", "chamber_id", "bill_number_ar", "title_ar", "title_fr", "origin",
            "stage_label_ar", "source_url", "source_fetched_at", "raw_artifact_id",
            "extraction_quality", "needs_review",
        ),
        "reports": (
            "id", "chamber_id", "report_kind", "title_ar", "title_fr", "section_label_ar",
            "committee_name_ar", "published_date", "bill_id", "document_id", "source_url",
            "source_fetched_at", "raw_artifact_id", "extraction_quality", "needs_review",
        ),
        "bill_documents": ("bill_id", "document_id", "role"),
        "sitting_documents": ("sitting_id", "document_id", "role"),
        "source_assertions": (
            "entity_table", "entity_id", "field", "value_json", "source_url",
            "raw_artifact_id", "fetched_at", "confidence",
        ),
    }
    SOURCE_URL_INDEX = {
        "documents": 2,
        "sittings": 10,
        "questions": 10,
        "gazette_issues": 5,
        "bills": 6,
        "reports": 9,
    }

    def __init__(self, db: "FakeDatabase") -> None:
        self.db = db
        self._result: list[tuple] = []

    def __enter__(self) -> "FakeCursor":
        return self

    def __exit__(self, *args: object) -> bool:
        return False

    def fetchone(self) -> tuple | None:
        row = self._result[0] if self._result else None
        self._result = []
        return row

    def execute(self, sql: str, params: tuple = ()) -> None:
        query = " ".join(sql.split())
        if query.startswith("SELECT id FROM sources WHERE code"):
            self._select("sources", "code", params[0])
        elif query.startswith("SELECT id FROM chambers WHERE code"):
            self._select("chambers", "code", params[0])
        elif query.startswith("SELECT id FROM documents WHERE source_url"):
            self._select("documents", "source_url", params[0])
        elif query.startswith("SELECT id FROM sittings WHERE source_url"):
            self._select("sittings", "source_url", params[0])
        elif query.startswith("SELECT id FROM questions WHERE source_url"):
            self._select("questions", "source_url", params[0])
        elif query.startswith("SELECT id FROM gazette_issues WHERE source_url"):
            self._select("gazette_issues", "source_url", params[0])
        elif query.startswith("SELECT id FROM bills WHERE source_url"):
            self._select("bills", "source_url", params[0])
        elif query.startswith("SELECT id FROM reports WHERE source_url"):
            self._select("reports", "source_url", params[0])
        elif query.startswith("SELECT id FROM sittings WHERE chamber_id"):
            self._select_by(lambda row: (
                row["chamber_id"] == params[0]
                and row["official_number"] == params[1]
                and row["sitting_date"] == params[2]
            ), "sittings")
        elif query.startswith("SELECT id FROM questions WHERE chamber_id"):
            self._select_by(lambda row: (
                row["chamber_id"] == params[0]
                and row["question_type"] == params[1]
                and row["official_number"] == params[2]
            ), "questions")
        elif query.startswith("SELECT id FROM gazette_issues WHERE chamber_id"):
            self._select_by(lambda row: (
                row["chamber_id"] == params[0] and row["issue_number"] == params[1]
            ), "gazette_issues")
        elif query.startswith("SELECT id FROM bills WHERE chamber_id"):
            self._select_by(lambda row: (
                row["chamber_id"] == params[0] and row["bill_number_ar"] == params[1]
            ), "bills")
        elif query.startswith("INSERT INTO "):
            self._insert(query.split()[2], params)
        else:
            raise AssertionError(f"unexpected SQL in fake DB: {query}")

    def _select(self, table: str, field: str, value: object) -> None:
        self._select_by(lambda row: row.get(field) == value, table)

    def _select_by(self, predicate, table: str) -> None:
        for row in self.db.tables[table].values():
            if predicate(row):
                self._result = [(row["id"],)]
                return
        self._result = []

    def _insert(self, table: str, params: tuple) -> None:
        fields = self.FIELDS[table]
        no_id = {"sitting_documents", "bill_documents", "source_assertions"}
        values = params if table in no_id else (uuid.uuid4().hex, *params)
        row = dict(zip(fields, values))
        if table in {"sources", "chambers", "raw_artifacts"}:
            key = params[0]
        elif table in self.SOURCE_URL_INDEX:
            key = params[self.SOURCE_URL_INDEX[table]]
        elif table in {"sitting_documents", "bill_documents"}:
            key = tuple(params[:3])
        else:
            key = (params[0], str(params[1]), params[2], str(params[3]))

        existing = self.db.tables[table].get(key)
        if existing is not None:
            if table == "raw_artifacts":
                existing["storage_uri"] = params[6]
                existing["http_status"] = params[7]
                self._result = [(existing["id"],)]
            else:
                self._result = []
            return

        self.db.tables[table][key] = row
        self._result = [(row["id"],)] if table not in no_id else []


class FakeDatabase:
    def __init__(self) -> None:
        self.tables = {name: {} for name in FakeCursor.FIELDS}

    def cursor(self) -> FakeCursor:
        return FakeCursor(self)

    def __enter__(self) -> "FakeDatabase":
        return self

    def __exit__(self, *args: object) -> bool:
        return False


class PostgresWriterTests(unittest.TestCase):
    def test_rerun_is_idempotent_and_review_flags_are_preserved(self) -> None:
        report = run_fixture_ingest(FIXTURES)
        fake_db = FakeDatabase()
        fake_psycopg = types.SimpleNamespace(connect=lambda dsn: fake_db)
        fake_errors = types.SimpleNamespace(
            UniqueViolation=type("UniqueViolation", (Exception,), {})
        )

        with patch.dict(
            sys.modules,
            {"psycopg": fake_psycopg, "psycopg.errors": fake_errors},
        ):
            writer = PostgresWriter(
                "postgresql://user:pass@ep-direct.eu-central-1.aws.neon.tech/db"
            )
            writer.write(report)
            first = {name: len(rows) for name, rows in fake_db.tables.items()}
            writer.write(report)
            second = {name: len(rows) for name, rows in fake_db.tables.items()}

        self.assertEqual(first, second)
        self.assertGreater(first["sittings"], 0)
        self.assertGreater(first["source_assertions"], 0)
        self.assertGreater(first["bills"], 0)
        self.assertGreater(first["bill_documents"], 0)
        self.assertGreater(first["reports"], 0)
        for row in fake_db.tables["sittings"].values():
            self.assertTrue(row["needs_review"])
            self.assertFalse(row["ocr_applied"])
        for row in fake_db.tables["documents"].values():
            self.assertIn(row["extraction_quality"], {"low", "unverified"})
            self.assertTrue(row["needs_review"])
            self.assertFalse(row["ocr_applied"])

        committee_reports = [
            row
            for row in fake_db.tables["reports"].values()
            if row["report_kind"] == "committee"
        ]
        self.assertEqual(len(committee_reports), 2)
        linked = [row for row in committee_reports if row["bill_id"]]
        self.assertEqual(len(linked), 1)
        linked_bill = next(
            row
            for row in fake_db.tables["bills"].values()
            if row["id"] == linked[0]["bill_id"]
        )
        self.assertEqual(linked_bill["bill_number_ar"], "60.26")
        self.assertEqual(linked_bill["chamber_id"], linked[0]["chamber_id"])
        self.assertIn(
            linked[0]["document_id"],
            {row["id"] for row in fake_db.tables["documents"].values()},
        )


class WritePlanTests(unittest.TestCase):
    def test_plan_is_provenance_complete_and_null_honest(self) -> None:
        report = run_fixture_ingest(FIXTURES)
        plan = build_write_plan(report)

        self.assertEqual(len(plan["sources"]), 2)
        self.assertEqual(len(plan["chambers"]), 2)
        self.assertEqual(len(plan["raw_artifacts"]), 84)
        self.assertEqual(
            len(plan["documents"]), len({doc.source_url for doc in report.documents})
        )
        self.assertEqual(len(plan["sittings"]), len(report.sittings))
        self.assertEqual(len(plan["questions"]), 2)
        self.assertEqual(len(plan["gazette_issues"]), 1)
        self.assertEqual(len(plan["source_assertions"]), len(report.assertions))

        self.assertTrue(plan["sittings"])
        self.assertTrue(all(row["entity_ref"] for row in plan["sittings"]))
        self.assertTrue(all(row["source_fetched_at"] for row in plan["sittings"]))
        self.assertTrue(all(row["source_url"] for row in plan["questions"]))
        self.assertEqual(plan["questions"][0]["asked_date"], None)

        stored_hashes = {row["sha256"] for row in plan["raw_artifacts"]}
        for document in plan["documents"]:
            self.assertIn(document["raw_sha256"], stored_hashes)
        for assertion in plan["source_assertions"]:
            self.assertIn(assertion["raw_sha256"], stored_hashes)
            self.assertTrue(assertion["source_url"])
            self.assertTrue(assertion["fetched_at"])
            self.assertIsInstance(json.loads(assertion["value_json"]), (str, int, dict, list))

    def test_artifact_store_populates_storage_uri(self) -> None:
        report = run_fixture_ingest(FIXTURES, artifact_store=MemoryArtifactStore())
        self.assertEqual(len(report.raw_artifacts), 84)
        for artifact in report.raw_artifacts:
            self.assertEqual(artifact.storage_uri, f"memory://{artifact.sha256}")


if __name__ == "__main__":
    unittest.main()
