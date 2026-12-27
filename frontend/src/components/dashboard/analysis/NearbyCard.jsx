import { lazy, Suspense } from "react";
import { MapPinned } from "lucide-react";
import { formatMetres } from "@/utils/format";
import { useT } from "@/i18n/language";
import SectionCard from "./SectionCard";
import { Progress as Bar } from "@/components/ui/shadcn/progress";
import { KIND, RING_ROAD_COLOR, SHOWN, SYMBOL, placeName } from "./nearbyPins";

const NearbyMap = lazy(() => import("./NearbyMap"));

const metres = formatMetres;

/** The same numbered drop as on the map, for the lists. */
function Pin({ kind, n, size = 26 }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs ring-2 ring-white"
      style={{ width: size, height: size, background: KIND[kind].color }}
      aria-hidden="true"
    >
      {n}
    </span>
  );
}

/** Legend swatch: the kind's colour with its symbol. */
function KindDot({ kind }) {
  return (
    <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full" style={{ background: KIND[kind].color }} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="11" height="11" dangerouslySetInnerHTML={{ __html: SYMBOL[kind] }} />
    </span>
  );
}

function PlaceList({ kind, title, places, radius }) {
  const { t } = useT();
  const shown = places.slice(0, SHOWN);
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <KindDot kind={kind} />
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </div>
      {shown.length ? (
        <ol className="mt-2.5 divide-y rounded-lg border">
          {shown.map((p, i) => (
            <li key={`${p.name}-${i}`} className="flex items-center gap-3 px-3 py-2.5">
              <Pin kind={kind} n={i + 1} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate text-sm font-medium text-foreground">{placeName(p, t)}</p>
                  <span className="shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
                    {p.distance_m === 0 ? t("nearby.onYourLand") : metres(p.distance_m)}
                  </span>
                </div>
                {kind === "school" && <p className="truncate text-xs text-muted-foreground">{t(`place.${p.type}`)}</p>}
                <Bar value={Math.min(100, Math.max(2, (p.distance_m / radius) * 100))} className="mt-1.5 h-1 bg-muted" aria-hidden="true" />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2.5 rounded-lg border border-dashed px-3 py-3 text-sm text-muted-foreground">{t("nearby.none", { r: metres(radius) })}</p>
      )}
    </div>
  );
}

/** A small drawing of the Ring Road with the land inside it, outside it, or on it. */
function RingDiagram({ inside, touching }) {
  const ring = inside || touching ? { cx: 60, r: 36 } : { cx: 46, r: 32 };
  const landX = touching ? ring.cx + ring.r : inside ? 60 : 110;
  return (
    <svg viewBox="0 0 124 120" className="size-16 shrink-0 sm:size-20" aria-hidden="true">
      <circle cx={ring.cx} cy="60" r={ring.r} fill="none" stroke={RING_ROAD_COLOR} strokeWidth="6" opacity="0.9" />
      {!touching && (
        <line x1={landX} y1="60" x2={ring.cx + ring.r + 3} y2="60" stroke="#737373" strokeWidth="1.6" strokeDasharray="2 4" strokeLinecap="round" />
      )}
      <rect x={landX - 7} y="53" width="14" height="14" rx="3" fill="#171717" />
    </svg>
  );
}

function RingRoadPanel({ ring }) {
  const { t } = useT();
  const inside = ring.position === "inside";
  const touching = ring.distance_m === 0;
  return (
    <div className="flex items-center gap-4 rounded-xl border bg-muted/40 p-4">
      <RingDiagram inside={inside} touching={touching} />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{t("nearby.ringRoad")}</p>
        <p className="mt-0.5 text-lg font-semibold leading-tight tracking-tight text-foreground">
          {touching ? t("nearby.onRing") : t(inside ? "nearby.inside" : "nearby.outside")}
        </p>
        {!touching && (
          <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
            <span className="whitespace-nowrap text-2xl font-semibold tabular-nums tracking-tight text-foreground">{metres(ring.distance_m)}</span>
            <span className="text-sm text-muted-foreground">{t("nearby.fromRing")}</span>
          </p>
        )}
      </div>
    </div>
  );
}

function Legend({ showRingRoad, radius }) {
  const { t } = useT();
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
      <li className="flex items-center gap-2">
        <KindDot kind="hospital" /> {t("nearby.legendHospital")}
      </li>
      <li className="flex items-center gap-2">
        <KindDot kind="school" /> {t("nearby.legendSchool")}
      </li>
      <li className="flex items-center gap-2">
        <span className="h-3 w-4 rounded-sm bg-neutral-900/35 ring-2 ring-neutral-900" aria-hidden="true" /> {t("map.yourLand")}
      </li>
      <li className="flex items-center gap-2">
        <span className="h-3 w-5 rounded-sm border-2 border-dashed border-neutral-700 bg-neutral-900/5" aria-hidden="true" /> {t("nearby.legendZone", { r: metres(radius) })}
      </li>
      {showRingRoad && (
        <li className="flex items-center gap-2">
          <span className="h-1.5 w-6 rounded-full" style={{ background: RING_ROAD_COLOR }} aria-hidden="true" /> {t("nearby.legendRing")}
        </li>
      )}
    </ul>
  );
}

function MapFallback() {
  const { t } = useT();
  return <div className="flex h-full items-center justify-center bg-muted text-sm text-muted-foreground">{t("map.loading")}</div>;
}
const mapFallback = <MapFallback />;

export default function NearbyCard({ points, ...props }) {
  const { t } = useT();
  return (
    <SectionCard
      icon={MapPinned}
      title={t("nearby.title")}
      description={t("nearby.description")}
      {...props}
    >
      {(d) => (
        <>
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="min-w-0 lg:col-span-3">
              <div className="h-[360px] overflow-hidden rounded-lg border sm:h-[500px]">
                <Suspense fallback={mapFallback}>
                  <NearbyMap points={points} data={d} />
                </Suspense>
              </div>
              <div className="mt-3">
                <Legend showRingRoad={Boolean(d.ring_road.lines)} radius={d.radius_m} />
              </div>
            </div>
            <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
              <RingRoadPanel ring={d.ring_road} />
              <PlaceList kind="hospital" title={t("nearby.hospitals")} places={d.hospitals} radius={d.radius_m} />
              <PlaceList kind="school" title={t("nearby.schools")} places={d.schools} radius={d.radius_m} />
            </div>
          </div>
        </>
      )}
    </SectionCard>
  );
}

