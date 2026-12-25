"""
The river checked by the app, whole, from OpenStreetMap (named in
RIVER_NAME / UPSTREAM_NAME below; the upstream part is mapped under an older name). This is the same data Mapcarta draws.

How each stretch is marked (the way Mapcarta and OpenStreetMap draw it):
  hidden  = tunnel=culvert / tunnel=yes / covered=yes  -> dotted line: the river
            runs covered, under roads, buildings or filled land
  open    = everything else                             -> solid line

What is kept:
  1. Every waterway in the valley matching RIVER_NAME or UPSTREAM_NAME.
  2. Of the UPSTREAM_NAME ones, only those joined to the main chain (another
     stream elsewhere could share the name).

Run once (or again to refresh):
    python -m ingest.river

Writes backend/data/river.geojson (lines + a "meta" block).
"""

import json
import re
from datetime import date

import requests
from pyproj import Geod

from app.config import BACKEND_DIR, OVERPASS_ENDPOINTS, USER_AGENT

OUT = BACKEND_DIR / "data" / "river.geojson"
VALLEY = (27.55, 85.17, 27.84, 85.57)  # south, west, north, east
RIVER_NAME = re.compile(r"tuku?chh?a|टुकुचा", re.I)
UPSTREAM_NAME = re.compile(r"ic?chh?umati|इच्छुमती", re.I)
HIDDEN_TUNNELS = {"culvert", "yes", "flooded"}

QUERY = """
[out:json][timeout:90];
way["waterway"]["name"~"tuku|icchu|ichhu|ichu|टुकुचा|इच्छुमती",i]({s},{w},{n},{e});
out body geom;
"""


def is_hidden(tags: dict) -> bool:
    return tags.get("tunnel") in HIDDEN_TUNNELS or tags.get("covered") == "yes"


def fetch() -> list[dict]:
    s, w, n, e = VALLEY
    query = QUERY.format(s=s, w=w, n=n, e=e)
    last = None
    for endpoint in OVERPASS_ENDPOINTS * 2:
        try:
            r = requests.post(endpoint, data={"data": query}, headers={"User-Agent": USER_AGENT}, timeout=120)
            r.raise_for_status()
            return r.json()["elements"]
        except Exception as exc:  # busy mirror: try the next one
            last = exc
    raise RuntimeError(f"Overpass unavailable: {last}")


def connected_to_river(ways: list[dict]) -> list[dict]:
    """Keep RIVER_NAME ways, plus UPSTREAM_NAME ways joined to them through shared nodes."""
    keep = {w["id"] for w in ways if RIVER_NAME.search(w["tags"].get("name", ""))}
    nodes = {n for w in ways if w["id"] in keep for n in w["nodes"]}
    grew = True
    while grew:
        grew = False
        for w in ways:
            if w["id"] not in keep and UPSTREAM_NAME.search(w["tags"].get("name", "")) and nodes.intersection(w["nodes"]):
                keep.add(w["id"])
                nodes.update(w["nodes"])
                grew = True
    return [w for w in ways if w["id"] in keep]


def main() -> None:
    geod = Geod(ellps="WGS84")
    ways = connected_to_river(fetch())
    if not ways:
        raise SystemExit("No river ways found; nothing written.")

    features = []
    totals = {"hidden_m": 0.0, "open_m": 0.0}
    for w in sorted(ways, key=lambda w: w["id"]):
        coords = [[p["lon"], p["lat"]] for p in w["geometry"]]
        length = geod.line_length([c[0] for c in coords], [c[1] for c in coords])
        hidden = is_hidden(w["tags"])
        totals["hidden_m" if hidden else "open_m"] += length
        features.append({
            "type": "Feature",
            "geometry": {"type": "LineString", "coordinates": coords},
            "properties": {
                "osm_id": w["id"],
                "name": w["tags"].get("name"),
                "hidden": hidden,
                "tunnel": w["tags"].get("tunnel"),
                "covered": w["tags"].get("covered"),
                "layer": w["tags"].get("layer"),
                "level": w["tags"].get("level"),
                "length_m": round(length, 1),
            },
        })

    OUT.write_text(json.dumps({
        "type": "FeatureCollection",
        "meta": {
            "dataset": "River lines, OpenStreetMap",
            "source_url": "https://www.openstreetmap.org/way/905751177",
            "licence": "© OpenStreetMap contributors, ODbL 1.0",
            "fetched": date.today().isoformat(),
            "rule": "hidden = tunnel=culvert|yes|flooded or covered=yes (drawn dotted on Mapcarta)",
            "pieces": len(features),
            "hidden_m": round(totals["hidden_m"]),
            "open_m": round(totals["open_m"]),
        },
        "features": features,
    }, ensure_ascii=False))
    print(f"Wrote {OUT.name}: {len(features)} pieces, {totals['hidden_m']:.0f} m hidden, {totals['open_m']:.0f} m open")


if __name__ == "__main__":
    main()
