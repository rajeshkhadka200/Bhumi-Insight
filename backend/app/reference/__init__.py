"""
Reference datasets: public data downloaded ONCE by the scripts in
backend/ingest/ and stored in backend/data/. Nothing here calls the network.

  river.py       River lines (covered and open stretches)
  ring_road.py   Kathmandu Ring Road line and the area inside it

Each loader reads its file on first use and keeps it in memory.
"""

import json
from functools import lru_cache

from app.config import BACKEND_DIR

DATA_DIR = BACKEND_DIR / "data"


class ReferenceDataMissing(RuntimeError):
    """A dataset hasn't been downloaded yet (run its script in backend/ingest/)."""


@lru_cache(maxsize=None)
def load_json(name: str) -> dict:
    path = DATA_DIR / name
    if not path.exists():
        raise ReferenceDataMissing(f"{name} is missing; run the matching script in backend/ingest/.")
    return json.loads(path.read_text())
