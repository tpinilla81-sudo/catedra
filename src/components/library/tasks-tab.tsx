"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  PHASE_ORGANIZATIONS,
  POSITION_SHORT,
  getPhaseOrganization,
  normalizePhaseKey,
  type PositionCode,
} from "@/lib/taxonomy";
import type { ExtractedTaskDraft } from "@/lib/task-pdf-import";
import { PdfTaskImportModal } from "@/components/tasks/pdf-task-import-modal";

export interface LibraryTaskItem {
  id: string;
  title: string;
  objective?: string | null;
  description?: string | null;
  phase?: string | null;
  subtaskId?: string | null;
  durationMin?: number | null;
  playersCount?: number | null;
  spaceDimensions?: string | null;
  positions?: string[] | null;
  sourceFileName?: string | null;
  sourcePage?: number | null;
  createdAt?: string;
}

interface TasksTabProps {
  initialTasks?: LibraryTaskItem[];
  onEditTask?: (task: LibraryTaskItem) => void;
}

interface CommitResponse {
  ok?: boolean;
  error?: string;
  createdCount?: number;
  skippedCount?: number;
  skippedDuplicates?: Array<{ title: string; reason: string }>;
}

export function TasksTab({ initialTasks = [], onEditTask }: TasksTabProps) {
  const [tasks, setTasks] = useState<LibraryTaskItem[]>(initialTasks);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [phaseFilter, setPhaseFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/tasks", { cache: "no-store" });
      if (!res.ok) {
        if (res.status === 404) return;
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "No se pudo cargar la biblioteca de tareas");
      }
      const data = (await res.json()) as {
        tasks?: LibraryTaskItem[];
        items?: LibraryTaskItem[];
      };
      const nextList = data.tasks ?? data.items;
      if (Array.isArray(nextList)) {
        setTasks(nextList);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error cargando las tareas",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialTasks.length === 0) {
      void fetchTasks();
    }
  }, [fetchTasks, initialTasks.length]);

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tasks.filter((task) => {
      const normalizedPhase = normalizePhaseKey(task.phase || "OFFENSIVE");
      if (phaseFilter !== "ALL" && normalizedPhase !== phaseFilter) {
        return false;
      }
      if (!query) return true;
      const haystack = [
        task.title,
        task.objective ?? "",
        task.description ?? "",
        task.sourceFileName ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [tasks, phaseFilter, search]);

  const handleConfirmPdfSave = useCallback(
    async (payload: {
      fileName: string;
      fileHash: string;
      tasks: ExtractedTaskDraft[];
    }) => {
      setError(null);
      setImportNotice(null);

      const res = await fetch("/api/tasks/import-pdf/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as CommitResponse;
      if (!res.ok || !data.ok) {
        throw new Error(
          data.error || "No se pudieron guardar las tareas importadas",
        );
      }

      const createdCount = data.createdCount ?? 0;
      const skippedCount = data.skippedCount ?? 0;
      const skippedSummary =
        data.skippedDuplicates && data.skippedDuplicates.length > 0
          ? ` (${data.skippedDuplicates.map((d) => d.title).join(", ")})`
          : "";

      setImportNotice(
        `Importación completada desde "${payload.fileName}": ${createdCount} guardada(s), ${skippedCount} omitida(s) por duplicado${skippedSummary}.`,
      );

      await fetchTasks();
    },
    [fetchTasks],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div>
          <h3 className="text-base font-semibold text-slate-100">
            Biblioteca de tareas
          </h3>
          <p className="text-xs text-slate-400">
            {filteredTasks.length} de {tasks.length} tareas visibles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar tarea o PDF..."
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
          />

          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
          >
            <option value="ALL">Todas las fases</option>
            {PHASE_ORGANIZATIONS.map((org) => (
              <option key={org.phaseKey} value={org.phaseKey}>
                {org.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
          >
            Importar PDF
          </button>
        </div>
      </div>

      {importNotice && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
          {importNotice}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading && tasks.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
          Cargando biblioteca de tareas...
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
          No hay tareas que coincidan con el filtro actual. Pulsa{" "}
          <strong>Importar PDF</strong> para añadir tus fichas existentes.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredTasks.map((task) => {
            const phaseOrg = getPhaseOrganization(task.phase || "OFFENSIVE");
            const positions = Array.isArray(task.positions)
              ? task.positions
              : [];

            return (
              <div
                key={task.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-100">
                      {task.title}
                    </h4>
                    <span className="shrink-0 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-300">
                      {phaseOrg?.label ?? normalizePhaseKey(task.phase || "OFFENSIVE")}
                    </span>
                  </div>

                  {task.objective && (
                    <p className="line-clamp-2 text-xs text-slate-300">
                      {task.objective}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-400">
                    {task.durationMin ? <span>{task.durationMin} min</span> : null}
                    {task.playersCount ? (
                      <span>{task.playersCount} jug.</span>
                    ) : null}
                    {task.spaceDimensions ? (
                      <span>{task.spaceDimensions}</span>
                    ) : null}
                    {task.sourceFileName ? (
                      <span className="truncate max-w-[180px]">
                        PDF: {task.sourceFileName}
                        {task.sourcePage ? ` (p.${task.sourcePage})` : ""}
                      </span>
                    ) : null}
                  </div>

                  {positions.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {positions.map((rawCode) => {
                        const code = rawCode as PositionCode;
                        return (
                          <span
                            key={`${task.id}-${rawCode}`}
                            className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] text-slate-300"
                          >
                            {POSITION_SHORT[code] ?? rawCode}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {onEditTask && (
                  <div className="mt-4 flex justify-end border-t border-slate-800/80 pt-3">
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="rounded-md border border-slate-700 px-3 py-1 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      Editar en TaskEditor
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <PdfTaskImportModal
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onConfirmSave={handleConfirmPdfSave}
      />
    </div>
  );
}
