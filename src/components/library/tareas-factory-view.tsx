"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, Layers, Plus, Sparkles, Wrench } from "lucide-react";
import type { Role } from "@/types/auth";
import { canWriteCatedra, canWriteClubContent } from "@/utils/permissions";
import type { LibraryData, TaskCard } from "@/components/library/types";
import { TaskEditor } from "@/components/library/task-editor";

const FAMILIES = [
  { id: "RONDO_POSESION", label: "Rondos y Posesión", hint: "Conservación, líneas de pase y perfil" },
  { id: "OLEADA_FINALIZACION", label: "Oleadas y Finalización", hint: "Ataque rápido, amplitud y remate" },
  { id: "BLOQUE_TRANSICION", label: "Transiciones y Presión", hint: "Pérdida/recuperación y basculación" },
  { id: "ACCION_COMBINADA", label: "Acciones Combinadas", hint: "Circuito técnico-táctico con finalización" },
  { id: "PARTIDO_CONDICIONADO", label: "Partidos Condicionados", hint: "Juego real con reglas de provocación" },
];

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
    presetFamily?: string;
  } | null>(null);

  const openCreate = (presetFamily?: string) => {
    if (!canWrite) return;
    setTaskEditor({ task: null, presetFamily });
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
                Taller de Diseño · Generación y Alta de Tareas
              </p>
              <h1 className="text-base font-black text-peel leading-tight truncate">
                Tareas
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/dashboard/library"
              className="h-10 px-3 rounded-2xl border border-cream-border bg-white hover:bg-cream-dark/50 text-[#3d5844] font-bold text-xs sm:text-sm transition flex items-center gap-1.5"
            >
              <BookOpen className="w-4 h-4 text-brand-600" aria-hidden /> Ver Biblioteca
            </Link>
            {canWrite && (
              <button
                type="button"
                onClick={() => openCreate()}
                className="h-10 px-4 rounded-2xl bg-brand-600 hover:bg-brand text-white font-black text-xs sm:text-sm transition flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" aria-hidden /> Nueva tarea
              </button>
            )}
          </div>
        </header>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-5xl px-4 py-3 space-y-3">
          {!canWrite ? (
            <div className="rounded-2xl border border-cream-border bg-white p-5 text-center space-y-2">
              <p className="text-sm font-bold text-peel">
                Tu rol actual no tiene permisos para crear o generar tareas.
              </p>
              <p className="text-xs text-[#6c8070]">
                Puedes consultar el catálogo completo en la pestaña Biblioteca.
              </p>
            </div>
          ) : (
            <>
              <section className="rounded-2xl border border-emerald-500/30 bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[11px] font-black uppercase tracking-wide text-brand-600 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden /> Fabricación de tareas
                  </p>
                  <p className="text-sm font-bold text-peel">
                    Crea una tarea desde cero o elige una familia para abrir el editor preconfigurado.
                  </p>
                  <p className="text-xs text-[#6c8070]">
                    Cada tarea guardada se incorpora automáticamente a Biblioteca y al motor de sesiones.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openCreate()}
                  className="shrink-0 h-11 px-4 rounded-2xl bg-brand-600 hover:bg-brand text-white font-black text-sm transition flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" aria-hidden /> Fabricar tarea
                </button>
              </section>

              <section className="space-y-2">
                <p className="text-[11px] font-black uppercase tracking-wide text-[#6c8070] flex items-center gap-1.5 px-1">
                  <Layers className="w-3.5 h-3.5" aria-hidden /> Generar por familia de tarea
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {FAMILIES.map((fam) => (
                    <button
                      key={fam.id}
                      type="button"
                      onClick={() => openCreate(fam.id)}
                      className="text-left rounded-2xl border border-cream-border bg-white hover:border-emerald-500/40 p-3 transition flex flex-col justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-black text-peel">{fam.label}</p>
                        <p className="text-xs text-[#6c8070] mt-0.5 leading-snug">{fam.hint}</p>
                      </div>
                      <span className="text-[11px] font-bold text-brand-600 inline-flex items-center gap-1">
                        <Plus className="w-3.5 h-3.5" aria-hidden /> Generar en esta familia
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>

      {taskEditor && (
        <TaskEditor
          task={taskEditor.task}
          presetFamily={taskEditor.presetFamily}
          subprinciples={data.subprinciples}
          platform={platform}
          onClose={() => setTaskEditor(null)}
        />
      )}
    </div>
  );
}
