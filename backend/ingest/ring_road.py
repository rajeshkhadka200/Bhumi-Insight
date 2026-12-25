"""
Kathmandu Ring Road (NH39) from OpenStreetMap: the road line, and the area it
encloses (used to tell whether a plot is inside or outside the Ring Road).

Source: OpenStreetMap route relation 15099646 "Kathmandu Ring Road" (NH39,
Wikidata Q7334739), © OpenStreetMap contributors, ODbL.

Run once (or again to refresh):
    python -m ingest.ring_road

Writes backend/data/ring_road.geojson with two features:
  role=road    the carriageways as lines
  role=inside  the area inside the ring (holes filled)
"""

import json
from datetime import date

import requests
from pyproj import Geod
from shapely.geometry import LineString, Polygon, mapping
from shapely.ops import polygonize, unary_union

from app.config import BACKEND_DIR, OVERPASS_ENDPOINTS, USER_AGENT

OUT = BACKEND_DIR / "data" / "ring_road.geojson"
RELATION_ID = 15099646
QUERY = f"[out:json][timeout:90];relation({RELATION_ID});way(r);out geom;"


def fetch() -> list[dict]:
    last = None
    for endpoint in OVERPASS_ENDPOINTS * 2:
        try:
            r = requests.post(endpoint, data={"data": QUERY}, headers={"User-Agent": USER_AGENT}, timeout=120)
            r.raise_for_status()
            return r.json()["elements"]
        except Exception as exc:  # busy mirror: try the next one
            last = exc
    raise RuntimeError(f"Overpass unavailable: {last}")


def main() -> None:
    ways = [w for w in fetch() if w["type"] == "way" and len(w.get("geometry") or []) >= 2]
    lines = [LineString([(p["lon"], p["lat"]) for p in w["geometry"]]) for w in ways]
    road = unary_union(lines)
    rings = list(polygonize(road))
    if not rings:
        raise SystemExit("The Ring Road lines don't close into a loop; nothing written.")
    largest = max(rings, key=lambda p: p.area)
    inside = Polygon(largest.exterior)  # fill holes left by the two carriageways and junctions

    geod = Geod(ellps="WGS84")
    length_km = sum(geod.line_length(*l.xy) for l in lines) / 1000
    area_km2 = abs(geod.geometry_area_perimeter(inside)[0]) / 1e6

    OUT.write_text(json.dumps({
        "type": "FeatureCollection",
        "meta": {
            "dataset": "Kathmandu Ring Road (NH39), OpenStreetMap",
            "source_url": f"https://www.openstreetmap.org/relation/{RELATION_ID}",
            "licence": "© OpenStreetMap contributors, ODbL 1.0",
            "fetched": date.today().isoformat(),
            "ways": len(ways),
            "mapped_length_km": round(length_km, 1),
            "inside_area_km2": round(area_km2, 1),
        },
        "features": [
            {"type": "Feature", "properties": {"role": "road"}, "geometry": mapping(road)},
            {"type": "Feature", "properties": {"role": "inside"}, "geometry": mapping(inside)},
        ],
    }))
    print(f"Wrote {OUT.name}: {len(ways)} ways, {length_km:.1f} km of carriageway, {area_km2:.1f} km² inside")


if __name__ == "__main__":
    main()
