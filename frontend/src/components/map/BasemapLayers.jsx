import { TileLayer } from "react-leaflet";
import { BASEMAPS, KATHMANDU_VALLEY, MAX_ZOOM } from "@/content/mapConfig";

/** Tile layers for one basemap, clipped to Kathmandu Valley (no tiles load outside it). */
export default function BasemapLayers({ basemapId }) {
  const basemap = BASEMAPS[basemapId];
  return basemap.layers.map((layer, i) => (
    <TileLayer
      key={`${basemap.id}-${i}`}
      url={layer.url}
      attribution={layer.attribution}
      maxNativeZoom={layer.maxNativeZoom}
      maxZoom={MAX_ZOOM}
      bounds={KATHMANDU_VALLEY.bounds}
    />
  ));
}
