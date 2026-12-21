"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, FolderPlus, Plus, Trash2 } from "lucide-react";
import { TASK_TIPOS, canonicalFamilyId, taskTipoMeta } from "@/lib/task-taxonomy";
import type { LibraryData, SubTareaNode, TaskCard } from "@/components/library/types";
import { TaskEditor } from "@/components/library/task-editor";

export type TreeCreatePreset = {
  family: string;
  subTareaId: string;
  subTareaName?: string;
  lockClassification?: boolean;
};

type EditorState =
  | { mode: "closed" }
  | { mode: "edit"; task: TaskCard }
  | {
      mode: "create";
      presetTipo: string;
      presetSubTareaId: string;
      lockClassification: boolean;
    };

type DefaultSection = {
  id: string;
  name: string;
  parentId?: string;
  aliases: string[];
  subTareas: string[];
};

const METHODOLOGY_SECTIONS: DefaultSection[] = [
  {
    id: "activacion",
    name: "ACTIVACIÓN",
    aliases: ["activacion", "activation", "calentamiento", "cal"],
    subTareas: [],
  },
  {
    id: "coordinacion",
    name: "COORDINACIÓN Y JUEGOS LÚDICOS",
    // El id NO lleva guion: los slugs sub-<sección>-<nombre> que el árbol
    // manda al action cortan en el PRIMER guion (resolverSubTareaCanonica).
    aliases: ["coordinacion", "coordinacion-ludicos", "coordinacion_ludicos", "juegos_ludicos", "ludicos"],
    subTareas: [],
  },
  {
    id: "fase_ofensiva",
    name: "FASE OFENSIVA",
    aliases: ["fase_ofensiva", "fase-ofensiva", "ofensiva"],
    subTareas: [],
  },
  {
    id: "juegos_posicion",
    name: "JUEGOS DE POSICIÓN",
    parentId: "fase_ofensiva",
    aliases: ["juegos_posicion", "juegos-de-posicion", "posicion", "jdp"],
    subTareas: [
      "Tareas de ubicación y ocupación espacial",
      "Tareas de establecimiento de relaciones posicionales",
      "Tareas de movilidad y reorganización posicional",
      "Tareas de progresión y superación de líneas",
      "Tareas de ocupación y organización en zonas de finalización",
      "Tareas de generación y aprovechamiento de ventajas",
      "Tareas de mantenimiento del equilibrio ofensivo",
      "Tareas de reproducción del modelo ofensivo",
    ],
  },
  {
    id: "juegos_posesion",
    name: "JUEGOS DE POSESIÓN",
    parentId: "fase_ofensiva",
    aliases: ["juegos_posesion", "juegos-de-posesion", "posesion", "jdp_posesion"],
    subTareas: [
      "Conservación básica",
      "Conservación colectiva",
      "Conservación con superioridad",
      "Conservación espacial",
      "Conservación posicional",
      "Conservación y progresión",
      "Conservación y profundidad",
      "Conservación y finalización",
      "Conservación y transición",
    ],
  },
  {
    id: "juegos_progresion",
    name: "JUEGOS DE PROGRESIÓN",
    parentId: "fase_ofensiva",
    aliases: ["juegos_progresion", "juegos-de-progresion", "progresion"],
    subTareas: [
      "Tareas de conservación y circulación",
      "Tareas de superación de líneas",
      "Tareas de progresión vertical",
      "Tareas de progresión por los espacios",
      "Tareas de progresión ante oposición",
      "Tareas de aplicación al modelo de juego",
    ],
  },
  {
    id: "juegos_finalizacion",
    name: "JUEGOS DE FINALIZACIÓN",
    parentId: "fase_ofensiva",
    aliases: ["juegos_finalizacion", "juegos-de-finalizacion", "finalizacion"],
    subTareas: [
      "Tareas de finalización analítica",
      "Tareas de finalización con oposición pasiva o condicionada",
      "Tareas de finalización con oposición activa",
      "Tareas de finalización en situaciones combinativas",
      "Tareas de finalización contextualizadas en el juego",
    ],
  },
  {
    id: "transicion_defensiva",
    name: "TRANSICIÓN DEFENSIVA",
    aliases: ["transicion_defensiva", "transicion-defensiva", "td"],
    subTareas: [],
  },
  {
    id: "fase_defensiva",
    name: "FASE DEFENSIVA",
    aliases: ["fase_defensiva", "fase-defensiva", "defensiva"],
    subTareas: [
      "Tareas de ocupación y distribución espacial defensiva",
      "Tareas de establecimiento de relaciones defensivas",
      "Tareas de movilidad y basculación colectiva",
      "Tareas de presión y orientación defensiva",
      "Tareas de protección de espacios y portería",
      "Tareas de control y vigilancia del adversario",
      "Tareas de equilibrio y seguridad defensiva",
      "Tareas de reproducción del modelo defensivo",
    ],
  },
  {
    id: "transicion_ofensiva",
    name: "TRANSICIÓN OFENSIVA",
    aliases: ["transicion_ofensiva", "transicion-ofensiva", "to"],
    subTareas: [],
  },
  {
    id: "rondos",
    name: "RONDOS",
    aliases: ["rondos", "rondo"],
    subTareas: [
      "Rondo básico o tradicional",
      "Rondo posicional",
      "Rondo de transición",
      "Rondo direccional",
      "Rondo con finalización",
      "Rondo competitivo",
      "Rondo táctico",
    ],
  },
  {
    id: "ssg",
    name: "TAREAS EN ESPACIOS REDUCIDOS (SSG)",
    aliases: ["ssg", "espacios_reducidos", "espacios-reducidos", "erd"],
    subTareas: [],
  },
  {
    id: "partidos_condicionados",
    name: "PARTIDOS CONDICIONADOS",
    aliases: ["partidos_condicionados", "partidos-condicionados", "pc"],
    subTareas: [],
  },
  {
    id: "abp",
    name: "TAREAS PARA A.B.P.",
    aliases: ["abp", "balon_parado", "balon-parado", "estrategia"],
    subTareas: [
      "SAQUE DE ESQUINA",
      "FALTA FRONTAL",
      "FALTA ESCORADA",
      "FALTA LATERAL",
      "SAQUE DE BANDA",
    ],
  },
];

function normalizeKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function resolveSectionId(rawFamily: string): string {
  const norm = normalizeKey(rawFamily);
  for (const section of METHODOLOGY_SECTIONS) {
    if (normalizeKey(section.id) === norm || normalizeKey(section.name) === norm) {
      return section.id;
    }
    if (section.aliases.some((alias) => normalizeKey(alias) === norm)) {
      return section.id;
    }
  }
  return rawFamily;
}

function slugSubTareaId(sectionId: string, name: string): string {
  const slug = normalizeKey(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `sub-${sectionId}-${slug}`;
}

function buildInitialSubTareas(incoming: SubTareaNode[]): SubTareaNode[] {
  const result: SubTareaNode[] = [];
  const seenIds = new Set<string>();
  const seenNamesBySection = new Set<string>();

  for (const section of METHODOLOGY_SECTIONS) {
    for (const subName of section.subTareas) {
      const dedupeKey = `${section.id}::${normalizeKey(subName)}`;
      if (seenNamesBySection.has(dedupeKey)) continue;
      // Si la BD ya tiene la fila de esa sub-tarea canónica (mismo nombre en
      // el mismo tipo), el nodo usa SU id real: las tareas se cuentan en la
      // fila correcta y «+ Tarea» manda un id que el action encuentra. El id
      // slug (sub-<sección>-<nombre>) solo queda para filas aún no creadas.
      // La familia llega canonicalizada a nivel de TIPO desde la página, así
      // que la sección exacta puede no coincidir: basta con que la fila y la
      // sección canónica caigan en el mismo tipo (fase-ofensiva, rondos…).
      const dbRow = incoming.find(
        (item) =>
          normalizeKey(item.name) === normalizeKey(subName) &&
          (resolveSectionId(item.family) === section.id ||
            canonicalFamilyId(section.id) === canonicalFamilyId(item.family)),
      );
      const node: SubTareaNode = dbRow
        ? { ...dbRow, family: section.id, name: subName }
        : { id: slugSubTareaId(section.id, subName), family: section.id, name: subName };
      seenIds.add(node.id);
      seenNamesBySection.add(dedupeKey);
      result.push(node);
    }
  }

  for (const item of incoming) {
    const resolvedFamily = resolveSectionId(item.family);
    const dedupeKey = `${resolvedFamily}::${normalizeKey(item.name)}`;
    if (seenIds.has(item.id) || seenNamesBySection.has(dedupeKey)) continue;
    seenIds.add(item.id);
    seenNamesBySection.add(dedupeKey);
    result.push({ ...item, family: resolvedFamily });
  }

  return result;
}

export function TasksTree({
  tasks,
  subTareas,
  subprinciples,
  platform = false,
  canCreate = true,
  onSelectTask,
  onOpenTask,
  onCreateTask,
  onAddSubTarea,
  onDeleteSubTarea,
}: {
  tasks: TaskCard[];
  subTareas: SubTareaNode[];
  subprinciples?: LibraryData["subprinciples"];
  platform?: boolean;
  canCreate?: boolean;
  onSelectTask?: (task: TaskCard) => void;
  onOpenTask?: (task: TaskCard) => void;
  onCreateTask?: (preset?: TreeCreatePreset) => void;
  onAddSubTarea?: (tipoId: string, name: string) => Promise<{ ok: boolean; error?: string }>;
  onDeleteSubTarea?: (id: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const sections = useMemo(() => {
    const knownIds = new Set(METHODOLOGY_SECTIONS.map((s) => s.id));
    const extraSections: DefaultSection[] = [];

    for (const tipo of TASK_TIPOS) {
      const resolved = resolveSectionId(tipo.id);
      if (!knownIds.has(resolved)) {
        knownIds.add(resolved);
        extraSections.push({
          id: resolved,
          name: tipo.name,
          aliases: [tipo.id],
          subTareas: [],
        });
      }
    }

    return [...METHODOLOGY_SECTIONS, ...extraSections];
  }, []);

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [localSubTareas, setLocalSubTareas] = useState<SubTareaNode[]>(() =>
    buildInitialSubTareas(subTareas),
  );
  const [creatingSubTareaFor, setCreatingSubTareaFor] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newSubTareaName, setNewSubTareaName] = useState("");
  const [savingSubTarea, setSavingSubTarea] = useState(false);
  const [editorState, setEditorState] = useState<EditorState>({ mode: "closed" });

  useEffect(() => {
    setLocalSubTareas((prev) => {
      const incomingIds = new Set(subTareas.map((s) => s.id));
      const defaultIds = new Set(
        METHODOLOGY_SECTIONS.flatMap((sec) =>
          sec.subTareas.map((name) => slugSubTareaId(sec.id, name)),
        ),
      );
      const userAdded = prev.filter(
        (item) => !incomingIds.has(item.id) && !defaultIds.has(item.id),
      );
      return buildInitialSubTareas([...subTareas, ...userAdded]);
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

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  const closeAllSections = () => {
    setExpandedSections({});
    setCreatingSubTareaFor(null);
  };

  const hasOpenSections = Object.values(expandedSections).some(Boolean);

  const handleAddSubTarea = async (sectionId: string) => {
    const clean = newSubTareaName.trim();
    if (!clean || savingSubTarea) return;

    setSavingSubTarea(true);
    try {
      if (onAddSubTarea) {
        const res = await onAddSubTarea(sectionId, clean);
        if (!res.ok) return;
      }
      const node: SubTareaNode = {
        id: `sub-${sectionId}-${Date.now()}`,
        family: sectionId,
        name: clean,
      };
      setLocalSubTareas((prev) => [...prev, node]);
      setNewSubTareaName("");
      setCreatingSubTareaFor(null);
      setExpandedSections((prev) => ({ ...prev, [sectionId]: true }));
    } finally {
      setSavingSubTarea(false);
    }
  };

  const handleDeleteSubTarea = async (id: string) => {
    if (onDeleteSubTarea) {
      const res = await onDeleteSubTarea(id);
      if (!res.ok) return;
    }
    setLocalSubTareas((prev) => prev.filter((item) => item.id !== id));
  };

  const handleTaskClick = (task: TaskCard) => {
    if (onOpenTask) onOpenTask(task);
    else if (onSelectTask) onSelectTask(task);
    else setEditorState({ mode: "edit", task });
  };

  const handleCreateFromSubTarea = (sectionId: string, sub: SubTareaNode) => {
    const preset: TreeCreatePreset = {
      family: sectionId,
      subTareaId: sub.id,
      subTareaName: sub.name,
      lockClassification: true,
    };
    if (onCreateTask) onCreateTask(preset);
    else {
      setEditorState({
        mode: "create",
        presetTipo: preset.family,
        presetSubTareaId: preset.subTareaId,
        lockClassification: true,
      });
    }
  };

  const renderSectionCard = (section: DefaultSection, isNested = false) => {
    const taxonomyMeta = taskTipoMeta(section.id);
    const isOpen = Boolean(expandedSections[section.id]);
    const sectionSubTareas = localSubTareas.filter(
      (s) => resolveSectionId(s.family) === section.id,
    );
    const childSections = sections.filter((s) => s.parentId === section.id);

    return (
      <section
        key={section.id}
        className={`rounded-xl border-2 border-[#1c2b36] bg-white overflow-hidden ${
          isNested ? "border-[#1c2b36]/70" : ""
        }`}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[#1c2b36]/20 ${
            isNested ? "bg-[#fcfaf3]" : "bg-[#f4f1e6]"
          }`}
        >
          <button
            type="button"
            onClick={() => toggleSection(section.id)}
            className="flex items-center gap-2 text-left font-black text-sm text-[#1c2b36]"
          >
            {isOpen ? (
              <ChevronDown className="w-4 h-4 shrink-0" aria-hidden />
            ) : (
              <ChevronRight className="w-4 h-4 shrink-0" aria-hidden />
            )}
            {taxonomyMeta?.emoji ? <span aria-hidden>{taxonomyMeta.emoji}</span> : null}
            <span>{section.name}</span>
            <span className="text-[11px] font-semibold text-[#4b6050]">
              ({sectionSubTareas.length} subtareas)
            </span>
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setCreatingSubTareaFor((prev) => (prev === section.id ? null : section.id));
                setNewSubTareaName("");
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#1c2b36]/40 bg-white px-2.5 py-1 text-xs font-bold text-[#2a4630] hover:bg-[#fcfaf3]"
            >
              <FolderPlus className="w-3.5 h-3.5" aria-hidden />
              + Subtarea
            </button>
          )}
        </div>

        {canCreate && creatingSubTareaFor === section.id && (
          <div className="flex flex-wrap items-center gap-2 bg-[#fcfaf3] px-3.5 py-2 border-b border-[#e3dec8]">
            <input
              value={newSubTareaName}
              onChange={(e) => setNewSubTareaName(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" && (e.preventDefault(), void handleAddSubTarea(section.id))
              }
              placeholder="Nombre de la subtarea"
              className="flex-1 min-w-[220px] rounded-lg border border-[#d6d0b8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c2b36]"
            />
            <button
              type="button"
              disabled={savingSubTarea}
              onClick={() => void handleAddSubTarea(section.id)}
              className="rounded-lg bg-[#2a4630] px-3 py-1.5 text-xs font-black text-white disabled:opacity-60"
            >
              Guardar subtarea
            </button>
          </div>
        )}

        {isOpen && (
          <div className="divide-y divide-[#e3dec8]">
            {childSections.length > 0 && (
              <div className="p-3 space-y-2.5 bg-[#faf8f1]">
                {childSections.map((child) => renderSectionCard(child, true))}
              </div>
            )}

            {sectionSubTareas.length === 0 && childSections.length === 0 ? (
              <div className="px-4 py-3 text-xs text-[#6c8070]">
                Sin subtareas predefinidas en {section.name}. Puedes añadir una con + Subtarea.
              </div>
            ) : (
              sectionSubTareas.map((sub) => {
                const subTasks = tasksBySubTarea.get(sub.id) ?? [];
                // Míster 21-12-2026: borrar sub-tareas SOLO las creadas por él
                // (clubId = su club). Las sembradas de la Cátedra (clubId null)
                // y los defaults de la taxonomía (sin clubId) NO se dejan
                // borrar — y el action lo refuerza también en el servidor.
                const esPropia = Boolean(sub.clubId);

                return (
                  <div key={sub.id} className="px-4 py-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-black text-[#1c2b36]">{sub.name}</p>
                        <p className="text-[11px] text-[#6c8070]">{subTasks.length} tareas</p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {canCreate && (
                          <button
                            type="button"
                            onClick={() => handleCreateFromSubTarea(section.id, sub)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#2a4630] px-2.5 py-1 text-xs font-black text-white hover:bg-[#1f3524]"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden />
                            + Tarea
                          </button>
                        )}

                        {canCreate && onDeleteSubTarea && esPropia && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirmDeleteId === sub.id) {
                                setConfirmDeleteId(null);
                                void handleDeleteSubTarea(sub.id);
                              } else {
                                setConfirmDeleteId(sub.id);
                              }
                            }}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                              confirmDeleteId === sub.id
                                ? "border-red-600 bg-red-50 text-red-700"
                                : "border-[#e3dec8] bg-white text-[#6c8070] hover:text-red-700"
                            }`}
                          >
                            <Trash2 className="w-3 h-3" aria-hidden />
                            {confirmDeleteId === sub.id ? "¿Borrar? Seguro" : "Eliminar"}
                          </button>
                        )}
                      </div>
                    </div>

                    {subTasks.length > 0 && (
                      <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 pl-2">
                        {subTasks.map((t) => (
                          <li key={t.id}>
                            <button
                              type="button"
                              onClick={() => handleTaskClick(t)}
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
  };

  const rootSections = sections.filter((s) => !s.parentId);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1c2b36]/20 pb-2">
        <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-[#1c2b36]">
          Planificación metodológica · Biblioteca de tareas
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#4b6050]">
            {tasks.length} tareas · {localSubTareas.length} subtareas
          </span>
          <button
            type="button"
            onClick={closeAllSections}
            disabled={!hasOpenSections}
            className="inline-flex items-center gap-1 rounded-lg border border-[#1c2b36]/40 bg-white px-2.5 py-1 text-xs font-bold text-[#1c2b36] hover:bg-[#fcfaf3] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Cerrar todas
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {rootSections.map((section) => renderSectionCard(section, false))}
      </div>

      {!onSelectTask && !onOpenTask && !onCreateTask && editorState.mode !== "closed" && (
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
          subprinciples={subprinciples ?? []}
          platform={platform}
          onClose={() => setEditorState({ mode: "closed" })}
        />
      )}
    </div>
  );
}

export { TasksTree as TaskTree };
