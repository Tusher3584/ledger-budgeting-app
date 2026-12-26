import { AppShell } from "@/components/AppShell";
import { MonthDetailView } from "@/components/MonthDetailView";

interface ActualMonthPageProps {
  params: Promise<{ id: string }>;
}

export default async function ActualMonthPage({
  params,
}: ActualMonthPageProps) {
  const { id } = await params;

  return (
    <AppShell>
      <MonthDetailView monthId={id} kind="actual" />
    </AppShell>
  );
}
