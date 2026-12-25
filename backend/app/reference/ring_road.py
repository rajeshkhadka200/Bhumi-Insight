"""Kathmandu Ring Road line and the area inside it (ingest/ring_road.py), saved locally."""

from functools import lru_cache

from shapely.geometry import shape

from app.reference import load_json
from app.utils.geometry import to_metric

FILE = "ring_road.geojson"


def meta() -> dict:
    return load_json(FILE)["meta"]


@lru_cache(maxsize=1)
def shapes_metric() -> tuple:
    """(road lines, inside area) in metres (UTM 45N)."""
    f = {x["properties"]["role"]: shape(x["geometry"]) for x in load_json(FILE)["features"]}
    return to_metric(f["road"]), to_metric(f["inside"])
