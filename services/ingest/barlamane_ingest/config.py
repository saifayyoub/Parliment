"""Static source policy. No secrets or live endpoints are configured here."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

# Kept distinct from the Phase 0 research UA: this is product ingest, still reference use.
USER_AGENT = "BarlamaneHub-Ingest/0.1 (educational source ingestion; reference use)"

DEFAULT_FIXTURE_ROOT = Path(__file__).resolve().parents[1] / "tests" / "fixtures"

DISALLOWED_PATH_PREFIXES = (
    "/search/",
    "/search",
    "/admin/",
    "/admin",
    "/user/",
    "/includes/",
    "/misc/",
    "/modules/",
    "/profiles/",
    "/scripts/",
    "/themes/",
)


@dataclass(frozen=True)
class SourceConfig:
    code: str
    base_url: str
    crawl_delay_seconds: float
    user_agent: str = USER_AGENT


SOURCES: dict[str, SourceConfig] = {
    "representants": SourceConfig(
        code="representants",
        base_url="https://www.chambredesrepresentants.ma",
        crawl_delay_seconds=1.5,
    ),
    "conseillers": SourceConfig(
        code="conseillers",
        base_url="https://www.chambredesconseillers.ma",
        crawl_delay_seconds=10.5,
    ),
}

CHAMBER_NAMES = {
    "representants": {"ar": "مجلس النواب", "fr": "Chambre des représentants"},
    "conseillers": {"ar": "مجلس المستشارين", "fr": "Chambre des conseillers"},
}
