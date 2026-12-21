// ============================================================================
// LAYOUT DEL DASHBOARD — passthrough con SINCRONIZACIÓN EN VIVA (LiveSync)
// ----------------------------------------------------------------------------
// «tengo mi cliente viendo lo que hago y no ve mis cambios a no ser que
// actualice» — míster 22-12-2026. Monta UNA instancia de LiveSync para todas
// las secciones (Hoy, Tareas, Plantilla, Partidos, Pizarra, Cátedra…): sondea
// el pulso /api/sync/version cada 3 s y refresca la ruta cuando los datos
// cambian en el servidor, sin F5. No añade ningún markup: las páginas siguen
// pintando su propio AppShell exactamente igual que antes.
// ============================================================================
import { LiveSync } from "@/components/dashboard/live-sync";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <LiveSync />
      {children}
    </>
  );
}
