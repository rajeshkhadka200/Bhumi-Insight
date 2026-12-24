import { useSyncExternalStore } from "react";
import { getPlots, getServerPlots, subscribe } from "@/utils/plotStorage";

/** All plots the user has drawn, newest first. Empty during server render. */
export function usePlots() {
  return useSyncExternalStore(subscribe, getPlots, getServerPlots);
}

export function usePlot(id) {
  const plots = usePlots();
  return id ? plots.find((p) => p.id === id) || null : null;
}
