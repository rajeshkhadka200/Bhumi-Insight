"""
Market information for the land.

What we show, each clearly labelled:
  - official valuations (government minimum land rates) that cover the land,
  - asking prices from listings near it (a seller's price, not a sale),
  - measured facts that usually move prices: road access, road type,
    how built-up the area is, river setbacks.

Valuations and listings come from app/storage collection "valuations",
entered from published sources (see backend/README.md). We never estimate a
price ourselves: real sale prices in Nepal are not public, and registered
prices are often under-declared.
"""

from shapely.geometry import Point, shape

from app.analysis import nearby
from app.data_sources import overpass
from app.schemas.plot import PlotRequest
from app.schemas.results import Finding, SectionResult, Source
from app.storage import collection
from app.utils.geometry import distance_m

ASKING_SEARCH_M = 500
MAIN_ROADS = {"motorway", "trunk", "primary", "secondary"}


def _valuations(polygon) -> tuple[list[dict], list[dict]]:
    official, asking = [], []
    for doc in collection("valuations").all():
        try:
            area = shape(doc["area"]) if doc.get("area") else Point(doc["lng"], doc["lat"])
        except (KeyError, TypeError, ValueError):
            continue
        d = distance_m(polygon, area)
        entry = {k: doc.get(k) for k in ("kind", "label", "price_npr", "per", "date", "source_name", "source_url", "note")}
        entry["distance_m"] = round(d)
        if doc.get("kind") == "official" and area.intersects(polygon):
            official.append(entry)
        elif doc.get("kind") == "asking_price" and d <= ASKING_SEARCH_M:
            asking.append(entry)
    official.sort(key=lambda e: e.get("date") or "", reverse=True)
    asking.sort(key=lambda e: e["distance_m"])
    return official, asking


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()
    official, asking = _valuations(polygon)

    features = overpass.features_near(polygon)
    roads = [f for f in features if f.kind == "road" and f.tags.get("highway") in nearby.VEHICLE_ROADS]
    road_dist = sorted(((distance_m(polygon, f.geometry), f) for f in roads), key=lambda x: x[0])
    touching = [f for d, f in road_dist if d <= nearby.TOUCHING_M]
    main = [(d, f) for d, f in road_dist if f.tags.get("highway") in MAIN_ROADS]
    buildings = sum(1 for f in features if f.kind == "building" and distance_m(polygon, f.geometry) <= nearby.BUILDINGS_WITHIN_M)
    widths = [f.tags.get("width") for f in touching if f.tags.get("width")]

    factors = [
        {
            "label": "Vehicle road access",
            "value": "Touches a vehicle road" if touching else (f"Nearest vehicle road {round(road_dist[0][0])} m" if road_dist else "No vehicle road within 200 m"),
            "effect": "good" if touching else "poor",
            "note": "Land without a vehicle road usually sells well below land beside one.",
        },
        {
            "label": "Main road",
            "value": f"{round(main[0][0])} m to {main[0][1].name or 'a main road'}" if main else "None within 200 m",
            "effect": "good" if main and main[0][0] <= 100 else "neutral",
            "note": "Closeness to a main road raises commercial value.",
        },
        {
            "label": "Mapped road width",
            "value": f"{widths[0]} m" if widths else "Not mapped",
            "effect": "neutral",
            "note": "Measure on site: many areas require at least 6 m for building permits.",
        },
        {
            "label": "Buildings within 200 m",
            "value": str(buildings),
            "effect": "good" if buildings >= 100 else "neutral",
            "note": "A built-up area usually means services and demand.",
        },
    ]

    findings = []
    # LEGACY (2026-12-25): repeated the empty "Official valuation" box on the page, so removed.
    # if not official:
    #     findings.append(Finding(
    #         level="info",
    #         title="No official valuation entered for this area yet",
    #         detail="The Land Revenue Office publishes minimum land rates each fiscal year. Ask there for this ward's rate.",
    #         scope="locality", basis="official", confidence="high",
    #     ))
    if not touching:
        findings.append(Finding(
            level="caution",
            title="No vehicle road touches this land",
            detail="Check legal access (a registered road or right of way) before buying.",
            scope="parcel", basis="measured", confidence="medium",
        ))

    return SectionResult(
        section="market",
        data={
            "official": official,
            "asking": asking,
            "asking_search_m": ASKING_SEARCH_M,
            "factors": factors,
        },
        findings=findings,
        sources=[
            Source(name="Land Revenue Office minimum valuations (entered from published notices)", note="Shown only where entered."),
            Source(name="OpenStreetMap contributors (roads, buildings)", url="https://www.openstreetmap.org/copyright"),
        ],
    )
