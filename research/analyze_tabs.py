"""Phase 0 helper: summarise Conseillers quicktab panes in one captured response."""

import re
from pathlib import Path

path = Path("services/ingest/tests/fixtures/conseillers/sittings_listing/legislation-page0.html")
html = path.read_text(encoding="utf-8", errors="replace")
parts = re.split(r'(?=<div\s+id="quicktabs-tabpage-jalassat_tabs-\d)', html)
for part in parts:
    match = re.search(r'quicktabs-tabpage-jalassat_tabs-(\d)', part)
    if not match:
        continue
    tab = match.group(1)
    pager = re.findall(r'page=(\d+)&amp;qt-jalassat_tabs', part)
    rows = part.count('class="views-field views-field-field-num-seance"')
    print(f"tab {tab}: rows={rows:2d} last_page={pager[-1] if pager else 'none'}")
