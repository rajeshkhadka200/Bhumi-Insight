# BHUMI-insights — Backend (analysis API)

A small FastAPI server. The frontend sends the corners of the selected land;
the server checks it against free public data and returns one dashboard section
at a time.

No database, no API keys, no Docker. Results are cached as files on disk.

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
│   │   └── report.py          POST /api/report             (facts + Nepali wording for the one-page PDF)
│   │
│   ├── analysis/            One file per dashboard section — this is where the checks live
│   │   ├── __init__.py        The list of sections (add new ones here)
│   │   ├── nearby.py          Hospitals and schools/colleges within 500 m; Ring Road distance, inside/outside
│   │   ├── elevation.py       Height of the land above sea level
│   │   └── river.py           River: does it cross the land, visible or buried?
│   │
│   ├── data_sources/        Talking to outside services — nothing else does network calls
│   │   ├── planetary_computer.py  Satellite pictures and elevation (Microsoft Planetary Computer)
│   │   ├── overpass.py            OpenStreetMap hospitals, schools and colleges
│   │   └── gemini.py              Google Gemini (report wording only; key in .env)
│   │
│   ├── report/              The one-page Nepali report
│   │   ├── facts.py           Measures everything the report says: location, elevation, the river's path
│   │   │                      within 500 m, where it enters/leaves the land, length and approximate area
│   │   └── writer.py          Asks Gemini to word those facts in Nepali; rejects any text whose numbers
│   │                          aren't in the facts and uses fixed Nepali wording instead
│   │
│   ├── reference/           Reads the saved datasets in data/ (no network): river lines, Ring Road
│   │
│   ├── schemas/             The shapes of requests and responses
│   │   ├── plot.py            The land outline + validation (inside the valley, no crossing, ≤ 10 km²)
│   │   └── results.py         SectionResult, Finding, Source
│   │
│   └── utils/
│       ├── geometry.py        Metres ↔ degrees, buffers, distances (UTM zone 45N)
│       └── cache.py           Save/load results on disk
│
├── data/                    Public datasets downloaded once by ingest/ (river lines, Ring Road)
├── ingest/                  One script per dataset: download → clean → write data/ (run by hand, never by the app)
├── requirements.txt         Exact package versions
└── .env.example             Optional settings (copy to .env)
```

The rule of thumb: **routers** handle HTTP, **analysis** decides what the data
means, **data_sources** fetch it. A section never makes HTTP calls itself, and a
router never does analysis.

## Sections and their data

| Section id | What it gives the dashboard | Data used | Detail |
|---|---|---|---|
| `nearby` | Hospitals and schools/colleges within 500 m with exact distances (edge of land to edge of place); distance to the Ring Road and whether the land is inside or outside it | OpenStreetMap (Overpass API, live) + `data/ring_road.geojson` | as mapped |
| `elevation` | Height above sea level | Copernicus DEM GLO-30 | 30 m |
| `river` | Does the river cross the plot outline? `buried` (a covered / culvert stretch crosses: YES, invisible and buried), `visible` (only an open stretch crosses: YES, visible, not buried) or `none` (NO). Also returns the whole river for the map | `data/river.geojson` | OpenStreetMap line, volunteer-mapped |

All show on the plot page (Overview).

## Saved datasets (`data/`) and how to refresh them

| File | What | Source | Refresh with |
|---|---|---|---|
| `ring_road.geojson` | Kathmandu Ring Road (NH39) line, and the area inside it | OpenStreetMap relation 15099646 (ODbL) | `python -m ingest.ring_road` |
| `river.geojson` | The whole river, each stretch marked covered or open — the same data Mapcarta draws dotted / solid | OpenStreetMap (ODbL) | `python -m ingest.river` |

The river lines are volunteer-mapped, not surveyed: the check answers from the mapped
centre line, with no margin.

Every finding carries `scope` (parcel / locality / region) and `basis`
(measured, official, reported, estimate…). A section can set defaults in
`SECTIONS` (`scope=`, `basis=`); the router fills them in where a finding has none.

All are free and need no account. Typical time for a new plot: 2–15 seconds per
section, run in parallel. The same outline again is instant (cached).

## Adding a new section

1. Create `app/analysis/my_check.py` with `analyze(plot) -> SectionResult`.
2. If it needs a new outside service, add a file in `app/data_sources/`.
3. Register it in `app/analysis/__init__.py`.
4. Add it to `frontend/src/content/analysisSections.js` and give it a card.

## The report and Gemini

`POST /api/report` returns `{basic, river, text}`. Every fact and number comes from `report/facts.py`;
Gemini only turns them into Nepali sentences (conclusion, river path, risks). The YES/NO verdict is never
Gemini's: the PDF prints it from `river.status`.

- Set `GEMINI_API_KEY` in `backend/.env` (never commit it). Without a key, or when Gemini fails, the
  report uses fixed Nepali wording, so the PDF always downloads.
- Only the facts are sent to Google (address, coordinates, elevation, river measurements).
- Each plot's report is cached, so Gemini is asked once per plot. A fallback caused by a Gemini error is
  not cached, so the next export tries Gemini again.
- The free tier allows a fixed number of requests a day (20 for this key's model). After that the
  report uses the fixed wording until the quota resets.

## Errors

| Status | When | Message shown to the user |
|---|---|---|
| 422 | Bad outline (outside the valley, crossing edges, too big) | One plain sentence |
| 404 | Unknown section | — |
| 502 | An outside data service failed or timed out | "{Section} data is unavailable right now. Please try again." |
| 500 | A bug | "Something went wrong while checking …" (details in the server log) |

## Things to keep in mind

- **Cache:** delete `backend/.cache/` to start fresh. Change `CACHE_VERSION` in
  `config.py` when a section's output shape changes.
