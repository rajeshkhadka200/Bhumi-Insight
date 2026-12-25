"""LEGACY (2026-12-25): tests for the removed Farming, Legal and News checks.
Rename to test_*.py and move into tests/ after restoring the modules."""



import pytest
from shapely.geometry import LineString, Point, Polygon

from app import config
from app.analysis import agriculture, legal, news  # restore these modules into app/analysis first
from app.data_sources.overpass import Feature
from app.data_sources.planetary_computer import DataSourceError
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


# --- legal ------------------------------------------------------------------------

def test_legal_setback_and_zone(monkeypatch):
    river = Feature("waterway", {"waterway": "river", "name": "Bagmati River"},
                    LineString([(C.x - 0.01, off(5)), (C.x + 0.01, off(5))]), "Bagmati River")
    building = Feature("building", {"building": "yes"}, Point(C.x, off(40)).buffer(0.0001))
    zone = Feature("heritage", {"heritage": "1", "name": "Old temple zone"}, POLY.buffer(0.001), "Old temple zone")
    monkeypatch.setattr(legal.overpass, "features_near", lambda p: [river, building])
    monkeypatch.setattr(legal.overpass, "planning_features_near", lambda p: [zone])
    r = legal.analyze(PLOT)
    assert [x["name"] for x in r.data["rivers"]] == ["Bagmati River"]  # buildings are not rivers
    titles = [f.title for f in r.findings]
    assert any("setback of Bagmati River" in t for t in titles)
    assert any("heritage" in t.lower() for t in titles)
    assert all(f.scope == "parcel" for f in r.findings)
    assert r.data["not_checked"]


# --- agriculture ----------------------------------------------------------------------

def test_agriculture_rates_factors_and_survives_failures(monkeypatch):
    monkeypatch.setattr(agriculture, "_slope", lambda p: 3.0)
    monkeypatch.setattr(agriculture.soilgrids, "topsoil", lambda x, y: {
        "phh2o": {"value": 6.2}, "soc": {"value": 18.0}, "clay": {"value": 22.0}, "sand": {"value": 30.0}})
    monkeypatch.setattr(agriculture.open_meteo, "temperature_summary", lambda y, x: {
        "period": "2015–2024", "annual_mean_c": 18.4, "coldest_month_mean_c": 10.0, "warmest_month_mean_c": 24.0, "frost_days_per_year": 2})
    monkeypatch.setattr(agriculture, "_water", lambda p: {"name": "Canal", "type": "canal", "distance_m": 120})

    def broken(p):
        raise DataSourceError("land cover down")

    monkeypatch.setattr(agriculture, "_current_cover", broken)
    r = agriculture.analyze(PLOT)
    assert r.data["overall"] == "favourable"
    assert {f["label"] for f in r.data["factors"]} >= {"Slope", "Soil pH", "Temperature", "Water nearby"}
    assert r.findings[0].basis == "estimate"


def test_agriculture_no_soil_data_is_unknown_not_bad(monkeypatch):
    monkeypatch.setattr(agriculture, "_slope", lambda p: 30.0)
    monkeypatch.setattr(agriculture.soilgrids, "topsoil", lambda x, y: {"phh2o": {"value": None}, "soc": {"value": None}})
    monkeypatch.setattr(agriculture.open_meteo, "temperature_summary", lambda y, x: {})
    monkeypatch.setattr(agriculture, "_water", lambda p: None)
    monkeypatch.setattr(agriculture, "_current_cover", lambda p: ("Built area", 2023))
    r = agriculture.analyze(PLOT)
    ratings = {f["label"]: f["rating"] for f in r.data["factors"]}
    assert ratings["Soil pH"] == "unknown" and ratings["Slope"] == "poor"
    assert r.data["overall"] == "limited"


# --- news -------------------------------------------------------------------------------

def test_news_topics_relevance_and_shared_storage(monkeypatch):
    monkeypatch.setattr(news.nominatim, "place_names", lambda lat, lng: {"local": "Balkhu", "local_ne": "बल्खु", "wider": "Kathmandu"})
    calls = []

    def fake_search(term, lang):
        calls.append((term, lang))
        if lang == "en":
            return [
                {"title": "Balkhu community reels from flood damage", "excerpt": "", "url": "u1", "date": "2024-09-30", "source": "S", "language": "en"},
                {"title": "Squatters evicted along the river", "excerpt": "near Balkhu", "url": "u2", "date": "2025-01-02", "source": "S", "language": "en"},
                {"title": "Metropolitan city launches health insurance", "excerpt": "Balkhu", "url": "u3", "date": "2025-01-03", "source": "S", "language": "en"},
                {"title": "Balkhu community reels from flood damage", "excerpt": "", "url": "u1", "date": "2024-09-30", "source": "S", "language": "en"},
            ], []
        return [{"title": "बल्खुमा बाढी", "excerpt": "", "url": "u4", "date": "2024-09-28", "source": "N", "language": "ne"}], []

    monkeypatch.setattr(news.news_sites, "search", fake_search)
    monkeypatch.setattr(news.gdelt, "search", lambda q: None)
    r = news.analyze(PLOT)
    urls = [a["url"] for a in r.data["articles"]]
    assert sorted(urls) == ["u1", "u2", "u4"]  # u3 has no land topic ("metropolitan" is not "metro rail"); u1 only once
    by_url = {a["url"]: a for a in r.data["articles"]}
    assert by_url["u1"]["topics"] == ["hazards"] and by_url["u1"]["relevance"] == "headline"
    assert by_url["u2"]["topics"] == ["land"] and by_url["u2"]["relevance"] == "mentioned"
    assert by_url["u4"]["relevance"] == "headline"
    assert r.data["unavailable_sources"] == ["GDELT"]
    assert all(f.scope == "locality" and f.basis == "reported" for f in r.findings)

    # GDELT failed, so the next request searches again; once everything answers, it is reused.
    monkeypatch.setattr(news.gdelt, "search", lambda q: [])
    news.analyze(PLOT)
    n = len(calls)
    news.analyze(PLOT)
    assert len(calls) == n


def test_news_all_sources_down(monkeypatch):
    monkeypatch.setattr(news.nominatim, "place_names", lambda lat, lng: {"local": "Balkhu", "local_ne": None, "wider": None})
    monkeypatch.setattr(news.news_sites, "search", lambda t, l: ([], ["Onlinekhabar English"]))
    monkeypatch.setattr(news.gdelt, "search", lambda q: None)
    with pytest.raises(DataSourceError):
        news.analyze(PLOT)


def test_news_no_place_name(monkeypatch):
    monkeypatch.setattr(news.nominatim, "place_names", lambda lat, lng: {"local": None, "wider": None})
    with pytest.raises(DataSourceError):
        news.analyze(PLOT)


