"""Fixture-driven ingest pipeline: parse, normalize, and emit a provenance report."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

from .config import DEFAULT_FIXTURE_ROOT
from .extract import extract_pdf_text
from .fixtures import iter_fixtures
from .models import IngestReport, RawArtifact
from .parsers import conseillers, representants
from .store import ArtifactStore


def _dedupe_sittings(report: IngestReport) -> None:
    seen: set[tuple[str, int | None, str | None]] = set()
    unique = []
    for sitting in report.sittings:
        key = (sitting.chamber_code, sitting.official_number, sitting.sitting_date)
        if key in seen:
            report.warnings.append(
                f"duplicate sitting identity {key} skipped: {sitting.source_url}"
            )
            continue
        seen.add(key)
        unique.append(sitting)
    report.sittings = unique


def run_fixture_ingest(
    root: Path | None = None,
    *,
    include_pdf_text: bool = False,
    artifact_store: ArtifactStore | None = None,
) -> IngestReport:
    fixture_root = root or DEFAULT_FIXTURE_ROOT
    report = IngestReport(
        mode="fixture",
        generated_at=datetime.now(timezone.utc).isoformat(),
        fixture_root=str(fixture_root),
    )

    for fixture in iter_fixtures(fixture_root):
        storage_uri = artifact_store.put(fixture) if artifact_store is not None else None
        report.raw_artifacts.append(
            RawArtifact(
                source=fixture.source,
                source_url=fixture.url,
                sha256=fixture.sha256,
                bytes=fixture.bytes,
                content_type=fixture.content_type,
                fetched_at=fixture.fetched_at,
                http_status=fixture.http_status,
                storage_uri=storage_uri,
            )
        )

        if fixture.source == "representants" and fixture.page_type == "sitting_item":
            parsed = representants.parse_sitting_item(fixture)
        elif fixture.source == "representants" and fixture.page_type == "oral_question_item":
            parsed = representants.parse_question_item(fixture, "oral")
        elif fixture.source == "representants" and fixture.page_type == "written_question_item":
            parsed = representants.parse_question_item(fixture, "written")
        elif fixture.source == "representants" and fixture.page_type == "gazette_issue":
            parsed = representants.parse_gazette_issue(fixture)
        elif fixture.source == "conseillers" and fixture.page_type == "sittings_listing":
            parsed = conseillers.parse_sittings_listing(fixture)
        else:
            parsed = None

        if parsed is not None:
            report.sittings.extend(parsed.sittings)
            report.questions.extend(parsed.questions)
            report.gazettes.extend(parsed.gazettes)
            report.documents.extend(parsed.documents)
            report.assertions.extend(parsed.assertions)
            report.warnings.extend(parsed.warnings)

        if fixture.page_type == "pdf" and include_pdf_text:
            report.pdf_extractions.append(extract_pdf_text(fixture, include_text=True))

    _dedupe_sittings(report)
    return report
