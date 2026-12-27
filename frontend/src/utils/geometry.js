// The backend refuses larger outlines; keep the two limits in step.
export const MAX_PLOT_AREA_SQM = 10_000_000;

// Pure geometry helpers. Points are always [lat, lng] arrays in degrees.
//
// Lengths and areas are measured on the WGS84 ellipsoid (the shape GPS and
// survey maps use). Around a plot, the ground is treated as flat: each point is
// placed on a plane using the ellipsoid's north-south and east-west radii of
// curvature at the plot's latitude. At parcel scale (up to 1 km) this matches a
// full geodesic calculation to better than 0.01%.

const WGS84_A = 6378137; // equatorial radius, m
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * (2 - WGS84_F);
const toRad = (deg) => (deg * Math.PI) / 180;

/** Metres per degree of latitude and of longitude at a latitude. */
function metresPerDegree(lat) {
  const s = Math.sin(toRad(lat));
  const w = 1 - WGS84_E2 * s * s;
  const meridian = (WGS84_A * (1 - WGS84_E2)) / w ** 1.5; // north-south radius of curvature
  const primeVertical = WGS84_A / Math.sqrt(w); // east-west radius of curvature
  return { lat: toRad(1) * meridian, lng: toRad(1) * primeVertical * Math.cos(toRad(lat)) };
}

/** Points as [x, y] metres on a flat plane around their mean latitude. */
function toPlane(points) {
  const lat0 = points.reduce((sum, p) => sum + p[0], 0) / points.length;
  const k = metresPerDegree(lat0);
  return points.map(([lat, lng]) => [lng * k.lng, lat * k.lat]);
}

/** Distance between two points, in metres. */
export function distance(a, b) {
  const [[x1, y1], [x2, y2]] = toPlane([a, b]);
  return Math.hypot(x2 - x1, y2 - y1);
}

/** Polygon area in square metres. */
export function polygonArea(points) {
  if (points.length < 3) return 0;
  const xy = toPlane(points);
  let twice = 0;
  for (let i = 0; i < xy.length; i++) {
    const [x1, y1] = xy[i];
    const [x2, y2] = xy[(i + 1) % xy.length];
    twice += x1 * y2 - x2 * y1;
  }
  return Math.abs(twice) / 2;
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

function segmentsIntersect(a, b, c, d) {
  const orient = (p, q, r) => (q[1] - p[1]) * (r[0] - q[0]) - (q[0] - p[0]) * (r[1] - q[1]);
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

/** True when any two non-adjacent edges of the closed polygon cross. */
function isSelfIntersecting(points) {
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
 * Returns { valid, problem, remaining } — `problem` is "more_corners", "crossing", "too_small" or "too_large"
 * (the screens turn it into words in the chosen language); `remaining` is how many corners are still needed.
 */
export function validatePlot(points) {
  if (points.length < 3) {
    return { valid: false, problem: "more_corners", remaining: 3 - points.length };
  }
  if (isSelfIntersecting(points)) {
    return { valid: false, problem: "crossing" };
  }
  const area = polygonArea(points);
  if (area < 1) {
    return { valid: false, problem: "too_small" };
  }
  if (area > MAX_PLOT_AREA_SQM) {
    return { valid: false, problem: "too_large" };
  }
  return { valid: true, problem: null };
}


/** Every measurement shown for a plot, from its corners. */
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
