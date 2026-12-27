import { useEffect } from "react";
import { useT } from "@/i18n/language";

/**
 * Folds a Leaflet map's credit line (required by the tile providers' terms) behind a
 * small "i" button: click or Enter shows it, again hides it. The map container needs
 * the `compact-credits` class (styles in globals.css).
 */
export function useCompactCredits(map) {
  const { t } = useT();
  useEffect(() => {
    if (!map?.attributionControl) return undefined;
    const el = map.attributionControl.getContainer();
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", t("map.credits"));
    const toggle = (e) => {
      if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
      if (e.target.closest("a")) return; // let credit links open
      e.preventDefault();
      e.stopPropagation(); // a click on the credit is not a click on the map
      el.classList.toggle("is-open");
    };
    el.addEventListener("click", toggle);
    el.addEventListener("keydown", toggle);
    return () => {
      el.removeEventListener("click", toggle);
      el.removeEventListener("keydown", toggle);
    };
  }, [map, t]);
}
