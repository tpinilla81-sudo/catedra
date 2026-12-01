"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  SUITE_EVENT_CATALOGS,
  SUITE_SECTIONS,
  SUITE_TAXONOMY,
  SUITE_CAPACITY_BLOCKS,
  SUITE_ABP_ACTIONS,
  SUITE_ABP_RESULTS,
  composeAbpLabel,
  formatSuiteClock,
  loadSuiteEvents,
  persistSuiteEvents,
  type SuiteEvent,
  type SuiteSectionId,
  type SuiteTab,
} from "@/lib/tactical-suite";

export type SuitePlayerBlock = {
  key: string;
  title: string;
  accent: string;
  headerClass: string;
  metrics: { label: string; score: number | null }[];
  avg: string | null;
};

export type SuitePlayerData = {
  id: string;
  name: string;
  shirtNumber: number | null;
  position: string | null;
  hasEval: boolean;
  overall: string | null;
  blocks: SuitePlayerBlock[];
};

type Props = { players: SuitePlayerData[] };

type AnalysisMode = "DIRECTO" | "DATOS" | "PLANTILLA" | "ABP" | "BIBLIOTECA";

const TOP_MODES: Array<{ id: AnalysisMode; label: string; tab?: SuiteTab }> = [
  { id: "DIRECTO", label: "DIRECTO & VIDEO", tab: "DIRECTO" },
  { id: "DATOS", label: "DATOS", tab: "DIRECTO" },
  { id: "PLANTILLA", label: "PLANTILLA & CAP", tab: "PLANTILLA" },
  { id: "ABP", label: "MODULO A.B.P.", tab: "ABP" },
];

