"use server";

// ============================================================================
// SERVER ACTIONS — PIZARRAS GUARDADAS (pizarra táctica física)
// ----------------------------------------------------------------------------
// Petición del míster 22-12-2026: «poder guardar pizarras para utilizarlas
// en edición otras veces con el nombre del partido, que lo lee de la app de
// partidos».
//
//   guardarPizarra → archiva el estado FÍSICO completo del tablero (imanes +
//                    tinta + trazos con regla + superficie) con el nombre del
//                    partido elegido de la app de partidos. 1:1 con el
//                    partido: guardar de nuevo SOBREESCRIBE (actualizada).
//   abrirPizarra   → devuelve el estado guardado para repintarlo en el
//                    tablero y seguir editándolo.
//   quitarPizarra  → tira la pizarra guardada a la basura.
//
// El nombre NUNCA lo trae el cliente: se construye en el servidor desde el
// partido real de la app de partidos («vs/@ rival»). El estado que guarda el
// cliente se NORMALIZA aquí (sanitizar números, colores y longitudes) antes
// de tocar la base: el cliente es territorio hostil.
// ============================================================================

import { revalidatePath } from "next/cache";
import { requireTenantContext } from "@/lib/session";

// ---------- el estado físico que se archiva (foto del tablero) ----------
export type EstadoPizarra = {
  version: 1;
  superficie: "verde" | "blanca";
  imanes: Array<{
    id: string;
    tipo: "jugador" | "portero" | "balon";
    equipo: "propio" | "rival" | null;
    x: number;
    y: number;
  }>;
  trazos: Array<{
    color: string;
    ancho: number;
    puntos: Array<[number, number]>;
    borrar?: boolean;
  }>;
  figuras: Array<{
    id: string;
    tipo: "flecha" | "flecha-discontinua" | "recta" | "circulo";
    color: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }>;
};

export type GuardarPizarraResult =
  | { ok: true; nombre: string; actualizada: boolean }
  | { ok: false; error: string };

export type AbrirPizarraResult =
  | { ok: true; nombre: string; estado: EstadoPizarra }
  | { ok: false; error: string };

export type QuitarPizarraResult =
  | { ok: true }
  | { ok: false; error: string };

// ---------- límites físicos del archivador ----------
const MAX_IMANES = 120;
const MAX_TRAZOS = 500;
const MAX_PUNTOS = 6000; // por trazo (tinta a mano alzada)
const MAX_FIGURAS = 400;
const MAX_ESTADO_BYTES = 3_000_000;

const TIPOS_IMAN = new Set(["jugador", "portero", "balon"]);
const TIPOS_FIGURA = new Set(["flecha", "flecha-discontinua", "recta", "circulo"]);
const ID_OK = /^[\w:-]{1,48}$/;
// Solo tintas de rotulador o el rojo translúcido del círculo de zona.
const COLOR_OK = /^#[0-9a-fA-F]{3,8}$|^rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(0|1|0?\.\d+)\s*\)$/;

