import {
  getFlatSubtasksForPhase,
  normalizePhaseKey,
  normalizePositionCode,
  type PositionCode,
} from "@/lib/taxonomy";

export type TaskImportConfidence = "high" | "medium" | "low";

// ---------------------------------------------------------------------------
// ANIMACIÓN EXTRAÍDA DEL PDF (míster 22-12-2026: «la manera más automática y
// rápida de generar la animación en una tarea... que lo tiene que hacer
// también con el pdf subido»). La IA lee las viñetas del PDF como imagen y
// devuelve la secuencia de MOMENTOS en coordenadas normalizadas 0-100
// (porcentaje del ancho y del alto del espacio, ataque hacia la derecha).
// El relleno (task-pdf-fill.ts) convierte estos fotogramas en las DOS fases
// de la pizarra del editor → la animación queda VISTA y EDITABLE por el
// míster antes de guardar y viaja por el MISMO camino que la pizarra manual
// (compileBoardAnimation → Task.animationData). Sin tabla nueva, sin
// migración: si la extracción no sale, la pizarra queda como siempre.
// ---------------------------------------------------------------------------

/** Ficha (jugador) de un momento del dibujo. */
export interface FichaExtraida {
  id: string;
  eq: "propia" | "rival";
  x: number; // 0..100 porcentaje del ancho
  y: number; // 0..100 porcentaje del alto
  num?: number; // dorsal si se ve en el dibujo
}

/** Balón en un momento. `con` = id de la ficha que lo porta. */
export interface BalonExtraido {
  x: number;
  y: number;
  con?: string;
}

/** Un MOMENTO del dibujo (una viñeta del PDF). */
export interface FotogramaExtraido {
  fichas: FichaExtraida[];
  balon: BalonExtraido | null;
  etiqueta?: string;
}

/** Pase/conducción visible en el PDF entre dos fichas. */
export interface FlechaExtraida {
  desde: string;
  hasta: string;
  /** MOMENTO n en el que ocurre (1-based). */
  momento: number;
  tipo?: "pase" | "conduccion" | "tiro";
}

export interface AnimacionExtraida {
  fotogramas: FotogramaExtraido[];
  flechas: FlechaExtraida[];
}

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
  /** null = el PDF no trae dibujo aprovechable → la pizarra queda como está. */
  animacion: AnimacionExtraida | null;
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
    '{ "tasks": [ { "sourcePage": 1, "title": "", "objective": "", "description": "", "durationMin": 15, "playersCount": 12, "spaceDimensions": "30x20m", "phaseKey": "OFFENSIVE", "groupKey": "JUEGOS_DE_POSICION", "subtaskId": "off-pos-ubicacion-ocupacion-espacial", "positions": ["PD", "PO"], "coachingPoints": [], "rules": [], "confidence": "high", "warnings": [], "animacion": { "fotogramas": [ { "fichas": [ { "id": "1", "eq": "propia", "x": 10, "y": 50, "num": 1 }, { "id": "r1", "eq": "rival", "x": 50, "y": 40 } ], "balon": { "x": 20, "y": 50, "con": "1" }, "etiqueta": "Disposición inicial" } ], "flechas": [ { "desde": "1", "hasta": "7", "momento": 2, "tipo": "pase" } ] } } ] }',
    "Reglas estrictas:",
    "1. Si una página contiene varias tareas, devuelve un objeto por cada tarea.",
    "2. Mapea phaseKey, groupKey y subtaskId al catálogo oficial proporcionado; si no encaja con seguridad, pon null en groupKey/subtaskId y añade una nota en warnings.",
    "3. Usa códigos de demarcación como POR, LTD, LTI, DFC, CAR_D, CAR_I, MCD, PD, PO, MC, MCO, MD, MI, ED, EI, DC.",
    "4. No inventes números si no aparecen; usa null.",
    "5. animacion (OPCIONAL): si el PDF dibuja el ejercicio sobre un campo o viñeta, extrae la secuencia de momentos para la animación. Coordenadas en porcentajes 0-100 (x = ancho, y = alto, y=0 arriba, ataque hacia la derecha x=100). Un fotograma por momento/viñeta del dibujo (máximo 8, la disposición inicial PRIMERA). eq: «propia» para el equipo del entrenador y «rival» para los oponentes; num = dorsal solo si es legible. balon = posición del balón en ese momento y con = id de la ficha que lo porta. flechas = pases/conducciones/tiros visibles entre fichas, con el momento (1-based) en el que ocurren, máximo 12. Si el dibujo es confuso o no hay viñetas, animacion: null — jamás la inventes.",
    "6. Si el PDF sigue la plantilla CF Método (cabecera TÍTULO/OBJETIVO/DURACIÓN/JUGADORES/ESPACIO/FASE + viñeta de campo + líneas MOMENTO n), cada diapositiva/página es UNA tarea y cada MOMENTO n es un fotograma de animacion, en orden. Las páginas SIN esa cabecera —portada, instrucciones o el banco de desplegables y herramientas de la plantilla— NO son tareas: ignóralas.",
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

