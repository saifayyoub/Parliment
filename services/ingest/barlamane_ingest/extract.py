"""PDF extraction with explicit quality flags. No OCR or guessed values in this phase."""

from __future__ import annotations

import re
from io import BytesIO

from .models import LoadedFixture, PdfExtraction


def extract_pdf_text(fixture: LoadedFixture, *, include_text: bool = False) -> PdfExtraction:
    try:
        from pypdf import PdfReader
    except ImportError as exc:  # pragma: no cover - dependency is declared in pyproject.toml
        raise RuntimeError("pypdf is required for PDF extraction") from exc

    reader = PdfReader(BytesIO(fixture.body))
    text = "\n".join((page.extract_text() or "") for page in reader.pages)
    warnings: list[str] = []

    if not text.strip():
        warnings.append("no extractable text; OCR fallback required")
        quality = "unverified"
    else:
        quality = "low"
        if re.search(r"\d+\s*محضر|محضر\s*\d+", text):
            warnings.append("reversed/garbled Arabic heading detected; manual review required")

    return PdfExtraction(
        raw_sha256=fixture.sha256,
        page_count=len(reader.pages),
        text_length=len(text.strip()),
        extraction_quality=quality,
        ocr_applied=False,
        needs_review=True,
        warnings=tuple(warnings),
        text_ar=text.strip() if include_text else None,
    )
