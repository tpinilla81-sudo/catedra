// ============================================================================
// API — SINCRONIZACIÓN EN VIVO: pulso de versión de los datos del tenant
// ----------------------------------------------------------------------------
// GET /api/sync/version → { ok, version } — un "pulso" barato que cambia
// SIEMPRE que los datos visibles cambian (crear/editar/borrar una tarea o
// sub-tarea, recetas, equipos, jugadores, partidos, sesiones, microciclos).
//
// «tengo mi cliente viendo lo que hago y no ve mis cambios a no ser que
// actualice» — míster 22-12-2026. Hasta ahora cada navegador solo repintaba
// cuando ÉL guardaba algo (server action + router.refresh() propio); el
// navegador de un espectador se quedaba congelado hasta el F5. Ahora el
// componente LiveSync (src/components/dashboard/live-sync.tsx) sondea este
// pulso cada 3 s y, si la versión cambió, dispara router.refresh(): la vista
// se repinta sola, sin recargar la página y conservando el estado del cliente
// (árbol desplegado, diálogos, formularios sin tocar).
//
// La versión es un concat de counts + max(timestamp) por tabla: ninguna fila
// se expone (solo un resumen numérico), la consulta es barata incluso
// sondeada cada pocos segundos. count(*) detecta BORRADO y
// max(updatedAt/createdAt) detecta ALTA/EDICIÓN — juntos cubren todo el
// ciclo de vida. Sin migraciones, sin cambios de esquema.
// ============================================================================
import { NextResponse } from "next/server";
import { resolveApiContext } from "@/lib/pilar2-api";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await resolveApiContext();
  if (!ctx.ok) return ctx.res;

  try {
    const rows = await ctx.db.$queryRaw<Array<{ v: string }>>`
      SELECT concat_ws('|',
        (SELECT count(*) FROM "Task")::text,
        (SELECT coalesce(max("updatedAt")::text, '0') FROM "Task"),
        (SELECT count(*) FROM "TaskSubTarea")::text,
        (SELECT coalesce(max("createdAt")::text, '0') FROM "TaskSubTarea"),
        (SELECT count(*) FROM "TaskSubPrinciple")::text,
        (SELECT coalesce(max("createdAt")::text, '0') FROM "TaskSubPrinciple"),
        (SELECT count(*) FROM "Team")::text,
        (SELECT coalesce(max("updatedAt")::text, '0') FROM "Team"),
        (SELECT count(*) FROM "Player")::text,
        (SELECT coalesce(max("updatedAt")::text, '0') FROM "Player"),
        (SELECT count(*) FROM "Match")::text,
        (SELECT coalesce(max("updatedAt")::text, '0') FROM "Match"),
        (SELECT count(*) FROM "Session")::text,
        (SELECT coalesce(max("createdAt")::text, '0') FROM "Session"),
        (SELECT count(*) FROM "SessionTask")::text,
        (SELECT coalesce(max("createdAt")::text, '0') FROM "SessionTask"),
        (SELECT count(*) FROM "Microcycle")::text,
        (SELECT coalesce(max("updatedAt")::text, '0') FROM "Microcycle")
      ) AS v`;
    return NextResponse.json(
      { ok: true, version: rows[0]?.v ?? "" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    // El pulso nunca debe tumbar la app: sin versión, el sondeo simplemente
    // no refresca en este tick y reintenta en el siguiente.
    return NextResponse.json(
      { ok: false, version: "" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
