// Calls to the BHUMI-insights analysis API (backend/).
// In development Vite forwards /api to http://127.0.0.1:8000 (see vite.config.js).
// For another server, set VITE_API_URL, e.g. VITE_API_URL=https://api.example.com

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export const apiUrl = (path) => `${API_BASE}${path}`;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const UNREACHABLE = "The analysis server can’t be reached right now.";

/** Runs one dashboard section for a plot. `points` are [lat, lng] corners. */
export async function analyzeSection(section, points, { signal, refresh = false } = {}) {
  let response;
  try {
    response = await fetch(apiUrl(`/api/analysis/${section}${refresh ? "?refresh=true" : ""}`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ points }),
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError(UNREACHABLE, 0);
  }

  if (!response.ok) {
    let detail = null;
    try {
      detail = (await response.json()).detail;
    } catch {
      // No JSON body: the dev proxy answers this way when the API isn't running.
    }
    throw new ApiError(typeof detail === "string" ? detail : UNREACHABLE, response.status);
  }
  return response.json();
}
