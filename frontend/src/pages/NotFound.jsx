import { Compass } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import { useT } from "@/i18n/language";

export default function NotFound() {
  const { t } = useT();
  return (
    <DashboardLayout title={t("page.notFound")}>
      <Card>
        <EmptyState
          icon={Compass}
          title={t("notFound.title")}
          description={t("notFound.text")}
          className="py-20"
          action={<Button href="/dashboard">{t("notFound.action")}</Button>}
        />
      </Card>
    </DashboardLayout>
  );
}
