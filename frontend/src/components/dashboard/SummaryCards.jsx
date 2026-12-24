import { ChartNoAxesCombined, LandPlot, History, Leaf } from "lucide-react";

function SummaryCard({ label, value, note, icon: Icon, muted }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-charcoal-500">{label}</p>
          <p className={`mt-1.5 truncate text-xl font-semibold tracking-tight ${muted ? "text-charcoal-400" : "text-charcoal-900"}`}>
            {value}
          </p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-forest-800 text-white shadow-sm">
          <Icon size={19} strokeWidth={1.75} />
        </span>
      </div>
      <p className="mt-4 border-t border-line pt-3 text-xs text-charcoal-500">{note}</p>
    </div>
  );
}

/**
 * Account-level summary. Values come from real data only; anything not yet
 * built says so instead of showing a number.
 */
export default function SummaryCards({ plotCount }) {
  const cards = [
    {
      label: "Total Analyses",
      value: "No analyses yet",
      note: "Historical land analysis is coming soon",
      icon: ChartNoAxesCombined,
      muted: true,
    },
    {
      label: "Parcels Explored",
      value: plotCount > 0 ? String(plotCount) : "None yet",
      note: plotCount > 0 ? "Plots selected in this browser" : "Start exploring — select land on the map",
      icon: LandPlot,
      muted: plotCount === 0,
    },
    {
      label: "Historical Coverage",
      value: "Coming soon",
      note: "Past satellite imagery of the valley",
      icon: History,
      muted: true,
    },
    {
      label: "Environmental Indicators",
      value: "Coming soon",
      note: "Water, flood and land-cover signals",
      icon: Leaf,
      muted: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <SummaryCard key={card.label} {...card} />
      ))}
    </div>
  );
}
