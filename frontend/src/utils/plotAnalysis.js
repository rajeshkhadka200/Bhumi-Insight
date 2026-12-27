import { measureGeometry } from "./geometry";
import { reverseGeocode } from "./geocoding";

export function fetchLocation(centroidPoint, { signal } = {}) {
  return reverseGeocode(centroidPoint, { signal });
}

export function createPlot(points) {
  const id =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return {
    id,
    createdAt: new Date().toISOString(),
    points,
    geometry: measureGeometry(points),
    location: null,
    analysis: {},
  };
}
