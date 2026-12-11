// ============================================================================
// API — PIZARRA DE ESTADÍSTICA: registro de acciones de partido
// ----------------------------------------------------------------------------
//   GET    /api/estadistica/acciones?matchId=...   → { ok, acciones }
//   POST   { matchId, equipo?, accion, extras?, zona?, jugador?, periodo?, minuto? }
//   PATCH  { id, equipo?|extras?|zona?|jugador?|periodo?|minuto? }  (fila abierta)
//   DELETE ?id=...
//
// Indicaciones del míster: acciones PUNTUALES — el primer clic registra y los
// demás botones completan LA MISMA fila (PATCH de extras/zona/jugador sobre la
// fila abierta). Sin tiempo de inicio/fin. Zona = nº del campo (1-12);
// jugador = número LIBRE tecleado por el entrenador (no es FK a Player).
//
// Multi-tenant: clubId SIEMPRE de la sesión JWT (Tenant Guard inyectado por
// createTenantClient; StatAction es CLUB_SCOPED). El partido se valida contra
// el club y el teamId de la fila sale del propio partido. Los complementos
// de una fila son toggleables: repetir un complemento lo quita (corrección
// al toque sin borrar la fila).
// ============================================================================
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createTenantClient } from "@/lib/tenant";
import {
  esComplemento,
  esEquipoValido,
  esPeriodoValido,
  serializarAccion,
  type StatActionDTO,
} from "@/lib/estadistica";

const MAX_EXTRAS = 4;
const ZONA_MIN = 1;
const ZONA_MAX = 12;
const JUGADOR_MAX = 99;
const MINUTO_MAX = 130;

type Body = {
  id?: unknown;
  matchId?: unknown;
  equipo?: unknown;
  accion?: unknown;
  extras?: unknown;
  zona?: unknown;
  jugador?: unknown;
  periodo?: unknown;
  minuto?: unknown;
};

function enteroValido(v: unknown, min: number, max: number): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  const n = Math.floor(v);
  return n >= min && n <= max ? n : null;
}

/** extras: array de códigos de complemento, sin duplicados y acotado */
function saneaExtras(v: unknown): string[] | null {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) return null;
  const limpio: string[] = [];
  for (const c of v) {
    if (typeof c !== "string" || !esComplemento(c)) return null;
    if (!limpio.includes(c)) limpio.push(c);
  }
  return limpio.length > MAX_EXTRAS ? null : limpio;
}

