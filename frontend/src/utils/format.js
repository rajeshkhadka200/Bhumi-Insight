import { HILL_UNITS, TERAI_UNITS, SQM_PER_SQFT } from "@/content/landUnits";

// Every formatter exists in English and Nepali. The screens use the chosen language
// (set by LanguageProvider through setFormatLanguage); the PDF report always uses English
// through formatsFor("en").

// Nepali digits and month names are written out here rather than taken from the browser:
// some browsers ship without Nepali locale data and would fall back to 0–9 and English months.
const NE_DIGITS = "०१२३४५६७८९";
const toNepaliDigits = (text) => String(text).replace(/[0-9]/g, (d) => NE_DIGITS[d]);
const NE_MONTHS = ["जनवरी", "फेब्रुअरी", "मार्च", "अप्रिल", "मे", "जुन", "जुलाई", "अगस्ट", "सेप्टेम्बर", "अक्टोबर", "नोभेम्बर", "डिसेम्बर"];
const UNIT_TEXT = {
  en: { m: "m", km: "km", sqm: "m²", sqkm: "km²", sqft: "sq ft" },
  ne: { m: "मि", km: "कि.मि.", sqm: "वर्ग मि", sqkm: "वर्ग कि.मि.", sqft: "वर्ग फिट" },
};

function build(lang) {
  const nepali = lang === "ne";
  const u = UNIT_TEXT[lang] || UNIT_TEXT.en;
  // Numbers are grouped the same way in both (1,286 → १,२८६); only the digits differ.
  const local = nepali ? toNepaliDigits : String;
  const numberFormat = (options) => {
    const f = new Intl.NumberFormat("en-US", options);
    return { format: (n) => local(f.format(n)) };
  };
  const whole = numberFormat({ maximumFractionDigits: 0 });
  const decimal = numberFormat({ maximumFractionDigits: 1 });
  const digits = numberFormat({ useGrouping: false });
  const unitLabel = (unit) => (lang === "ne" ? unit.labelNe : unit.label);

  /** Breaks an area into a traditional unit system, largest unit first: [{ key, label, value }, …]. */
  function breakdown(sqm, units) {
    // Round once, to the smallest unit, then split: so the parts never overflow
    // (no "4 Daam" — that is 1 Paisa) and always add back up to the total.
    const smallest = units[units.length - 1];
    let remaining = Math.round(sqm / smallest.sqm);
    return units.map((unit) => {
      const per = Math.round(unit.sqm / smallest.sqm);
      const value = Math.floor(remaining / per);
      remaining -= value * per;
      return { key: unit.key, label: unitLabel(unit), value };
    });
  }

  return {
    formatNumber: (n) => whole.format(n),
    /** A plain count or value in the language's digits, without thousands separators (e.g. "4" or "४"). */
    formatDigits: (n) => digits.format(n),
    formatArea: (sqm) => (sqm >= 1_000_000 ? `${decimal.format(sqm / 1_000_000)} ${u.sqkm}` : `${whole.format(sqm)} ${u.sqm}`),
    formatSqft: (sqm) => `${whole.format(sqm / SQM_PER_SQFT)} ${u.sqft}`,
    formatLength: (m) => (m >= 1000 ? `${decimal.format(m / 1000)} ${u.km}` : `${decimal.format(m)} ${u.m}`),
    /** Whole metres with the unit, e.g. "1,286 m" or "१,२८६ मि". */
    formatMetres: (m) => `${whole.format(m)} ${u.m}`,
    toHillUnits: (sqm) => breakdown(sqm, HILL_UNITS),
    toTeraiUnits: (sqm) => breakdown(sqm, TERAI_UNITS),
    /** "4 Ropani 2 Aana" — drops leading/zero parts but always shows something. */
    formatUnitsShort(parts) {
      const nonZero = parts.filter((p) => p.value > 0);
      if (nonZero.length === 0) return `${digits.format(0)} ${parts[parts.length - 1].label}`;
      return nonZero
        .slice(0, 2)
        .map((p) => `${digits.format(p.value)} ${p.label}`)
        .join(" ");
    },
    /** "4-2-1-0" style notation used on Nepali land documents. */
    formatUnitsDashed: (parts) => parts.map((p) => digits.format(p.value)).join("-"),
    /** "Dec 26, 2026, 4:25 AM" or "डिसेम्बर २६, २०२६, ०४:२५" (24-hour). */
    formatDate(iso) {
      const d = new Date(iso);
      if (!nepali) {
        return new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(d);
      }
      const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      return local(`${NE_MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}, ${time}`);
    },
    /** "2015-11-09" → "Nov 2015" / "नोभेम्बर २०१५"; "2025" → "2025". */
    formatMonthYear(isoDate) {
      if (!isoDate) return "";
      const [y, m] = String(isoDate).split("-").map(Number);
      if (!m) return digits.format(y);
      if (nepali) return local(`${NE_MONTHS[m - 1]} ${y}`);
      return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).format(new Date(y, m - 1, 15));
    },
  };
}

const FORMATS = { en: build("en"), ne: build("ne") };
let current = FORMATS.en;

/** The formatters for one language, whatever the screens are set to (the PDF uses "en"). */
export const formatsFor = (lang) => FORMATS[lang] || FORMATS.en;

/** Called by LanguageProvider when the language changes. */
export function setFormatLanguage(lang) {
  current = formatsFor(lang);
}

export const formatNumber = (n) => current.formatNumber(n);
export const formatDigits = (n) => current.formatDigits(n);
export const formatArea = (sqm) => current.formatArea(sqm);
export const formatSqft = (sqm) => current.formatSqft(sqm);
export const formatLength = (m) => current.formatLength(m);
export const formatMetres = (m) => current.formatMetres(m);
export const toHillUnits = (sqm) => current.toHillUnits(sqm);
export const toTeraiUnits = (sqm) => current.toTeraiUnits(sqm);
export const formatUnitsShort = (parts) => current.formatUnitsShort(parts);
export const formatUnitsDashed = (parts) => current.formatUnitsDashed(parts);
export const formatDate = (iso) => current.formatDate(iso);
export const formatMonthYear = (isoDate) => current.formatMonthYear(isoDate);

/** Coordinates stay in 0–9 digits in every language, so they can be copied into other maps. */
export function formatLatLng([lat, lng], digits = 6) {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(digits)}° ${ns}, ${Math.abs(lng).toFixed(digits)}° ${ew}`;
}
