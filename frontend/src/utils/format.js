import { HILL_UNITS, TERAI_UNITS, SQM_PER_SQFT } from "@/content/landUnits";

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const decimalFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

export const formatNumber = (n) => numberFormat.format(n);
export const formatDecimal = (n) => decimalFormat.format(n);

export function formatArea(sqm) {
  if (sqm >= 1_000_000) return `${decimalFormat.format(sqm / 1_000_000)} km²`;
  return `${numberFormat.format(sqm)} m²`;
}

export const formatSqft = (sqm) => `${numberFormat.format(sqm / SQM_PER_SQFT)} sq ft`;

export function formatLength(m) {
  if (m >= 1000) return `${decimalFormat.format(m / 1000)} km`;
  return `${decimalFormat.format(m)} m`;
}

export const formatCoordinate = (value, digits = 6) => value.toFixed(digits);

export function formatLatLng([lat, lng], digits = 6) {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(digits)}° ${ns}, ${Math.abs(lng).toFixed(digits)}° ${ew}`;
}

/**
 * Breaks an area down into a traditional unit system, largest unit first.
 * Returns e.g. [{ label: "Ropani", value: 4 }, { label: "Aana", value: 2 }, ...]
 */
function breakdown(sqm, units) {
  let remaining = sqm;
  return units.map((unit, index) => {
    const isLast = index === units.length - 1;
    const value = isLast ? Math.round(remaining / unit.sqm) : Math.floor(remaining / unit.sqm);
    remaining -= value * unit.sqm;
    return { label: unit.label, value };
  });
}

export const toHillUnits = (sqm) => breakdown(sqm, HILL_UNITS);
export const toTeraiUnits = (sqm) => breakdown(sqm, TERAI_UNITS);

/** "4 Ropani 2 Aana" — drops leading/zero parts but always shows something. */
export function formatUnitsShort(parts) {
  const nonZero = parts.filter((p) => p.value > 0);
  if (nonZero.length === 0) return `0 ${parts[parts.length - 1].label}`;
  return nonZero
    .slice(0, 2)
    .map((p) => `${p.value} ${p.label}`)
    .join(" ");
}

/** "4-2-1-0" style notation used on Nepali land documents. */
export const formatUnitsDashed = (parts) => parts.map((p) => p.value).join("-");

export function formatDate(iso) {
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Rounded distance for analysis results: "85 m", "1.2 km". */
export function formatDistance(m) {
  if (m >= 1000) return `${(m / 1000).toFixed(1)} km`;
  return `${Math.round(m)} m`;
}

/** "2015-11-09" → "Nov 2015" */
export function formatMonthYear(isoDate) {
  const [y, m] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).format(new Date(y, m - 1, 15));
}

export const formatPercent = (share) => `${Math.round(share * 100)}%`;
