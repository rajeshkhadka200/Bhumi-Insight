import { useCallback, useEffect, useState } from "react";
import { fetchLocation } from "@/utils/plotAnalysis";
import { updatePlot } from "@/utils/plotStorage";

/**
 * Fetches the address of a plot once, then stores it on the plot so revisiting
 * needs no further requests. Returns { locationError, retry }.
 */
export function usePlotDetails(plot) {
  const [error, setError] = useState({ plotId: null, message: null });
  const [attempt, setAttempt] = useState(0);

  const id = plot?.id;
  const needsLocation = Boolean(plot && !plot.location);

  useEffect(() => {
    if (!id || !needsLocation) return undefined;
    const controller = new AbortController();
    fetchLocation(plot.geometry.centroid, { signal: controller.signal })
      .then((location) => updatePlot(id, { location: location || { label: null } }))
      .catch((err) => {
        if (err.name !== "AbortError") setError({ plotId: id, message: "The address couldn’t be loaded." });
      });
    return () => controller.abort();
    // The centroid never changes for a given id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, needsLocation, attempt]);

  const retry = useCallback(() => {
    setError({ plotId: null, message: null });
    setAttempt((a) => a + 1);
  }, []);

  return { locationError: error.plotId === id ? error.message : null, retry };
}
