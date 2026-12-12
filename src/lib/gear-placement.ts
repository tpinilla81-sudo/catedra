// ============================================================================
// PILAR 1 · MATERIAL SOBRE EL VÍDEO — colocación en la pizarra animada
// ----------------------------------------------------------------------------
// El míster pidió que las herramientas configuradas en el editor (conos,
// vallas, balones, picas, escaleras…) SALGAN EN EL VÍDEO de la tarea. La
// «pizarra en movimiento» dibuja ahora una capa estática con el material
// repartido por la zona del campo declarada en la tarea.
//
// Reglas:
//   · Mismo espacio que las fichas: campo 105 × 68 m, ataque a la derecha.
//   · Determinista: hash del id de la tarea → misma colocación en servidor
//     y cliente (sin parpadeo de hidratación) y estable entre recargas.
//   · La zona (FIELD_ZONES) encuadra el material; «Campo en blanco» usa un
//     rectángulo genérico central (es una zona sin dibujo, no sin material).
//   · Cantidades grandes se CAPAN para que el vídeo siga legible (20 conos
//     → 10 dibujados; la cantidad real siempre va en los chips de texto).
// ============================================================================

import { fieldZoneRect } from "@/lib/field-zone";
import type { TaskEquipment } from "@/lib/training-gear";

/** Un objeto de material colocado sobre el campo. rot en grados. */
export type MaterialAnim = { id: string; code: string; x: number; y: number; rot: number };

/** Tope de objetos dibujados por código (legibilidad del vídeo). */
const CAP_POR_CODIGO: Record<string, number> = {
  CONOS: 10,
  VALLAS: 6,
  PICAS: 8,
  ESCALERA: 2,
  BALONES: 6,
  AROS: 6,
  PETOS: 4,
  BALIZAS: 2,
  PORTERIAS: 2,
  MANIQUIES: 5,
  CUERDAS: 3,
  COLCHONETAS: 3,
};

/** Tope TOTAL de objetos por vídeo y orden para recortar si se pasa. */
const CAP_TOTAL = 18;
const PRIORIDAD = [
  "CONOS",
  "VALLAS",
  "PICAS",
  "ESCALERA",
  "BALONES",
  "AROS",
  "MANIQUIES",
  "BALIZAS",
  "PORTERIAS",
  "PETOS",
  "CUERDAS",
  "COLCHONETAS",
];

// ---------- Determinismo (sin Math.random: SSR/CSR idénticos) ----------

function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Corriente pseudo-aleatoria determinista 0..1 (xorshift sobre la semilla). */
function rng(seed: string): () => number {
  let h = hash32(seed) || 0x9e3779b9;
  return () => {
    h ^= h << 13;
    h >>>= 0;
    h ^= h >>> 7;
    h ^= h << 17;
    h >>>= 0;
    return (h % 100000) / 100000;
  };
}

// ---------- Encuadre por zona (rect % del dibujo → metros 105×68) ----------

type RectM = { x0: number; y0: number; x1: number; y1: number };

function rectEnMetros(zoneLabel: string | null | undefined): RectM {
  const r = fieldZoneRect(zoneLabel);
  // Campo en blanco / zona desconocida: rectángulo genérico central.
  const rect = r ?? { left: 16, top: 18, width: 68, height: 64 };
  const mx0 = (rect.left / 100) * 105;
  const my0 = (rect.top / 100) * 68;
  const mw = (rect.width / 100) * 105;
  const mh = (rect.height / 100) * 68;
  // Margen interior ~8% para no pisar líneas ni bordes del campo.
  const insetX = mw * 0.08;
  const insetY = mh * 0.08;
  return {
    x0: Math.max(3, mx0 + insetX),
    y0: Math.max(2.5, my0 + insetY),
    x1: Math.min(102, mx0 + mw - insetX),
    y1: Math.min(65.5, my0 + mh - insetY),
  };
}

// ---------- Colocadores por herramienta (posiciones dentro del rect) ----------

type Colocador = (rect: RectM, n: number, rnd: () => number) => Array<{ x: number; y: number; rot: number }>;

