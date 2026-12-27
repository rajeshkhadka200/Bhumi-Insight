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
  The search remembers picked places (up to 6, in this browser: `bhumi.searchHistory.v1`): an empty box
  shows them as "Recent searches", typing shows matching ones first; each can be removed, or all cleared.
  Press **Select land**, mark the corners, then **Process**. Outlines over 1 km² are refused.
- `/dashboard?plot=<id>` — the plot report (one page, Overview; the tab bar shows only when there is
  more than one tab). Unknown `&tab=` links open Overview.
- **Overview**:
  - key figures: location, elevation, boundary length, area
  - map of the outline with measurements (ropani, bigha, m², sq ft, side lengths)
  - **River**: YES / NO — does the river cross the land, and is it visible or buried? A swipe
    compares the river map (dotted where covered) with today's satellite view
  - **Nearby**: inside or outside the Ring Road and its distance; hospitals and schools/colleges within 500 m,
    each with its exact distance
  - data sources

Results are stored with the plot in the browser, so reopening a plot is instant.

| Purpose | Service |
| --- | --- |
| Satellite and terrain basemaps | Esri World Imagery (+ place labels), Esri World Topographic Map |
| Place search and address | OpenStreetMap Nominatim (Kathmandu Valley only, 1 request/second, cached) |
| Everything else | The BHUMI-insights backend (`/api/analysis/...`) |

## Folder structure

```
src/
  components/
    layout/        Sidebar, Header, DashboardLayout
    dashboard/     WelcomeSection (shown when no plot exists yet), RecentActivity (plot list), PlotReport (header, tab bar, Overview),
                   ExportButton ("Export Insights": one-page Nepali PDF), PlotPreviewMap
      analysis/    SectionCard (loading / error / retry), NearbyCard, HighResCompare, RiverCompare
                   (river map with dotted covered stretches | satellite today, swipe),
                   SourcesList
    map/           InteractiveMap, BasemapLayers, LayerSwitcher, MapControls, LocationSearch, DrawToolbar
    ui/            Button, Card, EmptyState, Popover, ComingSoon, LanguageSwitch (EN | नेपाली)
  i18n/            messages.js (every on-screen text in English and Nepali), language.js (useT, lookup),
                   LanguageProvider (choice kept in localStorage, key bhumi.lang.v1)
  content/         Static config: map settings, navigation, land units, analysis sections
  hooks/           usePlotAnalysis (runs the open tab's sections), usePlotDetails (address), useLocationSearch,
                   usePlots, useMapFocus, useCompletePlot
  pages/           MapPage (/), Dashboard (/dashboard), MyAnalyses (/analyses, every saved plot),
                   ComingSoonPage, NotFound
  styles/          globals.css (Tailwind theme, Leaflet tweaks, compare slider)
  utils/           api (backend calls), geometry, format, geocoding, plotAnalysis, plotStorage (plots live in this
                   browser's localStorage, key bhumi.plots.v1), searchHistory (map search history), exportReport (draws the one-page Nepali report on a canvas, saved as PDF with jsPDF),
                   fallbackTileLayer (fills missing archive tiles)
  App.jsx          Routes
  main.jsx         Entry point
```

## The PDF report

"Export Insights" calls `POST /api/report` (facts plus Nepali wording written by Gemini on the server),
then `utils/exportReport.js` draws one A4 page: header, basic details (location, latitude/longitude,
elevation) and the conclusion (river yes/no, its path with a diagram, possible risks). The page is drawn
on a canvas because jsPDF can't join Nepali letters; the canvas uses the browser's text engine.
The paragraph text shrinks if needed so the report always fits one page.

## Languages

The dashboard and the map page switch between English and Nepali (the switch is in the dashboard header and
on the map). The PDF report is always Nepali, whatever the screen language.

- Text: components call `const { t } = useT()` and `t("key", { vars })`; add every new text to both
  `en` and `ne` in `src/i18n/messages.js`. A missing Nepali entry falls back to English.
- Numbers and dates: use the helpers in `utils/format.js`; they follow the chosen language (Nepali digits,
  Nepali unit and month names). Coordinates stay in 0–9. The PDF uses `formatsFor("ne")`.
- Font: Poppins draws Nepali digits as 0–9 shapes, so `index.html` loads Mukta for just the ten digits.
- Text from data (place names, addresses, project details from news) is shown as published; place search asks
  OpenStreetMap for Nepali names when the screen is in Nepali.

## Adding a section

Add it to `ANALYSIS_SECTIONS` in `content/analysisSections.js` (the id must match the backend)
and to the `sections` of the tab that shows it in `PLOT_TABS`. Write the card with `SectionCard`
(in `components/dashboard/analysis/`) and place it in that tab.
`usePlotAnalysis` fetches it when the tab opens.
