// Vista "Calendario" — /dashboard/calendario
import { HoyView } from "@/components/hoy/hoy-view";

export const dynamic = "force-dynamic";

interface CalendarioPageProps {
  searchParams?: Promise<{ week?: string; day?: string }>;
}

export default async function CalendarioPage({ searchParams }: CalendarioPageProps) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  return (
    <HoyView
      selectedWeekParam={resolvedParams?.week}
      selectedDayParam={resolvedParams?.day}
    />
  );
}
