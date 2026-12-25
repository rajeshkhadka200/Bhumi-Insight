"""
Open-Meteo historical weather (ERA5-Land reanalysis, ~9 km grid).

We use temperature only. Free global rainfall models overstate Kathmandu's
rainfall badly, so rainfall needs station records from the Department of
Hydrology and Meteorology instead.
"""

from functools import lru_cache

from app.config import OPEN_METEO_ARCHIVE
from app.data_sources.http import get_json

FIRST_YEAR, LAST_YEAR = 2015, 2024


@lru_cache(maxsize=128)
def temperature_summary(lat: float, lng: float) -> dict:
    data = get_json(
        OPEN_METEO_ARCHIVE,
        {
            "latitude": round(lat, 3),
            "longitude": round(lng, 3),
            "start_date": f"{FIRST_YEAR}-01-01",
            "end_date": f"{LAST_YEAR}-12-31",
            "daily": "temperature_2m_mean,temperature_2m_min,temperature_2m_max",
            "models": "era5_land",
            "timezone": "Asia/Kathmandu",
        },
        what="Climate data",
        timeout=60,
    )
    daily = data.get("daily") or {}
    days = daily.get("time") or []
    mean, low, high = daily.get("temperature_2m_mean") or [], daily.get("temperature_2m_min") or [], daily.get("temperature_2m_max") or []
    years = LAST_YEAR - FIRST_YEAR + 1

    by_month: dict[int, list[float]] = {}
    for day, t in zip(days, mean):
        if t is not None:
            by_month.setdefault(int(day[5:7]), []).append(t)
    monthly = {m: sum(v) / len(v) for m, v in by_month.items()}
    valid = [t for t in mean if t is not None]
    if not valid:
        return {}
    return {
        "period": f"{FIRST_YEAR}–{LAST_YEAR}",
        "annual_mean_c": round(sum(valid) / len(valid), 1),
        "coldest_month_mean_c": round(min(monthly.values()), 1),
        "warmest_month_mean_c": round(max(monthly.values()), 1),
        "frost_days_per_year": round(sum(1 for t in low if t is not None and t < 0) / years, 1),
        "hot_days_per_year": round(sum(1 for t in high if t is not None and t >= 32) / years, 1),
    }
