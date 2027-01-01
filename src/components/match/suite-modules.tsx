"use client";

// ============================================================================
// PILAR 3 — MÓDULOS COMPARTIDOS DEL ANÁLISIS MULTI-HERRAMIENTA
// ----------------------------------------------------------------------------
// El míster pidió (23-12-2026): «LA HERRAMIENTA ANÁLISIS QUE QUEDA DENTRO DE
// PARTIDOS, EN OSCURO, ES UNA HERRAMIENTA MULTI ANALÍTICA DE PARTIDOS,
// EVENTOS, COMO ESTA» (mock: pestañas DIRECTO & VIDEO / ESTADÍSTICAS /
// PLANTILLA & CAP / MÓDULO A.B.P.). Estos dos módulos viven UNA sola vez y se
// renderizan en DOS sitios: dentro del panel Suite Master (dibujo + secciones)
// y como PESTAÑAS PROPIAS del análisis multi-herramienta del tablón.
//   · SuiteAbpModule  — 7 ACCIONES × 4 lados (favor/contra × izq/der; campo
//     propio = saque inicial o penalti) × 7 resultados, etiqueta compuesta
//     (composeAbpLabel, techo 140), flash «Registrado» 3.5 s. El CAUCE real
//     de registro lo aporta el padre (tablón: ACTION de telemetría +
//     auto-clip; la misma firma que la Suite Maestra).
//   · SuiteCapModule  — 4 bloques × 6 métricas con la ficha VIGENTE (misma
//     ruta de datos que /dashboard/analisis-cualitativo), selector de
//     jugadores y enlace a la Ficha de Rendimiento.
// Vestuario nocturno de la casa: #0a1a10 / #0f2317 / #1c3a26. NADA de crema.
// ============================================================================

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  SUITE_ABP_ACTIONS,
  SUITE_ABP_RESULTS,
  composeAbpLabel,
} from "@/lib/tactical-suite";
import { formatClock } from "@/lib/pilar3";
import type { SuitePlayerData } from "@/lib/suite-players";

// ---------- MÓDULO A.B.P. (misma maquinaria que la Suite Maestra) ----------

type SuiteAbpModuleProps = {
  elapsedSeconds: number; /// reloj del partido (del tablón, autoritativo)
  saving: boolean;
  /// Registra la etiqueta compuesta y devuelve true si el evento quedó
  /// registrado (el padre decide el cauce: telemetría + clip + libreta).
  onRegister: (label: string) => Promise<boolean>;
};

