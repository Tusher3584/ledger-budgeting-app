import { AppShell } from "@/components/AppShell";
import { MonthDetailView } from "@/components/MonthDetailView";

interface MonthPageProps {
  params: Promise<{ id: string }>;
}

export default async function MonthPage({ params }: MonthPageProps) {
  const { id } = await params;

  return (
    <AppShell>
      <MonthDetailView monthId={id} />
    </AppShell>
  );
}
