import { Undo2, Trash2, X, ArrowRight } from "lucide-react";
import { formatArea, formatDigits, formatUnitsShort, toHillUnits } from "@/utils/format";
import { MAX_PLOT_AREA_SQM } from "@/utils/geometry";
import { useT } from "@/i18n/language";

const smallButton =
  "inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-charcoal-700 transition-colors hover:bg-charcoal-900/5 disabled:cursor-not-allowed disabled:text-charcoal-400 disabled:hover:bg-transparent";

export default function DrawToolbar({ points, area, validation, onUndo, onClear, onCancel, onProcess, className = "" }) {
  const { t } = useT();
  const count = points.length;
  const problemText = {
    more_corners: () => t("draw.moreCorners", { n: formatDigits(validation.remaining), count: validation.remaining }),
    crossing: () => t("draw.crossing"),
    too_small: () => t("draw.tooSmall"),
    too_large: () => t("draw.tooLarge", { max: formatArea(MAX_PLOT_AREA_SQM) }),
  };

  let hint = t("draw.hintStart");
  if (count > 0 && !validation.valid) hint = problemText[validation.problem]();
  if (validation.valid) hint = t("draw.hintValid");
  const isError = !validation.valid && count >= 3;

  return (
    <div className={`rounded-2xl bg-white/95 p-3 shadow-float ring-1 ring-black/5 backdrop-blur ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1">
        <p role="status" className={`text-sm ${isError ? "text-red-700" : "text-charcoal-700"}`}>
          {hint}
        </p>
        <p className="text-xs text-charcoal-500">
          {t("draw.corners", { n: formatDigits(count), count })}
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
          <Undo2 size={15} /> {t("draw.undo")}
        </button>
        <button type="button" onClick={onClear} disabled={count === 0} className={smallButton}>
          <Trash2 size={15} /> {t("draw.clear")}
        </button>
        <button type="button" onClick={onCancel} className={smallButton}>
          <X size={15} /> {t("draw.cancel")}
        </button>
        <button
          type="button"
          onClick={onProcess}
          disabled={!validation.valid}
          className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand-gradient px-4 text-sm font-semibold text-white shadow-sm transition-[filter] hover:brightness-110 active:brightness-95 disabled:cursor-not-allowed disabled:bg-none disabled:bg-charcoal-400 disabled:shadow-none"
        >
          {t("draw.process")} <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
