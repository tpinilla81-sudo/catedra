"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ListTree, Wrench } from "lucide-react";
import type { Role } from "@/types/auth";
import { canWriteCatedra, canWriteClubContent } from "@/utils/permissions";
import type { LibraryData, TaskCard } from "@/components/library/types";
import { TaskDetailSheet, TasksTab } from "@/components/library/tasks-tab";
import type { TreeCreatePreset } from "@/components/library/tasks-tree";
import { TaskEditor } from "@/components/library/task-editor";
import { saveSubTarea, deleteSubTarea } from "@/app/dashboard/library/actions";
import { useToast } from "@/hooks/use-toast";

// ============================================================================
// TAREAS — SECCIÓN ÚNICA: ÁRBOL DE CLASIFICACIÓN + CATÁLOGO EN UNO
// ----------------------------------------------------------------------------
// Organización alineada con la Planificación Metodológica: los 10 bloques/tipos
// principales (Activación, Fase Ofensiva con sus 4 bloques y sub-tareas,
// Transición Defensiva, Fase Defensiva, Transición Ofensiva, Rondos, SSG,
// Partidos Condicionados y Tareas para A.B.P.), cada uno con su desplegable
// de sub-tareas y el botón de añadir sub-tarea. El árbol actúa como catálogo
// y lanzador para crear/editar tareas y abrir su ficha completa.
// ============================================================================

export function TareasFactoryView({
  data,
  role,
  platform = false,
}: {
  data: LibraryData;
  role: Role;
  platform?: boolean;
}) {
  const canWrite = platform ? canWriteCatedra(role) : canWriteClubContent(role);
  const [taskEditor, setTaskEditor] = useState<{
    task: TaskCard | null;
    presetTipo?: string;
    presetSubTareaId?: string;
  } | null>(null);
  const [taskDetail, setTaskDetail] = useState<TaskCard | null>(null);
  const [addBusy, startAddTransition] = useTransition();
  const { toast } = useToast();
  const router = useRouter();

  // El árbol manda TreeCreatePreset { family, subTareaId, … }: el TIPO es
  // `family` (antes se leía `tipoId` y el preset se perdía — la ficha abría
  // siempre en ACTIVACIÓN). resolveTipoId canonicaliza el id de sección.
  const openCreate = (preset?: TreeCreatePreset) => {
    if (!canWrite) return;
    setTaskEditor({
      task: null,
      presetTipo: preset?.family,
      presetSubTareaId: preset?.subTareaId,
    });
  };

  /** Alta de sub-tarea desde el desplegable del tipo (guard real en el action) */
  const handleAddSubTarea = async (
    tipoId: string,
    name: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!canWrite) return { ok: false, error: "Tu rol no puede crear sub-tareas." };
    const res = await saveSubTarea({ family: tipoId, name });
    if (res.ok) {
      toast({
        title: "Sub-tarea creada",
        description: name,
        duration: 2000,
      });
      startAddTransition(() => router.refresh());
      return { ok: true };
    }
    // El fallo NUNCA es silencioso: el árbol no pinta nada si res.ok=false,
    // así que el aviso vive aquí (duplicados, validación, BD…).
    toast({ title: "No se pudo crear la sub-tarea", description: res.error, duration: 5000 });
    return { ok: false, error: res.error };
  };

  /** Baja de sub-tarea VACÍA (con tareas el action lo impide: nada se pierde) */
  const handleDeleteSubTarea = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    if (!canWrite) return { ok: false, error: "Tu rol no puede borrar sub-tareas." };
    const res = await deleteSubTarea(id);
    if (res.ok) {
      toast({ title: "Sub-tarea borrada", duration: 2000 });
      startAddTransition(() => router.refresh());
      return { ok: true };
    }
    toast({ title: "No se pudo borrar", description: res.error, duration: 5000 });
    return { ok: false, error: res.error };
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-cream">
      <div className="flex-none border-b border-cream-border bg-white/85 backdrop-blur z-10">
        <header className="mx-auto max-w-5xl px-4 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-brand-600/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5 text-brand-600" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-[#6c8070] leading-tight truncate">
                Planificación metodológica · Tipos de tarea y sub-tareas
              </p>
              <h1 className="text-base font-black text-peel leading-tight truncate">
                Tareas
              </h1>
            </div>
          </div>
        </header>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-5xl px-4 py-3 space-y-2.5">
          {!canWrite && (
            <div className="rounded-2xl border border-cream-border bg-white p-5 text-center space-y-2">
              <p className="text-sm font-bold text-peel">
                Tu rol actual no tiene permisos para crear o generar tareas.
              </p>
              <p className="text-xs text-[#6c8070]">
                Puedes consultar el catálogo completo aquí debajo, en modo lectura.
              </p>
            </div>
          )}

          {/* Clasificación oficial + catálogo: el árbol con los bloques/sub-tareas
              de cada tipo y las fichas completas */}
          <section data-testid="factory-catalogo" aria-busy={addBusy}>
            <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070] inline-flex items-center gap-1.5 px-1 pb-1.5">
              <ListTree className="w-3.5 h-3.5" aria-hidden /> Planificación metodológica ·
              tipos y sub-tareas
            </p>
            <TasksTab
              data={data}
              canWrite={canWrite}
              platform={platform}
              onOpenTask={(t) => setTaskDetail(t)}
              onNewTask={() => setTaskEditor({ task: null })}
              onCreateTask={openCreate}
              onAddSubTarea={handleAddSubTarea}
              onDeleteSubTarea={handleDeleteSubTarea}
            />
          </section>
        </div>
      </div>

      <TaskDetailSheet
        task={taskDetail}
        canWrite={canWrite}
        platform={platform}
        onClose={() => setTaskDetail(null)}
        onEdit={(t) => {
          setTaskDetail(null);
          setTaskEditor({ task: t });
        }}
      />

      {taskEditor && (
        <TaskEditor
          task={taskEditor.task}
          presetTipo={taskEditor.presetTipo}
          presetSubTareaId={taskEditor.presetSubTareaId}
          subTareas={data.subTareas}
          subprinciples={data.subprinciples}
          platform={platform}
          onClose={() => setTaskEditor(null)}
        />
      )}
    </div>
  );
}
