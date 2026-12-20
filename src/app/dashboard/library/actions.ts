"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma"; // Ajusta esta ruta si tu cliente Prisma está en otro sitio

export type SaveTaskInput = {
  id?: string;
  title: string;
  objective?: string;
  workComments?: string;
  phases?: string[];
  family: string;
  subTareaId?: string | null;
  spaceLengthM?: number | null;
  spaceWidthM?: number | null;
  spaceNote?: string | null;
  videoUrl?: string | null;
  playersMin?: number;
  playersMax?: number;
  durationMin?: number;
  repetitions?: string | null;
  intensity?: string;
  definicionTrabajo?: string;
  etapasFormacion?: string[];
  rulesOfProvocation?: string[];
  coachingPoints?: string[];
  equipment?: string[];
  materials?: string[];
  fieldZoneLabel?: string;
  diagramUrl?: string | null;
  animationData?: unknown;
  recipes?: Array<{ subPrincipleId: string; relevance: number; usageNote?: string }>;
  scope?: "cathedral" | "club";
};

export async function saveTask(input: SaveTaskInput) {
  const title = input.title?.trim();
  if (!title) {
    return { ok: false as const, error: "Indica el título de la tarea." };
  }

  try {
    const data = {
      title,
      objective: input.objective?.trim() ?? "",
      workComments: input.workComments?.trim() ?? "",
      phases: input.phases ?? [],
      family: input.family,
      subTareaId: input.subTareaId ?? null,
      spaceLengthM: input.spaceLengthM ?? null,
      spaceWidthM: input.spaceWidthM ?? null,
      spaceNote: input.spaceNote ?? null,
      videoUrl: input.videoUrl ?? null,
      playersMin: input.playersMin ?? 10,
      playersMax: input.playersMax ?? 10,
      durationMin: input.durationMin ?? 20,
      repetitions: input.repetitions ?? null,
      intensity: input.intensity ?? "MEDIUM",
      definicionTrabajo: input.definicionTrabajo ?? "",
      etapasFormacion: input.etapasFormacion ?? [],
      rulesOfProvocation: input.rulesOfProvocation ?? [],
      coachingPoints: input.coachingPoints ?? [],
      equipment: input.equipment ?? [],
      materials: input.materials ?? [],
      fieldZoneLabel: input.fieldZoneLabel ?? "Todo el campo",
      diagramUrl: input.diagramUrl ?? null,
      animationData: (input.animationData ?? null) as never,
      scope: input.scope ?? "club",
    };

    const saved = input.id
      ? await prisma.task.update({
          where: { id: input.id },
          data,
        })
      : await prisma.task.create({
          data,
        });

    revalidatePath("/dashboard/library");
    revalidatePath("/dashboard/catedra");

    return { ok: true as const, task: saved };
  } catch (error) {
    console.error("saveTask error:", error);
    return { ok: false as const, error: "No se pudo guardar la tarea en base de datos." };
  }
}

export async function deleteTask(id: string) {
  if (!id) {
    return { ok: false as const, error: "Falta el identificador de la tarea." };
  }

  try {
    await prisma.task.delete({ where: { id } });
    revalidatePath("/dashboard/library");
    revalidatePath("/dashboard/catedra");
    return { ok: true as const };
  } catch (error) {
    console.error("deleteTask error:", error);
    return { ok: false as const, error: "No se pudo eliminar la tarea." };
  }
}
