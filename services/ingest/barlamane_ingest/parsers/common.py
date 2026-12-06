"""Shared BeautifulSoup helpers."""

from __future__ import annotations

import re
from urllib.parse import urljoin

from bs4 import BeautifulSoup, Tag

from ..models import LoadedFixture, SourceAssertion
from ..normalize import clean_text


def make_soup(fixture: LoadedFixture) -> BeautifulSoup:
    return BeautifulSoup(fixture.text, "lxml")


def absolute_url(fixture: LoadedFixture, href: str | None) -> str | None:
    """Resolve an observed href only; never build a URL from an ID or filename."""
    if not href:
        return None
    return urljoin(fixture.url, href.strip())


def node_text(node: Tag | None, *, preserve_lines: bool = False) -> str | None:
    if node is None:
        return None
    separator = "\n" if preserve_lines else " "
    return clean_text(node.get_text(separator), preserve_lines=preserve_lines)


def field_table(soup: BeautifulSoup) -> dict[str, Tag]:
    fields: dict[str, Tag] = {}
    for row in soup.select("table.views-table tr"):
        cells = row.find_all("td", recursive=False)
        if len(cells) < 2:
            continue
        label = clean_text(cells[0].get_text(" "))
        if label and label not in fields:
            fields[label] = cells[1]
    return fields


def field_text(fields: dict[str, Tag], *labels: str) -> str | None:
    for label in labels:
        cell = fields.get(label)
        if cell is None:
            continue
        text = node_text(cell, preserve_lines=True)
        if text:
            return text
    return None


def text_after_label(text: str | None, label: str) -> str | None:
    if not text:
        return None
    cleaned = clean_text(text, preserve_lines=True)
    if not cleaned:
        return None
    match = re.search(re.escape(label), cleaned)
    if not match:
        return None
    return clean_text(cleaned[match.end() :].lstrip(": \n"), preserve_lines=True)


_BILL_NUMBER = re.compile(r"رقم\s+([0-9]+(?:\.[0-9]+)*)")


def bill_number_ar(value: str | None) -> str | None:
    """Return the observed bill number phrase, never a reconstructed number."""
    text = clean_text(value)
    if not text:
        return None
    match = _BILL_NUMBER.search(text)
    return match[1] if match else None


def is_pdf_url(value: str | None) -> bool:
    return bool(value and value.lower().split("?", 1)[0].endswith(".pdf"))


def assertion(
    fixture: LoadedFixture,
    entity_table: str,
    entity_ref: str,
    field: str,
    value: object,
    *,
    confidence: str = "html",
) -> SourceAssertion:
    return SourceAssertion(
        entity_table=entity_table,
        entity_ref=entity_ref,
        field=field,
        value=value,
        source_url=fixture.url,
        raw_sha256=fixture.sha256,
        fetched_at=fixture.fetched_at,
        confidence=confidence,
    )
