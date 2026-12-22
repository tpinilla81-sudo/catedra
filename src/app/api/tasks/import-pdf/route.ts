import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { resolveApiContext } from "@/lib/pilar2-api";
import {
  buildTaskPdfExtractionPrompt,
  parseGeminiTaskExtractionResponse,
} from "@/lib/task-pdf-import";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB
// gemini-2.5-flash ya NO se sirve a claves nuevas (404 «no longer available to
// new users»); gemini-3.5-flash-lite es el vigente: acepta PDF inlineData y capa
// gratuita. GEMINI_TASK_IMPORT_MODEL permite cambiarlo sin redeploy de código.
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

function estimatePdfPageCount(buffer: Buffer): number {
  const source = buffer.toString("latin1");
  const matches = source.match(/\/Type\s*\/Page\b/g);
  if (!matches) return 1;
  // En algunos PDFs /Pages también coincide; acotamos con seguridad.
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

export async function POST(req: NextRequest) {
  try {
    // Patrón canónico de la app: sesión + Tenant Guard en un paso (el clubId
    // viene SIEMPRE del JWT; la versión original leía de la sesión un campo
    // tenantId que NO existe → la API devolvía 400 siempre y nunca pudo usarse).
    const ctx = await resolveApiContext();
    if (!ctx.ok) return ctx.res;
    void ctx.db; // el guard ya validó sesión+club; la extracción no toca la BD

    // El botón solo lo ven COACH_ADMIN/PLATFORM_ADMIN: el guard de servidor
    // repite la regla («el guard real SIEMPRE vive en el servidor») y mañana
    // se estrecha aquí si el míster lo quiere aún más cerrado.
    if (ctx.user.role === "ANALYST") {
      return NextResponse.json(
        { error: "Tu rol no puede generar tareas desde PDF." },
        { status: 403 },
      );
    }

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "La generación desde PDF no está activada: falta GEMINI_API_KEY en la configuración del servidor. El administrador debe añadirla en Vercel (Settings → Environment Variables) y redeployar.",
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

    const fileName = fileEntry.name || "tareas.pdf";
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

    const fileHash = crypto
      .createHash("sha256")
      .update(buffer)
      .digest("hex");

    const pageCount = estimatePdfPageCount(buffer);
    const base64Pdf = buffer.toString("base64");
    const prompt = buildTaskPdfExtractionPrompt(fileName);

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
          error: "Error al procesar el PDF con Gemini",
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
        { error: "Gemini no devolvió contenido legible para el PDF" },
        { status: 422 },
      );
    }

    let payload;
    try {
      payload = parseGeminiTaskExtractionResponse(
        rawText,
        fileName,
        fileHash,
        pageCount,
      );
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

    return NextResponse.json({
      ok: true,
      clubId: ctx.clubId,
      import: payload,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Fallo interno al importar el PDF",
        details: err instanceof Error ? err.message : "Error inesperado",
      },
      { status: 500 },
    );
  }
}
