"""
POST /api/analysis/{section}

Body: {"points": [[lat, lng], ...]} — the corners of the selected land.
Returns one dashboard section (see app/schemas/results.py).
Results are cached on disk, so asking again for the same land is instant.
"""

import logging

from fastapi import APIRouter, HTTPException

from app.analysis import SECTIONS
from app.data_sources.planetary_computer import DataSourceError
from app.schemas.plot import PlotRequest
from app.schemas.results import SectionResult
from app.utils import cache

router = APIRouter()
log = logging.getLogger("bhumi.analysis")


def _images_present(result: dict, key: str) -> bool:
    """Cached image results are only usable if their image files still exist."""
    for snapshot in result.get("data", {}).get("snapshots", []):
        if snapshot.get("available") and not cache.image_path(key, snapshot["image"].rsplit("/", 1)[-1]).exists():
            return False
    return True


@router.get("/analysis")
def list_sections():
    """The sections this API can compute."""
    return {"sections": [{"id": k, "label": v.label} for k, v in SECTIONS.items()]}


@router.post("/analysis/{section}", response_model=SectionResult)
def run_section(section: str, plot: PlotRequest, refresh: bool = False):
    spec = SECTIONS.get(section)
    if spec is None:
        raise HTTPException(status_code=404, detail=f"Unknown section '{section}'.")

    key = cache.plot_key(section, plot.points)
    if not refresh:
        cached = cache.read_result(section, key)
        if cached and (not spec.makes_images or _images_present(cached, key)):
            return cached

    try:
        result = spec.run(plot, key)
    except DataSourceError as exc:
        log.warning("%s failed: %s", section, exc)
        raise HTTPException(status_code=502, detail=f"{spec.label} data is unavailable right now. Please try again.") from exc
    except Exception as exc:  # a bug, or unexpected data
        log.exception("%s crashed", section)
        raise HTTPException(status_code=500, detail=f"Something went wrong while checking {spec.label.lower()}.") from exc

    # Fill in the section's default scope and basis where a finding has none.
    for finding in result.findings:
        finding.scope = finding.scope or spec.scope
        finding.basis = finding.basis or spec.basis

    payload = result.model_dump()
    cache.write_result(section, key, payload)
    return payload
