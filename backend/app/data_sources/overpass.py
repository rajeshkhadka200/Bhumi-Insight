"""
OpenStreetMap features around a plot, via the Overpass API.

One request fetches what the "nearby" check needs: rivers and streams,
buildings and roads.
"""

import time
from dataclasses import dataclass, field
from functools import lru_cache

import httpx
from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.base import BaseGeometry
from shapely.ops import polygonize, unary_union

from app.config import HTTP_TIMEOUT_SECONDS, OVERPASS_ENDPOINTS, USER_AGENT
from app.data_sources.planetary_computer import DataSourceError
from app.utils.geometry import bbox_with_margin

# How far around the plot to look.
RIVER_SEARCH_M = 800  # rivers, streams, canals
LOCAL_SEARCH_M = 200  # buildings and roads

# Tags whose closed ways are areas rather than lines.
AREA_KEYS = ("building",)


@dataclass
class Feature:
    kind: str  # waterway | building | road
    tags: dict
    geometry: BaseGeometry
    name: str | None = field(default=None)


def _bbox(geom, metres):
    west, south, east, north = bbox_with_margin(geom, metres)
    return f"{south:.6f},{west:.6f},{north:.6f},{east:.6f}"


def _query(plot: BaseGeometry) -> str:
    rivers = _bbox(plot, RIVER_SEARCH_M)
    local = _bbox(plot, LOCAL_SEARCH_M)
    return f"""
[out:json][timeout:40];
(
  way["waterway"~"^(river|stream|canal|drain|ditch)$"]({rivers});
  way["building"]({local});
  way["highway"]({local});
);
out tags geom;
"""


def _classify(tags: dict) -> str | None:
    if tags.get("waterway") in ("river", "stream", "canal", "drain", "ditch"):
        return "waterway"
    if "building" in tags:
        return "building"
    if "highway" in tags:
        return "road"
    return None


def _geometry(element: dict, area_keys: tuple = AREA_KEYS) -> BaseGeometry | None:
    kind = element["type"]
    if kind == "node":
        return Point(element["lon"], element["lat"])
    if kind == "way":
        coords = [(p["lon"], p["lat"]) for p in element.get("geometry", []) if p]
        if len(coords) < 2:
            return None
        closed = len(coords) >= 4 and coords[0] == coords[-1]
        # LEGACY (2026-12-25): used the module-level AREA_KEYS directly:
        # is_area = closed and any(k in element.get("tags", {}) for k in AREA_KEYS) and "waterway" not in element.get("tags", {})
        is_area = closed and any(k in element.get("tags", {}) for k in area_keys) and "waterway" not in element.get("tags", {})
        if is_area:
            poly = Polygon(coords)
            return poly if poly.is_valid else poly.buffer(0)
        return LineString(coords)
    if kind == "relation":
        lines = [
            LineString([(p["lon"], p["lat"]) for p in m["geometry"] if p])
            for m in element.get("members", [])
            if m.get("type") == "way" and m.get("role", "outer") in ("outer", "") and len(m.get("geometry") or []) >= 2
        ]
        polygons = list(polygonize(lines))
        return unary_union(polygons) if polygons else None
    return None


@lru_cache(maxsize=64)
def _fetch(query: str) -> tuple:
    last_error = None
    for endpoint in OVERPASS_ENDPOINTS:
        for attempt in range(2):
            try:
                response = httpx.post(
                    endpoint,
                    data={"data": query},
                    headers={"User-Agent": USER_AGENT},
                    timeout=HTTP_TIMEOUT_SECONDS,
                )
                if response.status_code in (429, 502, 503, 504):
                    last_error = f"HTTP {response.status_code}"
                    time.sleep(1.5 * (attempt + 1))
                    continue
                response.raise_for_status()
                return tuple(response.json().get("elements", []))
            except (httpx.HTTPError, ValueError) as exc:
                last_error = str(exc)
    raise DataSourceError(f"OpenStreetMap data is unavailable ({last_error}).")


def features_near(plot: BaseGeometry) -> list[Feature]:
    """All mapped features around the plot that the analysis uses."""
    features = []
    for element in _fetch(_query(plot)):
        tags = element.get("tags", {})
        kind = _classify(tags)
        geom = _geometry(element)
        if kind and geom is not None and not geom.is_empty:
            features.append(Feature(kind=kind, tags=tags, geometry=geom, name=tags.get("name:en") or tags.get("name")))
    return features


# ---------------------------------------------------------------------------
# Planning features (added 2026-12-25): construction and proposed projects.
# Used by the development check. (The restricted-zone part served the Legal
# tab, which was removed; its query lines are commented out below.)
# A separate query, so the "nearby" query above is unchanged.
# ---------------------------------------------------------------------------

PLANNING_SEARCH_M = 2000  # roads, railways and sites under construction or proposed
ZONE_SEARCH_M = 1000  # buildings under construction (was also: restricted zones for the Legal tab)
PLANNING_AREA_KEYS = ("landuse", "boundary", "leisure", "aeroway", "heritage", "historic", "building", "military")


def _planning_query(plot: BaseGeometry) -> str:
    wide = _bbox(plot, PLANNING_SEARCH_M)
    zone = _bbox(plot, ZONE_SEARCH_M)
    # LEGACY (2026-12-25): restricted zones for the removed Legal tab were also queried:
    #   nwr["boundary"="protected_area"]({zone});  nwr["leisure"="nature_reserve"]({zone});
    #   nwr["landuse"="military"]({zone});  nwr["military"]({zone});  nwr["aeroway"="aerodrome"]({zone});
    #   nwr["heritage"]({zone});  nwr["historic"~"^(archaeological_site|monument)$"]({zone});
    return f"""
[out:json][timeout:40];
(
  way["highway"~"^(construction|proposed)$"]({wide});
  way["railway"~"^(construction|proposed)$"]({wide});
  way["landuse"="construction"]({wide});
  way["building"="construction"]({zone});
);
out tags geom;
"""


def _planning_kind(tags: dict) -> str | None:
    if tags.get("highway") in ("construction", "proposed") or tags.get("railway") in ("construction", "proposed"):
        return "project"
    if tags.get("landuse") == "construction" or tags.get("building") == "construction":
        return "construction_site"
    if tags.get("landuse") == "military" or "military" in tags:
        return "military"
    if tags.get("aeroway") == "aerodrome":
        return "airport"
    if tags.get("boundary") == "protected_area" or tags.get("leisure") == "nature_reserve":
        return "protected"
    if "heritage" in tags or "historic" in tags:
        return "heritage"
    return None


def planning_features_near(plot: BaseGeometry) -> list[Feature]:
    """Construction, proposed projects and restricted zones around the plot."""
    features = []
    for element in _fetch(_planning_query(plot)):
        tags = element.get("tags", {})
        kind = _planning_kind(tags)
        geom = _geometry(element, PLANNING_AREA_KEYS)
        if kind and geom is not None and not geom.is_empty:
            features.append(Feature(kind=kind, tags=tags, geometry=geom, name=tags.get("name:en") or tags.get("name")))
    return features
