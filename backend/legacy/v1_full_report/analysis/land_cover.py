"""
Land cover over time: what the land and its neighbourhood were used for, year by year.

Data: Impact Observatory / Esri 10 m Annual Land Use Land Cover (2017–2023),
derived from Sentinel-2.
"""

from concurrent.futures import ThreadPoolExecutor

import numpy as np

from app.analysis.common import pct
from app.data_sources import planetary_computer as pc
from app.schemas.plot import PlotRequest
from app.schemas.results import Finding, SectionResult, Source
from app.utils.geometry import buffer_lnglat

NEIGHBOURHOOD_M = 300

CLASSES = {
    1: "Water",
    2: "Trees",
    4: "Flooded vegetation",
    5: "Crops",
    7: "Built area",
    8: "Bare ground",
    9: "Snow or ice",
    10: "Clouds",
    11: "Rangeland",
}


def _composition(values: np.ndarray) -> dict[str, float]:
    values = values[(values > 0) & (values != 10)]  # ignore no-data and clouds
    if values.size == 0:
        return {}
    labels, counts = np.unique(values, return_counts=True)
    return {
        CLASSES.get(int(label), "Other"): round(float(count) / values.size, 3)
        for label, count in sorted(zip(labels, counts), key=lambda x: -x[1])
    }


def _year_result(item, polygon, neighbourhood):
    window = pc.read_window(item.assets["data"].href, neighbourhood.bounds)
    classes = window.array[0]
    on_plot = window.mask(polygon)
    around = window.mask(neighbourhood)
    year = int(str(item.properties.get("start_datetime") or item.datetime)[:4])
    around_comp = _composition(classes[around])
    return {
        "year": year,
        "plot": _composition(classes[on_plot]),
        "neighbourhood_built": around_comp.get("Built area", 0.0),
        "neighbourhood_green": round(around_comp.get("Trees", 0.0) + around_comp.get("Crops", 0.0) + around_comp.get("Rangeland", 0.0), 3),
    }


def _main(composition: dict) -> str | None:
    return next(iter(composition), None)


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()
    neighbourhood = buffer_lnglat(polygon, NEIGHBOURHOOD_M)

    items = pc.search("io-lulc-annual-v02", neighbourhood.bounds)
    if not items:
        raise pc.DataSourceError("No land cover data covers this area.")
    # One item per year (keep the first tile found for each year).
    by_year = {}
    for item in items:
        by_year.setdefault(str(item.properties.get("start_datetime") or item.datetime)[:4], item)

    with ThreadPoolExecutor(max_workers=4) as pool:
        timeline = list(pool.map(lambda it: _year_result(it, polygon, neighbourhood), by_year.values()))
    timeline.sort(key=lambda t: t["year"])

    first, last = timeline[0], timeline[-1]
    findings = []
    first_main, last_main = _main(first["plot"]), _main(last["plot"])
    if first_main and last_main and first_main != last_main:
        findings.append(Finding(level="info", title=f"Changed from {first_main.lower()} to {last_main.lower()}",
                                detail=f"Mainly {first_main.lower()} in {first['year']}, mainly {last_main.lower()} in {last['year']}."))
    elif last_main:
        findings.append(Finding(level="info", title=f"Mainly {last_main.lower()} since {first['year']}",
                                detail=f"The main land cover has stayed the same from {first['year']} to {last['year']}."))

    wet_years = [t["year"] for t in timeline if t["plot"].get("Water", 0) + t["plot"].get("Flooded vegetation", 0) >= 0.1]
    if wet_years:
        findings.append(Finding(level="warning", title="Water or flooded vegetation detected on the land",
                                detail=f"In {', '.join(map(str, wet_years))}."))

    growth = last["neighbourhood_built"] - first["neighbourhood_built"]
    if growth >= 0.05:
        findings.append(Finding(level="info", title="Neighbourhood is building up quickly",
                                detail=f"Built area within {NEIGHBOURHOOD_M} m grew from {pct(first['neighbourhood_built'])} to {pct(last['neighbourhood_built'])} between {first['year']} and {last['year']}."))

    return SectionResult(
        section="land_cover",
        data={"pixel_size_m": 10, "neighbourhood_radius_m": NEIGHBOURHOOD_M, "timeline": timeline},
        findings=findings,
        sources=[Source(
            name="Impact Observatory / Esri 10 m Annual Land Use Land Cover, via Microsoft Planetary Computer",
            url="https://planetarycomputer.microsoft.com/dataset/io-lulc-annual-v02",
            note="Sentinel-2 based, 2017–2023. Classes are machine-predicted and can be wrong for single plots.",
        )],
    )
