"""
OpenStreetMap features around a plot, via the Overpass API.

One request fetches everything the surroundings and terrain checks need:
rivers, streams, canals, ponds, buildings, roads, power lines, temples,
heritage sites, forests and the airport.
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
WATER_SEARCH_M = 800  # rivers, streams, ponds
LOCAL_SEARCH_M = 150  # buildings, roads, temples, forests, power lines
AIRPORT_SEARCH_M = 6000

# Tags whose closed ways are areas rather than lines.
AREA_KEYS = ("building", "natural", "landuse", "leisure", "amenity", "historic", "aeroway", "boundary", "water")


@dataclass
class Feature:
    kind: str  # waterway | water | building | road | power | worship | heritage | green | airport
    tags: dict
    geometry: BaseGeometry
    name: str | None = field(default=None)


def _bbox(geom, metres):
    west, south, east, north = bbox_with_margin(geom, metres)
    return f"{south:.6f},{west:.6f},{north:.6f},{east:.6f}"


def _query(plot: BaseGeometry) -> str:
    water = _bbox(plot, WATER_SEARCH_M)
    local = _bbox(plot, LOCAL_SEARCH_M)
    airport = _bbox(plot, AIRPORT_SEARCH_M)
    return f"""
[out:json][timeout:40];
(
  way["waterway"~"^(river|stream|canal|drain|ditch)$"]({water});
  way["natural"="water"]({water});
  relation["natural"="water"]({water});
  way["building"]({local});
  way["highway"]({local});
  way["power"~"^(line|minor_line)$"]({local});
  nwr["amenity"="place_of_worship"]({local});
  nwr["historic"]({local});
  way["landuse"~"^(forest|cemetery)$"]({local});
  way["leisure"="park"]({local});
  way["boundary"="protected_area"]({local});
  way["aeroway"="aerodrome"]({airport});
);
out tags geom;
"""


def _classify(tags: dict) -> str | None:
    if tags.get("waterway") in ("river", "stream", "canal", "drain", "ditch"):
        return "waterway"
    if tags.get("natural") == "water":
        return "water"
    if "building" in tags:
        return "building"
    if "highway" in tags:
        return "road"
    if "power" in tags:
        return "power"
    if tags.get("amenity") == "place_of_worship":
        return "worship"
    if "historic" in tags:
        return "heritage"
    if tags.get("aeroway") == "aerodrome":
        return "airport"
    if tags.get("landuse") in ("forest", "cemetery") or tags.get("leisure") == "park" or tags.get("boundary") == "protected_area":
        return "green"
    return None


def _geometry(element: dict) -> BaseGeometry | None:
    kind = element["type"]
    if kind == "node":
        return Point(element["lon"], element["lat"])
    if kind == "way":
        coords = [(p["lon"], p["lat"]) for p in element.get("geometry", []) if p]
        if len(coords) < 2:
            return None
        closed = len(coords) >= 4 and coords[0] == coords[-1]
        is_area = closed and any(k in element.get("tags", {}) for k in AREA_KEYS) and "waterway" not in element.get("tags", {})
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
