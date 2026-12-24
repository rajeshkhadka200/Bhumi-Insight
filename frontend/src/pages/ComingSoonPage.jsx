import DashboardLayout from "@/components/layout/DashboardLayout";
import ComingSoon from "@/components/ui/ComingSoon";

export default function ComingSoonPage({ title, icon, description }) {
  return (
    <DashboardLayout title={title}>
      <ComingSoon icon={icon} title={`${title} is coming soon`} description={description} />
    </DashboardLayout>
  );
}
