// ============================================================================
// ESTADÍSTICAS /dashboard/estadisticas — LA RUTA DE SIEMPRE, CONTENIDO COMPARTIDO
// ----------------------------------------------------------------------------
// El contenido REAL vive en <EstadisticasView> (components/dashboard/
// estadisticas-view.tsx) — la MISMA vista que se abre DENTRO DE PARTIDOS con
// el botón verde «Estadísticas» de cada tarjeta (?tab=estadisticas), justo y
// exactamente igual a la que estaba fuera en el índice (míster 23-12-2026:
// «al pinchar se tiene que abrir la estadistica justo y exactamente igual al
// que esta fuera en el indice»). UN SOLO componente: imposible que se
// desdiferencien. Esta ruta sigue existiendo por URL y se ve exactamente
// como siempre — AppShell active="estadisticas", sin pestañas.
// ============================================================================
import { requireTenantContext } from "@/lib/session";
import { AppShell } from "@/components/dashboard/app-shell";
import { EstadisticasView } from "@/components/dashboard/estadisticas-view";

export const dynamic = "force-dynamic";

export default async function EstadisticasPage() {
  const { user } = await requireTenantContext();

  return (
    <AppShell active="estadisticas" userName={user.name} role={user.role}>
      <EstadisticasView />
    </AppShell>
  );
}
