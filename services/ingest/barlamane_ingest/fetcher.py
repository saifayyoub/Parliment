"""Sequential polite fetcher. Tests never call this module."""

from __future__ import annotations

import time
import urllib.parse
import urllib.request
from dataclasses import dataclass

from .config import DISALLOWED_PATH_PREFIXES, SOURCES, SourceConfig


class FetchRefused(ValueError):
    pass


@dataclass(frozen=True)
class Fetched:
    url: str
    body: bytes
    content_type: str
    http_status: int


class PoliteFetcher:
    def __init__(self) -> None:
        self._last_fetch: dict[str, float] = {}

    def fetch(self, url: str, source_code: str) -> Fetched:
        source = SOURCES.get(source_code)
        if source is None:
            raise FetchRefused(f"unknown source: {source_code}")
        self.authorize(url, source)

        elapsed = time.monotonic() - self._last_fetch.get(source_code, 0.0)
        wait = source.crawl_delay_seconds - elapsed
        if wait > 0:
            time.sleep(wait)
        self._last_fetch[source_code] = time.monotonic()

        request = urllib.request.Request(
            url,
            headers={
                "User-Agent": source.user_agent,
                "Accept": "text/html,application/pdf;q=0.9,*/*;q=0.5",
                "Accept-Language": "ar,fr;q=0.8,en;q=0.5",
            },
        )
        with urllib.request.urlopen(request, timeout=120) as response:
            return Fetched(
                url=url,
                body=response.read(),
                content_type=response.headers.get("Content-Type", ""),
                http_status=response.status,
            )

    @staticmethod
    def authorize(url: str, source: SourceConfig) -> None:
        parsed = urllib.parse.urlparse(url)
        if parsed.scheme not in {"http", "https"}:
            raise FetchRefused(f"unsupported scheme: {parsed.scheme}")
        if parsed.netloc != urllib.parse.urlparse(source.base_url).netloc:
            raise FetchRefused(f"host outside approved source: {parsed.netloc}")
        path = parsed.path
        if any(path.startswith(prefix) or path.startswith(prefix.rstrip("/")) for prefix in DISALLOWED_PATH_PREFIXES):
            raise FetchRefused(f"disallowed path: {path}")
