"""Parsers for verified Chambre des représentants fixture page types."""

from __future__ import annotations

import re
from urllib.parse import urlparse

from ..models import (
    ExtractedDocument,
    GazetteRecord,
    LoadedFixture,
    ParseResult,
    QuestionRecord,
    SittingRecord,
    SourceAssertion,
)
from ..normalize import clean_text, is_unanswered, normalize_unanswered, optional_int, parse_date
from .common import absolute_url, assertion, field_table, field_text, make_soup, node_text, text_after_label


def _kind_from_label(label: str | None) -> str:
    text = clean_text(label) or ""
    if "شهرية" in text and "شفهية" in text:
        return "monthly_questions"
    if "شفهية" in text:
        return "oral_questions"
    if "التشريعية" in text or "النصوص" in text:
        return "legislation"
    if "رئيس الحكومة" in text:
        return "head_of_government"
    if "السياسات" in text or "سياسة عامة" in text:
        return "public_policy"
    return "other"


def _assert_fields(
    fixture: LoadedFixture,
    entity_ref: str,
    values: dict[str, object],
) -> list[SourceAssertion]:
    return [
        assertion(fixture, "sittings", entity_ref, field, value)
        for field, value in values.items()
        if value is not None
    ]


def parse_sitting_item(fixture: LoadedFixture) -> ParseResult:
    soup = make_soup(fixture)
    fields = field_table(soup)
    heading = node_text(soup.select_one("h1.section-title"))
    number_match = re.search(r"رقم الجلسة:\s*(\d+)", heading or "")
    official_number = int(number_match[1]) if number_match else optional_int(field_text(fields, "الرقم"))

    kind_label = clean_text(field_text(fields, "نوعية الجلسة"))
    date_cell = fields.get("التاريخ")
    time_node = date_cell.find("time") if date_cell else None
    sitting_date = parse_date(time_node.get("datetime") if time_node else field_text(fields, "التاريخ"))
    raw_date = clean_text(node_text(date_cell))

    document_link = None
    minutes_cell = fields.get("محضر الجلسة")
    if minutes_cell is not None:
        document_link = minutes_cell.find("a", href=True)
    document_url = absolute_url(fixture, document_link.get("href") if document_link else None)
    filename = clean_text(node_text(document_link)) if document_link else None

    warnings: list[str] = []
    if raw_date and sitting_date is None:
        warnings.append(f"{fixture.slug}: date not confidently parseable: {raw_date}")

    documents: list[ExtractedDocument] = []
    if document_url:
        documents.append(
            ExtractedDocument(
                document_type="minutes",
                source_url=document_url,
                original_filename=filename or urlparse(document_url).path.rsplit("/", 1)[-1],
                source_fetched_at=fixture.fetched_at,
                raw_sha256=fixture.sha256,
                mime_type="application/pdf",
            )
        )

    record = SittingRecord(
        chamber_code="representants",
        kind=_kind_from_label(kind_label),
        official_number=official_number,
        official_label_ar=heading,
        sitting_date=sitting_date,
        title_ar=kind_label,
        agenda_text_ar=field_text(fields, "جدول الاعمال", "جدول الأعمال"),
        presiding_officer=clean_text(field_text(fields, "رئيس الجلسة")),
        secretary=clean_text(field_text(fields, "أمين الجلسة")),
        context={
            "legislature_label_ar": clean_text(field_text(fields, "الولاية التشريعية")),
            "legislative_year_label": clean_text(field_text(fields, "السنة التشريعية")),
            "session_label_ar": clean_text(field_text(fields, "الدورة التشريعية")),
            "raw_date_ar": raw_date,
        },
        source_url=fixture.url,
        source_fetched_at=fixture.fetched_at,
        raw_sha256=fixture.sha256,
        entity_ref=fixture.slug,
        extraction_quality="medium",
        needs_review=True,
        documents=documents,
    )

    assertions = _assert_fields(
        fixture,
        fixture.slug,
        {
            "official_number": official_number,
            "official_label_ar": heading,
            "kind_label_ar": kind_label,
            "sitting_date": sitting_date,
            "raw_date_ar": raw_date,
            "title_ar": kind_label,
            "agenda_text_ar": record.agenda_text_ar,
            "presiding_officer": record.presiding_officer,
            "secretary": record.secretary,
            "legislature_label_ar": record.context["legislature_label_ar"],
            "legislative_year_label": record.context["legislative_year_label"],
            "session_label_ar": record.context["session_label_ar"],
            "minutes_url": document_url,
        },
    )
    return ParseResult(
        sittings=(record,),
        documents=tuple(documents),
        assertions=tuple(assertions),
        warnings=tuple(warnings),
    )


