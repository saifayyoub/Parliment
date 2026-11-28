"""Offline tests over the real verbatim fixtures."""

from __future__ import annotations

import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from barlamane_ingest.config import SOURCES  # noqa: E402
from barlamane_ingest.extract import extract_pdf_text  # noqa: E402
from barlamane_ingest.fetcher import FetchRefused, PoliteFetcher  # noqa: E402
from barlamane_ingest.fixtures import FixtureIntegrityError, load_fixture  # noqa: E402
from barlamane_ingest.parsers.conseillers import parse_sittings_listing  # noqa: E402
from barlamane_ingest.parsers.representants import (  # noqa: E402
    parse_gazette_issue,
    parse_question_item,
    parse_sitting_item,
)
from barlamane_ingest.pipeline import run_fixture_ingest  # noqa: E402

FIXTURES = Path(__file__).resolve().parent / "fixtures"


def html(source: str, page_type: str, slug: str):
    return load_fixture(FIXTURES / source / page_type / f"{slug}.html")


def meta(source: str, page_type: str, slug: str) -> dict:
    path = FIXTURES / source / page_type / f"{slug}.html.meta.json"
    return json.loads(path.read_text(encoding="utf-8"))


class FixtureIntegrityTests(unittest.TestCase):
    def test_verified_fixture_keeps_observed_provenance(self) -> None:
        fixture = html("representants", "sitting_item", "oral-questions-39")
        self.assertEqual(fixture.sha256, meta("representants", "sitting_item", "oral-questions-39")["sha256"])
        self.assertEqual(fixture.url, meta("representants", "sitting_item", "oral-questions-39")["url"])
        self.assertEqual(fixture.http_status, 200)

    def test_tampered_fixture_is_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "sample.html"
            shutil.copyfile(
                FIXTURES / "representants" / "sitting_item" / "oral-questions-39.html",
                target,
            )
            shutil.copyfile(
                FIXTURES / "representants" / "sitting_item" / "oral-questions-39.html.meta.json",
                target.with_name(target.name + ".meta.json"),
            )
            target.write_bytes(target.read_bytes() + b"<!-- tampered -->")
            with self.assertRaises(FixtureIntegrityError):
                load_fixture(target)


class FetcherPolicyTests(unittest.TestCase):
    def test_disallowed_paths_are_refused_without_network(self) -> None:
        source = SOURCES["representants"]
        for path in ("/search/", "/admin/", "/user/foo"):
            with self.subTest(path=path):
                with self.assertRaises(FetchRefused):
                    PoliteFetcher.authorize(source.base_url + path, source)

    def test_other_hosts_are_refused(self) -> None:
        with self.assertRaises(FetchRefused):
            PoliteFetcher.authorize("https://example.org/ar/الجلسات", SOURCES["representants"])


