"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, ListTree, Plus, Sparkles, Wrench } from "lucide-react";
import type { Role } from "@/types/auth";
import { canWriteCatedra, canWriteClubContent } from "@/utils/permissions";
import type { LibraryData, TaskCard } from "@/components/library/types";
import { TaskEditor } from "@/components/library/task-editor";
import { TASK_TAXONOMY, TASK_FAMILY_IDS, TASK_FAMILY_COUNT } from "@/lib/task-taxonomy";

// ============================================================================
// TALLER DE TAREAS — LA CLASIFICACIÓN ES LA MISMA QUE BIBLIOTECA
// ----------------------------------------------------------------------------
// Petición del míster (captura de /dashboard/tareas): la clasificación de la
// sección Tareas debe ser LA MISMA que la de la Biblioteca — la taxonomía
// oficial (TASK_TAXONOMY: 5 categorías × familias oficiales, la que guarda
// Task.family y valida el server action) — y la creación de tareas ocurre
// DESDE esa clasificación: cada tarjeta de familia abre el editor ya
// clasificado (presetFamily). Los botones sueltos «Nueva tarea» y «Fabricar
// tarea» se retiran (tachados en la captura): la única puerta de entrada es
// la clasificación. Así toda tarea nace clasificada y aparece en el árbol
// correcto de la Biblioteca (antes, las familias inventadas locales caían a
// «Sin clasificar» porque el server action solo acepta ids oficiales).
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
    presetFamily?: string;
  } | null>(null);

  // Conteo REAL de tareas por familia oficial (los mismos números que pinta
  // el árbol de la Biblioteca: propia + Cátedra, según el tenant guard).
  const countByFamily = useMemo(() => {
    const map = new Map<string, number>();
    let fuera = 0;
    for (const t of data.tasks) {
      if (t.family && TASK_FAMILY_IDS.has(t.family)) {
        map.set(t.family, (map.get(t.family) ?? 0) + 1);
      } else {
        fuera += 1;
      }
    }
    return { map, fuera };
  }, [data.tasks]);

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
              <section
                className="rounded-2xl border border-emerald-500/30 bg-white p-4"
                data-testid="factory-intro"
              >
                <p className="text-[11px] font-black uppercase tracking-wide text-brand-600 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden /> Fabricación de tareas
                </p>
                <p className="text-sm font-bold text-peel mt-1">
                  Toda tarea se fabrica desde la clasificación oficial — la misma que la
                  Biblioteca: elige la familia y el editor se abre ya clasificado.
                </p>
                <p className="text-xs text-[#6c8070] mt-1">
                  Cada tarea guardada se incorpora automáticamente a Biblioteca y al motor de
                  sesiones, dentro de su familia.
                </p>
                {countByFamily.fuera > 0 && (
                  <p className="text-xs text-[#6c8070] mt-1" data-testid="factory-sin-familia">
                    {countByFamily.fuera} {countByFamily.fuera === 1 ? "tarea queda aún sin familia oficial; se clasifica al editarla" : "tareas quedan aún sin familia oficial; se clasifican al editarlas"}.
                  </p>
                )}
              </section>

              {/* ---------- CLASIFICACIÓN OFICIAL (la misma que Biblioteca) ---------- */}
              <section className="space-y-2" data-testid="factory-clasificacion">
                <p className="text-[11px] font-black uppercase tracking-wide text-[#6c8070] flex items-center gap-1.5 px-1">
                  <ListTree className="w-3.5 h-3.5" aria-hidden /> Clasificación oficial de la
                  Biblioteca
                </p>
                <p className="text-xs text-[#6c8070] px-1" data-testid="factory-clasificacion-sub">
                  La misma clasificación que la Biblioteca: {TASK_TAXONOMY.length} categorías ·{" "}
                  {TASK_FAMILY_COUNT} familias oficiales. Toca «Generar en esta familia» y el
                  editor se abre preconfigurado con ella.
                </p>
                {TASK_TAXONOMY.map((cat) => (
                  <div
                    key={cat.id}
                    className="rounded-2xl border border-cream-border bg-white p-3"
                    data-testid={`factory-cat-${cat.id}`}
                  >
                    <p className="text-[11px] font-black text-[#3d5844] flex items-center gap-1.5 flex-wrap">
                      <span aria-hidden>{cat.emoji}</span> {cat.label}
                      <span className="font-semibold text-[#6c8070] normal-case">· {cat.hint}</span>
                    </p>
                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {cat.families.map((fam) => {
                        const count = countByFamily.map.get(fam.id) ?? 0;
                        return (
                          <button
                            key={fam.id}
                            type="button"
                            onClick={() => openCreate(fam.id)}
                            data-testid={`factory-familia-${fam.id}`}
                            className="text-left rounded-2xl border border-cream-border bg-cream/60 hover:border-emerald-500/40 p-3 transition flex flex-col justify-between gap-2"
                          >
                            <div>
                              <p className="text-sm font-black text-peel">{fam.name}</p>
                              <p className="text-xs text-[#6c8070] mt-0.5 leading-snug">
                                {fam.descriptor}
                              </p>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="rounded-md bg-white border border-cream-border px-1.5 py-0.5 text-[10px] font-black text-[#3d5844]"
                                data-testid={`factory-familia-count-${fam.id}`}
                                aria-label={`${count} ${count === 1 ? "tarea" : "tareas"} en esta familia`}
                              >
                                {count} {count === 1 ? "tarea" : "tareas"}
                              </span>
                              <span className="text-[11px] font-bold text-brand-600 inline-flex items-center gap-1">
                                <Plus className="w-3.5 h-3.5" aria-hidden /> Generar en esta familia
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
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
