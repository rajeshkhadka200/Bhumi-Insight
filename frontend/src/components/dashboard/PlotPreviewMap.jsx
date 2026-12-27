import { useEffect, useState } from "react";
import L from "leaflet";
import { MapContainer, Polygon, CircleMarker, Tooltip } from "react-leaflet";
import { BASEMAPS, MAX_ZOOM } from "@/content/mapConfig";
import BasemapLayers from "@/components/map/BasemapLayers";
import { formatDigits } from "@/utils/format";
import { useT } from "@/i18n/language";
import { useCompactCredits } from "@/components/map/useCompactCredits";

/** Read-only map framed on a single plot, with numbered corners. */
export default function PlotPreviewMap({ points }) {
  const { t } = useT();
  const [map, setMap] = useState(null);
  useCompactCredits(map);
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
        className="compact-credits h-full w-full"
      >
        <BasemapLayers basemapId={basemapId} />
        <Polygon
          positions={points}
          pathOptions={{ color: "#ffffff", weight: 2.5, fillColor: "#171717", fillOpacity: 0.25 }}
          interactive={false}
        />
        {points.map((p, i) => (
          <CircleMarker key={i} center={p} radius={5} pathOptions={{ color: "#fff", weight: 2, fillColor: "#171717", fillOpacity: 1 }}>
            <Tooltip direction="top" offset={[0, -4]}>{t("map.corner", { n: formatDigits(i + 1) })}</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>

      <div className="absolute right-3 top-3 z-[1000] flex gap-0.5 rounded-lg border bg-muted/95 p-[3px] text-xs font-medium shadow-sm backdrop-blur">
        {Object.values(BASEMAPS).map(({ id }) => (
          <button
            key={id}
            type="button"
            onClick={() => setBasemapId(id)}
            aria-pressed={basemapId === id}
            className={`rounded-md px-3 py-1.5 transition-all ${basemapId === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            {t(`map.${id}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
