"use client";

import React, { useMemo, useState } from "react";
import {
  ALL_POSITIONS,
  PHASE_ORGANIZATIONS,
  POSITION_SHORT,
  getFlatSubtasksForPhase,
  normalizePhaseKey,
  type PositionCode,
} from "@/lib/taxonomy";
import type {
  ExtractedTaskDraft,
  PdfImportPayload,
} from "@/lib/task-pdf-import";

export interface SelectableImportedTask extends ExtractedTaskDraft {
  localId: string;
  selected: boolean;
}

interface PdfTaskImportModalProps {
  open: boolean;
  onClose: () => void;
  onConfirmSave: (payload: {
    fileName: string;
    fileHash: string;
    tasks: ExtractedTaskDraft[];
  }) => Promise<void>;
}

function confidenceBadge(confidence: ExtractedTaskDraft["confidence"]): {
  label: string;
  className: string;
} {
  if (confidence === "high") {
    return {
      label: "Alta confianza",
      className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    };
  }
  if (confidence === "low") {
    return {
      label: "Revisar",
      className: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    };
  }
  return {
    label: "Confianza media",
    className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  };
}

export function PdfTaskImportModal({
  open,
  onClose,
  onConfirmSave,
}: PdfTaskImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importMeta, setImportMeta] = useState<{
    fileName: string;
    fileHash: string;
    pageCount: number;
  } | null>(null);
  const [items, setItems] = useState<SelectableImportedTask[]>([]);

  const selectedCount = useMemo(
    () => items.filter((item) => item.selected).length,
    [items],
  );

  if (!open) return null;

  async function handleExtract() {
    if (!file) {
      setError("Selecciona primero un archivo PDF.");
      return;
    }

    setError(null);
    setIsExtracting(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/tasks/import-pdf", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        details?: string;
        import?: PdfImportPayload;
      };

      if (!res.ok || !data.ok || !data.import) {
        setError(data.error || "No se pudieron extraer tareas del PDF.");
        return;
      }

      setImportMeta({
        fileName: data.import.fileName,
        fileHash: data.import.fileHash,
        pageCount: data.import.pageCount,
      });

      setItems(
        data.import.tasks.map((task, idx) => ({
          ...task,
          localId: `${task.sourcePage}-${idx}-${Date.now()}`,
          selected: true,
        })),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error de red al analizar el PDF.",
      );
    } finally {
      setIsExtracting(false);
    }
  }

  function updateItem(
    localId: string,
    updater: (prev: SelectableImportedTask) => SelectableImportedTask,
  ) {
    setItems((prev) =>
      prev.map((item) => (item.localId === localId ? updater(item) : item)),
    );
  }

  function toggleAll(selected: boolean) {
    setItems((prev) => prev.map((item) => ({ ...item, selected })));
  }

  function togglePosition(localId: string, code: PositionCode) {
    updateItem(localId, (prev) => {
      const exists = prev.positions.includes(code);
      const nextPositions = exists
        ? prev.positions.filter((p) => p !== code)
        : [...prev.positions, code];
      return { ...prev, positions: nextPositions };
    });
  }

  async function handleSaveSelected() {
    if (!importMeta) return;
    const chosen = items
      .filter((item) => item.selected)
      .map(({ localId: _localId, selected: _selected, ...draft }) => draft);

    if (chosen.length === 0) {
      setError("Marca al menos una tarea para guardar.");
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await onConfirmSave({
        fileName: importMeta.fileName,
        fileHash: importMeta.fileHash,
        tasks: chosen,
      });
      setFile(null);
      setImportMeta(null);
      setItems([]);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron guardar las tareas.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold">Importar tareas desde PDF</h2>
            <p className="text-xs text-slate-400">
              Revisa la fase, subtarea y demarcaciones detectadas antes de
              guardar en la biblioteca.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800"
          >
            Cerrar
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-6 py-5">
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-4">
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => {
                const nextFile = e.target.files?.[0] ?? null;
                setFile(nextFile);
                setError(null);
              }}
              className="block flex-1 text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-600 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-emerald-500"
            />
            <button
              type="button"
              onClick={handleExtract}
              disabled={!file || isExtracting}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-50"
            >
              {isExtracting ? "Analizando PDF..." : "Extraer tareas"}
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          {importMeta && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-800/40 px-4 py-2.5 text-xs text-slate-300">
              <span>
                Archivo: <strong>{importMeta.fileName}</strong> ·{" "}
                {importMeta.pageCount} págs. · {items.length} tareas detectadas
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleAll(true)}
                  className="rounded border border-slate-600 px-2.5 py-1 hover:bg-slate-700"
                >
                  Marcar todas
                </button>
                <button
                  type="button"
                  onClick={() => toggleAll(false)}
                  className="rounded border border-slate-600 px-2.5 py-1 hover:bg-slate-700"
                >
                  Desmarcar todas
                </button>
              </div>
            </div>
          )}

          {items.map((item) => {
            const badge = confidenceBadge(item.confidence);
            const availableSubtasks = getFlatSubtasksForPhase(item.phaseKey);

            return (
              <div
                key={item.localId}
                className={`space-y-4 rounded-xl border p-4 transition ${
                  item.selected
                    ? "border-slate-700 bg-slate-950/70"
                    : "border-slate-800/60 bg-slate-950/30 opacity-60"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={(e) =>
                        updateItem(item.localId, (prev) => ({
                          ...prev,
                          selected: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-slate-600"
                    />
                    <span>Pág. {item.sourcePage}</span>
                  </label>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Título
                    </label>
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) =>
                        updateItem(item.localId, (prev) => ({
                          ...prev,
                          title: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Objetivo principal
                    </label>
                    <input
                      type="text"
                      value={item.objective}
                      onChange={(e) =>
                        updateItem(item.localId, (prev) => ({
                          ...prev,
                          objective: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Fase metodológica
                    </label>
                    <select
                      value={item.phaseKey}
                      onChange={(e) => {
                        const nextPhase = normalizePhaseKey(e.target.value);
                        updateItem(item.localId, (prev) => ({
                          ...prev,
                          phaseKey: nextPhase,
                          groupKey: null,
                          subtaskId: null,
                          subtaskName: null,
                        }));
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
                    >
                      {PHASE_ORGANIZATIONS.map((org) => (
                        <option key={org.phaseKey} value={org.phaseKey}>
                          {org.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Subtarea
                    </label>
                    <select
                      value={item.subtaskId ?? ""}
                      onChange={(e) => {
                        const selectedId = e.target.value || null;
                        const match = availableSubtasks.find(
                          (s) => s.id === selectedId,
                        );
                        updateItem(item.localId, (prev) => ({
                          ...prev,
                          subtaskId: match?.id ?? null,
                          groupKey: match?.groupKey ?? null,
                          subtaskName: match?.name ?? null,
                        }));
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
                    >
                      <option value="">Sin subtarea asignada</option>
                      {availableSubtasks.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.groupLabel} · {sub.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Duración (min)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={item.durationMin ?? ""}
                      onChange={(e) => {
                        const val = Number.parseInt(e.target.value, 10);
                        updateItem(item.localId, (prev) => ({
                          ...prev,
                          durationMin:
                            Number.isFinite(val) && val > 0 ? val : null,
                        }));
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Jugadores / Espacio
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        placeholder="Jug."
                        value={item.playersCount ?? ""}
                        onChange={(e) => {
                          const val = Number.parseInt(e.target.value, 10);
                          updateItem(item.localId, (prev) => ({
                            ...prev,
                            playersCount:
                              Number.isFinite(val) && val > 0 ? val : null,
                          }));
                        }}
                        className="w-20 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="30x20m"
                        value={item.spaceDimensions ?? ""}
                        onChange={(e) =>
                          updateItem(item.localId, (prev) => ({
                            ...prev,
                            spaceDimensions: e.target.value.trim() || null,
                          }))
                        }
                        className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Demarcaciones implicadas
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_POSITIONS.map((code) => {
                      const active = item.positions.includes(code);
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => togglePosition(item.localId, code)}
                          className={`rounded-md border px-2 py-1 text-xs font-medium transition ${
                            active
                              ? "border-emerald-500 bg-emerald-500/20 text-emerald-200"
                              : "border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-500"
                          }`}
                        >
                          {POSITION_SHORT[code]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Desarrollo / Consignas
                  </label>
                  <textarea
                    rows={3}
                    value={item.description}
                    onChange={(e) =>
                      updateItem(item.localId, (prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
                  />
                </div>

                {item.warnings.length > 0 && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">
                    {item.warnings.join(" · ")}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-6 py-4">
          <span className="text-sm text-slate-400">
            Seleccionadas: <strong className="text-slate-100">{selectedCount}</strong>
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveSelected}
              disabled={selectedCount === 0 || isSaving}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {isSaving
                ? "Guardando..."
                : `Guardar ${selectedCount} tarea(s)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
