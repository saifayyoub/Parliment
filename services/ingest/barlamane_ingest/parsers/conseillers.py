"""Parser for Conseil sittings quicktab panes (all panes render in one response)."""

from __future__ import annotations

from urllib.parse import urlparse

from ..models import (
    BillRecord,
    ExtractedDocument,
    LoadedFixture,
    ParseResult,
    ReportRecord,
    SittingRecord,
    SourceAssertion,
)
from ..normalize import clean_text, optional_int, parse_date
from .common import absolute_url, assertion, bill_number_ar, is_pdf_url, make_soup, node_text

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


def _header_index(headers: list[str], *needles: str) -> int | None:
    for index, header in enumerate(headers):
        if any(needle in header for needle in needles):
            return index
    return None


def parse_bills_listing(fixture: LoadedFixture) -> ParseResult:
    """Parse the observed Conseillers bill tables and their observed PDF links."""
    soup = make_soup(fixture)
    records: list[BillRecord] = []
    documents: list[ExtractedDocument] = []
    assertions: list[SourceAssertion] = []
    warnings: list[str] = []

    for table in soup.select("table.views-table"):
        headers = [
            clean_text(node_text(th)) or ""
            for th in table.select("thead th")
        ]
        if not headers:
            continue

        title_index = _header_index(headers, "مشروع القانون", "مقترح القانون")
        if title_index is None:
            warnings.append(
                f"{fixture.slug}: bill table has no recognised title header: {headers}"
            )
            continue
        origin_index = _header_index(headers, "الجهة التي احالته", "الجهة التي أحالته")
        committee_index = _header_index(headers, "اللجنة المختصة")
        stage_index = _header_index(headers, "مراحل الدراسة")
        date_index = _header_index(headers, "تاريخ وضعه بالمكتب")

        for row in table.select("tbody tr"):
            cells = row.find_all("td")
            if len(cells) <= title_index:
                continue
            title_ar = node_text(cells[title_index])
            if not title_ar:
                continue

            pdf_links = [
                link
                for link in row.select("a[href]")
                if is_pdf_url(absolute_url(fixture, link.get("href")))
            ]
            if not pdf_links:
                warnings.append(
                    f"{fixture.slug}: bill row has no observed PDF link: {title_ar[:80]}"
                )
                continue

            row_documents: list[ExtractedDocument] = []
            for link in pdf_links:
                document_url = absolute_url(fixture, link.get("href"))
                if not document_url:
                    continue
                document = ExtractedDocument(
                    document_type="bill_text",
                    source_url=document_url,
                    original_filename=urlparse(document_url).path.rsplit("/", 1)[-1] or None,
                    source_fetched_at=fixture.fetched_at,
                    raw_sha256=fixture.sha256,
                    mime_type="application/pdf",
                )
                row_documents.append(document)
                documents.append(document)

            if not row_documents:
                continue
            source_url = row_documents[0].source_url
            number = bill_number_ar(title_ar)
            origin = (
                node_text(cells[origin_index])
                if origin_index is not None and len(cells) > origin_index
                else None
            )
            committee_name_ar = (
                node_text(cells[committee_index])
                if committee_index is not None and len(cells) > committee_index
                else None
            )
            stage_label_ar = (
                node_text(cells[stage_index])
                if stage_index is not None and len(cells) > stage_index
                else None
            )
            published_date = (
                parse_date(node_text(cells[date_index]))
                if date_index is not None and len(cells) > date_index
                else None
            )

            record = BillRecord(
                chamber_code="conseillers",
                bill_number_ar=number,
                title_ar=title_ar,
                origin=origin,
                stage_label_ar=stage_label_ar,
                context={
                    "committee_name_ar": committee_name_ar,
                    "listing_url": fixture.url,
                    "published_date": published_date,
                },
                source_url=source_url,
                source_fetched_at=fixture.fetched_at,
                raw_sha256=fixture.sha256,
                entity_ref=source_url,
                extraction_quality="high" if title_ar and number else "medium",
                needs_review=not bool(title_ar and number),
                documents=row_documents,
            )
            records.append(record)
            assertions.extend(
                [
                    assertion(fixture, "bills", record.entity_ref, field, value)
                    for field, value in {
                        "bill_number_ar": number,
                        "title_ar": title_ar,
                        "origin": origin,
                        "stage_label_ar": stage_label_ar,
                        "committee_name_ar": committee_name_ar,
                        "published_date": published_date,
                        "pdf_url": source_url,
                    }.items()
                    if value is not None
                ]
            )

    return ParseResult(
        bills=tuple(records),
        documents=tuple(documents),
        assertions=tuple(assertions),
        warnings=tuple(warnings),
    )


def parse_activity_report(fixture: LoadedFixture) -> ParseResult:
    """Parse the observed Conseillers activity-report accordion and its PDF links."""
    soup = make_soup(fixture)
    records: list[ReportRecord] = []
    documents: list[ExtractedDocument] = []
    assertions: list[SourceAssertion] = []
    warnings: list[str] = []
    seen_urls: set[str] = set()
    skipped_offhost = 0

    for heading in soup.select("div.quick-accordion > h3"):
        section_label_ar = node_text(heading)
        content = heading.find_next_sibling("div")
        if not section_label_ar or content is None:
            continue

        for link in content.select("a[href]"):
            document_url = absolute_url(fixture, link.get("href"))
            if not is_pdf_url(document_url):
                continue
            host = urlparse(document_url).hostname or ""
            if host not in {"www.chambredesconseillers.ma", "chambredesconseillers.ma"}:
                skipped_offhost += 1
                continue
            if document_url in seen_urls:
                continue
            seen_urls.add(document_url)

            title_ar = node_text(link)
            if not title_ar:
                continue
            document = ExtractedDocument(
                document_type="activity_report",
                source_url=document_url,
                original_filename=urlparse(document_url).path.rsplit("/", 1)[-1] or None,
                source_fetched_at=fixture.fetched_at,
                raw_sha256=fixture.sha256,
                mime_type="application/pdf",
            )
            record = ReportRecord(
                chamber_code="conseillers",
                report_kind="activity",
                title_ar=title_ar,
                section_label_ar=section_label_ar,
                context={
                    "listing_url": fixture.url,
                    "link_label_ar": title_ar,
                },
                source_url=document_url,
                source_fetched_at=fixture.fetched_at,
                raw_sha256=fixture.sha256,
                entity_ref=document_url,
                extraction_quality="medium",
                needs_review=True,
                document=document,
            )
            records.append(record)
            documents.append(document)
            assertions.extend(
                [
                    assertion(fixture, "reports", record.entity_ref, field, value)
                    for field, value in {
                        "report_kind": record.report_kind,
                        "title_ar": title_ar,
                        "section_label_ar": section_label_ar,
                        "pdf_url": document_url,
                    }.items()
                    if value is not None
                ]
            )

    if skipped_offhost:
        warnings.append(
            f"{fixture.slug}: skipped {skipped_offhost} activity-report PDF links "
            "outside the approved chamber host"
        )
    return ParseResult(
        reports=tuple(records),
        documents=tuple(documents),
        assertions=tuple(assertions),
        warnings=tuple(warnings),
    )
