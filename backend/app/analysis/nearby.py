from app.data_sources import overpass
from app.reference import ring_road
from app.schemas.plot import PlotRequest
from app.schemas.results import SectionResult, Source
from shapely.geometry import mapping
from shapely.ops import nearest_points

from app.utils.geometry import distance_m, to_lnglat, to_metric

RADIUS_M = 500
MAP_WINDOW_M = 2000  # Ring Road lines sent for the map, around the land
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
            p = f.geometry.representative_point()
            nearest[key] = {"name": f.name or f"Unnamed {label.lower()}", "type": label, "distance_m": d,
                            "point": [round(p.y, 6), round(p.x, 6)]}
    places = sorted(nearest.values(), key=lambda p: p["distance_m"])
    for p in places:
        p["distance_m"] = round(p["distance_m"])
    return places


def _ring_road(polygon):
    road, inside = ring_road.shapes_metric()
    area = to_metric(polygon)
    near = to_lnglat(nearest_points(area, road)[1])
    nearby_road = road.intersection(area.buffer(MAP_WINDOW_M))
    return {
        "distance_m": round(area.distance(road)),
        "position": "inside" if inside.contains(area.centroid) else "outside",
        "nearest": [round(near.y, 6), round(near.x, 6)],
        "lines": mapping(to_lnglat(nearby_road)) if not nearby_road.is_empty else None,
    }


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()
    features = overpass.amenities_near(polygon, RADIUS_M)
    meta = ring_road.meta()

    return SectionResult(
        section="nearby",
        data={
            "radius_m": RADIUS_M,
            # The 500 m zone around the land's edge, for the map.
            "radius_area": mapping(to_lnglat(to_metric(polygon).buffer(RADIUS_M, quad_segs=16)).simplify(0.000005)),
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
