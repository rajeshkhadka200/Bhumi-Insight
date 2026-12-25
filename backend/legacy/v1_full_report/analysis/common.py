"""Small helpers shared by the analysis modules."""


def km_or_m(metres: float) -> str:
    """Human-readable distance: '45 m' or '1.2 km'."""
    if metres >= 1000:
        return f"{metres / 1000:.1f} km"
    return f"{metres:.0f} m"


def pct(value: float) -> str:
    return f"{value * 100:.0f}%"
