// ============================================================================
// GRABACIÓN DEL TAPIZ DE TAREAS — la animación se hace MOVIENDO (24-12-2026)
// ----------------------------------------------------------------------------
// Petición del míster: «además para hacer la animación lo que vamos hacer es
// grabarla moviendo y así se recrea». Se acabó construir la jugada a golpes
// de fases: se pulsa GRABAR, se mueven las fichas (y los dibujos) como en la
// pizarra real y lo que se hace queda GRABADO; RECREAR repite ese movimiento
// exactamente — mismas fichas, mismos tiempos, mismo recorrido.
//
// FORMATO (viaja DENTRO del payload board-frames-v1 de Task.animationData):
//   grabacion = { version: 1, duracionMs, base: { step }, muestras }
//   · base   → la fase (0 = Fase 1) desde la que se empezó a grabar: el estado
//     inicial de TODO (fichas, dibujos y flechas) es el de esa fase.
//   · muestras → SOLO lo que cambió en cada instante (delta encoding), para
//     que el JSON siga siendo ligero: mover 3 fichas 10 s ~ 20 KB.
//     a = fichas/herramientas (x, y) · s = dibujos (x, y, rotation) ·
//     r = flechas (x1, y1, x2, y2). Coordenadas en el espacio del tapiz
//     (fichas y dibujos 0..100 con y en % del alto; flechas igual).
//
// REGLAS DE ORO (como en la pizarra táctica física):
//   · Mientras se GRABA no se añade ni se quita nada: el conjunto de objetos
//     es FIJO del primer al último fotograma → la recreación interpola por id
//     sin ambigüedad.
//   · Determinista: misma grabación → misma recreación (funciones puras).
//   · Validación dura al guardar (parseGrabacion): cualquier desviación →
//     null y la grabación se descarta SIN romper la tarea (quedan las fases).
// ============================================================================

import type { BoardActor, BoardArrow, BoardFrame, BoardShape } from "./board-animation";

// ---------- tipos ----------

/** Un instante de la grabación: SOLO los objetos que se movieron desde la
 *  muestra anterior (delta). Todo lo que no aparece sigue como estaba. */
export type MuestraGrabacion = {
  /** ms desde el inicio de la grabación (ascendentes, sin repetidos). */
  t: number;
  /** Fichas/herramientas movidas: id + posición nueva. */
  a?: Array<{ id: string; x: number; y: number }>;
  /** Dibujos movidos/girados: id + posición (+ rotación si cambió). */
  s?: Array<{ id: string; x: number; y: number; rot?: number }>;
  /** Flechas movidas o con punta arrastrada. */
  r?: Array<{ id: string; x1: number; y1: number; x2: number; y2: number }>;
};

export type GrabacionBoard = {
  version: 1;
  /** Duración total de la jugada grabada, en ms. */
  duracionMs: number;
  /** Fase desde la que se grabó (0 = Fase 1 · Disposición). */
  base: { step: 0 | 1 };
  muestras: MuestraGrabacion[];
};

// ---------- límites (defensa en profundidad junto al guard de bytes) ----------

export const GRABACION_LIMITES = {
  muestras: 1500, // ~50 s muestreando a 30 Hz
  duracionMsMax: 120_000, // 2 minutos
  idsPorMuestra: 80,
} as const;

const redondea = (v: number): number => Math.round(v * 10) / 10;
export const enCampoX = (x: number): number => redondea(Math.min(105, Math.max(0, x)));
export const enCampoY = (yPct: number): number => redondea(Math.min(105, Math.max(0, yPct)));

// ---------- grabadora (estado mutable del editor) ----------

/** Instante de una muestra: el editor apunta deltas y el CORTADOR los cierra
 *  cada ~50 ms (20 Hz) — suficiente para recrear el gesto y ligero en JSON. */
export const CORTA_MS = 50;

/** Delta que el editor acumula entre cortes (mutado por el drag). */
export type PendienteGrabacion = Required<Pick<MuestraGrabacion, "a" | "s" | "r">>;

export function pendienteVacia(): PendienteGrabacion {
  return { a: [], s: [], r: [] };
}

/** Añade (o sobreescribe) el estado de un objeto en el delta pendiente. */
export function apuntarFicha(p: PendienteGrabacion, id: string, x: number, y: number): void {
  const q = p.a.find((it) => it.id === id);
  if (q) {
    q.x = enCampoX(x);
    q.y = enCampoY(y);
  } else {
    p.a.push({ id, x: enCampoX(x), y: enCampoY(y) });
  }
}

export function apuntarDibujo(
  p: PendienteGrabacion,
  id: string,
  x: number,
  y: number,
  rot?: number,
): void {
  const q = p.s.find((it) => it.id === id);
  if (q) {
    q.x = enCampoX(x);
    q.y = enCampoY(y);
    if (rot !== undefined) q.rot = Math.round(rot);
  } else {
    p.s.push({
      id,
      x: enCampoX(x),
      y: enCampoY(y),
      ...(rot !== undefined ? { rot: Math.round(rot) } : {}),
    });
  }
}

