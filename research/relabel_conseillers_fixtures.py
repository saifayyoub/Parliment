"""One-off Phase 0 fix: correct provisional Conseillers sitting-tab labels.

Initial capture assumed tab 0 = questions and tab 3 = special. The live tab order is:
0 legislation, 1 questions, 2 Head of Government, 3 public policy, 4 special.
Rename only our generated fixtures and keep their bytes/hashes unchanged.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path("services/ingest/tests/fixtures/conseillers/sittings_listing")


def paths(slug: str) -> tuple[Path, Path]:
    return ROOT / f"{slug}.html", ROOT / f"{slug}.html.meta.json"


def set_slug(meta_path: Path, slug: str) -> None:
    payload = json.loads(meta_path.read_text(encoding="utf-8"))
    payload["slug"] = slug
    meta_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def swap(a: str, b: str) -> None:
    a_html, a_meta = paths(a)
    b_html, b_meta = paths(b)
    if not (a_html.exists() and a_meta.exists() and b_html.exists() and b_meta.exists()):
        print(f"SKIP swap {a} <-> {b}: both sides must exist")
        return
    tmp_a_html, tmp_a_meta = paths(f"__tmp_{a}")
    tmp_b_html, tmp_b_meta = paths(f"__tmp_{b}")
    a_html.rename(tmp_a_html)
    a_meta.rename(tmp_a_meta)
    b_html.rename(tmp_b_html)
    b_meta.rename(tmp_b_meta)
    tmp_a_html.rename(b_html)
    tmp_a_meta.rename(b_meta)
    set_slug(b_meta, b)
    tmp_b_html.rename(a_html)
    tmp_b_meta.rename(a_meta)
    set_slug(a_meta, a)
    print(f"SWAPPED {a} <-> {b}")


def rename(old: str, new: str) -> None:
    old_html, old_meta = paths(old)
    new_html, new_meta = paths(new)
    if not old_html.exists() or new_html.exists():
        print(f"SKIP rename {old} -> {new}")
        return
    old_html.rename(new_html)
    old_meta.rename(new_meta)
    set_slug(new_meta, new)
    print(f"RENAMED {old} -> {new}")


swap("questions-page0", "legislation-page0")
swap("questions-page1", "legislation-page1")
rename("special-page0", "public-policy-page0")
