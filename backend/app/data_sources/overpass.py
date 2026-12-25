"""
OpenStreetMap features around a plot, via the Overpass API.

Hospitals, schools, colleges and universities around a plot, for the
"nearby" check.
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

# Tags whose closed ways are areas rather than lines.
AREA_KEYS = ("amenity", "healthcare", "building")
KINDS = {"hospital": "hospital", "school": "school", "college": "college", "university": "university"}


@dataclass
class Feature:
    kind: str  # hospital | school | college | university
    tags: dict
    geometry: BaseGeometry
    name: str | None = field(default=None)


def _bbox(geom, metres):
    west, south, east, north = bbox_with_margin(geom, metres)
    return f"{south:.6f},{west:.6f},{north:.6f},{east:.6f}"


def _geometry(element: dict) -> BaseGeometry | None:
    kind = element["type"]
    if kind == "node":
        return Point(element["lon"], element["lat"])
    if kind == "way":
        coords = [(p["lon"], p["lat"]) for p in element.get("geometry", []) if p]
        if len(coords) < 2:
            return None
        closed = len(coords) >= 4 and coords[0] == coords[-1]
        is_area = closed and any(k in element.get("tags", {}) for k in AREA_KEYS)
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


def _amenity_query(plot: BaseGeometry, metres: float) -> str:
    box = _bbox(plot, metres)
    return f"""
[out:json][timeout:40];
(
  nwr["amenity"~"^(hospital|school|college|university)$"]({box});
  nwr["healthcare"="hospital"]({box});
);
out tags geom;
"""


def amenities_near(plot: BaseGeometry, metres: float) -> list[Feature]:
    """Hospitals, schools, colleges and universities mapped around the plot.

    `kind` is hospital | school | college | university. A distance filter is
    left to the caller (the query box is a little larger than the circle).
    """
    features = []
    for element in _fetch(_amenity_query(plot, metres)):
        tags = element.get("tags", {})
        kind = KINDS.get(tags.get("amenity")) or ("hospital" if tags.get("healthcare") == "hospital" else None)
        geom = _geometry(element)
        if kind and geom is not None and not geom.is_empty:
            features.append(Feature(kind=kind, tags=tags, geometry=geom, name=tags.get("name:en") or tags.get("name")))
    return features
