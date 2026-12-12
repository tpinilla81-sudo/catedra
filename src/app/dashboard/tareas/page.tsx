import { requireTenantContext } from "@/lib/session";
import { AppShell } from "@/components/dashboard/app-shell";
import { TareasFactoryView } from "@/components/library/tareas-factory-view";

export const dynamic = "force-dynamic";

export default async function TareasPage() {
  const { db, user } = await requireTenantContext();

  const subprinciples = await db.subPrinciple.findMany({
    orderBy: { name: "asc" },
  });

  const data = {
    subprinciples,
    tasks: [],
  } as unknown as Parameters<typeof TareasFactoryView>[0]["data"];

  return (
    <AppShell active="tareas" userName={user.name} role={user.role}>
      <TareasFactoryView data={data} role={user.role} />
    </AppShell>
  );
}
