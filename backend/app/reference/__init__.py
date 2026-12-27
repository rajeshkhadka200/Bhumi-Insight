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
