"""Opt-in live, polite capture. The default fixture path is unchanged.

The live path is deliberately conservative:

- URLs come only from observed fixture sidecars or observed ``href`` values;
- robots.txt is fetched per approved host and must be readable (fail closed);
- requests to one host are strictly sequential and never faster than both the robots
  directive and the configured per-host delay;
- responses are stored verbatim with provenance sidecars so the existing fixture pipeline,
  parsers and writers can process them without special cases.
"""

from __future__ import annotations

import hashlib
import json
import time
import urllib.parse
import urllib.request
import urllib.robotparser
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Iterable

from bs4 import BeautifulSoup

from .config import DISALLOWED_PATH_PREFIXES, SOURCES, USER_AGENT, SourceConfig

ROBOTS_UA = USER_AGENT.split()[0]
MAX_RESPONSE_BYTES = 20 * 1024 * 1024
REQUEST_TIMEOUT_SECONDS = 60
ALLOWED_CONTENT_TYPES = {"text/html": ".html", "application/pdf": ".pdf"}


class LiveCaptureError(ValueError):
    """Base class for live-path policy or response errors."""


class FetchRefused(LiveCaptureError):
    """The URL is outside the approved, robots-allowed crawl surface."""


class RobotsUnavailable(LiveCaptureError):
    """Robots could not be read; the live path fails closed."""


@dataclass(frozen=True)
class Seed:
    source: str
    url: str
    page_type: str
    slug: str


@dataclass(frozen=True)
class LiveResponse:
    url: str
    status: int
    body: bytes
    content_type: str
    sha256: str
    etag: str | None
    last_modified: str | None


@dataclass
class LiveRunResult:
    paths: list[Path] = field(default_factory=list)
    fetched: int = 0
    cached: int = 0
    unchanged: int = 0
    errors: list[str] = field(default_factory=list)


def _status(response: Any) -> int:
    status = getattr(response, "status", None)
    if status is None:
        status = response.getcode()
    return int(status)


def _header(response: Any, name: str) -> str | None:
    headers = getattr(response, "headers", None)
    if headers is None:
        return None
    value = headers.get(name)
    return str(value) if value else None


def authorize(url: str, source_code: str) -> SourceConfig:
    """Apply the static host/path policy before any request is made."""
    source = SOURCES.get(source_code)
    if source is None:
        raise FetchRefused(f"unknown source: {source_code}")
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        raise FetchRefused(f"unsupported scheme: {parsed.scheme}")
    if parsed.netloc.lower() != urllib.parse.urlparse(source.base_url).netloc.lower():
        raise FetchRefused(f"host outside approved source: {parsed.netloc}")
    path = parsed.path
    if any(
        path == prefix.rstrip("/") or path.startswith(prefix)
        for prefix in DISALLOWED_PATH_PREFIXES
    ):
        raise FetchRefused(f"disallowed path: {path}")
    return source


