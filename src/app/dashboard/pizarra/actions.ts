"use server";

// ============================================================================
// SERVER ACTIONS — PIZARRAS GUARDADAS (pizarra táctica física)
// ----------------------------------------------------------------------------
// Petición del míster 22-12-2026: «poder guardar pizarras para utilizarlas
// en edición otras veces con el nombre del partido, que lo lee de la app de
// partidos». Y su 5ª vuelta del mismo día: «que se puedan guardar VARIAS
// pizarras por partido».
//
//   guardarPizarra → archiva el estado FÍSICO completo del tablero (imanes +
//                    tinta + trazos con regla + superficie) con el nombre del
//                    partido elegido de la app de partidos. Un partido puede
//                    ACUMULAR varias: la nueva se NUMERA en el servidor
//                    («vs Levante UD · 2», «· 3»…) y, si el míster eligió un
//                    chip concreto (reemplazarId), SOBREESCRIBE ESA pizarra.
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
    /** Dorsal del vídeo (P2, 07:12): «dorsales en la pizarra dinámica».
     *  OPCIONAL: las pizarras guardadas antes del Ciclo 11 no lo llevan. */
    dorsal?: number;
  }>;
  trazos: Array<{
    color: string;
    ancho: number;
    puntos: Array<[number, number]>;
    borrar?: boolean;
  }>;
  figuras: Array<{
    id: string;
    tipo:
      | "flecha"
      | "flecha-discontinua"
      | "recta"
      | "circulo"
      | "zona-libre"
      | "zona-ocupada";
    color: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }>;
  /** Sellos del vídeo (T, 07:41 y 08:10): bloques bajo/medio/alto y número
   *  de pizarra (P1…P99). El Ciclo 11 añade el CRONO (P4, 07:41): el minuto
   *  estampado para sincronizar con el vídeo («ir poniendo el crono»). El
   *  Ciclo 12 añade las ILUSTRACIONES del vídeo (P6, 09:08) y el chip del
   *  CAMBIO (P7, 10:05): 8↔15. OPCIONAL: las pizarras guardadas antes del
   *  Ciclo 8 no lo llevan y se abren igual. */
  etiquetas?: Array<{
    id: string;
    clase:
      | "bloque-bajo"
      | "bloque-medio"
      | "bloque-alto"
      | "numero"
      | "crono"
      | "cambio"
      | "cobertura-2x1"
      | "cobertura-tercer-hombre"
      | "fallo-marcaje";
    texto: string;
    x: number;
    y: number;
  }>;
  /** Los CAMBIOS con su comentario (P7, 10:05-11:03): «clicar el cambio (el
   *  8 por el 15) y escribir «minuto 73: cambio al jugador 8 por el 15; pasa
   *  a ocupar la posición de central y el 16 pasará al medio centro» — es
   *  importante porque los cambios son frecuentes». OPCIONAL. */
  cambios?: Array<{
    id: string;
    sale: number; // dorsal que sale (1-99)
    entra: number; // dorsal que entra (1-99)
    minuto?: number; // 0-130 (el crono manda si viene del vídeo)
    comentario?: string; // ≤ 280 — lo que al míster le parezca interesante
  }>;
  /** Nombres de los equipos (P1, 06:43): «equipo propio y rival, o mejor
   *  EQUIPO UNO y EQUIPO DOS cuando se analiza al de enfrente; el nombre se
   *  puede cambiar». OPCIONAL: las pizarras del Ciclo 10 y antes se abren
   *  con los nombres de siempre. */
  nombres?: { propio?: string; rival?: string };
  /** Dorsales VISIBLES en las fichas (P2, 07:12). OPCIONAL. */
  dorsales?: boolean;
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
const MAX_ETIQUETAS = 60; // sellos de bloque, números, crono y coberturas
const MAX_CAMBIOS = 30; // cambios con comentario (P7)
const MAX_ESTADO_BYTES = 3_000_000;

