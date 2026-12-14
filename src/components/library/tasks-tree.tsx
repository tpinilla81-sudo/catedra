"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Clock,
  ListTree,
  Network,
  Plus,
  Users,
  X,
} from "lucide-react";
import {
  INTENSITY_META,
  ORIGIN_META,
  PHASE_META,
  RELEVANCE_META,
} from "@/lib/taxonomy";
import {
  TASK_SECCIONES,
  TASK_SECCIONES_ARBOL,
  TASK_TIPOS,
  canonicalFamilyId,
} from "@/lib/task-taxonomy";
import type { SubTareaNode, TaskCard } from "@/components/library/types";
import { highlightRanges } from "@/lib/task-search";
import { seleccionarAnimacion } from "@/lib/animaciones-ejercicio";
import { PizarraAnimada } from "@/components/library/pizarra-animada";

export function Marked({ text, tokens }: { text: string; tokens: string[] }) {
  const ranges = useMemo(() => highlightRanges(text, tokens), [text, tokens]);
  if (ranges.length === 0) return <>{text}</>;
  const out: React.ReactNode[] = [];
  let cursor = 0;
  for (const [s, e] of ranges) {
    if (s > cursor) out.push(text.slice(cursor, s));
    out.push(
      <mark
        key={`${s}-${e}`}
        className="rounded-[4px] bg-[#ffe9a8] px-0.5 text-[#2a4630]"
        data-testid="search-mark"
      >
        {text.slice(s, e)}
      </mark>,
    );
    cursor = e;
  }
  if (cursor < text.length) out.push(text.slice(cursor));
  return <>{out}</>;
}

export function TaskCardItem({
  task,
  onOpen,
  tokens = [],
}: {
  task: TaskCard;
  onOpen: (t: TaskCard) => void;
  tokens?: string[];
}) {
  const origin = task.clubId === null ? ORIGIN_META.cathedral : ORIGIN_META.club;
  const intensity = INTENSITY_META[task.intensity] ?? INTENSITY_META.MEDIUM;
  const topRecipes = [...task.recipes].sort((a, b) => b.relevance - a.relevance).slice(0, 2);
  const anim = useMemo(() => task.animationData ?? seleccionarAnimacion(task), [task]);

  return (
    <button
      onClick={() => onOpen(task)}
      className="w-full rounded-3xl border border-cream-border bg-white p-4 text-left transition hover:border-[#b9b49c] active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
      aria-label={`Abrir ficha de la tarea ${task.title}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-bold text-peel leading-snug">
          <Marked text={task.title} tokens={tokens} />
        </p>
        <span
          className={`shrink-0 rounded-lg border px-1.5 py-0.5 text-[10px] font-black ${origin.chip}`}
          title={origin.hint}
        >
          {origin.label}
        </span>
      </div>

      <p className="text-sm text-[#5d7263] mt-1 line-clamp-2 leading-snug">
        <Marked text={task.objective} tokens={tokens} />
      </p>

      <div className="mt-2.5">
        <PizarraAnimada
          animacion={anim}
          variante="mini"
          equipment={task.equipment}
          taskId={task.id}
          zoneLabel={task.fieldZoneLabel}
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
        {task.phases.map((p) => {
          const meta = PHASE_META[p] ?? PHASE_META.OFFENSIVE;
          return (
            <span
              key={p}
              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${meta.chip}`}
            >
              {meta.label}
            </span>
          );
        })}
        <span
          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold inline-flex items-center gap-1 ${intensity.chip}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${intensity.dot}`} aria-hidden />
          {intensity.label}
        </span>
        <span className="rounded-md bg-cream-dark px-1.5 py-0.5 text-[10px] font-bold text-[#3d5844] inline-flex items-center gap-1">
          <Clock className="w-3 h-3" aria-hidden /> {task.durationMin}′
        </span>
        <span className="rounded-md bg-cream-dark px-1.5 py-0.5 text-[10px] font-bold text-[#3d5844] inline-flex items-center gap-1">
          <Users className="w-3 h-3" aria-hidden />
          {task.playersMin}
          {task.playersMax ? `–${task.playersMax}` : "+"}
        </span>
      </div>

      {task.recipes.length > 0 ? (
        <div className="flex items-center flex-wrap gap-1.5 mt-2">
          <Network className="w-3.5 h-3.5 text-[#8a6206]/90" aria-hidden />
          {topRecipes.map((r) => {
            const rel = RELEVANCE_META[r.relevance] ?? RELEVANCE_META[2];
            return (
              <span
                key={r.subPrincipleId}
                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold max-w-[45%] truncate ${rel.chip}`}
                title={`${rel.label}: ${r.spName}`}
              >
                {r.spName}
              </span>
            );
          })}
          {task.recipes.length > topRecipes.length && (
            <span className="text-[10px] font-bold text-[#6c8070]">
              +{task.recipes.length - topRecipes.length}
            </span>
          )}
        </div>
      ) : (
        <p className="text-[10px] text-[#8a9a8d] mt-2 font-semibold">
          Sin recetas — el motor no la prescribirá todavía
        </p>
      )}

      {task.usageCount > 0 && (
        <p className="text-[10px] text-brand-600/90 mt-1.5 font-semibold">
          Prescrita {task.usageCount} vez{task.usageCount > 1 ? "es" : ""} por el motor
        </p>
      )}
    </button>
  );
}

