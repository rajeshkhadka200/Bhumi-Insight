// The analysis sections the API provides, in the order the dashboard asks for them.
// `id` matches POST /api/analysis/{id} in backend/app/analysis/__init__.py.
export const ANALYSIS_SECTIONS = [
  { id: "surroundings", label: "Rivers, roads and nearby places" },
  { id: "water", label: "Water history" },
  { id: "terrain", label: "Terrain" },
  { id: "land_cover", label: "Land cover" },
  { id: "timeline", label: "Satellite pictures" },
  { id: "high_res", label: "Detailed pictures" },
];

// Checks that need data we don't have yet. Shown so users know what is *not* covered.
export const NOT_YET_AVAILABLE = [
  {
    title: "Raj Kulo canals and lost ponds",
    text: "Old irrigation canals and filled-in ponds are too narrow for satellites. Needs digitised historical maps.",
  },
  {
    title: "Official flood zones",
    text: "No public flood-hazard map exists at plot level for the valley yet.",
  },
  {
    title: "Earthquake ground shaking and liquefaction",
    text: "Published studies exist, but their maps aren’t available as data to check against.",
  },
  {
    title: "Ground sinking",
    text: "Parts of the valley are sinking a few centimetres a year. Needs radar processing we haven’t built yet.",
  },
  {
    title: "Rainfall history",
    text: "Global rainfall models are unreliable here. Needs station records from the Department of Hydrology and Meteorology.",
  },
];
