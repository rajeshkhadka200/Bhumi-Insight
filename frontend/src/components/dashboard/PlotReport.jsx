import { lazy, Suspense, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Ruler, Mountain, MapPin, Square, PenLine, Trash2, X, Loader2, RotateCw, CheckCircle2, History, LandPlot,
  LayoutGrid, Waves,
} from "lucide-react";
import Card from "@/components/ui/Card";
import { usePlotDetails } from "@/hooks/usePlotDetails";
import { usePlotAnalysis } from "@/hooks/usePlotAnalysis";
import { PLOT_TABS, tabById, isCurrentResult } from "@/content/analysisSections";
import { removePlot } from "@/utils/plotStorage";
import SectionCard, { SectionHeader } from "./analysis/SectionCard";
import NearbyCard from "./analysis/NearbyCard";
import SourcesList from "./analysis/SourcesList";
import ExportButton from "./ExportButton";
import {
  formatArea,
  formatSqft,
  formatLength,
  formatLatLng,
  formatDate,
  formatNumber,
  formatUnitsShort,
  formatUnitsDashed,
  toHillUnits,
  toTeraiUnits,
} from "@/utils/format";

const PlotPreviewMap = lazy(() => import("./PlotPreviewMap"));
const HighResCompare = lazy(() => import("./analysis/HighResCompare"));
const RiverCompare = lazy(() => import("./analysis/RiverCompare"));

// River answer: buried (dotted on Mapcarta, no line on OSM), visible (solid on both) or none.
const RIVER_ANSWERS = {
  buried: { word: "YES", text: "The river is invisible, and buried under land", tone: "bg-red-50 text-red-700 ring-red-200" },
  visible: { word: "YES", text: "The river is visible, not buried under land", tone: "bg-sky-50 text-sky-800 ring-sky-200" },
  none: { word: "NO", text: null, tone: "bg-forest-50 text-forest-800 ring-forest-200" },
};

function RiverAnswer({ status }) {
  const a = RIVER_ANSWERS[status];
  if (!a) return null; // old saved result; it is being run again
  const label = a.text ? `${a.word}, ${a.text}` : a.word;
  return (
    <div className="mb-4 flex justify-center">
      <div role="status" aria-label={`River on this land: ${label}`} className={`rounded-2xl px-8 py-3 text-center ring-1 ring-inset ${a.tone}`}>
        <p className="text-4xl font-bold tracking-wide">{a.word}</p>
        {a.text && <p className="mt-1 text-sm font-medium">{a.text}</p>}
      </div>
    </div>
  );
}

const mapFallback = <div className="flex h-full items-center justify-center bg-[#e9e6de] text-sm text-charcoal-500">Loading map…</div>;

function plotTitle(plot) {
  const loc = plot.location;
  const place = loc?.locality || loc?.road || loc?.municipality;
  return place ? `Plot in ${place}` : "Your plot";
}

/* ---------- Header band ---------- */

const chip = "inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white ring-1 ring-inset ring-white/15";

function Progress({ done, failed, total }) {
  if (done === total)
    return (
      <span className={chip}>
        <CheckCircle2 size={14} /> All checks done
      </span>
    );
  if (done + failed === total)
    return (
      <span className={chip}>
        {failed} check{failed > 1 ? "s" : ""} couldn’t finish. See below.
      </span>
    );
  return (
    <span className={chip} role="status">
      <Loader2 size={14} className="animate-spin" /> Checking {done + failed + 1} of {total}…
    </span>
  );
}

const heroButton =
  "inline-flex h-9 whitespace-nowrap items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

