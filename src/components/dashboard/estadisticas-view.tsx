// ============================================================================
// ESTADÍSTICAS — VISTA COMPARTIDA (server component)
// ----------------------------------------------------------------------------
// El míster corrigió (23-12-2026): «estadistica que la has sacado otra vez
// afuera, tiene que estar dentro de partidos y tiene que estar en cada
// partido en el boton estadistica. al pinchar se tiene que abrir la
// estadistica justo y exactamente igual al que esta fuera en el indice».
//
// Esta vista ES la estadística de siempre (la que estaba en el índice), con
// TODO IGUAL — nada quitado (míster 23-12-2026: «estadisticas tiene que ser
// como antes estadisticas, con todo igual mapa de calor ...etc, no quites
// nada»): los 4 KPIs del encabezado (Balance V-E-D con PJ · Goles GF-GC con
// +/- · Ejecución/Carga media de informes · Pulso vestuario), la PIZARRA DE
// ESTADÍSTICA arriba de todo (12 zonas cuadradas 3:4, heat map con contador
// por zona, GOLES al frente de los grises, errores BLANCOS, crono+tramos,
// dorsales libres, gráficos recharts), el reparto de goles/eventing/racha y
// la plantilla activa con semáforos — con SUS MISMAS queries.
//
// Se usa EN DOS SITIOS con el MISMO componente (imposible que se desdiferencien):
//   · /dashboard/estadisticas — la ruta de siempre, que sigue existiendo por
//     URL (AppShell active="estadisticas").
//   · DENTRO DE PARTIDOS — la pestaña «Estadísticas» de /dashboard/matches
//     (?tab=estadisticas), que abre el botón verde «Estadísticas» de CADA
//     tarjeta analizada (AppShell active="matches"). El prop `pestanas` añade
//     la barra «Partidos | Análisis | Estadísticas» encima; la página externa
//     no lo pasa y queda EXACTAMENTE igual.
// ============================================================================
import Link from "next/link";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  Activity,
  BarChart3,
  CalendarDays,
  Crosshair,
  Flame,
  Goal,
  HeartPulse,
  Trophy,
  Users,
} from "lucide-react";
import { requireTenantContext } from "@/lib/session";
import {
  EstadisticaBoard,
  type MatchLite,
  type PlayerLite,
} from "@/components/dashboard/estadistica-board";

type EstadisticasViewProps = {
  /** Barra «Partidos | Análisis | Estadísticas» cuando la vista vive DENTRO
      de Partidos. La página /dashboard/estadisticas NO la pasa: ahí la vista
      queda exactamente como siempre. */
  pestanas?: React.ReactNode;
};

