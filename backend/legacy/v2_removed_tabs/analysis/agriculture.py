"""
Farming suitability: an evidence checklist, not a yield prediction.

Factors and what counts as favourable (general agronomy ranges):
  slope          < 8° good, 8–15° fair, steeper poor (DEM)
  soil pH        5.5–7.5 good, 5.0–5.5 or 7.5–8.0 fair (SoilGrids, 250 m)
  organic carbon ≥ 15 g/kg good, 7.5–15 fair (SoilGrids)
  texture        10–35% clay good (loamy), otherwise fair
  temperature    annual mean 12–28 °C good; frost days > 15/year fair (ERA5-Land)
  water nearby   canal/stream/river ≤ 300 m good, ≤ 800 m fair (OpenStreetMap)
  current use    crops or grass good, trees fair, built-up poor (10 m land cover)

Rainfall is left out on purpose: free global models overstate Kathmandu's
rain, and station data from DHM is not public as an API.
"""

import logging
from concurrent.futures import ThreadPoolExecutor

from app.analysis import land_cover
from app.analysis.terrain import _slope_degrees
from app.data_sources import open_meteo, overpass, soilgrids
from app.data_sources import planetary_computer as pc
from app.schemas.plot import PlotRequest
from app.schemas.results import Finding, SectionResult, Source
from app.utils.geometry import buffer_lnglat, distance_m

log = logging.getLogger("bhumi.agriculture")

WATER_TYPES = ("river", "stream", "canal", "ditch")


def _slope(polygon):
    area = buffer_lnglat(polygon, 60)
    item = pc.first_item("cop-dem-glo-30", area.bounds)
    dem = pc.read_window(item.assets["data"].href, area.bounds)
    slope = _slope_degrees(dem.array[0].astype(float), dem.transform, polygon.centroid.y)
    values = slope[dem.mask(polygon)]
    return float(values.mean()) if values.size else None


def _current_cover(polygon):
    items = pc.search("io-lulc-annual-v02", buffer_lnglat(polygon, 50).bounds)
    if not items:
        return None, None
    latest = max(items, key=lambda it: str(it.properties.get("start_datetime") or it.datetime))
    result = land_cover._year_result(latest, polygon, buffer_lnglat(polygon, 50))
    return next(iter(result["plot"]), None), result["year"]


def _water(polygon):
    rivers = [f for f in overpass.features_near(polygon) if f.kind == "waterway" and f.tags.get("waterway") in WATER_TYPES]
    if not rivers:
        return None
    nearest = min(rivers, key=lambda f: distance_m(polygon, f.geometry))
    return {"name": nearest.name or f"Unnamed {nearest.tags['waterway']}", "type": nearest.tags["waterway"],
            "distance_m": round(distance_m(polygon, nearest.geometry))}


def _safe(fn, *args):
    """One factor failing (a service down, odd data) must not sink the others."""
    try:
        return fn(*args)
    except Exception:  # noqa: BLE001 - logged and shown as "Unavailable"
        log.warning("agriculture factor %s failed", getattr(fn, "__name__", fn), exc_info=True)
        return None


def _factor(label, value, rating, note, source):
    return {"label": label, "value": value, "rating": rating, "note": note, "source": source}


