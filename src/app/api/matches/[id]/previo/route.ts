// ============================================================================
// API — ANÁLISIS PREVIO DEL PARTIDO (toggle «Previo analizado»)
// ----------------------------------------------------------------------------
//   POST /api/matches/:matchId/previo   { analizado: boolean }
//        → previoAt = now | null
//
// EL BOTÓN ANÁLISIS, DIVIDIDO EN DOS (míster 24-12-2026: «el boton analisis,
// dividirlo en dos, analisis previo analisis partido»): el análisis PREVIO
// se marca a mano desde el tablón en modo previo — verde en la tarjeta
// cuando previoAt existe — mientras el análisis del PARTIDO sigue midiéndose
// con status ANALYZED (la ingesta) y las ESTADÍSTICAS a la par de ese.
//
// Multi-tenant: el clubId viene SIEMPRE de la sesión JWT; el partido se lee
// con el Tenant Guard (un id de otro club desaparece → 404).
// ============================================================================
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createTenantClient } from "@/lib/tenant";

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(
  req: NextRequest,
  { params }: RouteParams,
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.clubId) {
    return NextResponse.json(
      { ok: false, error: "Sesión no válida." },
      { status: 401 },
    );
  }

  const { id: matchId } = await params;
  const body = (await req.json().catch(() => null)) as { analizado?: boolean } | null;
  const analizado = body?.analizado;
  if (typeof analizado !== "boolean") {
    return NextResponse.json(
      { ok: false, error: "Falta «analizado» (true/false)." },
      { status: 400 },
    );
  }

  const db = createTenantClient(session.user.clubId);
  const match = await db.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });
  if (!match) {
    return NextResponse.json(
      { ok: false, error: "Partido no encontrado." },
      { status: 404 },
    );
  }

  const updated = await db.match.update({
    where: { id: matchId },
    data: { previoAt: analizado ? new Date() : null },
    select: { id: true, previoAt: true },
  });

  return NextResponse.json({
    ok: true,
    previoAt: updated.previoAt?.toISOString() ?? null,
  });
}
