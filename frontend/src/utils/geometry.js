// The backend refuses larger outlines; keep the two limits in step.
export const MAX_PLOT_AREA_SQM = 1_000_000;

// Pure geometry helpers. Points are always [lat, lng] arrays in degrees.
// Area and distance use a spherical Earth model, which is accurate to well
// under 1% at parcel scale.

const EARTH_RADIUS_M = 6378137;
const toRad = (deg) => (deg * Math.PI) / 180;

/** Great-circle distance between two points, in metres. */
export function distance([lat1, lng1], [lat2, lng2]) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

/** Geodesic polygon area in square metres (spherical excess approximation). */
export function polygonArea(points) {
  if (points.length < 3) return 0;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const [lat1, lng1] = points[i];
    const [lat2, lng2] = points[(i + 1) % points.length];
    total += toRad(lng2 - lng1) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
  }
  return Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

/** Length of every side of a closed polygon, in metres. */
export function sideLengths(points) {
  if (points.length < 2) return [];
  const closed = points.length >= 3;
  const count = closed ? points.length : points.length - 1;
  return Array.from({ length: count }, (_, i) =>
    distance(points[i], points[(i + 1) % points.length]),
  );
}

export function perimeter(points) {
  return sideLengths(points).reduce((sum, len) => sum + len, 0);
}

/** Area-weighted centroid (planar, fine at parcel scale). */
export function centroid(points) {
  if (points.length === 0) return null;
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < points.length; i++) {
    const [y1, x1] = points[i];
    const [y2, x2] = points[(i + 1) % points.length];
    const cross = x1 * y2 - x2 * y1;
    area += cross;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }
  if (Math.abs(area) < 1e-14) {
    const lat = points.reduce((s, p) => s + p[0], 0) / points.length;
    const lng = points.reduce((s, p) => s + p[1], 0) / points.length;
    return [lat, lng];
  }
  area /= 2;
  return [cy / (6 * area), cx / (6 * area)];
}

export function bounds(points) {
  const lats = points.map((p) => p[0]);
  const lngs = points.map((p) => p[1]);
  return {
    south: Math.min(...lats),
    north: Math.max(...lats),
    west: Math.min(...lngs),
    east: Math.max(...lngs),
  };
}

/** Ray-casting point-in-polygon test. */
export function containsPoint(points, [lat, lng]) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [yi, xi] = points[i];
    const [yj, xj] = points[j];
    const crosses = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

function segmentsIntersect(a, b, c, d) {
  const orient = (p, q, r) => (q[1] - p[1]) * (r[0] - q[0]) - (q[0] - p[0]) * (r[1] - q[1]);
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

/** True when any two non-adjacent edges of the closed polygon cross. */
export function isSelfIntersecting(points) {
  const n = points.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    for (let j = i + 1; j < n; j++) {
      // Skip edges that share a vertex.
      if (j === i || (j + 1) % n === i || (i + 1) % n === j) continue;
      if (segmentsIntersect(a, b, points[j], points[(j + 1) % n])) return true;
    }
  }
  return false;
}

/**
 * Checks whether a set of points forms a usable plot outline.
 * Returns { valid, message } with a plain-language message.
 */
export function validatePlot(points) {
  if (points.length < 3) {
    const remaining = 3 - points.length;
    return {
      valid: false,
      message: `Add ${remaining} more corner${remaining === 1 ? "" : "s"} to close the plot.`,
    };
  }
  if (isSelfIntersecting(points)) {
    return { valid: false, message: "The plot edges cross each other. Move or remove a corner." };
  }
  const area = polygonArea(points);
  if (area < 1) {
    return { valid: false, message: "The plot is too small. Spread the corners further apart." };
  }
  if (area > MAX_PLOT_AREA_SQM) {
    return { valid: false, message: "That's larger than 1 km². Select a single plot of land." };
  }
  return { valid: true, message: "" };
}

