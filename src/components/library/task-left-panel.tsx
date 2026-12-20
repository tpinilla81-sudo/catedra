"use client";

import type { TaskCard } from "@/components/library/types";

export interface TaskLeftPanelValues {
  objective: string;
  description: string;
  rules: string;
  scoring: string;
  space: string;
  time: string;
  players: string;
  work: string;
  comments: string;
}

function formatSpace(task: TaskCard): string {
  if (task.spaceLengthM && task.spaceWidthM) {
    return `${task.spaceLengthM} × ${task.spaceWidthM} m${task.spaceNote ? ` · ${task.spaceNote}` : ""}`;
  }
  return task.spaceNote ?? "";
}

function formatPlayers(task: TaskCard): string {
  if (task.playersMax) return `${task.playersMin}–${task.playersMax}`;
  return `${task.playersMin}+`;
}

export function taskToLeftPanelValues(task: TaskCard): TaskLeftPanelValues {
  return {
    objective: task.objective ?? "",
    description: task.workComments ?? "",
    rules: (task.rulesOfProvocation ?? []).join("\n"),
    scoring: (task.coachingPoints ?? []).join("\n"),
    space: formatSpace(task),
    time: task.durationMin ? `${task.durationMin}′` : "",
    players: formatPlayers(task),
    work: task.definicionTrabajo ?? "",
    comments: (task.equipment ?? []).join(", "),
  };
}

export function TaskLeftPanel({
  task,
  editable = false,
  values,
  onChange,
}: {
  task: TaskCard;
  editable?: boolean;
  values?: TaskLeftPanelValues;
  onChange?: (next: TaskLeftPanelValues) => void;
}) {
  const data = values ?? taskToLeftPanelValues(task);

  const update = (field: keyof TaskLeftPanelValues, value: string) => {
    onChange?.({ ...data, [field]: value });
  };

  const boxClass = "border border-[#1c2b36] bg-white px-3 py-2";
  const labelClass = "text-[11px] font-bold uppercase tracking-wide text-[#1c2b36] mb-1";
  const textClass = "text-xs text-[#1c2b36] whitespace-pre-line min-h-[42px]";
  const inputClass =
    "w-full rounded border border-[#cfd6cc] bg-[#fcfaf3] px-2 py-1 text-xs text-[#1c2b36] focus:outline-none focus:border-[#2a4630]";

  const renderField = (
    label: string,
    field: keyof TaskLeftPanelValues,
    rows = 2,
    compact = false,
  ) => (
    <div className={`${boxClass} ${compact ? "min-h-[64px]" : "min-h-[76px]"}`}>
      <p className={labelClass}>{label}</p>
      {editable ? (
        <textarea
          rows={rows}
          value={data[field]}
          onChange={(e) => update(field, e.target.value)}
          className={inputClass}
        />
      ) : (
        <p className={textClass}>{data[field] || "—"}</p>
      )}
    </div>
  );

  return (
    <div className="border-2 border-[#1c2b36] bg-white divide-y divide-[#1c2b36]">
      {renderField("OBJETIVO", "objective", 2)}
      {renderField("DESCRIPCION", "description", 3)}
      {renderField("REGLAS", "rules", 3)}
      {renderField("PUNTUACION", "scoring", 2)}

      <div className="grid grid-cols-3 divide-x divide-[#1c2b36]">
        {renderField("ESPACIO", "space", 1, true)}
        {renderField("TIEMPO", "time", 1, true)}
        {renderField("JUGADORES", "players", 1, true)}
      </div>

      {renderField("TRABAJO", "work", 3)}
      {renderField("COMENTARIOS", "comments", 4)}
    </div>
  );
}
