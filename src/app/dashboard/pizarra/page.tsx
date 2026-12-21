// ============================================================================
// PILAR 3 — PIZARRA TÁCTICA GLOBAL /dashboard/pizarra — STICKY MASTER
// ----------------------------------------------------------------------------
// Mock del míster. 22-12-2026 («quitar lo marcado, no sirve»): FUERA la lista
// de sesiones con pizarra en directo — la pizarra en directo se sigue abriendo
// desde el detalle de cada partido. La página es SOLO la pizarra libre de
// preparación (herramientas mínimas: flechas, rectas y figuras de contorno;
// volcar el once confirmado y el once del rival; ver PrepWhiteboard).
// Anatomía ultra-compacta: zona FIJA arriba y contenido con scroll propio.
// ============================================================================
import { Presentation } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { AppShell } from "@/components/dashboard/app-shell";
import { PrepWhiteboard, type PrepLineupData } from "@/components/match/prep-whiteboard";
import { requireTenantContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PizarraPage() {
  const { db, team, user } = await requireTenantContext();

  const [matches, players] = await Promise.all([
    db.match.findMany({
      where: { teamId: team.id },
      orderBy: { kickoffAt: "desc" },
      take: 8,
    }),
    db.player.findMany({
      where: { teamId: team.id, isActive: true },
      orderBy: [{ shirtNumber: "asc" }, { lastName: "asc" }],
      select: {
        id: true,
        firstName: true,
        lastName: true,
        shirtNumber: true,
        primaryPosition: true,
      },
    }),
  ]);

  // Alineaciones confirmadas (isStarter=true) de esos partidos — mock del
  // míster: "Alineación Sincronizada Automáticamente" con la pizarra.
  const starterEvals = matches.length
    ? await db.liveMatchEvaluation.findMany({
        where: {
          matchId: { in: matches.map((m) => m.id) },
          isStarter: true,
        },
        include: {
          player: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              shirtNumber: true,
              primaryPosition: true,
            },
          },
        },
        orderBy: { timestamp: "asc" },
      })
    : [];

  const lineups: PrepLineupData[] = matches
    .map((m) => ({
      matchId: m.id,
      label: `${m.isHome ? "vs" : "@"} ${m.opponent} · ${format(m.kickoffAt, "d MMM", { locale: es })}`,
      starters: starterEvals
        .filter((e) => e.matchId === m.id)
        .map((e) => ({
          id: e.player.id,
          firstName: e.player.firstName,
          lastName: e.player.lastName,
          shirtNumber: e.player.shirtNumber,
          position: e.player.primaryPosition,
        })),
    }))
    .filter((l) => l.starters.length > 0);

  return (
    <AppShell active="pizarra" userName={user.name} role={user.role}>
      <main className="h-full flex flex-col overflow-hidden bg-cream">
        {/* ================= ZONA FIJA (sticky master) ================= */}
        <div className="flex-none border-b border-cream-border bg-white/85 backdrop-blur z-10">
          <header className="mx-auto max-w-5xl px-4 py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-brand-600/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Presentation className="w-5 h-5 text-brand-600" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-[#6c8070] leading-tight truncate">Pilar 3 · {team.name}</p>
                <h1 className="text-base font-black text-peel leading-tight truncate">Pizarra Táctica</h1>
              </div>
            </div>
            <span
              className="shrink-0 text-[10px] font-bold uppercase tracking-wide rounded-full bg-brand-600/15 text-brand-600 border border-emerald-500/40 px-2.5 py-1"
              title="Herramienta disponible para cualquier sesión"
            >
              Herramienta activa
            </span>
          </header>
        </div>

        {/* ================= SCROLL: pizarra libre ================= */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <div className="mx-auto max-w-5xl px-4 py-3 space-y-4">

            {/* ---------- Pizarra libre (preparación, sin sellar) ---------- */}
            <section aria-labelledby="prep-title" className="space-y-2">
              <h2
                id="prep-title"
                className="text-[11px] font-black uppercase tracking-widest text-[#6c8070]"
              >
                Pizarra libre · preparación (nada se sella aquí)
              </h2>
              <p className="text-xs text-[#6c8070] leading-snug">
                Herramientas mínimas para explicar (míster 22-12-2026): flechas con cabeza
                (continua, discontinua, doble, inicio, fin), rectas (continua, discontinua,
                punteada) y figuras de CONTORNO — Círculo, Cuadrado y Rectángulo sin relleno ni
                sombreado — con grosor de Hilo a Muy gruesa (− / +) y «Quitar». FICHAS limpias:
                sin nombres ni dorsales, sin colores a elegir y SOLO se arrastran (ni giran ni
                cambian tamaño). Volca el once CONFIRMADO de cualquier partido con «Volcar once
                ⚡» y el once del OTRO EQUIPO con «Volcar once del rival ⚡» (4-3-3 en su mitad);
                «Sincronizar fichas» reconstruye el 11v11 estándar; Fase 1 / Fase 2 y «Ver
                animación» para la explicación en dos tiempos. Fuera el MATERIAL de vestuario y
                la lista de sesiones en directo (esa pizarra se abre desde el detalle del
                partido). Aquí no se registra ningún evento ni telemetría.
              </p>
              <div className="rounded-2xl border border-cream-border bg-white/70 p-3">
                <PrepWhiteboard
                  players={players.map((p) => ({
                    id: p.id,
                    firstName: p.firstName,
                    lastName: p.lastName,
                    shirtNumber: p.shirtNumber,
                    primaryPosition: p.primaryPosition,
                  }))}
                  lineups={lineups}
                />
              </div>
            </section>

          </div>
        </div>
      </main>
    </AppShell>
  );
}
