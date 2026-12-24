import { Plus, Minus, LocateFixed, Loader2, Expand } from "lucide-react";

const button =
  "flex h-10 w-10 items-center justify-center text-charcoal-700 hover:bg-paper hover:text-charcoal-900 disabled:cursor-not-allowed disabled:text-charcoal-400 disabled:hover:bg-transparent";

function Group({ children }) {
  return (
    <div className="flex flex-col divide-y divide-line overflow-hidden rounded-lg bg-white shadow-lg ring-1 ring-black/5">
      {children}
    </div>
  );
}

/** Bottom-right map controls, Google-Maps style. */
export default function MapControls({ onZoomIn, onZoomOut, onShowValley, onLocate, locating, canLocate, className = "" }) {
  return (
    <div className={`flex flex-col items-end gap-2 ${className}`}>
      <Group>
        <button type="button" onClick={onShowValley} className={button} aria-label="Show whole valley" title="Show whole valley">
          <Expand size={17} />
        </button>
        <button
          type="button"
          onClick={onLocate}
          disabled={!canLocate || locating}
          className={button}
          aria-label="Show my location"
          title={canLocate ? "Show my location" : "Location is not supported in this browser"}
        >
          {locating ? <Loader2 size={17} className="animate-spin" /> : <LocateFixed size={17} />}
        </button>
      </Group>
      <Group>
        <button type="button" onClick={onZoomIn} className={button} aria-label="Zoom in" title="Zoom in">
          <Plus size={18} />
        </button>
        <button type="button" onClick={onZoomOut} className={button} aria-label="Zoom out" title="Zoom out">
          <Minus size={18} />
        </button>
      </Group>
    </div>
  );
}
