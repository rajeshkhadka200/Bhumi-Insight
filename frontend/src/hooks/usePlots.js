import { useSyncExternalStore } from "react";
import { getPlots, getServerPlots, subscribe } from "@/utils/plotStorage";

/** All plots the user has drawn, newest first. Empty during server render. */
export function usePlots() {
  return useSyncExternalStore(subscribe, getPlots, getServerPlots);
}

