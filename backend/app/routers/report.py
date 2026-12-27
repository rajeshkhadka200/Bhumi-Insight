import logging

from fastapi import APIRouter, HTTPException
from pydantic import Field

from app.data_sources.planetary_computer import DataSourceError
from app.report import facts, writer
from app.schemas.plot import PlotRequest
from app.utils import cache

router = APIRouter()
log = logging.getLogger("bhumi.report")


class ReportRequest(PlotRequest):
    location: str | None = Field(default=None, max_length=400)


@router.post("/report")
def make_report(body: ReportRequest, refresh: bool = False):
    plot = PlotRequest(points=body.points)
    key = cache.plot_key(f"report-{writer.PROMPT_VERSION}-{body.location or ''}", plot.points)
    if not refresh:
        cached = cache.read_result("report", key)
        if cached:
            return cached
    try:
        basic = facts.basic_facts(plot, body.location)
        river = facts.river_facts(plot)
    except DataSourceError as exc:
        log.warning("report facts failed: %s", exc)
        raise HTTPException(status_code=502, detail="Elevation data is unavailable right now. Please try again.") from exc
    except Exception as exc:
        log.exception("report crashed")
        raise HTTPException(status_code=500, detail="Something went wrong while preparing the report.") from exc

    payload = {"basic": basic, "river": river, "text": writer.write(basic, river)}
    # Don't keep fixed wording that only stood in for an unreachable Gemini: try again next time.
    if payload["text"]["model"] or not writer.gemini.available():
        cache.write_result("report", key, payload)
    return payload