// ============================================================================
// ÁRBOL OFICIAL — organización del míster (esquema 14-12-2026 + feedback:
//   «falta Fase Ofensiva y Transición Defensiva» + «cambiar Organización por
//   Fase en los 2» + «el botón de crear tareas exterior, junto a cada grupo»):
//   ⚽ FASE OFENSIVA (5) · 🛡️ FASE DEFENSIVA (5) · 🚀 TRANSICIÓN OFENSIVA (3) ·
//   🛑 TRANSICIÓN DEFENSIVA (3) · Rondos · SSG · Partidos condicionados ·
//   A.B.P. — y DENTRO de cada tipo, el desplegable de SUB-TAREAS del míster
//   con el botón «+ Añadir sub-tarea» para ir incorporándolas. El árbol es a
//   la vez catálogo y lanzador: el botón «+ Nueva tarea» de cada tipo es
//   EXTERIOR (siempre visible sin expandir, junto al nombre) y cada sub-tarea
//   ofrece «+ Nueva tarea» ya clasificada (canCreate).
// ============================================================================

export type TreeCreatePreset = { tipoId?: string; subTareaId?: string };

type TreeRow = {
  label: string;
  hint?: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
};

function TreeBranch({
  row,
  depth,
  emphasized,
  trailing,
}: {
  row: TreeRow;
  depth: number;
  emphasized?: boolean;
  /** Acción EXTRA al lado del desplegable (fuera del botón plegable): el
   *  «+ Tarea» exterior de cada tipo — visible sin expandir el grupo. */
  trailing?: React.ReactNode;
}) {
  return (
    <div className={depth > 0 ? "ml-3 border-l-2 border-cream-border/70 pl-2.5" : ""}>
      <div className="flex items-stretch gap-0.5">
        <button
          onClick={row.onToggle}
          aria-expanded={row.open}
          title={row.hint}
          className={`group flex min-w-0 flex-1 items-center gap-2 rounded-2xl px-2.5 py-2 min-h-[44px] text-left transition ${
            row.open ? "bg-cream-dark/50" : "hover:bg-cream-dark/30"
          }`}
        >
          {row.open ? (
            <ChevronDown className="w-4 h-4 shrink-0 text-[#6c8070]" aria-hidden />
          ) : (
            <ChevronRight className="w-4 h-4 shrink-0 text-[#6c8070]" aria-hidden />
          )}
          <span
            className={`truncate ${
              emphasized
                ? "text-[13px] font-black text-[#2a4630]"
                : "text-sm font-bold text-[#3d5844]"
            }`}
          >
            {row.label}
          </span>
          <span
            className="ml-auto shrink-0 rounded-md bg-white border border-cream-border px-1.5 py-0.5 text-[10px] font-black text-[#3d5844]"
            aria-label={`${row.count} tareas`}
          >
            {row.count}
          </span>
        </button>
        {trailing}
      </div>
      {row.open && row.children}
    </div>
  );
}

