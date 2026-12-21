import {
  getFlatSubtasksForPhase,
  normalizePhaseKey,
  normalizePositionCode,
  type PositionCode,
} from "@/lib/taxonomy";

export type TaskImportConfidence = "high" | "medium" | "low";

export interface ExtractedTaskDraft {
  sourcePage: number;
  title: string;
  objective: string;
  description: string;
  durationMin: number | null;
  playersCount: number | null;
  spaceDimensions: string | null;
  phaseKey: string;
  groupKey: string | null;
  subtaskId: string | null;
  subtaskName: string | null;
  positions: PositionCode[];
  coachingPoints: string[];
  rules: string[];
  confidence: TaskImportConfidence;
  warnings: string[];
}

export interface PdfImportPayload {
  fileName: string;
  fileHash: string;
  pageCount: number;
  tasks: ExtractedTaskDraft[];
}

export function buildTaxonomyPromptContext(): string {
  const phases = [
    "ACTIVATION",
    "OFFENSIVE",
    "DEFENSIVE_TRANSITION",
    "DEFENSIVE",
    "OFFENSIVE_TRANSITION",
    "RONDOS",
    "SSG",
    "CONDITIONED_GAMES",
    "SET_PIECE",
  ];

  const catalog = phases.map((phaseKey) => {
    const subtasks = getFlatSubtasksForPhase(phaseKey).map((s) => ({
      id: s.id,
      groupKey: s.groupKey,
      name: s.name,
    }));
    return { phaseKey, subtasks };
  });

  return JSON.stringify(catalog);
}

export function buildTaskPdfExtractionPrompt(fileName: string): string {
  const taxonomyCatalog = buildTaxonomyPromptContext();

  return [
    "Eres un analista táctico de fútbol. Extrae todas las tareas de entrenamiento presentes en el documento PDF adjunto.",
    `Archivo: ${fileName}`,
    "Devuelve ÚNICAMENTE un JSON válido con la estructura:",
    '{ "tasks": [ { "sourcePage": 1, "title": "", "objective": "", "description": "", "durationMin": 15, "playersCount": 12, "spaceDimensions": "30x20m", "phaseKey": "OFFENSIVE", "groupKey": "JUEGOS_DE_POSICION", "subtaskId": "off-pos-ubicacion-ocupacion-espacial", "positions": ["PD", "PO"], "coachingPoints": [], "rules": [], "confidence": "high", "warnings": [] } ] }',
    "Reglas estrictas:",
    "1. Si una página contiene varias tareas, devuelve un objeto por cada tarea.",
    "2. Mapea phaseKey, groupKey y subtaskId al catálogo oficial proporcionado; si no encaja con seguridad, pon null en groupKey/subtaskId y añade una nota en warnings.",
    "3. Usa códigos de demarcación como POR, LTD, LTI, DFC, CAR_D, CAR_I, MCD, PD, PO, MC, MCO, MD, MI, ED, EI, DC.",
    "4. No inventes números si no aparecen; usa null.",
    `Catálogo oficial: ${taxonomyCatalog}`,
  ].join("\n");
}

function asNullablePositiveInt(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return Math.round(value);
  }
  if (typeof value === "string") {
    const parsed = Number.parseInt(value.replace(/[^\d]/g, ""), 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0);
}

function normalizeConfidence(value: unknown): TaskImportConfidence {
  if (value === "high" || value === "medium" || value === "low") return value;
  return "medium";
}

export function normalizeExtractedTask(raw: unknown, fallbackPage = 1): ExtractedTaskDraft {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const warnings = asStringArray(obj.warnings);

  const sourcePage = asNullablePositiveInt(obj.sourcePage) ?? fallbackPage;
  const rawTitle = typeof obj.title === "string" ? obj.title.trim() : "";
  const title = rawTitle || `Tarea importada (pág. ${sourcePage})`;
  if (!rawTitle) warnings.push("Título no detectado; se asignó uno provisional.");

  const phaseKey = normalizePhaseKey(
    typeof obj.phaseKey === "string" && obj.phaseKey.trim() ? obj.phaseKey : "OFFENSIVE",
  );

  const subtasks = getFlatSubtasksForPhase(phaseKey);
  const rawSubtaskId = typeof obj.subtaskId === "string" ? obj.subtaskId.trim() : "";
  const matchedSubtask = subtasks.find((s) => s.id === rawSubtaskId) ?? null;

  const rawGroupKey = typeof obj.groupKey === "string" ? obj.groupKey.trim() : "";
  const groupKey = matchedSubtask?.groupKey ?? (rawGroupKey || null);
  const subtaskId = matchedSubtask?.id ?? null;
  const subtaskName = matchedSubtask?.name ?? null;

  if (rawSubtaskId && !matchedSubtask) {
    warnings.push(`Subtarea "${rawSubtaskId}" no coincide con ${phaseKey}; revísala.`);
  }

  const rawPositions = Array.isArray(obj.positions) ? obj.positions : [];
  const positionsSet = new Set<PositionCode>();
  for (const pos of rawPositions) {
    if (typeof pos === "string") {
      const normalized = normalizePositionCode(pos);
      if (normalized) positionsSet.add(normalized);
    }
  }

  return {
    sourcePage,
    title,
    objective: typeof obj.objective === "string" ? obj.objective.trim() : "",
    description: typeof obj.description === "string" ? obj.description.trim() : "",
    durationMin: asNullablePositiveInt(obj.durationMin),
    playersCount: asNullablePositiveInt(obj.playersCount),
    spaceDimensions:
      typeof obj.spaceDimensions === "string" && obj.spaceDimensions.trim()
        ? obj.spaceDimensions.trim()
        : null,
    phaseKey,
    groupKey,
    subtaskId,
    subtaskName,
    positions: Array.from(positionsSet),
    coachingPoints: asStringArray(obj.coachingPoints),
    rules: asStringArray(obj.rules),
    confidence: normalizeConfidence(obj.confidence),
    warnings,
  };
}

export function parseGeminiTaskExtractionResponse(
  rawText: string,
  fileName: string,
  fileHash: string,
  pageCount = 1,
): PdfImportPayload {
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsed = JSON.parse(cleaned) as Record<string, unknown>;
  const rawTasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];

  const tasks = rawTasks.map((item, idx) => normalizeExtractedTask(item, idx + 1));

  return {
    fileName,
    fileHash,
    pageCount,
    tasks,
  };
}
