from shapely.geometry import Point

from app.schemas.plot import PlotRequest
from app.utils.geometry import buffer_lnglat, distance_m, to_metric
from tests.conftest import SMALL_PLOT


def test_small_plot_area_is_about_1000_sqm():
    area = to_metric(PlotRequest(points=SMALL_PLOT).polygon()).area
    assert 900 < area < 1200


def test_distance_between_two_points():
    # 0.001° of latitude is about 111 m.
    assert 105 < distance_m(Point(85.32, 27.70), Point(85.32, 27.701)) < 115


def test_buffer_grows_area():
    polygon = PlotRequest(points=SMALL_PLOT).polygon()
    assert to_metric(buffer_lnglat(polygon, 10)).area > to_metric(polygon).area
