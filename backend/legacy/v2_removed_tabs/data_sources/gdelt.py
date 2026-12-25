"""
GDELT news index (gdeltproject.org): worldwide news since 2017, including
machine-translated Nepali coverage.

GDELT allows one request every 5 seconds and often refuses busy clients, so
it is used as a bonus source: if it refuses, the news check carries on
without it.
"""

import threading
import time

import httpx

from app.config import GDELT_DOC_API, USER_AGENT

_lock = threading.Lock()
_last = 0.0
GAP_SECONDS = 6


def search(query: str, max_records: int = 50) -> list[dict] | None:
    """Articles for `query`, or None if GDELT is unavailable or refused."""
    global _last
    with _lock:
        wait = GAP_SECONDS - (time.time() - _last)
        if wait > 0:
            time.sleep(wait)
        _last = time.time()
        try:
            response = httpx.get(
                GDELT_DOC_API,
                params={
                    "query": query,
                    "mode": "artlist",
                    "format": "json",
                    "maxrecords": max_records,
                    "startdatetime": "20170101000000",
                    "sort": "datedesc",
                },
                headers={"User-Agent": USER_AGENT},
                timeout=30,
            )
            data = response.json()
        except (httpx.HTTPError, ValueError):
            return None  # GDELT answers refusals with plain text, not JSON
    return [
        {
            "title": a.get("title", ""),
            "excerpt": "",
            "url": a.get("url", ""),
            "date": f"{a['seendate'][:4]}-{a['seendate'][4:6]}-{a['seendate'][6:8]}" if a.get("seendate") else "",
            "source": a.get("domain", "GDELT"),
            "language": "en" if a.get("language") == "English" else "other",
        }
        for a in data.get("articles", [])
    ]
