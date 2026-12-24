import { lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import { Ruler, Mountain, MapPin, Square, PenLine, Trash2, X, Loader2, RotateCw } from "lucide-react";
import Card, { CardHeader } from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { usePlotDetails } from "@/hooks/usePlotDetails";
import { usePlotAnalysis } from "@/hooks/usePlotAnalysis";
import { removePlot } from "@/utils/plotStorage";
import FindingsSummary from "./analysis/FindingsSummary";
import SectionCard from "./analysis/SectionCard";
import SurroundingsCard from "./analysis/SurroundingsCard";
import WaterHistoryCard from "./analysis/WaterHistoryCard";
import TerrainCard from "./analysis/TerrainCard";
import LandCoverChart from "./analysis/LandCoverChart";
import SatelliteTimeline from "./analysis/SatelliteTimeline";
import NotYetAvailable from "./analysis/NotYetAvailable";
import SourcesList from "./analysis/SourcesList";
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

const mapFallback = <div className="flex h-full items-center justify-center bg-[#e9e6de] text-sm text-charcoal-500">Loading map…</div>;

function StatCard({ icon: Icon, label, value, note, loading, error, onRetry }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
      <div className="flex items-center gap-2 text-sm text-charcoal-500">
        <Icon size={16} strokeWidth={1.75} className="text-forest-600" /> {label}
      </div>
      {loading ? (
        <div className="mt-2 flex items-center gap-2 text-sm text-charcoal-400">
          <Loader2 size={15} className="animate-spin" /> Loading…
        </div>
      ) : error ? (
        <div className="mt-2 text-sm text-charcoal-500">
          {error}{" "}
          <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 font-medium text-forest-700 hover:underline">
            <RotateCw size={13} /> Retry
          </button>
        </div>
      ) : (
        <>
          <p className="mt-1.5 text-xl font-semibold tracking-tight text-charcoal-900">{value}</p>
          {note && <p className="mt-1 text-xs text-charcoal-500">{note}</p>}
        </>
      )}
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-sm text-charcoal-500">{label}</dt>
      <dd className="text-right text-sm font-medium text-charcoal-900">{children}</dd>
    </div>
  );
}

function plotTitle(plot) {
  const loc = plot.location;
  const place = [loc?.locality || loc?.road, loc?.municipality].filter(Boolean).join(", ");
  return place ? `Plot in ${place}` : "Your plot";
}

