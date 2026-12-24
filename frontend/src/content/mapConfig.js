// Static map configuration. Everything the map needs to know about
// Kathmandu Valley and the available basemaps lives here.

// The map is limited to this area: no tiles are loaded outside it, the user
// cannot pan or zoom out beyond it, and search only returns places inside it.
const VALLEY_SOUTH = 27.55;
const VALLEY_NORTH = 27.84;
const VALLEY_WEST = 85.17;
const VALLEY_EAST = 85.57;

export const KATHMANDU_VALLEY = {
  center: [27.7, 85.36],
  zoom: 12,
  bounds: [
    [VALLEY_SOUTH, VALLEY_WEST],
    [VALLEY_NORTH, VALLEY_EAST],
  ],
  // [west, north, east, south] — the order Nominatim's `viewbox` expects.
  viewbox: [VALLEY_WEST, VALLEY_NORTH, VALLEY_EAST, VALLEY_SOUTH],
};

export function isInsideValley([lat, lng]) {
  return lat >= VALLEY_SOUTH && lat <= VALLEY_NORTH && lng >= VALLEY_WEST && lng <= VALLEY_EAST;
}

const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";

// Each basemap is a stack of tile layers drawn bottom to top.
export const BASEMAPS = {
  satellite: {
    id: "satellite",
    label: "Satellite",
    layers: [
      {
        url: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`,
        // Imagery above zoom 18 isn't available over Kathmandu.
        maxNativeZoom: 18,
        attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics",
      },
      {
        url: `${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`,
        maxNativeZoom: 19,
        attribution: "Labels &copy; Esri",
      },
    ],
  },
  terrain: {
    id: "terrain",
    label: "Terrain",
    layers: [
      {
        url: `${ESRI}/World_Topo_Map/MapServer/tile/{z}/{y}/{x}`,
        maxNativeZoom: 19,
        attribution: "Map &copy; Esri, HERE, Garmin, OpenStreetMap contributors",
      },
    ],
  },
};

export const DEFAULT_BASEMAP = "satellite";
export const MAX_ZOOM = 20;
