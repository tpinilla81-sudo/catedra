import { NextResponse } from "next/server";
import { resolveApiContext } from "@/lib/pilar2-api";
import { toEventoDTO } from "@/lib/calendar-persist";

export const runtime = "nodejs";

// GET /api/calendar/events — eventos del calendario de temporada del equipo
// activo (ventana emergente de Partidos). Lectura pura bajo Tenant Guard:
// el cliente de tenant inyecta clubId en el where, así que jamás se ven
// calendarios de otro club aunque manipulen la petición.
export async function GET() {
  const ctx = await resolveApiContext();
  if (!ctx.ok) return ctx.res;

  if (ctx.user.role === "PLATFORM_ADMIN" || !ctx.clubId) {
    return NextResponse.json(
      { error: "El calendario pertenece al equipo activo de un club." },
      { status: 403 },
    );
  }

  const userRow = await ctx.db.user.findUnique({
    where: { id: ctx.user.id },
    select: { lastTeamId: true },
  });
  const team = userRow?.lastTeamId
    ? await ctx.db.team.findFirst({
        where: { id: userRow.lastTeamId },
        select: { id: true },
      })
    : null;
  const teamId =
    team?.id ??
    (await ctx.db.team.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } }))?.id;

  if (!teamId) {
    return NextResponse.json({ ok: true, eventos: [] });
  }

  const rows = await ctx.db.calendarEvent.findMany({
    where: { teamId },
    orderBy: { startsAt: "asc" },
    take: 500,
    select: {
      id: true,
      kind: true,
      title: true,
      label: true,
      startsAt: true,
      location: true,
      notes: true,
      matchId: true,
      source: true,
    },
  });

  return NextResponse.json({ ok: true, eventos: rows.map(toEventoDTO) });
}
