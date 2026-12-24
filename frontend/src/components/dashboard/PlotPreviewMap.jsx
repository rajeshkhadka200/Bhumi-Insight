import { useEffect, useState } from "react";
import L from "leaflet";
import { MapContainer, Polygon, CircleMarker, Tooltip } from "react-leaflet";
import { BASEMAPS, MAX_ZOOM } from "@/content/mapConfig";
import BasemapLayers from "@/components/map/BasemapLayers";

/** Read-only map framed on a single plot, with numbered corners. */
export default function PlotPreviewMap({ points }) {
  const [map, setMap] = useState(null);
  const [basemapId, setBasemapId] = useState("satellite");

  useEffect(() => {
    if (!map) return undefined;
    map.attributionControl.setPrefix(false);
    const fit = () => {
      map.invalidateSize();
      map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 19, animate: false });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, points]);

  return (
    <div className="relative isolate h-full w-full">
      <MapContainer
        ref={setMap}
        bounds={L.latLngBounds(points)}
        maxZoom={MAX_ZOOM}
        zoomControl={false}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <BasemapLayers basemapId={basemapId} />
        <Polygon
          positions={points}
          pathOptions={{ color: "#ffffff", weight: 2.5, fillColor: "#4f8a68", fillOpacity: 0.25 }}
          interactive={false}
        />
        {points.map((p, i) => (
          <CircleMarker key={i} center={p} radius={5} pathOptions={{ color: "#fff", weight: 2, fillColor: "#1b3326", fillOpacity: 1 }}>
            <Tooltip direction="top" offset={[0, -4]}>Corner {i + 1}</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>

      <div className="absolute right-3 top-3 z-[1000] flex overflow-hidden rounded-lg bg-white text-xs font-medium shadow-md ring-1 ring-black/5">
        {Object.values(BASEMAPS).map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setBasemapId(id)}
            aria-pressed={basemapId === id}
            className={`px-3 py-1.5 ${basemapId === id ? "bg-forest-800 text-white" : "text-charcoal-700 hover:bg-paper"}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
