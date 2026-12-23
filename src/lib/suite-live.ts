// ============================================================================
// PILAR 3 — SUITE MASTER EN DIRECTO · motor puro (sin React)
// ----------------------------------------------------------------------------
// El míster pidió (23-12-2026): «INCLUYE LAS HERRAMIENTAS QUE HAY EN EL
// MÉTODO / TACTIC SUITE MASTER DENTRO DE LA SECCIÓN ANÁLISIS QUE NO TIENE O
// FALTAN EN ANÁLISIS EN LA SECCIÓN PARTIDOS MANTENIENDO EL DISEÑO».
// Este módulo trae al tablón de Partidos (LiveMatchBoard) las herramientas de
// la Suite Maestra que faltaban, como FUNCIONES PURAS testeables: tipos del
// trazo de dibujo (flecha/carrera/zona/línea/texto), colores y velocidades
// oficiales del mock, test de golpeo / traslación / rotación de trazos y la
// etiqueta compuesta (techo 140, igual que composeAbpLabel). La pizarra del
// tablón nunca toca la BD: la libreta vive en localStorage por partido.
// ============================================================================

/// Punto en coordenadas del lienzo (px del stage, no %)
export type SuitePoint = { x: number; y: number };

/// Trazo de dibujo táctico — MISMA semántica que la Suite Maestra:
/// PASS flecha con punta · LINE línea recta · RUN carrera punteada ·
/// ZONA elipse · TEXT etiqueta sobre caja oscura.
export type SuiteDrawStroke =
  | {
      id: string;
      tool: "PASS" | "LINE";
      color: string;
      width: number;
      start: SuitePoint;
      end: SuitePoint;
    }
  | {
      id: string;
      tool: "RUN";
      color: string;
      width: number;
      points: SuitePoint[];
    }
  | {
      id: string;
      tool: "ZONE";
      color: string;
      width: number;
      start: SuitePoint;
      end: SuitePoint;
    }
  | {
      id: string;
      tool: "TEXT";
      color: string;
      width: number;
      text: string;
      pos: SuitePoint;
    };

/// Secciones de escritura de la Suite (la 4ª del tablón rápido «TRANSICION»
/// aquí se llama TRANSICIONES, como en la Suite Maestra)
export type SuiteSectionId = "OFENSIVA" | "DEFENSIVA" | "ABP" | "TRANSICIONES";

/// Lo que el panel Suite envía al tablón para registrar (el tablón lo
/// convierte en ACTION de telemetría + auto-clip de vídeo)
export type SuiteSaveInput = {
  eventLabel: string; /// etiqueta compuesta ≤140 (ACTION, texto libre)
  section: SuiteSectionId;
  videoSeconds: number | null; /// segundo de vídeo del instante
  annotations: SuiteDrawStroke[]; /// captura de los trazos dibujados
  durationSec: number | null; /// duración si viene de un intervalo Inicio/Fin
};

/// Fila de la libreta en directo (la que devuelve el tablón al panel)
export type SuiteLiveRow = {
  id: string; /// id del MatchTelemetryEvent creado
  minute: number; /// minuto autoritativo del reloj del tablón
  clockText: string; /// mm:ss capturado al registrar
  section: SuiteSectionId;
  sectionLabel: string; /// chip visible (OFENSIVA / DEFENSIVA / ABP / TRANSICIONES)
  eventLabel: string;
  videoOffsetSec: number | null;
  durationSec: number | null;
  annotationCount: number;
  annotations: SuiteDrawStroke[];
};

export type SuiteSaveResult = SuiteLiveRow;

/// Velocidades sincronizadas vídeo+cronómetro del mock (x1 x2 x4 x8)
export const SUITE_LIVE_SPEEDS = [1, 2, 4, 8] as const;
export type SuiteSpeedMultiplier = (typeof SUITE_LIVE_SPEEDS)[number];

/// Los 5 colores de dibujo EXACTOS de la Suite Maestra
export const DRAW_COLORS = ["#facc15", "#ef4444", "#a8d878", "#38bdf8", "#ffffff"];

/// Presets por sección — MISMA CLAVE que la Suite Maestra: los eventos
/// guardados en la Suite aparecen aquí y viceversa (una sola libreta de la casa)
export const SECTION_PRESETS_STORAGE_KEY = "catedra_section_saved_events_v1";

/// Libreta de la Suite en directo, POR PARTIDO (sobrevive recargas; no toca BD)
export function libretaKey(matchId: string): string {
  return `catedra.suite.live.events.v1.${matchId}`;
}

export const SUITE_LIVE_MAX_ROWS = 60;

