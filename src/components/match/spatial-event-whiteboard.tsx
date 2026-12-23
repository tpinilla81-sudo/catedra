"use client";

// ============================================================================
// PILAR 3 · PIZARRA ESPACIAL CAUSA→EFECTO — tap & arrastre, táctil primero
// ----------------------------------------------------------------------------
// Diseño del míster: pulsa donde se PIERDE el balón (causa) y ARRASTRA hasta
// la consecuencia (efecto). Al soltar aparece la botonera flotante con las 3
// salidas. Cada gesto = 1 evento de telemetría ACTION con vector completo:
//   · coordinatesX/Y  = origen (donde se pierde)
//   · coordinatesX2/Y2 = fin (dónde acaba la consecuencia)
// y su marcador de vídeo (auto-clip -3s/+2s alrededor del instante de la
// CAUSA, capturado al iniciar el gesto) si la sesión tiene vídeo sincronizado.
//
// Soporte táctil real: Pointer Events + setPointerCapture + touch-action:none
// — el mismo gesto funciona con dedo (móvil a pie de campo), ratón y lápiz.
// ============================================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  SPATIAL_OUTCOMES,
  SPATIAL_CATEGORIES,
  SPATIAL_CATALOG,
  actionMeta,
  formatClock,
  videoSecondsForEvent,
  type MatchSessionDTO,
  type SpatialCategoryId,
  type TelemetryEventDTO,
} from "@/lib/pilar3";
import {
  VOICE_OUTCOME_LABEL,
  VOICE_ZONE_CHIPS,
  completePartial,
  parseVoiceEvent,
  pushEnd,
  type VoiceOutcome,
  type VoicePt,
} from "@/lib/voice-events";
import {
  createYouTubePlayer,
  parseVideoUrl,
  type ParsedVideo,
  type YTPlayerLike,
} from "@/lib/video-url";

/// 📂 Vídeo cargado del ordenador del míster (blob local, nunca se sube)
type LocalVideoFile = { src: string; name: string };

export type SpatialSaveInput = {
  startX: number; /// origen del vector (causa), 0-100
  startY: number;
  endX: number; /// fin del vector (consecuencia), 0-100
  endY: number;
  outcome: string; /// SHOT_AGAINST · COUNTER_ATTACK · RECOVERED_BALL
  videoSeconds: number | null; /// segundo de vídeo del instante de la causa
};

type SpatialWhiteboardProps = {
  session: MatchSessionDTO | null;
  elapsedSeconds: number; /// reloj del partido (del tablón, autoritativo)
  events: TelemetryEventDTO[]; /// ya filtrados: solo vectores causa→efecto
  saving: boolean;
  onSaveEvent: (input: SpatialSaveInput) => Promise<void>;
  /// MP4 cargado desde el ordenador (blob del navegador, manda sobre la URL de la sesión)
  localVideo: LocalVideoFile | null;
  /// Dispara el selector de archivos del tablero (un solo picker, un solo estado)
  onPickLocalVideo: () => void;
};

type Pt = { x: number; y: number };
type MenuState = { origin: Pt; end: Pt; videoSeconds: number | null };

const TONE_CLASSES: Record<string, string> = {
  negative: "bg-red-600/85 hover:bg-red-600",
  neutral: "bg-amber-600/85 hover:bg-amber-600",
  positive: "bg-emerald-600/85 hover:bg-emerald-600",
} as const;

// ---- Web Speech API: tipos mínimos propios (sin dependencias) --------------
type SpeechResultLike = { isFinal: boolean; length: number; 0: { transcript: string } };
type SpeechEventLike = { resultIndex: number; results: { length: number; [i: number]: SpeechResultLike } };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  const ctor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as
    | (new () => SpeechRecognitionLike)
    | undefined;
  return ctor ?? null;
}

