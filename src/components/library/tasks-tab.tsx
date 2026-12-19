"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  Copy,
  Edit3,
  Film,
  Layers,
  Network,
  Plus,
  Ruler,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import {
  INTENSITY_META,
  ORIGIN_META,
  PHASE_META,
  RELEVANCE_META,
} from "@/lib/taxonomy";
import { taskTipoMeta } from "@/lib/task-taxonomy";
import { fieldZoneLabel } from "@/lib/field-zone";
import { seleccionarAnimacion } from "@/lib/animaciones-ejercicio";
import { PizarraAnimada } from "@/components/library/pizarra-animada";
import { TasksTree, type TreeCreatePreset } from "@/components/library/tasks-tree";
import { saveTask } from "@/app/dashboard/library/actions";
import type { LibraryData, TaskCard } from "@/components/library/types";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export function TaskDetailSheet({
  task,
  canWrite,
  platform = false,
  onClose,
  onEdit,
}: {
  task: TaskCard | null;
  canWrite: boolean;
  platform?: boolean;
  onClose: () => void;
  onEdit: (task: TaskCard) => void;
}) {
  const { toast } = useToast();
  const router = useRouter();
  const [copying, startCopyTransition] = useTransition();

  const anim = useMemo(
    () => (task ? task.animationData ?? seleccionarAnimacion(task) : null),
    [task],
  );

  if (!task) return null;

  const isCathedralTask = task.clubId === null;
  const origin = isCathedralTask ? ORIGIN_META.cathedral : ORIGIN_META.club;
  const intensity = INTENSITY_META[task.intensity] ?? INTENSITY_META.MEDIUM;
  const tipoMeta = taskTipoMeta(task.family);

  const handleCopyToClub = () => {
    if (!canWrite) return;

    const payload = {
      title: `${task.title} (Copia)`,
      objective: task.objective,
      workComments: task.workComments ?? "",
      phases: task.phases,
      family: task.family,
      subTareaId: task.subTareaId ?? null,
      nivel3Ids: task.nivel3Ids ?? [],
      spaceLengthM: task.spaceLengthM ?? null,
      spaceWidthM: task.spaceWidthM ?? null,
      spaceNote: task.spaceNote ?? null,
      videoUrl: task.videoUrl ?? null,
      playersMin: task.playersMin,
      playersMax: task.playersMax ?? null,
      durationMin: task.durationMin,
      repetitions: task.repetitions ?? null,
      intensity: task.intensity,
      definicionTrabajo: task.definicionTrabajo ?? "",
      etapasFormacion: task.etapasFormacion ?? [],
      rulesOfProvocation: task.rulesOfProvocation ?? [],
      coachingPoints: task.coachingPoints ?? [],
      equipment: task.equipment ?? [],
      materials: task.materials ?? [],
      fieldZoneLabel: task.fieldZoneLabel ?? null,
      diagramUrl: task.diagramUrl ?? null,
      animationData: task.animationData ?? anim ?? null,
      recipes: (task.recipes ?? []).map((r) => ({
        subPrincipleId: r.subPrincipleId,
        relevance: r.relevance,
        usageNote: r.usageNote ?? "",
      })),
      scope: "club",
    };

    startCopyTransition(async () => {
      const res = await saveTask(payload as never);
      if (res.ok) {
        toast({
          title: isCathedralTask ? "Copiada a Mi club" : "Tarea duplicada",
          description: payload.title,
          duration: 2400,
        });
        router.refresh();
        onClose();
      } else {
        toast({
          title: "No se pudo copiar",
          description: res.error ?? "Inténtalo de nuevo.",
          duration: 4000,
        });
      }
    });
  };

  return (
    <Sheet open={Boolean(task)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        className="bg-[#fcfaf3] border-[#e3dec8] rounded-t-3xl max-h-[92vh] overflow-y-auto px-4 sm:px-6 pb-8 pt-4"
      >
        <SheetHeader className="text-left pb-3 border-b border-[#e3dec8]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span
                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-black ${origin.chip}`}
                  title={origin.hint}
                >
                  {origin.label}
                </span>
                {tipoMeta && (
                  <span className="rounded-lg border border-[#dcd6be] bg-white px-2 py-0.5 text-[10px] font-bold text-[#2a4630]">
                    {tipoMeta.emoji} {tipoMeta.name}
                  </span>
                )}
              </div>
              <SheetTitle className="text-lg sm:text-xl font-black text-peel leading-snug">
                {task.title}
              </SheetTitle>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ficha"
              className="rounded-xl border border-[#e3dec8] bg-white p-2 text-[#5d7263] hover:text-peel"
            >
              <X className="w-4 h-4" aria-hidden />
            </button>
          </div>
          <SheetDescription className="text-sm text-[#4b6050] pt-1">
            {task.objective || "Sin objetivo redactado."}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 space-y-4 max-w-4xl mx-auto">
          {anim && (
            <div className="rounded-2xl border border-[#e3dec8] bg-white p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-black uppercase tracking-widest text-[#4b6050] inline-flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-brand-600" aria-hidden />
                  Pizarra y escenificación
                </p>
                {task.fieldZoneLabel && (
                  <span className="rounded-md bg-cream px-2 py-0.5 text-[10px] font-bold text-[#3d5844]">
                    {fieldZoneLabel(task.fieldZoneLabel)}
                  </span>
                )}
              </div>
              <PizarraAnimada
                animacion={anim}
                variante="detalle"
                equipment={task.equipment}
                taskId={task.id}
                zoneLabel={task.fieldZoneLabel}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {task.phases.map((p) => {
              const meta = PHASE_META[p] ?? PHASE_META.OFFENSIVE;
              return (
                <span
                  key={p}
                  className={`rounded-lg border px-2 py-1 text-xs font-bold ${meta.chip}`}
                >
                  {meta.label}
                </span>
              );
            })}
            <span
              className={`rounded-lg border px-2 py-1 text-xs font-bold inline-flex items-center gap-1.5 ${intensity.chip}`}
            >
              <span className={`w-2 h-2 rounded-full ${intensity.dot}`} aria-hidden />
              {intensity.label}
            </span>
            <span className="rounded-lg bg-cream-dark px-2.5 py-1 text-xs font-bold text-[#3d5844] inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" aria-hidden /> {task.durationMin}′
            </span>
            <span className="rounded-lg bg-cream-dark px-2.5 py-1 text-xs font-bold text-[#3d5844] inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" aria-hidden />
              {task.playersMin}
              {task.playersMax ? `–${task.playersMax}` : "+"}
            </span>
            {(task.spaceLengthM || task.spaceWidthM) && (
              <span className="rounded-lg bg-cream-dark px-2.5 py-1 text-xs font-bold text-[#3d5844] inline-flex items-center gap-1">
                <Ruler className="w-3.5 h-3.5" aria-hidden />
                {task.spaceLengthM ?? "—"} × {task.spaceWidthM ?? "—"} m
              </span>
            )}
          </div>

          {task.workComments && (
            <div className="rounded-2xl border border-[#e3dec8] bg-[#f7f4e8] p-3.5 space-y-1">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">
                Momento de juego / notas
              </p>
              <p className="text-sm text-peel whitespace-pre-line">{task.workComments}</p>
            </div>
          )}

          {task.definicionTrabajo && (
            <div className="rounded-2xl border border-[#e3dec8] bg-[#f7f4e8] p-3.5 space-y-1">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">
                Definición del trabajo
              </p>
              <p className="text-sm text-peel whitespace-pre-line">{task.definicionTrabajo}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {task.rulesOfProvocation && task.rulesOfProvocation.length > 0 && (
              <div className="rounded-2xl border border-[#e3dec8] bg-white p-3.5 space-y-1.5">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070] inline-flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5" aria-hidden /> Reglas de provocación
                </p>
                <ul className="space-y-1 text-xs font-semibold text-peel">
                  {task.rulesOfProvocation.map((r, i) => (
                    <li key={`${r}-${i}`}>• {r}</li>
                  ))}
                </ul>
              </div>
            )}

            {task.coachingPoints && task.coachingPoints.length > 0 && (
              <div className="rounded-2xl border border-[#e3dec8] bg-white p-3.5 space-y-1.5">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden /> Evaluación del entrenador
                </p>
                <ul className="space-y-1 text-xs font-semibold text-peel">
                  {task.coachingPoints.map((c, i) => (
                    <li key={`${c}-${i}`}>• {c}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {task.equipment && task.equipment.length > 0 && (
            <div className="rounded-2xl border border-[#e3dec8] bg-white p-3.5 space-y-1.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">
                Herramientas del entrenamiento
              </p>
              <div className="flex flex-wrap gap-1.5">
                {task.equipment.map((eq) => (
                  <span
                    key={eq}
                    className="rounded-full border border-[#dcd6be] bg-cream px-2.5 py-0.5 text-xs font-bold text-[#2a4630]"
                  >
                    {eq}
                  </span>
                ))}
              </div>
            </div>
          )}

          {task.recipes && task.recipes.length > 0 && (
            <div className="rounded-2xl border border-[#e3dec8] bg-white p-3.5 space-y-1.5">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070] inline-flex items-center gap-1">
                <Network className="w-3.5 h-3.5 text-[#8a6206]" aria-hidden /> Subprincipios conectados
              </p>
              <div className="flex flex-wrap gap-1.5">
                {task.recipes.map((r) => {
                  const rel = RELEVANCE_META[r.relevance] ?? RELEVANCE_META[2];
                  return (
                    <span
                      key={r.subPrincipleId}
                      className={`rounded-md border px-2 py-0.5 text-xs font-bold ${rel.chip}`}
                    >
                      {r.spName}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {isCathedralTask && !platform && (
            <p className="text-xs font-semibold text-[#6c8070]">
              Las tareas de Cátedra son de referencia y no se pueden eliminar. Puedes copiarlas a Mi club para editarlas o adaptarlas.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#e3dec8]">
            {canWrite && (
              <Button
                type="button"
                variant="outline"
                disabled={copying}
                onClick={handleCopyToClub}
                className="rounded-2xl border-brand-600/50 bg-brand-600/10 text-brand-700 hover:bg-brand-600/20 font-bold"
              >
                <Copy className="w-4 h-4 mr-1.5" aria-hidden />
                {isCathedralTask ? "Copiar a Mi club" : "Duplicar tarea"}
              </Button>
            )}

            {canWrite && (!isCathedralTask || platform) && (
              <Button
                type="button"
                onClick={() => onEdit(task)}
                className="rounded-2xl bg-brand-600 hover:bg-brand text-white font-black"
              >
                <Edit3 className="w-4 h-4 mr-1.5" aria-hidden />
                Editar tarea
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="rounded-2xl border-[#dcd6be] bg-white text-[#2a4630] font-bold"
            >
              Cerrar
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function TasksTab({
  data,
  canWrite = false,
  platform = false,
  onOpenTask,
  onNewTask,
  onCreateTask,
  onAddSubTarea,
  onDeleteSubTarea,
}: {
  data: LibraryData;
  canWrite?: boolean;
  platform?: boolean;
  onOpenTask: (task: TaskCard) => void;
  onNewTask?: () => void;
  onCreateTask?: (preset?: TreeCreatePreset) => void;
  onAddSubTarea?: (tipoId: string, name: string) => Promise<{ ok: boolean; error?: string }>;
  onDeleteSubTarea?: (id: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  return (
    <div className="space-y-3">
      {canWrite && onNewTask && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={onNewTask}
            className="rounded-2xl bg-brand-600 px-3.5 py-2 text-xs font-black text-white hover:bg-brand transition inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" aria-hidden />
            Nueva tarea
          </button>
        </div>
      )}

      <TasksTree
        tasks={data.tasks}
        subTareas={data.subTareas}
        canCreate={canWrite}
        onOpenTask={onOpenTask}
        onCreateTask={onCreateTask ?? (onNewTask ? () => onNewTask() : undefined)}
        onAddSubTarea={onAddSubTarea}
        onDeleteSubTarea={onDeleteSubTarea}
      />
    </div>
  );
}
