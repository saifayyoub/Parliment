"""Offline tests for the opt-in live path. No test makes a network request."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from barlamane_ingest.config import DEFAULT_FIXTURE_ROOT
from barlamane_ingest.fixtures import load_fixture
from barlamane_ingest.live import (
    FetchRefused,
    LiveCache,
    LiveCaptureError,
    LiveCrawler,
    LiveFetcher,
    RobotsUnavailable,
    Seed,
    observed_seeds,
)
from barlamane_ingest.pipeline import run_live_ingest

REPRESENTANTS = "https://www.chambredesrepresentants.ma"
CONSEILLERS = "https://www.chambredesconseillers.ma"
ROBOTS_ALLOW = "User-agent: *\nAllow: /\n".encode()


class FakeHeaders:
    def __init__(self, values: dict[str, str] | None = None) -> None:
        self._values = {key.lower(): value for key, value in (values or {}).items()}

    def get(self, name: str) -> str | None:
        return self._values.get(name.lower())


class FakeResponse:
    def __init__(
        self,
        body: bytes = b"",
        *,
        status: int = 200,
        url: str,
        headers: dict[str, str] | None = None,
    ) -> None:
        self._body = body
        self.status = status
        self._url = url
        self.headers = FakeHeaders(headers)

    def read(self, size: int = -1) -> bytes:
        return self._body if size < 0 else self._body[:size]

    def geturl(self) -> str:
        return self._url

    def getcode(self) -> int:
        return self.status

    def __enter__(self) -> "FakeResponse":
        return self

    def __exit__(self, *_: object) -> None:
        return None


def fake_opener(responses: dict[str, FakeResponse]):
    calls: list[tuple[str, dict[str, str]]] = []

    def opener(request, timeout=None):  # noqa: ANN001 - urllib-compatible callable
        url = request.full_url
        headers = {key.lower(): value for key, value in request.header_items()}
        calls.append((url, headers))
        if url not in responses:
            raise AssertionError(f"unexpected request: {url}")
        return responses[url]

    return opener, calls


def fake_fetcher(responses: dict[str, FakeResponse]):
    opener, calls = fake_opener(responses)
    fetcher = LiveFetcher(opener=opener, sleep=lambda _: None, clock=lambda: 1000.0)
    return fetcher, calls


def sitting_seed() -> tuple[Seed, bytes]:
    seeds = [
        seed
        for seed in observed_seeds(DEFAULT_FIXTURE_ROOT, sources={"representants"})
        if seed.page_type == "sitting_item"
    ]
    if not seeds:
        raise AssertionError("no observed sitting_item seed fixtures")
    meta_path = DEFAULT_FIXTURE_ROOT / "representants" / "sitting_item" / f"{seeds[0].slug}.html.meta.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    body_path = meta_path.with_name(meta_path.name.removesuffix(".meta.json"))
    return seeds[0], body_path.read_bytes()


class LivePolicyTests(unittest.TestCase):
    def test_robots_crawl_delay_is_honoured_and_user_agent_sent(self) -> None:
        page_url = f"{CONSEILLERS}/ar/الجلسات"
        robots = FakeResponse(
            b"User-agent: *\nCrawl-delay: 12\nAllow: /\n", url=f"{CONSEILLERS}/robots.txt"
        )
        page = FakeResponse(b"<html><body>x</body></html>", url=page_url, headers={"Content-Type": "text/html"})
        opener, calls = fake_opener({f"{CONSEILLERS}/robots.txt": robots, page_url: page})
        waits: list[float] = []
        fetcher = LiveFetcher(opener=opener, sleep=waits.append, clock=lambda: 0.0)

        response = fetcher.fetch(page_url, "conseillers")

        self.assertEqual(response.status, 200)
        self.assertEqual(waits[0], 12.0)  # stricter than the configured 10.5 s
        self.assertTrue(any("barlamanehub-ingest" in value.lower() for _, headers in calls for value in headers.values()))

    def test_robots_and_config_paths_are_refused_without_page_requests(self) -> None:
        private = f"{REPRESENTANTS}/ar/private"
        admin = f"{REPRESENTANTS}/admin/config"
        responses = {
            f"{REPRESENTANTS}/robots.txt": FakeResponse(
                b"User-agent: *\nAllow: /\nDisallow: /ar/private\n", url=f"{REPRESENTANTS}/robots.txt"
            )
        }
        fetcher, calls = fake_fetcher(responses)

        with self.assertRaises(FetchRefused):
            fetcher.fetch(private, "representants")
        with self.assertRaises(FetchRefused):
            fetcher.fetch(admin, "representants")

        self.assertEqual([url for url, _ in calls], [f"{REPRESENTANTS}/robots.txt"])

    def test_unreadable_robots_fails_closed(self) -> None:
        fetcher, _ = fake_fetcher(
            {f"{REPRESENTANTS}/robots.txt": FakeResponse(status=503, url=f"{REPRESENTANTS}/robots.txt")}
        )
        with self.assertRaises(RobotsUnavailable):
            fetcher.fetch(f"{REPRESENTANTS}/ar/الجلسات", "representants")

    def test_redirect_outside_approved_host_is_refused(self) -> None:
        page_url = f"{REPRESENTANTS}/ar/old-link"
        fetcher, _ = fake_fetcher(
            {
                f"{REPRESENTANTS}/robots.txt": FakeResponse(ROBOTS_ALLOW, url=f"{REPRESENTANTS}/robots.txt"),
                page_url: FakeResponse(
                    b"<html></html>", url="https://example.org/elsewhere", headers={"Content-Type": "text/html"}
                ),
            }
        )
        with self.assertRaises(FetchRefused):
            fetcher.fetch(page_url, "representants")

    def test_unsupported_content_type_is_rejected(self) -> None:
        page_url = f"{REPRESENTANTS}/ar/feed.json"
        fetcher, _ = fake_fetcher(
            {
                f"{REPRESENTANTS}/robots.txt": FakeResponse(ROBOTS_ALLOW, url=f"{REPRESENTANTS}/robots.txt"),
                page_url: FakeResponse(b"{}", url=page_url, headers={"Content-Type": "application/json"}),
            }
        )
        with self.assertRaises(LiveCaptureError):
            fetcher.fetch(page_url, "representants")

    def test_declared_oversize_response_is_rejected_before_read(self) -> None:
        page_url = f"{REPRESENTANTS}/ar/huge.pdf"
        fetcher, _ = fake_fetcher(
            {
                f"{REPRESENTANTS}/robots.txt": FakeResponse(ROBOTS_ALLOW, url=f"{REPRESENTANTS}/robots.txt"),
                page_url: FakeResponse(
                    b"",
                    url=page_url,
                    headers={"Content-Type": "application/pdf", "Content-Length": "999999999"},
                ),
            }
        )
        with self.assertRaises(LiveCaptureError):
            fetcher.fetch(page_url, "representants")


class LiveCaptureTests(unittest.TestCase):
    def test_cache_outside_repository_is_required(self) -> None:
        with self.assertRaises(ValueError):
            LiveCache(Path(__file__).resolve().parents[1])

    def test_seeds_prioritize_cheap_item_pages(self) -> None:
        seeds = observed_seeds(DEFAULT_FIXTURE_ROOT)
        self.assertTrue(seeds)
        self.assertEqual(seeds[0].source, "representants")
        self.assertEqual(seeds[0].page_type, "sitting_item")

    def test_live_capture_is_verifiable_and_parsable(self) -> None:
        seed, body = sitting_seed()
        fetcher, calls = fake_fetcher(
            {
                f"{REPRESENTANTS}/robots.txt": FakeResponse(ROBOTS_ALLOW, url=f"{REPRESENTANTS}/robots.txt"),
                seed.url: FakeResponse(body, url=seed.url, headers={"Content-Type": "text/html; charset=UTF-8"}),
            }
        )
        with tempfile.TemporaryDirectory() as tmp:
            crawler = LiveCrawler(Path(tmp), fetcher=fetcher, max_pages=1)
            result = crawler.run([seed])

            self.assertEqual(result.fetched, 1)
            self.assertEqual(len(result.errors), 0)
            self.assertEqual(len(result.paths), 1)
            captured = load_fixture(result.paths[0])
            self.assertEqual(captured.url, seed.url)
            self.assertEqual(captured.page_type, "sitting_item")
            self.assertEqual(captured.body, body)
            self.assertEqual(captured.source, "representants")
            meta = json.loads(LiveCache.meta_path(result.paths[0]).read_text(encoding="utf-8"))
            self.assertEqual(meta["http_status"], 200)
            self.assertTrue(meta["fetched_at"])

        self.assertEqual([url for url, _ in calls], [f"{REPRESENTANTS}/robots.txt", seed.url])

    def test_conditional_get_keeps_original_fetch_time(self) -> None:
        seed, body = sitting_seed()
        robots = lambda: FakeResponse(ROBOTS_ALLOW, url=f"{REPRESENTANTS}/robots.txt")  # noqa: E731
        first_fetcher, _ = fake_fetcher(
            {
                f"{REPRESENTANTS}/robots.txt": robots(),
                seed.url: FakeResponse(
                    body,
                    url=seed.url,
                    headers={"Content-Type": "text/html", "ETag": '"abc"'},
                ),
            }
        )
        with tempfile.TemporaryDirectory() as tmp:
            cache_root = Path(tmp)
            first = LiveCrawler(cache_root, fetcher=first_fetcher, max_pages=1).run([seed])
            self.assertEqual(first.fetched, 1)
            first_meta = json.loads(LiveCache.meta_path(first.paths[0]).read_text(encoding="utf-8"))

            def conditional_opener(request, timeout=None):  # noqa: ANN001
                headers = {key.lower(): value for key, value in request.header_items()}
                if request.full_url == f"{REPRESENTANTS}/robots.txt":
                    return robots()
                self.assertEqual(headers.get("if-none-match"), '"abc"')
                return FakeResponse(status=304, url=seed.url)

            second_fetcher = LiveFetcher(
                opener=conditional_opener, sleep=lambda _: None, clock=lambda: 2000.0
            )
            second = LiveCrawler(cache_root, fetcher=second_fetcher, max_pages=1).run([seed])
            self.assertEqual(second.fetched, 0)
            self.assertEqual(second.unchanged, 1)
            self.assertEqual(second.cached, 1)
            second_meta = json.loads(LiveCache.meta_path(first.paths[0]).read_text(encoding="utf-8"))
            self.assertEqual(second_meta["fetched_at"], first_meta["fetched_at"])
            self.assertTrue(second_meta["last_checked_at"])

    def test_follow_links_only_queues_allowed_observed_hrefs(self) -> None:
        seed_url = f"{REPRESENTANTS}/ar/index"
        allowed_url = f"{REPRESENTANTS}/ar/seance-pleiniere/new"
        disallowed_url = f"{REPRESENTANTS}/ar/private"
        body = (
            f'<html><body><a href="/ar/seance-pleiniere/new">sitting</a>'
            f'<a href="{disallowed_url}">private</a>'
            f'<a href="https://example.org/news">external</a>'
            f'<a href="mailto:x@example.org">mail</a></body></html>'
        ).encode()
        fetcher, calls = fake_fetcher(
            {
                f"{REPRESENTANTS}/robots.txt": FakeResponse(
                    b"User-agent: *\nAllow: /\nDisallow: /ar/private\n",
                    url=f"{REPRESENTANTS}/robots.txt",
                ),
                seed_url: FakeResponse(body, url=seed_url, headers={"Content-Type": "text/html"}),
                allowed_url: FakeResponse(
                    b"<html><body>next</body></html>",
                    url=allowed_url,
                    headers={"Content-Type": "text/html"},
                ),
            }
        )
        seed = Seed("representants", seed_url, "other", "index")

        with tempfile.TemporaryDirectory() as tmp:
            result = LiveCrawler(Path(tmp), fetcher=fetcher, max_pages=2, follow_links=True).run([seed])

        self.assertEqual(len(result.paths), 2)
        self.assertEqual(
            [url for url, _ in calls],
            [f"{REPRESENTANTS}/robots.txt", seed_url, allowed_url],
        )

    def test_run_live_ingest_uses_the_offline_parse_pipeline(self) -> None:
        seed, body = sitting_seed()
        fetcher, _ = fake_fetcher(
            {
                f"{REPRESENTANTS}/robots.txt": FakeResponse(ROBOTS_ALLOW, url=f"{REPRESENTANTS}/robots.txt"),
                seed.url: FakeResponse(body, url=seed.url, headers={"Content-Type": "text/html"}),
            }
        )
        with tempfile.TemporaryDirectory() as tmp:
            report, result = run_live_ingest(
                Path(tmp), seeds=[seed], fetcher=fetcher, max_pages=1
            )

            self.assertEqual(report.mode, "live")
            self.assertEqual(result.fetched, 1)
            self.assertEqual(len(report.raw_artifacts), 1)
            self.assertEqual(len(report.sittings), 1)
            self.assertEqual(report.sittings[0].source_url, seed.url)
            captured = load_fixture(result.paths[0])
            self.assertEqual(report.sittings[0].source_fetched_at, captured.fetched_at)
            self.assertTrue(report.raw_artifacts[0].storage_uri is None)


if __name__ == "__main__":
    unittest.main()
