"""CLI entry point. Offline by default; external writes require explicit flags."""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from .config import DEFAULT_FIXTURE_ROOT
from .pipeline import run_fixture_ingest
from .postgres import PostgresWriter, require_unpooled_dsn, verify_database
from .store import DryRunArtifactStore, VercelBlobArtifactStore


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="barlamane-ingest")
    parser.add_argument(
        "--fixtures",
        type=Path,
        default=DEFAULT_FIXTURE_ROOT,
        help="root directory containing verified fixtures (default: bundled test fixtures)",
    )
    parser.add_argument(
        "--out",
        type=Path,
        help="write the JSON report to this file instead of stdout",
    )
    parser.add_argument(
        "--include-pdf-text",
        action="store_true",
        help="include extracted PDF text (low quality; never authoritative)",
    )
    parser.add_argument(
        "--with-blob",
        action="store_true",
        help="upload raw artifacts to Vercel Blob using BLOB_READ_WRITE_TOKEN",
    )
    parser.add_argument(
        "--with-db",
        action="store_true",
        help="write the normalized report to Neon using DATABASE_URL_UNPOOLED (requires --with-blob)",
    )
    parser.add_argument(
        "--verify-db",
        action="store_true",
        help="read-only verification of an existing load; no report is generated",
    )
    return parser


def _env(name: str) -> str:
    return os.environ.get(name, "").strip()


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if args.verify_db:
        try:
            result = verify_database(require_unpooled_dsn(_env("DATABASE_URL_UNPOOLED")))
        except ValueError as exc:
            parser.error(str(exc))
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0

    if args.with_db and not args.with_blob:
        parser.error("--with-db requires --with-blob so raw artifacts have object storage")

    try:
        artifact_store = (
            VercelBlobArtifactStore(_env("BLOB_READ_WRITE_TOKEN"))
            if args.with_blob
            else DryRunArtifactStore()
        )
        report = run_fixture_ingest(
            args.fixtures,
            include_pdf_text=args.include_pdf_text,
            artifact_store=artifact_store,
        )
        if args.with_db:
            PostgresWriter(_env("DATABASE_URL_UNPOOLED"), artifact_store).write(report)
            report.mode = "fixture+blob+db"
        elif args.with_blob:
            report.mode = "fixture+blob"
    except ValueError as exc:
        parser.error(str(exc))

    payload = json.dumps(report.as_dict(), ensure_ascii=False, indent=2)

    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(payload + "\n", encoding="utf-8")
        print(
            f"wrote {args.out}: {len(report.raw_artifacts)} artifacts, "
            f"{len(report.sittings)} sittings, {len(report.questions)} questions, "
            f"{len(report.gazettes)} gazette issues",
            file=sys.stderr,
        )
    else:
        print(payload)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