export default function PlotReport({ plot }) {
  const navigate = useNavigate();
  const { locationError, retry: retryLocation } = usePlotDetails(plot);
  const { errors, retry } = usePlotAnalysis(plot);
  const { geometry, location } = plot;
  const analysis = plot.analysis || {};
  const terrain = analysis.terrain?.data;
  // Props every section card needs: its stored result, its error and a retry.
  const section = (id) => ({ result: analysis[id], error: errors[id], onRetry: () => retry(id) });
  const area = geometry.areaSqm;
  const hill = toHillUnits(area);
  const terai = toTeraiUnits(area);

  const deletePlot = () => {
    removePlot(plot.id);
    navigate("/dashboard");
  };

  return (
    <section aria-labelledby="plot-title" className="space-y-5">
      {/* Title */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-forest-600">Plot details</p>
          <h2 id="plot-title" className="mt-1 truncate text-2xl font-semibold tracking-tight text-charcoal-900">
            {plotTitle(plot)}
          </h2>
          <p className="mt-1 text-sm text-charcoal-500">
            Selected {formatDate(plot.createdAt)} · {geometry.cornerCount} corners
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button href="/?draw=1" variant="secondary" size="sm">
            <PenLine size={15} /> Select another
          </Button>
          <Button variant="danger" size="sm" onClick={deletePlot}>
            <Trash2 size={15} /> Delete
          </Button>
          <Button href="/dashboard" variant="ghost" size="sm" aria-label="Close plot details">
            <X size={15} /> Close
          </Button>
        </div>
      </div>

      {/* Key figures */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Square} label="Area" value={formatUnitsShort(hill)} note={`${formatArea(area)} · ${formatSqft(area)}`} />
        <StatCard icon={Ruler} label="Boundary length" value={formatLength(geometry.perimeterM)} note={`${geometry.cornerCount} sides`} />
        <StatCard
          icon={Mountain}
          label="Elevation"
          loading={!terrain && !errors.terrain}
          error={errors.terrain && "Elevation couldn’t be loaded."}
          onRetry={() => retry("terrain")}
          value={terrain && `${formatNumber(terrain.elevation_mean_m)} m`}
          note={terrain && `Above sea level · ${terrain.slope_label.toLowerCase()}`}
        />
        <StatCard
          icon={MapPin}
          label="Location"
          loading={!location && !locationError}
          error={locationError}
          onRetry={retryLocation}
          value={location?.municipality || location?.locality || "Not named on map"}
          note={location && [location.ward, location.district && `${location.district} District`].filter(Boolean).join(" · ")}
        />
      </div>

      <FindingsSummary analysis={analysis} errors={errors} />

      {/* Map + measurements */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <Card className="overflow-hidden lg:col-span-3">
          <div className="h-[340px] sm:h-[460px]">
            <Suspense fallback={mapFallback}>
              <PlotPreviewMap points={plot.points} />
            </Suspense>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Measurements" description="Calculated from the corners you marked." />
          <dl className="divide-y divide-line px-5 pt-2">
            <Row label="Ropani-Aana-Paisa-Daam">{formatUnitsDashed(hill)}</Row>
            <Row label="Bigha-Kattha-Dhur">{formatUnitsDashed(terai)}</Row>
            <Row label="Square metres">{formatArea(area)}</Row>
            <Row label="Square feet">{formatSqft(area).replace(" sq ft", "")}</Row>
            <Row label="Centre point">
              <span className="font-mono text-xs">{formatLatLng(geometry.centroid, 5)}</span>
            </Row>
            {location?.label && (
              <Row label="Nearest address">
                <span className="line-clamp-2 font-normal text-charcoal-700">{location.label}</span>
              </Row>
            )}
          </dl>
          <h3 className="px-5 pt-4 text-xs font-medium uppercase tracking-[0.12em] text-charcoal-400">Side lengths</h3>
          <ol className="grid grid-cols-2 gap-x-6 px-5 pb-4 pt-1">
            {geometry.sides.map((len, i) => (
              <li key={i} className="flex justify-between border-b border-line py-2 text-sm">
                <span className="text-charcoal-500">
                  {i + 1} → {((i + 1) % geometry.sides.length) + 1}
                </span>
                <span className="font-medium text-charcoal-900">{formatLength(len)}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      {/* Then and now */}
      <SectionCard
        title="Then and now"
        description="Detailed pictures of this land from different years. Drag the handle to compare."
        loadingText="Finding dated pictures…"
        {...section("high_res")}
      >
        {(d) =>
          d.versions.length >= 2 ? (
            <Suspense fallback={<div className="h-[340px] sm:h-[420px]">{mapFallback}</div>}>
              <HighResCompare points={plot.points} versions={d.versions} />
            </Suspense>
          ) : (
            <p className="text-sm text-charcoal-500">Not enough dated detailed pictures of this land to compare.</p>
          )
        }
      </SectionCard>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <SurroundingsCard {...section("surroundings")} />
        <div className="grid gap-5">
          <WaterHistoryCard {...section("water")} />
          <TerrainCard {...section("terrain")} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <LandCoverChart className="lg:col-span-2" {...section("land_cover")} />
        <SectionCard
          className="lg:col-span-3"
          title="Satellite pictures since 1989"
          description="The same area every five years or so, from Landsat and Sentinel-2."
          loadingText="Preparing pictures… this can take 15 seconds."
          {...section("timeline")}
        >
          {(d) => <SatelliteTimeline data={d} onReload={() => retry("timeline", { refresh: true })} />}
        </SectionCard>
      </div>

      <NotYetAvailable />
      <SourcesList analysis={analysis} />
    </section>
  );
}