function error(status: number, mensaje: string) {
  return NextResponse.json({ ok: false, error: mensaje }, { status });
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.clubId) return error(401, "Sesión no válida.");

  const matchId = req.nextUrl.searchParams.get("matchId") ?? "";
  if (!matchId) return error(400, "Falta el partido.");

  const db = createTenantClient(session.user.clubId);
  const match = await db.match.findFirst({
    where: { id: matchId },
    select: { id: true },
  });
  if (!match) return error(404, "Partido no encontrado.");

  const rows = await db.statAction.findMany({
    where: { matchId: match.id },
    orderBy: { createdAt: "asc" },
  });
  const acciones: StatActionDTO[] = rows.map(serializarAccion);
  return NextResponse.json({ ok: true, acciones });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.clubId) return error(401, "Sesión no válida.");

  const body = (await req.json().catch(() => null)) as Body | null;
  const matchId = typeof body?.matchId === "string" ? body.matchId : "";
  const accion = typeof body?.accion === "string" ? body.accion : "";
  if (!matchId) return error(400, "Falta el partido.");
  if (!accion) return error(400, "Falta la acción del registro.");

  const extras = saneaExtras(body?.extras);
  if (extras === null) return error(400, "Complemento de acción inválido.");
  const zona = body?.zona == null ? null : enteroValido(body.zona, ZONA_MIN, ZONA_MAX);
  if (body?.zona != null && zona === null) return error(400, "Zona fuera del campo (1-12).");
  const jugador = body?.jugador == null ? null : enteroValido(body.jugador, 1, JUGADOR_MAX);
  if (body?.jugador != null && jugador === null) return error(400, "Número de jugador inválido (1-99).");
  if (typeof body?.periodo === "string" && !esPeriodoValido(body.periodo)) {
    return error(400, "Tramo de partido inválido.");
  }
  const periodo =
    typeof body?.periodo === "string" && esPeriodoValido(body.periodo) ? body.periodo : null;
  const minuto = body?.minuto == null ? null : enteroValido(body.minuto, 0, MINUTO_MAX);
  let equipo: string | null = null;
  if (typeof body?.equipo === "string" && body.equipo !== "") {
    if (!esEquipoValido(body.equipo)) return error(400, "Equipo inválido (A o R).");
    equipo = body.equipo;
  }

  const db = createTenantClient(session.user.clubId);
  const match = await db.match.findFirst({
    where: { id: matchId },
    select: { id: true, teamId: true },
  });
  if (!match) return error(404, "Partido no encontrado.");

  const row = await db.statAction.create({
    data: {
      clubId: session.user.clubId,
      teamId: match.teamId,
      matchId: match.id,
      equipo,
      accion,
      extras,
      zona,
      jugador,
      periodo,
      minuto,
    },
  });
  return NextResponse.json({ ok: true, accion: serializarAccion(row) });
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.clubId) return error(401, "Sesión no válida.");

  const body = (await req.json().catch(() => null)) as Body | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return error(400, "Falta la fila del registro.");

  const data: Record<string, unknown> = {};
  if (body?.extras !== undefined) {
    const extras = saneaExtras(body.extras);
    if (extras === null) return error(400, "Complemento de acción inválido.");
    data.extras = extras;
  }
  if (body?.zona !== undefined) {
    const zona = body.zona == null ? null : enteroValido(body.zona, ZONA_MIN, ZONA_MAX);
    if (body.zona != null && zona === null) return error(400, "Zona fuera del campo (1-12).");
    data.zona = zona;
  }
  if (body?.jugador !== undefined) {
    const jugador = body.jugador == null ? null : enteroValido(body.jugador, 1, JUGADOR_MAX);
    if (body.jugador != null && jugador === null) return error(400, "Número de jugador inválido (1-99).");
    data.jugador = jugador;
  }
  if (body?.equipo !== undefined) {
    if (body.equipo == null || body.equipo === "") {
      data.equipo = null;
    } else if (typeof body.equipo === "string" && esEquipoValido(body.equipo)) {
      data.equipo = body.equipo;
    } else {
      return error(400, "Equipo inválido (A o R).");
    }
  }
  if (body?.periodo !== undefined) {
    if (body.periodo == null) data.periodo = null;
    else if (typeof body.periodo === "string" && esPeriodoValido(body.periodo)) data.periodo = body.periodo;
    else return error(400, "Tramo de partido inválido.");
  }
  if (body?.minuto !== undefined) {
    const minuto = body.minuto == null ? null : enteroValido(body.minuto, 0, MINUTO_MAX);
    if (body.minuto != null && minuto === null) return error(400, "Minuto inválido.");
    data.minuto = minuto;
  }
  if (Object.keys(data).length === 0) return error(400, "Nada que actualizar.");

  const db = createTenantClient(session.user.clubId);
  const existente = await db.statAction.findFirst({ where: { id }, select: { id: true } });
  if (!existente) return error(404, "Fila del registro no encontrada.");

  const row = await db.statAction.update({ where: { id: existente.id }, data });
  return NextResponse.json({ ok: true, accion: serializarAccion(row) });
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.clubId) return error(401, "Sesión no válida.");

  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!id) return error(400, "Falta la fila del registro.");

  const db = createTenantClient(session.user.clubId);
  const existente = await db.statAction.findFirst({ where: { id }, select: { id: true } });
  if (!existente) return error(404, "Fila del registro no encontrada.");

  await db.statAction.delete({ where: { id: existente.id } });
  return NextResponse.json({ ok: true });
}
