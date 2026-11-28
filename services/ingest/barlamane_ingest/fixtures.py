"""Verbatim fixture loading with sidecar integrity checks."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

from .config import SOURCES
from .models import LoadedFixture


class FixtureIntegrityError(ValueError):
    pass


def load_fixture(artifact_path: Path, root: Path | None = None) -> LoadedFixture:
    meta_path = artifact_path.with_name(artifact_path.name + ".meta.json")
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    body = artifact_path.read_bytes()

    digest = hashlib.sha256(body).hexdigest()
    if meta.get("sha256") != digest:
        raise FixtureIntegrityError(f"SHA-256 mismatch: {artifact_path}")
    if meta.get("bytes") != len(body):
        raise FixtureIntegrityError(f"byte count mismatch: {artifact_path}")
    if meta.get("http_status") not in (None, 200):
        raise FixtureIntegrityError(f"non-200 fixture: {artifact_path}")
    if meta.get("source") not in SOURCES:
        raise FixtureIntegrityError(f"unknown source: {meta.get('source')}")

    return LoadedFixture(
        source=meta["source"],
        page_type=meta["page_type"],
        slug=meta["slug"],
        path=artifact_path,
        meta_path=meta_path,
        url=meta["url"],
        fetched_at=meta["fetched_at"],
        sha256=digest,
        bytes=len(body),
        content_type=meta.get("content_type", ""),
        http_status=meta.get("http_status", 200),
        body=body,
    )


def iter_fixtures(root: Path) -> list[LoadedFixture]:
    fixtures: list[LoadedFixture] = []
    for meta_path in sorted(root.glob("*/*/*.meta.json")):
        artifact = meta_path.with_name(meta_path.name.removesuffix(".meta.json"))
        if artifact.is_file():
            fixtures.append(load_fixture(artifact, root=root))
    return fixtures
