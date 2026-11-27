"""Temporary Phase-0 helper: list candidate links from an official site page."""

import html
import re
import sys
import urllib.parse
import urllib.request

url = sys.argv[1]
keywords = [k.lower() for k in sys.argv[2:]] or ["seance", "rapport", "agenda", "webtv"]
req = urllib.request.Request(url, headers={"User-Agent": "BarlamaneHub-Research/0.1"})
raw = urllib.request.urlopen(req, timeout=90).read().decode("utf-8", "replace")
links = [html.unescape(x) for x in re.findall(r'href=["\']([^"\']+)["\']', raw)]
print(f"total links: {len(links)}")
seen = set()
for link in links:
    if any(k in link.lower() for k in keywords) and link not in seen:
        seen.add(link)
        print(link, "  ->  ", urllib.parse.unquote(link))