export function apuntarFlecha(
  p: PendienteGrabacion,
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): void {
  const q = p.r.find((it) => it.id === id);
  if (q) {
    q.x1 = enCampoX(x1);
    q.y1 = enCampoY(y1);
    q.x2 = enCampoX(x2);
    q.y2 = enCampoY(y2);
  } else {
    p.r.push({ id, x1: enCampoX(x1), y1: enCampoY(y1), x2: enCampoX(x2), y2: enCampoY(y2) });
  }
}

/** Cierra el delta pendiente en una muestra con su instante (si trae algo). */
export function cerrarMuestra(
  p: PendienteGrabacion,
  tMs: number,
): MuestraGrabacion | null {
  const m: MuestraGrabacion = { t: Math.max(0, Math.round(tMs)) };
  if (p.a.length) m.a = p.a.map((it) => ({ ...it }));
  if (p.s.length) m.s = p.s.map((it) => ({ ...it }));
  if (p.r.length) m.r = p.r.map((it) => ({ ...it }));
  if (!m.a && !m.s && !m.r) return null;
  return m;
}

// ---------- recreación (funciones puras) ----------

type PosA = { x: number; y: number };
type PosS = { x: number; y: number; rot: number };
type PosR = { x1: number; y1: number; x2: number; y2: number };

/** Un fotograma COMPLETO de la recreación (todos los objetos, con su estado). */
export type EstadoGrabado = {
  t: number;
  a: Map<string, PosA>;
  s: Map<string, PosS>;
  r: Map<string, PosR>;
};

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

function estadoDeMuestra(base: EstadoGrabado, m: MuestraGrabacion): EstadoGrabado {
  const a = new Map(base.a);
  const s = new Map(base.s);
  const r = new Map(base.r);
  for (const it of m.a ?? []) a.set(it.id, { x: it.x, y: it.y });
  for (const it of m.s ?? [])
    s.set(it.id, { x: it.x, y: it.y, rot: it.rot ?? base.s.get(it.id)?.rot ?? 0 });
  for (const it of m.r ?? []) r.set(it.id, { x1: it.x1, y1: it.y1, x2: it.x2, y2: it.y2 });
  return { t: m.t, a, s, r };
}

/** Snapshot inicial: el estado de la fase base en el momento de pulsar GRABAR. */
export function estadoBase(base: BoardFrame): EstadoGrabado {
  const a = new Map<string, PosA>();
  const s = new Map<string, PosS>();
  const r = new Map<string, PosR>();
  for (const it of base.actors) a.set(it.id, { x: it.x, y: it.y });
  for (const it of base.shapes)
    s.set(it.id, { x: it.x, y: it.y, rot: it.rotation ?? 0 });
  for (const it of base.arrows)
    r.set(it.id, { x1: it.x1, y1: it.y1, x2: it.x2, y2: it.y2 });
  return { t: 0, a, s, r };
}

/** Precomputa TODOS los fotogramas completos de la recreación (base + cada
 *  muestra aplicada). Una sola vez por reproducción; luego es todo interpolar. */
export function construirEstados(
  base: BoardFrame,
  grabacion: GrabacionBoard,
): EstadoGrabado[] {
  const estados: EstadoGrabado[] = [estadoBase(base)];
  for (const m of grabacion.muestras) {
    estados.push(estadoDeMuestra(estados[estados.length - 1], m));
  }
  return estados;
}

function interpolaEstado(A: EstadoGrabado, B: EstadoGrabado, k: number): EstadoGrabado {
  const a = new Map<string, PosA>();
  const s = new Map<string, PosS>();
  const r = new Map<string, PosR>();
  for (const [id, p] of A.a) {
    const q = B.a.get(id);
    a.set(id, q ? { x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k) } : p);
  }
  for (const [id, p] of A.s) {
    const q = B.s.get(id);
    s.set(
      id,
      q
        ? { x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), rot: lerp(p.rot, q.rot, k) }
        : p,
    );
  }
  for (const [id, p] of A.r) {
    const q = B.r.get(id);
    r.set(
      id,
      q
        ? {
            x1: lerp(p.x1, q.x1, k),
            y1: lerp(p.y1, q.y1, k),
            x2: lerp(p.x2, q.x2, k),
            y2: lerp(p.y2, q.y2, k),
          }
        : p,
    );
  }
  return { t: lerp(A.t, B.t, k), a, s, r };
}

/** Estado del tapiz en el instante t (ms): busca el par de fotogramas que
 *  rodea a t y interpola — la recreación del gesto, a 60 fps si hace falta. */
