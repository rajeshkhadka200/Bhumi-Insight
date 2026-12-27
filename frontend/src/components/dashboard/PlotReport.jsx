import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Ruler, Mountain, MapPin, Square, PenLine, Trash2, X, Loader2, RotateCw, CheckCircle2, AlertCircle,
  LayoutGrid, Waves, MapPinned, Construction, Hospital, GraduationCap, CircleDot, ChevronRight, Droplets, EyeOff, Eye, ShieldCheck,
} from "lucide-react";
import { usePlotDetails } from "@/hooks/usePlotDetails";
import { usePlotAnalysis } from "@/hooks/usePlotAnalysis";
import { PLOT_TABS, tabById, isCurrentResult, staleSections } from "@/content/analysisSections";
import { removePlot } from "@/utils/plotStorage";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/shadcn/button";
import { Badge } from "@/components/ui/shadcn/badge";
import { Card } from "@/components/ui/shadcn/card";
import AppCard from "@/components/ui/Card";
import { Progress as Bar } from "@/components/ui/shadcn/progress";
import { Separator } from "@/components/ui/shadcn/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/shadcn/tooltip";
import SectionCard from "./analysis/SectionCard";
import NearbyCard from "./analysis/NearbyCard";
import DevelopmentCard from "./analysis/DevelopmentCard";
import SourcesList from "./analysis/SourcesList";
import { placeName } from "./analysis/nearbyPins";
import { shortAddress } from "@/utils/geocoding";
import ExportButton from "./ExportButton";
import { buttonClasses } from "@/components/ui/buttonClasses";
import { useT } from "@/i18n/language";
import {
  formatArea,
  formatSqft,
  formatLength,
  formatLatLng,
  formatDigits,
  formatMetres,
  formatUnitsShort,
  formatUnitsDashed,
  toHillUnits,
  toTeraiUnits,
} from "@/utils/format";

const PlotPreviewMap = lazy(() => import("./PlotPreviewMap"));
const RiverCompare = lazy(() => import("./analysis/RiverCompare"));

// River answer: buried (dotted on Mapcarta, no line on OSM), visible (solid on both) or none.
// Colours are semantic: red = a concern, blue = water you can see, green = nothing found.
const RIVER_ANSWERS = {
  buried: { word: "river.yes", text: "river.buried", icon: EyeOff, fg: "text-red-700", dot: "bg-red-600", tint: "bg-red-50/70", tile: "bg-red-100 text-red-700", ring: "ring-red-200" },
  visible: { word: "river.yes", text: "river.visible", icon: Eye, fg: "text-sky-700", dot: "bg-sky-600", tint: "bg-sky-50/70", tile: "bg-sky-100 text-sky-700", ring: "ring-sky-200" },
  none: { word: "river.no", text: null, icon: ShieldCheck, fg: "text-emerald-700", dot: "bg-emerald-600", tint: "bg-emerald-50/70", tile: "bg-emerald-100 text-emerald-700", ring: "ring-emerald-200" },
};

function RiverAnswer({ status }) {
  const { t } = useT();
  const a = RIVER_ANSWERS[status];
  if (!a) return null; // old saved result; it is being run again
  const word = t(a.word);
  const text = a.text && t(a.text);
  const label = text ? `${word}, ${text}` : word;
  const Icon = a.icon;
  return (
    <div role="status" aria-label={t("river.answerLabel", { label })} className="flex items-start gap-4">
      <span className={cn("flex size-14 shrink-0 items-center justify-center rounded-2xl ring-1", a.tile, a.ring)} aria-hidden="true">
        <Icon size={26} strokeWidth={1.9} />
      </span>
      <div className="min-w-0">
        <p className={cn("text-5xl font-bold leading-none tracking-tight sm:text-6xl", a.fg)}>{word}</p>
        {text && <p className="mt-3 text-base font-medium leading-snug text-foreground">{text}</p>}
      </div>
    </div>
  );
}

