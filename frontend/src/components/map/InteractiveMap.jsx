import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import { MapContainer, Marker, Polygon, Polyline, CircleMarker, Circle, Tooltip, useMapEvents } from "react-leaflet";
import { PenLine, LayoutDashboard } from "lucide-react";
import { DEFAULT_BASEMAP, KATHMANDU_VALLEY, MAX_ZOOM, isInsideValley } from "@/content/mapConfig";
import { polygonArea, validatePlot } from "@/utils/geometry";
import { useMapFocus } from "@/hooks/useMapFocus";
import BasemapLayers from "./BasemapLayers";
import LayerSwitcher from "./LayerSwitcher";
import MapControls from "./MapControls";
import DrawToolbar from "./DrawToolbar";
import LocationSearch from "./LocationSearch";

const DRAFT_STYLE = { color: "#ffffff", weight: 2.5, dashArray: "6 6", fillColor: "#4f8a68", fillOpacity: 0.3 };

const pinIcon = L.divIcon({ className: "", html: '<div class="map-pin"></div>', iconSize: [28, 28], iconAnchor: [14, 30] });
const vertexIcon = L.divIcon({ className: "", html: '<div class="map-vertex"></div>', iconSize: [16, 16], iconAnchor: [8, 8] });
const firstVertexIcon = L.divIcon({ className: "", html: '<div class="map-vertex first"></div>', iconSize: [16, 16], iconAnchor: [8, 8] });

const VALLEY_BOUNDS = L.latLngBounds(KATHMANDU_VALLEY.bounds);

const GEOLOCATION_ERRORS = {
  1: "Location permission was denied. Allow it in your browser settings to use this.",
  2: "Your location could not be determined.",
  3: "Finding your location took too long. Please try again.",
};

