// ============================================================================
// EL PREVIO, CON NÚMEROS — T del vídeo del míster (30-12-2026, [00:58] y
// [22:06–23:32]): «el previo, que sería lo típico: los goles, en qué minutos
// ha conseguido… la última ratio de resultados» · «las frecuencias de ataque:
// aquí atacamos veintiséis veces, aquí tres, aquí dos…» · «en los goles es
// importante saber en los minutos: si es al principio, pues porque no se
// entra bien en el partido; si es al final, a lo mejor es falta de
// concentración, ansiedad, falta de preparación física».
//
// SECCIÓN SOLO-LECTURA dentro del análisis en modo PREVIO
// (?tab=analisis&g=&modo=previo), encima del tablón: los goles de los
// últimos partidos analizados del equipo con su minuto, las frecuencias de
// la pizarra, la ratio de resultados y el scouting del rival. SOLO
// aritmética sobre lo registrado — cero texto inventado; donde no hay dato,
// vacío honesto. Las tarjetas no existen en el registro de la pizarra y se
// dicen tal cual (nada de maquillarlo).
//
// La lógica pura (tramos de minuto, lectura, frecuencias) se exporta para la
// QA (bun la importa del componente REAL, como qa-ficha-conclusiones).
// ============================================================================
import { Goal, ListChecks, Trophy, ShieldQuestion } from "lucide-react";

export type PrevioGolDTO = {
  minuto: number;
  esNuestro: boolean;
  rival: string;
  fecha: string;
};

export type PrevioFrecuenciaDTO = {
  tipo: string;
  etiqueta: string;
  count: number;
};

export type PrevioDebilidadDTO = {
  fase: string;
  texto: string;
  severidad: number;
};

export type PrevioRivalDTO = {
  salida: string | null;
  bloque: string | null;
  debilidades: PrevioDebilidadDTO[];
};

export type PrevioPartidoDTO = {
  rivo: string;
  fecha: string;
  ventana: string;
  partidosContados: number;
  goles: PrevioGolDTO[];
  frecuencias: PrevioFrecuenciaDTO[];
  toquesTotales: number;
  resultados: { v: number; e: number; d: number; partidos: number } | null;
  rival: PrevioRivalDTO | null;
};

// ─── LOS TRAMOS DEL MÍSTER (30-12-2026, [23:03]): «si es al principio, pues
// porque no se entra bien en el partido… si es al final, a lo mejor es falta
// de concentración, ansiedad, falta de preparación física». Solo aritmética:
// el rótulo se muestra SOLO cuando el tramo tiene goles.
export type TramoMinuto = "inicio" | "centro" | "final";

export function tramoDeMinuto(minuto: number): TramoMinuto {
  if (minuto <= 15) return "inicio";
  if (minuto >= 75) return "final";
  return "centro";
}

export function lecturaDeTramo(tramo: TramoMinuto): string | null {
  if (tramo === "inicio")
    return "Primeros minutos: «no se entra bien en el partido» (el míster)";
  if (tramo === "final")
    return "Tramo final: «falta de concentración, ansiedad o preparación física» (el míster)";
  return null; // tramo central: sin patrón de hora — no se inventa lectura
}

export function conteoTramos(goles: PrevioGolDTO[]): Record<TramoMinuto, number> {
  const tramos: Record<TramoMinuto, number> = { inicio: 0, centro: 0, final: 0 };
  for (const g of goles) tramos[tramoDeMinuto(g.minuto)] += 1;
  return tramos;
}

// ─── FRECUENCIAS DE LA PIZARRA (el «atacamos veintiséis veces… aquí tres,
// aquí dos» del vídeo): conteo por tipo de TacticalEvent, etiqueta en
// lenguaje de míster, descendente por conteo y sin filas a cero.
const ETIQUETAS_EVENTO: Record<string, string> = {
  GOAL_FOR: "Goles a favor",
  GOAL_AGAINST: "Goles en contra",
  ATTEMPTED_SHOT: "Remates",
  OPPONENT_CHANCE: "Ocasiones del rival",
  BALL_LOSS: "Pérdidas",
  BALL_RECOVERY: "Recuperaciones",
  POSITIVE_DUEL: "Duelos ganados",
  NEGATIVE_DUEL: "Duelos perdidos",
  CUSTOM: "Toques libres",
};

