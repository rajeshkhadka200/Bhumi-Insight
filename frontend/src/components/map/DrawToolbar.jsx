import { Undo2, Trash2, X, ArrowRight } from "lucide-react";
import { formatArea, formatUnitsShort, toHillUnits } from "@/utils/format";

const smallButton =
  "inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-charcoal-700 hover:bg-paper disabled:cursor-not-allowed disabled:text-charcoal-400 disabled:hover:bg-transparent";

export default function DrawToolbar({ points, area, validation, onUndo, onClear, onCancel, onProcess, className = "" }) {
  const count = points.length;

  let hint = "Tap on the map to mark each corner of your land.";
  if (count > 0 && !validation.valid) hint = validation.message;
  if (validation.valid) hint = "Drag a corner to adjust it. Press Process when the outline is right.";
  const isError = !validation.valid && count >= 3;

  return (
    <div className={`rounded-2xl bg-white p-3 shadow-xl ring-1 ring-black/5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1">
        <p role="status" className={`text-sm ${isError ? "text-red-700" : "text-charcoal-700"}`}>
          {hint}
        </p>
        <p className="text-xs text-charcoal-500">
          {count} corner{count === 1 ? "" : "s"}
          {count >= 3 && area > 0 && (
            <>
              {" · "}
              <span className="font-medium text-charcoal-900">{formatArea(area)}</span>
              {" · "}
              {formatUnitsShort(toHillUnits(area))}
            </>
          )}
        </p>
      </div>
      <div className="mt-2.5 flex items-center gap-0.5 border-t border-line pt-2.5">
        <button type="button" onClick={onUndo} disabled={count === 0} className={smallButton}>
          <Undo2 size={15} /> Undo
        </button>
        <button type="button" onClick={onClear} disabled={count === 0} className={smallButton}>
          <Trash2 size={15} /> Clear
        </button>
        <button type="button" onClick={onCancel} className={smallButton}>
          <X size={15} /> Cancel
        </button>
        <button
          type="button"
          onClick={onProcess}
          disabled={!validation.valid}
          className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-lg bg-forest-800 px-4 text-sm font-semibold text-white shadow-sm hover:bg-forest-700 disabled:cursor-not-allowed disabled:bg-charcoal-400 disabled:shadow-none"
        >
          Process <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
