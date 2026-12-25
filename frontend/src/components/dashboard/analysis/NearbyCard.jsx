import { Hospital, GraduationCap, MapPinned, CircleDot } from "lucide-react";
import { formatNumber } from "@/utils/format";
import SectionCard from "./SectionCard";

const metres = (m) => `${formatNumber(m)} m`;

function Pill({ children }) {
  return (
    <span className="shrink-0 whitespace-nowrap rounded-full bg-paper px-2.5 py-1 text-xs font-semibold tabular-nums text-charcoal-800 ring-1 ring-inset ring-line">
      {children}
    </span>
  );
}

function PlaceList({ icon: Icon, title, places, radius, empty }) {
  return (
    <div className="min-w-0">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-charcoal-900">
        <Icon size={16} strokeWidth={1.9} className="text-forest-600" /> {title}
        <span className="ml-auto text-xs font-normal text-charcoal-400">{places.length} within {radius} m</span>
      </h3>
      <ul className="mt-2 max-h-80 divide-y divide-line overflow-y-auto pr-1">
        {places.length ? (
          places.map((p, i) => (
            <li key={`${p.name}-${i}`} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-charcoal-900">{p.name}</p>
                {p.type !== "Hospital" && <p className="truncate text-xs text-charcoal-500">{p.type}</p>}
              </div>
              <Pill>{p.distance_m === 0 ? "On your land" : metres(p.distance_m)}</Pill>
            </li>
          ))
        ) : (
          <li className="py-3 text-sm text-charcoal-500">{empty}</li>
        )}
      </ul>
    </div>
  );
}

function RingRoadTile({ ring }) {
  const inside = ring.position === "inside";
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-forest-800 to-forest-950 p-5 text-white lg:flex-col lg:items-start lg:justify-between">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-inset ring-white/15">
        <CircleDot size={20} strokeWidth={1.75} />
      </span>
      <div>
        <p className="text-sm text-white/75">Kathmandu Ring Road</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight">{inside ? "Inside" : "Outside"} the Ring Road</p>
        <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight">
          {ring.distance_m === 0 ? "Touches it" : metres(ring.distance_m)}
        </p>
        {ring.distance_m > 0 && <p className="text-sm text-white/75">from the Ring Road</p>}
      </div>
    </div>
  );
}

export default function NearbyCard(props) {
  return (
    <SectionCard
      icon={MapPinned}
      title="Nearby"
      description="Hospitals, schools and colleges within 500 m of your land, and where it sits against the Ring Road."
      {...props}
    >
      {(d) => (
        <>
          <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
            <RingRoadTile ring={d.ring_road} />
            <PlaceList icon={Hospital} title="Hospitals" places={d.hospitals} radius={d.radius_m} empty={`No hospital mapped within ${d.radius_m} m.`} />
            <PlaceList
              icon={GraduationCap}
              title="Schools and colleges"
              places={d.schools}
              radius={d.radius_m}
              empty={`No school or college mapped within ${d.radius_m} m.`}
            />
          </div>
          <p className="mt-5 border-t border-line pt-4 text-xs text-charcoal-400">
            Distances are straight-line, from the edge of your land to the edge of each place (or the Ring Road), as mapped on
            OpenStreetMap. A place that isn’t mapped won’t show.
          </p>
        </>
      )}
    </SectionCard>
  );
}
