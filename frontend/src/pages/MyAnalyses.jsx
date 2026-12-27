import DashboardLayout from "@/components/layout/DashboardLayout";
import RecentActivity from "@/components/dashboard/RecentActivity";
import { usePlots } from "@/hooks/usePlots";
import { useT } from "@/i18n/language";
import { formatNumber } from "@/utils/format";

/** Every plot the user has selected (saved in this browser), newest first. Formerly "Recent Activity" on the dashboard. */
export default function MyAnalyses() {
  const plots = usePlots();
  const { t } = useT();
  return (
    <DashboardLayout title={t("nav.analyses")}>
      <RecentActivity
        plots={plots}
        selectedId={null}
        title={t("nav.analyses")}
        description={plots.length ? t("analyses.description", { n: formatNumber(plots.length), count: plots.length }) : t("analyses.descriptionEmpty")}
        limit={Infinity}
      />
    </DashboardLayout>
  );
}
