"""
Water history: has satellite imagery ever seen water on or near this land?

Data: JRC Global Surface Water (Landsat, 1984–2021, ~30 m pixels).
  occurrence  — % of clear observations in which the pixel was water
  transitions — what kind of water it was and how it changed
                (e.g. 3 = permanent water that was lost, 6 = seasonal water that was lost)
"""

import numpy as np
from shapely.geometry import Point

from app.analysis.common import km_or_m
from app.data_sources import planetary_computer as pc
from app.schemas.plot import PlotRequest
from app.schemas.results import Finding, SectionResult, Source
from app.utils.geometry import buffer_lnglat, distance_m

SEARCH_RADIUS_M = 300

TRANSITION_LABELS = {
    1: "Permanent water",
    2: "New permanent water",
    3: "Permanent water that disappeared",
    4: "Seasonal water",
    5: "New seasonal water",
    6: "Seasonal water that disappeared",
    7: "Seasonal water that became permanent",
    8: "Permanent water that became seasonal",
    9: "Brief permanent water",
    10: "Brief seasonal water",
}
LOST_WATER = {3, 6}


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()
    area = buffer_lnglat(polygon, SEARCH_RADIUS_M)

    item = pc.first_item("jrc-gsw", area.bounds)
    occurrence = pc.read_window(item.assets["occurrence"].href, area.bounds)
    transitions = pc.read_window(item.assets["transitions"].href, area.bounds)

    occ = occurrence.array[0].astype(float)
    occ[occ > 100] = 0  # 255 = no data
    trans = transitions.array[0]

    on_plot = occurrence.mask(polygon)
    in_area = occurrence.mask(area)

    plot_max = float(occ[on_plot].max()) if on_plot.any() else 0.0
    plot_classes = sorted({int(c) for c in np.unique(trans[on_plot]) if 0 < c <= 10})
    area_classes = sorted({int(c) for c in np.unique(trans[in_area]) if 0 < c <= 10})

    # Distance from the plot to the nearest pixel where water was ever seen.
    nearest_m = None
    rows, cols = np.nonzero((occ > 0) & in_area)
    if len(rows):
        from rasterio.transform import xy
        from rasterio.warp import transform as warp_transform

        xs, ys = xy(occurrence.transform, rows, cols)
        lngs, lats = warp_transform(occurrence.crs, "EPSG:4326", list(np.atleast_1d(xs)), list(np.atleast_1d(ys)))
        nearest_m = min(distance_m(polygon, Point(lng, lat)) for lng, lat in zip(lngs, lats))
        nearest_m = max(0.0, nearest_m - 15)  # pixel centre → pixel edge

    findings = []
    if set(plot_classes) & LOST_WATER:
        findings.append(Finding(
            level="warning",
            title="This land was once covered by water",
            detail="Satellites recorded water here that has since disappeared. "
                   "Former water areas can mean filled ground, soft soil and flooding.",
        ))
    elif plot_max > 0:
        findings.append(Finding(
            level="warning",
            title="Water has been recorded on this land",
            detail=f"Seen in up to {plot_max:.0f}% of clear satellite observations between 1984 and 2021.",
        ))
    elif nearest_m is not None:
        findings.append(Finding(
            level="caution",
            title=f"Water recorded {km_or_m(nearest_m)} from this land",
            detail="Satellites have seen surface water close by since 1984. Check for flooding in heavy monsoon years.",
        ))
    else:
        findings.append(Finding(
            level="good",
            title=f"No surface water recorded within {SEARCH_RADIUS_M} m since 1984",
            detail="Based on 30 m satellite data. Small streams, ponds and canals such as Raj Kulo are too narrow to show up.",
        ))

    return SectionResult(
        section="water",
        data={
            "period": "1984–2021",
            "pixel_size_m": 30,
            "search_radius_m": SEARCH_RADIUS_M,
            "plot_max_occurrence_pct": round(plot_max, 1),
            "plot_water_types": [TRANSITION_LABELS[c] for c in plot_classes],
            "nearby_water_types": [TRANSITION_LABELS[c] for c in area_classes],
            "nearest_water_m": None if nearest_m is None else round(nearest_m),
        },
        findings=findings,
        sources=[Source(
            name="JRC Global Surface Water v1.4 (European Commission), via Microsoft Planetary Computer",
            url="https://global-surface-water.appspot.com/",
            note="Landsat-based, 1984–2021, ~30 m pixels.",
        )],
    )
