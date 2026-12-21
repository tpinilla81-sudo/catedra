"use client";

import { useEffect, useMemo, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import {
  extractFramesFromAnimation,
  hasBoardFrameContent,
  interpolateBoardFrame,
  isBoardAnimationPayload,
  normalizeBoardStrokeWidth,
  type BoardActor,
  type BoardFieldShape,
  type BoardFrame,
} from "@/lib/board-animation";
import { seleccionarAnimacion } from "@/lib/animaciones-ejercicio";
import { arrowStyleDashArray, isDottedArrowStyle, isLineArrowStyle } from "@/lib/board-tools";
import type { TaskCard } from "@/components/library/types";

const KIT_HEX: Record<string, { fill: string; stroke: string; text: string }> = {
  azul: { fill: "#1d4ed8", stroke: "#0f172a", text: "#ffffff" },
  rojo: { fill: "#ef2323", stroke: "#0f172a", text: "#ffffff" },
  amarillo: { fill: "#facc15", stroke: "#0f172a", text: "#0f172a" },
  negro: { fill: "#111317", stroke: "#0f172a", text: "#ffffff" },
  blanco: { fill: "#ffffff", stroke: "#0f172a", text: "#0f172a" },
  verde: { fill: "#15803d", stroke: "#0f172a", text: "#ffffff" },
};

function FieldLines({ shape }: { shape: BoardFieldShape }) {
  if (shape === "rect" || shape === "square") {
    const insetX = shape === "square" ? 21 : 10;
    const insetY = 9;
    return (
      <rect
        x={insetX}
        y={insetY}
        width={100 - insetX * 2}
        height={62 - insetY * 2}
        fill="none"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="0.65"
      />
    );
  }
  if (shape === "circle") {
    return (
      <ellipse
        cx="50"
        cy="31"
        rx="36"
        ry="21"
        fill="none"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="0.65"
      />
    );
  }
  return null;
}

function ActorNode({ actor }: { actor: BoardActor }) {
  const cy = (actor.y / 100) * 62;
  const scale = actor.scale ?? 1;
  const rot = actor.rotation ?? 0;

  if (actor.kind === "herramienta") {
    return (
      <g transform={`translate(${actor.x},${cy}) rotate(${rot}) scale(${scale})`}>
        <rect x="-1.6" y="-0.9" width="3.2" height="1.8" rx="0.35" fill="#f97316" stroke="#0f172a" strokeWidth="0.18" />
        <text y="0.32" textAnchor="middle" fontSize="0.95" fontWeight="900" fill="#ffffff">
          {(actor.tool ?? actor.label).slice(0, 3).toUpperCase()}
        </text>
      </g>
    );
  }

  const palette = KIT_HEX[actor.color ?? "azul"] ?? KIT_HEX.azul;
  const dorsal = (actor.jerseyNumber ?? actor.label ?? "").trim().slice(0, 3);

  return (
    <g transform={`translate(${actor.x},${cy}) rotate(${rot}) scale(${scale})`}>
      <ellipse cx="0" cy="0.55" rx="2.3" ry="2.1" fill="rgba(0,0,0,0.3)" />
      <circle r="2.2" fill={palette.fill} stroke={palette.stroke} strokeWidth="0.32" />
      <circle r="1.9" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="0.16" />
      {dorsal && (
        <text
          y="0.58"
          textAnchor="middle"
          fontSize={dorsal.length > 2 ? "1.3" : dorsal.length === 2 ? "1.58" : "1.8"}
          fontWeight="900"
          fill={palette.text}
        >
          {dorsal}
        </text>
      )}
    </g>
  );
}

export function PizarraAnimada({
  animacion,
  variante = "detalle",
  equipment = [],
  taskId = "draft",
  zoneLabel = "Todo el campo",
}: {
  animacion: unknown;
  variante?: "tarjeta" | "detalle";
  equipment?: string[];
  taskId?: string;
  zoneLabel?: string;
}) {
  const isBoardSource = isBoardAnimationPayload(animacion);

  const fallbackLegacy = useMemo(() => {
    if (isBoardSource) return null;
    return seleccionarAnimacion({
      id: taskId,
      title: "",
      objective: "",
      family: "activacion",
      phases: [],
      equipment,
      fieldZoneLabel: zoneLabel,
    } as TaskCard);
  }, [isBoardSource, taskId, equipment, zoneLabel]);

  const emptyFrames: [BoardFrame, BoardFrame] = useMemo(
    () => [
      { step: 0, actors: [], shapes: [], arrows: [] },
      { step: 1, actors: [], shapes: [], arrows: [] },
    ],
    [],
  );

  const frames = useMemo(
    () => extractFramesFromAnimation(animacion, emptyFrames),
    [animacion, emptyFrames],
  );

  const hasContent = useMemo(
    () => (isBoardSource ? hasBoardFrameContent(frames) : Boolean(fallbackLegacy)),
    [isBoardSource, frames, fallbackLegacy],
  );

  const fieldShape: BoardFieldShape = useMemo(() => {
    if (isBoardSource && animacion.fieldShape) return animacion.fieldShape;
    return frames[0]?.fieldShape ?? "rect";
  }, [isBoardSource, animacion, frames]);

  const [mode, setMode] = useState<"anim" | "step0" | "step1">("anim");
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5>(1);
  const [progress, setProgress] = useState(0); // 0..1 en sentido ida-vuelta o bucle

  useEffect(() => {
    if (!isBoardSource || !hasContent || mode !== "anim" || !playing) return;
    let raf = 0;
    let last = performance.now();
    let dir = 1;

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setProgress((prev) => {
        const next = prev + dir * dt * 0.45 * speed;
        if (next >= 1) {
          dir = -1;
          return 1;
        }
        if (next <= 0) {
          dir = 1;
          return 0;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isBoardSource, hasContent, mode, playing, speed]);

  const renderedFrame = useMemo(() => {
    if (mode === "step0") {
      return { actors: frames[0].actors, shapes: frames[0].shapes, arrows: frames[0].arrows };
    }
    if (mode === "step1") {
      return { actors: frames[1].actors, shapes: frames[1].shapes, arrows: frames[1].arrows };
    }
    return interpolateBoardFrame(frames[0], frames[1], progress);
  }, [mode, frames, progress]);

  if (isBoardSource && !hasContent) {
    return (
      <div className="rounded-xl border-2 border-dashed border-[#1c2b36]/40 bg-[#fcfaf3] p-6 text-center space-y-1.5">
        <p className="text-xs font-black uppercase tracking-wider text-[#1c2b36]">
          Sin elementos en el tapiz todavía
        </p>
        <p className="text-[11px] text-[#4b6050] max-w-md mx-auto">
          Pulsa <strong>Sincronizar fichas</strong> o <strong>Incorporar al tapiz</strong>, coloca la disposición en <strong>Fase 1</strong>, mueve fichas/flechas en <strong>Fase 2</strong> y vuelve aquí: la animación se generará desde esos dos estados.
        </p>
      </div>
    );
  }

  const totalActors = Math.max(frames[0].actors.length, frames[1].actors.length);
  const totalArrows = Math.max(frames[0].arrows.length, frames[1].arrows.length);

  return (
    <div className="space-y-2">
      {variante === "detalle" && isBoardSource && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d6d0b8] bg-[#fcfaf3] px-2.5 py-1.5 text-[11px]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMode("anim")}
              className={`rounded px-2 py-0.5 font-bold ${mode === "anim" ? "bg-brand-600 text-white" : "bg-white border border-[#d6d0b8] text-[#2a4630]"}`}
            >
              Interpolación
            </button>
            <button
              type="button"
              onClick={() => { setMode("step0"); setPlaying(false); setProgress(0); }}
              className={`rounded px-2 py-0.5 font-bold ${mode === "step0" ? "bg-[#2a4630] text-white" : "bg-white border border-[#d6d0b8] text-[#2a4630]"}`}
            >
              Fase 1
            </button>
            <button
              type="button"
              onClick={() => { setMode("step1"); setPlaying(false); setProgress(1); }}
              className={`rounded px-2 py-0.5 font-bold ${mode === "step1" ? "bg-[#2a4630] text-white" : "bg-white border border-[#d6d0b8] text-[#2a4630]"}`}
            >
              Fase 2
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => { setMode("anim"); setPlaying((p) => !p); }}
              className="rounded border border-[#d6d0b8] bg-white px-2 py-0.5 font-bold text-[#2a4630] inline-flex items-center gap-1"
            >
              {playing && mode === "anim" ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {playing && mode === "anim" ? "Pausa" : "Reproducir"}
            </button>
            <button
              type="button"
              onClick={() => { setMode("anim"); setProgress(0); setPlaying(true); }}
              className="rounded border border-[#d6d0b8] bg-white p-1 text-[#2a4630]"
              aria-label="Reiniciar animación"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            {([0.5, 1, 1.5] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeed(sp)}
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${speed === sp ? "bg-[#2a4630] text-white" : "bg-white border border-[#e3dec8]"}`}
              >
                {sp}×
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border-2 border-[#1c2b36] bg-[#00a600] overflow-hidden">
        <svg viewBox="0 0 100 62" className="w-full aspect-[16/10] block">
          <defs>
            <marker
              id={`anim-arrow-${taskId}`}
              markerWidth="4.2"
              markerHeight="4.2"
              refX="3.4"
              refY="2.1"
              orient="auto"
            >
              <polygon points="0 0, 4.2 2.1, 0 4.2" fill="#e8f500" />
            </marker>
          </defs>

          <FieldLines shape={fieldShape} />

          {renderedFrame.shapes.map((s) => {
            const cy = (s.y / 100) * 62;
            const hScaled = (s.h / 100) * 62;
            const fillHex = s.fillColor ?? "#facc15";
            const strokeHex = s.noStroke ? "none" : (s.stroke || fillHex);
            return (
              <g key={s.id} transform={`translate(${s.x},${cy}) rotate(${s.rotation ?? 0})`}>
                {s.kind === "circle" ? (
                  <circle r={s.w / 2} fill={fillHex} fillOpacity={s.fillOpacity ?? 0.24} stroke={strokeHex} strokeWidth="0.7" />
                ) : (
                  <rect x={-s.w / 2} y={-hScaled / 2} width={s.w} height={hScaled} fill={fillHex} fillOpacity={s.fillOpacity ?? 0.24} stroke={strokeHex} strokeWidth="0.7" />
                )}
              </g>
            );
          })}

          {renderedFrame.arrows.map((ar) => {
            const y1 = (ar.y1 / 100) * 62;
            const y2 = (ar.y2 / 100) * 62;
            const w = normalizeBoardStrokeWidth(ar.strokeWidth);
            // Rectas (line/line-dashed/line-dotted): línea pura, sin cabeza
            const isLine = isLineArrowStyle(ar.style);
            return (
              <line
                key={ar.id}
                x1={ar.x1}
                y1={y1}
                x2={ar.x2}
                y2={y2}
                stroke="#e8f500"
                strokeWidth={w}
                strokeDasharray={arrowStyleDashArray(ar.style, w)}
                strokeLinecap={isDottedArrowStyle(ar.style) ? "round" : undefined}
                markerEnd={isLine ? undefined : `url(#anim-arrow-${taskId})`}
              />
            );
          })}

          {renderedFrame.actors.map((actor) => (
            <ActorNode key={actor.id} actor={actor} />
          ))}
        </svg>
      </div>

      {variante === "detalle" && isBoardSource && (
        <div className="flex items-center justify-between gap-3 text-[10px] font-bold text-[#4b6050]">
          <span>
            Origen: tapiz (Fase 1 ↔ Fase 2) · {totalActors} fichas · {totalArrows} flechas
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(progress * 100)}
            onChange={(e) => {
              setMode("anim");
              setPlaying(false);
              setProgress(Number(e.target.value) / 100);
            }}
            aria-label="Progreso de interpolación"
            className="w-36 accent-[#2a4630]"
          />
        </div>
      )}
    </div>
  );
}
