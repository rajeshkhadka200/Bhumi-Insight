"""The nearby check, with OpenStreetMap replaced by hand-made features."""

from shapely.geometry import LineString, Polygon

from app.analysis import nearby
from app.data_sources.overpass import Feature
from app.schemas.plot import PlotRequest
from tests.conftest import SMALL_PLOT

# Roughly 0.00001° ≈ 1 m here. The plot spans lng 85.3185–85.3188, lat 27.6905–27.6908.
EAST_EDGE = 85.3188


def line_east(metres, name=None, **tags):
    lng = EAST_EDGE + metres / 98_600  # metres → degrees of longitude at 27.69°N
    return Feature(kind=tags.pop("kind"), tags=tags, name=name,
                   geometry=LineString([(lng, 27.6900), (lng, 27.6912)]))


def building_east(metres):
    lng = EAST_EDGE + metres / 98_600
    return Feature(kind="building", tags={"building": "yes"},
                   geometry=Polygon([(lng, 27.6905), (lng + 0.0001, 27.6905), (lng + 0.0001, 27.6906), (lng, 27.6906)]))


def run(monkeypatch, features):
    monkeypatch.setattr(nearby.overpass, "features_near", lambda polygon: features)
    return nearby.analyze(PlotRequest(points=SMALL_PLOT)).data


def test_counts_only_buildings_within_200_m(monkeypatch):
    data = run(monkeypatch, [building_east(5), building_east(150), building_east(260)])
    assert data["buildings_count"] == 2


def test_river_inside_setback(monkeypatch):
    data = run(monkeypatch, [line_east(12, "Bagmati River", kind="waterway", waterway="river")])
    river = data["rivers"][0]
    assert river["setback_m"] == 20 and river["within_setback"] is True


def test_drain_has_no_setback(monkeypatch):
    data = run(monkeypatch, [line_east(3, None, kind="waterway", waterway="drain")])
    assert data["rivers"][0]["setback_m"] is None and data["rivers"][0]["within_setback"] is False


def test_roads_deduplicated_and_touching(monkeypatch):
    data = run(monkeypatch, [
        line_east(4, "Thapathali Road", kind="road", highway="residential"),
        line_east(30, "Thapathali Road", kind="road", highway="residential"),
        line_east(60, None, kind="road", highway="footway"),
        line_east(400, "Far Road", kind="road", highway="primary"),
    ])
    assert [r["name"] for r in data["roads"]] == ["Thapathali Road", None]
    assert data["roads"][0]["touching"] is True and data["roads"][1]["type"] == "Footpath"
