"""
Nearby: only

  * hospitals within 500 m of the land,
  * schools and colleges (incl. universities) within 500 m,
  * the distance to the Kathmandu Ring Road, and whether the land is inside
    or outside it.

Each distance is from the edge of the land to the edge of the mapped place
(0 m when they overlap), in metres.

Data: OpenStreetMap — hospitals and schools fetched live per plot (Overpass);
the Ring Road is saved locally (data/ring_road.geojson, ingest/ring_road.py).
Community-mapped, so a place can be missing or slightly off.

"""

from app.data_sources import overpass
from app.reference import ring_road
from app.schemas.plot import PlotRequest
from app.schemas.results import SectionResult, Source
from app.utils.geometry import distance_m, to_metric

RADIUS_M = 500
SCHOOL_LABELS = {"school": "School", "college": "College", "university": "University"}


def _places(polygon, features, kinds):
    """Each place within RADIUS_M, once (a place mapped twice under the same name keeps its nearest copy)."""
    nearest = {}
    for f in features:
        if f.kind not in kinds:
            continue
        d = distance_m(polygon, f.geometry)
        if d > RADIUS_M:
            continue
        key = (f.name or "").strip().lower() or f"unnamed-{id(f)}"
        label = "Hospital" if f.kind == "hospital" else SCHOOL_LABELS[f.kind]
        if key not in nearest or d < nearest[key]["distance_m"]:
            nearest[key] = {"name": f.name or f"Unnamed {label.lower()}", "type": label, "distance_m": d}
    places = sorted(nearest.values(), key=lambda p: p["distance_m"])
    for p in places:
        p["distance_m"] = round(p["distance_m"])
    return places


def _ring_road(polygon):
    road, inside = ring_road.shapes_metric()
    area = to_metric(polygon)
    return {
        "distance_m": round(area.distance(road)),
        "position": "inside" if inside.contains(area.centroid) else "outside",
    }


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()
    features = overpass.amenities_near(polygon, RADIUS_M)
    meta = ring_road.meta()

    return SectionResult(
        section="nearby",
        data={
            "radius_m": RADIUS_M,
            "hospitals": _places(polygon, features, {"hospital"}),
            "schools": _places(polygon, features, {"school", "college", "university"}),
            "ring_road": _ring_road(polygon),
        },
        findings=[],
        sources=[
            Source(name="OpenStreetMap contributors, via Overpass API", url="https://www.openstreetmap.org/copyright",
                   note="Hospitals, schools and colleges. Community-mapped, so some may be missing."),
            Source(name=meta["dataset"], url=meta["source_url"], note=f"{meta['licence']}. Saved {meta['fetched']}."),
        ],
    )
