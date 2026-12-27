import { useCallback, useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { GeoJSON, MapContainer, Pane, Polygon, TileLayer } from "react-leaflet";
import { MAX_ZOOM } from "@/content/mapConfig";
import { useT } from "@/i18n/language";
import { useCompactCredits } from "@/components/map/useCompactCredits";

const THUMB_PX = 36; // keep in sync with .compare-slider in globals.css

const MAP_TILES = {
  url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  maxNativeZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
};
const SATELLITE_TILES = {
  url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  maxNativeZoom: 18,
  attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics",
};

const RIVER_BLUE = "#2f7fd1";
// Open stretches: solid. Covered stretches (culvert / tunnel): dotted, as on Mapcarta.
const riverStyle = (feature) =>
  feature.properties.hidden
    ? { color: RIVER_BLUE, weight: 4, opacity: 1, dashArray: "1 8", lineCap: "round" }
    : { color: RIVER_BLUE, weight: 5, opacity: 0.9, lineCap: "round" };

/**
 * One map, two views: the left of the handle shows the street map with the
 * river drawn (dotted where it runs covered); the right shows today's
 * satellite picture of the same place. The plot outline is on both.
 */
export default function RiverCompare({ points, river, focus }) {
  const { t } = useT();
  const [map, setMap] = useState(null);
  useCompactCredits(map);
  const [position, setPosition] = useState(0.5);
  const riverData = useMemo(() => ({ type: "FeatureCollection", features: river }), [river]);
  const bounds = useMemo(() => {
    const b = L.latLngBounds(points);
    if (focus) b.extend(focus);
    return b;
  }, [points, focus]);

  const clip = useCallback(() => {
    const pane = map?.getPane("satellite");
    if (!pane) return;
    const size = map.getSize();
    const nw = map.containerPointToLayerPoint([0, 0]);
    const se = map.containerPointToLayerPoint(size);
    const x = nw.x + THUMB_PX / 2 + (size.x - THUMB_PX) * position;
    pane.style.clip = `rect(${nw.y}px, ${se.x}px, ${se.y}px, ${x}px)`;
  }, [map, position]);

  useEffect(() => {
    if (!map) return undefined;
    map.attributionControl.setPrefix(false);
    map.on("move zoom resize", clip);
    clip();
    return () => map.off("move zoom resize", clip);
  }, [map, clip]);

  useEffect(() => {
    if (!map) return undefined;
    const fit = () => {
      map.invalidateSize();
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 18, animate: false }); // 18: wide enough to follow the river line
    };
    const observer = new ResizeObserver(fit);
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, bounds]);

  const dividerLeft = `calc(${THUMB_PX / 2}px + (100% - ${THUMB_PX}px) * ${position})`;

  return (
    <div className="relative isolate h-full w-full select-none">
      <MapContainer ref={setMap} bounds={bounds} maxZoom={MAX_ZOOM} zoomControl={false} scrollWheelZoom={false} className="compact-credits h-full w-full bg-muted">
        <TileLayer url={MAP_TILES.url} maxNativeZoom={MAP_TILES.maxNativeZoom} maxZoom={MAX_ZOOM} attribution={MAP_TILES.attribution} />
        {/* River sits between the street map and the satellite layer, so it shows on the map side only. */}
        <Pane name="river" style={{ zIndex: 420 }}>
          <GeoJSON data={riverData} style={riverStyle} interactive={false} />
        </Pane>
        <Pane name="satellite" style={{ zIndex: 450 }}>
          <TileLayer
            url={SATELLITE_TILES.url}
            pane="satellite"
            maxNativeZoom={SATELLITE_TILES.maxNativeZoom}
            maxZoom={MAX_ZOOM}
            attribution={SATELLITE_TILES.attribution}
          />
        </Pane>
        <Pane name="plot" style={{ zIndex: 500 }}>
          <Polygon positions={points} pathOptions={{ color: "#171717", weight: 5, opacity: 0.55, fill: false }} interactive={false} />
          <Polygon positions={points} pathOptions={{ color: "#ffffff", weight: 2.5, fill: false }} interactive={false} />
        </Pane>
      </MapContainer>

      <div className="pointer-events-none absolute inset-y-0 z-[999] w-0.5 -translate-x-1/2 bg-white shadow-[0_0_4px_rgb(0_0_0/0.5)]" style={{ left: dividerLeft }} />
      <input
        type="range"
        min={0}
        max={1}
        step={0.001}
        value={position}
        onChange={(e) => setPosition(Number(e.target.value))}
        aria-label={t("river.slider")}
        className="compare-slider absolute inset-x-0 top-1/2 z-[1000] h-9 w-full -translate-y-1/2"
      />
      <span className="pointer-events-none absolute left-3 top-3 z-[1000] rounded-md bg-neutral-900/75 px-2 py-1 text-xs font-medium text-white backdrop-blur">
        {t("river.mapSide")}
      </span>
      <span className="pointer-events-none absolute right-3 top-3 z-[1000] rounded-md bg-neutral-900/75 px-2 py-1 text-xs font-medium text-white backdrop-blur">
        {t("river.satelliteSide")}
      </span>
    </div>
  );
}
