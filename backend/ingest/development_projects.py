import json
from datetime import date

import requests
from shapely.geometry import LineString, Point, Polygon, mapping, shape
from shapely.ops import linemerge, nearest_points, polygonize, substring, unary_union

from app.config import BACKEND_DIR, OVERPASS_ENDPOINTS, USER_AGENT
from app.utils.geometry import to_lnglat, to_metric

OUT = BACKEND_DIR / "data" / "development_projects.geojson"
RING_ROAD = BACKEND_DIR / "data" / "ring_road.geojson"
OSRM = "https://router.project-osrm.org/route/v1/driving/{a};{b}?overview=full&geometries=geojson"

# Places, from OpenStreetMap (Nominatim), looked up 2026-12-26.
KALANKI = (27.69332, 85.28167)
BASUNDHARA = (27.74224, 85.33262)
CHAPPAL_KARKHANA = (27.73492, 85.34240)
DHOBIKHOLA_BRIDGE = (27.72875, 85.35004)  # Dhalane Dhobikhola bridge on the Ring Road
SURYABINAYAK = (27.66755, 85.40341)
SANGA = (27.64047, 85.48223)
SATDOBATO = (27.65895, 85.32324)
EKANTAKUNA = (27.66664, 85.30831)
CHABAHIL = (27.71718, 85.34666)
SUNDARIJAL = (27.75801, 85.41919)
TRIPURESHWOR = (27.69259, 85.31552)
MAITIGHAR = (27.69435, 85.31984)
THAPATHALI = (27.69159, 85.32014)
TOKHA = (27.74557, 85.32643)

