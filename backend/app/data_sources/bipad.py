"""
BIPAD Portal: Nepal government's disaster information system (bipadportal.gov.np).

Records floods, landslides and other incidents since 2011, each with a date and
a map point. Points are often placed at the ward or tole, not the exact spot,
so they describe the locality, not a specific plot.

The whole valley's water and slope incidents are small (a few hundred), so we
download them once and keep them for a day in app/storage.
"""

import time
from concurrent.futures import ThreadPoolExecutor

from app.config import BIPAD_API
from app.data_sources.http import get_json
from app.storage import collection

VALLEY_DISTRICTS = {27: "Kathmandu", 28: "Lalitpur", 29: "Bhaktapur"}
HAZARDS = {11: "Flood", 28: "Inundation", 17: "Landslide", 29: "Soil erosion", 14: "Heavy rainfall"}
PAGE = 500
KEEP_SECONDS = 24 * 3600
_DOC = "bipad_valley_incidents"


def _fetch(district: int, hazard: int) -> list[dict]:
    rows, offset = [], 0
    while True:
        data = get_json(
            f"{BIPAD_API}/incident/",
            {"format": "json", "district": district, "hazard": hazard, "limit": PAGE, "offset": offset},
            what="BIPAD disaster records",
        )
        page = data.get("results", [])
        rows.extend(page)
        # The API's "count" and "next" are unreliable, so stop on a short page.
        if len(page) < PAGE:
            return rows
        offset += PAGE


def _clean(raw: dict, hazard: int) -> dict | None:
    point = (raw.get("point") or {}).get("coordinates")
    if not point or len(point) != 2:
        return None
    return {
        "id": raw.get("id"),
        "title": raw.get("title") or HAZARDS[hazard],
        "hazard": HAZARDS[hazard],
        "date": (raw.get("incidentOn") or raw.get("reportedOn") or "")[:10],
        "lng": float(point[0]),
        "lat": float(point[1]),
        "place": raw.get("streetAddress") or "",
        "verified": bool(raw.get("verified")),
    }


def valley_incidents() -> list[dict]:
    """Water- and slope-related incidents in the three valley districts."""
    store = collection("source_cache")
    saved = store.get(_DOC)
    if saved and time.time() - saved.get("fetched_at", 0) < KEEP_SECONDS:
        return saved["incidents"]

    jobs = [(d, h) for d in VALLEY_DISTRICTS for h in HAZARDS]
    with ThreadPoolExecutor(max_workers=5) as pool:
        results = list(pool.map(lambda job: (job[1], _fetch(*job)), jobs))
    incidents = [c for hazard, rows in results for r in rows if (c := _clean(r, hazard))]
    store.put(_DOC, {"fetched_at": time.time(), "incidents": incidents})
    return incidents
