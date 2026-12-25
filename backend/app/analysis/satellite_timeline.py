"""
Satellite timeline: one true-colour picture of the area roughly every five
years since 1989, ending with the latest clear picture.

Pictures only: no "greenness" score is computed, because dry-season fields in
Kathmandu are bare and read like built-up ground, and different satellites
measure vegetation differently, so a number would mislead.

Data:
  Landsat 5/7/8/9 Collection 2 Level-2 (30 m) — 1989 to 2020
  Sentinel-2 Level-2A (10 m) — latest picture
Only dry-season (October–April), low-cloud scenes are used, so years are comparable.
Landsat 7 after May 2003 is avoided (a sensor fault left stripes in its images).
"""

from concurrent.futures import ThreadPoolExecutor
from datetime import date

import numpy as np
from PIL import Image, ImageDraw
from rasterio.warp import transform_geom
from shapely.geometry import box, mapping

from app.data_sources import planetary_computer as pc
from app.schemas.plot import PlotRequest
from app.schemas.results import Finding, SectionResult, Source
from app.utils import cache
from app.utils.geometry import to_lnglat, to_metric

VIEW_SIZE_M = 1500  # width of each picture
IMAGE_PX = 360
LANDSAT_YEARS = [1989, 1995, 2000, 2005, 2010, 2015, 2020]
LANDSAT7_FAULT = "2003-05-31"

SATELLITE_NAMES = {
    "landsat-4": "Landsat 4", "landsat-5": "Landsat 5", "landsat-7": "Landsat 7",
    "landsat-8": "Landsat 8", "landsat-9": "Landsat 9",
    "sentinel-2a": "Sentinel-2", "sentinel-2b": "Sentinel-2", "sentinel-2c": "Sentinel-2",
}


def _view(polygon):
    """Square area of VIEW_SIZE_M centred on the plot (longitude/latitude)."""
    c = to_metric(polygon.centroid)
    half = VIEW_SIZE_M / 2
    return to_lnglat(box(c.x - half, c.y - half, c.x + half, c.y + half))


def _best_landsat(year: int, bbox):
    items = pc.search("landsat-c2-l2", bbox, datetime=f"{year - 1}-10-01/{year}-04-30",
                      query={"eo:cloud_cover": {"lt": 20}}, limit=40)

    def score(item):
        faulty = item.properties["platform"] == "landsat-7" and str(item.datetime)[:10] > LANDSAT7_FAULT
        return (faulty, item.properties["eo:cloud_cover"])

    return min(items, key=score) if items else None


def _latest_sentinel(bbox):
    today = date.today()
    items = pc.search("sentinel-2-l2a", bbox, datetime=f"{today.year - 1}-10-01/{today.isoformat()}",
                      query={"eo:cloud_cover": {"lt": 5}}, limit=60)
    if not items:
        return None
    items.sort(key=lambda i: str(i.datetime), reverse=True)
    return items[0]


def _reflectance(item, view):
    """Red, green and blue surface reflectance (0–1) for the view."""
    if item.collection_id == "landsat-c2-l2":
        names, scale, offset = ("red", "green", "blue"), 0.0000275, -0.2
    else:
        names, scale = ("B04", "B03", "B02"), 0.0001
        baseline = float(item.properties.get("s2:processing_baseline", "0") or 0)
        offset = -0.1 if baseline >= 4 else 0.0  # newer Sentinel-2 data adds 1000 to every value
    bands, window = [], None
    for name in names:
        window = pc.read_window(item.assets[name].href, view.bounds)
        raw = window.array[0].astype(float)
        band = raw * scale + offset
        band[raw == 0] = np.nan
        bands.append(band)
    return bands, window


def _render(bands, window, polygon, path):
    red, green, blue = bands
    rgb = np.dstack([red, green, blue])
    rgb = np.clip((rgb - 0.01) / 0.26, 0, 1) ** 0.8  # same stretch for every year
    rgb = np.nan_to_num(rgb, nan=0.0)
    img = Image.fromarray((rgb * 255).astype("uint8")).resize((IMAGE_PX, IMAGE_PX), Image.Resampling.BILINEAR)

    # Draw the plot outline.
    shape = transform_geom("EPSG:4326", window.crs, mapping(polygon))
    inverse = ~window.transform
    sx = IMAGE_PX / red.shape[1]
    sy = IMAGE_PX / red.shape[0]
    pts = []
    for x, y in shape["coordinates"][0]:
        col, row = inverse * (x, y)
        pts.append((col * sx, row * sy))
    draw = ImageDraw.Draw(img)
    draw.line(pts, fill=(0, 0, 0), width=5)
    draw.line(pts, fill=(255, 255, 255), width=2)
    img.save(path, optimize=True)


def _snapshot(label, item, polygon, view, key):
    if item is None:
        return {"label": label, "available": False}
    bands, window = _reflectance(item, view)
    name = f"{label}.png"
    _render(bands, window, polygon, cache.image_dir(key) / name)
    platform = str(item.properties.get("platform", ""))
    satellite = SATELLITE_NAMES.get(platform.lower(), platform)
    return {
        "label": label,
        "available": True,
        "date": str(item.datetime)[:10],
        "satellite": satellite,
        "pixel_size_m": 10 if satellite == "Sentinel-2" else 30,
        "image": f"/api/images/{key}/{name}",
    }


def analyze(plot: PlotRequest, key: str) -> SectionResult:
    polygon = plot.polygon()
    view = _view(polygon)
    bbox = polygon.centroid.buffer(1e-4).bounds

    def landsat(year):
        return _snapshot(str(year), _best_landsat(year, bbox), polygon, view, key)

    def sentinel():
        item = _latest_sentinel(bbox)
        label = str(item.datetime)[:4] if item else "Latest"
        return _snapshot(label, item, polygon, view, key)

    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(landsat, y) for y in LANDSAT_YEARS] + [pool.submit(sentinel)]
        snapshots = [f.result() for f in futures]

    available = [s for s in snapshots if s["available"]]
    if not available:
        raise pc.DataSourceError("No clear satellite pictures were found for this area.")

    first, last = available[0], available[-1]
    missing = [s["label"] for s in snapshots if not s["available"]]
    detail = (f"{len(available)} clear pictures from {first['date'][:4]} to {last['date'][:4]}. "
              "Older pictures have 30 m pixels, so they show how the neighbourhood changed, not individual buildings.")
    if missing:
        detail += f" No clear picture was found for {', '.join(missing)}."
    findings = [Finding(level="info", title="Satellite pictures since " + first["date"][:4], detail=detail)]

    return SectionResult(
        section="timeline",
        data={"view_size_m": VIEW_SIZE_M, "snapshots": snapshots},
        findings=findings,
        sources=[
            Source(name="Landsat 5/7/8/9 Collection 2 Level-2 (USGS/NASA), via Microsoft Planetary Computer",
                   url="https://www.usgs.gov/landsat-missions", note="30 m pixels; dry-season, low-cloud scenes."),
            Source(name="Sentinel-2 Level-2A (ESA Copernicus), via Microsoft Planetary Computer",
                   url="https://sentinels.copernicus.eu/web/sentinel/missions/sentinel-2", note="10 m pixels."),
        ],
    )
