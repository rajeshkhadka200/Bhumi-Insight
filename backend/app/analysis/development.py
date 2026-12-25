"""
Development around the land: roads, railways and sites under construction or
proposed, as mapped on OpenStreetMap.

OpenStreetMap is mapped by volunteers. A "proposed" road means someone mapped
a plan; it is not proof that a project is approved or funded.

Also reads hand-entered projects from app/storage collection "projects"
(entered from government notices, tenders or reports; see backend/README.md).
Each keeps its own status, source and date, so status is only ever shown
with a source behind it.
"""

from shapely.geometry import Point, shape

from app.analysis.common import km_or_m
from app.data_sources import overpass
from app.schemas.plot import PlotRequest
from app.schemas.results import Finding, SectionResult, Source
from app.storage import collection
from app.utils.geometry import distance_m

TOUCHING_M = 15
STATUSES = {"proposed": "Proposed", "approved": "Approved", "funded": "Funded", "tendered": "Tendered",
            "ongoing": "Under construction", "completed": "Completed"}
MAX_LISTED = 15

ROAD_CLASS = {
    "motorway": "highway", "trunk": "highway", "primary": "main road", "secondary": "main road",
    "tertiary": "local road", "residential": "residential road", "unclassified": "local road",
}


def _label(tags: dict) -> tuple[str, str]:
    """(type label, status) for a project."""
    if tags.get("highway") in ("construction", "proposed"):
        status = "Under construction" if tags["highway"] == "construction" else "Proposed"
        road = ROAD_CLASS.get(tags.get(tags["highway"]) or "", "road")
        return road.capitalize(), status
    if tags.get("railway") in ("construction", "proposed"):
        return "Railway", "Under construction" if tags["railway"] == "construction" else "Proposed"
    if tags.get("building") == "construction":
        return "Building", "Under construction"
    return "Construction site", "Under construction"


def _entered_projects(polygon) -> list[dict]:
    """Hand-entered projects within the search distance."""
    found = []
    for doc in collection("projects").all():
        try:
            geom = shape(doc["geometry"]) if doc.get("geometry") else Point(doc["lng"], doc["lat"])
        except (KeyError, TypeError, ValueError):
            continue
        d = distance_m(polygon, geom)
        if d > overpass.PLANNING_SEARCH_M or doc.get("status") not in STATUSES:
            continue
        found.append({
            "name": doc.get("name"),
            "type": doc.get("type") or "Project",
            "status": STATUSES[doc["status"]],
            "distance_m": round(d),
            "touching": d <= TOUCHING_M,
            "source_name": doc.get("source_name"),
            "source_url": doc.get("source_url"),
            "date": doc.get("date"),
            "basis": doc.get("basis") or "reported",
        })
    return found


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()
    features = [f for f in overpass.planning_features_near(polygon) if f.kind in ("project", "construction_site")]

    items, seen = [], set()
    for f in sorted(features, key=lambda f: distance_m(polygon, f.geometry)):
        kind, status = _label(f.tags)
        key = (f.name or f"{kind}-{status}", kind, status) if f.name else (id(f),)
        if key in seen:
            continue
        seen.add(key)
        d = distance_m(polygon, f.geometry)
        items.append({
            "name": f.name,
            "type": kind,
            "status": status,
            "distance_m": round(d),
            "touching": d <= TOUCHING_M,
        })
    # LEGACY (2026-12-25): OpenStreetMap projects only.
    # projects = [i for i in items if i["type"] not in ("Building", "Construction site")]
    mapped = [dict(i, source_name="OpenStreetMap", basis="reported") for i in items if i["type"] not in ("Building", "Construction site")]
    projects = sorted(_entered_projects(polygon) + mapped, key=lambda p: p["distance_m"])
    sites = [i for i in items if i["type"] in ("Building", "Construction site")]

    findings = []
    through = [p for p in projects if p["touching"]]
    if through:
        p = through[0]
        findings.append(Finding(
            level="warning",
            title=f"A {p['status'].lower()} {p['type'].lower()} is mapped through or next to this land",
            detail="Part of the land may be needed for the road. Check the road's planned width at the municipality.",
            scope="parcel", basis=p["basis"], confidence="low" if p["basis"] == "reported" else "medium",
        ))
    elif projects:
        p = projects[0]
        findings.append(Finding(
            level="info",
            title=f"{p['status']} {p['type'].lower()} {km_or_m(p['distance_m'])} away",
            detail=(p["name"] or "Unnamed") + ". New roads usually raise access and land values nearby.",
            scope="locality", basis=p["basis"], confidence="low" if p["basis"] == "reported" else "medium",
        ))
    if len(sites) >= 3:
        findings.append(Finding(
            level="info",
            title=f"{len(sites)} construction sites mapped nearby",
            detail="Active building suggests the area is developing.",
            scope="locality", basis="reported", confidence="low",
        ))

    return SectionResult(
        section="development",
        data={
            "search_m": overpass.PLANNING_SEARCH_M,
            "projects": projects[:MAX_LISTED],
            "construction_sites": len(sites),
            "nearest_site_m": sites[0]["distance_m"] if sites else None,
        },
        findings=findings,
        sources=[
            Source(
                name="OpenStreetMap contributors (construction and proposed features)",
                url="https://www.openstreetmap.org/copyright",
                note="Mapped by volunteers; 'proposed' is not proof of approval or funding.",
            ),
            Source(name="Entered project list (government notices, tenders, reports)", note="Each project links its own source."),
        ],
    )
