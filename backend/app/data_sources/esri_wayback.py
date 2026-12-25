"""
Esri World Imagery Wayback: every past version of Esri's high-detail
satellite basemap since 2014, with the real capture date of the imagery at any
point (a release from 2023 may still show imagery captured in 2021).
"""

import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

import httpx

from app.config import HTTP_TIMEOUT_SECONDS, USER_AGENT, WAYBACK_CONFIG_URL
from app.data_sources.planetary_computer import DataSourceError

_config_cache: dict = {"loaded_at": 0.0, "releases": []}
CONFIG_TTL_SECONDS = 24 * 3600

# Metadata layers by imagery detail; 5 ≈ 60 cm, the level used at plot zoom.
METADATA_LAYERS = (5, 4, 6, 7)


def releases() -> list[dict]:
    """All Wayback releases, oldest first: id, date, tile URL template, metadata URL."""
    if time.time() - _config_cache["loaded_at"] < CONFIG_TTL_SECONDS and _config_cache["releases"]:
        return _config_cache["releases"]
    try:
        response = httpx.get(WAYBACK_CONFIG_URL, headers={"User-Agent": USER_AGENT}, timeout=HTTP_TIMEOUT_SECONDS)
        response.raise_for_status()
        config = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise DataSourceError(f"Esri Wayback is unavailable ({exc}).") from exc

    result = []
    for release_id, info in config.items():
        match = re.search(r"(\d{4}-\d{2}-\d{2})", info.get("itemTitle", ""))
        if not match:
            continue
        result.append(
            {
                "id": int(release_id),
                "release_date": match.group(1),
                "tile_url": info["itemURL"].replace("{level}", "{z}").replace("{row}", "{y}").replace("{col}", "{x}"),
                "metadata_url": info["metadataLayerUrl"],
            }
        )
    result.sort(key=lambda r: r["release_date"])
    _config_cache.update(loaded_at=time.time(), releases=result)
    return result


def _capture(release: dict, lng: float, lat: float) -> dict | None:
    params = {
        "geometry": f"{lng},{lat}",
        "geometryType": "esriGeometryPoint",
        "inSR": "4326",
        "spatialRel": "esriSpatialRelIntersects",
        "outFields": "SRC_DATE2,SRC_DESC,SRC_RES,NICE_DESC",
        "returnGeometry": "false",
        "f": "json",
    }
    with httpx.Client(headers={"User-Agent": USER_AGENT}, timeout=HTTP_TIMEOUT_SECONDS) as client:
        for layer in METADATA_LAYERS:
            try:
                data = client.get(f"{release['metadata_url']}/{layer}/query", params=params).json()
            except (httpx.HTTPError, ValueError):
                continue
            features = data.get("features") or []
            if features and features[0]["attributes"].get("SRC_DATE2"):
                a = features[0]["attributes"]
                captured = datetime.fromtimestamp(a["SRC_DATE2"] / 1000, tz=timezone.utc).date().isoformat()
                return {
                    "capture_date": captured,
                    "provider": a.get("NICE_DESC") or "",
                    "sensor": a.get("SRC_DESC") or "",
                    "resolution_m": a.get("SRC_RES"),
                }
    return None


def captures_at(lng: float, lat: float) -> list[dict]:
    """
    Distinct imagery captures at a point across Wayback history, oldest first.

    Checks the first release, the last release of every year and the latest
    release (about a dozen requests), then keeps one entry per capture date.
    """
    all_releases = releases()
    if not all_releases:
        raise DataSourceError("Esri Wayback returned no releases.")
    by_year: dict[str, dict] = {}
    for release in all_releases:
        by_year[release["release_date"][:4]] = release  # last release of each year wins
    sample = {all_releases[0]["id"]: all_releases[0], **{r["id"]: r for r in by_year.values()}}
    candidates = sorted(sample.values(), key=lambda r: r["release_date"])

    with ThreadPoolExecutor(max_workers=6) as pool:
        infos = list(pool.map(lambda r: _capture(r, lng, lat), candidates))

    versions: dict[str, dict] = {}
    for release, info in zip(candidates, infos):
        if info and info["capture_date"] not in versions:
            versions[info["capture_date"]] = {**info, "release_id": release["id"], "release_date": release["release_date"], "tile_url": release["tile_url"]}
    return sorted(versions.values(), key=lambda v: v["capture_date"])
