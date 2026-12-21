// ============================================================================
// QA — SINCRONIZACIÓN EN VIVA (pulso /api/sync/version + cableado LiveSync)
// ----------------------------------------------------------------------------
// «tengo mi cliente viendo lo que hago y no ve mis cambios a no ser que
// actualice» — míster 22-12-2026. Este script verifica, contra un PostgreSQL
// real (el embebido de dev o el de producción via DIRECT_URL):
//   1. El SQL del pulso ejecuta y devuelve una versión con 18 segmentos.
//   2. INSERT de tarea → la versión CAMBIA (el espectador refresca solo).
//   3. DELETE de la tarea → la versión CAMBIA otra vez.
//   4. INSERT/DELETE de sub-tarea → la versión CAMBIA.
//   5. La ruta src/app/api/sync/version/route.ts versiona las 9 tablas
//      (count + max timestamp en cada una).
//   6. El layout del dashboard monta <LiveSync /> y el componente sondea
//      /api/sync/version cada 3 s.
// Limpia al terminar: no deja filas de QA en la base.
// Ejecutar:  bun scripts/qa-sincronizacion-viva.ts
// ============================================================================
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

let fallos = 0;
const ok = (cond: boolean, label: string) => {
  console.log(`${cond ? "✅" : "❌"} ${label}`);
  if (!cond) fallos++;
};

const url =
  process.env.DIRECT_URL ?? "postgresql://postgres:postgres@localhost:5432/metodo?schema=public";
const db = new PrismaClient({ datasources: { db: { url } } });

const TABLAS = [
  ["Task", "updatedAt"],
  ["TaskSubTarea", "createdAt"],
  ["TaskSubPrinciple", "createdAt"],
  ["Team", "updatedAt"],
  ["Player", "updatedAt"],
  ["Match", "updatedAt"],
  ["Session", "createdAt"],
  ["SessionTask", "createdAt"],
  ["Microcycle", "updatedAt"],
] as const;

async function pulso(): Promise<string> {
  const rows = await db.$queryRaw<Array<{ v: string }>>`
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
  return rows[0]?.v ?? "";
}

async function main() {
  const base = await pulso();
  ok(base.length > 0, `el pulso ejecuta y devuelve versión (${base.length} caracteres)`);
  ok(base.split("|").length === 18, `la versión tiene 18 segmentos (9 tablas × count+max) — ${base.split("|").length}`);

  // CREATE de tarea → el pulso cambia (es lo que hace refrescar al espectador)
  const tarea = await db.task.create({
    data: {
      title: "QA sincronización en vivo",
      objective: "QA",
      playersMin: 1,
      durationMin: 5,
      phases: [],
      teamSizes: [],
      etapasFormacion: [],
      nivel3Ids: [],
      rulesOfProvocation: [],
      coachingPoints: [],
      materials: [],
    },
  });
  const trasCreate = await pulso();
  ok(trasCreate !== base, "INSERT de tarea CAMBIA el pulso");

  // UPDATE de la tarea → cambia otra vez (edición del míster)
  await db.task.update({ where: { id: tarea.id }, data: { title: "QA sincronización en vivo (editada)" } });
  const trasUpdate = await pulso();
  ok(trasUpdate !== trasCreate, "UPDATE de tarea CAMBIA el pulso");

  // DELETE → vuelve a cambiar (borrado detectado por count)
  await db.task.delete({ where: { id: tarea.id } });
  const trasDelete = await pulso();
  ok(trasDelete !== trasUpdate, "DELETE de tarea CAMBIA el pulso");

  // Sub-tarea: alta y baja también mueven el pulso
  const st = await db.taskSubTarea.create({ data: { family: "activacion", name: "QA sync st" } });
  const trasSt = await pulso();
  ok(trasSt !== trasDelete, "INSERT de sub-tarea CAMBIA el pulso");
  await db.taskSubTarea.delete({ where: { id: st.id } });
  ok((await pulso()) !== trasSt, "DELETE de sub-tarea CAMBIA el pulso");

  // Cableado del endpoint: las 9 tablas con sus timestamps en route.ts
  const ruta = readFileSync("src/app/api/sync/version/route.ts", "utf8");
  for (const [tabla, ts] of TABLAS) {
    ok(
      ruta.includes(`count(*) FROM "${tabla}"`) && ruta.includes(`max("${ts}")`) ,
      `route.ts versiona ${tabla} (count + max("${ts}"))`,
    );
  }

  // Cableado del cliente: layout monta LiveSync; el hook sondea el pulso
  const layout = readFileSync("src/app/dashboard/layout.tsx", "utf8");
  ok(layout.includes("<LiveSync />"), "src/app/dashboard/layout.tsx monta <LiveSync />");
  const live = readFileSync("src/components/dashboard/live-sync.tsx", "utf8");
  ok(live.includes("/api/sync/version"), "live-sync sondea /api/sync/version");
  ok(live.includes("router.refresh()"), "live-sync dispara router.refresh() al cambiar el pulso");
  ok(live.includes("intervalMs = 3000"), "sondeo cada 3 s (demo fluida)");

  console.log(fallos === 0 ? "\nVERDE — sincronización en vivo verificada" : `\nROJO — ${fallos} fallos`);
  await db.$disconnect();
  process.exit(fallos === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("❌ error inesperado:", e);
  process.exit(1);
});
