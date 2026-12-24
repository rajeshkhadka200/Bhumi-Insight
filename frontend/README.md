# BHUMI-insights — Frontend

React (JSX) + Vite + Tailwind CSS + Leaflet. Font: Poppins.

## Run locally

Start the analysis API first (see [../backend/README.md](../backend/README.md)), then:

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

During development Vite forwards `/api/...` to the backend on `http://127.0.0.1:8000`
(`vite.config.js`). To use a backend elsewhere, set `VITE_API_URL`.
Without the backend the map, measurements and address still work; each analysis card
says the server can't be reached and offers **Try again**.

Other scripts: `npm run build` (production build to `dist/`), `npm run preview`, `npm run lint` (oxlint).

## Pages

- `/` — full-screen map of Kathmandu Valley (satellite / terrain, search). The view can't leave the valley.
  Press **Select land**, mark the corners, then **Process**. Outlines over 1 km² are refused.
- `/dashboard?plot=<id>` — everything known about the selected land:
  - key figures: area (m², ropani, bigha), boundary length, elevation, location
  - **What we found**: every finding from every check, most important first
  - measurements and side lengths, with a map of the outline
  - **Then and now**: drag a handle to compare detailed pictures from two dates
  - rivers and legal setbacks, roads, buildings and nearby places
  - water history, terrain, land cover by year (chart or table)
  - satellite pictures since 1989
  - **Not checked yet**: risks we can't assess yet, so silence isn't read as "safe"
  - data sources

Results are stored with the plot in the browser, so reopening a plot is instant.

| Purpose | Service |
| --- | --- |
| Satellite and terrain basemaps | Esri World Imagery (+ place labels), Esri World Topographic Map |
| Place search and address | OpenStreetMap Nominatim (Kathmandu Valley only, 1 request/second, cached) |
| Everything else | The BHUMI-insights backend (`/api/analysis/...`) |
| Dated detailed pictures | Esri World Imagery Wayback tiles (URLs come from the backend) |

## Folder structure

```
src/
  components/
    layout/        Sidebar, Header, DashboardLayout
    dashboard/     WelcomeSection, SummaryCards, RecentActivity, PlotReport, PlotPreviewMap
      analysis/    One card per backend section + shared pieces:
                   SectionCard (loading / error / retry), FindingsSummary, findingLevels,
                   SurroundingsCard, WaterHistoryCard, TerrainCard, LandCoverChart,
                   SatelliteTimeline, HighResCompare, NotYetAvailable, SourcesList
    map/           InteractiveMap, BasemapLayers, LayerSwitcher, MapControls, LocationSearch, DrawToolbar
    ui/            Button, Card, EmptyState, Popover, ComingSoon
  content/         Static config: map settings, navigation, land units, analysis sections
  hooks/           usePlotAnalysis (runs all sections), usePlotDetails (address), useLocationSearch,
                   usePlots, useMapFocus, useCompletePlot
  pages/           MapPage (/), Dashboard (/dashboard), ComingSoonPage, NotFound
  styles/          globals.css (Tailwind theme, Leaflet tweaks, compare slider)
  utils/           api (backend calls), geometry, format, geocoding, plotAnalysis, plotStorage,
                   fallbackTileLayer (fills missing archive tiles)
  App.jsx          Routes
  main.jsx         Entry point
```

## Adding a section

Add it to `content/analysisSections.js` (the id must match the backend), write a card in
`components/dashboard/analysis/` using `SectionCard`, and place it in `PlotReport.jsx`.
`usePlotAnalysis` fetches it automatically.