function PlotHeader({ plot, progress, onDelete }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-forest-900 px-5 py-6 text-white shadow-sm sm:px-7 sm:py-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-forest-600/40 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-earth-600/25 blur-3xl" />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/60">Plot report</p>
          <h2 id="plot-title" className="mt-1.5 truncate text-2xl font-semibold tracking-tight sm:text-3xl">
            {plotTitle(plot)}
          </h2>
          {plot.location?.label && (
            <p className="mt-2 flex items-start gap-1.5 text-sm text-white/75">
              <MapPin size={15} className="mt-0.5 shrink-0" />
              <span className="line-clamp-2">{plot.location.label}</span>
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-white/60">
            <span>Selected {formatDate(plot.createdAt)}</span>
            <span>{plot.geometry.cornerCount} corners</span>
            <Progress {...progress} />
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <ExportButton plot={plot} className={`${heroButton} bg-earth-600 text-white hover:bg-earth-600/90 disabled:cursor-wait disabled:opacity-90`} />
          <Link to="/?draw=1" className={`${heroButton} bg-white text-forest-900 hover:bg-forest-50`}>
            <PenLine size={15} /> Select another
          </Link>
          <button type="button" onClick={onDelete} className={`${heroButton} text-white/85 hover:bg-white/10 hover:text-white`}>
            <Trash2 size={15} /> Delete
          </button>
          <Link to="/dashboard" aria-label="Close plot details" className={`${heroButton} text-white/85 hover:bg-white/10 hover:text-white`}>
            <X size={15} /> <span className="hidden sm:inline">Close</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

/* ---------- Key figures ---------- */

function StatCard({ icon: Icon, label, value, note, loading, error, onRetry }) {
  return (
    <div className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)] sm:p-5">
      <div className="flex flex-1 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-charcoal-500">{label}</p>
          {loading ? (
            <p className="mt-2 flex items-center gap-2 text-sm text-charcoal-400">
              <Loader2 size={15} className="animate-spin" /> Loading…
            </p>
          ) : error ? (
            <p className="mt-2 text-sm text-charcoal-500">{error}</p>
          ) : (
            <p className="mt-1.5 line-clamp-2 break-words text-lg font-semibold leading-snug sm:text-xl tracking-tight text-charcoal-900" title={value}>
              {value}
            </p>
          )}
        </div>
        <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br sm:flex from-forest-700 to-forest-900 text-white shadow-md shadow-forest-900/20">
          <Icon size={19} strokeWidth={1.75} />
        </span>
      </div>
      <div className="mt-4 border-t border-line pt-3 text-xs text-charcoal-500">
        {error ? (
          <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 font-medium text-forest-700 hover:underline">
            <RotateCw size={13} /> Try again
          </button>
        ) : (
          note || "\u00a0"
        )}
      </div>
    </div>
  );
}

/* ---------- Measurements ---------- */

function MeasurementsCard({ geometry }) {
  const area = geometry.areaSqm;
  const rows = [
    ["Bigha-Kattha-Dhur", formatUnitsDashed(toTeraiUnits(area))],
    ["Square metres", formatArea(area)],
    ["Square feet", formatSqft(area)],
    ["Centre point", <span key="centre" className="font-mono text-xs">{formatLatLng(geometry.centroid, 5)}</span>],
  ];
  return (
    <Card className="flex flex-col lg:col-span-2">
      <SectionHeader icon={Ruler} title="Measurements" description="Calculated from the corners you marked." />
      <div className="flex-1 px-5 pb-5 pt-5 sm:px-6">
        <div className="grid grid-cols-4 gap-2">
          {toHillUnits(area).map((p) => (
            <div key={p.label} className="rounded-xl bg-paper px-2 py-3 text-center ring-1 ring-inset ring-line">
              <p className="text-xl font-semibold tabular-nums text-charcoal-900">{p.value}</p>
              <p className="text-[11px] uppercase tracking-wide text-charcoal-500">{p.label}</p>
            </div>
          ))}
        </div>

        <dl className="mt-4 divide-y divide-line">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-sm text-charcoal-500">{label}</dt>
              <dd className="text-right text-sm font-medium text-charcoal-900">{value}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-4 text-xs font-medium uppercase tracking-[0.12em] text-charcoal-400">Side lengths</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {geometry.sides.map((len, i) => (
            <li key={i} className="rounded-lg bg-paper px-2.5 py-1.5 text-xs ring-1 ring-inset ring-line">
              <span className="text-charcoal-500">
                {i + 1}→{((i + 1) % geometry.sides.length) + 1}
              </span>{" "}
              <span className="font-semibold tabular-nums text-charcoal-900">{formatLength(len)}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

/* ---------- Tabs ---------- */

const TAB_ICONS = {
  overview: LayoutGrid,
};

const TAB_PANELS = {
};

function TabBar({ active, onSelect }) {
  return (
    <nav aria-label="Plot report sections" className="-mx-1 overflow-x-auto px-1 pb-1">
      <ul className="flex w-max min-w-full gap-1 rounded-xl border border-line bg-white p-1 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
        {PLOT_TABS.map((t, i) => {
          const Icon = TAB_ICONS[t.id];
          const current = t.id === active;
          const startsGroup = t.group && PLOT_TABS[i - 1]?.group !== t.group;
          return (
            <li key={t.id} className={`flex flex-1 items-center ${startsGroup ? "gap-1" : ""}`}>
              {startsGroup && <span className="h-6 w-px self-center bg-line" aria-hidden="true" />}
              <button
                type="button"
                onClick={() => onSelect(t.id)}
                aria-current={current ? "page" : undefined}
                className={`flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  current ? "bg-forest-800 text-white shadow-sm" : "text-charcoal-700 hover:bg-paper hover:text-charcoal-900"
                }`}
              >
                <Icon size={16} strokeWidth={1.9} /> {t.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/* ---------- Page ---------- */

export default function PlotReport({ plot }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = tabById(params.get("tab"));
  const selectTab = (id) =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      if (id === "overview") next.delete("tab");
      else next.set("tab", id);
      return next;
    });
  const { locationError, retry: retryLocation } = usePlotDetails(plot);
  const { errors, retry } = usePlotAnalysis(plot, tab.sections);
  const { geometry, location } = plot;
  const analysis = plot.analysis || {};
  const elevation = analysis.elevation?.data;
  // Props every section card needs: its stored result, its error and a retry.
  // An old-shape saved result counts as "not loaded yet" (it is being run again), so a card never draws stale data.
  const section = (id) => ({ result: isCurrentResult(id, analysis[id]) ? analysis[id] : undefined, error: errors[id], onRetry: () => retry(id) });

  // Results saved by an older version of a check have a different shape: run them again.
  //   nearby: before the hospitals/schools/Ring Road rewrite (2026-12-26) there was no `ring_road`.
  const staleRiver = Boolean(analysis.river) && !isCurrentResult("river", analysis.river);
  const staleNearby = Boolean(analysis.nearby) && !isCurrentResult("nearby", analysis.nearby);
  useEffect(() => {
    if (staleRiver) retry("river", { refresh: true });
  }, [staleRiver, retry]);
  useEffect(() => {
    if (staleNearby) retry("nearby", { refresh: true });
  }, [staleNearby, retry]);

  const done = tab.sections.filter((id) => isCurrentResult(id, analysis[id])).length;
  const failed = tab.sections.filter((id) => !isCurrentResult(id, analysis[id]) && errors[id]).length;
  const Panel = TAB_PANELS[tab.id];

  const deletePlot = () => {
    removePlot(plot.id);
    navigate("/analyses");
  };

  return (
    <section aria-labelledby="plot-title" className="space-y-6">
      <PlotHeader plot={plot} progress={{ done, failed, total: tab.sections.length }} onDelete={deletePlot} />

      {PLOT_TABS.length > 1 && <TabBar active={tab.id} onSelect={selectTab} />}

      {Panel ? (
        <Panel analysis={analysis} section={section} plot={plot} />
      ) : (
        <>
          {/* Key figures */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard
              icon={MapPin}
              label="Location"
              loading={!location && !locationError}
              error={locationError}
              onRetry={retryLocation}
              value={location?.municipality || location?.locality || "Not named on map"}
              note={location && ([location.ward, location.district && `${location.district} District`].filter(Boolean).join(" · ") || "Kathmandu Valley")}
            />
            <StatCard
              icon={Mountain}
              label="Elevation"
              loading={!elevation && !errors.elevation}
              error={errors.elevation && "Couldn’t be loaded."}
              onRetry={() => retry("elevation")}
              value={elevation && `${formatNumber(elevation.mean_m)} m`}
              note={
                elevation &&
                (elevation.max_m - elevation.min_m >= 1
                  ? `Above sea level · ${elevation.min_m}–${elevation.max_m} m across`
                  : "Above sea level · nearly flat")
              }
            />
            <StatCard icon={Ruler} label="Boundary length" value={formatLength(geometry.perimeterM)} note={`${geometry.cornerCount} sides`} />
            <StatCard
              icon={Square}
              label="Area"
              value={formatUnitsShort(toHillUnits(geometry.areaSqm))}
              note={`${formatArea(geometry.areaSqm)} · ${formatSqft(geometry.areaSqm)}`}
            />
          </div>

          {/* Map + measurements */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <Card className="overflow-hidden lg:col-span-3">
              <div className="h-[340px] sm:h-[440px] lg:h-full lg:min-h-[440px]">
                <Suspense fallback={mapFallback}>
                  <PlotPreviewMap points={plot.points} />
                </Suspense>
              </div>
            </Card>
            <MeasurementsCard geometry={geometry} />
          </div>

          {/* Hidden-river check */}
          <SectionCard
            icon={Waves}
            title="River"
            description="Does the river run through this land, and is it visible or buried? Drag the handle to compare the river map with today’s satellite view."
            loadingText="Checking the river line…"
            {...section("river")}
          >
            {(d) => (
              <div>
                <RiverAnswer status={d.status} />
                <div className="h-[340px] overflow-hidden rounded-xl border border-line sm:h-[460px]">
                  <Suspense fallback={mapFallback}>
                    <RiverCompare points={plot.points} river={d.river} focus={d.focus} />
                  </Suspense>
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-charcoal-500">
                  <li className="flex items-center gap-2">
                    <svg width="28" height="6" aria-hidden="true"><line x1="2" y1="3" x2="26" y2="3" stroke="#2f7fd1" strokeWidth="5" strokeLinecap="round" /></svg>
                    Open river
                  </li>
                  <li className="flex items-center gap-2">
                    <svg width="28" height="6" aria-hidden="true"><line x1="2" y1="3" x2="26" y2="3" stroke="#2f7fd1" strokeWidth="4" strokeLinecap="round" strokeDasharray="1 8" /></svg>
                    Covered river (hidden below ground)
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-3 w-4 rounded-sm border-2 border-white bg-charcoal-400/40 ring-1 ring-charcoal-700/50" aria-hidden="true" />
                    Your land
                  </li>
                </ul>
              </div>
            )}
          </SectionCard>

          <SectionCard
            icon={History}
            title="Then and now"
            description="Detailed pictures of this land from two dates. Drag the handle to compare."
            loadingText="Finding dated pictures…"
            {...section("high_res")}
          >
            {(d) =>
              d.versions.length >= 2 ? (
                <Suspense fallback={<div className="h-[340px] sm:h-[460px]">{mapFallback}</div>}>
                  <HighResCompare points={plot.points} versions={d.versions} />
                </Suspense>
              ) : (
                <p className="text-sm text-charcoal-500">Not enough dated detailed pictures of this land to compare.</p>
              )
            }
          </SectionCard>

          <NearbyCard {...section("nearby")} />

        </>
      )}

      <SourcesList analysis={analysis} sections={tab.sections} />
      <p className="flex items-center gap-1.5 px-1 text-xs text-charcoal-400">
        <LandPlot size={13} /> Area and lengths depend on how accurately the corners were placed. This is not a legal survey.
      </p>
    </section>
  );
}
