"""Hidden-river check. Reads the saved OpenStreetMap lines (no network)."""

from shapely.geometry import shape

from app.analysis import river
from app.reference import river as river_data
from app.schemas.plot import PlotRequest


def box(lat, lng, d=0.0002):
    """About 20 m x 20 m around a point."""
    return PlotRequest(points=[[lat - d, lng - d], [lat + d, lng - d], [lat + d, lng + d], [lat - d, lng + d]])


def point_on(osm_id, share=0.5):
    """A point part-way along one saved river piece, as (lat, lng)."""
    f = next(f for f in river_data.data()["features"] if f["properties"]["osm_id"] == osm_id)
    p = shape(f["geometry"]).interpolate(share, normalized=True)
    return p.y, p.x


CULVERT = 905751177   # 2.6 km covered (Lazimpat to Thapathali)
OPEN_MOUTH = 198724454  # last open stretch to the Bagmati


def test_saved_data_is_the_whole_river():
    m = river_data.meta()
    ids = {f["properties"]["osm_id"] for f in river_data.data()["features"]}
    assert {CULVERT, OPEN_MOUTH, 198895593} <= ids
    assert m["hidden_m"] > 2500 and m["open_m"] > 2500
    assert all(f["geometry"]["type"] == "LineString" for f in river_data.data()["features"])


def test_yes_over_covered_stretch():
    d = river.analyze(box(*point_on(CULVERT))).data
    assert d["answer"] == "YES" and d["status"] == "buried"
    assert d["under_land_m"] > 0 and d["hidden_distance_m"] == 0
    assert d["focus"] is not None


def test_no_beside_covered_stretch():
    lat, lng = point_on(CULVERT)
    d = river.analyze(box(lat, lng + 0.0010)).data  # about 100 m east
    assert d["answer"] == "NO" and d["status"] == "none"
    assert 0 < d["hidden_distance_m"] < 200
    assert d["focus"] is not None  # close enough to frame the river


def test_yes_visible_on_open_stretch():
    """Solid blue on both maps: the river runs through the land, in the open."""
    d = river.analyze(box(*point_on(OPEN_MOUTH), d=0.00005)).data
    assert d["answer"] == "YES" and d["status"] == "visible"
    assert d["open_on_land_m"] > 0 and d["under_land_m"] == 0


def test_yes_visible_on_upstream_stretch():
    d = river.analyze(box(*point_on(198895593))).data
    assert d["status"] == "visible"


def test_buried_wins_where_both_cross():
    """A plot over the join between the culvert and the open stretch above it."""
    f = next(f for f in river_data.data()["features"] if f["properties"]["osm_id"] == CULVERT)
    lng, lat = f["geometry"]["coordinates"][0]  # culvert's upstream end = where the open stretch joins
    d = river.analyze(box(lat, lng)).data
    assert d["open_on_land_m"] > 0 and d["under_land_m"] > 0
    assert d["status"] == "buried"


def test_no_far_away():
    d = river.analyze(box(27.6710, 85.4298)).data  # Bhaktapur
    assert d["answer"] == "NO" and d["status"] == "none"
    assert d["focus"] is None
    assert d["hidden_distance_m"] > 5000


def test_api_section(client):
    r = client.post("/api/analysis/river", json={"points": box(*point_on(CULVERT)).points})
    assert r.status_code == 200
    body = r.json()
    assert body["data"]["answer"] == "YES"
    assert len(body["data"]["river"]) == river_data.meta()["pieces"]