export function SpatialEventWhiteboard({
  session,
  elapsedSeconds,
  events,
  saving,
  onSaveEvent,
  localVideo,
  onPickLocalVideo,
}: SpatialWhiteboardProps) {
  const videoUrl = session?.videoUrl ?? null;
  const videoOffset = session?.videoOffsetSeconds ?? 0;

  const videoRef = useRef<HTMLVideoElement>(null);
  const clipStopRef = useRef<((e: Event) => void) | null>(null);

  // ---- vídeo: directo (mp4) o YouTube (IFrame API, tipos propios) ----------
  const parsedVideo = useMemo(() => parseVideoUrl(videoUrl), [videoUrl]);

  /// El MP4 local (blob de este navegador) manda sobre la URL de la sesión:
  /// mismo reproductor, mismo timecode, mismos auto-clips −3s/+2s.
  const effectiveVideo: ParsedVideo | null = useMemo(
    () => (localVideo ? { kind: "direct", url: localVideo.src } : parsedVideo),
    [localVideo, parsedVideo],
  );
  const ytHostRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YTPlayerLike | null>(null);
  const ytPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ytClipRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [videoTime, setVideoTime] = useState(0);
  const [drag, setDrag] = useState<{ origin: Pt; videoSeconds: number | null } | null>(null);
  const [dragPos, setDragPos] = useState<Pt | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [pendingOutcome, setPendingOutcome] = useState<string | null>(null);
  /// Categoría activa del selector de eventos (mock: Pérdida · Robo · Tiro · Falta)
  /// — persiste entre gestos, como el estado del mock del míster.
  const [menuCategory, setMenuCategory] = useState<SpatialCategoryId>("TURNOVER");
  /// Evento ARMADO en la botonera fija: tocar el campo registra al instante
  const [armed, setArmed] = useState<string | null>(null);

  // ---- estado del modo voz 🎙️ --------------------------------------------
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [voiceMsg, setVoiceMsg] = useState<string | null>(null);
  const [pendingVoice, setPendingVoice] = useState<{ outcome: VoiceOutcome } | null>(null);
  const [voiceVector, setVoiceVector] = useState<{ start: VoicePt; end: VoicePt } | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const listeningRef = useRef(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /// El padre re-crea su handler en cada render: guardamos SIEMPRE el último
  /// para que el reconocimiento de voz no dispare closures obsoletas.
  const onSaveEventRef = useRef(onSaveEvent);
  useEffect(() => {
    onSaveEventRef.current = onSaveEvent;
  }, [onSaveEvent]);

  useEffect(() => {
    setVoiceSupported(getSpeechRecognition() !== null);
  }, []);

  // Cleanup: parar micro y temporizadores al desmontar (sin fugas)
  useEffect(
    () => () => {
      listeningRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // ya estaba parado
      }
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (ytPollRef.current) clearInterval(ytPollRef.current);
      if (ytClipRef.current) clearInterval(ytClipRef.current);
      try {
        ytPlayerRef.current?.destroy();
      } catch {
        // player ya destruido
      }
    },
    [],
  );

  // ---- segundo de vídeo actual (directo o YouTube) -------------------------
  const getVideoTime = (): number | null => {
    if (effectiveVideo?.kind === "youtube") {
      const t = ytPlayerRef.current?.getCurrentTime();
      return typeof t === "number" && Number.isFinite(t) && t >= 0 ? t : null;
    }
    const v = videoRef.current;
    return v ? v.currentTime : null;
  };

  // ---- montar/destruir el player de YouTube cuando cambia el vídeo --------
  const ytId = effectiveVideo?.kind === "youtube" ? effectiveVideo.id : null;
  useEffect(() => {
    if (!ytId) return;
    const host = ytHostRef.current;
    if (!host) return;
    let cancelled = false;
    void createYouTubePlayer(host, ytId).then((player) => {
      if (cancelled || !player) return;
      ytPlayerRef.current = player;
      // YT no emite "timeupdate": sondeo ligero para el reloj de la cabecera
      ytPollRef.current = setInterval(() => {
        const t = player.getCurrentTime();
        if (typeof t === "number" && Number.isFinite(t)) setVideoTime(t);
      }, 250);
    });
    return () => {
      cancelled = true;
      if (ytPollRef.current) {
        clearInterval(ytPollRef.current);
        ytPollRef.current = null;
      }
      if (ytClipRef.current) {
        clearInterval(ytClipRef.current);
        ytClipRef.current = null;
      }
      ytPlayerRef.current = null;
    };
  }, [ytId]);

  // ---- gesto: origen de la causa -----------------------------------------
  const coordsFromEvent = (e: React.PointerEvent<HTMLDivElement>): Pt => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number) => Math.max(0, Math.min(100, v));
    return {
      x: clamp(((e.clientX - rect.left) / rect.width) * 100),
      y: clamp(((e.clientY - rect.top) / rect.height) * 100),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const c = coordsFromEvent(e);
    try {
      e.currentTarget.setPointerCapture(e.pointerId); // el dedo puede salir del campo
    } catch {
      // navegador sin captura: el gesto sigue dentro del campo
    }
    // El instante de la CAUSA es el que manda para el auto-clip
    const videoSeconds = getVideoTime();
    setDrag({ origin: c, videoSeconds });
    setDragPos(c);
    setMenu(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    setDragPos(coordsFromEvent(e));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const end = coordsFromEvent(e);
    setDrag(null);
    setDragPos(null);

    // ---- Modo rápido: evento armado en la botonera → guardar SIN menú ----
    if (armed) {
      const moved = Math.hypot(end.x - drag.origin.x, end.y - drag.origin.y);
      const finalEnd = moved < 3 ? pushEnd(drag.origin, armed as VoiceOutcome) : end;
      const videoSeconds = getVideoTime();
      void saveVector({
        startX: drag.origin.x,
        startY: drag.origin.y,
        endX: finalEnd.x,
        endY: finalEnd.y,
        outcome: armed,
        videoSeconds,
      }).then(() => flashVoiceVector(drag.origin, finalEnd));
      return;
    }

    setMenu({ origin: drag.origin, end, videoSeconds: drag.videoSeconds });
  };

  const handlePointerCancel = () => {
    setDrag(null);
    setDragPos(null);
  };

  // ---- guardado compartido (gesto y voz usan el mismo camino) --------------
  const saveVector = useCallback(async (input: SpatialSaveInput) => {
    await onSaveEventRef.current(input);
  }, []);

  // ---- confirmación de la consecuencia (salida clásica o detalle del catálogo) ----
  const handleSelectOutcome = async (outcome: string) => {
    if (!menu || saving || pendingOutcome) return;
    setPendingOutcome(outcome);
    try {
      await saveVector({
        startX: menu.origin.x,
        startY: menu.origin.y,
        endX: menu.end.x,
        endY: menu.end.y,
        outcome,
        videoSeconds: menu.videoSeconds,
      });
      setMenu(null);
    } finally {
      setPendingOutcome(null);
    }
  };

  // ---- 🎙️ voz: del dicho al hecho (vector en la pizarra) -------------------
  const flashVoiceVector = useCallback((start: VoicePt, end: VoicePt) => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setVoiceVector({ start, end });
    flashTimerRef.current = setTimeout(() => setVoiceVector(null), 4000);
  }, []);

  const handleFinalTranscript = useCallback(
    async (text: string) => {
      const parse = parseVoiceEvent(text);
      if (parse.status === "none") {
        setVoiceMsg(`🤔 «${text.trim()}» — no lo entendí. Ej.: «recuperamos banda derecha».`);
        return;
      }
      if (parse.status === "partial") {
        setPendingVoice({ outcome: parse.outcome });
        setVoiceMsg(`Casi: «${text.trim()}» — ¿dónde? Elige la zona:`);
        return;
      }
      setPendingVoice(null);
      setVoiceMsg(`✅ ${VOICE_OUTCOME_LABEL[parse.outcome]} · ${parse.zones.join(" → ")}`);
      const videoSeconds = getVideoTime();
      await saveVector({
        startX: parse.origin.x,
        startY: parse.origin.y,
        endX: parse.end.x,
        endY: parse.end.y,
        outcome: parse.outcome,
        videoSeconds,
      });
      flashVoiceVector(parse.origin, parse.end);
    },
    [saveVector, flashVoiceVector],
  );

  const stopListening = useCallback(() => {
    listeningRef.current = false;
    setListening(false);
    setInterim("");
    try {
      recognitionRef.current?.stop();
    } catch {
      // ya estaba parado
    }
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognition();
    if (!Ctor) {
      setVoiceSupported(false);
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = "es-ES";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (e) => {
        let interimText = "";
        for (let i = e.resultIndex; i < e.results.length; i += 1) {
          const res = e.results[i];
          const transcript = res?.[0]?.transcript ?? "";
          if (res.isFinal) {
            if (transcript.trim()) void handleFinalTranscript(transcript);
          } else {
            interimText += transcript;
          }
        }
        setInterim(interimText);
      };
      rec.onerror = (e) => {
        if (e.error === "not-allowed") {
          setVoiceMsg("🎙️ Permiso de micrófono denegado — actívalo en el navegador.");
        } else if (e.error && e.error !== "no-speech" && e.error !== "aborted") {
          setVoiceMsg(`🎙️ Error de voz: ${e.error}`);
        }
      };
      rec.onend = () => {
        // Chrome corta tras los silencios: si seguimos en modo voz, reenganchamos
        if (listeningRef.current) {
          setTimeout(() => {
            if (!listeningRef.current) return;
            try {
              rec.start();
            } catch {
              // ya arrancado
            }
          }, 300);
        }
      };
      recognitionRef.current = rec;
      listeningRef.current = true;
      setListening(true);
      setVoiceMsg(null);
      setPendingVoice(null);
      rec.start();
    } catch {
      setVoiceMsg("🎙️ Tu navegador no permite voz en este momento.");
    }
  }, [handleFinalTranscript]);

  const handleChipZone = async (zone: (typeof VOICE_ZONE_CHIPS)[number]) => {
    if (!pendingVoice) return;
    const outcome = pendingVoice.outcome;
    const { origin, end } = completePartial(outcome, zone);
    setPendingVoice(null);
    setVoiceMsg(`✅ ${VOICE_OUTCOME_LABEL[outcome]} · ${zone.label}`);
    const videoSeconds = getVideoTime();
    await saveVector({
      startX: origin.x,
      startY: origin.y,
      endX: end.x,
      endY: end.y,
      outcome,
      videoSeconds,
    });
    flashVoiceVector(origin, end);
  };

  // ---- reproducción instantánea del auto-clip (-3s / +2s) ------------------
  const playClip = useCallback(
    (start: number, end: number) => {
      // ---- YouTube: seek + sondeo hasta el final del clip ----
      if (effectiveVideo?.kind === "youtube") {
        const p = ytPlayerRef.current;
        if (!p) return;
        if (ytClipRef.current) clearInterval(ytClipRef.current);
        p.seekTo(Math.max(0, start), true);
        p.playVideo();
        ytClipRef.current = setInterval(() => {
          const t = p.getCurrentTime();
          if (typeof t === "number" && Number.isFinite(t) && t >= end) {
            p.pauseVideo();
            if (ytClipRef.current) {
              clearInterval(ytClipRef.current);
              ytClipRef.current = null;
            }
          }
        }, 250);
        return;
      }
      // ---- vídeo directo (HTML5) ----
      const v = videoRef.current;
      if (!v) return;
      if (clipStopRef.current) v.removeEventListener("timeupdate", clipStopRef.current);
      v.currentTime = Math.max(0, start);
      void v.play().catch(() => {
        // autoplay bloqueado: el míster le da a play y el clip continúa
      });
      const stop = () => {
        if (v.currentTime >= end) {
          v.pause();
          v.removeEventListener("timeupdate", stop);
          if (clipStopRef.current === stop) clipStopRef.current = null;
        }
      };
      clipStopRef.current = stop;
      v.addEventListener("timeupdate", stop);
    },
    [effectiveVideo],
  );

  const busy = saving || pendingOutcome != null;

  return (
    <section
      className="rounded-3xl border border-cream-border bg-white p-4"
      aria-label="Pizarra espacial causa a efecto"
      data-testid="spatial-board"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#5d7263]">
          <span aria-hidden>⚽</span> Pizarra espacial · causa → efecto
          {events.length > 0 && (
            <span className="rounded-full border border-cream-border-strong px-2 py-0.5 text-[10px] font-bold text-peel">
              {events.length}
            </span>
          )}
        </h4>
        <span className="flex items-center gap-2 text-[10px] text-[#8a9a8d]">
          {localVideo && (
            <span
              className="max-w-[170px] truncate rounded-full border border-brand-500/30 bg-brand-500/10 px-2 py-0.5 font-mono text-brand-600"
              data-testid="local-video-name"
              title={localVideo.name}
            >
              📁 {localVideo.name}
            </span>
          )}
          {effectiveVideo ? (
            <span className="rounded-full border border-brand-500/30 bg-brand-500/10 px-2 py-0.5 font-mono text-brand-600">
              vídeo T: {videoTime.toFixed(1)}s
            </span>
          ) : (
            <span className="rounded-full border border-cream-border-strong px-2 py-0.5 font-mono">
              pizarra pura · {formatClock(elapsedSeconds)}
            </span>
          )}
          <button
            onClick={onPickLocalVideo}
            className="rounded-full border border-cream-border-strong bg-white px-2.5 py-1 font-bold text-peel transition hover:border-brand-500 hover:bg-cream-dark"
            aria-label="Cargar vídeo MP4 desde el ordenador"
            data-testid="btn-local-video-board"
          >
            📂 MP4 del ordenador
          </button>
        </span>
      </div>

      {/* ---------- 🎙️ Modo voz en directo (manos libres) ---------- */}
      <div
        className="mb-3 rounded-xl border border-cream-border bg-cream p-2.5"
        data-testid="voice-panel"
      >
        <div className="flex flex-wrap items-center gap-2">
          {voiceSupported ? (
            <button
              onClick={listening ? stopListening : startListening}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                listening
                  ? "animate-pulse bg-red-600 text-white hover:bg-red-500"
                  : "bg-cream-dark text-peel hover:bg-cream-border-strong"
              }`}
              data-testid="voice-toggle"
            >
              {listening ? "⏹️ Parar voz" : "🎙️ Hablar"}
            </button>
          ) : (
            <span className="text-[11px] text-[#8a9a8d]">
              🎙️ Voz no disponible en este navegador — usa Chrome o Safari actualizado.
            </span>
          )}
          {listening && (
            <span className="flex items-center gap-1.5 text-[11px] text-[#5d7263]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" aria-hidden />
              Escuchando en español…
            </span>
          )}
          {voiceMsg && (
            <span className="text-[11px] text-peel" data-testid="voice-msg">
              {voiceMsg}
            </span>
          )}
        </div>

        {(interim || pendingVoice) && (
          <div className="mt-2 space-y-2">
            {interim && <p className="px-1 text-[11px] italic text-[#8a9a8d]">«{interim}»</p>}
            {pendingVoice && (
              <div className="flex flex-wrap gap-1.5" data-testid="voice-chips">
                {VOICE_ZONE_CHIPS.map((z) => (
                  <button
                    key={z.label}
                    onClick={() => void handleChipZone(z)}
                    className="rounded-full border border-cream-border-strong bg-white px-2.5 py-1 text-[11px] font-semibold text-peel transition hover:border-brand-500"
                    data-testid={`voice-chip-${z.label.replace(/\s+/g, "-")}`}
                  >
                    {z.label}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setPendingVoice(null);
                    setVoiceMsg("Cancelado.");
                  }}
                  className="rounded-full bg-cream-dark px-2.5 py-1 text-[11px] text-[#6c8070] transition hover:bg-cream-border-strong"
                >
                  Descartar
                </button>
              </div>
            )}
          </div>
        )}

        <details className="mt-1.5">
          <summary className="cursor-pointer px-1 text-[10px] uppercase tracking-wider text-[#8a9a8d]">
            Comandos de voz
          </summary>
          <p className="mt-1 px-1 text-[11px] leading-relaxed text-[#6c8070]">
            La voz <strong className="text-[#5d7263]">solo</strong> reconoce los 3 eventos de la
            botonera: 🎯 disparo rival · ⚡ transición/contra · 🛡️ balón recuperado — más las zonas
            («banda derecha», «medio campo», «área rival»…). Ej.: «recuperamos banda derecha». Si
            falta la zona, elige el chip.
          </p>
        </details>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ---------- Vídeo sincronizado (si la sesión lo tiene) ---------- */}
        <div className="flex flex-col gap-2">
          <div className="relative aspect-video overflow-hidden rounded-xl border border-cream-border bg-black">
            {effectiveVideo?.kind === "direct" ? (
              <video
                ref={videoRef}
                src={effectiveVideo.url}
                controls
                playsInline
                preload="metadata"
                onTimeUpdate={() => setVideoTime(videoRef.current?.currentTime || 0)}
                className="h-full w-full object-contain"
                data-testid="spatial-video"
              />
            ) : effectiveVideo?.kind === "youtube" ? (
              // YouTube: IFrame API (permite leer el segundo exacto y hacer seek)
              <div className="h-full w-full">
                <div
                  key={effectiveVideo.id}
                  ref={ytHostRef}
                  className="h-full w-full"
                  data-testid="spatial-video-yt"
                />
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2.5 px-6 text-center text-xs text-[#8a9a8d]">
                <span className="text-2xl" aria-hidden>📺</span>
                <p>
                  Ningún vídeo cargado — pizarra pura: los vectores se sellan con
                  el reloj del partido.
                </p>
                <button
                  onClick={onPickLocalVideo}
                  className="rounded-full bg-brand-600 px-3 py-1.5 text-[11px] font-bold text-[#4a2f04] transition hover:bg-brand-500"
                  aria-label="Cargar vídeo MP4 desde el ordenador"
                  data-testid="btn-local-video-empty"
                >
                  📂 Cargar MP4 desde Ordenador
                </button>
              </div>
            )}
          </div>

          {/* ---------- Registros con auto-clip ---------- */}
          <div
            className="max-h-56 space-y-2 overflow-y-auto rounded-xl border border-cream-border bg-cream p-2.5"
            data-testid="spatial-list"
          >
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#8a9a8d]">
              Registros (causa → efecto)
            </span>
            {events.length === 0 ? (
              <p className="text-xs italic text-[#8a9a8d]">
                Pulsa y arrastra sobre la pizarra para registrar el primer vector.
              </p>
            ) : (
              [...events].reverse().map((ev) => {
                const meta = actionMeta(ev.value);
                return (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between rounded-lg border border-cream-border bg-white px-2.5 py-1.5 text-xs transition hover:border-cream-border-strong"
                    data-testid="spatial-row"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-2 h-2 shrink-0 animate-pulse rounded-full bg-red-500" aria-hidden />
                      <span className="truncate font-semibold text-peel">
                        {meta ? `${meta.emoji} ${meta.label}` : ev.value}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[#8a9a8d]">
                        {ev.minute}&prime;
                      </span>
                    </div>
                    {effectiveVideo && (
                      <button
                        onClick={() =>
                          playClip(
                            Math.max(0, videoSecondsForEvent(ev.minute, videoOffset) - 3),
                            videoSecondsForEvent(ev.minute, videoOffset) + 2,
                          )
                        }
                        className="ml-2 shrink-0 rounded-md bg-brand-600 px-2 py-1 text-[10px] font-bold text-[#4a2f04] transition hover:bg-brand-500"
                        aria-label={`Ver clip del minuto ${ev.minute}`}
                      >
                        ▶ clip −3s/+2s
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ---------- Campo táctil: botonera fija + tap (causa) → arrastre (efecto) ---------- */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5" data-testid="spatial-quick">
            {SPATIAL_OUTCOMES.map((o) => {
              const active = armed === o.value;
              return (
                <button
                  key={o.value}
                  onClick={() => setArmed(active ? null : o.value)}
                  className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                    active
                      ? `${TONE_CLASSES[o.tone]} text-white ring-2 ring-white/60`
                      : "border border-cream-border-strong bg-white text-peel hover:border-brand-600/50"
                  }`}
                  data-testid={`spatial-quick-${o.value}`}
                >
                  <span aria-hidden>{o.emoji}</span> {o.label}
                </button>
              );
            })}
            <span className="text-[10px] text-[#8a9a8d]">
              {armed
                ? "→ toca o arrastra en el campo y se guarda"
                : "elige un evento y toca el campo — o arrastra directo"}
            </span>
          </div>
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            style={{ touchAction: "none" }}
            className="relative aspect-[16/10] w-full cursor-crosshair select-none rounded-xl border-2 border-emerald-600/40 bg-emerald-950/40 shadow-inner"
            data-testid="spatial-pitch"
            role="application"
            aria-label="Campo para trazar vectores causa a efecto"
          >
            {/* Marcas del terreno */}
            <div className="pointer-events-none absolute inset-3 rounded-lg border border-emerald-500/20" />
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-500/20" />
            <div className="pointer-events-none absolute left-1/2 top-3 bottom-3 w-px bg-emerald-500/20" />
            <div className="pointer-events-none absolute left-0 top-1/2 h-24 w-12 -translate-y-1/2 border-y border-r border-emerald-500/20" />
            <div className="pointer-events-none absolute right-0 top-1/2 h-24 w-12 -translate-y-1/2 border-y border-l border-emerald-500/20" />

            {/* Vectores históricos causa→efecto */}
            <svg className="pointer-events-none absolute inset-0 h-full w-full" data-testid="spatial-svg">
              {events.map((ev) =>
                ev.coordinatesX2 != null && ev.coordinatesY2 != null ? (
                  <g key={ev.id}>
                    <line
                      x1={`${ev.coordinatesX}%`}
                      y1={`${ev.coordinatesY}%`}
                      x2={`${ev.coordinatesX2}%`}
                      y2={`${ev.coordinatesY2}%`}
                      stroke="#ef4444"
                      strokeWidth="2.5"
                      strokeDasharray="5,5"
                    />
                    <circle
                      cx={`${ev.coordinatesX}%`}
                      cy={`${ev.coordinatesY}%`}
                      r="5"
                      fill="#ef4444"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={`${ev.coordinatesX2}%`}
                      cy={`${ev.coordinatesY2}%`}
                      r="4"
                      fill="#f59e0b"
                      stroke="#ffffff"
                      strokeWidth="1"
                    />
                  </g>
                ) : null,
              )}

              {/* Línea del gesto en curso */}
              {drag && dragPos && (
                <line
                  x1={`${drag.origin.x}%`}
                  y1={`${drag.origin.y}%`}
                  x2={`${dragPos.x}%`}
                  y2={`${dragPos.y}%`}
                  stroke="#7dd3fc"
                  strokeWidth="2"
                  strokeDasharray="3,3"
                />
              )}

              {/* Vector recién registrado POR VOZ (flash 4s) */}
              {voiceVector && (
                <g data-testid="voice-vector">
                  <line
                    x1={`${voiceVector.start.x}%`}
                    y1={`${voiceVector.start.y}%`}
                    x2={`${voiceVector.end.x}%`}
                    y2={`${voiceVector.end.y}%`}
                    stroke="#34d399"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx={`${voiceVector.start.x}%`}
                    cy={`${voiceVector.start.y}%`}
                    r="6"
                    fill="#34d399"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <circle
                    cx={`${voiceVector.end.x}%`}
                    cy={`${voiceVector.end.y}%`}
                    r="4.5"
                    fill="#34d399"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                </g>
              )}
            </svg>

            {/* Marcador del origen mientras se arrastra */}
            {drag && (
              <div
                className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border-2 border-white bg-sky-400"
                style={{ left: `${drag.origin.x}%`, top: `${drag.origin.y}%` }}
              />
            )}

            {/* Botonera flotante: selector de eventos configurable (mock) */}
            {menu && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                className="absolute z-30 flex w-60 -translate-x-1/2 -translate-y-1/2 flex-col gap-1.5 rounded-xl border border-cream-border-strong bg-cream/95 p-2 shadow-2xl backdrop-blur-md"
                style={{
                  // El selector es más alto que el campo en móvil: sin
                  // overflow-hidden en el campo puede desbordar por encima
                  // (z-30 manda sobre la botonera rápida) y sigue clicable.
                  left: `${Math.max(25, Math.min(75, menu.end.x))}%`,
                  top: `${Math.max(20, Math.min(80, menu.end.y))}%`,
                }}
                data-testid="spatial-menu"
              >
                <div className="flex items-center justify-between border-b border-cream-border px-1 pb-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#6c8070]">
                    Seleccionar evento:
                  </span>
                  {pendingOutcome && (
                    <span className="text-[10px] text-[#5d7263]">guardando…</span>
                  )}
                </div>

                {/* Filtro de categorías (mock: Pérdida · Robo · Tiro · Falta) */}
                <div
                  className="grid grid-cols-4 gap-1 rounded-lg border border-cream-border bg-cream p-1"
                  data-testid="spatial-cats"
                >
                  {SPATIAL_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setMenuCategory(cat.id)}
                      className={`rounded py-1 text-[10px] font-bold transition ${
                        menuCategory === cat.id
                          ? cat.activeClass
                          : "text-[#6c8070] hover:text-peel"
                      }`}
                      data-testid={`spatial-cat-${cat.id}`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Lista de detalles de la categoría activa (punto de color del mock) */}
                <div className="flex max-h-36 flex-col gap-1 overflow-y-auto">
                  {SPATIAL_CATALOG.filter((d) => d.categoryId === menuCategory).map((d) => (
                    <button
                      key={d.value}
                      onClick={() => void handleSelectOutcome(d.value)}
                      disabled={busy}
                      className="flex w-full items-center justify-between rounded-md bg-white px-2.5 py-1.5 text-left text-[11px] font-semibold text-peel transition hover:bg-cream-dark disabled:opacity-50"
                      data-testid={`spatial-detail-${d.value}`}
                    >
                      <span className="truncate">
                        {d.emoji} {d.label}
                      </span>
                      <span className={`ml-2 h-2 w-2 shrink-0 rounded-full ${d.dotClass}`} aria-hidden />
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setMenu(null)}
                  className="mt-1 rounded-md bg-cream-dark py-1 text-center text-[10px] text-[#6c8070] transition hover:bg-cream-border-strong"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