export async function EstadisticasView({ pestanas }: EstadisticasViewProps) {
  const { db, team } = await requireTenantContext();

  const [matches, pulse, players, boardMatchesRaw] = await Promise.all([
    db.match.findMany({
      where: {
        teamId: team.id,
        status: { in: ["PLAYED", "ANALYZED"] },
      },
      orderBy: { kickoffAt: "desc" },
      take: 15,
      include: {
        report: {
          include: {
            events: true,
            playerNotes: {
              include: {
                player: true,
              },
            },
          },
        },
      },
    }),
    db.teamPulse.findFirst({
      where: { teamId: team.id },
      orderBy: { date: "desc" },
    }),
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

  const playedCount = matches.length;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;

  let executionSum = 0;
  let loadSum = 0;
  let reportsCount = 0;

  let ballRecoveries = 0;
  let ballLosses = 0;
  let shotsCount = 0;
  let oppChances = 0;

  const playerStatsMap = new Map<
    string,
    {
      id: string;
      name: string;
      shirtNumber: number | null;
      position: string;
      fatigueRPE: number | null;
      greenCount: number;
      amberCount: number;
      redCount: number;
      eventsCount: number;
      lastNote: string | null;
    }
  >();

  for (const p of players) {
    playerStatsMap.set(p.id, {
      id: p.id,
      name: `${p.firstName} ${p.lastName}`.trim(),
      shirtNumber: p.shirtNumber,
      position: p.primaryPosition,
      fatigueRPE: p.fatigueRPE,
      greenCount: 0,
      amberCount: 0,
      redCount: 0,
      eventsCount: 0,
      lastNote: null,
    });
  }

  for (const m of matches) {
    const gf = m.goalsFor ?? 0;
    const ga = m.goalsAgainst ?? 0;
    goalsFor += gf;
    goalsAgainst += ga;
    if (gf > ga) wins += 1;
    else if (gf === ga) draws += 1;
    else losses += 1;

    if (m.report) {
      reportsCount += 1;
      executionSum += m.report.tacticalExecution;
      loadSum += m.report.perceivedLoad;

      for (const ev of m.report.events) {
        if (ev.type === "BALL_RECOVERY") ballRecoveries += 1;
        else if (ev.type === "BALL_LOSS") ballLosses += 1;
        else if (ev.type === "ATTEMPTED_SHOT" || ev.type === "GOAL_FOR") shotsCount += 1;
        else if (ev.type === "OPPONENT_CHANCE" || ev.type === "GOAL_AGAINST") oppChances += 1;

        if (ev.playerId && playerStatsMap.has(ev.playerId)) {
          const entry = playerStatsMap.get(ev.playerId)!;
          entry.eventsCount += 1;
        }
      }

      for (const pn of m.report.playerNotes) {
        const entry = playerStatsMap.get(pn.playerId);
        if (entry) {
          if (pn.flag === "GREEN") entry.greenCount += 1;
          else if (pn.flag === "AMBER") entry.amberCount += 1;
          else if (pn.flag === "RED") entry.redCount += 1;
          if (pn.note && !entry.lastNote) {
            entry.lastNote = pn.note;
          }
        }
      }
    }
  }

  const totalGoals = Math.max(goalsFor + goalsAgainst, 1);
  const gfPct = Math.round((goalsFor / totalGoals) * 100);
  const gaPct = 100 - gfPct;

  const avgExecution = reportsCount > 0 ? (executionSum / reportsCount).toFixed(1) : "—";
  const avgLoad = reportsCount > 0 ? (loadSum / reportsCount).toFixed(1) : "—";

  const recentMatches = [...matches].reverse().slice(-6);
  const playerRows = Array.from(playerStatsMap.values()).sort(
    (a, b) =>
      b.greenCount + b.eventsCount - (a.greenCount + a.eventsCount) ||
      (a.shirtNumber ?? 999) - (b.shirtNumber ?? 999),
  );
  const maxActivity = Math.max(
    ...playerRows.map((r) => r.greenCount + r.amberCount + r.redCount + r.eventsCount),
    1,
  );

  return (
    <main className="h-full flex flex-col overflow-hidden bg-cream">
      {/* Pestañas SOLO cuando la vista vive DENTRO de Partidos: la página
          /dashboard/estadisticas no las recibe y queda exactamente igual. */}
      {pestanas}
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

        {/* 4 KPIs principales — COMO ANTES (míster 23-12-2026: «estadísticas
            tiene que ser como antes, con todo igual, mapa de calor… etc, no
            quites nada»): balance V-E-D, goles GF-GC, ejecución/carga y pulso
            vestuario, INTACTOS. */}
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
              <Crosshair className="w-3 h-3 text-[#8a6206]" aria-hidden /> Ejecución / Carga
            </p>
            <p className="text-sm font-black text-peel leading-tight mt-0.5">
              {avgExecution}
              <span className="text-[10px] text-[#6c8070]">/10</span>
              <span className="ml-1.5 text-[10px] font-semibold text-[#6c8070]">
                · Carga {avgLoad}
              </span>
            </p>
          </div>

          <div className="rounded-xl bg-white border border-cream-border px-2.5 py-1.5">
            <p className="text-[9px] font-bold text-[#6c8070] uppercase tracking-wide flex items-center gap-1">
              <HeartPulse className="w-3 h-3 text-[#6d28d9]" aria-hidden /> Pulso vestuario
            </p>
            <p className="text-sm font-black text-peel leading-tight mt-0.5">
              {pulse ? (
                <>
                  Ánimo {pulse.moraleScore}/10
                  <span className="ml-1.5 text-[10px] font-semibold text-[#6c8070]">
                    · Fatiga {pulse.fatigueScore}/10
                  </span>
                </>
              ) : (
                <span className="text-[#6c8070]">Sin pulso</span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* ================= SCROLL ================= */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-5xl px-4 py-3 space-y-3">
          {/* ================= PIZARRA DE ESTADÍSTICA =================
              Registro de acciones del partido (mock del míster + doc
              ESTADISTICA): zonas numeradas, crono, A/R, botones grises
              (acciones, GOLES al frente) y blancos (complementos, errores
              incluidos), jugadores libres, heat map y gráficos. La pizarra
              se mantiene con TODOS sus ajustes; debajo, los paneles de
              siempre — NADA se quita (petición del míster 23-12-2026). */}
          <EstadisticaBoard teamId={team.id} matches={boardMatches} players={boardPlayers} />

          {/* Goles, pizarra táctica y racha */}
          <section className="rounded-2xl border border-cream-border bg-white p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-black uppercase tracking-wide text-[#6c8070] flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-brand-600" aria-hidden /> Reparto de goles, eventing y racha
              </p>
              <span className="text-[11px] font-bold text-[#5d7263]">
                {playedCount > 0
                  ? `${(goalsFor / playedCount).toFixed(1)} GF/partido · ${(goalsAgainst / playedCount).toFixed(1)} GC/partido`
                  : "Sin partidos jugados/analizados"}
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-bold text-peel">
                <span>Goles a favor: {goalsFor} ({gfPct}%)</span>
                <span>Goles en contra: {goalsAgainst} ({gaPct}%)</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-cream-dark overflow-hidden flex">
                <div className="h-full bg-brand-600" style={{ width: `${gfPct}%` }} />
                <div className="h-full bg-[#c62f32]" style={{ width: `${gaPct}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-xl bg-cream/60 border border-cream-border px-2.5 py-1.5">
                <p className="text-[10px] font-bold text-[#6c8070]">Recuperaciones</p>
                <p className="text-sm font-black text-brand-600">{ballRecoveries}</p>
              </div>
              <div className="rounded-xl bg-cream/60 border border-cream-border px-2.5 py-1.5">
                <p className="text-[10px] font-bold text-[#6c8070]">Pérdidas</p>
                <p className="text-sm font-black text-[#b4232a]">{ballLosses}</p>
              </div>
              <div className="rounded-xl bg-cream/60 border border-cream-border px-2.5 py-1.5">
                <p className="text-[10px] font-bold text-[#6c8070]">Remates / Goles</p>
                <p className="text-sm font-black text-peel">{shotsCount}</p>
              </div>
              <div className="rounded-xl bg-cream/60 border border-cream-border px-2.5 py-1.5">
                <p className="text-[10px] font-bold text-[#6c8070]">Oc. rival / GC</p>
                <p className="text-sm font-black text-[#8a6206]">{oppChances}</p>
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
                Aún no hay partidos jugados o analizados registrados para {team.name}.
              </p>
            )}
          </section>

          {/* Plantilla: semáforos de partido, eventos y fatiga RPE */}
          <section className="rounded-2xl border border-cream-border bg-white p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-black uppercase tracking-wide text-[#6c8070] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-brand-600" aria-hidden /> Plantilla activa ({playerRows.length})
              </p>
              <span className="text-[11px] font-semibold text-[#6c8070] flex items-center gap-1">
                <Activity className="w-3.5 h-3.5" aria-hidden /> Semáforos y eventos en ingesta
              </span>
            </div>

            {playerRows.length === 0 ? (
              <p className="text-xs text-[#6c8070] rounded-xl bg-cream/70 px-3 py-2.5">
                No hay jugadores activos registrados en {team.name}.
              </p>
            ) : (
              <div className="space-y-2">
                {playerRows.map((p) => {
                  const activity = p.greenCount + p.amberCount + p.redCount + p.eventsCount;
                  const widthPct = Math.round((activity / maxActivity) * 100);
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl border border-cream-border bg-cream/45 px-3 py-2 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-peel truncate">
                            {p.shirtNumber != null ? `#${p.shirtNumber} ` : ""}
                            {p.name}
                          </p>
                          <p className="text-[10px] font-semibold text-[#6c8070]">
                            {p.position}
                            {p.fatigueRPE != null ? ` · Fatiga RPE ${p.fatigueRPE}/10` : ""}
                            {p.lastNote ? ` · "${p.lastNote}"` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-black">
                          <span className="rounded-md bg-brand-600/15 text-brand-600 px-1.5 py-0.5">
                            {p.greenCount}V
                          </span>
                          <span className="rounded-md bg-[#e3a93c]/20 text-[#8a6206] px-1.5 py-0.5">
                            {p.amberCount}Á
                          </span>
                          <span className="rounded-md bg-[#c62f32]/15 text-[#b4232a] px-1.5 py-0.5">
                            {p.redCount}R
                          </span>
                          <span className="rounded-md bg-white border border-cream-border text-[#3d5844] px-2 py-0.5">
                            {p.eventsCount} ev.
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
  );
}
