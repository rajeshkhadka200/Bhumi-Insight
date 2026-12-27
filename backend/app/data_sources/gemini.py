import json
import time

import httpx

from app.config import GEMINI_API_KEY, GEMINI_MODEL, GEMINI_TIMEOUT_SECONDS, GEMINI_URL
from app.data_sources.planetary_computer import DataSourceError


def available() -> bool:
    return bool(GEMINI_API_KEY)


def generate_json(system: str, prompt: str, schema: dict) -> dict:
    if not GEMINI_API_KEY:
        raise DataSourceError("No Gemini API key set.")
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
            "responseSchema": schema,
            "thinkingConfig": {"thinkingBudget": 512},
        },
    }
    # One retry: the free tier sometimes answers 429/503 or stalls for a moment.
    last = None
    for attempt in range(2):
        try:
            return _ask(body)
        except _Retryable as exc:
            last = exc
            if attempt == 0:
                time.sleep(min(exc.wait, 10))
    raise DataSourceError(str(last)) from None


class _Retryable(Exception):
    def __init__(self, message: str, wait: float = 2):
        super().__init__(message)
        self.wait = wait


def _ask(body: dict) -> dict:
    try:
        response = httpx.post(
            GEMINI_URL.format(model=GEMINI_MODEL),
            headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
            json=body,
            timeout=GEMINI_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
        data = response.json()
        text = "".join(p.get("text", "") for p in data["candidates"][0]["content"]["parts"] if not p.get("thought"))
        return json.loads(text)
    except httpx.HTTPStatusError as exc:
        # Never log or return the request itself: its headers hold the key.
        status = exc.response.status_code
        if status in (429, 500, 503):
            wait = _retry_delay(exc.response)
            # A daily quota (the free tier allows a set number of requests a day) won't clear in seconds.
            if wait <= 10:
                raise _Retryable(f"Gemini answered {status}.", wait) from None
            raise DataSourceError(f"Gemini answered {status} (quota; retry in {round(wait)} s).") from None
        raise DataSourceError(f"Gemini answered {status}.") from None
    except httpx.TimeoutException:
        raise _Retryable("Gemini timed out.", 0) from None
    except (httpx.HTTPError, KeyError, IndexError, ValueError) as exc:
        raise DataSourceError(f"Gemini failed: {type(exc).__name__}") from None


def _retry_delay(response: httpx.Response) -> float:
    """Seconds Gemini asks us to wait: from its error details ("28208s") or Retry-After; 3 if neither."""
    try:
        for detail in response.json()["error"].get("details", []):
            if "retryDelay" in detail:
                return float(str(detail["retryDelay"]).rstrip("s"))
    except (ValueError, KeyError, TypeError, AttributeError):
        pass
    try:
        return float(response.headers.get("retry-after", 3))
    except ValueError:
        return 3