function DrawClicks({ enabled, onClick }) {
  useMapEvents({
    click(e) {
      if (enabled) onClick([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

/**
 * Full-screen Kathmandu Valley map for selecting land.
 *
 * Props:
 *  - startDrawing: open in drawing mode
 *  - onProcess(points): called with [[lat, lng], …] when the user presses Process
 *  - plotCount: number of saved plots (shown on the dashboard button)
 */
export default function InteractiveMap({ startDrawing = false, onProcess, plotCount = 0 }) {
  const [map, setMap] = useState(null);
  const [basemapId, setBasemapId] = useState(DEFAULT_BASEMAP);
  const [drawing, setDrawing] = useState(startDrawing);
  const [points, setPoints] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState(null);
  const { focus, setFocus } = useMapFocus();

  const canLocate = typeof navigator !== "undefined" && "geolocation" in navigator;
  const validation = useMemo(() => validatePlot(points), [points]);
  const area = useMemo(() => polygonArea(points), [points]);

  // Never let the view show anything outside the valley: the lowest zoom is
  // the one where the screen is fully covered by the valley. Recomputed on resize.
  useEffect(() => {
    if (!map) return undefined;
    const fitToValley = (reset) => {
      map.invalidateSize();
      const minZoom = map.getBoundsZoom(VALLEY_BOUNDS, true);
      map.setMinZoom(minZoom);
      if (reset) map.setView(KATHMANDU_VALLEY.center, minZoom, { animate: false });
    };
    fitToValley(!focus);
    map.attributionControl.setPrefix(false);
    const observer = new ResizeObserver(() => fitToValley(false));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
    // Runs once per map instance; `focus` is only read for the first view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  // Move to a searched place (also when arriving from the dashboard's search).
  useEffect(() => {
    if (map && focus) map.flyTo(focus.position, Math.max(map.getZoom(), 17), { duration: 1.2 });
  }, [map, focus]);

  useEffect(() => {
    if (map) map.getContainer().classList.toggle("drawing", drawing);
  }, [map, drawing]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const startDraw = useCallback(() => {
    setPoints([]);
    setDrawing(true);
  }, []);

  const cancelDraw = () => {
    setDrawing(false);
    setPoints([]);
  };

  const process = () => {
    if (validation.valid) onProcess?.(points);
  };

  const moveVertex = (index, latlng) => {
    setPoints((pts) => pts.map((p, i) => (i === index ? [latlng.lat, latlng.lng] : p)));
  };

  const showValley = () => map?.flyTo(KATHMANDU_VALLEY.center, map.getMinZoom(), { duration: 0.8 });

  const locate = () => {
    if (!canLocate) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const position = [pos.coords.latitude, pos.coords.longitude];
        if (!isInsideValley(position)) {
          setNotice("You are outside Kathmandu Valley. This map only covers the valley.");
          return;
        }
        setUserLocation({ position, accuracy: pos.coords.accuracy });
        map?.flyTo(position, 17, { duration: 1 });
      },
      (err) => {
        setLocating(false);
        setNotice(GEOLOCATION_ERRORS[err.code] || "Your location could not be determined.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  // While drawing on small screens the toolbar spans the bottom, so lift the corner controls.
  const cornerOffset = drawing ? "bottom-[12.5rem] md:bottom-8" : "bottom-8";

  return (
    <div className="relative isolate h-full w-full">
      <MapContainer
        ref={setMap}
        center={KATHMANDU_VALLEY.center}
        zoom={KATHMANDU_VALLEY.zoom}
        maxZoom={MAX_ZOOM}
        maxBounds={VALLEY_BOUNDS}
        maxBoundsViscosity={1}
        zoomControl={false}
        className="h-full w-full"
      >
        <BasemapLayers basemapId={basemapId} />
        <DrawClicks enabled={drawing} onClick={(p) => setPoints((pts) => [...pts, p])} />

        {focus && (
          <Marker position={focus.position} icon={pinIcon} interactive={false}>
            <Tooltip direction="top" offset={[0, -30]} permanent>
              {focus.name}
            </Tooltip>
          </Marker>
        )}

        {userLocation && (
          <>
            <Circle center={userLocation.position} radius={userLocation.accuracy} pathOptions={{ color: "#2563eb", weight: 1, fillOpacity: 0.08 }} interactive={false} />
            <CircleMarker center={userLocation.position} radius={7} pathOptions={{ color: "#fff", weight: 2.5, fillColor: "#2563eb", fillOpacity: 1 }} interactive={false} />
          </>
        )}

        {drawing && points.length >= 3 && <Polygon positions={points} pathOptions={DRAFT_STYLE} interactive={false} />}
        {drawing && points.length === 2 && <Polyline positions={points} pathOptions={DRAFT_STYLE} interactive={false} />}
        {drawing &&
          points.map((point, i) => (
            <Marker
              key={i}
              position={point}
              icon={i === 0 ? firstVertexIcon : vertexIcon}
              draggable
              eventHandlers={{
                drag: (e) => moveVertex(i, e.target.getLatLng()),
                click: () => i === 0 && validation.valid && process(),
              }}
            />
          ))}
      </MapContainer>

      {/* Top: search + dashboard */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-[1000] flex items-start gap-2">
        <LocationSearch
          variant="floating"
          placeholder="Search Kathmandu Valley"
          history
          onSelect={setFocus}
          onClear={() => setFocus(null)}
          className="pointer-events-auto w-full max-w-md flex-1 sm:flex-none sm:w-[26rem]"
        />
        <div className="hidden flex-1 sm:block" />
        <Link
          to="/dashboard"
          className="pointer-events-auto inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-white px-3.5 text-sm font-medium text-charcoal-900 shadow-lg ring-1 ring-black/5 hover:bg-paper"
          aria-label="Open dashboard"
        >
          <LayoutDashboard size={18} className="text-forest-700" />
          <span className="hidden sm:inline">Dashboard</span>
          {plotCount > 0 && (
            <span className="rounded-full bg-forest-800 px-1.5 text-[11px] font-semibold leading-5 text-white">{plotCount}</span>
          )}
        </Link>
      </div>

      {notice && (
        <div role="alert" className="absolute left-1/2 top-[4.5rem] z-[1000] w-[min(26rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-lg bg-charcoal-900/90 px-4 py-2.5 text-sm text-white shadow-lg">
          {notice}
        </div>
      )}

      {/* Bottom-left: satellite / terrain */}
      <div className={`absolute left-3 z-[1000] ${cornerOffset}`}>
        <LayerSwitcher basemapId={basemapId} onChange={setBasemapId} />
      </div>

      {/* Bottom-right: map controls */}
      {map && (
        <MapControls
          className={`absolute right-3 z-[1000] ${cornerOffset}`}
          onZoomIn={() => map.zoomIn()}
          onZoomOut={() => map.zoomOut()}
          onShowValley={showValley}
          onLocate={locate}
          locating={locating}
          canLocate={canLocate}
        />
      )}

      {/* Bottom-centre: draw / process */}
      {drawing ? (
        <DrawToolbar
          className="absolute inset-x-3 bottom-8 z-[1000] mx-auto max-w-lg"
          points={points}
          area={area}
          validation={validation}
          onUndo={() => setPoints((pts) => pts.slice(0, -1))}
          onClear={() => setPoints([])}
          onCancel={cancelDraw}
          onProcess={process}
        />
      ) : (
        <button
          type="button"
          onClick={startDraw}
          className="absolute bottom-8 left-1/2 z-[1000] inline-flex h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-forest-800 px-6 text-[15px] font-semibold text-white shadow-xl hover:bg-forest-700"
        >
          <PenLine size={18} /> Select land
        </button>
      )}
    </div>
  );
}
