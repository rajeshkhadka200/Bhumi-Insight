import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { createPlot } from "@/utils/plotAnalysis";
import { savePlot } from "@/utils/plotStorage";

/** Saves a finished outline and opens it on the dashboard. */
export function useCompletePlot() {
  const navigate = useNavigate();
  return useCallback(
    (points) => {
      const plot = createPlot(points);
      savePlot(plot);
      navigate(`/dashboard?plot=${plot.id}`);
      window.scrollTo({ top: 0 });
    },
    [navigate],
  );
}