class RepresentantsParserTests(unittest.TestCase):
    def test_sitting_item_uses_item_page_metadata_and_observed_pdf_url(self) -> None:
        fixture = html("representants", "sitting_item", "oral-questions-39")
        result = parse_sitting_item(fixture)
        self.assertEqual(len(result.sittings), 1)
        sitting = result.sittings[0]
        self.assertEqual(sitting.official_number, 17)
        self.assertEqual(sitting.sitting_date, "2026-11-23")
        self.assertEqual(sitting.kind, "oral_questions")
        self.assertEqual(sitting.context["legislature_label_ar"], "2026-2031")
        self.assertEqual(sitting.context["legislative_year_label"], "2026-2027")
        self.assertEqual(sitting.source_url, fixture.url)
        self.assertEqual(sitting.source_fetched_at, fixture.fetched_at)
        self.assertEqual(len(sitting.documents), 1)
        self.assertEqual(
            sitting.documents[0].source_url,
            "https://www.chambredesrepresentants.ma/sites/default/files/seances/17-CDR23112026.pdf",
        )

    def test_written_question_keeps_nulls_and_observed_url(self) -> None:
        fixture = html("representants", "written_question_item", "sports-facilities")
        result = parse_question_item(fixture, "written")
        question = result.questions[0]
        self.assertEqual(question.official_number, 1597)
        self.assertEqual(question.status, "unanswered")
        self.assertIsNone(question.answer_date)
        self.assertIsNone(question.asked_date)
        self.assertIsNone(question.answer_text_ar)
        self.assertIn("بوذنيب", question.body_ar or "")
        self.assertEqual(question.ministry, "وزير الشباب والثقافة والرياضة")
        self.assertEqual(question.source_url, fixture.url)

    def test_oral_question_number_is_parsed(self) -> None:
        fixture = html("representants", "oral_question_item", "social-integration")
        question = parse_question_item(fixture, "oral").questions[0]
        self.assertEqual(question.official_number, 1348)
        self.assertEqual(question.source_url, fixture.url)

    def test_gazette_issue_uses_observed_index_and_pdf(self) -> None:
        fixture = html("representants", "gazette_issue", "issue-212")
        gazette = parse_gazette_issue(fixture).gazettes[0]
        self.assertEqual(gazette.issue_number, 212)
        self.assertEqual(gazette.published_date, "2026-06-10")
        self.assertIn("التعليم العالي والبحث العلمي والابتكار", gazette.index_text_ar or "")
        self.assertEqual(
            gazette.document.source_url,
            "https://www.chambredesrepresentants.ma/sites/default/files/2026-07/B.O-CDR-212-10062026.pdf",
        )


class ConseillersParserTests(unittest.TestCase):
    def test_all_panes_are_parsed_with_pane_specific_kinds(self) -> None:
        fixture = html("conseillers", "sittings_listing", "legislation-page0")
        result = parse_sittings_listing(fixture)
        self.assertGreaterEqual(len(result.sittings), 45)
        self.assertEqual({s.kind for s in result.sittings}, {
            "legislation",
            "oral_questions",
            "head_of_government",
            "public_policy",
            "special",
        })

        row = next(s for s in result.sittings if s.official_number == 299)
        self.assertEqual(row.sitting_date, "2026-07-13")
        self.assertEqual(row.kind, "legislation")
        self.assertTrue(row.source_url.startswith("https://www.chambredesconseillers.ma/"))
        self.assertEqual(
            row.documents[0].source_url,
            "https://www.chambredesconseillers.ma/docs/seances/2026-299.pdf",
        )
        self.assertIn("presiding_officer", {a.field for a in result.assertions if a.entity_table == "sittings"})


class PipelineTests(unittest.TestCase):
    def test_dry_run_report_is_provenance_complete(self) -> None:
        report = run_fixture_ingest(FIXTURES)
        self.assertEqual(len(report.raw_artifacts), 84)
        self.assertGreater(len(report.sittings), 0)
        self.assertEqual(len(report.questions), 2)
        self.assertEqual(len(report.gazettes), 1)

        records = [*report.sittings, *report.questions, *report.gazettes]
        for record in records:
            self.assertTrue(record.source_url, "missing source_url")
            self.assertTrue(record.source_fetched_at, "missing fetched_at")

        for sitting in report.sittings:
            self.assertNotEqual(sitting.official_number, 1020, "UI counter was imported")
        for question in report.questions:
            self.assertIsNone(question.asked_date)
            self.assertNotIn("لم يجب", question.body_ar or "")
            if question.status == "unanswered":
                self.assertIsNone(question.answer_date)
                self.assertIsNone(question.answer_text_ar)

    def test_pdf_extraction_is_flagged_for_review(self) -> None:
        fixture = load_fixture(
            FIXTURES / "representants" / "pdf" / "modern-minutes-17.pdf"
        )
        extraction = extract_pdf_text(fixture, include_text=False)
        self.assertGreater(extraction.page_count, 0)
        self.assertTrue(extraction.needs_review)
        self.assertFalse(extraction.ocr_applied)
        self.assertIn(extraction.extraction_quality, {"low", "unverified"})


if __name__ == "__main__":
    unittest.main()
