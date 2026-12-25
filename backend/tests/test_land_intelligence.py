"""Offline tests for the land-intelligence checks (all outside services faked)."""

import pytest
from shapely.geometry import LineString, Point, Polygon

from app import config
# LEGACY (2026-12-25): agriculture, legal and news were removed; their tests are in legacy/v2_removed_tabs/tests/
from app.analysis import development, hazards, market
from app.data_sources.overpass import Feature
from app.schemas.plot import PlotRequest
from app.storage import collection
from tests.conftest import SMALL_PLOT

PLOT = PlotRequest(points=SMALL_PLOT)
POLY = PLOT.polygon()
C = POLY.centroid


def off(metres_north: float) -> float:
    return C.y + metres_north / 110_540


@pytest.fixture(autouse=True)
def tmp_storage(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "STORAGE_DIR", tmp_path)
    collection.cache_clear()
    yield
    collection.cache_clear()


# --- hazards ------------------------------------------------------------------

def test_hazards_close_flood_is_locality_finding(monkeypatch):
    incidents = [
        {"id": 1, "title": "Flood at X", "hazard": "Flood", "date": "2024-07-01", "lng": C.x, "lat": off(100), "place": "", "verified": True},
        {"id": 2, "title": "Flood at X", "hazard": "Flood", "date": "2023-07-01", "lng": C.x, "lat": off(150), "place": "", "verified": True},
        {"id": 3, "title": "Landslide far", "hazard": "Landslide", "date": "2020-07-01", "lng": C.x, "lat": off(5000), "place": "", "verified": True},
    ]
    monkeypatch.setattr(hazards.bipad, "valley_incidents", lambda: incidents)
    r = hazards.analyze(PLOT)
    assert r.data["total"] == 2 and r.data["counts"] == {"Flood": 2}
    assert r.findings[0].level == "warning" and r.findings[0].scope == "locality" and r.findings[0].basis == "official"
    assert r.data["incidents"][0]["date"] == "2024-07-01"


def test_hazards_none_nearby_is_good(monkeypatch):
    monkeypatch.setattr(hazards.bipad, "valley_incidents", lambda: [])
    r = hazards.analyze(PLOT)
    assert r.data["total"] == 0 and r.findings[0].level == "good"


# --- development ----------------------------------------------------------------

def test_development_proposed_road_through_land(monkeypatch):
    road = Feature("project", {"highway": "proposed", "proposed": "secondary", "name": "Outer Ring Road"},
                   LineString([(C.x - 0.001, C.y), (C.x + 0.001, C.y)]), "Outer Ring Road")
    site = Feature("construction_site", {"landuse": "construction"}, Point(C.x, off(300)).buffer(0.0002))
    monkeypatch.setattr(development.overpass, "planning_features_near", lambda p: [road, site])
    r = development.analyze(PLOT)
    p = r.data["projects"][0]
    assert p["type"] == "Main road" and p["status"] == "Proposed" and p["touching"]
    assert r.data["construction_sites"] == 1
    assert r.findings[0].level == "warning" and r.findings[0].scope == "parcel" and r.findings[0].basis == "reported"


def test_development_entered_project_keeps_its_source_and_status(monkeypatch):
    monkeypatch.setattr(development.overpass, "planning_features_near", lambda p: [])
    collection("projects").put("orr", {"name": "Outer Ring Road", "type": "Highway", "status": "approved",
                                       "basis": "official", "source_name": "Department of Roads", "source_url": "https://example.gov.np",
                                       "date": "2024-05-01", "lng": C.x, "lat": off(400)})
    collection("projects").put("bad", {"name": "No status", "lng": C.x, "lat": off(100)})
    collection("projects").put("far", {"name": "Far", "status": "proposed", "lng": C.x, "lat": off(9000)})
    r = development.analyze(PLOT)
    assert [p["name"] for p in r.data["projects"]] == ["Outer Ring Road"]
    p = r.data["projects"][0]
    assert p["status"] == "Approved" and p["source_name"] == "Department of Roads"
    assert r.findings[0].basis == "official" and r.findings[0].scope == "locality"


# --- market -------------------------------------------------------------------------

def test_market_uses_stored_valuations_and_never_estimates(monkeypatch):
    road = Feature("road", {"highway": "residential", "width": "6"}, LineString([(C.x - 0.001, off(2)), (C.x + 0.001, off(2))]))
    monkeypatch.setattr(market.overpass, "features_near", lambda p: [road])
    r = market.analyze(PLOT)
    assert r.data["official"] == [] and r.data["asking"] == []
    assert r.findings == []  # an empty valuation is shown by the page, not repeated as a finding
    assert r.data["factors"][0]["value"] == "Touches a vehicle road"

    area = Polygon([(C.x - 0.01, C.y - 0.01), (C.x + 0.01, C.y - 0.01), (C.x + 0.01, C.y + 0.01), (C.x - 0.01, C.y + 0.01)])
    collection("valuations").put("ktm-14", {"kind": "official", "label": "Ward 14 main road", "price_npr": 2500000, "per": "aana",
                                            "date": "2025-07-17", "source_name": "Malpot Kalimati", "area": area.__geo_interface__})
    collection("valuations").put("ad-1", {"kind": "asking_price", "label": "Listing", "price_npr": 4000000, "per": "aana",
                                          "lng": C.x, "lat": off(200)})
    collection("valuations").put("far", {"kind": "asking_price", "price_npr": 1, "per": "aana", "lng": C.x, "lat": off(5000)})
    r = market.analyze(PLOT)
    assert [v["label"] for v in r.data["official"]] == ["Ward 14 main road"]
    assert len(r.data["asking"]) == 1 and r.data["asking"][0]["distance_m"] > 150


# --- router default labels ----------------------------------------------------------------

def test_router_fills_default_scope_and_basis(client, tmp_cache, monkeypatch):
    from app.analysis import SECTIONS, SectionSpec
    from app.schemas.results import Finding, SectionResult

    def run(plot, key):
        return SectionResult(section="water", data={}, findings=[
            Finding(level="info", title="no labels"),
            Finding(level="info", title="own labels", scope="region", basis="estimate"),
        ])

    monkeypatch.setitem(SECTIONS, "water", SectionSpec("Water history", run, scope="parcel", basis="measured"))
    body = client.post("/api/analysis/water", json={"points": SMALL_PLOT}).json()
    assert (body["findings"][0]["scope"], body["findings"][0]["basis"]) == ("parcel", "measured")
    assert (body["findings"][1]["scope"], body["findings"][1]["basis"]) == ("region", "estimate")
