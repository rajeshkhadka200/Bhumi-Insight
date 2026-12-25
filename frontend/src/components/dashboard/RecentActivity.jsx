import { Link } from "react-router-dom";
import { MapPinned, ChevronRight, LandPlot } from "lucide-react";
import Card, { CardHeader } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { formatArea, formatDate, formatUnitsShort, toHillUnits } from "@/utils/format";

function plotName(plot) {
  const loc = plot.location;
  return loc?.locality || loc?.road || loc?.municipality || "Unnamed plot";
}

export default function RecentActivity({ plots, selectedId, title = "Recent Activity", description = "Land you have selected, newest first.", limit = 6 }) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      {plots.length === 0 ? (
        <EmptyState
          icon={MapPinned}
          title="No land analyses yet."
          description="Select a location on the map to begin exploring its geographical history."
        />
      ) : (
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {plots.slice(0, limit).map((plot) => {
            const active = plot.id === selectedId;
            return (
              <li key={plot.id}>
                <Link
                  to={`/dashboard?plot=${plot.id}`}
                  className={`flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-paper ${active ? "bg-forest-50" : ""}`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-earth-100 text-earth-600">
                    <LandPlot size={17} strokeWidth={1.75} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-charcoal-900">{plotName(plot)}</span>
                    <span className="block truncate text-xs text-charcoal-500">
                      {formatUnitsShort(toHillUnits(plot.geometry.areaSqm))} · {formatArea(plot.geometry.areaSqm)} ·{" "}
                      {formatDate(plot.createdAt)}
                    </span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-charcoal-400" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
