"""
Terrain: elevation, slope and where the land sits relative to its surroundings.

Data: Copernicus DEM GLO-30 (~30 m). It is a *surface* model, so buildings and
trees raise it slightly in dense areas — results are indicative.
Rivers: OpenStreetMap (to estimate height above the nearest river).
"""

import math

import numpy as np
from shapely.ops import nearest_points

from app.analysis.common import km_or_m
from app.data_sources import overpass
from app.data_sources import planetary_computer as pc
from app.schemas.plot import PlotRequest
from app.schemas.results import Finding, SectionResult, Source
from app.utils.geometry import buffer_lnglat, distance_m

SURROUNDINGS_M = 500
RIVER_TYPES = ("river", "stream", "canal")


def _slope_degrees(dem: np.ndarray, transform, lat: float) -> np.ndarray:
    """Slope of each pixel in degrees, for a DEM in longitude/latitude."""
    pixel_w = abs(transform.a) * 111_320 * math.cos(math.radians(lat))
    pixel_h = abs(transform.e) * 110_540
    dz_dy, dz_dx = np.gradient(dem, pixel_h, pixel_w)
    return np.degrees(np.arctan(np.hypot(dz_dx, dz_dy)))


def _slope_label(deg: float) -> str:
    if deg < 3:
        return "Flat"
    if deg < 8:
        return "Gentle slope"
    if deg < 15:
        return "Moderate slope"
    if deg < 25:
        return "Steep"
    return "Very steep"


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()
    surroundings = buffer_lnglat(polygon, SURROUNDINGS_M)
    centroid = polygon.centroid

    item = pc.first_item("cop-dem-glo-30", surroundings.bounds)
    dem = pc.read_window(item.assets["data"].href, surroundings.bounds)
    elevation = dem.array[0].astype(float)
    slope = _slope_degrees(elevation, dem.transform, centroid.y)

    on_plot = dem.mask(polygon)
    around = dem.mask(surroundings) & ~on_plot
    plot_elev = elevation[on_plot]
    plot_slope = slope[on_plot]

    mean_elev = float(plot_elev.mean())
    mean_slope = float(plot_slope.mean())
    max_slope = float(plot_slope.max())
    lower_than_pct = float((elevation[around] > mean_elev).mean() * 100) if around.any() else None

    # Height above the nearest mapped river or stream.
    river = None
    try:
        rivers = [f for f in overpass.features_near(polygon) if f.kind == "waterway" and f.tags.get("waterway") in RIVER_TYPES]
    except pc.DataSourceError:
        rivers = []
    if rivers:
        nearest = min(rivers, key=lambda f: distance_m(polygon, f.geometry))
        point_on_river = nearest_points(polygon, nearest.geometry)[1]
        river_elev = pc.sample_point(dem, point_on_river.x, point_on_river.y)
        if river_elev is not None:
            river = {
                "name": nearest.name or f"Unnamed {nearest.tags.get('waterway')}",
                "distance_m": round(distance_m(polygon, nearest.geometry)),
                "height_above_m": round(float(plot_elev.min()) - river_elev, 1),
            }

    findings = []
    if max_slope >= 25:
        findings.append(Finding(level="warning", title="Very steep ground",
                                detail=f"Slopes reach {max_slope:.0f}°. Steep land is more prone to landslides and costly to build on."))
    elif mean_slope >= 15:
        findings.append(Finding(level="caution", title="Steep ground",
                                detail=f"Average slope is {mean_slope:.0f}°. Check retaining walls and drainage."))
    else:
        findings.append(Finding(level="good", title=f"{_slope_label(mean_slope)} land",
                                detail=f"Average slope is about {mean_slope:.0f}°."))

    if lower_than_pct is not None and lower_than_pct >= 75:
        findings.append(Finding(level="caution", title="Lower than most land around it",
                                detail=f"About {lower_than_pct:.0f}% of land within {SURROUNDINGS_M} m is higher. Rainwater tends to collect in low spots."))

    if river and river["distance_m"] <= 400:
        h = river["height_above_m"]
        where = f"{river['name']} ({km_or_m(river['distance_m'])} away)"
        if h < 3:
            findings.append(Finding(level="warning", title="Barely above the nearest river",
                                    detail=f"Only about {max(h, 0):.0f} m above {where}. Low land near rivers floods first."))
        elif h < 8:
            findings.append(Finding(level="caution", title="Close to river level",
                                    detail=f"About {h:.0f} m above {where}."))

    return SectionResult(
        section="terrain",
        data={
            "elevation_mean_m": round(mean_elev),
            "elevation_min_m": round(float(plot_elev.min())),
            "elevation_max_m": round(float(plot_elev.max())),
            "slope_mean_deg": round(mean_slope, 1),
            "slope_max_deg": round(max_slope, 1),
            "slope_label": _slope_label(mean_slope),
            "surroundings_radius_m": SURROUNDINGS_M,
            "surroundings_higher_pct": None if lower_than_pct is None else round(lower_than_pct),
            "nearest_river": river,
        },
        findings=findings,
        sources=[
            Source(name="Copernicus DEM GLO-30 (ESA), via Microsoft Planetary Computer",
                   url="https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model",
                   note="~30 m surface model; buildings and trees can raise values slightly."),
            Source(name="OpenStreetMap contributors (rivers)", url="https://www.openstreetmap.org/copyright"),
        ],
    )
