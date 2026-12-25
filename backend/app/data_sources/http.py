"""Shared HTTP helper for the simple JSON services (one place for timeouts and errors)."""

import httpx

from app.config import HTTP_TIMEOUT_SECONDS, USER_AGENT
from app.data_sources.planetary_computer import DataSourceError


def get_json(url: str, params: dict | None = None, what: str = "data", timeout: float = HTTP_TIMEOUT_SECONDS):
    try:
        response = httpx.get(url, params=params, headers={"User-Agent": USER_AGENT}, timeout=timeout, follow_redirects=True)
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise DataSourceError(f"{what} is unavailable ({exc}).") from exc
