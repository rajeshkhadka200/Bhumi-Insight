import math

from shapely import line_merge
from shapely.geometry import LineString, MultiLineString, Point, mapping
from shapely.ops import unary_union

from app.analysis import SECTIONS
from app.reference import river as river_data
from app.schemas.plot import PlotRequest
from app.utils import cache
from app.utils.geometry import to_lnglat, to_metric

RADIUS_M = 500
CORRIDOR_HALF_WIDTH_M = 5  # an assumed 10 m wide strip along the line

# 8-point compass, in Nepali and English, starting from north and going clockwise.
COMPASS = [
    ("उत्तर", "north"), ("उत्तर-पूर्व", "north-east"), ("पूर्व", "east"), ("दक्षिण-पूर्व", "south-east"),
    ("दक्षिण", "south"), ("दक्षिण-पश्चिम", "south-west"), ("पश्चिम", "west"), ("उत्तर-पश्चिम", "north-west"),
]


def section_data(section: str, plot: PlotRequest) -> dict:
    """A dashboard section's data, from the disk cache when it has already been worked out."""
    key = cache.plot_key(section, plot.points)
    cached = cache.read_result(section, key)
    if cached:
        return cached["data"]
    result = SECTIONS[section].run(plot, key).model_dump()
    cache.write_result(section, key, result)
    return result["data"]


def direction(origin: Point, target: Point) -> dict:
    """Compass direction from origin to target (metric coordinates)."""
    bearing = math.degrees(math.atan2(target.x - origin.x, target.y - origin.y)) % 360
    ne, en = COMPASS[round(bearing / 45) % 8]
    return {"ne": ne, "en": en, "bearing_deg": round(bearing)}


def _lines(geom) -> list[LineString]:
    """The line pieces of a geometry, longest first, merged where they join (keeping flow direction)."""
    if geom.is_empty:
        return []
    merged = line_merge(geom, directed=True) if isinstance(geom, MultiLineString) else geom
    parts = list(merged.geoms) if hasattr(merged, "geoms") else [merged]
    return sorted((p for p in parts if isinstance(p, LineString) and p.length > 0), key=lambda p: -p.length)


def _point(p: Point) -> list[float]:
    q = to_lnglat(p)
    return [round(q.y, 6), round(q.x, 6)]


def river_facts(plot: PlotRequest) -> dict:
    hidden, open_ = river_data.lines_metric()
    river = unary_union([g for g in (hidden, open_) if not g.is_empty])
    land = to_metric(plot.polygon())
    centre = land.centroid
    zone = land.buffer(RADIUS_M)

    crosses_hidden = land.intersects(hidden)
    crosses_open = land.intersects(open_)
    status = "buried" if crosses_hidden else "visible" if crosses_open else "none"

    facts = {"status": status, "radius_m": RADIUS_M}

    # Around the land (within RADIUS_M)
    near = river.intersection(zone)
    pieces = _lines(near)
    if pieces:
        main = pieces[0]
        facts["nearby"] = {
            "length_m": round(near.length),
            "covered_m": round(hidden.intersection(zone).length),
            "open_m": round(open_.intersection(zone).length),
            "comes_from": direction(centre, Point(main.coords[0])),
            "goes_towards": direction(centre, Point(main.coords[-1])),
        }
    else:
        facts["nearby"] = None

    nearest_m = land.distance(river) if not river.is_empty else None
    facts["nearest_m"] = round(nearest_m) if nearest_m is not None else None
    if nearest_m and nearest_m > 0:
        from shapely.ops import nearest_points

        facts["nearest_direction"] = direction(centre, nearest_points(land, river)[1])

    # On the land
    if status != "none":
        inside = river.intersection(land)
        corridor = river.buffer(CORRIDOR_HALF_WIDTH_M, cap_style="flat").intersection(land)
        main = _lines(inside)[0]
        entry, exit_ = Point(main.coords[0]), Point(main.coords[-1])
        boundary = land.exterior
        facts["on_land"] = {
            "length_m": round(inside.length, 1),
            "covered_m": round(hidden.intersection(land).length, 1),
            "open_m": round(open_.intersection(land).length, 1),
            # Where the line enters and leaves the outline; "inside" when it starts or ends within the land.
            "enters": {**direction(centre, entry), "point": _point(entry), "on_edge": boundary.distance(entry) < 0.5},
            "leaves": {**direction(centre, exit_), "point": _point(exit_), "on_edge": boundary.distance(exit_) < 0.5},
            "corridor_area_sqm": round(corridor.area),
            "corridor_share_pct": round(100 * corridor.area / land.area, 1),
            "corridor_width_m": 2 * CORRIDOR_HALF_WIDTH_M,
            "land_area_sqm": round(land.area),
        }
    else:
        facts["on_land"] = None

    # For drawing the river path in the report: the river within a little more than the radius.
    view = land.buffer(RADIUS_M * 1.25)
    facts["drawing"] = {
        "hidden": mapping(to_lnglat(hidden.intersection(view))) if not hidden.intersection(view).is_empty else None,
        "open": mapping(to_lnglat(open_.intersection(view))) if not open_.intersection(view).is_empty else None,
        "zone": mapping(to_lnglat(zone.simplify(2))),
    }
    return facts


def basic_facts(plot: PlotRequest, location: str | None) -> dict:
    land = plot.polygon()
    c = land.centroid
    elevation = section_data("elevation", plot)
    return {
        "location": location or None,
        "latitude": round(c.y, 6),
        "longitude": round(c.x, 6),
        "elevation_m": round(elevation["mean_m"]),
        "elevation_min_m": round(elevation["min_m"]),
        "elevation_max_m": round(elevation["max_m"]),
        "area_sqm": round(to_metric(land).area),
    }
