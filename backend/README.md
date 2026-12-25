# BHUMI-insights — Backend (analysis API)

A small FastAPI server. The frontend sends the corners of the selected land;
the server checks it against free public data and returns one dashboard section
at a time.

No database, no API keys, no Docker. Results are cached as files on disk, and
collected data is stored as JSON files through `app/storage/` (a database can
replace it later without changing other code).

## Run locally

Tested with Python 3.14.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- API docs (try requests in the browser): http://localhost:8000/docs
- The frontend dev server forwards `/api/...` here, so run both together.

Tests (offline, under a second):

```bash
python -m pytest
```

## How a request flows

```
Frontend                         Backend
────────                         ───────
POST /api/analysis/nearby  ──▶   routers/analysis.py     checks the outline (schemas/plot.py)
{ "points": [[lat, lng]…] }       │                      looks in the cache (utils/cache.py)
                                  ▼
                                 analysis/nearby.py       does the actual check
                                  │
                                  ▼
                                 data_sources/…           fetches satellite / map data
                                  │
                           ◀──   SectionResult            { data, findings, sources }
```

Every section returns the same shape (`schemas/results.py`):

| Field | What it holds |
|---|---|
| `data` | Numbers and lists the dashboard card draws |
| `findings` | Plain-language results, each with a level: `warning`, `caution`, `info`, `good` |
| `sources` | Where the data came from, with links |

Each finding can also carry three optional labels: `scope` (parcel / locality /
region), `basis` (measured, official, verified, reported, asking_price, estimate,
unverified) and `confidence` (high / medium / low). See `schemas/results.py`.

## Folder structure

```
backend/
├── app/
│   ├── main.py              Starts the app; turns validation errors into one plain sentence
│   ├── config.py            All settings in one place (valley bounds, limits, URLs, cache folder)
│   │
│   ├── routers/             URL endpoints — thin, no analysis logic here
│   │   ├── health.py          GET  /api/health
│   │   ├── analysis.py        GET  /api/analysis           (list of sections)
│   │   │                      POST /api/analysis/{section} (run one section)
│   │   └── images.py          GET  /api/images/{key}/{name} (generated satellite pictures)
│   │
│   ├── analysis/            One file per dashboard section — this is where the checks live
│   │   ├── __init__.py        The list of sections (add new ones here)
│   │   ├── nearby.py          Roads, rivers (+ legal setbacks) and buildings within 200 m
│   │   ├── elevation.py       Height of the land above sea level
│   │   ├── high_res_imagery.py    Dated detailed pictures for the "Then and now" slider
│   │   ├── satellite_timeline.py  One picture every ~5 years since 1989 (saved as PNG)
│   │   │   ── land-intelligence tabs ──
│   │   ├── water_history.py   Environment: water seen on the land since 1984 (restored from legacy/)
│   │   ├── terrain.py         Environment: slope, height above the nearest river (restored)
│   │   ├── land_cover.py      Environment: yearly land cover 2017–2023 (restored)
│   │   ├── hazards.py         Environment: government flood/landslide records within 1 km
│   │   ├── development.py     Development: projects under construction or proposed within 2 km
│   │   ├── market.py          Market: official valuations, asking prices, road-access facts
│   │   └── common.py          Small text helpers
│   │
│   ├── data_sources/        Talking to outside services — nothing else does network calls
│   │   ├── planetary_computer.py  Satellite pictures and elevation (Microsoft Planetary Computer)
│   │   ├── overpass.py            OpenStreetMap rivers, roads, buildings; construction and proposed projects
│   │   ├── esri_wayback.py        Archive of dated detailed imagery (Esri Wayback)
│   │   ├── bipad.py               Government disaster records (BIPAD Portal), kept for a day
│   │   └── http.py                Shared helper for simple JSON requests
│   │
│   ├── rules/               Rules that come from law, not data — review when the law changes
│   │   └── river_setbacks.py  No-build distance from each river
│   │
│   ├── schemas/             The shapes of requests and responses
│   │   ├── plot.py            The land outline + validation (inside the valley, no crossing, ≤ 1 km²)
│   │   └── results.py         SectionResult, Finding, Source
│   │
│   ├── storage/             Saved data (news, projects, valuations…) — the only place that knows where it lives
│   │   ├── __init__.py        collection("name") → get / put / delete / all
│   │   ├── base.py            The interface any storage must follow
│   │   └── json_files.py      Today's storage: one JSON file per document in .storage/
│   │
│   └── utils/
│       ├── geometry.py        Metres ↔ degrees, buffers, distances (UTM zone 45N)
│       └── cache.py           Save/load results and images on disk
│
├── legacy/                  Retired code kept for reference, incl. the Farming/Legal/News tabs (see legacy/README.md)
├── tests/                   pytest — no network needed
├── requirements.txt         Exact package versions
└── .env.example             Optional settings (copy to .env)
```