/// Lee la libreta en directo del partido (solo cliente; tolera JSON roto)
export function loadSuiteLiveRows(matchId: string): SuiteLiveRow[] {
  try {
    const raw = window.localStorage.getItem(libretaKey(matchId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (r): r is SuiteLiveRow =>
          r &&
          typeof r.id === "string" &&
          typeof r.eventLabel === "string" &&
          typeof r.section === "string",
      )
      .slice(0, SUITE_LIVE_MAX_ROWS);
  } catch {
    return [];
  }
}

/// Guarda la libreta en directo del partido (cuota llena → silencio, la
/// libreta sigue en memoria)
export function persistSuiteLiveRows(matchId: string, rows: SuiteLiveRow[]): void {
  try {
    window.localStorage.setItem(
      libretaKey(matchId),
      JSON.stringify(rows.slice(0, SUITE_LIVE_MAX_ROWS)),
    );
  } catch {
    // cuota llena / modo privado: la libreta sigue en memoria
  }
}

/// Evento de ventana para que TODAS las vistas del análisis multi-herramienta
/// (libreta del panel, pestaña Estadísticas, pestaña A.B.P.) se enteren al
/// instante de que la libreta del partido cambió — registre quien registre.
export const SUITE_LIVE_ROWS_CHANGED_EVENT = "catedra.suite.live.rows.changed";

export function notifySuiteLiveRowsChanged(): void {
  try {
    window.dispatchEvent(new CustomEvent(SUITE_LIVE_ROWS_CHANGED_EVENT));
  } catch {
    // sin window (SSR) o eventos bloqueados: las vistas recargarán al montar
  }
}

export function onSuiteLiveRowsChanged(handler: () => void): () => void {
  try {
    window.addEventListener(SUITE_LIVE_ROWS_CHANGED_EVENT, handler);
    return () => window.removeEventListener(SUITE_LIVE_ROWS_CHANGED_EVENT, handler);
  } catch {
    return () => {};
  }
}

/**
 * Compone la etiqueta del evento Suite (techo 140, igual que composeAbpLabel):
 * une los trozos con « · » (acción + resultados A.B.P., texto libre + rango…)
 * y devuelve null si no queda nada útil.
 */
export function composeSuiteEventLabel(
  ...parts: Array<string | null | undefined>
): string | null {
  const label = parts
    .filter((p) => typeof p === "string" && p.trim().length > 0)
    .map((p) => p!.trim())
    .join(" · ");
  if (!label) return null;
  return label.length > 140 ? label.slice(0, 140) : label;
}

/// mm:ss corto (padStart 2: 00:05, no 00:5)
export function formatSecondsShort(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

// ---------- geometría del lienzo (puras, testeables) ----------

export function distToSegment(p: SuitePoint, a: SuitePoint, b: SuitePoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

/// Tirador de ROTACIÓN: 20px más allá del extremo de la flecha/línea
export function getSuiteRotateHandlePoint(s: SuiteDrawStroke): SuitePoint | null {
  if (s.tool !== "PASS" && s.tool !== "LINE") return null;
  const angle = Math.atan2(s.end.y - s.start.y, s.end.x - s.start.x);
  const offsetDist = 20;
  return {
    x: s.end.x + Math.cos(angle) * offsetDist,
    y: s.end.y + Math.sin(angle) * offsetDist,
  };
}

export function hitTestSuiteRotateHandle(s: SuiteDrawStroke, pt: SuitePoint): boolean {
  const handle = getSuiteRotateHandlePoint(s);
  if (!handle) return false;
  return Math.hypot(pt.x - handle.x, pt.y - handle.y) <= 12;
}

/// ¿El toque cae sobre el trazo? (caja de texto · segmento · elipse · polilínea)
export function hitTestSuiteStroke(s: SuiteDrawStroke, pt: SuitePoint): boolean {
  if (s.tool === "TEXT") {
    const fontSize = Math.max(12, s.width * 4 + 4);
    const estW = Math.max(36, s.text.length * (fontSize * 0.62) + 12);
    const estH = fontSize + 10;
    return (
      pt.x >= s.pos.x - 8 &&
      pt.x <= s.pos.x + estW &&
      pt.y >= s.pos.y - estH + 4 &&
      pt.y <= s.pos.y + 8
    );
  }

  if (s.tool === "PASS" || s.tool === "LINE") {
    const threshold = Math.max(11, s.width * 3 + 7);
    return distToSegment(pt, s.start, s.end) <= threshold;
  }

  if (s.tool === "ZONE") {
    const rx = Math.max(8, Math.abs(s.end.x - s.start.x) / 2);
    const ry = Math.max(8, Math.abs(s.end.y - s.start.y) / 2);
    const cx = (s.start.x + s.end.x) / 2;
    const cy = (s.start.y + s.end.y) / 2;
    const norm =
      ((pt.x - cx) ** 2) / (rx * rx) + ((pt.y - cy) ** 2) / (ry * ry);
    return norm <= 1.05;
  }

  // RUN — carreras punteadas (guard explícito: la unión no deja afinar solo
  // por descarte cuando la firma cambia)
  if (s.tool !== "RUN") return false;
  if (s.points.length < 2) return false;
  const threshold = Math.max(10, s.width * 3 + 6);
  for (let i = 0; i < s.points.length - 1; i++) {
    if (distToSegment(pt, s.points[i], s.points[i + 1]) <= threshold) {
      return true;
    }
  }
  return false;
}

/// Traslación pura (mover con ✋): TEXT mueve pos · RUN mueve puntos ·
/// el resto mueve start/end
export function translateSuiteStroke(
  s: SuiteDrawStroke,
  dx: number,
  dy: number,
): SuiteDrawStroke {
  if (s.tool === "TEXT") {
    return { ...s, pos: { x: s.pos.x + dx, y: s.pos.y + dy } };
  }
  if (s.tool === "RUN") {
    return {
      ...s,
      points: s.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })),
    };
  }
  return {
    ...s,
    start: { x: s.start.x + dx, y: s.start.y + dy },
    end: { x: s.end.x + dx, y: s.end.y + dy },
  };
}

/// Rotación pura del tirador: gira el extremo manteniendo la longitud fija
export function rotateSuiteStrokeToPoint(
  s: SuiteDrawStroke,
  pt: SuitePoint,
  fixedLength: number,
): SuiteDrawStroke {
  if (s.tool !== "PASS" && s.tool !== "LINE") return s;
  const angle = Math.atan2(pt.y - s.start.y, pt.x - s.start.x);
  return {
    ...s,
    end: {
      x: s.start.x + Math.cos(angle) * fixedLength,
      y: s.start.y + Math.sin(angle) * fixedLength,
    },
  };
}

/// hex → rgba() con alfa (relleno de zonas)
export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(250, 204, 21, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