class RobotsPolicy:
    """Robots rules for one approved host, fetched once per run."""

    def __init__(self, source: SourceConfig, *, opener: Any | None = None) -> None:
        self.source = source
        self._opener = opener or urllib.request.urlopen
        self._parser: urllib.robotparser.RobotFileParser | None = None
        self.delay = source.crawl_delay_seconds

    def load(self) -> None:
        if self._parser is not None:
            return
        robots_url = urllib.parse.urljoin(self.source.base_url, "/robots.txt")
        request = urllib.request.Request(
            robots_url,
            headers={"User-Agent": USER_AGENT, "Accept": "text/plain,*/*;q=0.5"},
        )
        with self._opener(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            if _status(response) != 200:
                raise RobotsUnavailable(f"robots.txt returned HTTP {_status(response)}")
            body = response.read(MAX_RESPONSE_BYTES + 1)
        if len(body) > MAX_RESPONSE_BYTES:
            raise RobotsUnavailable("robots.txt is too large")

        parser = urllib.robotparser.RobotFileParser()
        parser.parse(body.decode("utf-8", errors="replace").splitlines())
        robots_delay = parser.crawl_delay(ROBOTS_UA) or 0.0
        rate = parser.request_rate(ROBOTS_UA)
        if rate is not None:
            robots_delay = max(robots_delay, float(rate.delay or 0))
        self.delay = max(self.source.crawl_delay_seconds, robots_delay)
        self._parser = parser

    def allows(self, url: str) -> bool:
        self.load()
        assert self._parser is not None
        return self._parser.can_fetch(ROBOTS_UA, url)


class LiveFetcher:
    """Sequential fetcher with injected opener/clock for offline tests."""

    def __init__(
        self,
        *,
        opener: Any | None = None,
        sleep: Callable[[float], None] | None = None,
        clock: Callable[[], float] | None = None,
    ) -> None:
        self._opener = opener or urllib.request.urlopen
        self._sleep = sleep or time.sleep
        self._clock = clock or time.monotonic
        self._last: dict[str, float] = {}
        self._policies: dict[str, RobotsPolicy] = {}

    def policy(self, source_code: str) -> RobotsPolicy:
        source = authorize(self._source_base(source_code), source_code)
        policy = self._policies.get(source_code)
        if policy is None:
            policy = RobotsPolicy(source, opener=self._opener)
            self._policies[source_code] = policy
        policy.load()
        self._last.setdefault(source_code, self._clock())
        return policy

    @staticmethod
    def _source_base(source_code: str) -> str:
        source = SOURCES.get(source_code)
        if source is None:
            raise FetchRefused(f"unknown source: {source_code}")
        return source.base_url

    def _wait(self, source_code: str, delay: float) -> None:
        elapsed = self._clock() - self._last.get(source_code, 0.0)
        wait = delay - elapsed
        if wait > 0:
            self._sleep(wait)
        self._last[source_code] = self._clock()

    def fetch(
        self,
        url: str,
        source_code: str,
        *,
        headers: dict[str, str] | None = None,
    ) -> LiveResponse:
        source = authorize(url, source_code)
        policy = self.policy(source_code)
        if not policy.allows(url):
            raise FetchRefused(f"robots disallows: {url}")

        self._wait(source_code, policy.delay)
        request_headers = {
            "User-Agent": source.user_agent,
            "Accept": "text/html,application/pdf;q=0.9,*/*;q=0.5",
            "Accept-Language": "ar,fr;q=0.8,en;q=0.5",
        }
        request_headers.update(headers or {})
        request = urllib.request.Request(url, headers=request_headers, method="GET")

        with self._opener(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            status = _status(response)
            final_url = response.geturl() or url
            if status == 304:
                return LiveResponse(
                    url=final_url,
                    status=304,
                    body=b"",
                    content_type="",
                    sha256="",
                    etag=_header(response, "ETag"),
                    last_modified=_header(response, "Last-Modified"),
                )
            declared_length = _header(response, "Content-Length")
            if declared_length and declared_length.isdigit() and int(declared_length) > MAX_RESPONSE_BYTES:
                raise LiveCaptureError(f"response too large: {declared_length} bytes")
            body = response.read(MAX_RESPONSE_BYTES + 1)
            content_type = (_header(response, "Content-Type") or "").split(";", 1)[0].strip().lower()
            etag = _header(response, "ETag")
            last_modified = _header(response, "Last-Modified")

        # urlopen follows redirects, so the final URL must pass the same policy.
        authorize(final_url, source_code)
        if not policy.allows(final_url):
            raise FetchRefused(f"robots disallows redirect target: {final_url}")
        if status != 200:
            raise LiveCaptureError(f"unexpected HTTP status {status}: {final_url}")
        if len(body) > MAX_RESPONSE_BYTES:
            raise LiveCaptureError("response body exceeds the size cap")
        if content_type not in ALLOWED_CONTENT_TYPES:
            raise LiveCaptureError(f"unsupported content type: {content_type or 'none'}")

        return LiveResponse(
            url=final_url,
            status=status,
            body=body,
            content_type=content_type,
            sha256=hashlib.sha256(body).hexdigest(),
            etag=etag,
            last_modified=last_modified,
        )


class LiveCache:
    """Verbatim responses plus provenance sidecars, keyed by the observed URL."""

    def __init__(self, root: Path) -> None:
        root = root.expanduser().resolve()
        repo_root = Path(__file__).resolve().parents[3]
        try:
            root.relative_to(repo_root)
        except ValueError:
            pass
        else:
            raise ValueError("live cache must be outside the repository")
        self.root = root

    def path_for(self, url: str, content_type: str) -> Path:
        digest = hashlib.sha256(url.encode("utf-8")).hexdigest()[:24]
        suffix = ALLOWED_CONTENT_TYPES.get(content_type, ".bin")
        return self.root / "live" / f"{digest}{suffix}"

    @staticmethod
    def meta_path(path: Path) -> Path:
        return path.with_name(path.name + ".meta.json")

    @staticmethod
    def read_meta(path: Path) -> dict[str, Any] | None:
        meta_path = LiveCache.meta_path(path)
        if not path.is_file() or not meta_path.is_file():
            return None
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None
        if not isinstance(meta, dict) or meta.get("http_status") != 200:
            return None
        return meta

    def write(
        self,
        path: Path,
        seed: Seed,
        response: LiveResponse,
        *,
        page_type: str,
        fetched_at: str,
        last_checked_at: str | None = None,
        body: bytes | None = None,
        content_type: str | None = None,
    ) -> None:
        payload = body if body is not None else response.body
        meta: dict[str, Any] = {
            "source": seed.source,
            "page_type": page_type,
            "slug": seed.slug,
            "url": response.url,
            "fetched_at": fetched_at,
            "sha256": hashlib.sha256(payload).hexdigest(),
            "bytes": len(payload),
            "content_type": content_type or response.content_type or "text/html; charset=utf-8",
            "http_status": 200,
            "etag": response.etag,
            "last_modified": response.last_modified,
            "last_checked_at": last_checked_at,
        }
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(payload)
        self.meta_path(path).write_text(
            json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )


SEED_SOURCE_ORDER = {"representants": 0, "conseillers": 1}
SEED_PAGE_ORDER = {
    "sitting_item": 0,
    "oral_question_item": 1,
    "written_question_item": 2,
    "gazette_issue": 3,
    "sittings_listing": 4,
    "pdf": 5,
}


def observed_seeds(
    fixture_root: Path,
    *,
    sources: Iterable[str] | None = None,
) -> list[Seed]:
    """Seeds are URLs already observed in verified fixture sidecars."""
    allowed = set(sources) if sources is not None else set(SOURCES)
    seeds: dict[tuple[str, str], Seed] = {}
    for meta_path in sorted(fixture_root.glob("*/*/*.meta.json")):
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        source = meta.get("source")
        url = meta.get("url")
        if source not in allowed or not isinstance(url, str) or not url:
            continue
        key = (source, url)
        if key in seeds:
            continue
        try:
            authorize(url, source)
        except FetchRefused:
            continue
        page_type = str(meta.get("page_type") or "other")
        seeds[key] = Seed(
            source=source,
            url=url,
            page_type=page_type,
            slug=str(meta.get("slug") or f"url-{hashlib.sha256(url.encode()).hexdigest()[:12]}"),
        )
    # Cheap, high-value item pages first: a small max-pages budget should not be spent
    # entirely on the 10.5 s-per-request second chamber.
    return sorted(
        seeds.values(),
        key=lambda seed: (
            SEED_SOURCE_ORDER.get(seed.source, 99),
            SEED_PAGE_ORDER.get(seed.page_type, 99),
            seed.slug,
        ),
    )


def classify_html(body: bytes, url: str) -> str:
    """Identify known page shapes from markup; unknown pages stay unparsed."""
    soup = BeautifulSoup(body.decode("utf-8", errors="replace"), "html.parser")
    text = soup.get_text(" ")
    path = urllib.parse.urlparse(url).path
    if soup.select_one("#quicktabs-tabpage-jalassat_tabs-0"):
        return "sittings_listing"
    if soup.select_one("h1.section-title") and "الفهرس" in text:
        return "gazette_issue"
    if soup.select_one("h1.section-title") and soup.select_one("table.views-table"):
        return "sitting_item"
    if soup.select_one(".q-b1-1") and "رقم السؤال" in text:
        if "الكتابية" in path:
            return "written_question_item"
        if "الشفوية" in path:
            return "oral_question_item"
        return "question_item"
    if soup.select_one(".q-block3"):
        return "sittings_listing"
    if soup.select_one(".j-item"):
        return "gazette_listing"
    return "other"


def discover_links(body: bytes, url: str, source_code: str, fetcher: LiveFetcher) -> list[Seed]:
    """Queue only observed, policy-approved links from a fetched HTML page."""
    soup = BeautifulSoup(body.decode("utf-8", errors="replace"), "html.parser")
    discovered: dict[tuple[str, str], Seed] = {}
    for anchor in soup.find_all("a", href=True):
        href = str(anchor["href"]).strip()
        if not href or href.startswith("#"):
            continue
        if href.lower().startswith(("mailto:", "javascript:", "tel:", "data:")):
            continue
        link = urllib.parse.urldefrag(urllib.parse.urljoin(url, href))[0]
        try:
            authorize(link, source_code)
        except FetchRefused:
            continue
        if not fetcher.policy(source_code).allows(link):
            continue
        discovered[(source_code, link)] = Seed(
            source=source_code,
            url=link,
            page_type="discovered",
            slug=f"url-{hashlib.sha256(link.encode()).hexdigest()[:12]}",
        )
    return list(discovered.values())


class LiveCrawler:
    """Bounded, sequential crawl over observed seeds."""

    def __init__(
        self,
        cache_root: Path,
        *,
        fetcher: LiveFetcher | None = None,
        max_pages: int = 20,
        follow_links: bool = False,
        force: bool = False,
    ) -> None:
        if max_pages < 1:
            raise ValueError("max_pages must be at least 1")
        self.cache = LiveCache(cache_root)
        self.fetcher = fetcher or LiveFetcher()
        self.max_pages = max_pages
        self.follow_links = follow_links
        self.force = force

    def run(self, seeds: Iterable[Seed]) -> LiveRunResult:
        result = LiveRunResult()
        frontier: deque[Seed] = deque(seeds)
        queued = {(seed.source, seed.url) for seed in frontier}
        visited: set[tuple[str, str]] = set()

        while frontier and len(visited) < self.max_pages:
            seed = frontier.popleft()
            key = (seed.source, seed.url)
            if key in visited:
                continue
            visited.add(key)

            try:
                path, content_type, body = self._capture(seed, result)
            except LiveCaptureError as exc:
                result.errors.append(f"{seed.url}: {exc}")
                continue

            result.paths.append(path)
            if self.follow_links and content_type == "text/html":
                for link in discover_links(body, seed.url, seed.source, self.fetcher):
                    link_key = (link.source, link.url)
                    if link_key in visited or link_key in queued:
                        continue
                    queued.add(link_key)
                    frontier.append(link)

        return result

    def _capture(self, seed: Seed, result: LiveRunResult) -> tuple[Path, str, bytes]:
        initial_content_type = (
            "application/pdf" if seed.page_type == "pdf" else "text/html"
        )
        path = self.cache.path_for(seed.url, initial_content_type)
        meta = None if self.force else self.cache.read_meta(path)
        conditional: dict[str, str] = {}
        if meta:
            if meta.get("url") != seed.url or meta.get("source") != seed.source:
                meta = None
            else:
                result.cached += 1
                if meta.get("etag"):
                    conditional["If-None-Match"] = str(meta["etag"])
                if meta.get("last_modified"):
                    conditional["If-Modified-Since"] = str(meta["last_modified"])

        response = self.fetcher.fetch(seed.url, seed.source, headers=conditional)
        checked_at = datetime.now(timezone.utc).isoformat()

        if response.status == 304:
            if meta is None or not path.is_file():
                raise LiveCaptureError("server returned 304 without a usable cache entry")
            self.cache.write(
                path,
                seed,
                response,
                page_type=str(meta.get("page_type") or seed.page_type),
                fetched_at=str(meta["fetched_at"]),
                last_checked_at=checked_at,
                body=path.read_bytes(),
                content_type=str(meta.get("content_type") or ""),
            )
            result.unchanged += 1
            return path, str(meta.get("content_type", "")).split(";", 1)[0], path.read_bytes()

        content_type = response.content_type
        page_type = (
            "pdf"
            if content_type == "application/pdf"
            else (seed.page_type if seed.page_type != "discovered" else classify_html(response.body, response.url))
        )
        if path.suffix != ALLOWED_CONTENT_TYPES.get(content_type, ".bin"):
            path = self.cache.path_for(seed.url, content_type)

        if meta and meta.get("sha256") == response.sha256:
            self.cache.write(
                path,
                seed,
                response,
                page_type=page_type,
                fetched_at=str(meta["fetched_at"]),
                last_checked_at=checked_at,
                body=response.body,
            )
            result.unchanged += 1
        else:
            self.cache.write(
                path,
                seed,
                response,
                page_type=page_type,
                fetched_at=checked_at,
                last_checked_at=checked_at,
            )
            result.fetched += 1
        return path, content_type, response.body
