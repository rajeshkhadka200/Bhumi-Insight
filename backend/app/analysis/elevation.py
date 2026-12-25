"""
Elevation of the land above sea level.

Data: Copernicus DEM GLO-30 (~30 m). It is a *surface* model, so buildings and
trees raise it slightly in dense areas; treat values as approximate (±2–4 m).
"""

from app.data_sources import planetary_computer as pc
from app.schemas.plot import PlotRequest
from app.schemas.results import SectionResult, Source
from app.utils.geometry import buffer_lnglat


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()
    # Read a little around the land so even a tiny plot covers whole pixels.
    area = buffer_lnglat(polygon, 60)
    item = pc.first_item("cop-dem-glo-30", area.bounds)
    dem = pc.read_window(item.assets["data"].href, area.bounds)
    values = dem.array[0].astype(float)[dem.mask(polygon)]
    if values.size == 0:
        raise pc.DataSourceError("No elevation data covers this land.")

    return SectionResult(
        section="elevation",
        data={
            "mean_m": round(float(values.mean())),
            "min_m": round(float(values.min())),
            "max_m": round(float(values.max())),
        },
        findings=[],
        sources=[Source(name="Copernicus DEM GLO-30 (ESA), via Microsoft Planetary Computer",
                        url="https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model",
                        note="~30 m surface model; buildings and trees can raise values slightly.")],
    )
