import { useCallback, useEffect, useRef, useState } from "react";
import { ANALYSIS_SECTIONS } from "@/content/analysisSections";
import { analyzeSection } from "@/utils/api";
import { updatePlot } from "@/utils/plotStorage";

/**
 * Runs analysis sections for a plot in parallel and stores each result on
 * the plot (plot.analysis[sectionId]), so a revisit needs no new requests.
 *
 * `sectionIds` limits which sections run (the open tab's). Leaving it out runs
 * every section, as before.
 *
 * Returns { errors, retry }: errors[sectionId] is a message, and
 * retry(sectionId, { refresh }) runs a section again (refresh skips the server cache).
 */
export function usePlotAnalysis(plot, sectionIds) {
  const [errorState, setErrorState] = useState({ plotId: null, errors: {} });
  const inflight = useRef(new Map());

  const id = plot?.id;
  const errors = errorState.plotId === id ? errorState.errors : {};

  const setError = useCallback(
    (section, message) =>
      setErrorState((s) => {
        const base = s.plotId === id ? s.errors : {};
        const next = { ...base };
        if (message) next[section] = message;
        else delete next[section];
        return { plotId: id, errors: next };
      }),
    [id],
  );

  const start = useCallback(
    (section, points, { refresh = false } = {}) => {
      const controller = new AbortController();
      inflight.current.set(section, controller);
      analyzeSection(section, points, { signal: controller.signal, refresh })
        .then((result) => updatePlot(id, (p) => ({ analysis: { ...p.analysis, [section]: result } })))
        .catch((err) => {
          if (err.name !== "AbortError") setError(section, err.message);
        })
        .finally(() => {
          if (inflight.current.get(section) === controller) inflight.current.delete(section);
        });
    },
    [id, setError],
  );

  // Cancel everything when leaving the plot.
  useEffect(() => {
    const running = inflight.current;
    return () => {
      running.forEach((c) => c.abort());
      running.clear();
    };
  }, [id]);

  // Start whatever is missing and not already running or failed.
  useEffect(() => {
    if (!plot) return;
    const wanted = sectionIds || ANALYSIS_SECTIONS.map((s) => s.id);
    for (const section of wanted) {
      if (plot.analysis?.[section] || errors[section] || inflight.current.has(section)) continue;
      start(section, plot.points);
    }
  });

  const retry = useCallback(
    (section, { refresh = false } = {}) => {
      if (!plot) return;
      inflight.current.get(section)?.abort();
      setError(section, null);
      if (refresh) updatePlot(plot.id, (p) => ({ analysis: { ...p.analysis, [section]: undefined } }));
      start(section, plot.points, { refresh });
    },
    [plot, setError, start],
  );

  return { errors, retry };
}
