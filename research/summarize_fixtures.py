"""Phase 0 helper: quick text/link summary of captured HTML fixtures."""

from __future__ import annotations

import re
import sys
import urllib.parse
from pathlib import Path

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("services/ingest/tests/fixtures")
for path in sorted(root.glob("*/*/*.html")):
    raw = path.read_text(encoding="utf-8", errors="replace")
    pdfs = [
        urllib.parse.unquote(h)
        for h in re.findall(r'href=["\']([^"\']+\.pdf[^"\']*)["\']', raw, flags=re.I)
    ]
    dates = re.findall(r"<time[^>]*datetime=[\"\']([^\"\']+)[\"\']", raw)
    numbers = re.findall(r"رقم الجلسة\s*:\s*</span>\s*<a[^>]*>\s*([0-9]+)\s*</a>", raw)
    pager = re.findall(r'\?page=(\d+)', raw)
    text = re.sub(r"<[^>]+>", " ", raw)
    text = re.sub(r"\s+", " ", text)
    print(f"\n=== {path.relative_to(root)}  ({len(raw):,} chars) ===")
    print(f"pdf links: {len(pdfs)} unique={len(set(pdfs))}")
    print("  samples:", " | ".join(dict.fromkeys(pdfs[:4]))[:400])
    print(f"dates: {len(dates)} first={dates[:2]} last={dates[-2:]}")
    print(f"sitting numbers: {len(numbers)} first={numbers[:5]} last={numbers[-5:]}")
    print(f"pager refs: {sorted(set(pager))[:12]}")
    if "الجلسات" in text[:2000] or "جلسة" in text[:2000]:
        print("  lead:", text[text.find("الجلسات") : text.find("الجلسات") + 260])
