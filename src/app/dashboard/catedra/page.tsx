// ============================================================================
// PILAR 1 — GESTIÓN DE LA CÁTEDRA GLOBAL /dashboard/catedra
// ----------------------------------------------------------------------------
// EXCLUSIVO de PLATFORM_ADMIN (requirePlatformContext: redirect si no lo es).
// Mantiene la biblioteca GLOBAL (clubId = null): la taxonomía oficial y las
// tareas de la Cátedra que todos los clubs ven en modo lectura y personalizan
// vía "Duplicar a mi club".
// Reutiliza LibraryView en modo plataforma: mismo árbol por fases, mismo
// editor de tareas con recetas — pero el alcance de escritura es global.
// ============================================================================
import { LibraryView } from "@/components/library/library-view";
import type { LibraryData, RecipeLink, SPNode, SubTareaNode, TaskCard } from "@/components/library/types";
import { requirePlatformContext } from "@/lib/session";
import { parseAnimacionGuardada } from "@/lib/animacion-guardada";
import { normalizeEquipment } from "@/lib/training-gear";
import { canonicalFamilyId } from "@/lib/task-taxonomy";

export const dynamic = "force-dynamic";

export default async function CatedraPage() {
  const { db, user } = await requirePlatformContext();

  // Solo contenido global: sin mezcla de clubes. El cliente es base (sin
  // guard de tenant) → los filtros clubId = null son la frontera de alcance.
  const [sps, tasks, links, subTareas] = await Promise.all([
    db.subPrinciple.findMany({
      where: { clubId: null },
      orderBy: [{ order: "asc" }, { name: "asc" }],
    }),
    db.task.findMany({
      where: { clubId: null },
      orderBy: [{ title: "asc" }],
      include: {
        createdBy: { select: { name: true } },
        subTarea: { select: { name: true } },
        _count: { select: { sessions: true } },
      },
    }),
    db.taskSubPrinciple.findMany({
      where: { task: { clubId: null }, subPrinciple: { clubId: null } },
      select: {
        taskId: true,
        subPrincipleId: true,
        relevance: true,
        usageNote: true,
        subPrinciple: { select: { id: true, name: true, phase: true, clubId: true } },
      },
    }),
    // Sub-tareas GLOBALES de la Cátedra (la plataforma no ve sub-tareas de clubes)
    db.taskSubTarea.findMany({
      where: { clubId: null },
      orderBy: [{ family: "asc" }, { name: "asc" }],
    }),
  ]);

  const subprinciples: SPNode[] = sps.map((s) => ({
    id: s.id,
    clubId: s.clubId,
    parentId: s.parentId,
    phase: s.phase,
    name: s.name,
    description: s.description,
    order: s.order,
    // Los hallazgos del motor son por club: la Cátedra global no los pinta.
    issue: null,
  }));

  const recipesByTask = new Map<string, RecipeLink[]>();
  for (const l of links) {
    const list = recipesByTask.get(l.taskId) ?? [];
    list.push({
      subPrincipleId: l.subPrincipleId,
      relevance: l.relevance,
      usageNote: l.usageNote,
      spName: l.subPrinciple.name,
      spPhase: l.subPrinciple.phase,
      spClubId: l.subPrinciple.clubId,
    });
    recipesByTask.set(l.taskId, list);
  }

  const subTareaNodes: SubTareaNode[] = subTareas
    .map((st) => ({
      id: st.id,
      clubId: st.clubId,
      // Familia canonicalizada EN LECTURA (ids de generaciones anteriores);
      // si no tiene lugar en la organización definitiva, no se pinta.
      family: canonicalFamilyId(st.family) ?? "",
      name: st.name,
    }))
    .filter((st) => st.family !== "");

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
    teamSizes: t.teamSizes ?? [],
    durationMin: t.durationMin,
    repetitions: t.repetitions,
    intensity: t.intensity,
    family: t.family,
    subTareaId: t.subTareaId,
    subTareaName: t.subTarea?.name ?? null,
    // Instante real de la última edición (LiveSync + clave de remontaje del editor)
    updatedAt: t.updatedAt?.toISOString() ?? null,
    workComments: t.workComments,
    definicionTrabajo: t.definicionTrabajo,
    etapasFormacion: t.etapasFormacion,
    nivel3Ids: t.nivel3Ids,
    rulesOfProvocation: t.rulesOfProvocation,
    coachingPoints: t.coachingPoints,
    materials: t.materials,
    equipment: normalizeEquipment(t.equipment) ?? [],
    diagramUrl: t.diagramUrl,
    animationData: parseAnimacionGuardada(t.animationData),
    createdByName: t.createdBy?.name ?? null,
    usageCount: t._count.sessions,
    recipes: recipesByTask.get(t.id) ?? [],
  }));

  const data: LibraryData = { subprinciples, subTareas: subTareaNodes, tasks: taskData };

  return (
    <main className="h-[100dvh] bg-cream overflow-hidden">
      <LibraryView
        data={data}
        role={user.role}
        platform
        userName={user.name}
      />
    </main>
  );
}
