// ============================================================================
// PILAR 2 — TAREAS /dashboard/tareas (SECCIÓN ÚNICA: Taller + Catálogo)
// ----------------------------------------------------------------------------
// «la secciones biblioteca y tareas se tienen que unificar en una que se
// llamara tareas» — petición del míster. Esta página carga TODO lo que las
// dos secciones necesitaban: las tareas REALES del tenant (propias + Cátedra,
// mismo tenant guard), los subprincipios con sus recetas (TaskSubPrinciple)
// y los hallazgos ABIERTOS del motor de la semana (para que el árbol sepa
// dónde duele al equipo) — antes vivían repartidos entre /dashboard/tareas y
// /dashboard/library (hoy redirigida aquí). La vista (TareasFactoryView)
// pinta el árbol con la ORGANIZACIÓN DEFINITIVA del esquema: 10 tipos de tarea
// principales con sus sub-tareas dentro de cada tipo.
// ============================================================================
import { requireTenantContext } from "@/lib/session";
import { AppShell } from "@/components/dashboard/app-shell";
import { TareasFactoryView } from "@/components/library/tareas-factory-view";
import type { LibraryData, RecipeLink, SPNode, SubTareaNode, TaskCard } from "@/components/library/types";
import { normalizeEquipment } from "@/lib/training-gear";
import { deriveLevel3Ids, canonicalFamilyId } from "@/lib/task-taxonomy";
import { parseAnimacionGuardada } from "@/lib/animacion-guardada";

export const dynamic = "force-dynamic";

export default async function TareasPage() {
  const { db, team, user } = await requireTenantContext();

  const [sps, tasks, links, subTareas, openIssues] = await Promise.all([
    db.subPrinciple.findMany({
      orderBy: [{ order: "asc" }, { name: "asc" }],
    }),
    db.task.findMany({
      orderBy: [{ title: "asc" }],
      include: {
        createdBy: { select: { name: true } },
        subTarea: { select: { name: true } },
        _count: { select: { sessions: true } },
      },
    }),
    db.taskSubPrinciple.findMany({
      select: {
        taskId: true,
        subPrincipleId: true,
        relevance: true,
        usageNote: true,
        subPrinciple: { select: { id: true, name: true, phase: true, clubId: true } },
      },
    }),
    // Sub-tareas visibles del tenant (propias del club + globales de la Cátedra):
    // los contenedores que el míster crea desde el desplegable de cada tipo
    db.taskSubTarea.findMany({
      orderBy: [{ family: "asc" }, { name: "asc" }],
    }),
    // Hallazgos abiertos del equipo activo (microciclo vigente, status OPEN)
    db.diagnosisIssue.findMany({
      where: { status: "OPEN", microcycle: { teamId: team.id } },
      select: { subPrincipleId: true, severity: true, evidence: true },
      orderBy: { severity: "desc" },
    }),
  ]);

  // ---------- Blindaje multi-tenant de datos anidados ----------
  const visible = (clubId: string | null) => clubId === null || clubId === team.clubId;

  const issueBySp = new Map<string, { evidence: string; severity: number }>();
  for (const i of openIssues) {
    if (i.subPrincipleId && !issueBySp.has(i.subPrincipleId)) {
      issueBySp.set(i.subPrincipleId, { evidence: i.evidence, severity: i.severity });
    }
  }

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
      issue: issueBySp.get(s.id) ?? null,
    }));

  // Recetas con la info del subprincipio denormalizada (y filtrada por tenant)
  const recipesByTask = new Map<string, RecipeLink[]>();
  for (const l of links) {
    if (!visible(l.subPrinciple.clubId)) continue;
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
    .filter((st) => visible(st.clubId))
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
    nivel3Ids: deriveLevel3Ids(t.nivel3Ids, t.family, `${t.title} ${t.objective}`),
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
    <AppShell active="tareas" userName={user.name} role={user.role}>
      <TareasFactoryView data={data} role={user.role} />
    </AppShell>
  );
}