KP = "The Kathmandu Post"
PROJECTS = [
    {
        "id": "ring-road-kalanki-basundhara",
        "name": "Ring Road widening, Kalanki–Basundhara (second phase)",
        "type": "Road widening",
        "status": "approved",
        "status_note": "Nepal–China agreement signed 29 Apr 2026; widening had not started as of 19 Nov 2026.",
        "cost": "About Rs 11 billion (Chinese grant)",
        "agency": None,
        "completion": None,
        "length_km": 8.2,
        "where": ("ring_road", KALANKI, BASUNDHARA),
        "precision": "exact",
        "sources": [
            (KP, "2026-11-19", "Long-awaited Ring Road's Kalanki–Basundhara section widening yet to take off",
             "https://kathmandupost.com/money/2026/11/19/long-awaited-ring-road-s-kalanki-basundhara-section-widening-yet-to-take-off"),
            (KP, "2026-04-29", "Nepal, China sign agreement for second phase of Ring Road expansion",
             "https://kathmandupost.com/national/2026/04/29/nepal-china-sign-agreement-for-second-phase-of-ring-road-expansion"),
        ],
    },
    {
        "id": "ring-road-chappal-karkhana-dhobikhola",
        "name": "Ring Road widening, Chappal Karkhana–Dhobikhola",
        "type": "Road widening",
        "status": "tendered",
        "status_note": "Put out to bid in July 2026; work was expected to start before Dashain.",
        "cost": None,
        "agency": None,
        "completion": None,
        "length_km": 1,
        "where": ("ring_road", CHAPPAL_KARKHANA, DHOBIKHOLA_BRIDGE),
        "precision": "exact",
        "sources": [
            (KP, "2026-07-26", "Ring Road's Chappal Karkhana-Dhobikhola section set for widening",
             "https://kathmandupost.com/valley/2026/07/26/ring-road-s-chappal-karkhana-dhobikhola-section-set-for-widening"),
        ],
    },
    {
        "id": "suryabinayak-dhulikhel-road",
        "name": "Suryabinayak–Dhulikhel road expansion (Araniko Highway)",
        "type": "Road widening",
        "status": "ongoing",
        "status_note": "About 55% complete (Nov 2026); deadline extended to mid-March 2027.",
        "cost": None,
        "agency": None,
        "completion": "Mid-March 2027 (extended deadline)",
        "length_km": None,
        "where": ("route", SURYABINAYAK, SANGA),  # the valley part; the road continues to Dhulikhel
        "precision": "exact",
        "sources": [
            ("Khabarhub", "2026-11", "Four years on, Suryabinayak-Dhulikhel road expansion remains incomplete",
             "https://english.khabarhub.com/2026/27/577237/"),
        ],
    },
    {
        "id": "sanga-underpass",
        "name": "Sanga underpass",
        "type": "Underpass",
        "status": "ongoing",
        "status_note": "About 90–95% complete (May–July 2026), part of the Suryabinayak–Dhulikhel expansion.",
        "cost": None,
        "agency": None,
        "completion": None,
        "length_km": None,
        "where": ("point", *SANGA),
        "precision": "approximate",
        "sources": [
            ("Nepalnews", "2026-07", "Sanga underpass nears completion, promising smoother entry to Kathmandu",
             "https://english.nepalnews.com/s/gallery/sanga-underpass-nears-completion-promising-smoother-entry-to-kathmandu-photo-feature/"),
        ],
    },
    {
        "id": "satdobato-underpass",
        "name": "Satdobato underpass",
        "type": "Underpass",
        "status": "funded",
        "status_note": "Budgeted for FY 2083/84 (2026/27); construction aimed to take 3–4 years.",
        "cost": None,
        "agency": None,
        "completion": None,
        "length_km": None,
        "where": ("point", *SATDOBATO),
        "precision": "approximate",
        "sources": [
            ("Ratopati", "2026-06", "Government to build underpass and overpass at Satdobato and Ekantakuna",
             "https://english.ratopati.com/story/68190/underpasses-and-overpasses-are-being-built-at-satdobato-and-ekantakuna-to-reduce-traffic-congestion-in-kathmandu"),
        ],
    },
    {
        "id": "ekantakuna-overpass",
        "name": "Ekantakuna overpass",
        "type": "Overpass",
        "status": "funded",
        "status_note": "Budgeted for FY 2083/84 (2026/27); construction aimed to take 3–4 years.",
        "cost": None,
        "agency": None,
        "completion": None,
        "length_km": None,
        "where": ("point", *EKANTAKUNA),
        "precision": "approximate",
        "sources": [
            ("Ratopati", "2026-06", "Government to build underpass and overpass at Satdobato and Ekantakuna",
             "https://english.ratopati.com/story/68190/underpasses-and-overpasses-are-being-built-at-satdobato-and-ekantakuna-to-reduce-traffic-congestion-in-kathmandu"),
        ],
    },
    {
        "id": "kathmandu-terai-fast-track",
        "name": "Kathmandu–Terai/Madhes Fast Track (expressway)",
        "type": "Expressway",
        "status": "ongoing",
        "status_note": "Reported 50.54% complete (17 Oct 2026); new deadline mid-April 2029. From a project tracker blog, not an official source.",
        "cost": None,
        "agency": None,
        "completion": "Mid-April 2029 (reported)",
        "length_km": None,
        "where": ("osm", 'way["highway"="construction"]["name"~"तराई एक्सप्रेसवे|Terai Expressway",i](27.55,85.17,27.84,85.57);'),
        "precision": "exact",
        "sources": [
            ("NepaliBoard", "2026-10", "Nepal Megaprojects Tracker: Fast Track, Nagdhunga Tunnel, Highways and Airports (2026)",
             "https://nepaliboard.com/blog/nepal-megaprojects-tracker.html"),
            ("Onlinekhabar English", "2026-12-04", "Nepal to showcase 23 major infrastructure projects at investment summit next week",
             "https://english.onlinekhabar.com/investment-summit-next-projects.html"),
        ],
    },
    {
        "id": "bhrikutimandap-convention-hub",
        "name": "Global Convention and Digital Hub, Bhrikutimandap",
        "type": "Convention centre and tech hub",
        "status": "proposed",
        "status_note": "Presented to investors at the Nepal Infrastructure Summit (9–10 Dec 2026), public-private partnership.",
        "cost": "Rs 50 billion",
        "agency": None,
        "completion": None,
        "length_km": None,
        "where": ("osm", "way(120392239);"),  # "Bhrikuti Mandap Park", the Bhrikutimandap grounds in OpenStreetMap
        "precision": "approximate",
        "sources": [
            ("Onlinekhabar English", "2026-12-04", "Nepal to showcase 23 major infrastructure projects at investment summit next week",
             "https://english.onlinekhabar.com/investment-summit-next-projects.html"),
        ],
    },
    {
        "id": "tia-new-terminal",
        "name": "New terminal building, Tribhuvan International Airport",
        "type": "Airport",
        "status": "proposed",
        "status_note": "Presented to investors at the Nepal Infrastructure Summit (9–10 Dec 2026).",
        "cost": "About Rs 51.95 billion",
        "agency": "Civil Aviation Authority of Nepal",
        "completion": None,
        "length_km": None,
        "where": ("osm", 'nwr["aeroway"="aerodrome"]["iata"="KTM"];'),
        "precision": "exact",  # the airport grounds; the terminal's exact site isn't stated
        "sources": [
            ("The Himalayan Times", "2026-12-09", "Govt pitches 47 projects to investors as Infrastructure Summit opens",
             "https://thehimalayantimes.com/ampArticle/1041179"),
        ],
    },
    {
        "id": "chhahare-tokha-tunnel",
        "name": "Tunnel from Tokha to Chhahare Satellite and Logistics City",
        "type": "Tunnel",
        "status": "proposed",
        "status_note": "A 4.2 km tunnel \"from Tokha\" is part of the proposed Chhahare city, presented at the Nepal Infrastructure Summit.",
        "cost": "Rs 50 billion (whole Chhahare city)",
        "agency": "Kathmandu Valley Development Authority (presenter)",
        "completion": None,
        "length_km": 4.2,
        "where": ("point", *TOKHA),
        "precision": "area",  # only "from Tokha" is stated
        "sources": [
            ("Onlinekhabar English", "2026-12-04", "Nepal to showcase 23 major infrastructure projects at investment summit next week",
             "https://english.onlinekhabar.com/investment-summit-next-projects.html"),
            ("The Himalayan Times", "2026-12-09", "Govt pitches 47 projects to investors as Infrastructure Summit opens",
             "https://thehimalayantimes.com/ampArticle/1041179"),
        ],
    },
    {
        "id": "chabahil-sundarijal-road",
        "name": "Chabahil–Sundarijal road expansion",
        "type": "Road widening",
        "status": "ongoing",
        "status_note": "In Nov 2025 the urban development minister asked for the remaining bridges to be taken forward immediately.",
        "cost": None,
        "agency": None,
        "completion": None,
        "length_km": None,
        "where": ("route", CHABAHIL, SUNDARIJAL),
        "precision": "exact",
        "sources": [
            ("Kantipur", "2025-11-15", "Minister Ghising inspects sewage management and road upgrading in Bagmati 'Corridor' area",
             "https://ekantipur.com/national/2025/11/15/en/minister-ghising-inspects-sewage-management-and-road-upgrading-in-bagmati-corridor-area-34-26.html"),
        ],
    },
    {
        "id": "tripureshwor-maitighar-elevated",
        "name": "Tripureshwor–Maitighar elevated road",
        "type": "Elevated road",
        "status": "proposed",
        "status_note": "One of 13 road projects in the Kathmandu Valley transport master plan (July 2026).",
        "cost": None,
        "agency": None,
        "completion": None,
        "length_km": None,
        "where": ("route", TRIPURESHWOR, MAITIGHAR),
        "precision": "approximate",
        "sources": [
            ("Clickmandu", "2026-07", "Massive 188 billion rupees master plan unveiled to transform Kathmandu Valley's transport infrastructure",
             "https://english.clickmandu.com/2026/07/10544/"),
        ],
    },
    {
        "id": "thapathali-tripureshwor-corridor",
        "name": "Bagmati river corridor, Thapathali–Tripureshwor",
        "type": "River corridor road",
        "status": "proposed",
        "status_note": "Proposed in the Kathmandu Valley transport master plan (Aug 2026).",
        "cost": None,
        "agency": None,
        "completion": None,
        "length_km": None,
        "where": ("river", "Bagmati", THAPATHALI, TRIPURESHWOR),
        "precision": "approximate",
        "sources": [
            (KP, "2026-08-06", "New Kathmandu transport master plan proposes metro rail linking Ratna Park and Bhaktapur",
             "https://kathmandupost.com/national/2026/08/06/new-kathmandu-transport-master-plan-proposes-metro-rail-linking-ratna-park-and-bhaktapur"),
        ],
    },
]

