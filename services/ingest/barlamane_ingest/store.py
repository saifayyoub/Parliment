"""Output adapters. Network/storage adapters are opt-in and never used by default."""

from __future__ import annotations

import json
import urllib.parse
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Protocol
from urllib.parse import urlparse

from .models import IngestReport, LoadedFixture


class ArtifactStore(Protocol):
    def put(self, fixture: LoadedFixture) -> str | None: ...


class DatabaseWriter(Protocol):
    def write(self, report: IngestReport) -> None: ...


class DryRunArtifactStore:
    """Does not upload bytes; raw_artifacts.storage_uri stays NULL."""

    def put(self, fixture: LoadedFixture) -> str | None:
        return None


class VercelBlobArtifactStore:
    """Minimal Python adapter for the official Vercel Blob server-side PUT contract.

    Uses a static read-write token (correct for an external CI/CI-like ingest job).
    Pathnames are content-addressed by SHA-256, so exact reruns are idempotent.
    """

    API_URL = "https://vercel.com/api/blob/"
    API_VERSION = "13"
    ALLOWED_SUFFIXES = {".html", ".pdf"}

    def __init__(
        self,
        token: str,
        *,
        access: str = "private",
        opener: Any | None = None,
    ) -> None:
        if not token:
            raise ValueError("BLOB_READ_WRITE_TOKEN is required for Vercel Blob uploads")
        if access not in {"private", "public"}:
            raise ValueError("Blob access must be 'private' or 'public'")
        self._token = token
        self._access = access
        self._opener = opener or urllib.request.urlopen

    def put(self, fixture: LoadedFixture) -> str | None:
        suffix = fixture.path.suffix.lower()
        if suffix not in self.ALLOWED_SUFFIXES:
            suffix = ".bin"
        pathname = f"barlamane/{fixture.source}/{fixture.sha256}{suffix}"
        query = urllib.parse.urlencode({"pathname": pathname})
        store_id = self._token.split("_")[3] if len(self._token.split("_")) > 3 else "unknown"
        request_id = f"{store_id}:{uuid.uuid4().hex}"

        headers = {
            "authorization": f"Bearer {self._token}",
            "x-api-version": self.API_VERSION,
            "x-api-blob-request-id": request_id,
            "x-api-blob-request-attempt": "0",
            "x-vercel-blob-access": self._access,
            "x-add-random-suffix": "0",
            "x-allow-overwrite": "1",
        }
        if fixture.content_type:
            headers["x-content-type"] = fixture.content_type

        request = urllib.request.Request(
            f"{self.API_URL}?{query}",
            data=fixture.body,
            headers=headers,
            method="PUT",
        )
        with self._opener(request, timeout=120) as response:
            body = response.read()
            status = getattr(response, "status", None)
            if status is None:
                status = response.getcode()
            if status not in (200, 201):
                raise RuntimeError(f"Vercel Blob upload failed with HTTP {status}: {body[:200]!r}")

        payload = json.loads(body)
        url = payload.get("url")
        if not isinstance(url, str):
            raise RuntimeError("Vercel Blob response did not include a url")
        parsed = urlparse(url)
        if parsed.scheme != "https" or not parsed.hostname:
            raise RuntimeError("Vercel Blob returned an unexpected URL")
        if not parsed.hostname.endswith(".blob.vercel-storage.com"):
            raise RuntimeError("Vercel Blob returned a URL outside blob.vercel-storage.com")
        return url


class JsonReportWriter:
    def __init__(self, path: Path) -> None:
        self.path = path

    def write(self, report: IngestReport) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(
            json.dumps(report.as_dict(), ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
