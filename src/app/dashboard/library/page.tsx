// ============================================================================
// BIBLIOTECA → TAREAS (UNIFICACIÓN) /dashboard/library
// ----------------------------------------------------------------------------
// «la secciones biblioteca y tareas se tienen que unificar en una que se
// llamara tareas» — petición del míster. La sección única vive en
// /dashboard/tareas: arriba el lanzador de creación a golpe de vista (7 formas
// integradas o globales · las 4 dimensiones dentro de cada una) y debajo el
// catálogo que era la Biblioteca (buscador reforzado + árbol oficial + fichas).
// Esta ruta SOLO redirige para que enlaces antiguos (sidebar histórico,
// correos, baterías E2E) sigan funcionando. Las Server Actions siguen viviendo
// en src/app/dashboard/library/actions.ts (las consumen tasks-tab,
// task-editor y taxonomy-tab).
// ============================================================================
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function LibraryPage() {
  redirect("/dashboard/tareas");
}
