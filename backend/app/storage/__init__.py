"""
Where the app keeps data it collects or curates (news articles, project
lists, land valuations…). Analysis results are cached separately in
app/utils/cache.py.

Use it like this, and nothing else:

    from app.storage import collection
    news = collection("news")
    news.put("abc123", {...})
    news.get("abc123")

Today every collection is a folder of JSON files (BHUMI_STORAGE=files).
To move to a database later: add a module next to json_files.py that
implements app.storage.base.Collection, and pick it in _BACKENDS below.
No other code needs to change.
"""

from functools import lru_cache

from app import config
from app.storage.base import Collection, InvalidIdError
from app.storage.json_files import JsonFileCollection

_BACKENDS = {
    "files": lambda name: JsonFileCollection(name, config.STORAGE_DIR),
}


@lru_cache(maxsize=None)
def collection(name: str) -> Collection:
    try:
        make = _BACKENDS[config.STORAGE_BACKEND]
    except KeyError:
        raise RuntimeError(f"Unknown BHUMI_STORAGE '{config.STORAGE_BACKEND}'. Options: {', '.join(_BACKENDS)}") from None
    return make(name)


__all__ = ["collection", "Collection", "InvalidIdError"]
