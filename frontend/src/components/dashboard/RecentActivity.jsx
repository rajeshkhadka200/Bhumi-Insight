import { Link } from "react-router-dom";
import { MapPinned, ChevronRight, LandPlot } from "lucide-react";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import { formatArea, formatDate, formatUnitsShort, toHillUnits } from "@/utils/format";
import { useT } from "@/i18n/language";

function plotName(plot, t) {
  const loc = plot.location;
  return loc?.locality || loc?.road || loc?.municipality || t("plot.unnamed");
}

/** The saved plots as a list: name and size on the left, date on the right. */
export default function RecentActivity({ plots, selectedId, title, description, limit = 6 }) {
  const { t } = useT();
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-charcoal-900">{title}</h2>
          {description && <p className="mt-1 text-sm text-charcoal-500">{description}</p>}
        </div>
        {plots.length > 0 && (
          <Button href="/?draw=1" variant="secondary">
            <MapPinned size={15} /> {t("action.selectLand")}
          </Button>
        )}
      </div>
      <Card className="overflow-hidden">
        {plots.length === 0 ? (
          <EmptyState
            icon={MapPinned}
            title={t("analyses.emptyTitle")}
            description={t("analyses.emptyText")}
            className="py-16"
            action={<Button href="/?draw=1">{t("action.selectLand")}</Button>}
          />
        ) : (
          <ul className="divide-y divide-line">
            {plots.slice(0, limit).map((plot) => {
              const active = plot.id === selectedId;
              return (
                <li key={plot.id}>
                  <Link
                    to={`/dashboard?plot=${plot.id}`}
                    className={`group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-subtle sm:px-6 ${active ? "bg-brand-50" : ""}`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-subtle text-charcoal-500 group-hover:text-brand-700">
                      <LandPlot size={16} strokeWidth={1.8} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-charcoal-900">{plotName(plot, t)}</span>
                      <span className="block truncate text-xs text-charcoal-500">
                        {formatUnitsShort(toHillUnits(plot.geometry.areaSqm))} · {formatArea(plot.geometry.areaSqm)}
                        <span className="sm:hidden"> · {formatDate(plot.createdAt)}</span>
                      </span>
                    </span>
                    <span className="hidden shrink-0 text-xs tabular-nums text-charcoal-500 sm:block">{formatDate(plot.createdAt)}</span>
                    <ChevronRight size={16} className="shrink-0 text-charcoal-400 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
