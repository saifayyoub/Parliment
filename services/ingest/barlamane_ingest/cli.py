"""CLI entry point. Offline by default; live fetch and external writes are explicit."""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from .config import DEFAULT_FIXTURE_ROOT, SOURCES
from .pipeline import run_fixture_ingest, run_live_ingest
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
        "--live",
        action="store_true",
        help="capture approved live pages into a cache before parsing (offline by default)",
    )
    parser.add_argument(
        "--live-cache",
        type=Path,
        help="required with --live; cache directory outside the repository",
    )
    parser.add_argument(
        "--max-pages",
        type=int,
        default=20,
        help="maximum live URLs attempted per run (default: 20)",
    )
    parser.add_argument(
        "--follow-links",
        action="store_true",
        help="with --live, follow observed hrefs from fetched HTML within approved hosts",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="with --live, refetch even when a valid cached response exists",
    )
    parser.add_argument(
        "--sources",
        nargs="+",
        choices=sorted(SOURCES),
        help="with --live, restrict the run to these approved sources",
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
    if args.live and args.live_cache is None:
        parser.error("--live requires --live-cache pointing outside the repository")
    if args.max_pages < 1:
        parser.error("--max-pages must be at least 1")

    try:
        artifact_store = (
            VercelBlobArtifactStore(_env("BLOB_READ_WRITE_TOKEN"))
            if args.with_blob
            else DryRunArtifactStore()
        )
        if args.live:
            report, stats = run_live_ingest(
                args.live_cache,
                max_pages=args.max_pages,
                follow_links=args.follow_links,
                force=args.force,
                sources=args.sources,
                fixture_root=args.fixtures,
                include_pdf_text=args.include_pdf_text,
                artifact_store=artifact_store,
            )
            print(
                f"live capture: {stats.fetched} fetched, {stats.cached} reused, "
                f"{stats.unchanged} unchanged, {len(stats.errors)} errors",
                file=sys.stderr,
            )
        else:
            report = run_fixture_ingest(
                args.fixtures,
                include_pdf_text=args.include_pdf_text,
                artifact_store=artifact_store,
            )
        if args.with_db:
            PostgresWriter(_env("DATABASE_URL_UNPOOLED"), artifact_store).write(report)
            report.mode = "live+blob+db" if args.live else "fixture+blob+db"
        elif args.with_blob:
            report.mode = "live+blob" if args.live else "fixture+blob"
    except ValueError as exc:
        parser.error(str(exc))

    payload = json.dumps(report.as_dict(), ensure_ascii=False, indent=2)

    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(payload + "\n", encoding="utf-8")
        print(
            f"wrote {args.out}: {len(report.raw_artifacts)} artifacts, "
            f"{len(report.sittings)} sittings, {len(report.questions)} questions, "
            f"{len(report.gazettes)} gazette issues, {len(report.bills)} bills, "
            f"{len(report.reports)} reports",
            file=sys.stderr,
        )
    else:
        print(payload)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
