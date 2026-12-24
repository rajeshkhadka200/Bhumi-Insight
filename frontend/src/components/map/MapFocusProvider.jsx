import { useMemo, useState } from "react";
import { MapFocusContext } from "@/hooks/mapFocusContext";

export default function MapFocusProvider({ children }) {
  const [focus, setFocusState] = useState(null);

  const value = useMemo(
    () => ({
      focus,
      setFocus: (place) => setFocusState(place ? { ...place, key: Date.now() } : null),
    }),
    [focus],
  );

  return <MapFocusContext.Provider value={value}>{children}</MapFocusContext.Provider>;
}
