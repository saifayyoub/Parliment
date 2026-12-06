"""Phase 7 tests for bills, committee reports and activity reports."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from barlamane_ingest.fixtures import load_fixture  # noqa: E402
from barlamane_ingest.parsers.conseillers import (  # noqa: E402
    parse_activity_report,
    parse_bills_listing as parse_conseillers_bills,
)
from barlamane_ingest.parsers.representants import (  # noqa: E402
    parse_bills_listing as parse_representants_bills,
    parse_committee_reports,
)
from barlamane_ingest.pipeline import run_fixture_ingest  # noqa: E402
from barlamane_ingest.postgres import build_write_plan  # noqa: E402

FIXTURES = Path(__file__).resolve().parent / "fixtures"


def fixture(source: str, page_type: str, slug: str):
    return load_fixture(FIXTURES / source / page_type / f"{slug}.html")


class RepresentantsBillTests(unittest.TestCase):
    def test_government_bill_cards_keep_observed_values(self) -> None:
        loaded = fixture("representants", "bills", "page0")
        parsed = parse_representants_bills(loaded)

        self.assertEqual(len(parsed.bills), 18)
        self.assertEqual(parsed.warnings, ())
        first = parsed.bills[0]
        self.assertEqual(first.chamber_code, "representants")
        self.assertEqual(first.bill_number_ar, "60.26")
        self.assertIn("60.26", first.title_ar or "")
        self.assertEqual(first.stage_label_ar, "صادق عليه مجلس النواب - القراءة 1")
        self.assertEqual(
            first.context["committee_name_ar"], "لجنة المالية والتنمية الاقتصادية"
        )
        self.assertEqual(first.entity_ref, first.source_url)
        self.assertTrue(
            first.source_url.startswith(
                "https://www.chambredesrepresentants.ma/ar/"
            )
        )
        self.assertEqual(first.source_fetched_at, loaded.fetched_at)
        self.assertEqual(first.raw_sha256, loaded.sha256)
        self.assertFalse(first.needs_review)
        self.assertEqual(first.documents, [])

    def test_second_page_is_parsed(self) -> None:
        parsed = parse_representants_bills(fixture("representants", "bills", "page1"))
        self.assertEqual(len(parsed.bills), 5)


class ConseillersBillTests(unittest.TestCase):
    def test_bill_tables_and_pdf_links_are_parsed(self) -> None:
        parsed = parse_conseillers_bills(fixture("conseillers", "bills", "page0"))

        self.assertEqual(len(parsed.bills), 10)
        self.assertEqual(len(parsed.documents), 10)
        self.assertEqual(parsed.warnings, ())
        first = parsed.bills[0]
        self.assertEqual(first.chamber_code, "conseillers")
        self.assertEqual(first.bill_number_ar, "60.26")
        self.assertIn("60.26", first.title_ar or "")
        self.assertEqual(first.origin, "ورد على المجلس من مجلس النواب")
        self.assertEqual(
            first.context["committee_name_ar"], "لجنة المالية والتخطيط والتنمية الاقتصادية"
        )
        self.assertTrue(first.source_url.endswith(".pdf"))
        self.assertEqual(first.entity_ref, first.source_url)
        self.assertEqual(len(first.documents), 1)
        self.assertEqual(first.documents[0].document_type, "bill_text")
        self.assertEqual(first.documents[0].source_url, first.source_url)
        self.assertEqual(first.documents[0].mime_type, "application/pdf")
        self.assertEqual(first.source_fetched_at, fixture("conseillers", "bills", "page0").fetched_at)
        self.assertFalse(first.needs_review)

    def test_all_bill_rows_with_observed_pdfs_are_preserved(self) -> None:
        parsed = parse_conseillers_bills(fixture("conseillers", "bills", "page0"))
        self.assertTrue(all(bill.bill_number_ar for bill in parsed.bills))
        self.assertTrue(all(bill.title_ar for bill in parsed.bills))
        self.assertTrue(all(bill.documents for bill in parsed.bills))
        self.assertTrue(all(bill.source_url.endswith(".pdf") for bill in parsed.bills))


class CommitteeReportTests(unittest.TestCase):
    def test_committee_report_cards_and_pdfs_are_parsed(self) -> None:
        parsed = parse_committee_reports(
            fixture("representants", "committee_reports", "page0")
        )

        self.assertEqual(len(parsed.reports), 2)
        self.assertEqual(len(parsed.documents), 2)
        self.assertEqual(parsed.warnings, ())
        first = parsed.reports[0]
        self.assertEqual(first.chamber_code, "representants")
        self.assertEqual(first.report_kind, "committee")
        self.assertEqual(first.bill_number_ar, "60.26")
        self.assertIn("تقرير اللجنة", first.title_ar or "")
        self.assertEqual(first.entity_ref, first.source_url)
        self.assertTrue(first.source_url.endswith("1erepartieUP.pdf"))
        self.assertEqual(first.document.document_type, "committee_report")
        self.assertEqual(first.document.source_url, first.source_url)
        self.assertEqual(first.document.mime_type, "application/pdf")
        self.assertEqual(first.context["report_label_ar"], "تقرير اللجنة في القراءة الأولى")
        self.assertFalse(first.needs_review)
        self.assertEqual(parsed.reports[1].bill_number_ar, "51.17")

    def test_empty_committee_pages_produce_no_records(self) -> None:
        parsed = parse_committee_reports(
            fixture("representants", "committee_reports", "page1")
        )
        self.assertEqual(parsed.reports, ())
        self.assertEqual(parsed.warnings, ())


class ActivityReportTests(unittest.TestCase):
    def test_activity_accordion_links_are_parsed_with_section_labels(self) -> None:
        parsed = parse_activity_report(
            fixture("conseillers", "activity_report", "page0")
        )

        self.assertEqual(len(parsed.reports), 94)
        self.assertEqual(len(parsed.documents), 94)
        self.assertEqual(len(parsed.warnings), 1)
        self.assertIn("skipped 3", parsed.warnings[0])
        first = parsed.reports[0]
        self.assertEqual(first.chamber_code, "conseillers")
        self.assertEqual(first.report_kind, "activity")
        self.assertEqual(first.title_ar, "العربية")
        self.assertIn("2024", first.section_label_ar or "")
        self.assertEqual(first.entity_ref, first.source_url)
        self.assertTrue(first.source_url.endswith(".pdf"))
        self.assertEqual(first.document.document_type, "activity_report")
        self.assertEqual(first.document.source_url, first.source_url)
        self.assertTrue(first.needs_review)
        self.assertTrue(all("ebureau." not in report.source_url for report in parsed.reports))

    def test_activity_report_links_stay_on_approved_chamber_hosts(self) -> None:
        parsed = parse_activity_report(
            fixture("conseillers", "activity_report", "page0")
        )
        allowed = {"www.chambredesconseillers.ma", "chambredesconseillers.ma"}
        for report in parsed.reports:
            host = urlparse(report.source_url).hostname
            self.assertIn(host, allowed)


class Phase7PipelineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.report = run_fixture_ingest(FIXTURES)
        cls.plan = build_write_plan(cls.report)
        cls.raw_hashes = {artifact.sha256 for artifact in cls.report.raw_artifacts}

    def test_records_are_deduplicated_by_observed_source_url(self) -> None:
        self.assertEqual(len(self.report.bills), 32)
        self.assertEqual(len(self.report.bills), len({b.source_url for b in self.report.bills}))
        self.assertEqual(
            len([b for b in self.report.bills if b.chamber_code == "representants"]), 23
        )
        self.assertEqual(len(self.report.reports), 96)
        self.assertEqual(
            len(self.report.reports), len({r.source_url for r in self.report.reports})
        )
        self.assertTrue(
            any("duplicate bills source URL" in warning for warning in self.report.warnings)
        )

    def test_every_new_record_keeps_observed_provenance(self) -> None:
        self.assertTrue(self.report.bills)
        self.assertTrue(self.report.reports)
        for record in [*self.report.bills, *self.report.reports]:
            self.assertTrue(record.source_url)
            self.assertTrue(record.source_fetched_at)
            self.assertIn(record.raw_sha256, self.raw_hashes)
        self.assertEqual(
            {bill.chamber_code for bill in self.report.bills},
            {"representants", "conseillers"},
        )
        self.assertEqual(
            {report.report_kind for report in self.report.reports},
            {"committee", "activity"},
        )

    def test_committee_report_carries_bill_link_inputs(self) -> None:
        committee = [r for r in self.report.reports if r.report_kind == "committee"]
        self.assertEqual(len(committee), 2)
        linked = [r for r in committee if r.bill_number_ar == "60.26"]
        self.assertEqual(len(linked), 1)
        self.assertTrue(
            any(
                bill.chamber_code == linked[0].chamber_code
                and bill.bill_number_ar == linked[0].bill_number_ar
                for bill in self.report.bills
            )
        )
        self.assertTrue(all(r.bill_number_ar for r in committee))
        self.assertTrue(
            all(r.bill_number_ar is None for r in self.report.reports if r.report_kind == "activity")
        )

    def test_write_plan_contains_bills_reports_and_links(self) -> None:
        self.assertEqual(len(self.plan["bills"]), len(self.report.bills))
        self.assertEqual(len(self.plan["reports"]), len(self.report.reports))
        self.assertEqual(len(self.plan["bill_documents"]), 9)
        self.assertTrue(self.plan["bill_documents"])

        document_urls = {row["source_url"] for row in self.plan["documents"]}
        bill_refs = {row["entity_ref"] for row in self.plan["bills"]}
        for row in self.plan["bill_documents"]:
            self.assertIn(row["bill_ref"], bill_refs)
            self.assertIn(row["source_url"], document_urls)
            self.assertEqual(row["role"], "bill_text")
        for row in self.plan["reports"]:
            self.assertTrue(row["source_url"])
            self.assertTrue(row["source_fetched_at"])
            if row["document_url"]:
                self.assertIn(row["document_url"], document_urls)
        self.assertTrue(
            all(
                row["bill_number_ar"] is None or isinstance(row["bill_number_ar"], str)
                for row in self.plan["reports"]
            )
        )


if __name__ == "__main__":
    unittest.main()