const filaCentrada = (rect: RectM, n: number, sep: number, rot: number, rnd: () => number) => {
  const cx = (rect.x0 + rect.x1) / 2;
  const cy = (rect.y0 + rect.y1) / 2;
  const paso = Math.min(sep, (rect.x1 - rect.x0) / Math.max(n, 1));
  return Array.from({ length: n }, (_, i) => ({
    x: cx + (i - (n - 1) / 2) * paso + (rnd() - 0.5) * 0.6,
    y: cy + (rnd() - 0.5) * 1.2,
    rot,
  }));
};

// Conos: slalom en zigzag suave a lo largo del eje mayor de la zona.
const conosZigZag = (rect: RectM, n: number, rnd: () => number): Array<{ x: number; y: number; rot: number }> => {
  const spanX = rect.x1 - rect.x0;
  const spanY = rect.y1 - rect.y0;
  const horizontal = spanX >= spanY;
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const onda = Math.sin(t * Math.PI) * (horizontal ? spanY : spanX) * 0.26 * (rnd() > 0.5 ? 1 : -1);
    return horizontal
      ? { x: rect.x0 + spanX * (0.08 + 0.84 * t) + (rnd() - 0.5) * 0.5, y: (rect.y0 + rect.y1) / 2 + onda + (rnd() - 0.5) * 0.5, rot: 0 }
      : { x: (rect.x0 + rect.x1) / 2 + onda + (rnd() - 0.5) * 0.5, y: rect.y0 + spanY * (0.08 + 0.84 * t) + (rnd() - 0.5) * 0.5, rot: 0 };
  });
};

const COLOCADORES: Record<string, Colocador> = {
  CONOS: conosZigZag,
  // Vallas: circuito en fila; si la zona es más alta que ancha, la fila va en vertical.
  VALLAS: (rect, n, rnd) => {
    const vertical = rect.y1 - rect.y0 > rect.x1 - rect.x0;
    const cx = (rect.x0 + rect.x1) / 2;
    const cy = (rect.y0 + rect.y1) / 2;
    const span = vertical ? rect.y1 - rect.y0 : rect.x1 - rect.x0;
    const paso = Math.min(4.6, span / Math.max(n, 1));
    return Array.from({ length: n }, (_, i) => ({
      x: vertical ? cx + (rnd() - 0.5) * 1.2 : cx + (i - (n - 1) / 2) * paso,
      y: vertical ? cy + (i - (n - 1) / 2) * paso : cy + (rnd() - 0.5) * 1.2,
      rot: vertical ? 90 : 0,
    }));
  },
  // Picas: slalom de regates, alternando arriba/abajo.
  PICAS: (rect, n, rnd) => {
    const spanX = rect.x1 - rect.x0;
    const cy = (rect.y0 + rect.y1) / 2;
    const amp = Math.min((rect.y1 - rect.y0) / 2.4, 6);
    return Array.from({ length: n }, (_, i) => ({
      x: rect.x0 + spanX * (0.1 + (0.8 * i) / Math.max(n - 1, 1)),
      y: cy + (i % 2 === 0 ? -amp : amp) * (0.55 + rnd() * 0.45),
      rot: 0,
    }));
  },
  // Escalera de coordinación: una/larga en el eje mayor de la zona.
  ESCALERA: (rect, n) => {
    const vertical = rect.y1 - rect.y0 > rect.x1 - rect.x0;
    const cx = (rect.x0 + rect.x1) / 2;
    const cy = (rect.y0 + rect.y1) / 2;
    const off = n === 2 ? 3.2 : 0;
    return Array.from({ length: n }, (_, i) => ({
      x: vertical ? cx + (i === 0 ? -off : off) : cx,
      y: vertical ? cy : cy + (i === 0 ? -off : off),
      rot: vertical ? 90 : 0,
    }));
  },
  // Balones: piña de balones lista para el ejercicio.
  BALONES: (rect, n, rnd) => {
    const bx = rect.x0 + (rect.x1 - rect.x0) * 0.16;
    const by = rect.y0 + (rect.y1 - rect.y0) * 0.24;
    return Array.from({ length: n }, (_, i) => {
      const fila = Math.floor(i / 3);
      const col = i % 3;
      return { x: bx + col * 1.7 + (rnd() - 0.5) * 0.4, y: by + fila * 1.7 + (rnd() - 0.5) * 0.4, rot: 0 };
    });
  },
  AROS: (rect, n, rnd) => {
    const cx = (rect.x0 + rect.x1) / 2;
    const cy = (rect.y0 + rect.y1) / 2;
    return Array.from({ length: n }, (_, i) => {
      const fila = Math.floor(i / 3);
      const col = i % 3;
      return { x: cx + (col - 1) * 3.4 + (rnd() - 0.5) * 0.5, y: cy + (fila - 0.5) * 3.4 + (rnd() - 0.5) * 0.5, rot: 0 };
    });
  },
  PETOS: (rect, n, rnd) => filaCentrada(rect, n, 1.6, 0, rnd),
  BALIZAS: (rect, n) => {
    const cx = (rect.x0 + rect.x1) / 2;
    const cy = (rect.y0 + rect.y1) / 2;
    const off = Math.min((rect.x1 - rect.x0) * 0.28, 9);
    return Array.from({ length: n }, (_, i) => ({
      x: cx + (i % 2 === 0 ? -off : off),
      y: cy + (i >= 2 ? 4 : 0),
      rot: i % 2 === 0 ? 180 : 0,
    }));
  },
  PORTERIAS: (rect, n) => {
    const cx = (rect.x0 + rect.x1) / 2;
    const cy = (rect.y0 + rect.y1) / 2;
    const off = Math.min((rect.x1 - rect.x0) * 0.3, 10);
    return Array.from({ length: n }, (_, i) => ({
      x: cx + (i % 2 === 0 ? -off : off),
      y: cy,
      rot: i % 2 === 0 ? 270 : 90,
    }));
  },
  MANIQUIES: (rect, n, rnd) => filaCentrada(rect, n, 1.9, 0, rnd),
  CUERDAS: (rect, n, rnd) => filaCentrada(rect, n, 3.4, 0, rnd),
  COLCHONETAS: (rect, n, rnd) => filaCentrada(rect, n, 4.2, 0, rnd),
};

