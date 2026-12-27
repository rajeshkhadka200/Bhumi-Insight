import { lazy, Suspense, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { usePlots } from "@/hooks/usePlots";
import { useCompletePlot } from "@/hooks/useCompletePlot";
import { useT } from "@/i18n/language";

// Leaflet is heavy; load it in its own chunk.
const InteractiveMap = lazy(() => import("@/components/map/InteractiveMap"));

function MapLoading() {
  const { t } = useT();
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#e8e8ec] text-sm text-charcoal-500">
      {t("map.loading")}
    </div>
  );
}

/** First page: a full-screen map of Kathmandu Valley for selecting land. */
export default function MapPage() {
  const [params] = useSearchParams();
  const plots = usePlots();
  const completePlot = useCompletePlot();
  const startDrawing = params.get("draw") === "1";
  const { t } = useT();
  const pageTitle = t("page.mapTitle");

  useEffect(() => {
    document.title = `BHUMI-insights · ${pageTitle}`;
  }, [pageTitle]);

  return (
    <main className="h-dvh w-full overflow-hidden">
      <Suspense fallback={<MapLoading />}>
        <InteractiveMap key={startDrawing ? "draw" : "browse"} startDrawing={startDrawing} onProcess={completePlot} plotCount={plots.length} />
      </Suspense>
    </main>
  );
}
