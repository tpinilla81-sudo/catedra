"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ListTree, Wrench } from "lucide-react";
import type { Role } from "@/types/auth";
import { canWriteCatedra, canWriteClubContent } from "@/utils/permissions";
import type { LibraryData } from "@/components/library/types";
import { TaskDetailSheet, TasksTab } from "@/components/library/tasks-tab";
import type { TreeCreatePreset } from "@/components/library/tasks-tree";
import { TaskEditor } from "@/components/library/task-editor";
import { saveSubTarea, deleteSubTarea, sembrarTareasEjemplo } from "@/app/dashboard/library/actions";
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
  // Generar desde PDF (míster 22-12-2026): «más adelante solo será para algunos
  // usuarios» — HOY: quien escribe y NO es ANALYST (COACH_ADMIN y
  // PLATFORM_ADMIN). Cuando toque restringirlo más, es UNA línea aquí.
  const canImportPdf = canWrite && role !== "ANALYST";
  // La ficha y el editor guardan el ID, no la instantánea del clic: tras cada
  // refresh del LiveSync (otro usuario —el míster en su pantalla— cambió algo)
  // la vista deriva la tarea del dato FRESCO del servidor y el editor se
  // remonta con la clave id:updatedAt — así el espectador ve los cambios sin
  // recargar («mi cliente ve mis cambios sin actualizar», míster 22-12-2026).
  const [taskEditor, setTaskEditor] = useState<{
    taskId: string | null; // null = nueva tarea
    presetTipo?: string;
    presetSubTareaId?: string;
  } | null>(null);
  const [taskDetailId, setTaskDetailId] = useState<string | null>(null);
  const [addBusy, startAddTransition] = useTransition();
  const [semBusy, startSembrar] = useTransition();
  const { toast } = useToast();
  const router = useRouter();

  // ─── SEMILLA DE TAREAS DE EJEMPLO (T del vídeo, 26:54-27:52): «tener una
  // base de datos de tareas donde hayan al menos [algunas] de ejemplo… que
  // luego las meta el que tiene la aplicación». UN toque, idempotente (si el
  // título ya existe no se duplica); el resultado NUNCA es silencioso.
  const sembrarEjemplos = () => {
    if (!canWrite) return;
    startSembrar(async () => {
      const res = await sembrarTareasEjemplo();
      if (res.ok) {
        toast({
          title: `Tareas de ejemplo: ${res.sembradas} sembradas · ${res.yaEstaban} ya estaban`,
          description: "Están en el catálogo como tuyas: edítalas o bórralas desde el editor.",
          duration: 5000,
        });
        router.refresh();
      } else {
        toast({ title: "No se pudo sembrar", description: res.error, duration: 5000 });
      }
    });
  };

  // Tarea FRESCA del servidor para la ficha abierta y para el editor; si la
  // borraron por detrás (otro usuario), la ficha se cierra sola y el editor no
  // se muestra — nunca un fantasma con datos caducados.
  const detailTask = taskDetailId
    ? (data.tasks.find((t) => t.id === taskDetailId) ?? null)
    : null;
  const editingTask = taskEditor?.taskId
    ? (data.tasks.find((t) => t.id === taskEditor.taskId) ?? null)
    : null;

  // El árbol manda TreeCreatePreset { family, subTareaId, … }: el TIPO es
  // `family` (antes se leía `tipoId` y el preset se perdía — la ficha abría
  // siempre en ACTIVACIÓN). resolveTipoId canonicaliza el id de sección.
  const openCreate = (preset?: TreeCreatePreset) => {
    if (!canWrite) return;
    setTaskEditor({
      taskId: null,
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

          {/* ─── SEMILLA: la base de datos de tareas de ejemplo del vídeo ─── */}
          {canWrite && (
            <div
              className="rounded-2xl border border-cream-border bg-white p-4"
              data-testid="sembrar-tareas"
            >
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <p className="text-sm font-black text-peel">
                    Tareas de ejemplo de la Cátedra
                  </p>
                  <p className="text-xs text-[#6c8070] leading-relaxed mt-0.5 max-w-lg">
                    La base de datos arranca con 8 tareas reales de la casa —
                    rondos, posesión, salida de balón, las dos transiciones,
                    bloque medio, SSG y A.B.P. — se siembran como TUYAS para
                    editarlas o borrarlas desde el editor. Si una ya existe con
                    el mismo nombre, no se duplica.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={sembrarEjemplos}
                  disabled={semBusy}
                  data-testid="btn-sembrar-tareas"
                  className="shrink-0 min-h-[44px] rounded-2xl bg-brand-600 hover:bg-brand text-white font-black text-sm px-3 transition disabled:opacity-60"
                >
                  {semBusy ? "Sembrando…" : "Sembrar las 8 de ejemplo"}
                </button>
              </div>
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
              onOpenTask={(t) => setTaskDetailId(t.id)}
              onNewTask={() => setTaskEditor({ taskId: null })}
              onCreateTask={openCreate}
              onAddSubTarea={handleAddSubTarea}
              onDeleteSubTarea={handleDeleteSubTarea}
            />
          </section>
        </div>
      </div>

      <TaskDetailSheet
        task={detailTask}
        canWrite={canWrite}
        platform={platform}
        onClose={() => setTaskDetailId(null)}
        onEdit={(t) => {
          setTaskDetailId(null);
          setTaskEditor({ taskId: t.id });
        }}
      />

      {/* El editor vive del dato fresco: si otro usuario editó ESTA tarea, la
          clave id:updatedAt cambia y el editor se remonta con el contenido
          nuevo (sincronización en vivo de la ficha abierta); cambios en otras
          tareas NO lo remontan (el borrador sin guardar del míster se queda). */}
      {taskEditor && (taskEditor.taskId === null || editingTask) && (
        <TaskEditor
          key={editingTask ? `${editingTask.id}:${editingTask.updatedAt ?? ""}` : "nueva"}
          task={editingTask}
          presetTipo={taskEditor.presetTipo}
          presetSubTareaId={taskEditor.presetSubTareaId}
          subTareas={data.subTareas}
          subprinciples={data.subprinciples}
          platform={platform}
          canImportPdf={canImportPdf}
          onClose={() => setTaskEditor(null)}
        />
      )}
    </div>
  );
}