/**
 * Coloca el material de la tarea sobre el campo 105×68. Determinista:
 * mismas entradas (taskId + material + zona) → misma salida siempre.
 */
export function colocarMaterial(
  taskId: string,
  equipment: TaskEquipment[],
  zoneLabel: string | null | undefined,
): MaterialAnim[] {
  if (!taskId || !Array.isArray(equipment) || equipment.length === 0) return [];
  const rect = rectEnMetros(zoneLabel);

  const porPrioridad = [...equipment]
    .filter((e) => e && typeof e.code === "string" && Number.isFinite(e.qty) && e.qty > 0)
    .sort((a, b) => PRIORIDAD.indexOf(a.code) - PRIORIDAD.indexOf(b.code));

  const out: MaterialAnim[] = [];
  for (const e of porPrioridad) {
    const cap = CAP_POR_CODIGO[e.code] ?? 4;
    const n = Math.min(Math.round(e.qty), cap);
    const colocador = COLOCADORES[e.code];
    if (!colocador) continue;
    // Semilla por tarea+código: la misma tarea siempre coloca igual.
    const rnd = rng(`${taskId}::${e.code}`);
    const spots = colocador(rect, n, rnd);
    spots.forEach((s, i) => {
      out.push({ id: `mat-${e.code.toLowerCase()}-${i}`, code: e.code, x: s.x, y: s.y, rot: s.rot });
    });
  }

  // Recorte de legibilidad: si hay demasiados objetos, cada código se recorta
  // PROPORCIONALMENTE (mínimo 1) — siempre se ve algo de CADA herramienta
  // marcada; la cantidad real sigue en los chips de texto.
  if (out.length > CAP_TOTAL) {
    const factor = CAP_TOTAL / out.length;
    const recortado: MaterialAnim[] = [];
    for (const e of porPrioridad) {
      const delCode = out.filter((m) => m.code === e.code);
      if (delCode.length === 0) continue;
      const n = Math.max(1, Math.floor(delCode.length * factor));
      recortado.push(...delCode.slice(0, n));
    }
    return recortado;
  }
  return out;
}