The rule of thumb: **routers** handle HTTP, **analysis** decides what the data
means, **data_sources** fetch it. A section never makes HTTP calls itself, and a
router never does analysis.

## Sections and their data

| Section id | What it gives the dashboard | Data used | Detail |
|---|---|---|---|
| `nearby` | Nearest roads, rivers with setbacks, building count within 200 m | OpenStreetMap (Overpass API) | as mapped |
| `elevation` | Height above sea level | Copernicus DEM GLO-30 | 30 m |
| `high_res` | Dated pictures for the "Then and now" slider | Esri World Imagery Wayback | ~0.3–0.6 m |
| `timeline` | One picture about every five years since 1989 | Landsat 5/7/8/9, Sentinel-2 | 30 m / 10 m |
| `water` | Water seen on or near the land since 1984 | JRC Global Surface Water | 30 m |
| `terrain` | Slope, low spots, height above the nearest river | Copernicus DEM + OpenStreetMap | 30 m |
| `land_cover` | Land use of the plot and its surroundings by year | Impact Observatory / Esri | 10 m |
| `hazards` | Floods, landslides, erosion recorded within 1 km | BIPAD Portal (Government of Nepal) | ward / tole |
| `development` | Projects within 2 km, each with its status source | OpenStreetMap + entered `projects` | as mapped |
| `market` | Official valuations, asking prices, price factors | Entered `valuations` + OpenStreetMap | — |

Every finding carries `scope` (parcel / locality / region) and `basis`
(measured, official, reported, estimate…). A section can set defaults in
`SECTIONS` (`scope=`, `basis=`); the router fills them in where a finding has none.

All are free and need no account. Typical time for a new plot: 2–15 seconds per
section, run in parallel. The same outline again is instant (cached).

## Entering valuations and projects

Official land valuations, asking prices and government projects are not
available as open data, so they are entered by hand from published sources.
Each is one JSON file (or `collection("…").put(id, doc)` from Python).

`backend/.storage/valuations/<id>.json`

```json
{
  "kind": "official",                      // or "asking_price"
  "label": "Ward 14, along Bagmati Marg",
  "price_npr": 2500000, "per": "aana",
  "date": "2025-07-17",
  "source_name": "Land Revenue Office, Kalimati", "source_url": "https://…",
  "area": { "type": "Polygon", "coordinates": [[[85.29, 27.68], …]] }   // or "lng"/"lat" for a listing
}
```

`backend/.storage/projects/<id>.json`

```json
{
  "name": "Outer Ring Road (section 2)", "type": "Highway",
  "status": "approved",                    // proposed | approved | funded | tendered | ongoing | completed
  "basis": "official",                     // official notice, or "reported" for news
  "source_name": "Department of Roads", "source_url": "https://…", "date": "2024-05-01",
  "geometry": { "type": "LineString", "coordinates": [[85.30, 27.66], …] }   // or "lng"/"lat"
}
```

Nothing is shown for an area until an entry covers it; the page says so.

## Adding a new section

1. Create `app/analysis/my_check.py` with `analyze(plot) -> SectionResult`.
2. If it needs a new outside service, add a file in `app/data_sources/`.
3. Register it in `app/analysis/__init__.py`.
4. Add it to `frontend/src/content/analysisSections.js` and give it a card.

## Errors

| Status | When | Message shown to the user |
|---|---|---|
| 422 | Bad outline (outside the valley, crossing edges, too big) | One plain sentence |
| 404 | Unknown section | — |
| 502 | An outside data service failed or timed out | "{Section} data is unavailable right now. Please try again." |
| 500 | A bug | "Something went wrong while checking …" (details in the server log) |

## Things to keep in mind

- **River setbacks** (`rules/river_setbacks.py`) have changed several times and are
  contested in court. Update `RULES` and `LAST_REVIEWED` when they change.
- **Storage:** `backend/.storage/` holds collected data, one folder per collection.
  To use a database later, add a module in `app/storage/` that implements
  `Collection` and register it in `_BACKENDS`; then set `BHUMI_STORAGE`.
- **Retired code** goes to `legacy/` with a note in its README, not into the bin.
- **Cache:** delete `backend/.cache/` to start fresh. Change `CACHE_VERSION` in
  `config.py` when a section's output shape changes.
