"""The land outline sent by the frontend."""

from pydantic import BaseModel, Field, field_validator, model_validator
from shapely.geometry import Polygon

from app.config import MAX_PLOT_AREA_SQM, VALLEY_BOUNDS
from app.utils.geometry import to_metric


class PlotRequest(BaseModel):
    """Corners of the selected land, in order, as [latitude, longitude] pairs."""

    points: list[tuple[float, float]] = Field(..., min_length=3, max_length=200)

    @field_validator("points")
    @classmethod
    def corners_inside_valley(cls, points):
        b = VALLEY_BOUNDS
        for lat, lng in points:
            if not (b["south"] <= lat <= b["north"] and b["west"] <= lng <= b["east"]):
                raise ValueError("Every corner must be inside Kathmandu Valley.")
        return points

    @model_validator(mode="after")
    def valid_shape(self):
        polygon = self.polygon()
        if not polygon.is_valid:
            raise ValueError("The outline crosses itself. Redraw the land without crossing edges.")
        area = to_metric(polygon).area
        if area < 1:
            raise ValueError("The outline is too small.")
        if area > MAX_PLOT_AREA_SQM:
            raise ValueError("The selected area is larger than 1 km². Select a single plot of land.")
        return self

    def polygon(self) -> Polygon:
        """Shapely polygon in longitude/latitude order (x, y)."""
        return Polygon([(lng, lat) for lat, lng in self.points])
