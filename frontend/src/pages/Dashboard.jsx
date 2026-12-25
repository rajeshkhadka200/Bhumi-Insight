import { useSearchParams } from "react-router-dom";
import { SearchX } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import WelcomeSection from "@/components/dashboard/WelcomeSection";
import SummaryCards from "@/components/dashboard/SummaryCards";
import PlotReport from "@/components/dashboard/PlotReport";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import { usePlots } from "@/hooks/usePlots";

export default function Dashboard() {
  const [params] = useSearchParams();
  const plots = usePlots();
  const plotId = params.get("plot");
  const plot = plotId ? plots.find((p) => p.id === plotId) : null;

  return (
    <DashboardLayout title="Dashboard">
      <div className="space-y-6">
        {plot ? (
          <PlotReport key={plot.id} plot={plot} />
        ) : plotId ? (
          <Card>
            <EmptyState
              icon={SearchX}
              title="This plot isn’t available."
              description="It may have been deleted, or it was selected in a different browser."
              action={<Button href="/dashboard" variant="secondary">Back to dashboard</Button>}
            />
          </Card>
        ) : (
          <WelcomeSection />
        )}

        {/* The overview only appears when no plot is open, to keep the plot report focused. */}
        {!plot && (
          <>
            <SummaryCards plotCount={plots.length} />
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
