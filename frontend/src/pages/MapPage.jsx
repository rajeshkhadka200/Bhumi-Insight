import { lazy, Suspense, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { usePlots } from "@/hooks/usePlots";
import { useCompletePlot } from "@/hooks/useCompletePlot";

// Leaflet is heavy; load it in its own chunk.
const InteractiveMap = lazy(() => import("@/components/map/InteractiveMap"));

function MapLoading() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#dcdcd4] text-sm text-charcoal-500">
      Loading map…
    </div>
  );
}

/** First page: a full-screen map of Kathmandu Valley for selecting land. */
export default function MapPage() {
  const [params] = useSearchParams();
  const plots = usePlots();
  const completePlot = useCompletePlot();
  const startDrawing = params.get("draw") === "1";

  useEffect(() => {
    document.title = "BHUMI-insights · Select land in Kathmandu Valley";
  }, []);

  return (
    <main className="h-dvh w-full overflow-hidden">
      <Suspense fallback={<MapLoading />}>
        <InteractiveMap key={startDrawing ? "draw" : "browse"} startDrawing={startDrawing} onProcess={completePlot} plotCount={plots.length} />
      </Suspense>
    </main>
  );
}
