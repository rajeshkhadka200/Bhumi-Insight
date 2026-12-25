"""
Recorded disasters around the land: floods, inundation, landslides, soil
erosion and heavy-rainfall damage, from Nepal's BIPAD Portal (2011 onward).

BIPAD places many incidents at the ward or tole rather than the exact spot,
so these are locality-level findings, never proof about this plot.
"""

from collections import Counter

from shapely.geometry import Point

from app.analysis.common import km_or_m
from app.data_sources import bipad
from app.schemas.plot import PlotRequest
from app.schemas.results import Finding, SectionResult, Source
from app.utils.geometry import distance_m

SEARCH_M = 1000
CLOSE_M = 300
MAX_LISTED = 12
WATER = {"Flood", "Inundation", "Heavy rainfall"}
SLOPE = {"Landslide", "Soil erosion"}


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()
    nearby = []
    for inc in bipad.valley_incidents():
        d = distance_m(polygon, Point(inc["lng"], inc["lat"]))
        if d <= SEARCH_M:
            nearby.append({**inc, "distance_m": round(d)})
    nearby.sort(key=lambda i: (i["date"], -i["distance_m"]), reverse=True)

    counts = Counter(i["hazard"] for i in nearby)
    close = [i for i in nearby if i["distance_m"] <= CLOSE_M]
    years = sorted({i["date"][:4] for i in nearby if i["date"]})

    findings = []
    close_water = [i for i in close if i["hazard"] in WATER]
    close_slope = [i for i in close if i["hazard"] in SLOPE]
    if close_water:
        findings.append(Finding(
            level="warning" if len(close_water) >= 2 else "caution",
            title=f"{len(close_water)} flood or waterlogging record{'s' if len(close_water) > 1 else ''} within {CLOSE_M} m",
            detail=f"Most recent: {close_water[0]['title']} ({close_water[0]['date']}). Ask neighbours how high the water reached.",
            scope="locality", basis="official", confidence="medium",
        ))
    if close_slope:
        findings.append(Finding(
            level="warning",
            title=f"Landslide or erosion recorded within {CLOSE_M} m",
            detail=f"{close_slope[0]['title']} ({close_slope[0]['date']}).",
            scope="locality", basis="official", confidence="medium",
        ))
    if nearby and not close:
        nearest = min(nearby, key=lambda i: i["distance_m"])
        findings.append(Finding(
            level="info",
            title=f"Nearest recorded incident is {km_or_m(nearest['distance_m'])} away",
            detail=f"{nearest['title']} ({nearest['date']}).",
            scope="locality", basis="official", confidence="medium",
        ))
    if not nearby:
        findings.append(Finding(
            level="good",
            title=f"No floods or landslides recorded within {km_or_m(SEARCH_M)} since 2011",
            detail="Based on government disaster records. Small events are often not recorded.",
            scope="locality", basis="official", confidence="medium",
        ))

    return SectionResult(
        section="hazards",
        data={
            "search_m": SEARCH_M,
            "close_m": CLOSE_M,
            "counts": dict(counts),
            "total": len(nearby),
            "first_year": years[0] if years else None,
            "last_year": years[-1] if years else None,
            "incidents": nearby[:MAX_LISTED],
        },
        findings=findings,
        sources=[Source(
            name="BIPAD Portal, Government of Nepal (disaster incidents)",
            url="https://bipadportal.gov.np/",
            note="Incidents since 2011. Locations are often the ward or tole, not the exact site.",
        )],
    )
