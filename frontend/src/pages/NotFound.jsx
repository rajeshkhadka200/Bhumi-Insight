import { Compass } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";

export default function NotFound() {
  return (
    <DashboardLayout title="Page not found">
      <Card>
        <EmptyState
          icon={Compass}
          title="This page doesn’t exist."
          description="Check the address, or head back to the dashboard."
          className="py-20"
          action={<Button href="/dashboard">Go to dashboard</Button>}
        />
      </Card>
    </DashboardLayout>
  );
}
