"""
High-detail imagery history: every distinct sub-metre satellite picture of the
land in Esri's archive since 2014, with its real capture date, for a
before/after comparison on the dashboard.
"""

from app.data_sources import esri_wayback
from app.schemas.plot import PlotRequest
from app.schemas.results import Finding, SectionResult, Source


def analyze(plot: PlotRequest) -> SectionResult:
    centre = plot.polygon().centroid
    versions = esri_wayback.captures_at(centre.x, centre.y)

    findings = []
    if len(versions) >= 2:
        findings.append(Finding(
            level="info",
            title=f"{len(versions)} detailed pictures from {versions[0]['capture_date'][:4]} to {versions[-1]['capture_date'][:4]}",
            detail="Compare them on the before-and-after slider.",
        ))

    return SectionResult(
        section="high_res",
        data={"versions": versions},
        findings=findings,
        sources=[Source(
            name="Esri World Imagery Wayback",
            url="https://livingatlas.arcgis.com/wayback/",
            note="Imagery © Esri, Maxar, Earthstar Geographics and others. Dates are capture dates at the centre of the land.",
        )],
    )
