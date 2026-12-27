import { Plus, Minus, LocateFixed, Loader2, Expand } from "lucide-react";
import { useT } from "@/i18n/language";

const button =
  "flex h-10 w-10 items-center justify-center text-charcoal-700 transition-colors hover:bg-charcoal-900/5 hover:text-charcoal-900 disabled:cursor-not-allowed disabled:text-charcoal-400 disabled:hover:bg-transparent";

function Group({ children }) {
  return (
    <div className="flex flex-col divide-y divide-line overflow-hidden rounded-xl bg-white/95 shadow-float ring-1 ring-black/5 backdrop-blur">
      {children}
    </div>
  );
}

/** Bottom-right map controls, Google-Maps style. */
export default function MapControls({ onZoomIn, onZoomOut, onShowValley, onLocate, locating, canLocate, className = "" }) {
  const { t } = useT();
  return (
    <div className={`flex flex-col items-end gap-2 ${className}`}>
      <Group>
        <button type="button" onClick={onShowValley} className={button} aria-label={t("map.showValley")} title={t("map.showValley")}>
          <Expand size={17} />
        </button>
        <button
          type="button"
          onClick={onLocate}
          disabled={!canLocate || locating}
          className={button}
          aria-label={t("map.myLocation")}
          title={canLocate ? t("map.myLocation") : t("map.noLocation")}
        >
          {locating ? <Loader2 size={17} className="animate-spin" /> : <LocateFixed size={17} />}
        </button>
      </Group>
      <Group>
        <button type="button" onClick={onZoomIn} className={button} aria-label={t("map.zoomIn")} title={t("map.zoomIn")}>
          <Plus size={18} />
        </button>
        <button type="button" onClick={onZoomOut} className={button} aria-label={t("map.zoomOut")} title={t("map.zoomOut")}>
          <Minus size={18} />
        </button>
      </Group>
    </div>
  );
}
