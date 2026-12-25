# Legacy backend code (kept for reference, not used)

Nothing in `app/` imports from this folder. It holds earlier versions of
analysis code, so it can be read, compared or brought back.

## v1_full_report/ (retired 2026-12-25)

The checks from the first full plot report, removed when the dashboard was
cut down to the essentials. These are the exact final versions; each was
checked against the compiled copies Python had left behind.

| File | What it did | Replaced by |
|---|---|---|
| `analysis/water_history.py` | JRC surface-water history: how often water was seen on the plot since 1984 | Nothing yet (planned for the Environment tab) |
| `analysis/land_cover.py` | ESA WorldCover / Dynamic World land-cover shares for the plot | Nothing yet (planned) |
| `analysis/terrain.py` | Slope, height above the nearest river, terrain shape | `app/analysis/elevation.py` (elevation only) |
| `analysis/surroundings.py` | Rivers, ponds, roads, temples, heritage sites, power lines, forests, airport | `app/analysis/nearby.py` (roads, rivers, buildings) |
| `analysis/common.py` | Small text helpers (`km_or_m`, `pct`) used by the files above | — |
| `data_sources/overpass.py` | The wider OpenStreetMap query those checks needed | `app/data_sources/overpass.py` (rivers, roads, buildings only) |

### Bringing a check back

1. Copy the file (plus `common.py`) into `app/analysis/`.
2. If it uses OpenStreetMap features the current query no longer fetches
   (ponds, temples, power lines…), add a new query function next to the
   existing one in `app/data_sources/overpass.py`. Don't replace the existing function.
3. Register it in `SECTIONS` in `app/analysis/__init__.py`. The old entries were:

```python
"water": SectionSpec("Water history", lambda plot, key: water_history.analyze(plot)),
"terrain": SectionSpec("Terrain", lambda plot, key: terrain.analyze(plot)),
"land_cover": SectionSpec("Land cover", lambda plot, key: land_cover.analyze(plot)),
"surroundings": SectionSpec("Surroundings", lambda plot, key: surroundings.analyze(plot)),
```

4. Bump `CACHE_VERSION` in `app/config.py`.

## v2_removed_tabs/ (retired 2026-12-25)

The Farming, Legal and News tabs, removed by team decision. Working code with
offline tests, kept for reference.

| File | What it did |
|---|---|
| `analysis/agriculture.py` | Farming suitability checklist: slope, soil, temperature, water, current use |
| `analysis/legal.py` | River setbacks, protected/heritage/military/airport zones, what needs Malpot |
| `analysis/news.py` | Local news by topic with relevance, shared search cached per place |
| `data_sources/soilgrids.py` | ISRIC SoilGrids point query |
| `data_sources/open_meteo.py` | ERA5-Land temperature summary |
| `data_sources/nominatim.py` | Place names in English and Nepali |
| `data_sources/news_sites.py` | Onlinekhabar / Nepalnews WordPress search |
| `data_sources/gdelt.py` | GDELT news index (rate-limited) |
| `tests/removed_land_intelligence_tests.py` | Their tests (renamed so pytest skips them) |

To restore one: move its files back into `app/`, uncomment its `SECTIONS`
entry in `app/analysis/__init__.py` and its URLs in `app/config.py`
(Legal also needs the zone lines in `overpass._planning_query`), move its
tests back into `tests/` as `test_*.py`, and restore the frontend tab
(see `frontend/legacy/README.md`).
