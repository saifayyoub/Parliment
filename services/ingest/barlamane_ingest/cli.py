"""CLI entry point. Offline by default; no network, DB or object storage calls."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .config import DEFAULT_FIXTURE_ROOT
from .pipeline import run_fixture_ingest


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
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    report = run_fixture_ingest(args.fixtures, include_pdf_text=args.include_pdf_text)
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