export function frecuenciasDeTipos(
  rows: { type: string }[],
): PrevioFrecuenciaDTO[] {
  const conteo = new Map<string, number>();
  for (const r of rows) conteo.set(r.type, (conteo.get(r.type) ?? 0) + 1);
  return [...conteo.entries()]
    .map(([tipo, count]) => ({
      tipo,
      etiqueta: ETIQUETAS_EVENTO[tipo] ?? tipo,
      count,
    }))
    .sort((a, b) => b.count - a.count || a.etiqueta.localeCompare(b.etiqueta));
}

const FASE_LABEL: Record<string, string> = {
  OFFENSIVE: "Ofensiva",
  DEFENSIVE: "Defensiva",
  OFF_TRANSITION: "Transición ofensiva",
  DEF_TRANSITION: "Transición defensiva",
  SET_PIECE: "Balón parado",
};

export function faseRivalLabel(fase: string): string {
  return FASE_LABEL[fase] ?? fase;
}

// ─── LA VISTA (server-rendered; sin estado, sin cliente) ───
export function PrevioPartidoView({ dto }: { dto: PrevioPartidoDTO }) {
  const tramos = conteoTramos(dto.goles);
  const golesOrden = [...dto.goles].sort(
    (a, b) => a.minuto - b.minuto || (a.esNuestro ? -1 : 1),
  );
  const hayContenido =
    dto.partidosContados > 0 ||
    dto.rival !== null ||
    dto.frecuencias.length > 0;

  return (
    <section
      data-testid="previo-partido-root"
      aria-label="El previo del partido, con números"
      className="rounded-3xl border border-[#1c3a26] bg-[#0f2317] p-5 mb-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-black text-cream leading-tight">
            El previo, con números
          </h2>
          <p className="text-xs text-[#8aa28d] mt-0.5">
            {dto.rivo} · {dto.fecha}
            {dto.ventana ? ` — ${dto.ventana}` : ""}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1c3a26] bg-[#071509]/60 px-3 py-1 text-[11px] font-bold text-[#8aa28d]">
          <Goal className="w-3.5 h-3.5" aria-hidden /> Lo que dice la pizarra
        </span>
      </div>

      {!hayContenido ? (
        <div className="mt-4 rounded-2xl border border-[#1c3a26] bg-[#071509]/50 p-4 text-center" data-testid="previo-vacio">
          <p className="text-sm text-[#8aa28d] font-bold">
            Todavía no hay números para este previo
          </p>
          <p className="text-xs text-[#6d8070] mt-1 leading-relaxed max-w-md mx-auto">
            El previo se llena solo con los partidos ANALIZADOS del equipo (la
            ingesta de cada partido) y con el scouting del rival. Aún no hay
            nada de nada: analiza un partido y este bloque despierta.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {/* ── LOS GOLES, EN QUÉ MINUTO ── */}
          <div className="rounded-2xl border border-[#1c3a26] bg-[#071509]/50 p-4" data-testid="previo-goles">
            <h3 className="text-sm font-black text-cream">Los goles, en qué minuto</h3>
            {dto.partidosContados === 0 ? (
              <p className="mt-2 text-xs text-[#6d8070] leading-relaxed">
                Sin partidos analizados antes de este: los goles con minuto
                aparecen solos a medida que se analiza.
              </p>
            ) : golesOrden.length === 0 ? (
              <p className="mt-2 text-xs text-[#6d8070] leading-relaxed">
                {dto.partidosContados === 1
                  ? "El 1 partido analizado antes de este"
                  : `Los ${dto.partidosContados} partidos analizados antes de este`}{" "}
                no dejaron goles con minuto en la pizarra.
              </p>
            ) : (
              <>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {golesOrden.slice(0, 24).map((g, i) => (
                    <span
                      key={`${g.rival}-${g.minuto}-${i}`}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                        g.esNuestro
                          ? "border-brand-600/50 bg-brand-600/10 text-brand-400"
                          : "border-red-600/40 bg-red-600/10 text-red-400"
                      }`}
                    >
                      min {g.minuto}&apos; · {g.esNuestro ? "a favor" : "en contra"} · {g.rival}
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-[#8aa28d]">
                  <span className="rounded-lg border border-[#1c3a26] px-2 py-1">
                    Inicio ≤15&apos;: <b className="text-cream">{tramos.inicio}</b>
                  </span>
                  <span className="rounded-lg border border-[#1c3a26] px-2 py-1">
                    Centro: <b className="text-cream">{tramos.centro}</b>
                  </span>
                  <span className="rounded-lg border border-[#1c3a26] px-2 py-1">
                    Final ≥75&apos;: <b className="text-cream">{tramos.final}</b>
                  </span>
                </div>
                {(["inicio", "final"] as const).map((t) => {
                  const lectura = tramos[t] > 0 ? lecturaDeTramo(t) : null;
                  return lectura ? (
                    <p key={t} className="mt-2 text-[11px] text-[#8aa28d] leading-relaxed">
                      {lectura}
                    </p>
                  ) : null;
                })}
              </>
            )}
          </div>

          {/* ── LAS FRECUENCIAS DE LA PIZARRA ── */}
          <div className="rounded-2xl border border-[#1c3a26] bg-[#071509]/50 p-4" data-testid="previo-frecuencias">
            <h3 className="text-sm font-black text-cream">Las frecuencias de la pizarra</h3>
            {dto.frecuencias.length === 0 ? (
              <p className="mt-2 text-xs text-[#6d8070] leading-relaxed">
                {dto.partidosContados === 0
                  ? "Sin partidos analizados: la pizarra todavía no tiene toques que contar."
                  : "Los partidos analizados no dejaron toques en la pizarra — marca la ingesta y las frecuencias salen solas."}
              </p>
            ) : (
              <>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {dto.frecuencias.map((f) => (
                    <span
                      key={f.tipo}
                      className="inline-flex items-center gap-1 rounded-full border border-[#1c3a26] bg-[#0f2317] px-2.5 py-1 text-[11px] font-bold text-[#c3d2c2]"
                    >
                      {f.etiqueta} <b className="text-cream">{f.count}</b>
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-[#6d8070]">
                  {dto.toquesTotales} toques registrados en total · Las tarjetas
                  no están en el registro de la pizarra de hoy.
                </p>
              </>
            )}
          </div>

          {/* ── LA RATIO DE RESULTADOS ── */}
          <div className="rounded-2xl border border-[#1c3a26] bg-[#071509]/50 p-4" data-testid="previo-resultados">
            <h3 className="text-sm font-black text-cream">La ratio de resultados</h3>
            {!dto.resultados ? (
              <p className="mt-2 text-xs text-[#6d8070] leading-relaxed">
                Sin marcadores cerrados aún: la ratio sale con los goles de cada
                partido analizado.
              </p>
            ) : (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full border border-brand-600/50 bg-brand-600/10 px-2.5 py-1 text-[11px] font-black text-brand-400">
                  <Trophy className="w-3.5 h-3.5" aria-hidden /> {dto.resultados.v}V
                </span>
                <span className="rounded-full border border-[#1c3a26] px-2.5 py-1 text-[11px] font-black text-[#c3d2c2]">
                  {dto.resultados.e}E
                </span>
                <span className="rounded-full border border-red-600/40 bg-red-600/10 px-2.5 py-1 text-[11px] font-black text-red-400">
                  {dto.resultados.d}D
                </span>
                <span className="text-[11px] text-[#6d8070]">
                  en {dto.resultados.partidos}{" "}
                  {dto.resultados.partidos === 1 ? "partido" : "partidos"} con marcador
                </span>
              </div>
            )}
          </div>

          {/* ── EL RIVAL (SCOUTING) ── */}
          <div className="rounded-2xl border border-[#1c3a26] bg-[#071509]/50 p-4" data-testid="previo-rival">
            <h3 className="text-sm font-black text-cream">El rival (scouting)</h3>
            {!dto.rival ? (
              <p className="mt-2 text-xs text-[#6d8070] leading-relaxed flex items-start gap-1.5">
                <ShieldQuestion className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden />
                Sin scouting de {dto.rivo.replace(/^vs |^@ /, "")} todavía: salida,
                bloque y debilidades aparecen cuando el informe del rival exista.
              </p>
            ) : (
              <>
                <div className="mt-2.5 space-y-1.5 text-[11px] text-[#c3d2c2]">
                  <p>
                    <span className="text-[#8aa28d] font-bold">Salida: </span>
                    {dto.rival.salida ?? "sin anotar"}
                  </p>
                  <p>
                    <span className="text-[#8aa28d] font-bold">Bloque: </span>
                    {dto.rival.bloque ?? "sin anotar"}
                  </p>
                </div>
                {dto.rival.debilidades.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {dto.rival.debilidades.slice(0, 8).map((d, i) => (
                      <span
                        key={`${d.texto}-${i}`}
                        className="rounded-full border border-[#1c3a26] bg-[#0f2317] px-2.5 py-1 text-[11px] font-bold text-[#c3d2c2]"
                      >
                        <ListChecks className="mr-1 inline w-3 h-3" aria-hidden />
                        {faseRivalLabel(d.fase)} · {d.texto} · {d.severidad}/5
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-[11px] text-[#6d8070]">
                    El informe del rival existe, pero aún sin debilidades apuntadas.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
