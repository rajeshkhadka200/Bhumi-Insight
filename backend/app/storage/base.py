"""
The storage interface every backend must follow.

A *collection* is a named set of JSON documents, each with a string id,
for example collection("news") or collection("projects").
Code outside this package only ever uses these four methods, so changing
where data lives (files today, a database later) changes nothing else.
"""

import re
from abc import ABC, abstractmethod

# Ids become file names in the file backend, so keep them simple.
VALID_ID = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
VALID_NAME = VALID_ID


class InvalidIdError(ValueError):
    pass


def check_id(value: str, what: str = "id") -> str:
    if not isinstance(value, str) or not VALID_ID.match(value):
        raise InvalidIdError(f"Invalid {what} {value!r}: use letters, digits, '-' or '_' (max 128).")
    return value


class Collection(ABC):
    """A named set of JSON documents."""

    def __init__(self, name: str):
        self.name = check_id(name, "collection name")

    @abstractmethod
    def get(self, doc_id: str) -> dict | None:
        """The document, or None if it doesn't exist."""

    @abstractmethod
    def put(self, doc_id: str, doc: dict) -> None:
        """Create or fully replace a document."""

    @abstractmethod
    def delete(self, doc_id: str) -> bool:
        """Remove a document. Returns False if it didn't exist."""

    @abstractmethod
    def all(self) -> list[dict]:
        """Every document in the collection (MVP sizes only; a database backend can add queries)."""