export function TacticalSuiteMaster({ players }: Props) {
  const [mode, setMode] = useState<AnalysisMode>("DIRECTO");

  // ---- cronómetro de la Suite ----
  const [matchSeconds, setMatchSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ---- vídeo local ----
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [videoFileName, setVideoFileName] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const clipStopRef = useRef<((e: Event) => void) | null>(null);

  // ---- libreta de eventos ----
  const [events, setEvents] = useState<SuiteEvent[]>([]);
  const [activeSection, setActiveSection] = useState<SuiteSectionId>("OFENSIVA");

  // ---- módulo A.B.P. ----
  const [abpAction, setAbpAction] = useState<string | null>(null);
  const [abpResults, setAbpResults] = useState<string[]>([]);
  const [abpFlash, setAbpFlash] = useState(false);
  const abpFlashRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---- pestaña Plantilla ----
  const [playerIdx, setPlayerIdx] = useState(0);

  useEffect(() => {
    setEvents(loadSuiteEvents());
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (abpFlashRef.current) clearTimeout(abpFlashRef.current);
      if (videoSrc) URL.revokeObjectURL(videoSrc);
    };
  }, [videoSrc]);

  useEffect(() => {
    if (events.length === 0) return;
    persistSuiteEvents(events);
  }, [events]);

  const toggleTimer = useCallback(() => {
    if (isTimerRunning) {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
      setIsTimerRunning(false);
    } else {
      setIsTimerRunning(true);
      timerRef.current = setInterval(() => {
        setMatchSeconds((prev) => prev + 1);
      }, 1000);
    }
  }, [isTimerRunning]);

  const resetTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setIsTimerRunning(false);
    setMatchSeconds(0);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (videoSrc) URL.revokeObjectURL(videoSrc);
    setVideoSrc(URL.createObjectURL(file));
    setVideoFileName(file.name);
  };

  const pickVideo = () => fileInputRef.current?.click();

  const playClip = useCallback((offset: number) => {
    const v = videoRef.current;
    if (!v) return;
    const start = Math.max(0, offset - 3);
    const end = offset + 2;
    if (clipStopRef.current) v.removeEventListener("timeupdate", clipStopRef.current);
    v.currentTime = start;
    void v.play().catch(() => {});
    const stop = () => {
      if (v.currentTime >= end) {
        v.pause();
        v.removeEventListener("timeupdate", stop);
        if (clipStopRef.current === stop) clipStopRef.current = null;
      }
    };
    clipStopRef.current = stop;
    v.addEventListener("timeupdate", stop);
  }, []);

  const getVideoTime = (): number | null => {
    const v = videoRef.current;
    if (!v || !videoSrc || !Number.isFinite(v.currentTime)) return null;
    return Math.round(v.currentTime * 10) / 10;
  };

  const registerEvent = useCallback(
    (eventLabel: string, section: SuiteSectionId) => {
      const newEvent: SuiteEvent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: formatSuiteClock(matchSeconds),
        videoOffsetSec: getVideoTime(),
        section,
        eventLabel,
      };
      setEvents((prev) => [newEvent, ...prev]);
    },
    [matchSeconds, videoSrc],
  );

  const abpLabel = composeAbpLabel(abpAction, abpResults);

  const registerAbp = () => {
    if (!abpLabel) return;
    registerEvent(abpLabel, "ABP");
    setAbpAction(null);
    setAbpResults([]);
    setAbpFlash(true);
    if (abpFlashRef.current) clearTimeout(abpFlashRef.current);
    abpFlashRef.current = setTimeout(() => setAbpFlash(false), 3500);
  };

  const toggleAbpResult = (r: string) => {
    setAbpResults((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r],
    );
  };

  const selectedPlayer = players[playerIdx] ?? null;
  const currentCatalog = SUITE_EVENT_CATALOGS[activeSection] ?? [];

  return (
    <div
      className="flex h-full flex-col gap-3 bg-cream p-3 text-[13px] text-[#17301f] select-none"
      data-testid="suite-root"
    >
      {/* ================= BARRA SUPERIOR: CRONO · MODOS · MARCA ================= */}
      <header className="flex-none rounded-2xl border border-cream-border-strong bg-cream-dark/80 px-3 py-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Cronómetro */}
          <div
            className="flex items-center gap-2 rounded-xl border border-brand/30 bg-brand px-3 py-1.5 text-cream shadow-sm"
            data-testid="suite-crono-box"
          >
            <span className="text-[10px] font-black uppercase tracking-wider text-cream/80">
              CRONO:
            </span>
            <span
              className="font-mono text-sm font-black tracking-wider"
              data-testid="suite-crono"
            >
              {formatSuiteClock(matchSeconds)}
            </span>
            <button
              type="button"
              onClick={toggleTimer}
              data-testid="suite-crono-toggle"
              className={`rounded-md px-2 py-0.5 text-[10px] font-black transition ${
                isTimerRunning
                  ? "bg-[#e3a93c] text-[#3a2a05]"
                  : "bg-lime-brand text-brand shadow"
              }`}
            >
              {isTimerRunning ? "⏸ PAUSAR" : "▶ INICIAR"}
            </button>
            <button
              type="button"
              onClick={resetTimer}
              aria-label="Reiniciar cronómetro"
              title="Reiniciar cronómetro"
              data-testid="suite-crono-reset"
              className="rounded px-1.5 py-0.5 text-[10px] text-cream/80 hover:text-cream"
            >
              🔄
            </button>
          </div>

          {/* Pestañas de modo */}
          <nav
            aria-label="Modos de análisis"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-cream-border-strong bg-cream p-1"
          >
            {TOP_MODES.map((m) => {
              const isActive = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  aria-pressed={isActive}
                  data-testid={`suite-tab-${m.id.toLowerCase()}`}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-black uppercase tracking-wide transition ${
                    isActive
                      ? "bg-[#e3a93c] text-[#2b1f04] shadow-sm"
                      : "text-[#37513f] hover:bg-cream-dark hover:text-brand"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </nav>

          {/* Identificador superior derecho */}
          <div className="flex items-center gap-2 rounded-xl border border-cream-border-strong bg-cream px-3 py-1.5">
            <span className="h-2 w-2 rounded-full bg-brand-600" aria-hidden />
            <span
              className="text-[11px] font-black uppercase tracking-wider text-brand"
              data-testid="suite-title"
            >
              MÉTODO // TACTIC SUITE MASTER
            </span>
          </div>
        </div>
      </header>

      {/* ================= MODO PRINCIPAL: DIRECTO & VIDEO ================= */}
      {mode === "DIRECTO" && (
        <main
          className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto lg:grid-cols-12 lg:overflow-hidden"
          aria-label="Directo y vídeo"
        >
          {/* Columna izquierda: Vídeo + Registro en directo */}
          <div className="flex flex-col gap-3 lg:col-span-5 lg:h-full lg:overflow-hidden">
            <div className="flex-none">
              <div className="relative w-full overflow-hidden rounded-2xl border border-cream-border-strong bg-[#09180f] shadow-inner">
                {videoSrc ? (
                  <video
                    ref={videoRef}
                    src={videoSrc}
                    controls
                    playsInline
                    className="aspect-video w-full object-contain"
                    data-testid="suite-video"
                  />
                ) : (
                  <div
                    className="flex aspect-video w-full flex-col items-center justify-center gap-2 p-4 text-center text-[#96ab9a]"
                    data-testid="suite-video-empty"
                  >
                    <span className="text-2xl" aria-hidden>📺</span>
                    <p className="text-[11px] font-medium">
                      Sincroniza con un MP4 o usa solo el cronómetro de partido.
                    </p>
                    <button
                      type="button"
                      onClick={pickVideo}
                      data-testid="suite-video-pick"
                      className="mt-1 rounded-lg bg-[#2563eb] px-3.5 py-1.5 text-[11px] font-bold text-white shadow hover:bg-[#1d4ed8]"
                    >
                      Cargar MP4
                    </button>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4"
                  onChange={handleFileChange}
                  className="hidden"
                  data-testid="suite-video-input"
                />
              </div>
              {videoFileName && (
                <div className="mt-1 flex items-center justify-between gap-2 px-1">
                  <p
                    className="truncate text-[10px] font-semibold text-[#516a58]"
                    data-testid="suite-video-name"
                  >
                    🎞️ {videoFileName}
                  </p>
                  <button
                    type="button"
                    onClick={pickVideo}
                    className="text-[10px] font-bold text-brand underline"
                  >
                    Cambiar MP4
                  </button>
                </div>
              )}
            </div>

            <section
              className="flex min-h-[170px] flex-1 flex-col rounded-2xl border border-cream-border-strong bg-cream p-3 shadow-sm lg:min-h-0 lg:overflow-y-auto"
              data-testid="suite-history"
            >
              <h2 className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-[#6c8070]">
                REGISTRO DE EVENTOS EN DIRECTO
              </h2>
              {events.length === 0 ? (
                <p
                  className="py-2 text-[11px] italic text-[#8a9a8d]"
                  data-testid="suite-history-empty"
                >
                  Selecciona una sección y pulsa un evento para registrarlo al instante.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {events.map((ev, i) => {
                    const chip = SUITE_SECTIONS.find((s) => s.id === ev.section)!;
                    return (
                      <li
                        key={ev.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-cream-border bg-cream-dark/50 px-2.5 py-1.5"
                        data-testid={`suite-history-row-${i}`}
                      >
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span
                            className="font-mono text-[11px] font-black text-brand-600"
                            data-testid={`suite-history-time-${i}`}
                          >
                            [{ev.timestamp}]
                          </span>
                          <span
                            className="text-[11px] font-bold"
                            data-testid={`suite-history-label-${i}`}
                          >
                            {ev.eventLabel}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[9px] font-black uppercase ${chip.chip}`}
                            data-testid={`suite-history-section-${i}`}
                          >
                            {ev.section}
                          </span>
                        </div>
                        {videoSrc && (
                          <button
                            type="button"
                            onClick={() => playClip(ev.videoOffsetSec ?? 0)}
                            data-testid={`suite-history-clip-${i}`}
                            className="flex-none rounded-lg bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-cream"
                          >
                            ▶ Clip
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Columna derecha: 4 secciones + Eventos de la sección */}
          <div className="flex flex-col gap-3 rounded-2xl border border-cream-border-strong bg-cream-dark/40 p-2.5 lg:col-span-7 lg:h-full lg:overflow-hidden">
            <div className="grid flex-none grid-cols-2 gap-2 sm:grid-cols-4">
              {SUITE_SECTIONS.map((s) => {
                const isActive = activeSection === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSection(s.id)}
                    aria-pressed={isActive}
                    data-testid={`suite-section-${s.id}`}
                    className={`rounded-xl border px-2 py-2.5 text-center transition ${
                      isActive
                        ? "border-brand-600 bg-cream text-[#17301f] shadow-sm ring-1 ring-brand-600/30"
                        : "border-cream-border-strong bg-cream/80 text-[#37513f] hover:bg-cream hover:text-brand"
                    }`}
                  >
                    <span className="block text-[12px] font-black">
                      {s.emoji} {s.label}
                    </span>
                    <span className="mt-0.5 block text-[10px] font-medium text-[#6c8070]">
                      {s.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            <section
              className="flex min-h-[240px] flex-1 flex-col gap-2 rounded-2xl border border-cream-border-strong bg-cream p-3 shadow-sm lg:min-h-0 lg:overflow-y-auto"
              data-testid="suite-catalog"
            >
              <h2
                className="text-[11px] font-black uppercase tracking-wider text-brand-600"
                data-testid="suite-catalog-title"
              >
                EVENTOS DE LA SECCIÓN: [{activeSection}]
              </h2>

              <div className="flex flex-col gap-2">
                {currentCatalog.map((eventItem, idx) => (
                  <div
                    key={`${activeSection}-${idx}`}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-cream-border bg-cream-dark/35 px-3 py-2.5 transition hover:border-brand/40 hover:bg-cream-dark/65"
                    data-testid={`suite-event-row-${idx}`}
                  >
                    <span className="text-[12px] font-bold text-[#17301f]">
                      {eventItem}
                    </span>
                    <button
                      type="button"
                      onClick={() => registerEvent(eventItem, activeSection)}
                      data-testid={`suite-register-${idx}`}
                      className="flex-none rounded-lg bg-brand px-2.5 py-1 text-[11px] font-extrabold text-cream shadow-sm transition hover:bg-brand-600"
                    >
                      Registrar ➔
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </main>
      )}

      {/* ================= MODO DATOS (HISTORIAL DETALLADO) ================= */}
      {mode === "DATOS" && (
        <main
          className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-cream-border-strong bg-cream p-3 shadow-sm"
          aria-label="Datos y registro de eventos"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cream-border pb-2">
            <div>
              <h2 className="text-[12px] font-black uppercase tracking-wider text-brand">
                DATOS DE EVENTOS REGISTRADOS ({events.length})
              </h2>
              <p className="text-[11px] text-[#6c8070]">
                Resumen cronológico guardado en este navegador.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMode("DIRECTO")}
              className="rounded-lg bg-brand px-3 py-1.5 text-[11px] font-bold text-cream"
            >
              Volver a Directo &amp; Video
            </button>
          </div>

          {events.length === 0 ? (
            <p className="py-6 text-center text-[12px] italic text-[#8a9a8d]">
              Aún no hay eventos registrados. Ve a Directo &amp; Video para registrar el primero.
            </p>
          ) : (
            <div className="space-y-1.5">
              {events.map((ev, i) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-cream-border bg-cream-dark/40 px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-black text-brand-600">
                      [{ev.timestamp}]
                    </span>
                    <span className="text-[12px] font-bold">{ev.eventLabel}</span>
                  </div>
                  <span className="rounded bg-cream px-2 py-0.5 text-[10px] font-black uppercase text-[#516a58]">
                    {ev.section}
                  </span>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {/* ================= MODO PLANTILLA & CAPACIDADES ================= */}
      {mode === "PLANTILLA" && (
        <main className="flex-1 space-y-3 overflow-y-auto pr-1" aria-label="Plantilla y capacidades">
          {players.length === 0 ? (
            <p
              className="rounded-2xl border border-cream-border bg-cream-dark/60 px-3 py-4 text-center text-[12px] italic text-[#6c8070]"
              data-testid="suite-players-empty"
            >
              No hay jugadores activos en la plantilla del equipo.
            </p>
          ) : (
            <>
              <div
                className="flex gap-1.5 overflow-x-auto rounded-2xl border border-cream-border bg-cream-dark/60 p-2"
                data-testid="suite-player-picker"
              >
                {players.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlayerIdx(i)}
                    aria-pressed={i === playerIdx}
                    data-testid={`suite-player-${i}`}
                    className={`flex-none rounded-xl border px-2.5 py-1.5 text-left transition ${
                      i === playerIdx
                        ? "border-brand bg-brand text-cream shadow"
                        : "border-cream-border-strong bg-cream hover:border-brand/40"
                    }`}
                  >
                    <span className="block text-[11px] font-black" data-testid={`suite-player-name-${i}`}>
                      {p.shirtNumber != null ? `${p.shirtNumber} · ` : ""}
                      {p.name}
                    </span>
                    <span
                      className={`block text-[9px] font-semibold ${
                        i === playerIdx ? "text-cream/80" : "text-[#6c8070]"
                      }`}
                    >
                      {p.hasEval ? `Media ${p.overall}/10` : "Sin evaluar"}
                    </span>
                  </button>
                ))}
              </div>

              {selectedPlayer && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] font-bold text-brand" data-testid="suite-player-title">
                      {selectedPlayer.name}
                      {selectedPlayer.position ? (
                        <span className="ml-2 font-semibold text-[#6c8070]">
                          {selectedPlayer.position}
                        </span>
                      ) : null}
                    </p>
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded-xl border border-cream-border-strong bg-cream-dark px-2.5 py-1 text-[11px] font-black text-brand"
                        data-testid="suite-overall"
                      >
                        {selectedPlayer.hasEval
                          ? `Media global ${selectedPlayer.overall}/10`
                          : "Sin evaluación vigente"}
                      </span>
                      <Link
                        href={`/dashboard/players/${selectedPlayer.id}`}
                        data-testid={`suite-player-open-${playerIdx}`}
                        className="rounded-lg bg-brand-600 px-2.5 py-1.5 text-[11px] font-bold text-cream shadow-sm"
                      >
                        Evaluación completa · Ficha de Rendimiento →
                      </Link>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {selectedPlayer.blocks.map((b) => (
                      <section
                        key={b.key}
                        className="rounded-2xl border border-cream-border bg-cream-dark/40 p-2"
                        data-testid={`suite-bloque-${b.key}`}
                      >
                        <div className="mb-1.5 flex items-center justify-between">
                          <span
                            className={`rounded-lg px-2 py-1 text-[11px] font-black ${b.headerClass}`}
                          >
                            {b.title}
                          </span>
                          <span
                            className="rounded-lg border border-cream-border-strong bg-cream px-2 py-0.5 font-mono text-[11px] font-black"
                            style={{ color: b.accent }}
                            data-testid={`suite-avg-${b.key}`}
                          >
                            {b.avg ? `Avg ${b.avg}` : "Avg —"}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                          {b.metrics.map((m, mi) => (
                            <div
                              key={`${b.key}-${mi}`}
                              className="flex items-center justify-between rounded-lg border border-cream-border bg-cream px-2 py-1 text-[10px]"
                              data-testid={`suite-metric-${b.key}-${mi}`}
                            >
                              <span className="truncate pr-1 font-semibold">{m.label}</span>
                              <span
                                className={`flex-none font-mono font-black ${
                                  m.score == null
                                    ? "text-[#9aa89b]"
                                    : m.score >= 8
                                      ? "text-brand-600"
                                      : m.score >= 6
                                        ? "text-[#8a6206]"
                                        : "text-[#8f1f22]"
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
                </>
              )}
            </>
          )}
        </main>
      )}

      {/* ================= MODO A.B.P. ================= */}
      {mode === "ABP" && (
        <main className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto lg:grid-cols-3" aria-label="Módulo A.B.P.">
          <section className="rounded-2xl border border-cream-border bg-cream-dark/60 p-2">
            <span className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#6c8070]">
              1. Acciones A.B.P.
            </span>
            <div className="space-y-1.5">
              {SUITE_ABP_ACTIONS.map((a) => (
                <div
                  key={a.id}
                  className="grid grid-cols-2 gap-1 rounded-xl border border-cream-border-strong bg-cream p-1"
                  data-testid={`suite-abp-tile-${a.id}`}
                >
                  {a.sides.map((side, si) => {
                    const isActive = abpAction === side;
                    return (
                      <button
                        key={side}
                        type="button"
                        onClick={() => setAbpAction(isActive ? null : side)}
                        aria-pressed={isActive}
                        data-testid={`suite-abp-side-${a.id}-${si === 0 ? "favor" : "contra"}`}
                        className={`rounded-lg px-1 py-2 text-center text-[10px] font-black leading-tight transition ${
                          isActive
                            ? "bg-[#e3a93c] text-[#3a2a05] shadow"
                            : "text-[#516a58] hover:bg-cream-dark"
                        }`}
                      >
                        {side}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-cream-border bg-cream-dark/60 p-2">
            <span className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#6c8070]">
              2. Resultado &amp; Franja Temporal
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
                    data-testid={`suite-abp-result-${i}`}
                    className={`rounded-lg border px-1.5 py-2 text-[10px] font-bold transition ${
                      isActive
                        ? "border-brand bg-brand text-cream shadow"
                        : "border-cream-border-strong bg-cream text-[#516a58] hover:border-brand/40"
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col rounded-2xl border border-cream-border bg-cream-dark/60 p-2">
            <span className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#6c8070]">
              3. Zona &amp; Protagonista
            </span>
            <div
              className="flex flex-1 flex-col items-center justify-center rounded-xl border border-brand/30 bg-brand/5 p-3 text-center"
              data-testid="suite-abp-state"
            >
              <span className="text-[12px] font-black text-brand">Módulo A.B.P. Activo</span>
              <p className="mt-1 text-[10px] text-[#6c8070]">
                Sincronizado con zonas laterales, central directa y área de portería.
              </p>
              {abpLabel ? (
                <p
                  className="mt-2 break-words rounded-lg border border-cream-border-strong bg-cream px-2 py-1 text-[11px] font-black text-brand"
                  data-testid="suite-abp-compose"
                >
                  {abpLabel}
                </p>
              ) : (
                <p
                  className="mt-2 text-[10px] italic text-[#8a9a8d]"
                  data-testid="suite-abp-compose-empty"
                >
                  Elige acción y resultado para componer el evento.
                </p>
              )}
              <span
                className="mt-2 font-mono text-[10px] font-bold text-[#6c8070]"
                data-testid="suite-abp-clock"
              >
                Sello del crono: {formatSuiteClock(matchSeconds)}
              </span>
            </div>
            <button
              type="button"
              onClick={registerAbp}
              disabled={!abpLabel}
              data-testid="suite-abp-register"
              className={`mt-2 rounded-xl px-3 py-2 text-[11px] font-black transition ${
                abpLabel
                  ? "bg-brand text-cream shadow hover:bg-brand-600"
                  : "cursor-not-allowed bg-cream-border text-[#9aa89b]"
              }`}
            >
              Registrar en Directo ➔
            </button>
            {abpFlash && (
              <p
                className="mt-1 text-center text-[10px] font-bold text-brand-600"
                data-testid="suite-abp-flash"
              >
                ✔ Registrado en el histórico en directo
              </p>
            )}
          </section>
        </main>
      )}
    </div>
  );
}

type TaxonomyCat = (typeof SUITE_TAXONOMY)[number];

function SuiteAccordion({ cat }: { cat: TaxonomyCat }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-cream-border-strong bg-cream">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] font-black text-brand"
      >
        <span>{cat.title ?? cat.id}</span>
        <span>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="border-t border-cream-border px-3 py-2 text-[11px] text-[#516a58]">
          {Array.isArray(cat.items)
            ? cat.items.map((item, i) => (
                <div key={i} className="py-0.5">
                  • {typeof item === "string" ? item : JSON.stringify(item)}
                </div>
              ))
            : null}
        </div>
      )}
    </div>
  );
}
