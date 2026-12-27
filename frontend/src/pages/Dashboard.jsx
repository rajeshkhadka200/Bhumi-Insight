import { useSearchParams } from "react-router-dom";
import { SearchX } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import WelcomeSection from "@/components/dashboard/WelcomeSection";
import PlotReport from "@/components/dashboard/PlotReport";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import { usePlots } from "@/hooks/usePlots";
import { useT } from "@/i18n/language";

export default function Dashboard() {
  const [params] = useSearchParams();
  const plots = usePlots();
  const { t } = useT();
  const plotId = params.get("plot");
  // With no plot in the address, show the latest analysis (plots are stored newest first).
  const plot = plotId ? plots.find((p) => p.id === plotId) : plots[0];

  return (
    <DashboardLayout title={t("nav.dashboard")}>
      <div className="space-y-6">
        {plot ? (
          <PlotReport key={plot.id} plot={plot} />
        ) : plotId ? (
          <Card>
            <EmptyState
              icon={SearchX}
              title={t("missingPlot.title")}
              description={t("missingPlot.text")}
              action={<Button href="/dashboard" variant="secondary">{t("missingPlot.action")}</Button>}
            />
          </Card>
        ) : (
          <WelcomeSection />
        )}
      </div>
    </DashboardLayout>
  );
}
