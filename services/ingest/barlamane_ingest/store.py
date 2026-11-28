"""Output adapters. Only the dry-run/JSON writer is enabled in Phase 2."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Protocol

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
    """Placeholder for the approved object-storage adapter.

    Intentionally not wired until the official upload client and token are configured.
    """

    def __init__(self, token: str) -> None:
        self._token = token

    def put(self, fixture: LoadedFixture) -> str | None:
        raise NotImplementedError(
            "Vercel Blob uploads are not enabled in the ingest skeleton; "
            "use DryRunArtifactStore for fixture runs."
        )


class JsonReportWriter:
    def __init__(self, path: Path) -> None:
        self.path = path

    def write(self, report: IngestReport) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(
            json.dumps(report.as_dict(), ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )


class PostgresWriter:
    """Placeholder for the approved Neon adapter.

    The generated migration has not been applied in this phase; no DDL or credentials are
    touched here. Effective writes will use the direct URL, never the pooled runtime URL.
    """

    def __init__(self, dsn: str, artifacts: ArtifactStore) -> None:
        self._dsn = dsn
        self._artifacts = artifacts

    def write(self, report: IngestReport) -> None:
        raise NotImplementedError(
            "Postgres writes are not enabled in the ingest skeleton; "
            "apply the reviewed migration and configure credentials first."
        )
