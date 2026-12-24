// Turns a drawn outline into plot measurements.
// Geometry is computed locally and the address comes from OpenStreetMap.
// Everything else (water, terrain, land cover, imagery…) comes from the analysis
// API and is stored in `plot.analysis` by hooks/usePlotAnalysis.js.

import { polygonArea, perimeter, sideLengths, centroid, bounds } from "./geometry";
import { reverseGeocode } from "./geocoding";

export function measureGeometry(points) {
  return {
    areaSqm: polygonArea(points),
    perimeterM: perimeter(points),
    sides: sideLengths(points),
    centroid: centroid(points),
    bounds: bounds(points),
    cornerCount: points.length,
  };
}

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
