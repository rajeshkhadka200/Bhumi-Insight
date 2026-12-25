"""
All settings and external service addresses in one place.

Values can be overridden with environment variables (see .env.example).
"""

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _load_dotenv() -> None:
    """Minimal .env loader so we don't need an extra dependency."""
    env_file = BACKEND_DIR / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())


_load_dotenv()

# --- App -------------------------------------------------------------------

APP_NAME = "BHUMI-insights API"
APP_VERSION = "0.2.0"

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "BHUMI_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

CACHE_DIR = (BACKEND_DIR / os.getenv("BHUMI_CACHE_DIR", ".cache")).resolve()

# Bump when an analysis changes, so old cached results are ignored.
CACHE_VERSION = "6"

# --- Area limits -------------------------------------------------------------

# Kathmandu Valley — must match the frontend's map limits.
VALLEY_BOUNDS = {"south": 27.55, "north": 27.84, "west": 85.17, "east": 85.57}

# Detailed analysis is meant for land parcels, not whole neighbourhoods.
MAX_PLOT_AREA_SQM = 1_000_000  # 1 km²

# Metric projection for distances and areas (UTM zone 45N covers Kathmandu).
METRIC_CRS = "EPSG:32645"

# --- External services -----------------------------------------------------

USER_AGENT = "BHUMI-insights/0.2 (land analysis research prototype)"
HTTP_TIMEOUT_SECONDS = 40

PLANETARY_COMPUTER_STAC = "https://planetarycomputer.microsoft.com/api/stac/v1"

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

WAYBACK_CONFIG_URL = "https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json"
