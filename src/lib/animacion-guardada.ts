// ============================================================================
// PIZARRA ANIMADA GUARDADA — validación y parsing del JSON persistido
// ----------------------------------------------------------------------------
// El campo Task.animationData (Json?) almacena un objeto `Animacion`
// (src/lib/animaciones-ejercicio.ts) diseñado con el TacticalAnimationBuilder:
// fotogramas con coordenadas de fichas y balón. Nada de vídeo: el JSON de una
// pizarra completa queda por debajo de ~30 KB.
//
// Este módulo es la ÚNICA puerta de entrada del JSON a la base de datos y a la
// UI: lo usan el Server Action (saveTask), las rutas API de Pilar 2
// (/api/pilar2/tasks) y el Server Component de la biblioteca al serializar
// TaskCard. Reglas:
//   · Máx. 40 fotogramas × 22 fichas × etiquetas de 160 chars → presupuesto
//     de tamaño acotado de antemano (defensa en profundidad junto al guard de
//     bytes del API).
//   · Coordenadas acotadas al campo 105×68 y redondeadas a 1 decimal.
//   · Cualquier desviación → null: la tarea cae a la plantilla determinista
//     (seleccionarAnimacion) y la app NUNCA se rompe por un JSON corrupto.
// ============================================================================

import type { Animacion, BalonAnim, Eq, FichaAnim, Fotograma } from "./animaciones-ejercicio";
import { parseGrabacion, type GrabacionBoard } from "./board-grabacion";

export const ANIM_LIMITES = {
  fotogramas: 40,
  fichas: 22,
  etiqueta: 160,
  msMin: 300,
  msMax: 6000,
  bytesMax: 120_000, // ~120 KB: margen enorme para una pizarra real
} as const;

const TRAZOS = ["pase", "tiro", "conduccion"] as const;
const EQUIPOS: Eq[] = ["propia", "rival"];

// ---------------------------------------------------------------------------
// Formato 2 · LA PIZARRA DEL EDITOR (míster): BoardAnimationPayload
// («board-frames-v1», src/lib/board-animation.ts) — 2 fotogramas con fichas
// (propias, rivales, comodines, herramientas), dibujos y flechas. El editor
// SIEMPRE manda este formato al guardar una tarea; se valida en profundidad
// y se devuelve TAL CUAL: los lectores (PizarraAnimada y
// extractFramesFromAnimation) distinguen el formato con
// isBoardAnimationPayload() y lo renderizan nativamente.
// ---------------------------------------------------------------------------
const KINDS_TABLERO = ["propio", "rival", "comodin", "herramienta"] as const;

function numCoord(v: unknown, min: number, max: number): boolean {
  return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
}

function parseAnimacionTablero(o: Record<string, unknown>): Animacion | null {
  // Presupuesto de bytes idéntico al formato clásico (defensa en profundidad)
  if (JSON.stringify(o).length > ANIM_LIMITES.bytesMax) return null;
  if (!Array.isArray(o.frames) || o.frames.length !== 2) return null;

  for (const fr of o.frames) {
    if (typeof fr !== "object" || fr === null) return null;
    const f = fr as Record<string, unknown>;

    // Fichas del fotograma: ids únicos, coordenadas acotadas, kind conocido
    if (!Array.isArray(f.actors) || f.actors.length === 0 || f.actors.length > 60)
      return null;
    const ids = new Set<string>();
    for (const a of f.actors) {
      if (typeof a !== "object" || a === null) return null;
      const ficha = a as Record<string, unknown>;
      const id = typeof ficha.id === "string" ? ficha.id.trim() : "";
      if (!id || id.length > 32 || ids.has(id)) return null;
      ids.add(id);
      if (!numCoord(ficha.x, -5, 105) || !numCoord(ficha.y, -5, 105)) return null;
      if (
        typeof ficha.kind !== "string" ||
        !KINDS_TABLERO.includes(ficha.kind as (typeof KINDS_TABLERO)[number])
      )
        return null;
    }

    // Dibujos y flechas: coordenadas acotadas, ids únicos por lista
    for (const key of ["shapes", "arrows"] as const) {
      if (f[key] === undefined) continue;
      if (!Array.isArray(f[key]) || f[key].length > 80) return null;
      const idsLista = new Set<string>();
      for (const s of f[key]) {
        if (typeof s !== "object" || s === null) return null;
        const d = s as Record<string, unknown>;
        const id = typeof d.id === "string" ? d.id.trim() : "";
        if (!id || id.length > 32 || idsLista.has(id)) return null;
        idsLista.add(id);
        const campos = key === "shapes" ? ["x", "y", "w", "h"] : ["x1", "y1", "x2", "y2"];
        for (const k of campos) {
          if (d[k] !== undefined && !numCoord(d[k], -5, 105)) return null;
        }
      }
    }
  }

  // La GRABACIÓN del tapiz (míster 24-12-2026: «grabarla moviendo y así se
  // recrea») viaja con el payload y se valida en profundidad: si llega
  // corrupta se DESCARTA (quedan las dos fases) y la tarea no se rompe.
  let grabacion: GrabacionBoard | undefined;
  if (o.grabacion !== undefined && o.grabacion !== null) {
    const g = parseGrabacion(o.grabacion);
    if (g) grabacion = g;
  }

  // El tipo Animacion es el contrato de Task.animationData; el payload del
  // tablero viaja dentro de él de forma opaca y los lectores lo discriminan.
  // La grabación RAW se expulsa del resto: solo vuelve la VALIDADA (si llega
  // corrupta, fuera — sin dejar la versión sin validar por el camino).
  const { grabacion: _cruda, ...resto } = o as unknown as Animacion & { grabacion?: unknown };
  void _cruda;
  return {
    ...(resto as unknown as Animacion),
    ...(grabacion ? { grabacion } : {}),
  };
}

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

