"""
Geometry helpers.

Shapely works in flat coordinates, so anything measured in metres (distance,
area, buffers) is done after projecting to UTM zone 45N.
"""

from functools import lru_cache

from pyproj import Transformer
import shapely
from shapely.geometry.base import BaseGeometry

from app.config import METRIC_CRS


@lru_cache(maxsize=1)
def _to_metric():
    return Transformer.from_crs("EPSG:4326", METRIC_CRS, always_xy=True).transform


@lru_cache(maxsize=1)
def _to_lnglat():
    return Transformer.from_crs(METRIC_CRS, "EPSG:4326", always_xy=True).transform


def to_metric(geom: BaseGeometry) -> BaseGeometry:
    """Longitude/latitude → metres (UTM 45N)."""
    return shapely.transform(geom, _to_metric(), interleaved=False)


def to_lnglat(geom: BaseGeometry) -> BaseGeometry:
    """Metres (UTM 45N) → longitude/latitude."""
    return shapely.transform(geom, _to_lnglat(), interleaved=False)


def buffer_lnglat(geom: BaseGeometry, metres: float) -> BaseGeometry:
    """Grow a longitude/latitude shape by a distance in metres."""
    return to_lnglat(to_metric(geom).buffer(metres))


def distance_m(a: BaseGeometry, b: BaseGeometry) -> float:
    """Shortest distance in metres between two longitude/latitude shapes (0 if they touch)."""
    return to_metric(a).distance(to_metric(b))


def bbox_with_margin(geom: BaseGeometry, metres: float) -> tuple[float, float, float, float]:
    """(west, south, east, north) of the shape grown by `metres`."""
    return buffer_lnglat(geom, metres).bounds
