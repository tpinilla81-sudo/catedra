"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, FolderPlus, Plus } from "lucide-react";
import { TASK_TIPOS, taskTipoMeta } from "@/lib/task-taxonomy";
import type { LibraryData, SubTareaNode, TaskCard } from "@/components/library/types";
import { TaskEditor } from "@/components/library/task-editor";

type EditorState =
  | { mode: "closed" }
  | { mode: "edit"; task: TaskCard }
  | {
      mode: "create";
      presetTipo: string;
      presetSubTareaId: string;
      lockClassification: boolean;
    };

const DEFAULT_SUBTAREAS_BY_FAMILY: Record<string, Array<{ id: string; name: string }>> = {
  activacion: [
    { id: "sub-act-movilidad", name: "Movilidad articular y activación neuromuscular" },
    { id: "sub-act-rondo", name: "Rondos y conservación en espacios reducidos" },
    { id: "sub-act-coordinacion", name: "Coordinación, apoyos y orientación corporal" },
  ],
  fase_ofensiva: [
    { id: "sub-of-salida", name: "Salida de balón y superación de líneas" },
    { id: "sub-of-progresion", name: "Progresión y ocupación de carriles" },
    { id: "sub-of-finalizacion", name: "Finalización y ataque en último tercio" },
  ],
  transicion_ofensiva: [
    { id: "sub-to-contra", name: "Contraataque rápido y verticalidad" },
    { id: "sub-to-espacios", name: "Ataque a espacios libres tras robo" },
  ],
  fase_defensiva: [
    { id: "sub-def-bloque", name: "Organización de bloque y basculaciones" },
    { id: "sub-def-presion", name: "Presión tras pérdida y recuperación" },
    { id: "sub-def-area", name: "Defensa de área y duelos individuales" },
  ],
  transicion_defensiva: [
    { id: "sub-td-replegar", name: "Replegar y cerrar carriles centrales" },
    { id: "sub-td-coberturas", name: "Coberturas, permutas y temporización" },
  ],
  abp: [
    { id: "sub-abp-of", name: "Acciones a balón parado ofensivas" },
    { id: "sub-abp-def", name: "Acciones a balón parado defensivas" },
  ],
  fisico: [
    { id: "sub-fis-fuerza", name: "Fuerza aplicada y prevención" },
    { id: "sub-fis-resistencia", name: "Resistencia específica y cambios de ritmo" },
  ],
};

function mergeWithDefaultSubTareas(incoming: SubTareaNode[]): SubTareaNode[] {
  const merged: SubTareaNode[] = [];
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();

  for (const item of incoming) {
    const key = `${item.family}::${item.name.trim().toLowerCase()}`;
    if (seenIds.has(item.id) || seenKeys.has(key)) continue;
    seenIds.add(item.id);
    seenKeys.add(key);
    merged.push(item);
  }

  for (const tipo of TASK_TIPOS) {
    const defaults = DEFAULT_SUBTAREAS_BY_FAMILY[tipo.id] ?? [];
    for (const def of defaults) {
      const key = `${tipo.id}::${def.name.trim().toLowerCase()}`;
      if (seenIds.has(def.id) || seenKeys.has(key)) continue;
      seenIds.add(def.id);
      seenKeys.add(key);
      merged.push({
        id: def.id,
        family: tipo.id,
        name: def.name,
      });
    }
  }

  return merged;
}

