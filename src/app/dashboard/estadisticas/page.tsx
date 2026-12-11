import Link from "next/link";
import { BarChart3, CalendarDays } from "lucide-react";
import { requireTenantContext } from "@/lib/session";
import { AppShell } from "@/components/dashboard/app-shell";
import {
  EstadisticaBoard,
  type MatchLite,
  type PlayerLite,
} from "@/components/dashboard/estadistica-board";

export const dynamic = "force-dynamic";

export default async function EstadisticasPage() {
  const { db, team, user } = await requireTenantContext();

  const [players, boardMatchesRaw] = await Promise.all([
    db.player.findMany({
      where: { teamId: team.id, isActive: true },
      orderBy: [{ shirtNumber: "asc" }, { firstName: "asc" }],
    }),
    // Pizarra de estadística: TODOS los partidos del equipo (también los
    // programados, para marcar acciones antes/durante el encuentro)
    db.match.findMany({
      where: { teamId: team.id },
      orderBy: { kickoffAt: "desc" },
      take: 20,
      select: {
        id: true,
        opponent: true,
        kickoffAt: true,
        isHome: true,
        status: true,
      },
    }),
  ]);

  const boardMatches: MatchLite[] = boardMatchesRaw.map((m) => ({
    id: m.id,
    opponent: m.opponent,
    kickoffAt: m.kickoffAt.toISOString(),
    isHome: m.isHome,
    status: m.status,
  }));
  const boardPlayers: PlayerLite[] = players.map((p) => ({
    id: p.id,
    firstName: p.firstName,
    lastName: p.lastName,
    shirtNumber: p.shirtNumber,
  }));

  return (
    <AppShell active="estadisticas" userName={user.name} role={user.role}>
      <main className="h-full flex flex-col overflow-hidden bg-cream">
        {/* ================= ZONA FIJA (Sticky Master) ================= */}
        <div className="flex-none border-b border-cream-border bg-white/85 backdrop-blur z-10">
          <header className="mx-auto max-w-5xl px-4 py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-brand-600/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5 text-brand-600" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-[#6c8070] leading-tight truncate">
                  Análisis Cuantitativo · Rendimiento de Equipo y Plantilla
                </p>
                <h1 className="text-base font-black text-peel leading-tight truncate">
                  Estadísticas · {team.name}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/dashboard/calendario"
                className="h-10 px-3 rounded-2xl border border-cream-border bg-white hover:bg-cream-dark/50 text-[#3d5844] font-bold text-xs sm:text-sm transition flex items-center gap-1.5"
              >
                <CalendarDays className="w-4 h-4 text-brand-600" aria-hidden /> Calendario
              </Link>
            </div>
          </header>
        </div>

        {/* ================= SCROLL ================= */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <div className="mx-auto max-w-5xl px-4 py-3 space-y-3">
            {/* ================= PIZARRA DE ESTADÍSTICA =================
                Registro de acciones del partido (mock del míster + doc
                ESTADISTICA): zonas numeradas, crono, A/R, botones grises
                (acciones, GOLES al frente) y blancos (complementos, errores
                incluidos), jugadores libres, heat map y gráficos. Los KPIs
                del encabezado (balance/goles/ejecución/pulso vestuario) y los
                paneles antiguos de abajo (reparto de goles/eventing/racha y
                plantilla con semáforos) se QUITAN a petición del míster:
                solo queda la pizarra nueva. */}
            <EstadisticaBoard teamId={team.id} matches={boardMatches} players={boardPlayers} />
          </div>
        </div>
      </main>
    </AppShell>
  );
}
