import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import type { PrismaClient } from "@prisma/client";
import { resolveApiContext } from "@/lib/pilar2-api";
import { buildCalendarPdfExtractionPrompt, parseGeminiCalendarResponse } from "@/lib/calendar-pdf-import";
import { persistCalendarImport } from "@/lib/calendar-persist";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB
// Mismo motor que el importador de tareas (míster 22-12-2026): gemini-3.5-flash-lite
// acepta PDF inlineData y capa gratuita; GEMINI_TASK_IMPORT_MODEL permite
// cambiarlo sin redeploy de código.
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

function estimatePdfPageCount(buffer: Buffer): number {
  const source = buffer.toString("latin1");
  const matches = source.match(/\/Type\s*\/Page\b/g);
  if (!matches) return 1;
  const pagesMatches = source.match(/\/Type\s*\/Pages\b/g);
  const pagesCount = pagesMatches ? pagesMatches.length : 0;
  return Math.max(1, matches.length - pagesCount);
}

function getGeminiApiKey(): string | null {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    null
  );
}

/** Equipo activo del míster: el último que usó, o el primero del club. */
async function resolverEquipoActivo(
  db: PrismaClient,
  userId: string,
): Promise<{ id: string; name: string } | null> {
  const userRow = await db.user.findUnique({
    where: { id: userId },
    select: { lastTeamId: true },
  });
  if (userRow?.lastTeamId) {
    const team = await db.team.findFirst({
      where: { id: userRow.lastTeamId },
      select: { id: true, name: true },
    });
    if (team) return team;
  }
  return db.team.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true },
  });
}

export async function POST(req: NextRequest) {
  try {
    // Patrón canónico de la app: sesión + Tenant Guard en un paso.
    const ctx = await resolveApiContext();
    if (!ctx.ok) return ctx.res;

    // El calendario es por EQUIPO de club: la plataforma no tiene club.
    if (ctx.user.role === "PLATFORM_ADMIN" || !ctx.clubId) {
      return NextResponse.json(
        { error: "El calendario se importa sobre el equipo activo de un club." },
        { status: 403 },
      );
    }
    // El botón solo lo usan cuerpos técnicos: el guard de servidor repite la
    // regla del importador de tareas («el guard real SIEMPRE vive en el servidor»).
    if (ctx.user.role === "ANALYST") {
      return NextResponse.json(
        { error: "Tu rol no puede importar el calendario desde PDF." },
        { status: 403 },
      );
    }

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "La importación del calendario no está activada: falta GEMINI_API_KEY en la configuración del servidor. El administrador debe añadirla en Vercel (Settings → Environment Variables) y redeployar.",
        },
        { status: 500 },
      );
    }

    const formData = await req.formData();
    const fileEntry = formData.get("file");

    if (!fileEntry || !(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "Debes adjuntar un archivo PDF en el campo 'file'" },
        { status: 400 },
      );
    }

    const fileName = fileEntry.name || "calendario.pdf";
    const isPdf =
      fileEntry.type === "application/pdf" ||
      fileName.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      return NextResponse.json(
        { error: "Solo se admiten archivos en formato PDF" },
        { status: 400 },
      );
    }

    if (fileEntry.size === 0) {
      return NextResponse.json(
        { error: "El archivo PDF está vacío" },
        { status: 400 },
      );
    }

    if (fileEntry.size > MAX_PDF_BYTES) {
      return NextResponse.json(
        { error: "El PDF supera el límite máximo de 15 MB" },
        { status: 413 },
      );
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const fileHash = crypto.createHash("sha256").update(buffer).digest("hex");
    void fileHash; // trazabilidad futura (idempotencia por hash)

    const pageCount = estimatePdfPageCount(buffer);
    const base64Pdf = buffer.toString("base64");
    const prompt = buildCalendarPdfExtractionPrompt(fileName);

    const model = process.env.GEMINI_TASK_IMPORT_MODEL || DEFAULT_GEMINI_MODEL;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: "application/pdf",
                  data: base64Pdf,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!geminiRes.ok) {
      const errorText = await geminiRes.text();
      return NextResponse.json(
        {
          error: "Error al procesar el calendario con Gemini",
          details: errorText.slice(0, 600),
        },
        { status: 502 },
      );
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText =
      geminiJson.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("")
        .trim() ?? "";

    if (!rawText) {
      return NextResponse.json(
        { error: "Gemini no devolvió contenido legible para el calendario" },
        { status: 422 },
      );
    }

    let extraido;
    try {
      extraido = parseGeminiCalendarResponse(rawText);
    } catch (parseError) {
      return NextResponse.json(
        {
          error: "No se pudo parsear la respuesta JSON de Gemini",
          details:
            parseError instanceof Error ? parseError.message : "Error desconocido",
          rawPreview: rawText.slice(0, 500),
        },
        { status: 422 },
      );
    }

    if (extraido.eventos.length === 0) {
      return NextResponse.json({
        ok: true,
        aviso:
          "La IA no detectó eventos de calendario en ese PDF (filas con fecha). Comprueba que sea el calendario de la temporada.",
        descartados: extraido.descartados,
        pageCount,
        resumen: {
          eventosCreados: 0,
          partidosCreados: 0,
          entrenamientosCreados: 0,
          duplicados: 0,
          partidosEnlazados: 0,
          desde: null,
          hasta: null,
        },
      });
    }

    // ---------- Escritura bajo Tenant Guard ----------
    const team = await resolverEquipoActivo(ctx.db, ctx.user.id);
    if (!team) {
      return NextResponse.json(
        { error: "Tu club aún no tiene un equipo creado." },
        { status: 400 },
      );
    }

    const resumen = await persistCalendarImport(ctx.db, {
      clubId: ctx.clubId,
      teamId: team.id,
      eventos: extraido.eventos,
      source: "PDF",
    });

    return NextResponse.json({
      ok: true,
      team: { id: team.id, name: team.name },
      detectados: extraido.eventos.length,
      descartados: extraido.descartados,
      pageCount,
      resumen,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Fallo interno al importar el calendario",
        details: err instanceof Error ? err.message : "Error inesperado",
      },
      { status: 500 },
    );
  }
}
