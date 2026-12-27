import { measureGeometry } from "./geometry";

const STORAGE_KEY = "bhumi.plots.v1";
const CHANGE_EVENT = "bhumi:plots-changed";
const EMPTY = [];

let cachedRaw = null;
let cachedPlots = EMPTY;

function read() {
  if (typeof window === "undefined") return EMPTY;
  let raw = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cachedRaw) return cachedPlots;
  cachedRaw = raw;
  try {
    const parsed = raw ? JSON.parse(raw) : EMPTY;
    // Measurements are always worked out again from the corners, so plots saved
    // by an older version show today's (corrected) numbers.
    cachedPlots = Array.isArray(parsed) ? parsed.map((p) => (Array.isArray(p?.points) ? { ...p, geometry: measureGeometry(p.points) } : p)) : EMPTY;
  } catch {
    cachedPlots = EMPTY;
  }
  return cachedPlots;
}

function write(plots) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plots));
  } catch {
    // Storage full or blocked (private mode). The current session still works.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export const getPlots = read;
export const getServerPlots = () => EMPTY;

export function subscribe(callback) {
  const onStorage = (event) => {
    if (event.key === null || event.key === STORAGE_KEY) callback();
  };
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function savePlot(plot) {
  write([plot, ...read().filter((p) => p.id !== plot.id)]);
}

/** `changes` is an object to merge, or a function (plot) => object, for updates that build on current values. */
export function updatePlot(id, changes) {
  write(read().map((p) => (p.id === id ? { ...p, ...(typeof changes === "function" ? changes(p) : changes) } : p)));
}

export function removePlot(id) {
  write(read().filter((p) => p.id !== id));
}
