"""
Nearby: rivers and streams (with their legal setbacks), roads, and how many
buildings stand within 200 m.

Data: OpenStreetMap (community-mapped; can be incomplete or slightly off).
Setback rules: app/rules/river_setbacks.py
"""

from app.data_sources import overpass
from app.rules import river_setbacks
from app.schemas.plot import PlotRequest
from app.schemas.results import SectionResult, Source
from app.utils.geometry import distance_m

BUILDINGS_WITHIN_M = 200
ROADS_WITHIN_M = 200
MAX_RIVERS = 5
MAX_ROADS = 5
TOUCHING_M = 8  # a road this close counts as touching (mapped lines are centre lines)

RIVER_TYPES = ("river", "stream", "canal")
WATERWAY_LABELS = {"river": "River", "stream": "Stream", "canal": "Canal", "drain": "Drain", "ditch": "Ditch"}
ROAD_LABELS = {
    "motorway": "Highway", "trunk": "Highway", "primary": "Main road", "secondary": "Main road",
    "tertiary": "Local road", "unclassified": "Local road", "residential": "Residential road",
    "living_street": "Residential road", "service": "Service lane", "track": "Dirt track",
    "footway": "Footpath", "path": "Footpath", "steps": "Steps", "pedestrian": "Pedestrian street",
    "cycleway": "Cycle path",
}
VEHICLE_ROADS = {"motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential",
                 "living_street", "service", "track"}


def _rivers(polygon, features):
    """Closest point of each named river (or each unnamed one) to the land."""
    nearest = {}
    for f in features:
        wtype = f.tags.get("waterway")
        key = f.name or f"unnamed-{id(f)}"
        d = distance_m(polygon, f.geometry)
        if key not in nearest or d < nearest[key]["distance_m"]:
            nearest[key] = {"name": f.name or f"Unnamed {wtype}", "type": WATERWAY_LABELS.get(wtype, "Waterway"),
                            "distance_m": d, "waterway": wtype}
    rivers = sorted(nearest.values(), key=lambda r: r["distance_m"])[:MAX_RIVERS]
    for r in rivers:
        if r.pop("waterway") in RIVER_TYPES:
            r["setback_m"], _ = river_setbacks.setback_for(r["name"] if not r["name"].startswith("Unnamed") else None)
            r["within_setback"] = r["distance_m"] < r["setback_m"]
        else:
            r["setback_m"], r["within_setback"] = None, False
        r["distance_m"] = round(r["distance_m"])
    return rivers


def _roads(polygon, features):
    """Closest roads, one entry per named road (unnamed ones by type)."""
    nearest = {}
    for f in features:
        highway = f.tags.get("highway")
        if highway not in ROAD_LABELS:
            continue
        d = distance_m(polygon, f.geometry)
        if d > ROADS_WITHIN_M:
            continue
        key = f.name or ROAD_LABELS[highway]
        if key not in nearest or d < nearest[key]["distance_m"]:
            nearest[key] = {"name": f.name, "type": ROAD_LABELS[highway], "vehicles": highway in VEHICLE_ROADS, "distance_m": d}
    roads = sorted(nearest.values(), key=lambda r: r["distance_m"])[:MAX_ROADS]
    for r in roads:
        r["touching"] = r["distance_m"] <= TOUCHING_M
        r["distance_m"] = round(r["distance_m"])
    return roads


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()
    by_kind = {}
    for f in overpass.features_near(polygon):
        by_kind.setdefault(f.kind, []).append(f)

    buildings = sum(1 for f in by_kind.get("building", []) if distance_m(polygon, f.geometry) <= BUILDINGS_WITHIN_M)

    return SectionResult(
        section="nearby",
        data={
            "rivers": _rivers(polygon, by_kind.get("waterway", [])),
            "river_search_m": overpass.RIVER_SEARCH_M,
            "roads": _roads(polygon, by_kind.get("road", [])),
            "road_search_m": ROADS_WITHIN_M,
            "buildings_count": buildings,
            "buildings_within_m": BUILDINGS_WITHIN_M,
            "setback_rules_reviewed": river_setbacks.LAST_REVIEWED,
        },
        findings=[],
        sources=[
            Source(name="OpenStreetMap contributors, via Overpass API", url="https://www.openstreetmap.org/copyright",
                   note="Rivers, roads and buildings. Community-mapped, so some may be missing."),
            Source(name="River setback rules", url=river_setbacks.SOURCE_URLS[0], note=river_setbacks.SOURCE_NOTE),
        ],
    )