def analyze(plot: PlotRequest) -> SectionResult:
    polygon = plot.polygon()
    c = polygon.centroid
    with ThreadPoolExecutor(max_workers=5) as pool:
        f_slope = pool.submit(_safe, _slope, polygon)
        f_soil = pool.submit(_safe, soilgrids.topsoil, c.x, c.y)
        f_climate = pool.submit(_safe, open_meteo.temperature_summary, c.y, c.x)
        f_water = pool.submit(_safe, _water, polygon)
        f_cover = pool.submit(_safe, _current_cover, polygon)
    slope, soil, climate, water, cover = f_slope.result(), f_soil.result(), f_climate.result(), f_water.result(), f_cover.result()

    factors = []
    if slope is not None:
        rating = "good" if slope < 8 else "fair" if slope < 15 else "poor"
        factors.append(_factor("Slope", f"{slope:.0f}° average", rating, "Gentle land is easier to plough and irrigate.", "Copernicus DEM"))
    else:
        factors.append(_factor("Slope", "Unavailable", "unknown", "", "Copernicus DEM"))

    soil = soil or {}
    ph = (soil.get("phh2o") or {}).get("value")
    soc = (soil.get("soc") or {}).get("value")
    clay = (soil.get("clay") or {}).get("value")
    sand = (soil.get("sand") or {}).get("value")
    no_soil = "No soil data here (often left empty for built-up areas)."
    if ph is not None:
        rating = "good" if 5.5 <= ph <= 7.5 else "fair" if 5.0 <= ph <= 8.0 else "poor"
        factors.append(_factor("Soil pH", f"{ph:.1f}", rating, "Most crops prefer 5.5–7.5.", "SoilGrids 250 m"))
    else:
        factors.append(_factor("Soil pH", "No data", "unknown", no_soil, "SoilGrids 250 m"))
    if soc is not None:
        rating = "good" if soc >= 15 else "fair" if soc >= 7.5 else "poor"
        factors.append(_factor("Organic carbon", f"{soc:.0f} g/kg", rating, "A sign of soil fertility.", "SoilGrids 250 m"))
    else:
        factors.append(_factor("Organic carbon", "No data", "unknown", no_soil, "SoilGrids 250 m"))
    if clay is not None and sand is not None:
        rating = "good" if 10 <= clay <= 35 else "fair"
        factors.append(_factor("Soil texture", f"{clay:.0f}% clay, {sand:.0f}% sand", rating, "Loamy soil (10–35% clay) holds water and drains well.", "SoilGrids 250 m"))

    if climate:
        frost = climate["frost_days_per_year"]
        rating = "good" if 12 <= climate["annual_mean_c"] <= 28 and frost <= 15 else "fair"
        factors.append(_factor(
            "Temperature",
            f"{climate['annual_mean_c']} °C average · {climate['coldest_month_mean_c']}–{climate['warmest_month_mean_c']} °C by month",
            rating,
            f"{frost:g} frost days a year ({climate['period']}).",
            "ERA5-Land via Open-Meteo",
        ))
    else:
        factors.append(_factor("Temperature", "Unavailable", "unknown", "", "ERA5-Land via Open-Meteo"))

    if water:
        d = water["distance_m"]
        rating = "good" if d <= 300 else "fair"
        factors.append(_factor("Water nearby", f"{water['name']} · {d} m", rating, "Canals and streams can supply irrigation; check water rights.", "OpenStreetMap"))
    else:
        factors.append(_factor("Water nearby", "No mapped canal or stream within 800 m", "poor", "Irrigation would need a well or tank.", "OpenStreetMap"))

    if cover and cover[0]:
        main, year = cover
        rating = "good" if main in ("Crops", "Rangeland") else "fair" if main in ("Trees", "Bare ground") else "poor"
        factors.append(_factor("Current use", f"Mainly {main.lower()} ({year})", rating, "Built-up land is rarely farmed again.", "10 m land cover (Sentinel-2)"))

    rated = [f for f in factors if f["rating"] != "unknown"]
    good = sum(f["rating"] == "good" for f in rated)
    poor = sum(f["rating"] == "poor" for f in rated)
    if not rated:
        overall = "unknown"
    elif poor == 0 and good >= len(rated) * 0.6:
        overall = "favourable"
    elif poor >= 2:
        overall = "limited"
    else:
        overall = "mixed"

    titles = {
        "favourable": "Most measured factors favour farming",
        "mixed": "Some factors favour farming, some don't",
        "limited": "Several factors limit farming here",
        "unknown": "Not enough data to judge farming suitability",
    }
    findings = [Finding(
        level={"favourable": "good", "mixed": "info", "limited": "caution", "unknown": "info"}[overall],
        title=titles[overall],
        detail=f"{good} of {len(rated)} measured factors are favourable. This is an indication from coarse public data, not a soil test.",
        scope="parcel", basis="estimate", confidence="low",
    )]

    return SectionResult(
        section="agriculture",
        data={"overall": overall, "good": good, "rated": len(rated), "factors": factors,
              "not_included": "Rainfall: free global models are unreliable for Kathmandu; use DHM station records."},
        findings=findings,
        sources=[
            Source(name="SoilGrids 2.0 (ISRIC)", url="https://soilgrids.org/", note="250 m soil maps, 5–15 cm depth."),
            Source(name="ERA5-Land via Open-Meteo", url="https://open-meteo.com/", note="Daily temperature, 2015–2024, ~9 km grid."),
            Source(name="Copernicus DEM GLO-30, via Microsoft Planetary Computer", note="Slope."),
            Source(name="Impact Observatory / Esri 10 m land cover", url="https://planetarycomputer.microsoft.com/dataset/io-lulc-annual-v02"),
            Source(name="OpenStreetMap contributors (canals and streams)", url="https://www.openstreetmap.org/copyright"),
        ],
    )