/** One measured river figure: metres, "on your land" or "not mapped". */
function RiverStat({ label, value, emphasis }) {
  return (
    <div className="rounded-lg border bg-background/80 p-3.5 backdrop-blur-sm">
      <p className="text-xs leading-snug text-muted-foreground">{label}</p>
      <p className={cn("mt-1.5 text-xl font-semibold tabular-nums tracking-tight", emphasis ? "text-foreground" : "text-foreground/80")}>{value}</p>
    </div>
  );
}

function RiverFigures({ d }) {
  const { t } = useT();
  const dist = (m) => (m == null ? t("river.notMapped") : m === 0 ? t("river.onLand") : formatMetres(m));
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <RiverStat label={t("river.statUnder")} value={formatMetres(d.under_land_m || 0)} emphasis={d.under_land_m > 0} />
      <RiverStat label={t("river.statOpen")} value={formatMetres(d.open_on_land_m || 0)} emphasis={d.open_on_land_m > 0} />
      <RiverStat label={t("river.statHidden")} value={dist(d.hidden_distance_m)} emphasis />
      <RiverStat label={t("river.statOpenDist")} value={dist(d.open_distance_m)} emphasis />
    </div>
  );
}

const RIVER_LEGEND = [
  { key: "river.open", line: { strokeWidth: 5 } },
  { key: "river.covered", line: { strokeWidth: 4, strokeDasharray: "1 8" } },
];

function RiverLegend({ className = "" }) {
  const { t } = useT();
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground", className)}>
      {RIVER_LEGEND.map(({ key, line }) => (
        <li key={key} className="flex items-center gap-2">
          <svg width="26" height="6" aria-hidden="true">
            <line x1="2" y1="3" x2="24" y2="3" stroke="#2f7fd1" strokeLinecap="round" {...line} />
          </svg>
          {t(key)}
        </li>
      ))}
      <li className="flex items-center gap-2">
        <span className="h-3 w-5 rounded-sm border-2 border-white bg-neutral-900/30 ring-1 ring-neutral-900/60" aria-hidden="true" />
        {t("map.yourLand")}
      </li>
    </ul>
  );
}

function MapFallback() {
  const { t } = useT();
  return <div className="flex h-full items-center justify-center bg-muted text-sm text-muted-foreground">{t("map.loading")}</div>;
}
const mapFallback = <MapFallback />;

function plotTitle(plot, t) {
  const loc = plot.location;
  const place = loc?.locality || loc?.road || loc?.municipality;
  return place ? t("report.title", { place }) : t("report.titleFallback");
}

/* ---------- Title row ---------- */

// The one primary action: a raised, softly lit black button.
const PREMIUM_PRIMARY =
  "h-10 rounded-lg px-4 bg-gradient-to-b from-[#33715b] to-[#285a48] shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_1px_2px_rgb(9_20_19/0.25),0_4px_12px_-4px_rgb(40_90_72/0.45)] ring-1 ring-[#1f4a3b] hover:from-[#3a7d65] hover:to-[#2e6652] active:translate-y-px disabled:cursor-wait disabled:opacity-90";

function Progress({ done, failed, total }) {
  const { t } = useT();
  if (done === total)
    return (
      <Badge variant="outline" className="gap-1.5 font-normal text-muted-foreground">
        <CheckCircle2 className="text-emerald-600" /> {t("report.allDone")}
      </Badge>
    );
  if (done + failed === total)
    return (
      <Badge variant="outline" className="gap-1.5 font-normal text-muted-foreground">
        <AlertCircle className="text-amber-600" /> {t("report.someFailed", { n: formatDigits(failed), count: failed })}
      </Badge>
    );
  return (
    <Badge variant="outline" className="gap-1.5 font-normal text-muted-foreground" role="status">
      <Loader2 className="animate-spin" /> {t("report.checking", { i: formatDigits(done + failed + 1), total: formatDigits(total) })}
    </Badge>
  );
}

