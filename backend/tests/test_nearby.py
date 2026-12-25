"""Nearby (2026-12-26): hospitals and schools within 500 m, and the Ring Road. OpenStreetMap faked."""

from shapely.geometry import Point, Polygon

from app.analysis import nearby
from app.data_sources.overpass import Feature
from app.schemas.plot import PlotRequest

M_PER_DEG_LNG = 98_700  # at about 27.7° N


def square(lat, lng, d=0.0002):
    return PlotRequest(points=[[lat - d, lng - d], [lat + d, lng - d], [lat + d, lng + d], [lat - d, lng + d]])


NEW_ROAD = square(27.7030, 85.3110)       # inside the Ring Road
BHAKTAPUR = square(27.6710, 85.4298)      # outside
KALANKI = square(27.6934, 85.2814)        # on the Ring Road


def east(plot, metres, kind, name=None, area=False):
    """A place `metres` east of the plot's east edge."""
    poly = plot.polygon()
    x = poly.bounds[2] + metres / M_PER_DEG_LNG
    y = poly.centroid.y
    geom = Polygon([(x, y - 0.0001), (x + 0.0002, y - 0.0001), (x + 0.0002, y + 0.0001), (x, y + 0.0001)]) if area else Point(x, y)
    return Feature(kind, {}, geom, name)


def run(monkeypatch, plot, features):
    monkeypatch.setattr(nearby.overpass, "amenities_near", lambda p, m: features)
    return nearby.analyze(plot).data


def test_only_within_500_m_sorted_with_distance(monkeypatch):
    d = run(monkeypatch, NEW_ROAD, [
        east(NEW_ROAD, 300, "hospital", "Bir Hospital"),
        east(NEW_ROAD, 120, "school", "Durbar High School", area=True),
        east(NEW_ROAD, 450, "college", "Tri-Chandra College"),
        east(NEW_ROAD, 700, "hospital", "Too far"),
        east(NEW_ROAD, 520, "university", "Also too far"),
    ])
    assert d["radius_m"] == 500
    assert [h["name"] for h in d["hospitals"]] == ["Bir Hospital"]
    assert [(s["name"], s["type"]) for s in d["schools"]] == [("Durbar High School", "School"), ("Tri-Chandra College", "College")]
    assert abs(d["hospitals"][0]["distance_m"] - 300) <= 10
    assert abs(d["schools"][0]["distance_m"] - 120) <= 10


def test_same_place_mapped_twice_counts_once(monkeypatch):
    d = run(monkeypatch, NEW_ROAD, [east(NEW_ROAD, 200, "school", "Kanya School"), east(NEW_ROAD, 150, "school", "Kanya school", area=True)])
    assert len(d["schools"]) == 1 and abs(d["schools"][0]["distance_m"] - 150) <= 10


def test_unnamed_and_overlapping(monkeypatch):
    on_land = Feature("hospital", {}, NEW_ROAD.polygon().centroid, None)
    d = run(monkeypatch, NEW_ROAD, [on_land, east(NEW_ROAD, 50, "school")])
    assert d["hospitals"] == [{"name": "Unnamed hospital", "type": "Hospital", "distance_m": 0}]
    assert d["schools"][0]["name"] == "Unnamed school"


def test_none_nearby(monkeypatch):
    d = run(monkeypatch, NEW_ROAD, [])
    assert d["hospitals"] == [] and d["schools"] == []


def test_ring_road_inside_outside_and_on(monkeypatch):
    inside = run(monkeypatch, NEW_ROAD, [])["ring_road"]
    outside = run(monkeypatch, BHAKTAPUR, [])["ring_road"]
    on = run(monkeypatch, KALANKI, [])["ring_road"]
    assert inside["position"] == "inside" and 1500 < inside["distance_m"] < 3000
    assert outside["position"] == "outside" and outside["distance_m"] > 5000
    assert on["distance_m"] < 30
