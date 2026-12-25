// Places the user picked in the map search, newest first, kept in the browser.
// Shown as suggestions in the search box on the plot selection (map) page.

const STORAGE_KEY = "bhumi.searchHistory.v1";
const MAX_ITEMS = 6;

function isPlace(p) {
  return p && typeof p.id === "string" && typeof p.name === "string" && Array.isArray(p.position) && p.position.length === 2;
}

export function getSearchHistory() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter(isPlace) : [];
  } catch {
    return [];
  }
}

function write(list) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage full or blocked: history is a convenience, so carry on without it.
  }
  return list;
}

/** Move (or add) a place to the top. Returns the new list. */
export function addToSearchHistory({ id, name, description, position }) {
  const entry = { id, name, description: description || "", position };
  if (!isPlace(entry)) return getSearchHistory();
  return write([entry, ...getSearchHistory().filter((p) => p.id !== id)].slice(0, MAX_ITEMS));
}

export function removeFromSearchHistory(id) {
  return write(getSearchHistory().filter((p) => p.id !== id));
}

export function clearSearchHistory() {
  return write([]);
}
