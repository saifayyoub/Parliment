"""Conservative text/date normalization. Never guesses a value it cannot verify."""

from __future__ import annotations

import re
from datetime import date

_ARABIC_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
_PERSIAN_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789")

_MONTHS = {
    "يناير": 1,
    "يناير/": 1,
    "فبراير": 2,
    "مارس": 3,
    "أبريل": 4,
    "ابريل": 4,
    "ماي": 5,
    "يونيو": 6,
    "يوليو": 7,
    "غشت": 8,
    "أغسطس": 8,
    "شتنبر": 9,
    "سبتمبر": 9,
    "أكتوبر": 10,
    "اكتوبر": 10,
    "نونبر": 11,
    "نوفمبر": 11,
    "دجنبر": 12,
    "ديسمبر": 12,
    "janvier": 1,
    "février": 2,
    "fevrier": 2,
    "mars": 3,
    "avril": 4,
    "mai": 5,
    "juin": 6,
    "juillet": 7,
    "août": 8,
    "aout": 8,
    "septembre": 9,
    "octobre": 10,
    "novembre": 11,
    "décembre": 12,
    "decembre": 12,
}

UNANSWERED_PHRASES = {"لم يجب عنه بعد", "لمجب عنه بعد", "لم يجب عليه بعد"}


def normalize_digits(value: str) -> str:
    return value.translate(_ARABIC_DIGITS).translate(_PERSIAN_DIGITS)


def clean_text(value: str | None, *, preserve_lines: bool = False) -> str | None:
    if value is None:
        return None
    text = normalize_digits(value).replace("\u00a0", " ").replace("\u200e", "").replace("\u200f", "")
    if preserve_lines:
        lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
        return "\n".join(line for line in lines if line).strip() or None
    return re.sub(r"\s+", " ", text).strip() or None


def optional_int(value: str | None) -> int | None:
    text = clean_text(value)
    if not text:
        return None
    digits = re.sub(r"\D", "", text)
    return int(digits) if digits else None


def normalize_unanswered(value: str | None) -> str | None:
    text = clean_text(value)
    if text is None:
        return None
    return None if text in UNANSWERED_PHRASES else text


def is_unanswered(value: str | None) -> bool:
    text = clean_text(value)
    return text in UNANSWERED_PHRASES


def parse_date(value: str | None) -> str | None:
    """Return ISO date only for confidently parseable Gregorian values.

    Hijri-only labels stay NULL. The raw phrase is preserved elsewhere as an assertion.
    """
    text = clean_text(value)
    if not text:
        return None

    iso = re.search(r"(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)", text)
    if iso:
        return _valid_date(int(iso[1]), int(iso[2]), int(iso[3]))

    numeric = re.search(r"(?<!\d)(\d{1,2})/(\d{1,2})/(\d{4})(?!\d)", text)
    if numeric:
        return _valid_date(int(numeric[3]), int(numeric[2]), int(numeric[1]))

    arabic = re.search(r"(?<!\d)(\d{1,2})\s+([^\s\d]+)\s+(\d{4})(?!\d)", text)
    if arabic:
        month = _MONTHS.get(arabic[2].strip("."))
        if month:
            return _valid_date(int(arabic[3]), month, int(arabic[1]))

    return None


def _valid_date(year: int, month: int, day: int) -> str | None:
    try:
        return date(year, month, day).isoformat()
    except ValueError:
        return None
