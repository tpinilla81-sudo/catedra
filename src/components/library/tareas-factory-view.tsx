"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown, ListTree, Wrench } from "lucide-react";
import type { Role } from "@/types/auth";
import { canWriteCatedra, canWriteClubContent } from "@/utils/permissions";
import type { LibraryData, TaskCard } from "@/components/library/types";
import { TaskEditor } from "@/components/library/task-editor";
import { TASK_TAXONOMY, TASK_FAMILY_COUNT, canonicalFamilyId } from "@/lib/task-taxonomy";

// ============================================================================
// TALLER DE TAREAS — LANZADOR A GOLPE DE VISTA, CLASIFICACIÓN PRINCIPAL = FORMAS
// ----------------------------------------------------------------------------
// Petición del míster (mapa de su método): «la clasificación principal es la
// integrada globales. las demás están dentro de cada una de estas». El
// lanzador sigue siendo compacto (a golpe de vista, accesos directos a la
// creación) pero AHORA ORDENA COMO EL MÉTODO: 7 filas = las 7 FORMAS
// INTEGRADAS O GLOBALES (Juegos de posición · Conservación · Rondos ·
// Reducidos · Condicionados · Situaciones reales · Balón parado — el mismo
// orden que el mapa y que el árbol de la Biblioteca) y DENTRO de cada fila
// sus 4 chips de dimensión (Físicas · Técnicas · Tácticas · Psicológicas).
// EL CHIP ENTERO ES EL BOTÓN: un clic abre el editor YA clasificado
// (presetFamily <FORMA>_<DIM>). El descriptor va al tooltip (hover) y el
// contador de tareas REAL viaja dentro del chip. Las tareas aún sin familia
// (o con familia legacy sin lugar inequívoco) quedan en UN único chip rojo
// arriba que despliega sus títulos a un clic para clasificarlas (abre el
// editor de esa tarea — se clasifica al editarla). Los botones sueltos
// «Nueva tarea» / «Fabricar tarea» siguen sin existir.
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
  const [sinFamiliaAbierto, setSinFamiliaAbierto] = useState(false);

  // Conteo REAL de tareas por familia oficial (los mismos números que pinta
  // el árbol de la Biblioteca: propia + Cátedra, según el tenant guard).
  // Las familias legacy se canonicalizan EN LECTURA (canonicalFamilyId) para
  // que una tarea guardada con id antiguo cuente en su lugar nuevo.
  const { map, sinFamilia } = useMemo(() => {
    const m = new Map<string, number>();
    const sin: TaskCard[] = [];
    for (const t of data.tasks) {
      const fam = canonicalFamilyId(t.family);
      if (fam) {
        m.set(fam, (m.get(fam) ?? 0) + 1);
      } else {
        sin.push(t);
      }
    }
    return { map: m, sinFamilia: sin };
  }, [data.tasks]);

  const openCreate = (presetFamily?: string) => {
    if (!canWrite) return;
    setTaskEditor({ task: null, presetFamily });
  };

  const openClasificar = (t: TaskCard) => {
    if (!canWrite) return;
    setTaskEditor({ task: t });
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
        <div className="mx-auto max-w-5xl px-4 py-3 space-y-2.5">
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
            <section className="space-y-2.5" data-testid="factory-clasificacion">
              {/* Línea única: sin banners ni textos largos */}
              <div className="flex items-center justify-between gap-2 flex-wrap px-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070] inline-flex items-center gap-1.5">
                  <ListTree className="w-3.5 h-3.5" aria-hidden /> Crea desde la clasificación
                </p>
                <p
                  className="text-[11px] font-semibold text-[#6c8070]"
                  data-testid="factory-clasificacion-sub"
                >
                  La misma clasificación que la Biblioteca ·{" "}
                  {TASK_TAXONOMY.length} formas integradas o globales · {TASK_FAMILY_COUNT} familias
                  (las 4 dimensiones dentro de cada forma) · toca una familia y el editor se abre ya
                  clasificado
                </p>
              </div>

              {/* ---------- Sin familia: UN chip rojo, lista a un clic ---------- */}
              {sinFamilia.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setSinFamiliaAbierto((v) => !v)}
                    aria-expanded={sinFamiliaAbierto}
                    title="Toca para ver las tareas sin familia y clasificarlas al editarlas"
                    data-testid="factory-sin-familia"
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-500/20 transition"
                  >
                    Sin familia · {sinFamilia.length}
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition ${sinFamiliaAbierto ? "rotate-180" : ""}`}
                      aria-hidden
                    />
                  </button>
                  {sinFamiliaAbierto && (
                    <div
                      className="mt-1.5 flex flex-wrap gap-1.5 pl-1"
                      data-testid="factory-sin-familia-lista"
                    >
                      {sinFamilia.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          title="Abrir en el editor para clasificarla"
                          onClick={() => openClasificar(t)}
                          className="max-w-full truncate rounded-full border border-cream-border bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3d5844] hover:border-rose-500/50 hover:text-rose-700 transition"
                        >
                          {t.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ---------- Clasificación principal: 7 formas, dimensiones dentro ---------- */}
              {TASK_TAXONOMY.map((cat) => (
                <div
                  key={cat.id}
                  className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5"
                  data-testid={`factory-cat-${cat.id}`}
                >
                  <p className="w-full sm:w-auto sm:min-w-[13rem] text-[11px] font-black uppercase tracking-widest text-[#3d5844] inline-flex items-center gap-1.5 px-1">
                    <span aria-hidden>{cat.emoji}</span> {cat.label}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {cat.families.map((fam) => {
                      const count = map.get(fam.id) ?? 0;
                      return (
                        <button
                          key={fam.id}
                          type="button"
                          title={`${cat.label} · ${fam.name} — ${fam.descriptor}`}
                          onClick={() => openCreate(fam.id)}
                          data-testid={`factory-familia-${fam.id}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-cream-border bg-white px-3 py-1.5 text-xs font-bold text-[#3d5844] hover:border-brand-600 hover:bg-brand-600/5 hover:text-brand-700 transition"
                        >
                          {fam.name}
                          <span
                            data-testid={`factory-familia-count-${fam.id}`}
                            aria-label={`${count} ${count === 1 ? "tarea" : "tareas"} en esta familia`}
                            className={`rounded-full px-1.5 py-px text-[10px] font-black ${
                              count > 0
                                ? "bg-brand-600 text-white"
                                : "bg-cream-dark text-[#6c8070]"
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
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
