import Link from "next/link";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  Activity,
  Award,
  BarChart3,
  CalendarDays,
  Clock,
  Goal,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
import { requireTenantContext } from "@/lib/session";
import { AppShell } from "@/components/dashboard/app-shell";

export const dynamic = "force-dynamic";

export default async function EstadisticasPage() {
  const { db, team, user } = await requireTenantContext();

  const [matches, players] = await Promise.all([
    db.match.findMany({
      where: {
        teamId: team.id,
        status: { in: ["PLAYED", "ANALYZED"] },
      },
      orderBy: { kickoffAt: "desc" },
      take: 15,
    }),
    db.player.findMany({
      where: { teamId: team.id },
      orderBy: [{ minutesPlayed: "desc" }, { name: "asc" }],
    }),
  ]);

  const playedCount = matches.length;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;

  for (const m of matches) {
    const gf = m.goalsFor ?? 0;
    const ga = m.goalsAgainst ?? 0;
    goalsFor += gf;
    goalsAgainst += ga;
    if (gf > ga) wins += 1;
    else if (gf === ga) draws += 1;
    else losses += 1;
  }

  const totalGoals = Math.max(goalsFor + goalsAgainst, 1);
  const gfPct = Math.round((goalsFor / totalGoals) * 100);
  const gaPct = 100 - gfPct;

  const totalMinutes = players.reduce((acc, p) => acc + (p.minutesPlayed ?? 0), 0);
  const totalPlayerGoals = players.reduce((acc, p) => acc + (p.goals ?? 0), 0);
  const totalAssists = players.reduce((acc, p) => acc + (p.assists ?? 0), 0);
  const maxMinutes = Math.max(...players.map((p) => p.minutesPlayed ?? 0), 1);

  const recentMatches = [...matches].reverse().slice(-6);

  return (
    <AppShell active="stats" userName={user.name} role={user.role}>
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
                  Análisis Cuantitativo · Rendimiento y Participación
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

          {/* 4 KPIs principales estilo FotMob / Bcoach */}
          <div className="mx-auto max-w-5xl px-4 pb-2.5 grid grid-cols-2 lg:grid-cols-4 gap-1.5">
            <div className="rounded-xl bg-white border border-cream-border px-2.5 py-1.5">
              <p className="text-[9px] font-bold text-[#6c8070] uppercase tracking-wide flex items-center gap-1">
                <Trophy className="w-3 h-3 text-brand-600" aria-hidden /> Balance (V-E-D)
              </p>
              <p className="text-sm font-black text-peel leading-tight mt-0.5">
                {wins}V · {draws}E · {losses}D
                <span className="ml-1.5 text-[10px] font-semibold text-[#6c8070]">
                  ({playedCount} PJ)
                </span>
              </p>
            </div>

            <div className="rounded-xl bg-white border border-cream-border px-2.5 py-1.5">
              <p className="text-[9px] font-bold text-[#6c8070] uppercase tracking-wide flex items-center gap-1">
                <Goal className="w-3 h-3 text-brand-600" aria-hidden /> Goles (GF - GC)
              </p>
              <p className="text-sm font-black text-peel leading-tight mt-0.5">
                {goalsFor} - {goalsAgainst}
                <span className="ml-1.5 text-[10px] font-semibold text-[#6c8070]">
                  ({goalsFor - goalsAgainst >= 0 ? `+${goalsFor - goalsAgainst}` : goalsFor - goalsAgainst})
                </span>
              </p>
            </div>

            <div className="rounded-xl bg-white border border-cream-border px-2.5 py-1.5">
              <p className="text-[9px] font-bold text-[#6c8070] uppercase tracking-wide flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#8a6206]" aria-hidden /> Minutos plantilla
              </p>
              <p className="text-sm font-black text-peel leading-tight mt-0.5">
                {totalMinutes}′
                <span className="ml-1.5 text-[10px] font-semibold text-[#6c8070]">
                  ({players.length} jug.)
                </span>
              </p>
            </div>

            <div className="rounded-xl bg-white border border-cream-border px-2.5 py-1.5">
              <p className="text-[9px] font-bold text-[#6c8070] uppercase tracking-wide flex items-center gap-1">
                <Award className="w-3 h-3 text-[#6d28d9]" aria-hidden /> Producción ofensiva
              </p>
              <p className="text-sm font-black text-peel leading-tight mt-0.5">
                {totalPlayerGoals}G · {totalAssists}A
              </p>
            </div>
          </div>
        </div>

        {/* ================= SCROLL: comparativa, racha y plantilla ================= */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <div className="mx-auto max-w-5xl px-4 py-3 space-y-3">
            {/* Comparativa visual de goles + últimos resultados */}
            <section className="rounded-2xl border border-cream-border bg-white p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-black uppercase tracking-wide text-[#6c8070] flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-brand-600" aria-hidden /> Reparto de goles y racha reciente
                </p>
                <span className="text-[11px] font-bold text-[#5d7263]">
                  {playedCount > 0
                    ? `${(goalsFor / playedCount).toFixed(1)} GF/partido · ${(goalsAgainst / playedCount).toFixed(1)} GC/partido`
                    : "Sin partidos analizados aún"}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-peel">
                  <span>A favor: {goalsFor} ({gfPct}%)</span>
                  <span>En contra: {goalsAgainst} ({gaPct}%)</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-cream-dark overflow-hidden flex">
                  <div className="h-full bg-brand-600" style={{ width: `${gfPct}%` }} />
                  <div className="h-full bg-[#c62f32]" style={{ width: `${gaPct}%` }} />
                </div>
              </div>

              {recentMatches.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1">
                  {recentMatches.map((m) => {
                    const gf = m.goalsFor ?? 0;
                    const ga = m.goalsAgainst ?? 0;
                    const badgeCls =
                      gf > ga
                        ? "border-emerald-500/40 bg-brand-600/10 text-brand-600"
                        : gf === ga
                        ? "border-amber-400/40 bg-[#e3a93c]/15 text-[#8a6206]"
                        : "border-rose-500/40 bg-[#c62f32]/10 text-[#b4232a]";

                    return (
                      <div
                        key={m.id}
                        className={`rounded-xl border px-2.5 py-2 flex flex-col justify-between ${badgeCls}`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-black uppercase">
                          <span>{gf > ga ? "V" : gf === ga ? "E" : "D"}</span>
                          <span>{format(new Date(m.kickoffAt), "dd MMM", { locale: es })}</span>
                        </div>
                        <p className="text-sm font-black mt-1">
                          {gf} - {ga}
                        </p>
                        <p className="text-[11px] font-semibold truncate mt-0.5">
                          vs {m.opponent}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#6c8070] rounded-xl bg-cream/70 px-3 py-2.5">
                  Aún no hay partidos jugados o analizados registrados para {team.name}. En cuanto registres marcadores en partidos aparecerá aquí la racha y evolución.
                </p>
              )}
            </section>

            {/* Participación y minutos de plantilla */}
            <section className="rounded-2xl border border-cream-border bg-white p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-black uppercase tracking-wide text-[#6c8070] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-brand-600" aria-hidden /> Participación de plantilla ({players.length})
                </p>
                <span className="text-[11px] font-semibold text-[#6c8070] flex items-center gap-1">
                  <Activity className="w-3.5 h-3.5" aria-hidden /> Ordenado por minutos
                </span>
              </div>

              {players.length === 0 ? (
                <p className="text-xs text-[#6c8070] rounded-xl bg-cream/70 px-3 py-2.5">
                  No hay jugadores cargados todavía en este equipo.
                </p>
              ) : (
                <div className="space-y-2">
                  {players.map((p) => {
                    const mins = p.minutesPlayed ?? 0;
                    const widthPct = Math.round((mins / maxMinutes) * 100);
                    return (
                      <div
                        key={p.id}
                        className="rounded-xl border border-cream-border bg-cream/45 px-3 py-2 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-peel truncate">
                              {p.name}
                            </p>
                            <p className="text-[10px] font-semibold text-[#6c8070]">
                              {p.position ?? "Plantilla"} · {p.matchesPlayed ?? 0} PJ
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 text-[11px] font-black text-[#3d5844]">
                            <span>{p.goals ?? 0}G</span>
                            <span>{p.assists ?? 0}A</span>
                            <span className="rounded-md bg-white border border-cream-border px-2 py-0.5 text-brand-600">
                              {mins}′
                            </span>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-cream-dark overflow-hidden">
                          <div
                            className="h-full bg-brand-600 rounded-full"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </AppShell>
  );
}
