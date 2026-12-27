import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { GeoJSON, MapContainer, Marker, Pane, Polygon, Polyline, Tooltip } from "react-leaflet";
import { MAX_ZOOM } from "@/content/mapConfig";
import BasemapLayers from "@/components/map/BasemapLayers";
import { formatMetres } from "@/utils/format";
import { KIND, RING_ROAD_COLOR, SHOWN, placeName } from "./nearbyPins";
import { useT } from "@/i18n/language";
import { useCompactCredits } from "@/components/map/useCompactCredits";

function pinIcon(kind, n) {
  const { color } = KIND[kind];
  return L.divIcon({
    className: "poi-pin",
    html: `<span class="poi-pin__body" style="background:${color}"><span class="poi-pin__num">${n}</span></span>`,
    iconSize: [32, 34],
    iconAnchor: [16, 32],
    tooltipAnchor: [0, -30],
  });
}

const zoneStyle = { color: "#171717", weight: 1.5, dashArray: "5 6", fillColor: "#171717", fillOpacity: 0.04 };

/**
 * Terrain map of the 500 m zone around the land: the zone's edge, the nearest
 * hospitals and schools as numbered pins (matching the lists beside the map),
 * and the Ring Road when it runs nearby.
 */
export default function NearbyMap({ points, data }) {
  const { t } = useT();
  const [map, setMap] = useState(null);
  const ring = data.ring_road;
  const zone = useMemo(() => L.geoJSON(data.radius_area).getBounds(), [data.radius_area]);
  const centre = useMemo(() => L.latLngBounds(points).getCenter(), [points]);
  const places = useMemo(
    () => [
      ...data.hospitals.slice(0, SHOWN).map((p, i) => ({ ...p, kind: "hospital", n: i + 1 })),
      ...data.schools.slice(0, SHOWN).map((p, i) => ({ ...p, kind: "school", n: i + 1 })),
    ],
    [data.hospitals, data.schools],
  );
  // Draw a line to the Ring Road only when its nearest point is on the map.
  const showConnector = ring.distance_m > 0 && zone.pad(0.15).contains(ring.nearest);

  useCompactCredits(map);

  useEffect(() => {
    if (!map) return undefined;
    map.attributionControl.setPrefix(false);
    const fit = () => {
      map.invalidateSize();
      map.fitBounds(zone, { padding: [14, 14], animate: false });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, zone]);

  return (
    <div className="relative isolate h-full w-full">
      <MapContainer ref={setMap} bounds={zone} maxZoom={MAX_ZOOM} zoomSnap={0.25} scrollWheelZoom={false} className="compact-credits h-full w-full bg-muted">
        <BasemapLayers basemapId="terrain" />
        <GeoJSON data={data.radius_area} style={zoneStyle} interactive={false} />
        {ring.lines && (
          <Pane name="ring-road" style={{ zIndex: 410 }}>
            <GeoJSON data={ring.lines} style={{ color: "#fff", weight: 8, opacity: 0.9 }} interactive={false} />
            <GeoJSON data={ring.lines} style={{ color: RING_ROAD_COLOR, weight: 4.5, opacity: 0.95 }} interactive={false} />
          </Pane>
        )}
        {showConnector && (
          <Polyline positions={[centre, ring.nearest]} pathOptions={{ color: RING_ROAD_COLOR, weight: 2, dashArray: "2 6", lineCap: "round" }}>
            <Tooltip sticky>{t("nearby.toRing", { d: formatMetres(ring.distance_m) })}</Tooltip>
          </Polyline>
        )}
        <Polygon positions={points} pathOptions={{ color: "#fff", weight: 5, opacity: 0.9, fill: false }} interactive={false} />
        <Polygon positions={points} pathOptions={{ color: "#171717", weight: 2.5, fillColor: "#171717", fillOpacity: 0.35 }}>
          <Tooltip direction="top">{t("map.yourLand")}</Tooltip>
        </Polygon>
        {places.map((p) => (
          <Marker key={`${p.kind}-${p.n}`} position={p.point} icon={pinIcon(p.kind, p.n)} title={`${placeName(p, t)}, ${formatMetres(p.distance_m)}`}>
            <Tooltip direction="top">
              <span className="block font-semibold">{placeName(p, t)}</span>
              <span className="block text-muted-foreground">
                {t(`place.${p.type}`)} · {p.distance_m === 0 ? t("nearby.onYourLandLower") : t("nearby.away", { d: formatMetres(p.distance_m) })}
              </span>
            </Tooltip>
          </Marker>
        ))}
      </MapContainer>
      <span className="pointer-events-none absolute right-3 top-3 z-[1000] rounded-md border bg-background/95 px-2 py-1 text-xs font-medium text-foreground shadow-xs">
        {t("nearby.zone", { r: formatMetres(data.radius_m) })}
      </span>
    </div>
  );
}
