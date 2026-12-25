"""
Simple disk cache for analysis results.

The same outline always gives the same answer, so each result is stored as a
JSON file named after a hash of (section, outline). Generated images live in a
folder with the same hash.
"""

import hashlib
import json
from pathlib import Path

from app.config import CACHE_DIR, CACHE_VERSION


def plot_key(section: str, points: list[tuple[float, float]]) -> str:
    rounded = [[round(lat, 7), round(lng, 7)] for lat, lng in points]
    raw = json.dumps([CACHE_VERSION, section, rounded])
    return hashlib.sha1(raw.encode()).hexdigest()[:16]


def _result_path(section: str, key: str) -> Path:
    return CACHE_DIR / "results" / section / f"{key}.json"


def read_result(section: str, key: str) -> dict | None:
    path = _result_path(section, key)
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text())
    except (OSError, json.JSONDecodeError):
        return None


def write_result(section: str, key: str, result: dict) -> None:
    path = _result_path(section, key)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(result))


def image_dir(key: str) -> Path:
    path = CACHE_DIR / "images" / key
    path.mkdir(parents=True, exist_ok=True)
    return path


def image_path(key: str, name: str) -> Path:
    return CACHE_DIR / "images" / key / name
