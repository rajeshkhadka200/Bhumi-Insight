import { Droplets } from "lucide-react";
import { formatDistance } from "@/utils/format";
import SectionCard, { Fact } from "./SectionCard";

export default function WaterHistoryCard(props) {
  return (
    <SectionCard
      title="Water history"
      description="Surface water seen by Landsat satellites, 1984–2021."
      {...props}
    >
      {(d) => (
        <>
          <div className="flex items-center gap-3 rounded-xl bg-paper/70 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-line">
              <Droplets size={18} strokeWidth={1.75} className="text-forest-600" />
            </span>
            <div>
              <p className="text-sm font-medium text-charcoal-900">
                {d.plot_max_occurrence_pct > 0
                  ? `Water seen on this land in up to ${Math.round(d.plot_max_occurrence_pct)}% of observations`
                  : "No water seen on this land"}
              </p>
              <p className="text-xs text-charcoal-500">
                {d.nearest_water_m == null
                  ? `None within ${d.search_radius_m} m either.`
                  : d.nearest_water_m === 0
                    ? "Water was recorded on the land itself."
                    : `Nearest recorded water: ${formatDistance(d.nearest_water_m)} away.`}
              </p>
            </div>
          </div>
          <dl className="mt-3 divide-y divide-line">
            <Fact label="On the land">{d.plot_water_types.length ? d.plot_water_types.join(", ") : "None"}</Fact>
            <Fact label={`Within ${d.search_radius_m} m`}>{d.nearby_water_types.length ? d.nearby_water_types.join(", ") : "None"}</Fact>
          </dl>
          <p className="mt-3 text-xs text-charcoal-400">
            Each pixel is {d.pixel_size_m} m wide, so narrow streams, canals (Raj Kulo) and small ponds are usually missed.
          </p>
        </>
      )}
    </SectionCard>
  );
}
