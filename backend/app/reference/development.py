from functools import lru_cache

from shapely.geometry import shape

from app.reference import load_json
from app.utils.geometry import to_metric

FILE = "development_projects.geojson"


def meta() -> dict:
    return load_json(FILE)["meta"]


@lru_cache(maxsize=1)
def projects_metric() -> list[tuple[dict, object]]:
    """[(properties, geometry in metres)] for every project."""
    return [(f["properties"], to_metric(shape(f["geometry"]))) for f in load_json(FILE)["features"]]
