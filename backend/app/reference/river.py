"""River lines from OpenStreetMap (ingest/river.py), saved locally."""

from functools import lru_cache

from shapely.geometry import LineString, shape
from shapely.ops import unary_union

from app.reference import load_json
from app.utils.geometry import to_metric

FILE = "river.geojson"


def data() -> dict:
    return load_json(FILE)


def meta() -> dict:
    return data()["meta"]


@lru_cache(maxsize=1)
def lines_metric() -> tuple:
    """(hidden, open) river lines in metres (UTM 45N), each a merged shape."""
    hidden, open_ = [], []
    for f in data()["features"]:
        line = to_metric(shape(f["geometry"]))
        (hidden if f["properties"]["hidden"] else open_).append(line)
    empty = LineString()
    return (unary_union(hidden) if hidden else empty, unary_union(open_) if open_ else empty)
