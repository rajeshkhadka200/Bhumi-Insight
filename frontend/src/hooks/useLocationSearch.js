import { useEffect, useState } from "react";
import { searchPlaces } from "@/utils/geocoding";

const DEBOUNCE_MS = 600;
const MIN_LENGTH = 3;

/**
 * Debounced place search.
 * status: "idle" | "loading" | "success" | "empty" | "error"
 * Results are only returned for the query they belong to, so suggestions for
 * an earlier query never show (or get picked) while the user is still typing.
 */
export function useLocationSearch(query, lang = "en") {
  const [state, setState] = useState({ query: "", status: "idle", results: [], error: null });
  const trimmed = query.trim();
  const tooShort = trimmed.length < MIN_LENGTH;

  useEffect(() => {
    if (tooShort) return undefined;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const results = await searchPlaces(trimmed, { signal: controller.signal, lang });
        setState({ query: trimmed, lang, status: results.length ? "success" : "empty", results, error: null });
      } catch (error) {
        if (error.name === "AbortError") return;
        setState({
          query: trimmed,
          lang,
          status: "error",
          results: [],
          error: "unavailable",
        });
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, tooShort, lang]);

  if (tooShort) return { status: "idle", results: [], error: null, minLength: MIN_LENGTH };
  if (state.query !== trimmed || state.lang !== lang) return { status: "loading", results: [], error: null, minLength: MIN_LENGTH };
  return { status: state.status, results: state.results, error: state.error, minLength: MIN_LENGTH };
}
