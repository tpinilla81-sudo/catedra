// ============================================================================
// PILAR 2 — TALLER DE TAREAS /dashboard/tareas
// ----------------------------------------------------------------------------
// «la clasificación debe ser la misma que biblioteca, la creación desde la
// clasificación» — el taller carga las tareas REALES del tenant (propias +
// Cátedra, mismo tenant guard que la página de Biblioteca) para pintar el
// conteo por familia oficial en cada tarjeta de la clasificación: los mismos
// números que el árbol de la Biblioteca. La creación ocurre DESDE las
// tarjetas de la clasificación (presetFamily con id oficial).
// ============================================================================
import { requireTenantContext } from "@/lib/session";
import { AppShell } from "@/components/dashboard/app-shell";
import { TareasFactoryView } from "@/components/library/tareas-factory-view";
import type { LibraryData, SPNode, TaskCard } from "@/components/library/types";
import { normalizeEquipment } from "@/lib/training-gear";
import { deriveLevel3Ids } from "@/lib/task-taxonomy";
import { parseAnimacionGuardada } from "@/lib/animacion-guardada";

export const dynamic = "force-dynamic";

export default async function TareasPage() {
  const { db, team, user } = await requireTenantContext();

  const [sps, tasks] = await Promise.all([
    db.subPrinciple.findMany({
      orderBy: [{ order: "asc" }, { name: "asc" }],
    }),
    db.task.findMany({
      orderBy: [{ title: "asc" }],
      include: {
        createdBy: { select: { name: true } },
        _count: { select: { sessions: true } },
      },
    }),
  ]);

  // ---------- Blindaje multi-tenant (mismo criterio que Biblioteca) ----------
  const visible = (clubId: string | null) => clubId === null || clubId === team.clubId;

  const subprinciples: SPNode[] = sps
    .filter((s) => visible(s.clubId))
    .map((s) => ({
      id: s.id,
      clubId: s.clubId,
      parentId: s.parentId,
      phase: s.phase,
      name: s.name,
      description: s.description,
      order: s.order,
      issue: null,
    }));

  const taskData: TaskCard[] = tasks.map((t) => ({
    id: t.id,
    clubId: t.clubId,
    title: t.title,
    objective: t.objective,
    phases: t.phases,
    spaceLengthM: t.spaceLengthM,
    spaceWidthM: t.spaceWidthM,
    spaceNote: t.spaceNote,
    fieldZoneLabel: t.fieldZoneLabel,
    fieldZoneX: t.fieldZoneX,
    fieldZoneY: t.fieldZoneY,
    videoUrl: t.videoUrl,
    playersMin: t.playersMin,
    playersMax: t.playersMax,
    durationMin: t.durationMin,
    repetitions: t.repetitions,
    intensity: t.intensity,
    family: t.family,
    workComments: t.workComments,
    definicionTrabajo: t.definicionTrabajo,
    etapasFormacion: t.etapasFormacion,
    nivel3Ids: deriveLevel3Ids(t.nivel3Ids, t.family, `${t.title} ${t.objective}`),
    rulesOfProvocation: t.rulesOfProvocation,
    coachingPoints: t.coachingPoints,
    materials: t.materials,
    equipment: normalizeEquipment(t.equipment) ?? [],
    diagramUrl: t.diagramUrl,
    animationData: parseAnimacionGuardada(t.animationData),
    createdByName: t.createdBy?.name ?? null,
    usageCount: t._count.sessions,
    recipes: [],
  }));

  const data: LibraryData = { subprinciples, tasks: taskData };

  return (
    <AppShell active="tareas" userName={user.name} role={user.role}>
      <TareasFactoryView data={data} role={user.role} />
    </AppShell>
  );
}
