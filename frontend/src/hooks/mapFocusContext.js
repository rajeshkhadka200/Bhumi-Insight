import { createContext } from "react";

// Lets the header search (or anything else) move the map, even from a
// different page: the map reads the latest focus when it mounts.
// value: { focus: { position: [lat, lng], name, description, key } | null, setFocus }
export const MapFocusContext = createContext(null);
