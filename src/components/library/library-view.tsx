"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Landmark, ShieldCheck, Wrench } from "lucide-react";
import type { Role } from "@/types/auth";
import { canWriteCatedra, canWriteClubContent } from "@/utils/permissions";
import type { LibraryData, TaskCard } from "@/components/library/types";
import { TaskDetailSheet, TasksTab } from "@/components/library/tasks-tab";
import { TaskEditor } from "@/components/library/task-editor";
import { saveSubTarea, deleteSubTarea } from "@/app/dashboard/library/actions";
import { useToast } from "@/hooks/use-toast";
import { UserMenu } from "@/components/hoy/user-menu";

export function LibraryView({
  data,
  role,
  platform = false,
  userName,
}: {
  data: LibraryData;
  role: Role;
  platform?: boolean;
  userName?: string;
}) {
  // La ficha y el editor guardan el ID, no la instantánea del clic: tras cada
  // refresh del LiveSync la vista deriva la tarea del dato FRESCO del servidor
  // y el editor se remonta con la clave id:updatedAt — el espectador ve los
  // cambios sin recargar (míster 22-12-2026).
  const [taskDetailId, setTaskDetailId] = useState<string | null>(null);
  const [taskEditor, setTaskEditor] = useState<{
    taskId: string | null; // null = nueva tarea
    presetTipo?: string;
    presetSubTareaId?: string;
  } | null>(null);
  const [busyAdd, startAddTransition] = useTransition();
  const { toast } = useToast();
  const router = useRouter();

  // Tarea FRESCA del servidor para la ficha y el editor; si la borraron por
  // detrás, la ficha se cierra sola y el editor no se muestra.
  const detailTask = taskDetailId
    ? (data.tasks.find((t) => t.id === taskDetailId) ?? null)
    : null;
  const editingTask = taskEditor?.taskId
    ? (data.tasks.find((t) => t.id === taskEditor.taskId) ?? null)
    : null;

  const canWrite = platform ? canWriteCatedra(role) : canWriteClubContent(role);
  // Generar desde PDF (míster 22-12-2026): «más adelante solo será para algunos
  // usuarios» — HOY: quien escribe y NO es ANALYST (COACH_ADMIN y
  // PLATFORM_ADMIN). Cuando toque restringirlo más, es UNA línea aquí.
  const canImportPdf = canWrite && role !== "ANALYST";

  const openEditTask = (t: TaskCard) => {
    setTaskDetailId(null);
    setTaskEditor({ taskId: t.id });
  };

  /** Alta de sub-tarea desde el desplegable del tipo (árbol = lanzador) */
  const handleAddSubTarea = async (
    tipoId: string,
    name: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!canWrite) return { ok: false, error: "Tu rol no puede crear sub-tareas." };
    const res = await saveSubTarea({ family: tipoId, name });
    if (res.ok) {
      toast({ title: "Sub-tarea creada", description: name, duration: 2000 });
      startAddTransition(() => router.refresh());
      return { ok: true };
    }
    // El fallo NUNCA es silencioso (el árbol no pinta nada si res.ok=false).
    toast({ title: "No se pudo crear la sub-tarea", description: res.error, duration: 5000 });
    return { ok: false, error: res.error };
  };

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

  const openCreate = (preset?: { tipoId?: string; subTareaId?: string }) => {
    if (!canWrite) return;
    setTaskEditor({
      taskId: null,
      presetTipo: preset?.tipoId,
      presetSubTareaId: preset?.subTareaId,
    });
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-none border-b border-cream-border bg-white/85 backdrop-blur z-10">
        <header className="mx-auto max-w-5xl px-4 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-brand-600/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5 text-brand-600" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-[#6c8070] leading-tight truncate flex items-center gap-1.5">
                Pilar 1 · Biblioteca de Sabiduría (Consulta)
                {platform && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-violet-500/50 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-black text-[#6d28d9]">
                    <ShieldCheck className="w-3 h-3" aria-hidden /> Gestión Plataforma
                  </span>
                )}
              </p>
              <h1 className="text-base font-black text-peel leading-tight truncate">La Cátedra</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canWrite ? (
              <Link
                href="/dashboard/tareas"
                className="h-10 px-3.5 rounded-2xl bg-brand-600 hover:bg-brand text-white font-black text-xs sm:text-sm transition flex items-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
              >
                <Wrench className="w-4 h-4" aria-hidden /> Ir a Tareas
              </Link>
            ) : (
              <span
                className="rounded-xl border border-cream-border bg-white px-3 py-1.5 text-[11px] font-bold text-[#6c8070]"
                title="Tu rol (Analista) es de solo lectura en la biblioteca"
              >
                Solo lectura
              </span>
            )}
            {platform && userName && <UserMenu userName={userName} role={role} />}
          </div>
        </header>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain" aria-busy={busyAdd}>
        <div className="mx-auto max-w-5xl px-4 py-3">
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
        </div>
      </div>

      <TaskDetailSheet
        task={detailTask}
        canWrite={canWrite}
        platform={platform}
        onClose={() => setTaskDetailId(null)}
        onEdit={openEditTask}
      />

      {/* El editor vive del dato fresco (clave id:updatedAt): si otro usuario
          editó ESTA tarea, se remonta con el contenido nuevo; cambios en otras
          tareas NO lo remontan (el borrador sin guardar se queda). */}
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