function PlotHeader({ plot, progress, onDelete }) {
  const { t } = useT();
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-medium text-brand-600">{t("report.eyebrow")}</p>
        <h2 id="plot-title" className="mt-1 truncate text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {plotTitle(plot, t)}
        </h2>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          {plot.location?.label && (
            <span className="flex min-w-0 items-center gap-1.5" title={plot.location.label}>
              <MapPin size={14} className="shrink-0" />
              <span className="line-clamp-1">{shortAddress(plot.location)}</span>
            </span>
          )}
          <Progress {...progress} />
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <ExportButton plot={plot} className={buttonClasses({ variant: "primary", className: PREMIUM_PRIMARY })} />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" asChild className="size-10 rounded-lg px-0 shadow-xs sm:w-auto sm:px-4">
              <Link to="/?draw=1" aria-label={t("report.selectAnother")}>
                <PenLine /> <span className="hidden sm:inline">{t("report.selectAnother")}</span>
              </Link>
            </Button>
          </TooltipTrigger>
          <TooltipContent className="sm:hidden">{t("report.selectAnother")}</TooltipContent>
        </Tooltip>
        <div className="flex h-10 items-center rounded-lg border bg-background p-1 shadow-xs">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={onDelete}
                aria-label={t("report.delete")}
                className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("report.delete")}</TooltipContent>
          </Tooltip>
          <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-5" />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" asChild className="text-muted-foreground hover:text-foreground">
                <Link to="/analyses" aria-label={t("report.closeLabel")}>
                  <X />
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("report.close")}</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}

/* ---------- Key figures: four shadcn stat cards ---------- */

function Metric({ icon: Icon, label, value, note, loading, error, onRetry }) {
  const { t } = useT();
  return (
    <Card className="gap-0 py-0 shadow-xs">
      <div className="flex min-w-0 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{label}</p>
          <Icon size={16} strokeWidth={1.9} className="shrink-0 text-brand-600" aria-hidden="true" />
        </div>
        {loading ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={15} className="animate-spin" /> {t("state.loading")}
          </p>
        ) : error ? (
          <div className="mt-3">
            <p className="text-sm text-muted-foreground">{t(error)}</p>
            <Button variant="link" size="sm" onClick={onRetry} className="h-auto px-0 py-1">
              <RotateCw /> {t("state.retry")}
            </Button>
          </div>
        ) : (
          <>
            <p className="mt-2 line-clamp-2 break-words text-2xl font-semibold leading-tight tracking-tight tabular-nums text-foreground" title={value}>
              {value}
            </p>
            {note && <p className="mt-1.5 text-xs text-muted-foreground">{note}</p>}
          </>
        )}
      </div>
    </Card>
  );
}

/* ---------- In-page section bar (shadcn tabs style) ---------- */

