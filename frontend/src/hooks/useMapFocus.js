import { useContext } from "react";
import { MapFocusContext } from "./mapFocusContext";

export function useMapFocus() {
  const context = useContext(MapFocusContext);
  if (!context) throw new Error("useMapFocus must be used inside MapFocusProvider");
  return context;
}
