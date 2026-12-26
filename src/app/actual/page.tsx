import { AppShell } from "@/components/AppShell";
import { DashboardView } from "@/components/DashboardView";

export default function ActualDashboardPage() {
  return (
    <AppShell>
      <DashboardView kind="actual" />
    </AppShell>
  );
}
