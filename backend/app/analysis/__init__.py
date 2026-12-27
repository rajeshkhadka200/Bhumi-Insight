from dataclasses import dataclass
from typing import Callable

from app.analysis import development, elevation, nearby, river


@dataclass(frozen=True)
class SectionSpec:
    label: str  # used in error messages
    run: Callable  # run(plot, cache_key) -> SectionResult
    # Default labels for findings that don't set their own (see schemas/results.py).
    scope: str | None = None
    basis: str | None = None


SECTIONS: dict[str, SectionSpec] = {
    # Hospitals and schools within 500 m, and the Ring Road
    "nearby": SectionSpec("Nearby places", lambda plot, key: nearby.analyze(plot)),
    "elevation": SectionSpec("Elevation", lambda plot, key: elevation.analyze(plot)),
    # Hidden-river check, from saved OpenStreetMap lines
    "river": SectionSpec("River", lambda plot, key: river.analyze(plot), scope="parcel", basis="measured"),
    # Projects within 1 km, from news reports
    "development": SectionSpec("Future development", lambda plot, key: development.analyze(plot), scope="locality", basis="reported"),
}
