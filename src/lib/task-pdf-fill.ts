// ============================================================================
// PDF → EDITOR MANUAL — el puente entre la extracción de la API (Gemini) y
// los campos del editor de tareas.
// ----------------------------------------------------------------------------
// Flujo decidido por el míster (22-12-2026): el botón vive DENTRO del editor
// de tarea; al pulsarlo se elige un PDF, la API lo analiza y la tarea se
// GENERA EN EL PROPIO FORMULARIO «como si fuese manual, pero la hace el API».
// Como el editor ya está abierto en la RUTA EXACTA de la biblioteca (el tipo y
// la sub-tarea del árbol desde el que se creó), la tarea se guarda YA ORDENADA
// en ese sitio: esta función NO toca la sub-tarea y solo sugiere la clase
// (family) cuando el editor se abrió SIN ruta (botón genérico «Nueva tarea»).
// Puro y sin dependencias de runtime → testeable con bun sin Prisma ni red.
// ============================================================================

import type { ExtractedTaskDraft } from "@/lib/task-pdf-import";

/** Fases del juego válidas en el SERVIDOR (src/lib/library-access.ts PHASES). */
export const GAME_PHASES_VALIDAS = [
  "OFFENSIVE",
  "DEFENSIVE",
  "OFF_TRANSITION",
  "DEF_TRANSITION",
  "SET_PIECE",
] as const;

/**
 * phaseKey del PDF (vocabulario del catálogo de extracción) → fases del juego
 * del servidor. Solo los 5 mapeos DIRECTOS; RONDOS/SSG/CONDITIONED_GAMES/
 * ACTIVATION describen la CLASE (family), no una fase del juego, y ahí
 * devuelven null (el editor conserva sus fases actuales).
 */
export const PDF_PHASE_TO_GAME_PHASES: Record<string, string[]> = {
  OFFENSIVE: ["OFFENSIVE"],
  DEFENSIVE: ["DEFENSIVE"],
  OFFENSIVE_TRANSITION: ["OFF_TRANSITION"],
  DEFENSIVE_TRANSITION: ["DEF_TRANSITION"],
  SET_PIECE: ["SET_PIECE"],
};

/**
 * phaseKey del PDF → CLASE de la taxonomía oficial (TASK_TIPOS). SOLO se
 * aplica como sugerencia cuando el editor se abrió sin ruta del árbol; con
 * ruta preseleccionada, la ruta del árbol MANDA («se guarda ya ordenada»).
 */
export const PDF_PHASE_TO_FAMILY: Record<string, string> = {
  ACTIVATION: "activacion",
  OFFENSIVE: "fase-ofensiva",
  DEFENSIVE_TRANSITION: "transicion-defensiva",
  DEFENSIVE: "fase-defensiva",
  OFFENSIVE_TRANSITION: "transicion-ofensiva",
  RONDOS: "rondos",
  SSG: "ssg",
  CONDITIONED_GAMES: "partidos-condicionados",
  SET_PIECE: "abp",
};

export interface PdfEditorFill {
  title: string;
  objective: string;
  /** El desarrollo/consignas del PDF aterrizan en «Definición del trabajo». */
  definicionTrabajo: string;
  durationMin: number;
  /** null = dejar los equipos que ya están en el editor. */
  teamSizes: number[] | null;
  spaceLengthM: number | null;
  spaceWidthM: number | null;
  spaceNote: string | null;
  coachingPoints: string[];
  rulesOfProvocation: string[];
  /** null = dejar las fases que ya están en el editor. */
  phases: string[] | null;
  /** Sugerencia de clase SOLO para editores abiertos sin ruta del árbol. */
  familySuggestion: string | null;
}

export interface PdfFillResult {
  fill: PdfEditorFill;
  /** Notas para el míster: suposiciones y datos que debe revisar. */
  notes: string[];
}

/**
 * «30x20m» / «30 X 20» / «30m x 20m» / «30×20» → metros. Un solo número
 * («30m») → solo largo. Algo no numérico («media cancha») → nota textual.
 */