def parse_question_item(fixture: LoadedFixture, question_type: str) -> ParseResult:
    soup = make_soup(fixture)
    block = soup.select_one(".q-block1-na")
    header = node_text(block.select_one(".q-b1-1")) if block else None

    number = optional_int(re.search(r"رقم السؤال:\s*(\d+)", header or "").group(1)) if re.search(
        r"رقم السؤال:\s*(\d+)", header or ""
    ) else None
    subject_match = re.search(r"الموضوع:\s*(.+?)\s*تاريخ الجواب:", header or "", re.S)
    subject = clean_text(subject_match[1]) if subject_match else None
    answer_raw = clean_text(re.search(r"تاريخ الجواب:\s*(.+)", header or "", re.S)[1]) if re.search(
        r"تاريخ الجواب:\s*(.+)", header or "", re.S
    ) else None
    answer_date = None if is_unanswered(answer_raw) else parse_date(normalize_unanswered(answer_raw))

    detail = block.select_one(".q-b1-3") if block else None
    detail_text = node_text(detail, preserve_lines=True)
    ministry = None
    body_ar = None
    if detail:
        for div in detail.find_all("div", recursive=False):
            text = node_text(div, preserve_lines=True) or ""
            if "الوزارة المختصة" in text:
                ministry = text_after_label(text, "الوزارة المختصة")
            elif "السؤال" in text:
                paragraph = div.find("p")
                body_ar = node_text(paragraph or div, preserve_lines=True)

    group_image = block.select_one(".q-b1-2 img[alt]") if block else None
    authors = [clean_text(a.get_text(" ")) for a in block.select(".q-name a")] if block else []
    context = {
        "group_ar": clean_text(group_image.get("alt")) if group_image else None,
        "authors_ar": [author for author in authors if author],
        "raw_answer_value": answer_raw,
    }

    record = QuestionRecord(
        chamber_code="representants",
        question_type=question_type,
        official_number=number,
        subject_ar=subject,
        body_ar=body_ar,
        # Detail pages observed in fixtures do not publish the asked date.
        asked_date=None,
        answer_date=answer_date,
        answer_text_ar=None,
        status="unanswered" if is_unanswered(answer_raw) else ("answered" if answer_date else "unknown"),
        ministry=clean_text(ministry),
        context=context,
        source_url=fixture.url,
        source_fetched_at=fixture.fetched_at,
        raw_sha256=fixture.sha256,
        entity_ref=fixture.slug,
        extraction_quality="high" if number and subject and body_ar else "medium",
        needs_review=not bool(number and subject and body_ar),
    )

    assertions = [
        assertion(fixture, "questions", fixture.slug, field, value)
        for field, value in {
            "official_number": number,
            "subject_ar": subject,
            "body_ar": body_ar,
            "asked_date": None,
            "answer_date": answer_date,
            "answer_text_ar": None,
            "status": record.status,
            "ministry": record.ministry,
            "raw_answer_value": answer_raw,
        }.items()
        if value is not None
    ]
    return ParseResult(questions=(record,), assertions=tuple(assertions))


def parse_gazette_issue(fixture: LoadedFixture) -> ParseResult:
    soup = make_soup(fixture)
    heading = node_text(soup.select_one("h1.section-title"))
    issue_match = re.search(r"(\d+)", heading or "")
    issue_number = int(issue_match[1]) if issue_match else None
    if issue_number is None:
        return ParseResult(warnings=(f"{fixture.slug}: gazette issue number not found",))

    block = soup.select_one(".q-b1-1")
    time_node = block.find("time", datetime=True) if block else None
    published_date = parse_date(time_node.get("datetime")) if time_node else None

    index_text = None
    if block:
        for div in block.find_all("div", recursive=False):
            text = node_text(div, preserve_lines=True) or ""
            if "الفهرس" in text:
                index_text = text_after_label(text, "الفهرس")
                break

    link = soup.select_one(".dp-sectionn a[href]")
    document_url = absolute_url(fixture, link.get("href") if link else None)
    filename = clean_text(node_text(link)) if link else None
    if filename and "(" in filename:
        filename = filename.split("(", 1)[0].strip()

    document = None
    if document_url:
        document = ExtractedDocument(
            document_type="gazette_pdf",
            source_url=document_url,
            original_filename=filename or urlparse(document_url).path.rsplit("/", 1)[-1],
            source_fetched_at=fixture.fetched_at,
            raw_sha256=fixture.sha256,
            mime_type="application/pdf",
        )

    record = GazetteRecord(
        chamber_code="representants",
        issue_number=issue_number,
        published_date=published_date,
        index_text_ar=index_text,
        document=document,
        source_url=fixture.url,
        source_fetched_at=fixture.fetched_at,
        raw_sha256=fixture.sha256,
        entity_ref=fixture.slug,
        extraction_quality="high" if published_date and index_text and document else "medium",
        needs_review=not bool(published_date and index_text and document),
    )
    assertions = [
        assertion(fixture, "gazette_issues", fixture.slug, field, value)
        for field, value in {
            "issue_number": issue_number,
            "published_date": published_date,
            "index_text_ar": index_text,
            "pdf_url": document_url,
        }.items()
        if value is not None
    ]
    return ParseResult(gazettes=(record,), assertions=tuple(assertions))
