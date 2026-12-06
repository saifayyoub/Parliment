"""Parse, normalize and emit a provenance report.

The default path is fixture-driven. The opt-in live path captures verbatim responses into a
cache of verified fixture-shaped artifacts, then uses exactly the same parse pipeline.
"""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable

from .config import DEFAULT_FIXTURE_ROOT
from .extract import extract_pdf_text
from .fixtures import FixtureIntegrityError, iter_fixtures, load_fixture
from .live import LiveCrawler, LiveFetcher, LiveRunResult, Seed, observed_seeds
from .models import IngestReport, LoadedFixture, RawArtifact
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


def _dedupe_by_source(report: IngestReport, attribute: str) -> None:
    seen: set[str] = set()
    unique = []
    for record in getattr(report, attribute):
        if record.source_url in seen:
            report.warnings.append(
                f"duplicate {attribute} source URL skipped: {record.source_url}"
            )
            continue
        seen.add(record.source_url)
        unique.append(record)
    setattr(report, attribute, unique)


def _parse_fixture(fixture: LoadedFixture):
    if fixture.source == "representants" and fixture.page_type == "sitting_item":
        return representants.parse_sitting_item(fixture)
    if fixture.source == "representants" and fixture.page_type == "oral_question_item":
        return representants.parse_question_item(fixture, "oral")
    if fixture.source == "representants" and fixture.page_type == "written_question_item":
        return representants.parse_question_item(fixture, "written")
    if fixture.source == "representants" and fixture.page_type == "gazette_issue":
        return representants.parse_gazette_issue(fixture)
    if fixture.source == "representants" and fixture.page_type == "bills":
        return representants.parse_bills_listing(fixture)
    if fixture.source == "representants" and fixture.page_type == "committee_reports":
        return representants.parse_committee_reports(fixture)
    if fixture.source == "conseillers" and fixture.page_type == "sittings_listing":
        return conseillers.parse_sittings_listing(fixture)
    if fixture.source == "conseillers" and fixture.page_type == "bills":
        return conseillers.parse_bills_listing(fixture)
    if fixture.source == "conseillers" and fixture.page_type == "activity_report":
        return conseillers.parse_activity_report(fixture)
    return None


def _ingest(
    fixtures: Iterable[LoadedFixture],
    report: IngestReport,
    *,
    include_pdf_text: bool,
    artifact_store: ArtifactStore | None,
) -> IngestReport:
    for fixture in fixtures:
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

        parsed = _parse_fixture(fixture)
        if parsed is not None:
            report.sittings.extend(parsed.sittings)
            report.questions.extend(parsed.questions)
            report.gazettes.extend(parsed.gazettes)
            report.bills.extend(parsed.bills)
            report.reports.extend(parsed.reports)
            report.documents.extend(parsed.documents)
            report.assertions.extend(parsed.assertions)
            report.warnings.extend(parsed.warnings)

        if fixture.page_type == "pdf" and include_pdf_text:
            report.pdf_extractions.append(extract_pdf_text(fixture, include_text=True))

    _dedupe_sittings(report)
    _dedupe_by_source(report, "bills")
    _dedupe_by_source(report, "reports")
    return report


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
    return _ingest(
        iter_fixtures(fixture_root),
        report,
        include_pdf_text=include_pdf_text,
        artifact_store=artifact_store,
    )


def run_live_ingest(
    cache_root: Path,
    *,
    seeds: Iterable[Seed] | None = None,
    max_pages: int = 20,
    follow_links: bool = False,
    force: bool = False,
    sources: Iterable[str] | None = None,
    fixture_root: Path | None = None,
    include_pdf_text: bool = False,
    artifact_store: ArtifactStore | None = None,
    fetcher: LiveFetcher | None = None,
) -> tuple[IngestReport, LiveRunResult]:
    """Capture live pages, then parse the verified captures with the offline pipeline."""
    crawler = LiveCrawler(
        cache_root,
        fetcher=fetcher,
        max_pages=max_pages,
        follow_links=follow_links,
        force=force,
    )
    frontier = list(seeds) if seeds is not None else observed_seeds(
        fixture_root or DEFAULT_FIXTURE_ROOT, sources=sources
    )
    if not frontier:
        raise ValueError("no observed seed URLs found for the selected sources")
    result = crawler.run(frontier)

    report = IngestReport(
        mode="live",
        generated_at=datetime.now(timezone.utc).isoformat(),
        fixture_root=str(cache_root),
    )
    report.warnings.extend(result.errors)
    report.warnings.append(
        "live run: "
        f"{result.fetched} captured, {result.cached} reused, "
        f"{result.unchanged} unchanged, {len(result.errors)} errors"
    )

    fixtures: list[LoadedFixture] = []
    for path in result.paths:
        try:
            fixtures.append(load_fixture(path))
        except (FixtureIntegrityError, OSError) as exc:
            report.warnings.append(f"live capture failed verification: {path}: {exc}")
    return (
        _ingest(
            fixtures,
            report,
            include_pdf_text=include_pdf_text,
            artifact_store=artifact_store,
        ),
        result,
    )