# Read, but not put on the map: why each was left out.
SKIPPED = [
    ("Kathmandu Valley Metro Rail (first section of 62.5 km)", "Route and stations not stated; plans changed several times in 2026."),
    ("Kathmandu Outer Ring Road", "No current alignment or status found."),
    ("Chabahil–Bagmati elevated road (3.4 km)", "End point at the Bagmati not stated."),
    ("Chandragiri–Chitlang–Palung–Chitwan Fast Track", "Start point in the valley not stated."),
    ("KMC hospital (multi-year plan)", "Site not stated."),
    ("Maheshphant Satellite IT City", "In Dhading, outside the valley."),
    ("Manedobhan Eco-Town", "Near Panauti, Kavre, outside the valley."),
    ("Sisneri Bulk Drinking Water Project", "Location not stated; Sisneri is in Makwanpur."),
    ("Nagdhunga tunnel", "Completed (inaugurated 27 Jul 2026)."),
    ("Gwarko flyover", "Completed."),
]


def overpass(query: str) -> list[dict]:
    body = f"[out:json][timeout:90];({query});out geom;"
    last = None
    for endpoint in OVERPASS_ENDPOINTS * 2:
        try:
            r = requests.post(endpoint, data={"data": body}, headers={"User-Agent": USER_AGENT}, timeout=120)
            r.raise_for_status()
            return r.json()["elements"]
        except Exception as exc:  # busy mirror: try the next one
            last = exc
    raise RuntimeError(f"Overpass unavailable: {last}")


