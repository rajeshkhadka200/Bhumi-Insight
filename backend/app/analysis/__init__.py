"""
Analysis sections. Each module computes one section of the land dashboard.

To add a new section: write a module with an `analyze(plot)` function that
returns a SectionResult, then register it in SECTIONS below.
"""

from dataclasses import dataclass
from typing import Callable

# LEGACY (2026-12-25): the four overview checks only:
# from app.analysis import elevation, high_res_imagery, nearby, satellite_timeline
from app.analysis import (
    # agriculture,  # LEGACY (2026-12-25): Farming tab removed — see legacy/v2_removed_tabs/
    development,
    elevation,
    hazards,
    high_res_imagery,
    land_cover,
    # legal,  # LEGACY (2026-12-25): Legal tab removed
    market,
    nearby,
    # news,  # LEGACY (2026-12-25): News tab removed
    satellite_timeline,
    terrain,
    water_history,
)


@dataclass(frozen=True)
class SectionSpec:
    label: str  # used in error messages
    run: Callable  # run(plot, cache_key) -> SectionResult
    makes_images: bool = False
    # Default labels for findings that don't set their own (see schemas/results.py).
    scope: str | None = None
    basis: str | None = None


SECTIONS: dict[str, SectionSpec] = {
    "nearby": SectionSpec("Nearby places", lambda plot, key: nearby.analyze(plot)),
    "elevation": SectionSpec("Elevation", lambda plot, key: elevation.analyze(plot)),
    "high_res": SectionSpec("Detailed imagery", lambda plot, key: high_res_imagery.analyze(plot)),
    "timeline": SectionSpec("Satellite timeline", satellite_timeline.analyze, makes_images=True),
    # --- Land-intelligence tabs (added 2026-12-25) ---
    # Environment
    "water": SectionSpec("Water history", lambda plot, key: water_history.analyze(plot), scope="parcel", basis="measured"),
    "terrain": SectionSpec("Terrain", lambda plot, key: terrain.analyze(plot), scope="parcel", basis="measured"),
    "land_cover": SectionSpec("Land cover", lambda plot, key: land_cover.analyze(plot), scope="locality", basis="measured"),
    "hazards": SectionSpec("Disaster records", lambda plot, key: hazards.analyze(plot), scope="locality", basis="official"),
    # Development and market
    "development": SectionSpec("Development", lambda plot, key: development.analyze(plot), scope="locality", basis="reported"),
    # LEGACY (2026-12-25): Farming, Legal and News tabs removed (code in legacy/v2_removed_tabs/).
    # "agriculture": SectionSpec("Farming suitability", lambda plot, key: agriculture.analyze(plot), scope="parcel", basis="estimate"),
    "market": SectionSpec("Market", lambda plot, key: market.analyze(plot)),
    # "legal": SectionSpec("Restrictions", lambda plot, key: legal.analyze(plot)),
    # "news": SectionSpec("Local news", lambda plot, key: news.analyze(plot), scope="locality", basis="reported"),
}
