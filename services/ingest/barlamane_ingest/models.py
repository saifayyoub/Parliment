"""Normalized records. Field names follow apps/web/src/db/schema.ts."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any


@dataclass(frozen=True)
class LoadedFixture:
    source: str
    page_type: str
    slug: str
    path: Any  # pathlib.Path; Any keeps the report JSON serializer simple.
    meta_path: Any
    url: str
    fetched_at: str
    sha256: str
    bytes: int
    content_type: str
    http_status: int
    body: bytes

    @property
    def text(self) -> str:
        return self.body.decode("utf-8", errors="replace")


@dataclass(frozen=True)
class RawArtifact:
    source: str
    source_url: str
    sha256: str
    bytes: int
    content_type: str
    fetched_at: str
    http_status: int
    storage_uri: str | None = None


@dataclass(frozen=True)
class ExtractedDocument:
    document_type: str
    source_url: str
    original_filename: str | None
    source_fetched_at: str
    raw_sha256: str
    mime_type: str | None = None
    published_date: str | None = None
    text_ar: str | None = None
    ocr_applied: bool = False
    extraction_quality: str = "unverified"
    needs_review: bool = True
    is_authoritative: bool = True


@dataclass(frozen=True)
class SourceAssertion:
    entity_table: str
    entity_ref: str
    field: str
    value: Any
    source_url: str
    raw_sha256: str
    fetched_at: str
    confidence: str


@dataclass(frozen=True)
class SittingRecord:
    chamber_code: str
    kind: str
    source_url: str
    source_fetched_at: str
    raw_sha256: str
    entity_ref: str = ""
    official_number: int | None = None
    official_label_ar: str | None = None
    sitting_date: str | None = None
    title_ar: str | None = None
    agenda_text_ar: str | None = None
    presiding_officer: str | None = None
    secretary: str | None = None
    sub_type: str | None = None
    context: dict[str, str | None] = field(default_factory=dict)
    extraction_quality: str = "medium"
    ocr_applied: bool = False
    needs_review: bool = True
    documents: list[ExtractedDocument] = field(default_factory=list)


@dataclass(frozen=True)
class QuestionRecord:
    chamber_code: str
    question_type: str
    source_url: str
    source_fetched_at: str
    raw_sha256: str
    entity_ref: str = ""
    official_number: int | None = None
    subject_ar: str | None = None
    body_ar: str | None = None
    asked_date: str | None = None
    answer_date: str | None = None
    answer_text_ar: str | None = None
    status: str = "unknown"
    ministry: str | None = None
    context: dict[str, str | None] = field(default_factory=dict)
    extraction_quality: str = "high"
    needs_review: bool = False


@dataclass(frozen=True)
class GazetteRecord:
    chamber_code: str
    issue_number: int
    source_url: str
    source_fetched_at: str
    raw_sha256: str
    entity_ref: str = ""
    published_date: str | None = None
    index_text_ar: str | None = None
    extraction_quality: str = "high"
    needs_review: bool = False
    document: ExtractedDocument | None = None


@dataclass(frozen=True)
class BillRecord:
    chamber_code: str
    source_url: str
    source_fetched_at: str
    raw_sha256: str
    entity_ref: str = ""
    bill_number_ar: str | None = None
    title_ar: str | None = None
    title_fr: str | None = None
    origin: str | None = None
    stage_label_ar: str | None = None
    context: dict[str, str | None] = field(default_factory=dict)
    extraction_quality: str = "medium"
    needs_review: bool = True
    documents: list[ExtractedDocument] = field(default_factory=list)


@dataclass(frozen=True)
class ReportRecord:
    chamber_code: str
    report_kind: str
    source_url: str
    source_fetched_at: str
    raw_sha256: str
    entity_ref: str = ""
    title_ar: str | None = None
    title_fr: str | None = None
    section_label_ar: str | None = None
    committee_name_ar: str | None = None
    published_date: str | None = None
    bill_number_ar: str | None = None
    context: dict[str, str | None] = field(default_factory=dict)
    extraction_quality: str = "medium"
    needs_review: bool = True
    document: ExtractedDocument | None = None


@dataclass(frozen=True)
class PdfExtraction:
    raw_sha256: str
    page_count: int
    text_length: int
    extraction_quality: str
    ocr_applied: bool
    needs_review: bool
    warnings: tuple[str, ...]
    text_ar: str | None = None


@dataclass(frozen=True)
class ParseResult:
    sittings: tuple[SittingRecord, ...] = ()
    questions: tuple[QuestionRecord, ...] = ()
    gazettes: tuple[GazetteRecord, ...] = ()
    bills: tuple[BillRecord, ...] = ()
    reports: tuple[ReportRecord, ...] = ()
    documents: tuple[ExtractedDocument, ...] = ()
    assertions: tuple[SourceAssertion, ...] = ()
    warnings: tuple[str, ...] = ()


@dataclass
class IngestReport:
    mode: str
    generated_at: str
    fixture_root: str
    raw_artifacts: list[RawArtifact] = field(default_factory=list)
    sittings: list[SittingRecord] = field(default_factory=list)
    questions: list[QuestionRecord] = field(default_factory=list)
    gazettes: list[GazetteRecord] = field(default_factory=list)
    bills: list[BillRecord] = field(default_factory=list)
    reports: list[ReportRecord] = field(default_factory=list)
    documents: list[ExtractedDocument] = field(default_factory=list)
    assertions: list[SourceAssertion] = field(default_factory=list)
    pdf_extractions: list[PdfExtraction] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

    def as_dict(self) -> dict[str, Any]:
        return asdict(self)