/** Fila de SUB-TAREA: desplegable con sus tareas + «+ Nueva tarea» + × si está vacía */
function SubTareaBranch({
  st,
  tareas,
  depth,
  open,
  onToggle,
  canCreate,
  onDelete,
  onCreateTask,
  onOpenTask,
  tokens,
}: {
  st: SubTareaNode;
  tareas: TaskCard[];
  depth: number;
  open: boolean;
  onToggle: () => void;
  canCreate: boolean;
  onDelete?: (id: string) => void;
  onCreateTask?: (preset?: TreeCreatePreset) => void;
  onOpenTask: (t: TaskCard) => void;
  tokens: string[];
}) {
  return (
    <div
      className={depth > 0 ? "ml-3 border-l-2 border-cream-border/70 pl-2.5" : ""}
      data-testid="tree-subtarea"
      data-subtarea={st.id}
    >
      <div className="flex items-stretch gap-0.5">
        <button
          onClick={onToggle}
          aria-expanded={open}
          title={st.name}
          className={`group flex min-w-0 flex-1 items-center gap-2 rounded-2xl px-2.5 py-2 min-h-[44px] text-left transition ${
            open ? "bg-cream-dark/50" : "hover:bg-cream-dark/30"
          }`}
        >
          {open ? (
            <ChevronDown className="w-4 h-4 shrink-0 text-[#6c8070]" aria-hidden />
          ) : (
            <ChevronRight className="w-4 h-4 shrink-0 text-[#6c8070]" aria-hidden />
          )}
          <span className="truncate text-sm font-bold text-[#3d5844]">{st.name}</span>
          <span
            className="ml-auto shrink-0 rounded-md bg-white border border-cream-border px-1.5 py-0.5 text-[10px] font-black text-[#3d5844]"
            aria-label={`${tareas.length} tareas`}
          >
            {tareas.length}
          </span>
        </button>
        {canCreate && tareas.length === 0 && onDelete && (
          <button
            onClick={() => onDelete(st.id)}
            aria-label={`Borrar la sub-tarea ${st.name}`}
            title="Borrar sub-tarea (solo si está vacía)"
            className="shrink-0 w-10 rounded-2xl flex items-center justify-center text-[#6c8070] hover:text-[#b4232a] hover:bg-[#c62f32]/10 transition"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
        )}
      </div>
      {open && (
        <div className="space-y-1.5 pt-1.5 pb-1">
          {tareas.length > 0 ? (
            <div className="grid grid-cols-1 gap-2.5 pt-1 lg:grid-cols-2 xl:grid-cols-3">
              {tareas.map((t) => (
                <TaskCardItem key={`${st.id}:${t.id}`} task={t} onOpen={onOpenTask} tokens={tokens} />
              ))}
            </div>
          ) : (
            <p className="px-2 py-1.5 text-[11px] font-semibold text-[#8a9a8d]">
              Sub-tarea vacía — incorpora la primera tarea aquí debajo.
            </p>
          )}
          {canCreate && onCreateTask && (
            <button
              type="button"
              onClick={() => onCreateTask({ tipoId: st.family, subTareaId: st.id })}
              data-testid={`tree-subtarea-nueva-${st.id}`}
              className="w-full rounded-2xl border border-dashed border-brand-500/50 bg-brand-600/5 px-3 py-2 min-h-[40px] text-[12px] font-bold text-brand-700 hover:bg-brand-600/10 transition inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" aria-hidden /> Nueva tarea en {st.name}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function TasksTree({
  tasks,
  subTareas = [],
  onOpenTask,
  filtersActive,
  tokens = [],
  canCreate = false,
  onCreateTask,
  onAddSubTarea,
  onDeleteSubTarea,
}: {
  tasks: TaskCard[];
  subTareas?: SubTareaNode[];
  onOpenTask: (t: TaskCard) => void;
  filtersActive: boolean;
  tokens?: string[];
  /** RBAC de presentación (el guard real vive en las Server Actions) */
  canCreate?: boolean;
  onCreateTask?: (preset?: TreeCreatePreset) => void;
  onAddSubTarea?: (tipoId: string, name: string) => Promise<{ ok: boolean; error?: string }>;
  onDeleteSubTarea?: (id: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const secOtros = TASK_SECCIONES.find((s) => s.id === "otros");

  // Cada tarea cae en UN tipo oficial vía Task.family canonicalizada (en su
  // sub-tarea si la tiene) — sin clasificación reconocible → «Sin clasificar».
  const { byTipo, bySub, unclassified } = useMemo(() => {
    const byTipo = new Map<string, TaskCard[]>();
    const bySub = new Map<string, TaskCard[]>();
    const unc: TaskCard[] = [];
    for (const t of tasks) {
      const fam = canonicalFamilyId(t.family);
      if (!fam) {
        unc.push(t);
        continue;
      }
      const list = byTipo.get(fam);
      if (list) list.push(t);
      else byTipo.set(fam, [t]);
      if (t.subTareaId) {
        const subList = bySub.get(t.subTareaId);
        if (subList) subList.push(t);
        else bySub.set(t.subTareaId, [t]);
      }
    }
    return { byTipo, bySub, unclassified: unc };
  }, [tasks]);

  const subsByTipo = useMemo(() => {
    const m = new Map<string, SubTareaNode[]>();
    for (const st of subTareas) {
      const list = m.get(st.family);
      if (list) list.push(st);
      else m.set(st.family, [st]);
    }
    return m;
  }, [subTareas]);

  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const init = new Set<string>();
    // Abierto por defecto SOLO lo que tiene tareas (a golpe de vista: filas
    // compactas con conteo; el interior se abre al tocarlas).
    for (const sec of TASK_SECCIONES_ARBOL) {
      const conTareas = sec.tipos.some((tipo) => (byTipo.get(tipo.id)?.length ?? 0) > 0);
      if (conTareas) init.add(`sec:${sec.id}`);
      for (const tipo of sec.tipos) {
        if ((byTipo.get(tipo.id)?.length ?? 0) > 0) init.add(`tipo:${tipo.id}`);
      }
    }
    for (const tipo of secOtros?.tipos ?? []) {
      if ((byTipo.get(tipo.id)?.length ?? 0) > 0) init.add(`tipo:${tipo.id}`);
    }
    if (unclassified.length > 0) init.add("unc");
    return init;
  });

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const expandAll = () =>
    setExpanded((prev) => {
      const next = new Set(prev);
      for (const sec of TASK_SECCIONES_ARBOL) next.add(`sec:${sec.id}`);
      for (const tipo of TASK_TIPOS) next.add(`tipo:${tipo.id}`);
      for (const st of subTareas) next.add(`sub:${st.id}`);
      if (unclassified.length > 0) next.add("unc");
      return next;
    });

  const collapseAll = () => setExpanded(new Set());

  // ---------- Alta de sub-tarea (el «SUB-TAREA NUEVA» del esquema) ----------
  const [addingFor, setAddingFor] = useState<string | null>(null);
  const [addValue, setAddValue] = useState("");
  const [addErr, setAddErr] = useState<string | null>(null);
  const [addBusy, setAddBusy] = useState(false);

  const cancelAdd = () => {
    setAddingFor(null);
    setAddValue("");
    setAddErr(null);
  };

  const confirmAdd = async (tipoId: string) => {
    const name = addValue.trim().slice(0, 80);
    if (name.length < 2) {
      setAddErr("Escribe el nombre de la sub-tarea (mínimo 2 caracteres).");
      return;
    }
    if (!onAddSubTarea) return;
    setAddBusy(true);
    setAddErr(null);
    const res = await onAddSubTarea(tipoId, name);
    setAddBusy(false);
    if (res.ok) {
      cancelAdd();
    } else {
      setAddErr(res.error ?? "No se pudo guardar la sub-tarea.");
    }
  };

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const open = (id: string) => filtersActive || expanded.has(id);
  const tipoCount = (id: string) => byTipo.get(id)?.length ?? 0;
  const hideEmpty = filtersActive;

  // ---------- Rama de un TIPO principal: sub-tareas dentro + acciones ----------
  // El «+ Nueva tarea» es EXTERIOR (feedback del míster: «el botón de crear
  // tareas exterior, junto a cada grupo»): siempre visible junto al nombre
  // del tipo, sin necesidad de expandir el desplegable.
  const renderTipo = (tipo: (typeof TASK_TIPOS)[number], depth: number) => {
    const tareasTipo = byTipo.get(tipo.id) ?? [];
    const subs = subsByTipo.get(tipo.id) ?? [];
    const directas = tareasTipo.filter((t) => !t.subTareaId);
    if (hideEmpty && tareasTipo.length === 0) return null;
    return (
      <div key={tipo.id} data-testid="tree-tipo" data-tipo={tipo.id}>
        <TreeBranch
          depth={depth}
          trailing={
            canCreate ? (
              <button
                type="button"
                data-testid={`tree-tipo-nueva-${tipo.id}`}
                onClick={() => onCreateTask?.({ tipoId: tipo.id })}
                aria-label={`Nueva tarea en ${tipo.name}`}
                title={`Nueva tarea en ${tipo.name}`}
                className="shrink-0 rounded-2xl border border-brand-500/50 bg-brand-600/10 px-2.5 inline-flex items-center justify-center gap-1 text-[11px] font-black text-brand-700 hover:bg-brand-600/20 transition"
              >
                <Plus className="w-4 h-4" aria-hidden />
                <span aria-hidden className="hidden md:inline">Tarea</span>
              </button>
            ) : undefined
          }
          row={{
            label: `${tipo.emoji} ${tipo.name.toUpperCase()}`,
            hint: tipo.hint,
            count: tareasTipo.length,
            open: open(`tipo:${tipo.id}`),
            onToggle: () => toggle(`tipo:${tipo.id}`),
            children: (
              <div className="space-y-1.5 pt-1.5 pb-1">
                {subs
                  .filter((st) => !hideEmpty || (bySub.get(st.id)?.length ?? 0) > 0)
                  .map((st) => (
                    <SubTareaBranch
                      key={st.id}
                      st={st}
                      tareas={bySub.get(st.id) ?? []}
                      depth={depth + 1}
                      open={open(`sub:${st.id}`)}
                      onToggle={() => toggle(`sub:${st.id}`)}
                      canCreate={canCreate}
                      onDelete={
                        canCreate && onDeleteSubTarea
                          ? (id) => setDeletingId(id)
                          : undefined
                      }
                      onCreateTask={onCreateTask}
                      onOpenTask={onOpenTask}
                      tokens={tokens}
                    />
                  ))}

                {directas.length > 0 && (
                  <div data-testid={`tree-tipo-directas-${tipo.id}`}>
                    <p className="px-2.5 pt-1 text-[10px] font-bold uppercase tracking-widest text-[#8a9a8d]">
                      Sin sub-tarea
                    </p>
                    <div className="grid grid-cols-1 gap-2.5 pt-1.5 pb-1 lg:grid-cols-2 xl:grid-cols-3">
                      {directas.map((t) => (
                        <TaskCardItem key={t.id} task={t} onOpen={onOpenTask} tokens={tokens} />
                      ))}
                    </div>
                  </div>
                )}

                {tareasTipo.length === 0 && subs.length === 0 && !canCreate && (
                  <p className="px-2 py-1.5 text-[11px] font-semibold text-[#8a9a8d]">
                    Sin tareas todavía — clasifica una desde el editor
                  </p>
                )}

                {canCreate && (
                  <div className="px-1 pt-1 space-y-1.5">
                    {addingFor === tipo.id ? (
                      <div className="space-y-1">
                        <div className="flex gap-1.5 items-center">
                          <input
                            data-testid={`tree-subtarea-input-${tipo.id}`}
                            value={addValue}
                            autoFocus
                            onChange={(e) => setAddValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void confirmAdd(tipo.id);
                              } else if (e.key === "Escape") {
                                e.stopPropagation();
                                cancelAdd();
                              }
                            }}
                            maxLength={80}
                            placeholder={`Nombre de la sub-tarea en ${tipo.name}…`}
                            aria-label="Nombre de la nueva sub-tarea"
                            className="min-h-[40px] flex-1 rounded-xl border border-rose-400/60 bg-white px-3 text-sm font-semibold text-peel placeholder:text-[#8a9a8d] focus:outline-none focus:border-rose-500"
                          />
                          <button
                            type="button"
                            data-testid={`tree-subtarea-confirm-${tipo.id}`}
                            onClick={() => void confirmAdd(tipo.id)}
                            disabled={addBusy}
                            className="min-h-[40px] shrink-0 rounded-xl bg-brand-600 px-3 text-xs font-black text-white hover:bg-brand transition disabled:opacity-60"
                          >
                            Añadir
                          </button>
                          <button
                            type="button"
                            onClick={cancelAdd}
                            className="min-h-[40px] shrink-0 rounded-xl border border-cream-border-strong bg-cream px-3 text-xs font-bold text-[#5d7263] hover:text-[#2a4630] transition"
                          >
                            Cancelar
                          </button>
                        </div>
                        {addErr && (
                          <p className="px-1 text-[11px] font-semibold text-rose-700">{addErr}</p>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid={`tree-subtarea-add-${tipo.id}`}
                        onClick={() => {
                          cancelAdd();
                          setAddingFor(tipo.id);
                        }}
                        className="w-full rounded-2xl border border-dashed border-rose-400/60 bg-rose-500/5 px-3 py-2 min-h-[40px] text-[12px] font-bold text-rose-700 hover:bg-rose-500/10 transition inline-flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" aria-hidden /> Añadir sub-tarea
                      </button>
                    )}
                  </div>
                )}
              </div>
            ),
          }}
        />
      </div>
    );
  };

  const allOpen =
    TASK_SECCIONES_ARBOL.every((s) => expanded.has(`sec:${s.id}`)) &&
    TASK_TIPOS.every((t) => expanded.has(`tipo:${t.id}`));

  return (
    <div data-testid="tasks-tree" className="space-y-2">
      <div className="flex items-center justify-end gap-2">
        <button
          data-testid="tree-expand-all"
          onClick={expandAll}
          aria-pressed={allOpen}
          className="rounded-full border border-cream-border bg-white px-3 py-1.5 text-xs font-bold text-[#5d7263] hover:text-[#2a4630] min-h-[36px] transition"
        >
          Expandir todo
        </button>
        <button
          data-testid="tree-collapse-all"
          onClick={collapseAll}
          aria-pressed={expanded.size === 0}
          className="rounded-full border border-cream-border bg-white px-3 py-1.5 text-xs font-bold text-[#5d7263] hover:text-[#2a4630] min-h-[36px] transition"
        >
          Contraer todo
        </button>
      </div>

      <div
        data-testid="tree-root"
        className="rounded-3xl border-2 border-cream-border bg-white p-3 sm:p-4"
        aria-label="Tareas de entrenamiento en fútbol"
      >
        <div className="flex items-center gap-2.5 px-1 pb-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-brand-600/10 text-brand-600">
            <ListTree className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-[15px] sm:text-base font-black uppercase tracking-tight text-[#2a4630] leading-tight">
              Tareas de entrenamiento en fútbol
            </p>
            <p className="text-[11px] font-semibold text-[#6c8070]" data-testid="tree-root-sub">
              {tasks.length} tarea{tasks.length === 1 ? "" : "s"} en el catálogo · clasificación
              oficial: {TASK_TIPOS.length} tipos de tarea → sub-tareas dentro de cada tipo
            </p>
          </div>
        </div>

        {TASK_SECCIONES_ARBOL.map((sec) => {
          const secN = sec.tipos.reduce((n, t) => n + tipoCount(t.id), 0);
          if (hideEmpty && secN === 0) return null;
          return (
            <div key={sec.id} data-testid="tree-seccion" data-seccion={sec.id}>
              <TreeBranch
                emphasized
                depth={0}
                row={{
                  label: `${sec.emoji} ${sec.name.toUpperCase()}`,
                  hint: sec.hint,
                  count: secN,
                  open: open(`sec:${sec.id}`),
                  onToggle: () => toggle(`sec:${sec.id}`),
                  children: (
                    <div className="space-y-1.5 pt-1.5">
                      {sec.tipos.map((tipo) => renderTipo(tipo, 1))}
                    </div>
                  ),
                }}
              />
            </div>
          );
        })}

        {secOtros?.tipos.map((tipo) => renderTipo(tipo, 0))}

        {unclassified.length > 0 && (
          <TreeBranch
            emphasized
            depth={0}
            row={{
              label: "📥 SIN CLASIFICAR",
              hint: "Tareas sin tipo oficial: ábrelas y clasifícalas desde su ficha",
              count: unclassified.length,
              open: open("unc"),
              onToggle: () => toggle("unc"),
              children: (
                <div className="grid grid-cols-1 gap-2.5 pt-1.5 pb-1 lg:grid-cols-2 xl:grid-cols-3">
                  {unclassified.map((t) => (
                    <TaskCardItem key={t.id} task={t} onOpen={onOpenTask} tokens={tokens} />
                  ))}
                </div>
              ),
            }}
          />
        )}

        {tasks.length === 0 && (
          <p className="px-2 py-6 text-center text-sm font-semibold text-[#6c8070]">
            No hay tareas con estos filtros.
          </p>
        )}
      </div>

      {/* Confirmación de borrado de sub-tarea vacía (inline, sin diálogos) */}
      {deletingId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4"
          onClick={() => setDeletingId(null)}
          role="presentation"
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-cream-border bg-white p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
            data-testid="tree-subtarea-delete-dialog"
          >
            <p className="text-sm font-black text-peel">¿Borrar esta sub-tarea?</p>
            <p className="text-xs text-[#6c8070]">
              Solo se puede borrar si está vacía (no tiene tareas dentro).
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="min-h-[44px] flex-1 rounded-2xl border border-cream-border-strong bg-cream text-[#2a4630] font-bold text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="tree-subtarea-delete-confirm"
                onClick={async () => {
                  const id = deletingId;
                  setDeletingId(null);
                  if (id && onDeleteSubTarea) await onDeleteSubTarea(id);
                }}
                className="min-h-[44px] flex-1 rounded-2xl bg-[#c62f32] text-white font-black text-sm hover:bg-[#a81f24] transition"
              >
                Borrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
