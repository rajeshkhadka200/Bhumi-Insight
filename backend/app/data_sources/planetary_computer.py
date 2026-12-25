"""
Microsoft Planetary Computer: free, open satellite and environmental data.

We use it for JRC water history, the Copernicus elevation model, annual land
cover, Landsat and Sentinel-2. Files are Cloud-Optimised GeoTIFFs, so only the
small window around a plot is downloaded, never the whole image.
"""

import warnings
from functools import lru_cache

import numpy as np
import planetary_computer
import pystac_client
import rasterio
from rasterio.errors import NotGeoreferencedWarning
from rasterio.features import geometry_mask
from rasterio.warp import transform_bounds, transform_geom
from rasterio.windows import from_bounds
from shapely.geometry import mapping
from shapely.geometry.base import BaseGeometry

from app.config import PLANETARY_COMPUTER_STAC

# Rasterio's in-memory rasterize step can raise this even though every mask is
# built with a real transform (checked: plot masks land where they should).
warnings.filterwarnings("ignore", category=NotGeoreferencedWarning)

# Settings that make reading small windows over HTTP fast.
GDAL_OPTIONS = {
    "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
    "GDAL_HTTP_MERGE_CONSECUTIVE_RANGES": "YES",
    "GDAL_HTTP_MULTIPLEX": "YES",
    "GDAL_HTTP_MAX_RETRY": "3",
    "GDAL_HTTP_RETRY_DELAY": "1",
    "VSI_CACHE": "TRUE",
}


class DataSourceError(RuntimeError):
    """Raised when a data provider can't be reached or has no data for the area."""


@lru_cache(maxsize=1)
def _catalog():
    return pystac_client.Client.open(PLANETARY_COMPUTER_STAC, modifier=planetary_computer.sign_inplace)


def search(collection: str, bbox, datetime: str | None = None, query: dict | None = None, limit: int = 100):
    """Find catalogue items covering `bbox` (west, south, east, north)."""
    try:
        return list(
            _catalog().search(collections=[collection], bbox=list(bbox), datetime=datetime, query=query, max_items=limit).items()
        )
    except Exception as exc:  # network errors, API errors
        raise DataSourceError(f"Could not search {collection}: {exc}") from exc


def first_item(collection: str, bbox):
    items = search(collection, bbox, limit=1)
    if not items:
        raise DataSourceError(f"No {collection} data covers this area.")
    return items[0]


class Window:
    """Pixels read around an area, plus what's needed to relate them to the map."""

    def __init__(self, array: np.ndarray, transform, crs, nodata):
        self.array = array
        self.transform = transform
        self.crs = crs
        self.nodata = nodata

    def mask(self, geom_lnglat: BaseGeometry, all_touched: bool = True) -> np.ndarray:
        """True for pixels inside (or, with all_touched, touching) the shape."""
        shape = transform_geom("EPSG:4326", self.crs, mapping(geom_lnglat))
        return ~geometry_mask([shape], out_shape=self.array.shape[-2:], transform=self.transform, all_touched=all_touched)

    def valid(self) -> np.ndarray:
        if self.nodata is None:
            return np.ones(self.array.shape[-2:], dtype=bool)
        data = self.array if self.array.ndim == 2 else self.array[0]
        return data != self.nodata


def read_window(href: str, bbox_lnglat, bands: int | list[int] = 1) -> Window:
    """
    Read the pixels covering `bbox_lnglat` (west, south, east, north) from a remote GeoTIFF.
    The array is always (bands, rows, cols).
    """
    indexes = [bands] if isinstance(bands, int) else bands
    try:
        with rasterio.Env(**GDAL_OPTIONS), rasterio.open(href) as src:
            bounds = transform_bounds("EPSG:4326", src.crs, *bbox_lnglat, densify_pts=21)
            window = from_bounds(*bounds, transform=src.transform).round_offsets().round_lengths()
            array = src.read(indexes, window=window, boundless=True, fill_value=src.nodata or 0)
            return Window(array, src.window_transform(window), src.crs, src.nodata)
    except Exception as exc:
        raise DataSourceError(f"Could not read raster data: {exc}") from exc


def sample_point(window: Window, lng: float, lat: float):
    """Value of the pixel under a longitude/latitude point, or None if outside."""
    from rasterio.warp import transform as warp_transform

    xs, ys = warp_transform("EPSG:4326", window.crs, [lng], [lat])
    row, col = rasterio.transform.rowcol(window.transform, xs[0], ys[0])
    data = window.array if window.array.ndim == 2 else window.array[0]
    if 0 <= row < data.shape[0] and 0 <= col < data.shape[1]:
        value = data[row, col]
        if window.nodata is not None and value == window.nodata:
            return None
        return float(value)
    return None