const TIPOS_IMAN = new Set(["jugador", "portero", "balon"]);
// El Ciclo 11 (P3, 07:41) añade los SOMBREADOS de zona: «sombreados para las
// zonas (zona libre / zona ocupada)».
const TIPOS_FIGURA = new Set([
  "flecha",
  "flecha-discontinua",
  "recta",
  "circulo",
  "zona-libre",
  "zona-ocupada",
]);
// Sellos con TEXTO DE LA CASA: los tres bloques del vídeo, el número de
// pizarra (P1…P99), el CRONO del Ciclo 11 (el minuto estampado: 43’), el
// chip del CAMBIO del Ciclo 12 (8↔15) y las ILUSTRACIONES de coberturas y
// marcajes (P6: «un dos contra uno bien resuelto, la cobertura con tercer
// hombre y el aviso del fallo de marcaje»). Nada de texto libre: el sello
// no es una nota.
const TIPOS_ETIQUETA = new Set([
  "bloque-bajo",
  "bloque-medio",
  "bloque-alto",
  "numero",
  "crono",
  "cambio",
  "cobertura-2x1",
  "cobertura-tercer-hombre",
  "fallo-marcaje",
]);
const TEXTO_ETIQUETA = /^(BLOQUE (BAJO|MEDIO|ALTO)|P\d{1,2}|\d{1,3}’|\d{1,2}↔\d{1,2}|2×1 BIEN RESUELTO|COBERTURA 3ER HOMBRE|FALLO DE MARCAJE)$/;
// Nombres de equipo (P1): texto de la casa acotado — una línea corta, sin
// saltos ni espacios de más (el sello del nombre no es una nota libre).
const NOMBRE_EQUIPO = /^[^<>\n\r]{1,24}$/;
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
      ...(typeof r.dorsal === "number" &&
      Number.isFinite(r.dorsal) &&
      r.dorsal >= 1 &&
      r.dorsal <= 99
        ? { dorsal: Math.round(r.dorsal) }
        : {}),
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

  const etiquetas: NonNullable<EstadoPizarra["etiquetas"]> = [];
  if (Array.isArray(e.etiquetas)) {
    for (const q of e.etiquetas.slice(0, MAX_ETIQUETAS)) {
      if (!q || typeof q !== "object") continue;
      const r = q as Record<string, unknown>;
      if (typeof r.id !== "string" || !ID_OK.test(r.id)) continue;
      if (typeof r.clase !== "string" || !TIPOS_ETIQUETA.has(r.clase)) continue;
      if (typeof r.texto !== "string" || !TEXTO_ETIQUETA.test(r.texto.trim())) continue;
      etiquetas.push({
        id: r.id,
        clase: r.clase as NonNullable<EstadoPizarra["etiquetas"]>[number]["clase"],
        texto: r.texto.trim(),
        x: num(r.x, 0, 100, 50),
        y: num(r.y, 0, 100, 50),
      });
    }
  }

  const estado: EstadoPizarra = {
    version: 1,
    superficie,
    imanes,
    trazos,
    figuras,
    ...(etiquetas.length > 0 ? { etiquetas } : {}),
  };

  // Nombres de equipo (P1): solo si alguno trae nombre propio legítimo
  const nombres: NonNullable<EstadoPizarra["nombres"]> = {};
  if (e.nombres && typeof e.nombres === "object" && !Array.isArray(e.nombres)) {
    const n = e.nombres as Record<string, unknown>;
    if (typeof n.propio === "string" && NOMBRE_EQUIPO.test(n.propio.trim())) {
      nombres.propio = n.propio.trim();
    }
    if (typeof n.rival === "string" && NOMBRE_EQUIPO.test(n.rival.trim())) {
      nombres.rival = n.rival.trim();
    }
  }
  if (nombres.propio || nombres.rival) estado.nombres = nombres;
  // Dorsales visibles (P2): se archiva SIEMPRE cuando el cliente lo trae
  // (true o false); una pizarra del Ciclo 10 o antes no trae la clave y
  // abre con los dorsales a la vista (por defecto del vídeo).
  if (typeof e.dorsales === "boolean") estado.dorsales = e.dorsales;

  // Los CAMBIOS con su comentario (P7): dorsales acotados, minuto acotado y
  // comentario de UNA línea sin caracteres de control (≤ 280).
  if (Array.isArray(e.cambios)) {
    const cambios: NonNullable<EstadoPizarra["cambios"]> = [];
    for (const c of e.cambios.slice(0, MAX_CAMBIOS)) {
      if (!c || typeof c !== "object") continue;
      const r = c as Record<string, unknown>;
      if (typeof r.id !== "string" || !ID_OK.test(r.id)) continue;
      const sale = num(r.sale, 1, 99, 0);
      const entra = num(r.entra, 1, 99, 0);
      if (sale < 1 || entra < 1) continue;
      const limpio: NonNullable<EstadoPizarra["cambios"]>[number] = {
        id: r.id,
        sale: Math.round(sale),
        entra: Math.round(entra),
      };
      if (typeof r.minuto === "number" && Number.isFinite(r.minuto)) {
        limpio.minuto = Math.round(num(r.minuto, 0, 130, 0));
      }
      if (typeof r.comentario === "string" && r.comentario.trim().length > 0) {
        limpio.comentario = r.comentario.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 280);
      }
      cambios.push(limpio);
    }
    if (cambios.length > 0) estado.cambios = cambios;
  }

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
  /** id de UNA pizarra guardada de este partido a REEMPLAZAR (opcional). */
  reemplazarId?: string;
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

  const base = nombrePartido(match);

  // REEMPLAZO de una pizarra concreta del partido (chip de dos toques): debe
  // existir, ser de ESTE equipo y pertenecer a ESE partido.
  const reemplazar = idOk(input.reemplazarId)
    ? await db.pizarraGuardada.findFirst({
        where: { id: input.reemplazarId, teamId: team.id, matchId: match.id },
        select: { id: true, nombre: true },
      })
    : null;
  if (input.reemplazarId && !reemplazar) {
    return { ok: false, error: "Esa pizarra guardada ya no existe." };
  }

  if (reemplazar) {
    // Reemplazo EXACTO: la pizarra elegida se sobreescribe conservando SU
    // nombre archivado (el aviso dice «Pizarra actualizada · vs Levante UD · 2»).
    await db.pizarraGuardada.update({
      where: { id: reemplazar.id },
      data: { estado, teamId: team.id },
    });
    revalidatePath("/dashboard/pizarra");
    return { ok: true, nombre: reemplazar.nombre, actualizada: true };
  }

  // PIZARRA NUEVA del partido: la primera lleva el nombre del partido tal
  // cual; las siguientes se NUMERAN aquí en el servidor para que la lista
  // «Abrir» las distinga («vs Levante UD · 2», «· 3»…).
  const yaTiene = await db.pizarraGuardada.count({
    where: { matchId: match.id },
  });
  const nombre = yaTiene > 0 ? `${base} · ${yaTiene + 1}` : base;
  await db.pizarraGuardada.create({
    data: { clubId, teamId: team.id, matchId: match.id, nombre, estado },
  });

  revalidatePath("/dashboard/pizarra");
  return { ok: true, nombre, actualizada: false };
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