export function parsePdfSpaceDimensions(raw: string | null | undefined): {
  lengthM: number | null;
  widthM: number | null;
  note: string | null;
} {
  const text = (raw ?? "").trim();
  if (!text) return { lengthM: null, widthM: null, note: null };

  const pair = text.match(/(\d+(?:[.,]\d+)?)\s*(?:m)?\s*[xX×*]\s*(\d+(?:[.,]\d+)?)\s*m?/);
  if (pair) {
    const lengthM = Number.parseFloat(pair[1].replace(",", "."));
    const widthM = Number.parseFloat(pair[2].replace(",", "."));
    if (Number.isFinite(lengthM) && Number.isFinite(widthM)) {
      return {
        lengthM: Math.round(lengthM),
        widthM: Math.round(widthM),
        note: null,
      };
    }
  }

  const single = text.match(/(\d+(?:[.,]\d+)?)\s*m?\b/);
  if (single) {
    const lengthM = Number.parseFloat(single[1].replace(",", "."));
    if (Number.isFinite(lengthM) && lengthM > 0) {
      return {
        lengthM: Math.round(lengthM),
        widthM: null,
        note: `Espacio según el PDF: ${text} (ancho no indicado)`,
      };
    }
  }

  return { lengthM: null, widthM: null, note: `Espacio según el PDF: ${text}` };
}

/**
 * Construye el relleno del editor a partir de una tarea extraída del PDF.
 * Nunca lanza: todo lo dudoso se convierte en NOTA para el míster.
 */
export function buildPdfFillFromDraft(
  draft: ExtractedTaskDraft,
  opts: { hasPresetRoute: boolean },
): PdfFillResult {
  const notes: string[] = [];

  const title = draft.title.trim() || `Tarea del PDF (pág. ${draft.sourcePage})`;
  const objective = draft.objective.trim();
  if (!objective) notes.push("Sin objetivo detectado — añádelo tú");

  // Jugadores: el PDF da el TOTAL de jugadores; los equipos se reparten a
  // partes iguales (12 → 6v6, 11 → 6v5) — suposición declarada en la nota.
  let teamSizes: number[] | null = null;
  const total = draft.playersCount ?? null;
  if (total !== null && total >= 2 && Number.isFinite(total)) {
    const a = Math.ceil(total / 2);
    const b = total - a;
    teamSizes = [a, b];
    notes.push(`Equipos estimados ${a}v${b} según ${total} jugadores — ajústalos si el PDF lo detalla`);
  } else if (total !== null) {
    notes.push(`Jugadores detectados (${total}) sin reparto claro — revisa los equipos`);
  }

  const space = parsePdfSpaceDimensions(draft.spaceDimensions);
  if (space.note) notes.push(space.note);

  // Fases del juego: solo mapeo directo; sin coincidencia se conservan las
  // que ya trae el editor.
  const phases = PDF_PHASE_TO_GAME_PHASES[draft.phaseKey] ?? null;

  // La RUTA (clase/sub-tarea) manda desde el árbol: solo se sugiere family
  // cuando el editor se abrió sin ruta. La sub-tarea NUNCA se toca.
  let familySuggestion: string | null = null;
  if (!opts.hasPresetRoute) {
    familySuggestion = PDF_PHASE_TO_FAMILY[draft.phaseKey] ?? null;
    if (familySuggestion) {
      notes.push(`Clase sugerida por la IA: ${familySuggestion} — puedes cambiarla en el desplegable`);
    }
  }

  if (draft.positions.length > 0) {
    notes.push(`Demarcaciones detectadas (${draft.positions.join(", ")}) — la ficha de tarea no las guarda, tenlas a mano`);
  }

  for (const warning of draft.warnings) {
    notes.push(warning);
  }

  return {
    fill: {
      title,
      objective,
      definicionTrabajo: draft.description.trim(),
      durationMin: draft.durationMin ?? 20,
      teamSizes,
      spaceLengthM: space.lengthM,
      spaceWidthM: space.widthM,
      spaceNote: space.note ?? null,
      coachingPoints: draft.coachingPoints,
      rulesOfProvocation: draft.rules,
      phases,
      familySuggestion,
    },
    notes,
  };
}