const num = (v: unknown, min: number, max: number, def: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;

/** Normaliza el estado que trae el cliente; null si es inservible. */
function normalizarEstado(bruto: unknown): EstadoPizarra | null {
  if (!bruto || typeof bruto !== "object") return null;
  const e = bruto as Record<string, unknown>;

  const superficie = e.superficie === "blanca" ? "blanca" : "verde";

  if (!Array.isArray(e.imanes) || e.imanes.length === 0) return null;
  const imanes: EstadoPizarra["imanes"] = [];
  for (const m of e.imanes.slice(0, MAX_IMANES)) {
    if (!m || typeof m !== "object") continue;
    const r = m as Record<string, unknown>;
    if (typeof r.id !== "string" || !ID_OK.test(r.id)) continue;
    if (typeof r.tipo !== "string" || !TIPOS_IMAN.has(r.tipo)) continue;
    const equipo =
      r.equipo === "propio" || r.equipo === "rival" ? r.equipo : null;
    imanes.push({
      id: r.id,
      tipo: r.tipo as EstadoPizarra["imanes"][number]["tipo"],
      equipo,
      x: num(r.x, 0, 100, 50),
      y: num(r.y, 0, 100, 50),
    });
  }
  if (imanes.length === 0) return null;

  const trazos: EstadoPizarra["trazos"] = [];
  if (Array.isArray(e.trazos)) {
    for (const t of e.trazos.slice(0, MAX_TRAZOS)) {
      if (!t || typeof t !== "object") continue;
      const r = t as Record<string, unknown>;
      if (typeof r.color !== "string" || !COLOR_OK.test(r.color.trim())) continue;
      if (!Array.isArray(r.puntos) || r.puntos.length === 0) continue;
      const puntos: Array<[number, number]> = [];
      for (const p of (r.puntos as unknown[]).slice(0, MAX_PUNTOS)) {
        if (!Array.isArray(p) || p.length < 2) continue;
        puntos.push([
          num(p[0], 0, 1, 0),
          num(p[1], 0, 1, 0),
        ]);
      }
      if (puntos.length === 0) continue;
      trazos.push({
        color: r.color.trim(),
        ancho: num(r.ancho, 0.5, 60, 3),
        puntos,
        borrar: r.borrar === true ? true : undefined,
      });
    }
  }

  const figuras: EstadoPizarra["figuras"] = [];
  if (Array.isArray(e.figuras)) {
    for (const f of e.figuras.slice(0, MAX_FIGURAS)) {
      if (!f || typeof f !== "object") continue;
      const r = f as Record<string, unknown>;
      if (typeof r.id !== "string" || !ID_OK.test(r.id)) continue;
      if (typeof r.tipo !== "string" || !TIPOS_FIGURA.has(r.tipo)) continue;
      if (typeof r.color !== "string" || !COLOR_OK.test(r.color.trim())) continue;
      figuras.push({
        id: r.id,
        tipo: r.tipo as EstadoPizarra["figuras"][number]["tipo"],
        color: r.color.trim(),
        x1: num(r.x1, 0, 1, 0),
        y1: num(r.y1, 0, 1, 0),
        x2: num(r.x2, 0, 1, 0),
        y2: num(r.y2, 0, 1, 0),
      });
    }
  }

  const estado: EstadoPizarra = { version: 1, superficie, imanes, trazos, figuras };
  if (JSON.stringify(estado).length > MAX_ESTADO_BYTES) return null;
  return estado;
}

const idOk = (v: unknown): v is string =>
  typeof v === "string" && ID_OK.test(v);

/** El nombre del partido, leído de la app de partidos: «vs Levante UD». */
const nombrePartido = (m: { isHome: boolean; opponent: string }) =>
  `${m.isHome ? "vs" : "@"} ${m.opponent}`;

export async function guardarPizarra(input: {
  matchId: string;
  estado: unknown;
}): Promise<GuardarPizarraResult> {
  const { db, team, clubId } = await requireTenantContext();

  if (!idOk(input?.matchId)) {
    return { ok: false, error: "Partido inválido." };
  }
  const estado = normalizarEstado(input?.estado);
  if (!estado) {
    return { ok: false, error: "La pizarra no se pudo leer. Prueba otra vez." };
  }

  // El partido DEBE existir en la app de partidos de ESTE equipo (el guard
  // añade el clubId de la sesión por encima).
  const match = await db.match.findFirst({
    where: { id: input.matchId, teamId: team.id },
    select: { id: true, opponent: true, isHome: true },
  });
  if (!match) {
    return { ok: false, error: "Ese partido no está en tu app de partidos." };
  }

  const nombre = nombrePartido(match);
  const existente = await db.pizarraGuardada.findFirst({
    where: { matchId: match.id },
    select: { id: true },
  });

  if (existente) {
    // 1:1 con el partido: guardar de nuevo SOBREESCRIBE la pizarra.
    await db.pizarraGuardada.update({
      where: { id: existente.id },
      data: { nombre, estado, teamId: team.id },
    });
  } else {
    await db.pizarraGuardada.create({
      data: { clubId, teamId: team.id, matchId: match.id, nombre, estado },
    });
  }

  revalidatePath("/dashboard/pizarra");
  return { ok: true, nombre, actualizada: Boolean(existente) };
}

export async function abrirPizarra(id: string): Promise<AbrirPizarraResult> {
  const { db, team } = await requireTenantContext();

  if (!idOk(id)) return { ok: false, error: "Pizarra inválida." };

  const fila = await db.pizarraGuardada.findFirst({
    where: { id, teamId: team.id },
    select: { nombre: true, estado: true },
  });
  if (!fila) {
    return { ok: false, error: "Esa pizarra guardada ya no existe." };
  }

  const estado = normalizarEstado(fila.estado);
  if (!estado) {
    return { ok: false, error: "La pizarra guardada está dañada." };
  }
  return { ok: true, nombre: fila.nombre, estado };
}

export async function quitarPizarra(id: string): Promise<QuitarPizarraResult> {
  const { db, team } = await requireTenantContext();

  if (!idOk(id)) return { ok: false, error: "Pizarra inválida." };

  const borradas = await db.pizarraGuardada.deleteMany({
    where: { id, teamId: team.id },
  });
  if (borradas.count === 0) {
    return { ok: false, error: "Esa pizarra guardada ya no existe." };
  }

  revalidatePath("/dashboard/pizarra");
  return { ok: true };
}
