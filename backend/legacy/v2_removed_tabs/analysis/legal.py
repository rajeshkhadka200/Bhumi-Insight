"""
Land-use restrictions we can check from public data:
  - parcel:   is the land inside a river's no-build setback?
  - parcel:   is it inside a protected, heritage, military or airport zone?
  - locality: such zones close by

What we cannot check: ownership, government or guthi land, mortgages or
court cases for this parcel. Those need the Land Revenue Office (Malpot)
with the lalpurja and kitta number. The page says so.
"""

from app.analysis import nearby
from app.analysis.common import km_or_m
from app.data_sources import overpass
from app.rules.river_setbacks import LAST_REVIEWED
from app.schemas.plot import PlotRequest
from app.schemas.results import Finding, SectionResult, Source
from app.utils.geometry import distance_m

ZONE_LABELS = {
    "protected": "Protected area",
    "heritage": "Heritage site or monument zone",
    "military": "Military area",
    "airport": "Airport",
}
NEARBY_M = 300


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()

    rivers = nearby._rivers(polygon, [f for f in overpass.features_near(polygon) if f.kind == "waterway"])
    in_setback = [r for r in rivers if r["within_setback"]]

    zones, seen = [], set()
    for f in overpass.planning_features_near(polygon):
        if f.kind not in ZONE_LABELS:
            continue
        d = distance_m(polygon, f.geometry)
        inside = d == 0 and not polygon.disjoint(f.geometry)
        key = (f.kind, f.name)
        if key in seen or d > overpass.ZONE_SEARCH_M:
            continue
        seen.add(key)
        zones.append({"type": ZONE_LABELS[f.kind], "name": f.name, "distance_m": round(d), "inside": inside})
    zones.sort(key=lambda z: z["distance_m"])

    findings = []
    for r in in_setback:
        findings.append(Finding(
            level="warning",
            title=f"Inside the {r['setback_m']} m no-build setback of {r['name']}",
            detail="Building may not be allowed on part of this land. Setback rules are contested in court; confirm with the municipality.",
            scope="parcel", basis="official", confidence="medium",
        ))
    for z in zones:
        if z["inside"]:
            findings.append(Finding(
                level="warning",
                title=f"Inside a mapped {z['type'].lower()}",
                detail=f"{z['name'] or 'Unnamed'}. Building permits here usually have extra conditions.",
                scope="parcel", basis="reported", confidence="low",
            ))
        elif z["distance_m"] <= NEARBY_M:
            findings.append(Finding(
                level="caution",
                title=f"{z['type']} {km_or_m(z['distance_m'])} away",
                detail=f"{z['name'] or 'Unnamed'}. Height or design limits can apply near such zones.",
                scope="locality", basis="reported", confidence="low",
            ))
    if not findings:
        findings.append(Finding(
            level="good",
            title="No mapped setback or restricted zone affects this land",
            detail="Based on OpenStreetMap and the river setback rules we track.",
            scope="parcel", basis="measured", confidence="medium",
        ))

    return SectionResult(
        section="legal",
        data={
            "rivers": rivers,
            "setback_rules_reviewed": LAST_REVIEWED,
            "zones": zones,
            "zone_search_m": overpass.ZONE_SEARCH_M,
            "not_checked": [
                "Who owns the land, and whether it is government (sarkari) or guthi land",
                "Mortgages, liens or freezes on the land ownership certificate (lalpurja)",
                "Court cases about this specific parcel (kitta number)",
                "Whether the boundary on the ground matches the cadastral map",
            ],
            "where_to_check": "Land Revenue Office (Malpot) and Survey Office, with the lalpurja and kitta number.",
        },
        findings=findings,
        sources=[
            Source(name="River setback rules (Kathmandu Valley)", note=f"Last reviewed {LAST_REVIEWED}."),
            Source(name="OpenStreetMap contributors (zones and rivers)", url="https://www.openstreetmap.org/copyright"),
        ],
    )
