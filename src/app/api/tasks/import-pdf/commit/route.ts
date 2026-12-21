import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createTenantClient } from "@/lib/tenant";
import {
  normalizeExtractedTask,
  type ExtractedTaskDraft,
} from "@/lib/task-pdf-import";

export const runtime = "nodejs";
export const maxDuration = 60;

interface CommitRequestBody {
  fileName?: string;
  fileHash?: string;
  tasks?: ExtractedTaskDraft[];
}

function normalizeTitleKey(title: string, phaseKey: string): string {
  return `${phaseKey.trim().toUpperCase()}::${title.trim().toLowerCase().replace(/\s+/g, " ")}`;
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const user = session.user as { id?: string; tenantId?: string | null };
    const tenantId = user.tenantId;
    if (!tenantId) {
      return NextResponse.json(
        { error: "Tenant no resuelto en la sesión" },
        { status: 400 },
      );
    }

    const tenantClient = createTenantClient(tenantId);
    void tenantClient;

    const body = (await req.json()) as CommitRequestBody;
    const fileName =
      typeof body.fileName === "string" && body.fileName.trim()
        ? body.fileName.trim()
        : "tareas.pdf";
    const fileHash =
      typeof body.fileHash === "string" && body.fileHash.trim()
        ? body.fileHash.trim()
        : null;

    const rawTasks = Array.isArray(body.tasks) ? body.tasks : [];
    if (rawTasks.length === 0) {
      return NextResponse.json(
        { error: "No hay tareas seleccionadas para guardar" },
        { status: 400 },
      );
    }

    if (rawTasks.length > 100) {
      return NextResponse.json(
        { error: "Máximo 100 tareas por lote" },
        { status: 400 },
      );
    }

    const normalizedTasks = rawTasks.map((t, idx) =>
      normalizeExtractedTask(t, t?.sourcePage ?? idx + 1),
    );

    // Deduplicación interna dentro del mismo lote
    const seenBatchKeys = new Set<string>();
    const uniqueBatchTasks: ExtractedTaskDraft[] = [];
    const skippedDuplicates: Array<{ title: string; reason: string }> = [];

    for (const task of normalizedTasks) {
      const key = normalizeTitleKey(task.title, task.phaseKey);
      if (seenBatchKeys.has(key)) {
        skippedDuplicates.push({
          title: task.title,
          reason: "Duplicada dentro del mismo lote",
        });
        continue;
      }
      seenBatchKeys.add(key);
      uniqueBatchTasks.push(task);
    }

    // Deduplicación contra tareas existentes del tenant en Prisma
    const existingTasks = await prisma.task.findMany({
      where: {
        tenantId,
        title: { in: uniqueBatchTasks.map((t) => t.title) },
      },
      select: {
        id: true,
        title: true,
        phase: true,
      },
    });

    const existingKeys = new Set(
      existingTasks.map((row) =>
        normalizeTitleKey(row.title, row.phase ?? "OFFENSIVE"),
      ),
    );

    const tasksToCreate = uniqueBatchTasks.filter((task) => {
      const key = normalizeTitleKey(task.title, task.phaseKey);
      if (existingKeys.has(key)) {
        skippedDuplicates.push({
          title: task.title,
          reason: "Ya existe una tarea con el mismo título y fase",
        });
        return false;
      }
      return true;
    });

    const createdIds: string[] = [];

    if (tasksToCreate.length > 0) {
      const created = await prisma.$transaction(
        tasksToCreate.map((task) =>
          prisma.task.create({
            data: {
              tenantId,
              createdById: user.id ?? null,
              title: task.title,
              objective: task.objective || null,
              description: task.description || null,
              phase: task.phaseKey,
              subtaskId: task.subtaskId,
              durationMin: task.durationMin,
              playersCount: task.playersCount,
              spaceDimensions: task.spaceDimensions,
              positions: task.positions,
              coachingPoints: task.coachingPoints,
              rules: task.rules,
              sourceFileName: fileName,
              sourceFileHash: fileHash,
              sourcePage: task.sourcePage,
            },
            select: { id: true },
          }),
        ),
      );

      for (const row of created) {
        createdIds.push(row.id);
      }
    }

    return NextResponse.json({
      ok: true,
      tenantId,
      fileName,
      createdCount: createdIds.length,
      skippedCount: skippedDuplicates.length,
      createdIds,
      skippedDuplicates,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "No se pudieron guardar las tareas importadas",
        details: err instanceof Error ? err.message : "Error inesperado",
      },
      { status: 500 },
    );
  }
}
