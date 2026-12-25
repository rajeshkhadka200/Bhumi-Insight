"""
No-construction setbacks along Kathmandu Valley rivers.

IMPORTANT: these rules have changed several times and are legally contested.
  - 2008: Cabinet decision — 20 m for Bagmati, Bishnumati, Manohara; 4–12 m for other streams.
  - 2024: Supreme Court added an extra 20 m buffer.
  - Jan 2026: Supreme Court partially overturned the extra buffer.
  - May 2026 (as reported): river-by-river setbacks below.
Update RULES and LAST_REVIEWED whenever the law or a court order changes.
Results are shown to users as "may fall within", never as a legal determination.
"""

import re

LAST_REVIEWED = "2026-12-24"

SOURCE_NOTE = (
    "Setbacks as reported in May 2026 following Supreme Court review "
    "(earlier: 2008 Cabinet decision; 2024 ruling partly overturned in Jan 2026). "
    "Confirm with the municipality before buying."
)

SOURCE_URLS = [
    "https://english.khabarhub.com/?p=549798",
    "https://kathmandupost.com/national/2026/01/18/supreme-court-partially-overturns-ruling-on-additional-20-metre-buffer-along-riverbanks",
]

# (names as they appear on maps, setback in metres)
RULES: list[tuple[tuple[str, ...], int]] = [
    (("bagmati", "bishnumati", "vishnumati", "manohara", "manahara"), 20),
    (("nakkhu", "nakhu"), 12),
    (("balkhu", "karmanasa", "karmnasa", "koike", "sale", "mahadev"), 10),
    (("karkhusi",), 6),
]

# Applies to every other named or unnamed river/stream.
DEFAULT_SETBACK_M = 4


def setback_for(name: str | None) -> tuple[int, str]:
    """Return (setback in metres, which rule applied) for a river name."""
    if name:
        words = set(re.findall(r"[a-z]+", name.lower()))
        for names, metres in RULES:
            matched = words.intersection(names)
            if matched:
                return metres, f"{metres} m rule for {matched.pop().title()}"
    return DEFAULT_SETBACK_M, f"{DEFAULT_SETBACK_M} m rule for smaller rivers and streams"
