import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createSubTarea } from "@/app/dashboard/library/actions";

// Dentro de TaskTree:
const router = useRouter();
const [isPendingSubTarea, startSubTareaTransition] = useTransition();

useEffect(() => {
  setLocalSubTareas(subTareas);
}, [subTareas]);

const handleAddSubTarea = (familyId: string) => {
  const clean = newSubTareaName.trim();
  if (!clean) return;

  startSubTareaTransition(async () => {
    const res = await createSubTarea({
      family: familyId,
      name: clean,
      scope: platform ? "cathedral" : "club",
    });

    if (res.ok && res.subTarea) {
      setLocalSubTareas((prev) =>
        prev.some((s) => s.id === res.subTarea.id) ? prev : [...prev, res.subTarea],
      );
      setNewSubTareaName("");
      setCreatingSubTareaFor(null);
      setExpandedFamilies((prev) => ({ ...prev, [familyId]: true }));
      router.refresh();
    }
  });
};