def element_geometry(e: dict):
    if e["type"] == "node":
        return Point(e["lon"], e["lat"])
    if e["type"] == "way":
        coords = [(p["lon"], p["lat"]) for p in e.get("geometry", [])]
        closed = len(coords) >= 4 and coords[0] == coords[-1]
        return Polygon(coords) if closed and e.get("tags", {}).get("highway") is None else LineString(coords)
    lines = [LineString([(p["lon"], p["lat"]) for p in m["geometry"]]) for m in e.get("members", [])
             if m.get("type") == "way" and len(m.get("geometry") or []) >= 2]
    polys = list(polygonize(lines))
    return unary_union(polys) if polys else unary_union(lines)


def section(line, a, b):
    """The part of `line` between the points nearest to a and b (lat, lng), in lng/lat."""
    m = to_metric(line)
    da, db = (m.project(to_metric(Point(p[1], p[0]))) for p in (a, b))
    part = substring(m, min(da, db), max(da, db))
    if m.is_ring and (max(da, db) - min(da, db)) > m.length / 2:  # take the shorter way round a loop
        part = linemerge([substring(m, max(da, db), m.length), substring(m, 0, min(da, db))])
    return to_lnglat(part)


def resolve(where):
    kind = where[0]
    if kind == "point":
        return Point(where[2], where[1])
    if kind == "ring_road":
        inside = next(f for f in json.loads(RING_ROAD.read_text())["features"] if f["properties"]["role"] == "inside")
        return section(shape(inside["geometry"]).exterior, where[1], where[2])
    if kind == "route":
        a, b = where[1], where[2]
        r = requests.get(OSRM.format(a=f"{a[1]},{a[0]}", b=f"{b[1]},{b[0]}"), headers={"User-Agent": USER_AGENT}, timeout=60)
        r.raise_for_status()
        return shape(r.json()["routes"][0]["geometry"])
    if kind == "river":
        name, a, b = where[1], where[2], where[3]
        q = f'way["waterway"="river"]["name"~"{name}|बागमती",i](27.66,85.28,27.72,85.36);'
        river = linemerge(unary_union([element_geometry(e) for e in overpass(q)]))
        if river.geom_type == "MultiLineString":  # use the piece that passes both places
            pa, pb = Point(a[1], a[0]), Point(b[1], b[0])
            river = min(river.geoms, key=lambda g: g.distance(pa) + g.distance(pb))
        return section(river, a, b)
    if kind == "osm":
        geoms = [element_geometry(e) for e in overpass(where[1])]
        if not geoms:
            raise SystemExit(f"Nothing in OpenStreetMap for {where[1]!r}")
        return unary_union(geoms)
    raise ValueError(kind)


def main() -> None:
    features = []
    for p in PROJECTS:
        geom = resolve(p["where"])
        props = {k: v for k, v in p.items() if k not in ("where", "sources")}
        props["sources"] = [{"name": n, "date": d, "title": t, "url": u} for n, d, t, u in p["sources"]]
        features.append({"type": "Feature", "geometry": mapping(geom), "properties": props})
        print(f"{p['id']:40} {geom.geom_type:18} {round(to_metric(geom).length)} m long")

    OUT.write_text(json.dumps({
        "type": "FeatureCollection",
        "meta": {
            "dataset": "Kathmandu Valley development projects, from news reports",
            "compiled": date.today().isoformat(),
            "statuses": ["proposed", "approved", "funded", "tendered", "ongoing"],
            "map_data": "Locations from OpenStreetMap (© OpenStreetMap contributors, ODbL) and OSRM routing.",
            "skipped": [{"name": n, "reason": r} for n, r in SKIPPED],
        },
        "features": features,
    }, ensure_ascii=False))
    print(f"Wrote {len(features)} projects to {OUT}")


if __name__ == "__main__":
    main()
