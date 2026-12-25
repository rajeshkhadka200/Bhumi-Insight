import DashboardLayout from "@/components/layout/DashboardLayout";
import RecentActivity from "@/components/dashboard/RecentActivity";
import { usePlots } from "@/hooks/usePlots";

/** Every plot the user has selected (saved in this browser), newest first. Formerly "Recent Activity" on the dashboard. */
export default function MyAnalyses() {
  const plots = usePlots();
  return (
    <DashboardLayout title="My Analyses">
      <RecentActivity
        plots={plots}
        selectedId={null}
        title="My Analyses"
        description={plots.length ? `${plots.length} plot${plots.length > 1 ? "s" : ""} you have selected, newest first. Saved in this browser.` : "Land you have selected, newest first."}
        limit={Infinity}
      />
    </DashboardLayout>
  );
}