// ---------------------------------------------------------------------------
// NORMALIZACIÓN DE LA ANIMACIÓN — misma filosofía que animacion-guardada.ts:
// cualquier desviación se recorta o se descarta; si al final no queda nada
// aprovechable, null (la pizarra del editor queda como está y NADA se rompe).
// Límites alineados con el tablero: ≤8 momentos, ≤22 fichas por momento,
// coordenadas 0-100 con 1 decimal.
// ---------------------------------------------------------------------------

const ANIM_EXTRACT_LIMITES = {
  fotogramas: 8,
  fichas: 22,
  flechas: 12,
  etiqueta: 160,
} as const;

function coordAnim(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  return Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
}

function fichaExtraida(raw: unknown): FichaExtraida | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const id = typeof o.id === "string" ? o.id.trim().slice(0, 16) : "";
  const eq = o.eq === "rival" ? "rival" : o.eq === "propia" ? "propia" : null;
  const x = coordAnim(o.x);
  const y = coordAnim(o.y);
  if (!id || !eq || x === null || y === null) return null;
  const ficha: FichaExtraida = { id, eq, x, y };
  if (typeof o.num === "number" && Number.isInteger(o.num) && o.num >= 0 && o.num <= 99) {
    ficha.num = o.num;
  }
  return ficha;
}

function fotogramaExtraido(raw: unknown): FotogramaExtraido | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.fichas) || o.fichas.length === 0) return null;

  const fichas: FichaExtraida[] = [];
  const ids = new Set<string>();
  for (const rawFicha of o.fichas.slice(0, ANIM_EXTRACT_LIMITES.fichas * 2)) {
    const ficha = fichaExtraida(rawFicha);
    if (!ficha || ids.has(ficha.id)) continue;
    ids.add(ficha.id);
    fichas.push(ficha);
    if (fichas.length >= ANIM_EXTRACT_LIMITES.fichas) break;
  }
  if (fichas.length === 0) return null;

  const fotograma: FotogramaExtraido = { fichas, balon: null };

  if (typeof o.balon === "object" && o.balon !== null) {
    const b = o.balon as Record<string, unknown>;
    const bx = coordAnim(b.x);
    const by = coordAnim(b.y);
    if (bx !== null && by !== null) {
      const balon: BalonExtraido = { x: bx, y: by };
      const con = typeof b.con === "string" ? b.con.trim().slice(0, 16) : "";
      if (con && ids.has(con)) balon.con = con;
      fotograma.balon = balon;
    }
  }

  const etiqueta = typeof o.etiqueta === "string" ? o.etiqueta.trim().slice(0, ANIM_EXTRACT_LIMITES.etiqueta) : "";
  if (etiqueta) fotograma.etiqueta = etiqueta;

  return fotograma;
}

export function normalizeAnimacionExtraida(raw: unknown): AnimacionExtraida | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.fotogramas) || o.fotogramas.length === 0) return null;

  const fotogramas: FotogramaExtraido[] = [];
  for (const rawFotograma of o.fotogramas.slice(0, ANIM_EXTRACT_LIMITES.fotogramas * 2)) {
    const fotograma = fotogramaExtraido(rawFotograma);
    if (fotograma) {
      fotogramas.push(fotograma);
      if (fotogramas.length >= ANIM_EXTRACT_LIMITES.fotogramas) break;
    }
  }
  if (fotogramas.length === 0) return null;

  const anim: AnimacionExtraida = { fotogramas, flechas: [] };

  if (Array.isArray(o.flechas)) {
    const idsBeat0 = new Set(fotogramas[0].fichas.map((fch) => fch.id));
    for (const rawFlecha of o.flechas.slice(0, ANIM_EXTRACT_LIMITES.flechas * 2)) {
      if (anim.flechas.length >= ANIM_EXTRACT_LIMITES.flechas) break;
      if (typeof rawFlecha !== "object" || rawFlecha === null) continue;
      const fl = rawFlecha as Record<string, unknown>;
      const desde = typeof fl.desde === "string" ? fl.desde.trim().slice(0, 16) : "";
      const hasta = typeof fl.hasta === "string" ? fl.hasta.trim().slice(0, 16) : "";
      if (!desde || !hasta || desde === hasta) continue;
      if (!idsBeat0.has(desde) || !idsBeat0.has(hasta)) continue; // pases entre fichas del momento inicial
      const momentoNum = typeof fl.momento === "number" && Number.isInteger(fl.momento) ? fl.momento : 1;
      const tipo = fl.tipo === "conduccion" || fl.tipo === "tiro" ? fl.tipo : "pase";
      anim.flechas.push({ desde, hasta, momento: Math.min(ANIM_EXTRACT_LIMITES.fotogramas, Math.max(1, momentoNum)), tipo });
    }
  }

  return anim;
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
    animacion: normalizeAnimacionExtraida(obj.animacion),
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