export function estadoEn(estados: EstadoGrabado[], tMs: number): EstadoGrabado {
  if (estados.length === 0) throw new Error("grabación sin estados");
  if (estados.length === 1) return estados[0];
  const t = Math.max(0, tMs);
  if (t <= estados[0].t) return estados[0];
  const ultimo = estados[estados.length - 1];
  if (t >= ultimo.t) return ultimo;
  let i = 0;
  while (i + 1 < estados.length && estados[i + 1].t < t) i++;
  const A = estados[i];
  const B = estados[i + 1];
  const span = B.t - A.t;
  const k = span > 0 ? (t - A.t) / span : 0;
  return interpolaEstado(A, B, k);
}

/** Aplica un estado recreado a las listas del tapiz (mismos objetos, otras
 *  posiciones): los estilos (colores, dorsales, escala) quedan intactos. */
export function aplicarEstado(
  base: BoardFrame,
  estado: EstadoGrabado,
): { actors: BoardActor[]; shapes: BoardShape[]; arrows: BoardArrow[] } {
  return {
    actors: base.actors.map((it) => {
      const p = estado.a.get(it.id);
      return p ? { ...it, x: p.x, y: p.y } : it;
    }),
    shapes: base.shapes.map((it) => {
      const p = estado.s.get(it.id);
      return p ? { ...it, x: p.x, y: p.y, rotation: p.rot } : it;
    }),
    arrows: base.arrows.map((it) => {
      const p = estado.r.get(it.id);
      return p ? { ...it, x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2 } : it;
    }),
  };
}

// ---------- validación al guardar ----------

const idOk = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 32;

const coordOk = (v: unknown): boolean =>
  typeof v === "number" && Number.isFinite(v) && v >= -5 && v <= 105;

/** Valida la grabación que llega del JSON. null → se descarta (quedan las
 *  fases); la app NUNCA se rompe por una grabación corrupta. */
export function parseGrabacion(raw: unknown): GrabacionBoard | null {
  if (typeof raw !== "object" || raw === null) return null;
  const g = raw as Record<string, unknown>;
  if (g.version !== 1) return null;
  const dur = g.duracionMs;
  if (typeof dur !== "number" || !Number.isFinite(dur) || dur <= 0 || dur > GRABACION_LIMITES.duracionMsMax)
    return null;
  const base = g.base;
  if (typeof base !== "object" || base === null) return null;
  const step = (base as Record<string, unknown>).step;
  if (step !== 0 && step !== 1) return null;
  if (!Array.isArray(g.muestras) || g.muestras.length === 0) return null;
  if (g.muestras.length > GRABACION_LIMITES.muestras) return null;

  const muestras: MuestraGrabacion[] = [];
  let prevT = -1;
  for (const rawM of g.muestras) {
    if (typeof rawM !== "object" || rawM === null) return null;
    const m = rawM as Record<string, unknown>;
    const t = m.t;
    if (typeof t !== "number" || !Number.isFinite(t) || t < 0 || t > dur) return null;
    if (t <= prevT) return null; // ascendentes estrictos
    prevT = t;

    const muestra: MuestraGrabacion = { t: Math.round(t) };
    for (const [key, cap] of [
      ["a", GRABACION_LIMITES.idsPorMuestra],
      ["s", GRABACION_LIMITES.idsPorMuestra],
      ["r", GRABACION_LIMITES.idsPorMuestra],
    ] as const) {
      if (m[key] === undefined || m[key] === null) continue;
      if (!Array.isArray(m[key]) || m[key].length === 0 || m[key].length > cap) return null;
      const lista: Array<Record<string, unknown>> = m[key];
      for (const it of lista) {
        if (typeof it !== "object" || it === null) return null;
        if (!idOk(it.id)) return null;
        const campos =
          key === "a"
            ? ["x", "y"]
            : key === "s"
              ? ["x", "y"]
              : ["x1", "y1", "x2", "y2"];
        for (const c of campos) {
          if (!coordOk(it[c])) return null;
        }
        if (key === "s" && it.rot !== undefined) {
          if (typeof it.rot !== "number" || !Number.isFinite(it.rot)) return null;
        }
      }
      if (key === "a") {
        muestra.a = lista.map((it) => ({ id: it.id as string, x: it.x as number, y: it.y as number }));
      } else if (key === "s") {
        muestra.s = lista.map((it) => ({
          id: it.id as string,
          x: it.x as number,
          y: it.y as number,
          ...(it.rot !== undefined ? { rot: it.rot as number } : {}),
        }));
      } else {
        muestra.r = lista.map((it) => ({
          id: it.id as string,
          x1: it.x1 as number,
          y1: it.y1 as number,
          x2: it.x2 as number,
          y2: it.y2 as number,
        }));
      }
    }
    if (!muestra.a && !muestra.s && !muestra.r) return null;
    muestras.push(muestra);
  }

  return {
    version: 1,
    duracionMs: Math.round(dur),
    base: { step },
    muestras,
  };
}
