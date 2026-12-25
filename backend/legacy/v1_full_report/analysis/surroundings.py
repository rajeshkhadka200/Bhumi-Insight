"""
Surroundings: rivers and their legal setbacks, ponds, buildings, road access,
temples and heritage, green and protected areas, power lines and the airport.

Data: OpenStreetMap (community-mapped; can be incomplete or slightly off).
Setback rules: app/rules/river_setbacks.py
"""

from app.analysis.common import km_or_m
from app.data_sources import overpass
from app.rules import river_setbacks
from app.schemas.plot import PlotRequest
from app.schemas.results import Finding, SectionResult, Source
from app.utils.geometry import distance_m, to_metric

RIVER_TYPES = ("river", "stream", "canal")
NEARBY_M = 30

ROAD_LABELS = {
    "trunk": "Highway", "primary": "Main road", "secondary": "Main road", "tertiary": "Local road",
    "residential": "Residential road", "unclassified": "Local road", "service": "Service lane",
    "living_street": "Residential road", "track": "Dirt track", "footway": "Footpath", "path": "Footpath",
    "steps": "Steps", "pedestrian": "Pedestrian street",
}
VEHICLE_ROADS = {"trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "service", "living_street", "track"}


def _label(feature, fallback):
    return feature.name or fallback


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()
    plot_m = to_metric(polygon)
    features = overpass.features_near(polygon)
    by_kind = {}
    for f in features:
        by_kind.setdefault(f.kind, []).append(f)

    findings: list[Finding] = []

    # --- Rivers, streams and canals, with setbacks ---------------------------------
    rivers = {}
    for f in by_kind.get("waterway", []):
        wtype = f.tags.get("waterway")
        name = _label(f, f"Unnamed {wtype}")
        d = distance_m(polygon, f.geometry)
        if name not in rivers or d < rivers[name]["distance_m"]:
            rivers[name] = {"name": name, "type": wtype, "distance_m": d}
    river_list = sorted(rivers.values(), key=lambda r: r["distance_m"])
    for r in river_list:
        if r["type"] in RIVER_TYPES:
            setback, rule = river_setbacks.setback_for(r["name"])
            r["setback_m"] = setback
            r["rule"] = rule
            r["within_setback"] = r["distance_m"] < setback
        r["distance_m"] = round(r["distance_m"])

    for r in river_list:
        if "setback_m" not in r:
            continue
        if r["within_setback"]:
            findings.append(Finding(
                level="warning",
                title=f"May fall inside the {r['setback_m']} m setback of {r['name']}",
                detail=f"The land is about {km_or_m(r['distance_m'])} from the mapped river line. "
                       "Construction may not be allowed there. Confirm with the municipality.",
            ))
        elif r["distance_m"] < r["setback_m"] + 15:
            findings.append(Finding(
                level="caution",
                title=f"Close to the {r['setback_m']} m setback of {r['name']}",
                detail=f"About {km_or_m(r['distance_m'])} from the mapped river line. River banks are often wider than the line on the map.",
            ))
    nearest_river = next((r for r in river_list if r["type"] in RIVER_TYPES), None)
    if nearest_river and not any(f.level in ("warning", "caution") for f in findings):
        findings.append(Finding(level="good", title="Outside river setbacks",
                                detail=f"Nearest mapped river: {nearest_river['name']}, about {km_or_m(nearest_river['distance_m'])} away."))
    elif not nearest_river:
        findings.append(Finding(level="good", title=f"No mapped river within {overpass.WATER_SEARCH_M} m"))

    # --- Ponds and lakes ---------------------------------------------------------------
    ponds = []
    for f in by_kind.get("water", []):
        if f.tags.get("water") in ("river", "stream", "canal"):
            continue
        d = distance_m(polygon, f.geometry)
        ponds.append({"name": _label(f, "Unnamed pond"), "distance_m": round(d), "overlaps": d == 0})
    ponds.sort(key=lambda p: p["distance_m"])
    if any(p["overlaps"] for p in ponds):
        findings.append(Finding(level="warning", title="Overlaps a mapped pond or water body",
                                detail="Ponds are usually public land and cannot be built on."))
    elif ponds and ponds[0]["distance_m"] <= 50:
        findings.append(Finding(level="caution", title=f"{ponds[0]['name']} is {km_or_m(ponds[0]['distance_m'])} away"))

    # --- Buildings on the land ---------------------------------------------------------------
    covered = 0.0
    building_count = 0
    for f in by_kind.get("building", []):
        part = to_metric(f.geometry).intersection(plot_m).area if f.geometry.geom_type != "Point" else 0
        if part > 1:
            building_count += 1
            covered += part
    covered_share = min(covered / plot_m.area, 1.0) if plot_m.area else 0
    if building_count:
        findings.append(Finding(level="info", title=f"{building_count} mapped building{'s' if building_count > 1 else ''} on the land",
                                detail=f"Covering about {covered_share * 100:.0f}% of it."))

    # --- Road access -------------------------------------------------------------------
    roads = sorted(
        ({"type": f.tags.get("highway"), "label": ROAD_LABELS.get(f.tags.get("highway"), "Road"),
          "name": f.name, "distance_m": round(distance_m(polygon, f.geometry))}
         for f in by_kind.get("road", [])),
        key=lambda r: r["distance_m"],
    )
    vehicle = next((r for r in roads if r["type"] in VEHICLE_ROADS), None)
    if vehicle and vehicle["distance_m"] <= 8:
        findings.append(Finding(level="good", title="Has road access",
                                detail=f"Touches a {vehicle['label'].lower()}{' (' + vehicle['name'] + ')' if vehicle['name'] else ''}."))
    elif vehicle:
        findings.append(Finding(level="caution", title="No mapped road touching the land",
                                detail=f"Nearest road for vehicles is about {km_or_m(vehicle['distance_m'])} away. Check the legal access route."))
    else:
        findings.append(Finding(level="caution", title=f"No mapped road within {overpass.LOCAL_SEARCH_M} m"))

    # --- Temples, heritage, green and protected areas ------------------------------------
    def nearby(kind, fallback):
        items = []
        for f in by_kind.get(kind, []):
            d = distance_m(polygon, f.geometry)
            if d <= NEARBY_M:
                items.append({"name": _label(f, fallback), "distance_m": round(d), "overlaps": d == 0})
        return sorted(items, key=lambda i: i["distance_m"])

    worship = nearby("worship", "Place of worship")
    heritage = nearby("heritage", "Heritage site")
    green = nearby("green", "Forest or park")
    for group, label in ((worship, "temple or shrine"), (heritage, "heritage site"), (green, "forest, park or protected area")):
        overlapping = [g for g in group if g["overlaps"]]
        if overlapping:
            findings.append(Finding(level="warning", title=f"Overlaps a {label}: {overlapping[0]['name']}",
                                    detail="This may be public or protected land. Check ownership carefully."))
        elif group:
            findings.append(Finding(level="info", title=f"Next to a {label}: {group[0]['name']}",
                                    detail=f"About {km_or_m(group[0]['distance_m'])} away."))

    # --- Power lines -----------------------------------------------------------------------
    power = sorted(
        ({"voltage": f.tags.get("voltage"), "distance_m": round(distance_m(polygon, f.geometry))}
         for f in by_kind.get("power", [])),
        key=lambda p: p["distance_m"],
    )
    if power and power[0]["distance_m"] <= NEARBY_M:
        v = power[0]["voltage"]
        findings.append(Finding(level="caution", title="Power line close by",
                                detail=f"About {km_or_m(power[0]['distance_m'])} away{f' ({int(v) // 1000} kV)' if v and v.isdigit() else ''}. Building near lines is restricted."))

    # --- Airport --------------------------------------------------------------------------------
    airport = None
    if by_kind.get("airport"):
        a = min(by_kind["airport"], key=lambda f: distance_m(polygon, f.geometry))
        airport = {"name": _label(a, "Airport"), "distance_m": round(distance_m(polygon, a.geometry))}
        if airport["distance_m"] <= 3000:
            findings.append(Finding(level="info", title=f"{km_or_m(airport['distance_m'])} from the {airport['name']} boundary",
                                    detail="Aircraft noise and building-height limits may apply."))

    return SectionResult(
        section="surroundings",
        data={
            "rivers": river_list[:6],
            "ponds": ponds[:5],
            "buildings_on_land": building_count,
            "building_cover_pct": round(covered_share * 100),
            "nearest_roads": roads[:3],
            "worship": worship[:3],
            "heritage": heritage[:3],
            "green": green[:3],
            "power_lines": power[:2],
            "airport": airport,
            "setback_rules_reviewed": river_setbacks.LAST_REVIEWED,
        },
        findings=findings,
        sources=[
            Source(name="OpenStreetMap contributors, via Overpass API", url="https://www.openstreetmap.org/copyright",
                   note="Community-mapped. Rivers are mapped as centre lines, so banks are closer than shown."),
            Source(name="River setback rules", url=river_setbacks.SOURCE_URLS[0], note=river_setbacks.SOURCE_NOTE),
        ],
    )
