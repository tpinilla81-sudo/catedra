"use client";

import { useState } from "react";
import type { LibraryData, SubTareaNode, TaskCard } from "@/components/library/types";
import { TasksTree, type TreeCreatePreset } from "@/components/library/tasks-tree";
import { TaskEditor } from "@/components/library/task-editor";

type EditorState =
  | { mode: "closed" }
  | { mode: "edit"; task: TaskCard }
  | { mode: "create"; preset: TreeCreatePreset };

export function TasksTab({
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
  const [editorState, setEditorState] = useState<EditorState>({ mode: "closed" });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#4b6050]">
            Planificación metodológica · Tipos y sub-tareas
          </p>
        </div>
      </div>

      <TasksTree
        tasks={tasks}
        subTareas={subTareas}
        subprinciples={subprinciples}
        platform={platform}
        onSelectTask={(task) => setEditorState({ mode: "edit", task })}
        onCreateTask={(preset) => setEditorState({ mode: "create", preset })}
      />

      {editorState.mode !== "closed" && (
        <TaskEditor
          key={
            editorState.mode === "edit"
              ? `edit-${editorState.task.id}`
              : `create-${editorState.preset.family}-${editorState.preset.subTareaId}`
          }
          task={editorState.mode === "edit" ? editorState.task : null}
          presetTipo={editorState.mode === "create" ? editorState.preset.family : undefined}
          presetSubTareaId={
            editorState.mode === "create" ? editorState.preset.subTareaId : undefined
          }
          lockClassification={
            editorState.mode === "create"
              ? Boolean(editorState.preset.lockClassification)
              : false
          }
          subTareas={subTareas}
          subprinciples={subprinciples}
          platform={platform}
          onClose={() => setEditorState({ mode: "closed" })}
        />
      )}
    </div>
  );
}