export function SuiteAbpModule({
  elapsedSeconds,
  saving,
  onRegister,
}: SuiteAbpModuleProps) {
  const [abpAction, setAbpAction] = useState<string | null>(null);
  const [abpResults, setAbpResults] = useState<string[]>([]);
  const [abpFlash, setAbpFlash] = useState(false);
  const abpFlashRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (abpFlashRef.current) clearTimeout(abpFlashRef.current);
    };
  }, []);

  const abpLabel = composeAbpLabel(abpAction, abpResults);

  const toggleAbpResult = (r: string) => {
    setAbpResults((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r],
    );
  };

  const registerAbp = async () => {
    if (!abpLabel || saving) return;
    const okRegister = await onRegister(abpLabel);
    if (!okRegister) return;
    setAbpAction(null);
    setAbpResults([]);
    setAbpFlash(true);
    if (abpFlashRef.current) clearTimeout(abpFlashRef.current);
    abpFlashRef.current = setTimeout(() => setAbpFlash(false), 3500);
  };

  return (
    <div
      className="grid grid-cols-1 gap-2 rounded-lg border border-[#1c3a26] bg-[#0f2317] p-2.5 sm:grid-cols-3"
      aria-label="Módulo A.B.P.: balón parado"
      data-testid="suite-abp-module"
    >
      <div>
        <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-[#8aa28d]">
          1. Acciones A.B.P. — los 7 tipos, a favor/en contra y por lado
        </span>
        <div className="space-y-1">
          {SUITE_ABP_ACTIONS.map((a) => (
            <div
              key={a.id}
              className="grid grid-cols-2 gap-0.5 rounded-xl border border-[#2a4a34] bg-[#0a1a10] p-1"
              data-testid={`suite-live-abp-tile-${a.id}`}
            >
              {a.sides.map((side, si) => {
                const isActive = abpAction === side;
                return (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setAbpAction(isActive ? null : side)}
                    aria-pressed={isActive}
                    data-testid={`suite-live-abp-side-${a.id}-${si === 0 ? "favor-izq" : si === 1 ? "favor-der" : si === 2 ? "contra-izq" : "contra-der"}`}
                    className={`rounded-lg px-1 py-1.5 text-center text-[9px] font-black leading-tight transition ${
                      isActive
                        ? "bg-[#e3a93c] text-[#0a1a10] shadow"
                        : "text-[#a9bca9] hover:bg-[#1c3a26]"
                    }`}
                  >
                    {side}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-[#8aa28d]">
          2. Resultado &amp; franja temporal
        </span>
        <div className="grid grid-cols-2 gap-1">
          {SUITE_ABP_RESULTS.map((r, i) => {
            const isActive = abpResults.includes(r);
            return (
              <button
                key={r}
                type="button"
                onClick={() => toggleAbpResult(r)}
                aria-pressed={isActive}
                data-testid={`suite-live-abp-result-${i}`}
                className={`rounded-lg border px-1.5 py-2 text-[10px] font-bold transition ${
                  isActive
                    ? "border-brand-400 bg-brand-600 text-cream shadow"
                    : "border-[#2a4a34] bg-[#0a1a10] text-[#a9bca9] hover:border-brand-400/40"
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col">
        <span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-[#8aa28d]">
          3. Componer &amp; registrar
        </span>
        <div
          className="flex flex-1 flex-col rounded-xl border border-brand-400/30 bg-brand-600/5 p-2 text-center"
          data-testid="suite-live-abp-state"
        >
          {abpLabel ? (
            <p
              className="break-words rounded-lg border border-[#2a4a34] bg-[#0a1a10] px-2 py-1 text-[11px] font-black text-brand-400"
              data-testid="suite-live-abp-compose"
            >
              {abpLabel}
            </p>
          ) : (
            <p
              className="text-[10px] italic text-[#6d8070]"
              data-testid="suite-live-abp-compose-empty"
            >
              Elige acción y resultado para componer el evento.
            </p>
          )}
          <span className="mt-1 font-mono text-[10px] font-bold text-[#8aa28d]">
            Sello del reloj: {formatClock(elapsedSeconds)}
          </span>
          <button
            type="button"
            onClick={() => void registerAbp()}
            disabled={!abpLabel || saving}
            data-testid="suite-live-abp-register"
            className={`mt-2 rounded-xl px-3 py-2 text-[11px] font-black transition ${
              abpLabel && !saving
                ? "bg-brand-600 text-cream shadow hover:bg-brand-500"
                : "cursor-not-allowed bg-[#1c3a26] text-[#4a5f4c]"
            }`}
          >
            Registrar en directo
          </button>
          {abpFlash && (
            <p
              className="mt-1 text-center text-[10px] font-bold text-brand-400"
              data-testid="suite-live-abp-flash"
            >
              ✔ Registrado en la libreta en directo
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- PLANTILLA & CAP (misma ruta de datos que la Suite) ----------

type SuiteCapModuleProps = {
  suitePlayers: SuitePlayerData[];
};

export function SuiteCapModule({ suitePlayers }: SuiteCapModuleProps) {
  const [playerIdx, setPlayerIdx] = useState(0);
  const safePlayerIdx = Math.min(playerIdx, Math.max(0, suitePlayers.length - 1));
  const selectedPlayer = suitePlayers[safePlayerIdx] ?? null;

  return (
    <div
      className="rounded-lg border border-[#1c3a26] bg-[#0f2317] p-2.5"
      aria-label="Plantilla y CAP: capacidades del jugador"
      data-testid="suite-cap-module"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
        <span
          className="text-[10px] font-black uppercase tracking-wider text-brand-400"
          data-testid="suite-live-cap-title"
        >
          Plantilla &amp; CAP — capacidades del jugador
        </span>
        {selectedPlayer && (
          <span
            className="rounded-lg border border-[#2a4a34] bg-[#0a1a10] px-2 py-0.5 text-[10px] font-black text-brand-400"
            data-testid="suite-live-overall"
          >
            {selectedPlayer.hasEval
              ? `Media global ${selectedPlayer.overall}/10`
              : "Sin evaluación vigente"}
          </span>
        )}
      </div>

      {suitePlayers.length === 0 ? (
        <p
          className="rounded-xl border border-[#1c3a26] bg-[#0a1a10]/60 px-3 py-3 text-center text-[11px] italic text-[#6d8070]"
          data-testid="suite-live-players-empty"
        >
          No hay jugadores activos en la plantilla del equipo.
        </p>
      ) : (
        <>
          <div
            className="flex gap-1.5 overflow-x-auto rounded-xl border border-[#1c3a26] bg-[#0a1a10] p-2"
            data-testid="suite-live-players"
          >
            {suitePlayers.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlayerIdx(i)}
                aria-pressed={i === safePlayerIdx}
                data-testid={`suite-live-player-${i}`}
                className={`flex-none rounded-xl border px-2.5 py-1.5 text-left transition ${
                  i === safePlayerIdx
                    ? "border-brand-400 bg-brand-600 text-cream shadow"
                    : "border-[#2a4a34] bg-[#0a1a10] hover:border-brand-400/40"
                }`}
              >
                <span
                  className="block text-[11px] font-black"
                  data-testid={`suite-live-player-name-${i}`}
                >
                  {p.shirtNumber != null ? `${p.shirtNumber} · ` : ""}
                  {p.name}
                </span>
                <span
                  className={`block text-[9px] font-semibold ${
                    i === safePlayerIdx ? "text-cream/80" : "text-[#8aa28d]"
                  }`}
                >
                  {p.hasEval ? `Media ${p.overall}/10` : "Sin evaluar"}
                </span>
              </button>
            ))}
          </div>

          {selectedPlayer && (
            <div className="mt-2">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p
                  className="text-[12px] font-bold text-brand-400"
                  data-testid="suite-live-player-title"
                >
                  {selectedPlayer.name}
                  {selectedPlayer.position ? (
                    <span className="ml-2 font-semibold text-[#8aa28d]">
                      {selectedPlayer.position}
                    </span>
                  ) : null}
                </p>
                <Link
                  href={`/dashboard/players/${selectedPlayer.id}`}
                  data-testid={`suite-live-open-${safePlayerIdx}`}
                  className="rounded-lg bg-brand-600 px-2.5 py-1.5 text-[11px] font-bold text-cream shadow-sm transition hover:bg-brand-500"
                >
                  Evaluación completa · Ficha de Rendimiento →
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {selectedPlayer.blocks.map((b) => (
                  <section
                    key={b.key}
                    className="rounded-xl border border-[#1c3a26] bg-[#0a1a10]/60 p-2"
                    data-testid={`suite-live-bloque-${b.key}`}
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <span
                        className={`rounded-lg px-2 py-1 text-[10px] font-black ${b.headerClass}`}
                      >
                        {b.title}
                      </span>
                      <span
                        className="rounded-lg border border-[#2a4a34] bg-[#0a1a10] px-2 py-0.5 font-mono text-[10px] font-black"
                        style={{ color: b.accent }}
                        data-testid={`suite-live-avg-${b.key}`}
                      >
                        {b.avg ? `Avg ${b.avg}` : "Avg —"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {b.metrics.map((m, mi) => (
                        <div
                          key={`${b.key}-${mi}`}
                          className="flex items-center justify-between rounded-lg border border-[#1c3a26] bg-[#0a1a10] px-2 py-1 text-[10px]"
                          data-testid={`suite-live-metric-${b.key}-${mi}`}
                        >
                          <span className="truncate pr-1 font-semibold text-[#dfe9d8]">
                            {m.label}
                          </span>
                          <span
                            className={`flex-none font-mono font-black ${
                              m.score == null
                                ? "text-[#6d8070]"
                                : m.score >= 8
                                  ? "text-brand-400"
                                  : m.score >= 6
                                    ? "text-[#e3a93c]"
                                    : "text-[#f3b0b0]"
                            }`}
                          >
                            {m.score == null ? "—" : `${m.score}/10`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
