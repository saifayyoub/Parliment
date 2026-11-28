"""Parser for Conseil sittings quicktab panes (all panes render in one response)."""

from __future__ import annotations

from urllib.parse import urlparse

from ..models import ExtractedDocument, LoadedFixture, ParseResult, SittingRecord, SourceAssertion
from ..normalize import clean_text, optional_int, parse_date
from .common import absolute_url, assertion, make_soup, node_text

PANE_KINDS = {
    0: "legislation",
    1: "oral_questions",
    2: "head_of_government",
    3: "public_policy",
    4: "special",
}


def parse_sittings_listing(fixture: LoadedFixture) -> ParseResult:
    soup = make_soup(fixture)
    records: list[SittingRecord] = []
    documents: list[ExtractedDocument] = []
    assertions: list[SourceAssertion] = []
    warnings: list[str] = []
    seen: set[tuple[int | None, str | None]] = set()

    for pane_id, kind in PANE_KINDS.items():
        pane = soup.find(id=f"quicktabs-tabpage-jalassat_tabs-{pane_id}")
        if pane is None:
            warnings.append(f"{fixture.slug}: missing pane {pane_id}")
            continue

        for row in pane.select("tbody tr"):
            number_cell = row.select_one("td.views-field-field-num-seance")
            date_cell = row.select_one("td.views-field-field-date-seance")
            president_cell = row.select_one("td.views-field-field-president")
            agenda_cell = row.select_one("td.views-field-field-fichier-programme")
            minutes_cell = row.select_one("td.views-field-field-pv-seance")

            official_number = optional_int(node_text(number_cell))
            sitting_date = parse_date(node_text(date_cell))
            source_url = absolute_url(
                fixture, agenda_cell.find("a", href=True).get("href") if agenda_cell and agenda_cell.find("a", href=True) else None
            )
            minutes_link = minutes_cell.find("a", href=True) if minutes_cell else None
            minutes_url = absolute_url(fixture, minutes_link.get("href") if minutes_link else None)

            # Schema identity is (chamber, number, date); numbers can repeat across panes.
            identity = (official_number, sitting_date)
            if identity in seen:
                warnings.append(
                    f"{fixture.slug}: duplicate number/date in pane {pane_id}: {identity}; skipped"
                )
                continue
            seen.add(identity)

            if source_url is None and minutes_url is None:
                warnings.append(f"{fixture.slug}: pane {pane_id} row has no observed official URL")
                continue

            row_documents: list[ExtractedDocument] = []
            if minutes_url:
                row_documents.append(
                    ExtractedDocument(
                        document_type="minutes",
                        source_url=minutes_url,
                        original_filename=urlparse(minutes_url).path.rsplit("/", 1)[-1] or None,
                        source_fetched_at=fixture.fetched_at,
                        raw_sha256=fixture.sha256,
                        mime_type="application/pdf",
                    )
                )
                documents.append(row_documents[0])

            record = SittingRecord(
                chamber_code="conseillers",
                kind=kind,
                official_number=official_number,
                sitting_date=sitting_date,
                presiding_officer=clean_text(node_text(president_cell)),
                context={"pane_id": str(pane_id), "listing_url": fixture.url},
                source_url=source_url or minutes_url or "",
                source_fetched_at=fixture.fetched_at,
                raw_sha256=fixture.sha256,
                entity_ref=f"{fixture.slug}:{pane_id}:{official_number}",
                extraction_quality="medium",
                needs_review=True,
                documents=row_documents,
            )
            records.append(record)

            assertions.extend(
                [
                    assertion(fixture, "sittings", f"{fixture.slug}:{pane_id}:{official_number}", "official_number", official_number),
                    assertion(fixture, "sittings", f"{fixture.slug}:{pane_id}:{official_number}", "sitting_date", sitting_date),
                    assertion(fixture, "sittings", f"{fixture.slug}:{pane_id}:{official_number}", "kind", kind),
                    assertion(fixture, "sittings", f"{fixture.slug}:{pane_id}:{official_number}", "presiding_officer", record.presiding_officer),
                    assertion(fixture, "sittings", f"{fixture.slug}:{pane_id}:{official_number}", "pane_id", pane_id),
                ]
            )

    return ParseResult(
        sittings=tuple(records),
        documents=tuple(documents),
        assertions=tuple(assertions),
        warnings=tuple(warnings),
    )