function coord(v: unknown, max: number): number | null {
  const n = num(v);
  if (n === null) return null;
  // Redondeo a 1 decimal: el JSON pesa menos y sobra precisión en un campo de 105 m
  return Math.round(Math.min(max, Math.max(0, n)) * 10) / 10;
}

function limpiarStr(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim().slice(0, max);
  return s.length > 0 ? s : null;
}

/** Ficha válida o null (el fotograma se descarta entero: no admitimos fichas a medias) */
function parseFicha(raw: unknown): FichaAnim | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const id = limpiarStr(o.id, 32);
  const x = coord(o.x, 105);
  const y = coord(o.y, 68);
  if (!id || x === null || y === null) return null;
  if (!EQUIPOS.includes(o.eq as Eq)) return null;

  let numDorsal: number | undefined;
  if (o.num !== undefined && o.num !== null) {
    const n = num(o.num);
    if (n === null || !Number.isInteger(n) || n < 0 || n > 99) return null;
    numDorsal = n;
  }

  const ficha: FichaAnim = { id, eq: o.eq as Eq, x, y };
  if (numDorsal !== undefined) ficha.num = numDorsal;
  return ficha;
}

function parseBalon(raw: unknown, idsValidos: Set<string>): BalonAnim | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const x = coord(o.x, 105);
  const y = coord(o.y, 68);
  if (x === null || y === null) return null;

  const balon: BalonAnim = { x, y };

  // `con`: el balón porta una ficha de ESTE fotograma (si no existe, se ignora)
  if (o.con !== undefined && o.con !== null) {
    const con = limpiarStr(o.con, 32);
    if (con && idsValidos.has(con)) balon.con = con;
  }
  if (o.trazo !== undefined && o.trazo !== null) {
    if (typeof o.trazo === "string" && (TRAZOS as readonly string[]).includes(o.trazo)) {
      balon.trazo = o.trazo as BalonAnim["trazo"];
    }
  }
  return balon;
}

function parseFotograma(raw: unknown): Fotograma | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.fichas) || o.fichas.length === 0) return null;
  if (o.fichas.length > ANIM_LIMITES.fichas) return null;

  const fichas: FichaAnim[] = [];
  for (const f of o.fichas) {
    const ficha = parseFicha(f);
    if (!ficha) return null;
    if (fichas.some((x) => x.id === ficha.id)) return null; // ids únicos por fotograma
    fichas.push(ficha);
  }

  const balon = parseBalon(o.balon, new Set(fichas.map((f) => f.id)));
  if (!balon) return null;

  const frame: Fotograma = { fichas, balon };

  const etiqueta = o.etiqueta === undefined || o.etiqueta === null ? null : limpiarStr(o.etiqueta, ANIM_LIMITES.etiqueta);
  if (etiqueta) frame.etiqueta = etiqueta;

  if (o.ms !== undefined && o.ms !== null) {
    const ms = num(o.ms);
    if (ms === null) return null;
    frame.ms = Math.round(Math.min(ANIM_LIMITES.msMax, Math.max(ANIM_LIMITES.msMin, ms)));
  }

  return frame;
}

/**
 * Valida y normaliza el JSON guardado. Devuelve la Animacion lista para
 * renderizar, o null si no es recuperable (→ la UI usa la plantilla
 * determinista y el guardado rechaza el payload con mensaje claro).
 */
export function parseAnimacionGuardada(raw: unknown): Animacion | null {
  if (typeof raw === "string") {
    if (raw.length > ANIM_LIMITES.bytesMax) return null;
    try {
      raw = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;

  // Formato del EDITOR de pizarra (míster): board-frames-v1 → ver arriba
  if (o.source === "board-frames-v1") return parseAnimacionTablero(o);

  if (!Array.isArray(o.fotogramas) || o.fotogramas.length === 0) return null;
  if (o.fotogramas.length > ANIM_LIMITES.fotogramas) return null;

  const fotogramas: Fotograma[] = [];
  for (const fr of o.fotogramas) {
    const frame = parseFotograma(fr);
    if (!frame) return null;
    fotogramas.push(frame);
  }

  return {
    clave: limpiarStr(o.clave, 40) ?? "personalizada",
    titulo: limpiarStr(o.titulo, 120) ?? "Pizarra de la tarea",
    descripcion: limpiarStr(o.descripcion, 300) ?? "Animación diseñada por el entrenador",
    fotogramas,
  };
}
