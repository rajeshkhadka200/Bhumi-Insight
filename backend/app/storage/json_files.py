"""
File storage: one JSON file per document.

    <STORAGE_DIR>/<collection>/<id>.json

Writes go to a temporary file first and are then swapped in, so a crash
never leaves a half-written document.
"""

import json
import os
import tempfile
import threading
from pathlib import Path

from app.storage.base import Collection, check_id

_lock = threading.Lock()


class JsonFileCollection(Collection):
    def __init__(self, name: str, root: Path):
        super().__init__(name)
        self.folder = root / self.name

    def _path(self, doc_id: str) -> Path:
        return self.folder / f"{check_id(doc_id)}.json"

    def get(self, doc_id: str) -> dict | None:
        path = self._path(doc_id)
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return None
        except (OSError, json.JSONDecodeError):
            return None

    def put(self, doc_id: str, doc: dict) -> None:
        path = self._path(doc_id)
        text = json.dumps(doc, ensure_ascii=False, indent=1)
        with _lock:
            self.folder.mkdir(parents=True, exist_ok=True)
            fd, tmp = tempfile.mkstemp(dir=self.folder, suffix=".tmp")
            try:
                with os.fdopen(fd, "w", encoding="utf-8") as f:
                    f.write(text)
                os.replace(tmp, path)
            except BaseException:
                Path(tmp).unlink(missing_ok=True)
                raise

    def delete(self, doc_id: str) -> bool:
        path = self._path(doc_id)
        with _lock:
            try:
                path.unlink()
                return True
            except FileNotFoundError:
                return False

    def all(self) -> list[dict]:
        if not self.folder.exists():
            return []
        docs = []
        for path in sorted(self.folder.glob("*.json")):
            doc = self.get(path.stem)
            if doc is not None:
                docs.append(doc)
        return docs
