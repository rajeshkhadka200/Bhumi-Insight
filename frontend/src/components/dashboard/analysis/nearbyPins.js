export const SHOWN = 3; // nearest places of each kind drawn on the map and listed

// Pin colours: red for hospitals and blue for schools, the colours people already read that way on maps.
export const KIND = {
  hospital: { color: "#c8342b" },
  school: { color: "#2f5fb3" },
};

/** A place's name; the server's "Unnamed school" etc. is put in the chosen language. */
export function placeName(p, t) {
  return p.name.startsWith("Unnamed ") ? t("place.unnamed", { type: t(`place.${p.type}`).toLowerCase() }) : p.name;
}

export const RING_ROAD_COLOR = "#b86b1e";

// White symbols drawn on the coloured pins (24 x 24): a cross, and a graduation cap.
export const SYMBOL = {
  hospital: '<path d="M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6z" fill="#fff"/>',
  school:
    '<path d="M12 3.5 1.5 9 12 14.5 20 10.3v5.2h2V9z" fill="#fff"/><path d="M5.5 12.4v3.8c0 .5.3 1 .7 1.3 1.6 1.1 3.6 1.7 5.8 1.7s4.2-.6 5.8-1.7c.4-.3.7-.8.7-1.3v-3.8L12 15.8z" fill="#fff"/>',
};
