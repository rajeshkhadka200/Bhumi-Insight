import { useCallback, useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { MapContainer, Pane, Polygon, useMap } from "react-leaflet";
import { MAX_ZOOM } from "@/content/mapConfig";
import { formatMonthYear } from "@/utils/format";
import { FallbackTileLayer } from "@/utils/fallbackTileLayer";

const THUMB_PX = 36; // keep in sync with .compare-slider in globals.css
const ATTRIBUTION = 'Imagery: <a href="https://livingatlas.arcgis.com/wayback/">Esri World Imagery Wayback</a>';

const versionLabel = (v) => `${formatMonthYear(v.capture_date)} · ${v.provider}${v.resolution_m ? ` · ${Math.round(v.resolution_m * 100)} cm` : ""}`;

/** One dated Wayback picture layer; fills missing close-up tiles from the zoom above. */
function WaybackLayer({ url, pane = "tilePane", attribution }) {
  const map = useMap();
  useEffect(() => {
    const layer = new FallbackTileLayer(url, { pane, attribution, maxNativeZoom: 18, maxZoom: MAX_ZOOM });
    layer.addTo(map);
    return () => layer.remove();
  }, [map, url, pane, attribution]);
  return null;
}

/**
 * Before/after swipe between two dated high-detail pictures of the plot.
 * The "after" layer is drawn in its own pane and clipped to the right of the divider.
 */
function SwipeMap({ points, before, after }) {
  const [map, setMap] = useState(null);
  const [position, setPosition] = useState(0.5);
  const bounds = useMemo(() => L.latLngBounds(points), [points]);

  const clip = useCallback(() => {
    const pane = map?.getPane("after");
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
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 19, animate: false });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, bounds]);

  const dividerLeft = `calc(${THUMB_PX / 2}px + (100% - ${THUMB_PX}px) * ${position})`;

  return (
    <div className="relative isolate h-full w-full select-none">
      <MapContainer ref={setMap} bounds={bounds} maxZoom={MAX_ZOOM} zoomControl={false} scrollWheelZoom={false} className="h-full w-full bg-[#e9e6de]">
        <WaybackLayer url={before.tile_url} attribution={ATTRIBUTION} />
        <Pane name="after" style={{ zIndex: 250 }}>
          <WaybackLayer url={after.tile_url} pane="after" />
        </Pane>
        <Polygon positions={points} pathOptions={{ color: "#ffffff", weight: 2.5, fill: false }} interactive={false} />
      </MapContainer>

      <div className="pointer-events-none absolute inset-y-0 z-[999] w-0.5 -translate-x-1/2 bg-white shadow-[0_0_4px_rgb(0_0_0/0.5)]" style={{ left: dividerLeft }} />
      <input
        type="range"
        min={0}
        max={1}
        step={0.001}
        value={position}
        onChange={(e) => setPosition(Number(e.target.value))}
        aria-label="Drag to compare the two pictures"
        className="compare-slider absolute inset-x-0 top-1/2 z-[1000] h-9 w-full -translate-y-1/2"
      />
      <span className="pointer-events-none absolute left-3 top-3 z-[1000] rounded-md bg-black/60 px-2 py-1 text-xs font-medium text-white">
        {formatMonthYear(before.capture_date)}
      </span>
      <span className="pointer-events-none absolute right-3 top-3 z-[1000] rounded-md bg-black/60 px-2 py-1 text-xs font-medium text-white">
        {formatMonthYear(after.capture_date)}
      </span>
    </div>
  );
}

function VersionSelect({ label, versions, value, onChange }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-charcoal-500">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-9 rounded-lg border border-line bg-white px-2 text-sm text-charcoal-900 focus:outline-2 focus:outline-forest-600"
      >
        {versions.map((v) => (
          <option key={v.release_id} value={v.release_id}>
            {versionLabel(v)}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function HighResCompare({ points, versions }) {
  const [beforeId, setBeforeId] = useState(versions[0].release_id);
  const [afterId, setAfterId] = useState(versions[versions.length - 1].release_id);
  const before = versions.find((v) => v.release_id === beforeId) || versions[0];
  const after = versions.find((v) => v.release_id === afterId) || versions[versions.length - 1];

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <VersionSelect label="Left picture" versions={versions} value={before.release_id} onChange={setBeforeId} />
        <VersionSelect label="Right picture" versions={versions} value={after.release_id} onChange={setAfterId} />
      </div>
      <div className="mt-3 h-[340px] overflow-hidden rounded-xl border border-line sm:h-[420px]">
        <SwipeMap points={points} before={before} after={after} />
      </div>
    </div>
  );
}
