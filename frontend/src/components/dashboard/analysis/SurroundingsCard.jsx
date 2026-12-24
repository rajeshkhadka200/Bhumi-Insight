import { formatDistance } from "@/utils/format";
import SectionCard, { Fact } from "./SectionCard";

function SetbackBadge({ inside }) {
  return inside ? (
    <span className="shrink-0 whitespace-nowrap rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-200">Inside setback</span>
  ) : (
    <span className="shrink-0 whitespace-nowrap rounded-full bg-forest-50 px-2 py-0.5 text-xs font-medium text-forest-700 ring-1 ring-inset ring-forest-100">Outside setback</span>
  );
}

function NearbyList({ label, items }) {
  if (!items?.length) return null;
  return (
    <Fact label={label}>
      {items[0].name}
      <span className="block text-xs font-normal text-charcoal-500">{items[0].overlaps ? "Overlaps the land" : `${formatDistance(items[0].distance_m)} away`}</span>
    </Fact>
  );
}

export default function SurroundingsCard(props) {
  return (
    <SectionCard
      title="Rivers, roads and nearby places"
      description="From OpenStreetMap. Smaller features may not be mapped."
      {...props}
    >
      {(d) => (
        <div className="space-y-5">
          <div>
            <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-charcoal-400">Rivers and setbacks</h3>
            {d.rivers.length ? (
              <ul className="mt-2 divide-y divide-line">
                {d.rivers.map((r, i) => (
                  <li key={`${r.name}-${i}`} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-charcoal-900">{r.name}</p>
                      <p className="text-xs text-charcoal-500">
                        {formatDistance(r.distance_m)} away · {r.rule}
                      </p>
                    </div>
                    <SetbackBadge inside={r.within_setback} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-charcoal-500">No mapped river or stream within 800 m.</p>
            )}
            <p className="mt-2 text-xs text-charcoal-400">
              Setback rules have changed several times and are being contested in court (reviewed {d.setback_rules_reviewed}). Confirm with the municipality.
            </p>
          </div>

          <dl className="divide-y divide-line border-t border-line">
            <Fact label="Buildings on the land" note={d.buildings_on_land ? `About ${d.building_cover_pct}% of the land is covered` : null}>
              {d.buildings_on_land ? `${d.buildings_on_land} mapped` : "None mapped"}
            </Fact>
            <Fact label="Nearest road" note={d.nearest_roads[0]?.name}>
              {d.nearest_roads[0]
                ? `${d.nearest_roads[0].label}, ${d.nearest_roads[0].distance_m <= 8 ? "touching" : formatDistance(d.nearest_roads[0].distance_m) + " away"}`
                : "None within 150 m"}
            </Fact>
            {d.ponds[0] && (
              <Fact label="Nearest pond" note={d.ponds[0].overlaps ? "Overlaps the land" : null}>
                {d.ponds[0].overlaps ? d.ponds[0].name : `${formatDistance(d.ponds[0].distance_m)} away`}
              </Fact>
            )}
            <NearbyList label="Temple or shrine" items={d.worship} />
            <NearbyList label="Heritage site" items={d.heritage} />
            <NearbyList label="Forest, park or protected area" items={d.green} />
            {d.power_lines[0] && <Fact label="Power line">{formatDistance(d.power_lines[0].distance_m)} away</Fact>}
            {d.airport && <Fact label="Airport boundary" note={d.airport.name}>{formatDistance(d.airport.distance_m)} away</Fact>}
          </dl>
        </div>
      )}
    </SectionCard>
  );
}
