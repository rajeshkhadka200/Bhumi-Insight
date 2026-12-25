"""
River: does the river run through this land, and is it visible or buried?

Worked out from the saved OpenStreetMap lines of the whole river
(see ingest/river.py). `status` is one of:

  buried   a covered stretch crosses the plot outline (dotted on Mapcarta,
           no blue line on the OpenStreetMap / Google map)
           -> "YES" — the river is invisible, buried under the land
  visible  only an open stretch crosses it (solid blue on both maps)
           -> "YES" — the river is visible, not buried under the land
  none     no stretch of the river crosses it -> "NO"

If both kinds cross the plot, "buried" wins: part of the river is under the land.

No tolerance band: the mapped centre line has to cross the outline. The
distance to the nearest covered stretch is returned too so the map can frame it.
Saved file; no network calls.
"""

from shapely.ops import nearest_points

from app.reference import river as river_data
from app.schemas.plot import PlotRequest
from app.schemas.results import SectionResult, Source
from app.utils.geometry import to_lnglat, to_metric

# Frame the river on the map when it's this close to the plot.
FRAME_WITHIN_M = 400


def analyze(plot: PlotRequest) -> SectionResult:
    meta = river_data.meta()
    hidden, open_ = river_data.lines_metric()
    area = to_metric(plot.polygon())

    under = area.intersects(hidden)
    across_open = area.intersects(open_)
    status = "buried" if under else "visible" if across_open else "none"
    hidden_m = area.distance(hidden) if not hidden.is_empty else None
    open_m = area.distance(open_) if not open_.is_empty else None

    focus = None
    nearest = min((g for g in (hidden, open_) if not g.is_empty), key=area.distance, default=None)
    if nearest is not None and area.distance(nearest) <= FRAME_WITHIN_M:
        p = to_lnglat(nearest_points(area, nearest)[1])
        focus = [p.y, p.x]

    return SectionResult(
        section="river",
        data={
            "answer": "NO" if status == "none" else "YES",
            "status": status,
            "under_land_m": round(area.intersection(hidden).length, 1) if under else 0,
            "open_on_land_m": round(area.intersection(open_).length, 1) if across_open else 0,
            "hidden_distance_m": round(hidden_m, 1) if hidden_m is not None else None,
            "open_distance_m": round(open_m, 1) if open_m is not None else None,
            "focus": focus,  # [lat, lng] of the nearest river point, when close
            "river": river_data.data()["features"],
            "totals": {"hidden_m": meta["hidden_m"], "open_m": meta["open_m"]},
        },
        findings=[],
        sources=[Source(
            name=meta["dataset"],
            url=meta["source_url"],
            note=f"{meta['licence']}. Saved {meta['fetched']}. Covered stretches are those mapped as culvert or tunnel "
                 "(the dotted line on Mapcarta). Mapped by volunteers, not surveyed.",
        )],
    )
