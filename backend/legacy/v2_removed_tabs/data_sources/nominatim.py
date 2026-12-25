"""OpenStreetMap place names for a point (Nominatim reverse geocoding, max 1 request a second)."""

import threading
import time
from functools import lru_cache

from app.config import NOMINATIM_REVERSE_URL
from app.data_sources.http import get_json

_lock = threading.Lock()
_last = 0.0

LOCAL_KEYS = ("neighbourhood", "quarter", "suburb", "hamlet", "village", "residential")
WIDER_KEYS = ("city_district", "town", "city", "municipality")


@lru_cache(maxsize=256)
def _reverse(lat: float, lng: float, lang: str) -> dict:
    global _last
    with _lock:
        wait = 1.1 - (time.time() - _last)
        if wait > 0:
            time.sleep(wait)
        _last = time.time()
        return get_json(
            NOMINATIM_REVERSE_URL,
            {"lat": lat, "lon": lng, "format": "jsonv2", "zoom": 17, "addressdetails": 1, "accept-language": lang},
            what="Place names",
            timeout=20,
        )


def place_names(lat: float, lng: float) -> dict:
    """{"local", "local_ne", "wider", "wider_ne", "district"} — any may be None."""
    lat, lng = round(lat, 5), round(lng, 5)
    en = _reverse(lat, lng, "en").get("address", {})
    ne = _reverse(lat, lng, "ne").get("address", {})

    def first(address, keys):
        return next((address[k] for k in keys if address.get(k)), None)

    local_key = next((k for k in LOCAL_KEYS if en.get(k)), None)
    wider_key = next((k for k in WIDER_KEYS if en.get(k)), None)
    return {
        "local": en.get(local_key) if local_key else None,
        "local_ne": ne.get(local_key) if local_key else None,
        "wider": en.get(wider_key) if wider_key else None,
        "wider_ne": ne.get(wider_key) if wider_key else None,
        "district": first(en, ("county", "state_district")),
    }