function SectionNav({ items }) {
  const { t } = useT();
  const [active, setActive] = useState(items[0]?.id);
  const ids = items.map((i) => i.id).join(",");

  useEffect(() => {
    const els = ids.split(",").map((id) => document.getElementById(id)).filter(Boolean);
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-120px 0px -55% 0px" },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [ids]);

  return (
    <nav aria-label={t("report.sections")} className="z-20 -mx-4 bg-paper/85 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6 md:sticky md:top-14 lg:-mx-8 lg:px-8">
      <ul className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-[3px] text-muted-foreground">
        {items.map(({ id, label }) => (
          <li key={id} className="shrink-0">
            <a
              href={`#${id}`}
              aria-current={active === id ? "location" : undefined}
              onClick={() => setActive(id)}
              className={cn(
                "inline-flex h-8 items-center rounded-md px-3 text-sm font-medium whitespace-nowrap transition-all",
                active === id ? "bg-background text-brand-700 shadow-sm" : "hover:text-foreground",
              )}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* ---------- At a glance: each finding in one line, linked to its section ---------- */

function GlanceRow({ icon: Icon, label, href, state, children }) {
  const { t } = useT();
  return (
    <li>
      <a href={href} className="group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted/70">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-brand-100 bg-brand-50 text-brand-700 transition-colors group-hover:border-brand-200 group-hover:bg-brand-100">
          <Icon size={15} strokeWidth={1.9} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-muted-foreground">{label}</span>
          {state === "loading" ? (
            <span className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Loader2 size={13} className="animate-spin" /> {t("state.checking")}
            </span>
          ) : state === "error" ? (
            <span className="mt-0.5 block text-sm text-muted-foreground">{t("state.loadFailed")}</span>
          ) : (
            <span className="mt-0.5 block text-sm font-medium leading-snug text-foreground">{children}</span>
          )}
        </span>
        <ChevronRight size={15} className="shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5" />
      </a>
    </li>
  );
}

function AtAGlance({ river, nearby, development, errors }) {
  const { t } = useT();
  const state = (id, data) => (data ? "ready" : errors[id] ? "error" : "loading");
  const answer = river && RIVER_ANSWERS[river.status];
  const ring = nearby?.ring_road;
  const nearest = (list) => (list?.length ? `${placeName(list[0], t)} · ${list[0].distance_m === 0 ? t("nearby.onYourLandLower") : formatMetres(list[0].distance_m)}` : t("nearby.none", { r: formatMetres(nearby.radius_m) }));
  return (
    <AppCard aria-labelledby="glance-title">
      <div className="px-5 pt-5 pb-2">
        <h3 id="glance-title" className="font-semibold leading-none tracking-tight">{t("report.atGlance")}</h3>
      </div>
      <div className="px-2 pb-2">
        <ul>
          <GlanceRow icon={Waves} label={t("river.title")} href="#river" state={answer ? "ready" : state("river", null)}>
            {answer && (
              <span className="flex items-start gap-2">
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", answer.dot)} aria-hidden="true" />
                <span>
                  <span className={cn("font-semibold", answer.fg)}>{t(answer.word)}</span>
                  {answer.text && <span className="font-normal text-muted-foreground"> · {t(answer.text)}</span>}
                </span>
              </span>
            )}
          </GlanceRow>
          <GlanceRow icon={CircleDot} label={t("nearby.ringRoad")} href="#nearby" state={state("nearby", ring)}>
            {ring &&
              (ring.distance_m === 0
                ? t("nearby.onRing")
                : `${t(ring.position === "inside" ? "nearby.inside" : "nearby.outside")} · ${formatMetres(ring.distance_m)}`)}
          </GlanceRow>
          <GlanceRow icon={Hospital} label={t("nearby.hospitals")} href="#nearby" state={state("nearby", nearby)}>
            {nearby && nearest(nearby.hospitals)}
          </GlanceRow>
          <GlanceRow icon={GraduationCap} label={t("nearby.schools")} href="#nearby" state={state("nearby", nearby)}>
            {nearby && nearest(nearby.schools)}
          </GlanceRow>
          <GlanceRow icon={Construction} label={t("dev.title")} href="#development" state={state("development", development)}>
            {development && t("report.devWithin", { n: formatDigits(development.projects.length), r: formatMetres(development.radius_m) })}
          </GlanceRow>
        </ul>
      </div>
    </AppCard>
  );
}

/* ---------- Measurements ---------- */

function MeasurementsCard({ geometry }) {
  const { t } = useT();
  const area = geometry.areaSqm;
  const longest = Math.max(...geometry.sides, 1);
  const rows = [
    [t("measure.bkd"), formatUnitsDashed(toTeraiUnits(area))],
    [t("measure.sqm"), formatArea(area)],
    [t("measure.sqft"), formatSqft(area)],
    [t("measure.centre"), <span key="centre" className="font-mono text-xs">{formatLatLng(geometry.centroid, 5)}</span>],
  ];
  return (
    <AppCard aria-labelledby="measure-title">
      <div className="px-5 pt-5">
        <h3 id="measure-title" className="flex items-center gap-2 font-semibold leading-none tracking-tight">
          <Ruler size={16} strokeWidth={1.9} className="text-brand-600" aria-hidden="true" /> {t("measure.title")}
        </h3>
        <p className="mt-1.5 text-sm text-muted-foreground">{t("measure.description")}</p>
      </div>
      <div className="px-5 pt-4 pb-5">
        <div className="grid grid-cols-4 overflow-hidden rounded-lg border">
          {toHillUnits(area).map((p, i) => (
            <div key={p.key} className={cn("bg-muted/40 px-1 py-2.5 text-center", i > 0 && "border-l")}>
              <p className="text-lg font-semibold tabular-nums text-foreground">{formatDigits(p.value)}</p>
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{p.label}</p>
            </div>
          ))}
        </div>

        <dl className="mt-3 divide-y">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 py-2">
              <dt className="text-[13px] text-muted-foreground">{label}</dt>
              <dd className="text-right text-[13px] font-medium tabular-nums text-foreground">{value}</dd>
            </div>
          ))}
        </dl>

        <Separator className="my-3" />
        <p className="text-xs font-medium text-muted-foreground">{t("measure.sides")}</p>
        <ul className="mt-2.5 space-y-2">
          {geometry.sides.map((len, i) => (
            <li key={i} className="grid grid-cols-[2.75rem_1fr_auto] items-center gap-3 text-xs">
              <span className="tabular-nums text-muted-foreground">
                {formatDigits(i + 1)}→{formatDigits(((i + 1) % geometry.sides.length) + 1)}
              </span>
              <Bar value={(len / longest) * 100} className="h-1.5 bg-muted" aria-hidden="true" />
              <span className="text-right font-semibold tabular-nums text-foreground">{formatLength(len)}</span>
            </li>
          ))}
        </ul>
      </div>
    </AppCard>
  );
}

/* ---------- Tabs (shown only when there is more than one) ---------- */

const TAB_ICONS = {
  overview: LayoutGrid,
};

const TAB_PANELS = {};

function TabBar({ active, onSelect }) {
  return (
    <nav aria-label="Plot report sections" className="-mx-1 overflow-x-auto px-1 pb-1">
      <ul className="flex w-max min-w-full gap-0.5 rounded-lg bg-muted p-[3px]">
        {PLOT_TABS.map((t) => {
          const Icon = TAB_ICONS[t.id];
          const current = t.id === active;
          return (
            <li key={t.id} className="flex flex-1">
              <button
                type="button"
                onClick={() => onSelect(t.id)}
                aria-current={current ? "page" : undefined}
                className={`flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  current ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {Icon && <Icon size={15} strokeWidth={1.9} />} {t.label}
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
  const { t } = useT();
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
  const data = (id) => (isCurrentResult(id, analysis[id]) ? analysis[id].data : undefined);

  // Results saved by an older version of a check have a different shape: run them again
  // (rules in content/analysisSections.js).
  const stale = staleSections(analysis, tab.sections).join(",");
  useEffect(() => {
    if (!stale) return;
    for (const id of stale.split(",")) retry(id, { refresh: true });
  }, [stale, retry]);

  const done = tab.sections.filter((id) => isCurrentResult(id, analysis[id])).length;
  const failed = tab.sections.filter((id) => !isCurrentResult(id, analysis[id]) && errors[id]).length;
  const Panel = TAB_PANELS[tab.id];

  const deletePlot = () => {
    removePlot(plot.id);
    navigate("/analyses");
  };

  const navItems = [
    { id: "overview", label: t("report.overview") },
    { id: "river", label: t("river.title") },
    { id: "nearby", label: t("nearby.title") },
    { id: "development", label: t("dev.title") },
    { id: "sources", label: t("sources.title") },
  ];

  return (
    <section aria-labelledby="plot-title" className="space-y-6">
      <PlotHeader plot={plot} progress={{ done, failed, total: tab.sections.length }} onDelete={deletePlot} />

      {/* Key figures */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          icon={MapPin}
          label={t("stat.location")}
          loading={!location && !locationError}
          error={locationError}
          onRetry={retryLocation}
          value={location?.municipality || location?.locality || t("stat.unnamedPlace")}
          note={location && ([location.ward, location.district && t("stat.district", { district: location.district })].filter(Boolean).join(" · ") || t("stat.valley"))}
        />
        <Metric
          icon={Mountain}
          label={t("stat.elevation")}
          loading={!elevation && !errors.elevation}
          error={errors.elevation && t("state.loadFailed")}
          onRetry={() => retry("elevation")}
          value={elevation && formatMetres(elevation.mean_m)}
          note={
            elevation &&
            (elevation.max_m - elevation.min_m >= 1
              ? t("stat.elevationRange", { min: formatDigits(elevation.min_m), max: formatMetres(elevation.max_m) })
              : t("stat.elevationFlat"))
          }
        />
        <Metric icon={Ruler} label={t("stat.boundary")} value={formatLength(geometry.perimeterM)} note={t("stat.sides", { n: formatDigits(geometry.cornerCount) })} />
        <Metric
          icon={Square}
          label={t("stat.area")}
          value={formatUnitsShort(toHillUnits(geometry.areaSqm))}
          note={`${formatArea(geometry.areaSqm)} · ${formatSqft(geometry.areaSqm)}`}
        />
      </div>

      {PLOT_TABS.length > 1 && <TabBar active={tab.id} onSelect={selectTab} />}

      {Panel ? (
        <Panel analysis={analysis} section={section} plot={plot} />
      ) : (
        <>
          <SectionNav items={navItems} />

          <div className="space-y-6">
            {/* Overview: the land itself, with every finding one click away */}
            <section id="overview" aria-label={t("report.overview")} className="scroll-target grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="gap-0 overflow-hidden py-0 lg:col-span-7 xl:col-span-8">
                <div className="h-[340px] sm:h-[440px] lg:h-full lg:min-h-[560px]">
                  <Suspense fallback={mapFallback}>
                    <PlotPreviewMap points={plot.points} />
                  </Suspense>
                </div>
              </Card>
              <div className="flex flex-col gap-6 lg:col-span-5 xl:col-span-4">
                <AtAGlance river={data("river")} nearby={data("nearby")} development={data("development")} errors={errors} />
                <MeasurementsCard geometry={geometry} />
              </div>
            </section>

            {/* River: the core check. The answer and its figures beside the map that proves it. */}
            <SectionCard
              id="river"
              icon={Droplets}
              title={t("river.title")}
              description={t("river.description")}
              loadingText={t("river.loading")}
              bodyClassName="p-0"
              className="ring-1 ring-black/[0.03]"
              {...section("river")}
            >
              {(d) => {
                const a = RIVER_ANSWERS[d.status];
                return (
                  <div className="grid grid-cols-1 lg:grid-cols-12">
                    <div className={cn("flex flex-col gap-6 border-b p-5 sm:p-6 lg:col-span-5 lg:border-r lg:border-b-0 xl:col-span-4", a?.tint)}>
                      <RiverAnswer status={d.status} />
                      <RiverFigures d={d} />
                      <RiverLegend className="border-t pt-4" />
                    </div>
                    <div className="relative h-[360px] sm:h-[460px] lg:col-span-7 lg:h-auto lg:min-h-[480px] xl:col-span-8">
                      <div className="absolute inset-0">
                        <Suspense fallback={mapFallback}>
                          <RiverCompare points={plot.points} river={d.river} focus={d.focus} />
                        </Suspense>
                      </div>
                    </div>
                  </div>
                );
              }}
            </SectionCard>

            <NearbyCard id="nearby" icon={MapPinned} points={plot.points} {...section("nearby")} />

            <DevelopmentCard id="development" {...section("development")} />

            <SourcesList analysis={analysis} sections={tab.sections} />
          </div>
        </>
      )}
    </section>
  );
}