export function TaskTree({
  tasks,
  subTareas,
  subprinciples,
  platform = false,
}: {
  tasks: TaskCard[];
  subTareas: SubTareaNode[];
  subprinciples: LibraryData["subprinciples"];
  platform?: boolean;
}) {
  const [expandedFamilies, setExpandedFamilies] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    for (const tipo of TASK_TIPOS) map[tipo.id] = true;
    return map;
  });

  const [localSubTareas, setLocalSubTareas] = useState<SubTareaNode[]>(() =>
    mergeWithDefaultSubTareas(subTareas),
  );
  const [creatingSubTareaFor, setCreatingSubTareaFor] = useState<string | null>(null);
  const [newSubTareaName, setNewSubTareaName] = useState("");
  const [editorState, setEditorState] = useState<EditorState>({ mode: "closed" });

  useEffect(() => {
    setLocalSubTareas((prev) => {
      const customOnly = prev.filter(
        (item) =>
          !subTareas.some((s) => s.id === item.id) &&
          !Object.values(DEFAULT_SUBTAREAS_BY_FAMILY)
            .flat()
            .some((d) => d.id === item.id),
      );
      return mergeWithDefaultSubTareas([...subTareas, ...customOnly]);
    });
  }, [subTareas]);

  const tasksBySubTarea = useMemo(() => {
    const map = new Map<string, TaskCard[]>();
    for (const t of tasks) {
      if (!t.subTareaId) continue;
      const list = map.get(t.subTareaId) ?? [];
      list.push(t);
      map.set(t.subTareaId, list);
    }
    return map;
  }, [tasks]);

  const toggleFamily = (familyId: string) => {
    setExpandedFamilies((prev) => ({ ...prev, [familyId]: !(prev[familyId] ?? true) }));
  };

  const handleAddSubTarea = (familyId: string) => {
    const clean = newSubTareaName.trim();
    if (!clean) return;
    const node: SubTareaNode = {
      id: `sub-${familyId}-${Date.now()}`,
      family: familyId,
      name: clean,
    };
    setLocalSubTareas((prev) => [...prev, node]);
    setNewSubTareaName("");
    setCreatingSubTareaFor(null);
    setExpandedFamilies((prev) => ({ ...prev, [familyId]: true }));
  };

  return (
    <div className="space-y-3">
      {/* Sin botón global de "+ Nueva tarea" en la cabecera */}
      <div className="flex items-center justify-between border-b border-[#1c2b36]/20 pb-2">
        <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-[#1c2b36]">
          Biblioteca de tareas por organización y subtarea
        </h2>
        <span className="text-xs font-semibold text-[#4b6050]">
          {tasks.length} tareas · {localSubTareas.length} subtareas
        </span>
      </div>

      <div className="space-y-2.5">
        {TASK_TIPOS.map((tipo) => {
          const meta = taskTipoMeta(tipo.id) ?? tipo;
          const isOpen = expandedFamilies[tipo.id] ?? true;
          const familySubTareas = localSubTareas.filter((s) => s.family === tipo.id);

          return (
            <section
              key={tipo.id}
              className="rounded-xl border-2 border-[#1c2b36] bg-white overflow-hidden"
            >
              {/* Cabecera de organización principal: SOLO añadir subtarea (sin "+ Tarea") */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#f4f1e6] px-3.5 py-2.5 border-b border-[#1c2b36]/20">
                <button
                  type="button"
                  onClick={() => toggleFamily(tipo.id)}
                  className="flex items-center gap-2 text-left font-black text-sm text-[#1c2b36]"
                >
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 shrink-0" aria-hidden />
                  ) : (
                    <ChevronRight className="w-4 h-4 shrink-0" aria-hidden />
                  )}
                  <span aria-hidden>{meta.emoji}</span>
                  <span>{meta.name}</span>
                  <span className="text-[11px] font-semibold text-[#4b6050]">
                    ({familySubTareas.length} subtareas)
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCreatingSubTareaFor((prev) => (prev === tipo.id ? null : tipo.id));
                    setNewSubTareaName("");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#1c2b36]/40 bg-white px-2.5 py-1 text-xs font-bold text-[#2a4630] hover:bg-[#fcfaf3]"
                >
                  <FolderPlus className="w-3.5 h-3.5" aria-hidden />
                  + Subtarea
                </button>
              </div>

              {creatingSubTareaFor === tipo.id && (
                <div className="flex flex-wrap items-center gap-2 bg-[#fcfaf3] px-3.5 py-2 border-b border-[#e3dec8]">
                  <input
                    value={newSubTareaName}
                    onChange={(e) => setNewSubTareaName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddSubTarea(tipo.id))}
                    placeholder="Nombre de la subtarea (ej. Tarea de ubicación y ocupación espacial)"
                    className="flex-1 min-w-[220px] rounded-lg border border-[#d6d0b8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c2b36]"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSubTarea(tipo.id)}
                    className="rounded-lg bg-[#2a4630] px-3 py-1.5 text-xs font-black text-white"
                  >
                    Guardar subtarea
                  </button>
                </div>
              )}

              {isOpen && (
                <div className="divide-y divide-[#e3dec8]">
                  {familySubTareas.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-[#6c8070] flex items-center justify-between gap-2">
                      <span>No hay subtareas en {meta.name}. Añade una subtarea para poder crear tareas.</span>
                    </div>
                  ) : (
                    familySubTareas.map((sub) => {
                      const subTasks = tasksBySubTarea.get(sub.id) ?? [];

                      return (
                        <div key={sub.id} className="px-4 py-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-black text-[#1c2b36]">{sub.name}</p>
                              <p className="text-[11px] text-[#6c8070]">{subTasks.length} tareas</p>
                            </div>

                            {/* ÚNICO lugar con "+ Tarea": dentro de cada subtarea */}
                            <button
                              type="button"
                              onClick={() =>
                                setEditorState({
                                  mode: "create",
                                  presetTipo: tipo.id,
                                  presetSubTareaId: sub.id,
                                  lockClassification: true,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-black text-white hover:bg-brand"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden />
                              + Tarea
                            </button>
                          </div>

                          {subTasks.length > 0 && (
                            <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 pl-2">
                              {subTasks.map((t) => (
                                <li key={t.id}>
                                  <button
                                    type="button"
                                    onClick={() => setEditorState({ mode: "edit", task: t })}
                                    className="w-full text-left rounded-lg border border-[#e3dec8] bg-[#fcfaf3] px-3 py-2 text-xs font-bold text-[#1c2b36] hover:border-[#2a4630]"
                                  >
                                    {t.title}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {editorState.mode !== "closed" && (
        <TaskEditor
          key={
            editorState.mode === "edit"
              ? `edit-${editorState.task.id}`
              : `create-${editorState.presetTipo}-${editorState.presetSubTareaId}`
          }
          task={editorState.mode === "edit" ? editorState.task : null}
          presetTipo={editorState.mode === "create" ? editorState.presetTipo : undefined}
          presetSubTareaId={editorState.mode === "create" ? editorState.presetSubTareaId : undefined}
          lockClassification={editorState.mode === "create" ? editorState.lockClassification : false}
          subTareas={localSubTareas}
          subprinciples={subprinciples}
          platform={platform}
          onClose={() => setEditorState({ mode: "closed" })}
        />
      )}
    </div>
  );
}
