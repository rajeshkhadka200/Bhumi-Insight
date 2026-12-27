from app.reference import development
from app.schemas.plot import PlotRequest
from app.schemas.results import SectionResult, Source
from app.utils.geometry import to_metric

RADIUS_M = 1000
FIELDS = ("id", "name", "type", "status", "status_note", "cost", "agency", "completion", "length_km", "precision", "sources")


def analyze(plot: PlotRequest) -> SectionResult:
    area = to_metric(plot.polygon())
    nearby = []
    for props, geom in development.projects_metric():
        distance = area.distance(geom)
        if distance <= RADIUS_M:
            nearby.append({**{k: props.get(k) for k in FIELDS}, "distance_m": round(distance)})
    nearby.sort(key=lambda p: (p["distance_m"], p["name"]))

    meta = development.meta()
    return SectionResult(
        section="development",
        data={"radius_m": RADIUS_M, "projects": nearby, "compiled": meta["compiled"]},
        findings=[],
        sources=[Source(
            name=meta["dataset"],
            note=f"Compiled {meta['compiled']} from the news reports linked with each project. "
                 f"{meta['map_data']} Status is as reported, not verified with the agencies.",
        )],
    )
