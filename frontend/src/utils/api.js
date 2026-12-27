const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export const apiUrl = (path) => `${API_BASE}${path}`;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// A message key (src/i18n/messages.js); the cards show it in the chosen language.
// Messages from the server itself are shown as they are.
const UNREACHABLE = "error.unreachable";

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

/**
 * The one-page report's content: basic details, river facts and the Nepali wording.
 * Slow the first time for a plot (Gemini writes the text), then cached by the server.
 */
export async function fetchReport(points, location, { signal } = {}) {
  let response;
  try {
    response = await fetch(apiUrl("/api/report"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ points, location: location || null }),
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError" || err.name === "TimeoutError") throw err;
    throw new ApiError(UNREACHABLE, 0);
  }
  if (!response.ok) {
    let detail = null;
    try {
      detail = (await response.json()).detail;
    } catch {
      // No JSON body: the API isn't running.
    }
    throw new ApiError(typeof detail === "string" ? detail : UNREACHABLE, response.status);
  }
  return response.json();
}
