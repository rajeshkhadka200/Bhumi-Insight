import { KATHMANDU_VALLEY, isInsideValley } from "@/content/mapConfig";

const BASE_URL = "https://nominatim.openstreetmap.org";
const MIN_INTERVAL_MS = 1100;

let lastRequestAt = 0;
let queue = Promise.resolve();
const cache = new Map();

function throttledFetch(url, signal) {
  const run = async () => {
    const wait = Math.max(0, lastRequestAt + MIN_INTERVAL_MS - Date.now());
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    lastRequestAt = Date.now();
    const response = await fetch(url, {
      signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`Location service responded with ${response.status}`);
    return response.json();
  };
  const result = queue.then(run, run);
  queue = result.catch(() => {});
  return result;
}

async function cachedRequest(url, signal) {
  if (cache.has(url)) return cache.get(url);
  const data = await throttledFetch(url, signal);
  cache.set(url, data);
  return data;
}

function shortName(item) {
  const a = item.address || {};
  return (
    item.name ||
    a.road ||
    a.neighbourhood ||
    a.suburb ||
    a.village ||
    a.town ||
    a.city ||
    item.display_name.split(",")[0]
  );
}

function area(a = {}) {
  return [a.suburb || a.neighbourhood || a.quarter, a.city || a.town || a.municipality || a.village, a.county]
    .filter(Boolean)
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .join(", ");
}

/**
 * Searches for places inside Kathmandu Valley only.
 * Returns [{ id, name, description, position: [lat, lng] }].
 * `lang` "ne" asks for Nepali names where OpenStreetMap has them (English otherwise).
 */
export async function searchPlaces(query, { signal, lang = "en" } = {}) {
  const params = new URLSearchParams({
    q: query,
    format: "jsonv2",
    addressdetails: "1",
    limit: "6",
    countrycodes: "np",
    viewbox: KATHMANDU_VALLEY.viewbox.join(","),
    bounded: "1",
    "accept-language": lang === "ne" ? "ne,en" : "en",
  });
  const data = await cachedRequest(`${BASE_URL}/search?${params}`, signal);
  return data
    .map((item) => ({
      id: String(item.place_id),
      name: shortName(item),
      description: area(item.address) || item.display_name,
      position: [Number(item.lat), Number(item.lon)],
    }))
    .filter((place) => isInsideValley(place.position));
}

/**
 * Looks up the address of a coordinate.
 * Returns { label, locality, municipality, ward, district, province } or null.
 */
export async function reverseGeocode([lat, lng], { signal } = {}) {
  const params = new URLSearchParams({
    lat: lat.toFixed(6),
    lon: lng.toFixed(6),
    format: "jsonv2",
    addressdetails: "1",
    zoom: "18",
    "accept-language": "en",
  });
  const data = await cachedRequest(`${BASE_URL}/reverse?${params}`, signal);
  if (!data || data.error) return null;
  const a = data.address || {};
  const municipality = a.city || a.town || a.municipality || a.village || null;
  return {
    label: data.display_name,
    road: a.road || null,
    locality: a.suburb || a.neighbourhood || a.quarter || a.hamlet || null,
    municipality,
    ward: a.city_district || null,
    district: a.county || a.state_district || null,
    province: a.state || null,
  };
}

/**
 * A short address for headings: road, neighbourhood and ward, e.g.
 * "Hattisar Sadak, Kamalpokhari, Kathmandu-01". Adds the municipality only when the
 * ward is missing. Falls back to the full address.
 */
export function shortAddress(location) {
  if (!location) return null;
  const parts = [location.road, location.locality, location.ward || location.municipality].filter(Boolean);
  const unique = parts.filter((p, i) => parts.findIndex((q) => q.toLowerCase() === p.toLowerCase()) === i);
  return unique.length >= 2 ? unique.join(", ") : location.label;
}
