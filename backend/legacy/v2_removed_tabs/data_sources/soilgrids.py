"""
SoilGrids 2.0 (ISRIC): global soil property maps at 250 m.

Uses ISRIC's point query service (one small request per plot; the service
allows about 5 requests a minute). Built-up areas are often left empty,
which we report as "no soil data" rather than guessing.
"""

from functools import lru_cache

from app.data_sources.http import get_json

QUERY_URL = "https://rest.isric.org/soilgrids/v2.0/properties/query"
DEPTH = "5-15cm"  # topsoil, below the surface crust
# property: (label, unit) — the service says how to scale each value (d_factor)
PROPERTIES = {
    "phh2o": ("Soil pH", ""),
    "soc": ("Organic carbon", "g/kg"),
    "nitrogen": ("Nitrogen", "g/kg"),
    "clay": ("Clay", "%"),
    "sand": ("Sand", "%"),
}


@lru_cache(maxsize=256)
def topsoil(lng: float, lat: float) -> dict:
    """{prop: {"label", "value", "unit"}} with value None where SoilGrids has no data."""
    params = [("lon", round(lng, 5)), ("lat", round(lat, 5)), ("depth", DEPTH), ("value", "mean")]
    params += [("property", p) for p in PROPERTIES]
    data = get_json(QUERY_URL, params, what="SoilGrids", timeout=30)

    out = {p: {"label": label, "value": None, "unit": unit} for p, (label, unit) in PROPERTIES.items()}
    for layer in data.get("properties", {}).get("layers", []):
        name = layer.get("name")
        if name not in out:
            continue
        factor = (layer.get("unit_measure") or {}).get("d_factor") or 1
        for depth in layer.get("depths", []):
            mean = (depth.get("values") or {}).get("mean")
            if depth.get("label") == DEPTH and mean is not None:
                out[name]["value"] = round(mean / factor, 2 if name == "nitrogen" else 1)
    return out
