"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Circle,
  Loader2,
  Minus,
  MonitorPlay,
  Move,
  MoveRight,
  Play,
  Plus,
  RectangleHorizontal,
  RotateCcw,
  Search,
  Square,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { TASK_TIPOS, resolveTipoId, taskTipoMeta } from "@/lib/task-taxonomy";
import { FIELD_ZONE_VALUES, fieldZoneLabel } from "@/lib/field-zone";
import { normalizeEquipment } from "@/lib/training-gear";
import { PHASE_META } from "@/lib/taxonomy";
import { saveTask } from "@/app/dashboard/library/actions";
import type { LibraryData, SubTareaNode, TaskCard } from "@/components/library/types";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { PizarraAnimada } from "@/components/library/pizarra-animada";
import { seleccionarAnimacion } from "@/lib/animaciones-ejercicio";
import { useToast } from "@/hooks/use-toast";
import {
  ARROW_STYLE_OPTIONS,
  BOARD_TOOLS,
  DEFAULT_ARROW_STROKE_WIDTH,
  TRAINING_TOOLS,
  resolveBoardToolId,
  type ArrowStyleKind,
} from "@/lib/board-tools";

const GAME_PHASES = [
  { id: "OFFENSIVE", label: "Fase Ofensiva" },
  { id: "OFFENSIVE_TRANSITION", label: "Transición Ofensiva" },
  { id: "SET_PIECE", label: "Balón Parado (ABP)" },
  { id: "DEFENSIVE", label: "Fase Defensiva" },
  { id: "DEFENSIVE_TRANSITION", label: "Transición Defensiva" },
] as const;

const INTENSITY_OPTIONS = [
  { id: "LOW", label: "Suave", dot: "bg-emerald-600", active: "border-emerald-500 bg-emerald-50 text-emerald-900" },
  { id: "MEDIUM", label: "Media", dot: "bg-amber-500", active: "border-amber-400 bg-amber-50 text-amber-900" },
  { id: "HIGH", label: "Alta", dot: "bg-rose-600", active: "border-rose-500 bg-rose-50 text-rose-900" },
] as const;

const FORMATION_STAGES = [
  "Fase de Iniciación (Benjamín y Alevín)",
  "Fase de Desarrollo (Infantil)",
  "Fase de Perfeccionamiento (Cadete y Juvenil 1º año)",
  "Fase de Rendimiento (2º y 3º Juvenil, Filial y Primer Equipo)",
  "Fase de Culminación (Filial y Primer Equipo)",
] as const;

const PDF_FIELD_ZONES = [
  "Todo el campo", "Medio campo", "Campo propio", "Campo rival", "Tres cuartos",
  "Área propia", "Área rival", "Banda izquierda", "Banda derecha", "Carril central", "Campo en blanco",
] as const;

const ARROW_STROKE_PRESETS = [0.22, 0.38, 0.55, 0.95, 1.45, 2.1] as const;

const STROKE_LABELS: Record<number, string> = {
  0.22: "Hilo",
  0.38: "Muy fina",
  0.55: "Fina",
  0.95: "Media",
  1.45: "Gruesa",
  2.1: "Muy gruesa",
};

const SHAPE_SIZE_PRESETS: Array<{ id: "sm" | "md" | "lg"; label: string; factor: number }> = [
  { id: "sm", label: "Pequeña", factor: 0.7 },
  { id: "md", label: "Media", factor: 1 },
  { id: "lg", label: "Grande", factor: 1.45 },
];

const ACTOR_SCALE_PRESETS = [
  { label: "0.25×", value: 0.25 },
  { label: "0.4×", value: 0.4 },
  { label: "0.65×", value: 0.65 },
  { label: "1×", value: 1 },
] as const;

type JerseyColor = "amarillo" | "rojo" | "azul" | "negro" | "blanco" | "verde";
type KitPattern = "solid" | "stripes";
type FieldShapeKind = "pitch" | "rect" | "square" | "circle";

const KIT_PALETTE: Record<JerseyColor, { label: string; hex: string; swatch: string; text: string }> = {
  azul: { label: "Azul", hex: "#1d4ed8", swatch: "bg-blue-600", text: "#ffffff" },
  rojo: { label: "Rojo", hex: "#ef2323", swatch: "bg-red-500", text: "#ffffff" },
  amarillo: { label: "Amarillo", hex: "#facc15", swatch: "bg-yellow-400", text: "#0f172a" },
  negro: { label: "Negro", hex: "#111317", swatch: "bg-gray-900", text: "#ffffff" },
  blanco: { label: "Blanco", hex: "#ffffff", swatch: "bg-white", text: "#0f172a" },
  verde: { label: "Verde", hex: "#15803d", swatch: "bg-green-700", text: "#ffffff" },
};

const SHAPE_FILL_PALETTE: Array<{ id: string; label: string; hex: string; swatch: string }> = [
  { id: "amarillo", label: "Amarillo", hex: "#facc15", swatch: "bg-yellow-400" },
  { id: "azul", label: "Azul", hex: "#38bdf8", swatch: "bg-sky-400" },
  { id: "rojo", label: "Rojo", hex: "#ef4444", swatch: "bg-red-500" },
  { id: "verde", label: "Verde", hex: "#22c55e", swatch: "bg-green-500" },
  { id: "blanco", label: "Blanco", hex: "#ffffff", swatch: "bg-white" },
  { id: "negro", label: "Oscuro", hex: "#0f172a", swatch: "bg-slate-900" },
];

const SHAPE_OPACITY_PRESETS = [
  { label: "Suave", value: 0.16 },
  { label: "Medio", value: 0.28 },
  { label: "Marcado", value: 0.45 },
] as const;

function normalizeEditorStrokeWidth(width?: number): number {
  if (typeof width !== "number" || Number.isNaN(width)) {
    return Math.min(DEFAULT_ARROW_STROKE_WIDTH, 0.55);
  }
  return Math.min(2.6, Math.max(0.18, Number(width.toFixed(2))));
}

type BoardActor = {
  id: string;
  kind: "propio" | "rival" | "comodin" | "herramienta";
  label: string;
  tool?: string;
  color?: JerseyColor;
  secondaryColor?: JerseyColor;
  pattern?: KitPattern;
  jerseyNumber?: string;
  x: number;
  y: number;
  scale?: number;
  rotation?: number;
};
type BoardShape = {
  id: string;
  kind: "circle" | "square" | "rect";
  x: number;
  y: number;
  w: number;
  h: number;
  stroke: string;
  fillColor?: string;
  fillOpacity?: number;
  noStroke?: boolean;
  rotation?: number;
};
type BoardArrow = {
  id: string;
  style: ArrowStyleKind;
  strokeWidth?: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};
type BoardFrame = { step: 0 | 1; actors: BoardActor[]; shapes: BoardShape[]; arrows: BoardArrow[] };

type DragTarget =
  | { type: "actor"; id: string }
  | { type: "actor-scale"; id: string; startX: number; startY: number; baseScale: number }
  | { type: "actor-rotate"; id: string }
  | { type: "shape"; id: string }
  | { type: "shape-scale"; id: string; startX: number; startY: number; baseW: number; baseH: number }
  | { type: "shape-rotate"; id: string }
  | { type: "arrow-move"; id: string; lastX: number; lastY: number }
  | { type: "arrow-start"; id: string }
  | { type: "arrow-end"; id: string }
  | { type: "arrow-rotate"; id: string; cx: number; cy: number; halfLen: number }
  | null;

function buildToolActors(counts: Record<string, number>, frameOffset = 0): BoardActor[] {
  const list: BoardActor[] = [];
  let cursor = 0;

  for (const [tool, rawQty] of Object.entries(counts)) {
    const toolId = resolveBoardToolId(tool);
    if (!toolId) continue;
    const spec = BOARD_TOOLS[toolId];
    const qty = Math.min(Math.max(Math.floor(rawQty), 0), spec.maxQty);
    for (let i = 0; i < qty; i++) {
      const col = cursor % 7;
      const row = Math.floor(cursor / 7);
      const x = Math.min(93, Math.max(7, 10 + col * 13 + (row % 2) * 2.5 + frameOffset));
      const y = Math.min(90, Math.max(11, 13 + row * 12));
      list.push({
        id: `tool-${spec.label}-${i}`,
        kind: "herramienta",
        label: spec.label.slice(0, 3).toUpperCase(),
        tool: spec.label,
        x,
        y,
        scale: 1,
        rotation: 0,
      });
      cursor++;
    }
  }
  return list;
}

function buildInitialBoardActors(
  equipmentCounts: Record<string, number>,
  ownCount: number,
  rivalCount: number,
  jokers: number | "libre",
): BoardActor[] {
  const list: BoardActor[] = [];
  const ownVisible = Math.min(Math.max(ownCount, 1), 6);
  const rivalVisible = Math.min(Math.max(rivalCount, 1), 6);
  for (let i = 0; i < ownVisible; i++) {
    const num = `${i + 1}`;
    list.push({
      id: `own-${i}`,
      kind: "propio",
      color: "azul",
      secondaryColor: "blanco",
      pattern: "solid",
      jerseyNumber: num,
      label: num,
      x: 18 + (i % 3) * 16,
      y: 62 + Math.floor(i / 3) * 16,
      scale: 1,
      rotation: 0,
    });
  }
  for (let i = 0; i < rivalVisible; i++) {
    const num = `R${i + 1}`;
    list.push({
      id: `riv-${i}`,
      kind: "rival",
      color: "rojo",
      secondaryColor: "blanco",
      pattern: "solid",
      jerseyNumber: num,
      label: num,
      x: 26 + (i % 3) * 16,
      y: 26 + Math.floor(i / 3) * 16,
      scale: 1,
      rotation: 0,
    });
  }
  const jokerCount = jokers === "libre" ? 2 : Math.min(jokers, 4);
  for (let i = 0; i < jokerCount; i++) {
    const num = `C${i + 1}`;
    list.push({
      id: `com-${i}`,
      kind: "comodin",
      color: "amarillo",
      secondaryColor: "negro",
      pattern: "solid",
      jerseyNumber: num,
      label: num,
      x: 52 + i * 12,
      y: 48,
      scale: 1,
      rotation: 0,
    });
  }
  return [...list, ...buildToolActors(equipmentCounts, 0)];
}

function FieldBaseLines({ fieldShape }: { fieldShape: FieldShapeKind }) {
  if (fieldShape === "rect" || fieldShape === "square") {
    const insetX = fieldShape === "square" ? 21 : 10;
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
  if (fieldShape === "circle") {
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

function ToolGlyph({ tool, isSelected }: { tool: string; isSelected: boolean }) {
  const id = resolveBoardToolId(tool);
  const selStroke = isSelected ? "#38bdf8" : "#0f172a";

  switch (id) {
    case "balones":
      return (
        <g>
          <ellipse cx="0" cy="0.55" rx="0.45" ry="0.16" fill="rgba(0,0,0,0.34)" />
          <circle r="0.42" fill="#ffffff" stroke={selStroke} strokeWidth="0.14" />
          <polygon points="0,-0.18 0.16,-0.05 0.1,0.16 -0.1,0.16 -0.16,-0.05" fill="#0f172a" />
        </g>
      );
    case "conos":
      return (
        <g>
          <ellipse cx="0" cy="0.68" rx="0.55" ry="0.18" fill="rgba(0,0,0,0.32)" />
          <polygon points="0,-0.62 -0.45,0.62 0.45,0.62" fill="#f97316" stroke={selStroke} strokeWidth="0.12" />
          <polygon points="-0.22,-0.05 0.22,-0.05 0.32,0.3 -0.32,0.3" fill="#ffffff" />
        </g>
      );
    case "platillos":
      return (
        <g>
          <ellipse cx="0" cy="0.15" rx="0.58" ry="0.24" fill="#facc15" stroke={selStroke} strokeWidth="0.12" />
          <circle r="0.12" fill="#ca8a04" />
        </g>
      );
    case "vallas":
      return (
        <g>
          <ellipse cx="0" cy="0.75" rx="1.15" ry="0.18" fill="rgba(0,0,0,0.28)" />
          <rect x="-1.15" y="-0.35" width="2.3" height="0.34" rx="0.1" fill="#facc15" stroke={selStroke} strokeWidth="0.12" />
          <rect x="-0.9" y="0" width="0.28" height="0.75" fill="#ef4444" stroke={selStroke} strokeWidth="0.1" />
          <rect x="0.62" y="0" width="0.28" height="0.75" fill="#ef4444" stroke={selStroke} strokeWidth="0.1" />
        </g>
      );
    case "escalera":
      return (
        <g>
          <rect x="-2.6" y="-0.55" width="5.2" height="1.1" rx="0.15" fill="rgba(255,255,255,0.14)" stroke={isSelected ? "#38bdf8" : "#facc15"} strokeWidth="0.18" />
          {[-1.7, -0.85, 0, 0.85, 1.7].map((x) => (
            <line key={x} x1={x} y1="-0.55" x2={x} y2="0.55" stroke="#ffffff" strokeWidth="0.14" />
          ))}
        </g>
      );
    case "picas":
      return (
        <g transform="rotate(-24)">
          <ellipse cx="0" cy="0.22" rx="1.9" ry="0.14" fill="rgba(0,0,0,0.24)" />
          <rect x="-1.9" y="-0.16" width="3.8" height="0.32" rx="0.16" fill="#ef4444" stroke={selStroke} strokeWidth="0.1" />
          <rect x="-0.6" y="-0.16" width="1.2" height="0.32" fill="#ffffff" />
        </g>
      );
    case "aros":
      return (
        <g>
          <ellipse cx="0" cy="0.12" rx="0.92" ry="0.46" fill="none" stroke={isSelected ? "#38bdf8" : "#38bdf8"} strokeWidth="0.26" />
          <ellipse cx="0" cy="0.12" rx="0.92" ry="0.46" fill="none" stroke="#ffffff" strokeWidth="0.1" strokeDasharray="0.55 0.45" />
        </g>
      );
    case "balizas":
      return (
        <g>
          <ellipse cx="0" cy="1.35" rx="0.42" ry="0.16" fill="rgba(0,0,0,0.3)" />
          <rect x="-0.18" y="-1.25" width="0.36" height="2.55" rx="0.09" fill="#ffffff" stroke={selStroke} strokeWidth="0.12" />
          <rect x="-0.18" y="-1.25" width="0.36" height="0.65" fill="#ef4444" />
          <rect x="-0.18" y="0.15" width="0.36" height="0.55" fill="#ef4444" />
        </g>
      );
    case "porterias_plegables":
      return (
        <g>
          <ellipse cx="0" cy="1.15" rx="1.9" ry="0.26" fill="rgba(0,0,0,0.28)" />
          <path d="M-1.85,1.05 L-1.85,-1.0 L1.85,-1.0 L1.85,1.05" fill="rgba(255,255,255,0.2)" stroke={isSelected ? "#38bdf8" : "#ffffff"} strokeWidth="0.28" />
          <path d="M-1.85,-1.0 L-1.15,-1.55 L2.35,-1.55 L1.85,-1.0" fill="none" stroke="#e2e8f0" strokeWidth="0.2" />
          <line x1="-0.62" y1="-1.0" x2="-0.62" y2="1.05" stroke="rgba(255,255,255,0.55)" strokeWidth="0.14" />
          <line x1="0.62" y1="-1.0" x2="0.62" y2="1.05" stroke="rgba(255,255,255,0.55)" strokeWidth="0.14" />
        </g>
      );
    case "maniquies":
      return (
        <g>
          <ellipse cx="0" cy="2.75" rx="0.95" ry="0.25" fill="rgba(0,0,0,0.3)" />
          <rect x="-0.22" y="-1.4" width="0.44" height="4.1" fill="#cbd5e1" stroke={selStroke} strokeWidth="0.12" />
          <path d="M-1.35,-1.25 Q0,-2.65 1.35,-1.25" fill="none" stroke="#facc15" strokeWidth="0.52" strokeLinecap="round" />
        </g>
      );
    case "cuerdas":
      return (
        <path
          d="M-2.1,0.25 Q-1.05,-0.85 0,0.15 T2.1,-0.2"
          fill="none"
          stroke={isSelected ? "#38bdf8" : "#f59e0b"}
          strokeWidth="0.34"
          strokeLinecap="round"
        />
      );
    default:
      return (
        <g>
          <ellipse cx="0" cy="0.72" rx="1.7" ry="0.24" fill="rgba(0,0,0,0.28)" />
          <rect x="-1.7" y="-0.55" width="3.4" height="1.25" rx="0.32" fill="#0284c7" stroke={selStroke} strokeWidth="0.16" />
          <line x1="-1.05" y1="-0.55" x2="-1.05" y2="0.7" stroke="#bae6fd" strokeWidth="0.12" />
          <line x1="1.05" y1="-0.55" x2="1.05" y2="0.7" stroke="#bae6fd" strokeWidth="0.12" />
        </g>
      );
  }
}

function ToolPreviewIcon({ tool, size = 26 }: { tool: string; size?: number }) {
  const id = resolveBoardToolId(tool);
  const scale = id === "maniquies" ? 0.85 : id === "escalera" ? 0.85 : id === "porterias_plegables" ? 1.15 : 1.75;
  return (
    <svg
      width={size}
      height={size}
      viewBox="-3.4 -3.4 6.8 6.8"
      className="shrink-0 rounded-md bg-[#00a600]/90 p-0.5 border border-[#2a4630]/20"
      aria-hidden
    >
      <g transform={`scale(${scale})`}>
        <ToolGlyph tool={tool} isSelected={false} />
      </g>
    </svg>
  );
}

function ActorGlyph({
  actor,
  cy,
  useSilhouette,
  isSelected,
}: {
  actor: BoardActor;
  cy: number;
  useSilhouette: boolean;
  isSelected: boolean;
}) {
  const scale = actor.scale ?? 1;
  const rot = actor.rotation ?? 0;

  if (actor.kind === "herramienta") {
    return (
      <g transform={`translate(${actor.x},${cy}) rotate(${rot}) scale(${scale})`}>
        {isSelected && (
          <circle r="1.45" fill="none" stroke="#e8f500" strokeWidth="0.25" strokeDasharray="0.7 0.5" />
        )}
        <ToolGlyph tool={actor.tool ?? actor.label} isSelected={isSelected} />
      </g>
    );
  }

  const primaryKey: JerseyColor = actor.color ?? "azul";
  const secondaryKey: JerseyColor = actor.secondaryColor ?? "blanco";
  const pattern: KitPattern = actor.pattern ?? "solid";
  const dorsal = (actor.jerseyNumber ?? actor.label ?? "").trim().slice(0, 3);

  const primaryHex = KIT_PALETTE[primaryKey]?.hex ?? "#1d4ed8";
  const secondaryHex = KIT_PALETTE[secondaryKey]?.hex ?? "#ffffff";
  const textColor = pattern === "stripes" ? "#ffffff" : KIT_PALETTE[primaryKey]?.text ?? "#ffffff";
  const clipId = `kit-clip-${actor.id.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const shortsFill = primaryKey === "amarillo" ? "#111317" : "#ffffff";
  const skinFill = "#e5ae82";
  const hairFill = "#5b371e";

  const hash = actor.id.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const flipX = (hash % 2 === 0 ? 0.48 : -0.48) * scale;
  const scaleY = 0.48 * scale;
  const pose = hash % 3;

  if (!useSilhouette) {
    return (
      <g transform={`translate(${actor.x},${cy}) rotate(${rot}) scale(${scale})`}>
        <defs>
          <clipPath id={clipId}>
            <circle r="2.25" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect x="-2.5" y="-2.5" width="5" height="5" fill={primaryHex} />
          {pattern === "stripes" && (
            <>
              <rect x="-1.75" y="-2.5" width="0.85" height="5" fill={secondaryHex} />
              <rect x="-0.15" y="-2.5" width="0.85" height="5" fill={secondaryHex} />
              <rect x="1.45" y="-2.5" width="0.85" height="5" fill={secondaryHex} />
            </>
          )}
        </g>
        <circle
          r="2.25"
          fill="none"
          stroke={isSelected ? "#38bdf8" : "#ffffff"}
          strokeWidth={isSelected ? "0.65" : "0.35"}
        />
        {dorsal && (
          <text
            x="0"
            y="0.52"
            textAnchor="middle"
            fontSize={dorsal.length > 2 ? "1.35" : "1.65"}
            fontWeight="900"
            fill={textColor}
            stroke="#0f172a"
            strokeWidth="0.32"
            paintOrder="stroke"
          >
            {dorsal}
          </text>
        )}
      </g>
    );
  }

  const leftLeg =
    pose === 0
      ? "M-1.3,1.8 L-2.1,5.3 L-3.1,6.5"
      : pose === 1
        ? "M-1.3,1.8 L-2.7,4.9 L-1.9,6.6"
        : "M-1.2,1.8 L-1.0,5.5 L-2.1,6.7";
  const rightLeg =
    pose === 0
      ? "M1.3,1.8 L2.1,5.0 L3.4,6.2"
      : pose === 1
        ? "M1.3,1.8 L2.6,5.5 L3.7,6.4"
        : "M1.2,1.8 L2.5,4.7 L1.7,6.3";

  const shirtPath = "M-2.6,-3.5 L-1.1,-4.2 L1.1,-4.2 L2.6,-3.5 L3.4,-1.5 L2.1,-1.1 L2.0,0.4 L-2.0,0.4 L-2.1,-1.1 L-3.4,-1.5 Z";

  return (
    <g transform={`translate(${actor.x},${cy}) rotate(${rot}) scale(${flipX}, ${scaleY})`}>
      <defs>
        <clipPath id={clipId}>
          <path d={shirtPath} />
        </clipPath>
      </defs>
      {isSelected && (
        <ellipse cx="0" cy="6.8" rx="5.4" ry="2.0" fill="none" stroke="#e8f500" strokeWidth="1.2" strokeDasharray="2 1.4" />
      )}
      <path d={leftLeg} fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d={rightLeg} fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx={pose === 0 ? -3.2 : pose === 1 ? -1.8 : -2.2} cy="6.6" rx="1.3" ry="0.7" fill="#111317" />
      <ellipse cx={pose === 0 ? 3.5 : pose === 1 ? 3.8 : 1.7} cy="6.4" rx="1.3" ry="0.7" fill="#111317" />
      <path d="M-2.3,0.2 L2.3,0.2 L2.7,2.4 L0.4,2.4 L0,1.3 L-0.4,2.4 L-2.7,2.4 Z" fill={shortsFill} stroke="#111317" strokeWidth="0.35" />
      <path d={pose === 1 ? "M-2.5,-3.1 L-5.2,-1.7" : "M-2.5,-3.1 L-3.8,-0.5"} fill="none" stroke={skinFill} strokeWidth="1.25" strokeLinecap="round" />
      <path d={pose === 2 ? "M2.5,-3.1 L5.1,-2.2" : "M2.5,-3.1 L3.7,-0.7"} fill="none" stroke={skinFill} strokeWidth="1.25" strokeLinecap="round" />
      <g clipPath={`url(#${clipId})`}>
        <rect x="-3.6" y="-4.5" width="7.2" height="5.2" fill={primaryHex} />
        {pattern === "stripes" && (
          <>
            <rect x="-2.4" y="-4.5" width="1.15" height="5.2" fill={secondaryHex} />
            <rect x="-0.55" y="-4.5" width="1.15" height="5.2" fill={secondaryHex} />
            <rect x="1.3" y="-4.5" width="1.15" height="5.2" fill={secondaryHex} />
          </>
        )}
      </g>
      <path d={shirtPath} fill="none" stroke={isSelected ? "#38bdf8" : "#111317"} strokeWidth={isSelected ? "0.75" : "0.4"} strokeLinejoin="round" />
      {dorsal && (
        <text
          x="0"
          y="-0.65"
          textAnchor="middle"
          fontSize={dorsal.length > 2 ? "2.1" : "2.7"}
          fontWeight="900"
          fill={textColor}
          stroke="#0f172a"
          strokeWidth="0.45"
          paintOrder="stroke"
          transform={`scale(${flipX < 0 ? -1 : 1}, 1)`}
        >
          {dorsal}
        </text>
      )}
      <circle cx="0" cy="-5.7" r="1.7" fill={skinFill} stroke="#111317" strokeWidth="0.35" />
      <path d="M-1.7,-5.9 A1.7,1.7 0 0,1 1.7,-5.9 C1.0,-6.6 -0.8,-6.7 -1.7,-5.9 Z" fill={hairFill} />
    </g>
  );
}

function SectionCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#e3dec8] bg-[#f7f4e8] p-3.5 sm:p-4 space-y-2.5">
      <div>
        <h3 className="text-[11px] font-black uppercase tracking-widest text-[#4b6050]">{title}</h3>
        {subtitle && <p className="text-[11px] text-[#6c8070] mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

function StepperRow({ label, value, onChange, min = 0, max = 30 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#e3dec8] bg-[#f7f4e8] px-3.5 py-2.5">
      <span className="text-sm font-bold text-[#2a4630]">{label}</span>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} aria-label={`Restar en ${label}`} className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630] hover:bg-cream transition"><Minus className="w-4 h-4" aria-hidden /></button>
        <span className="min-w-[2.25rem] text-center text-sm font-black text-peel">{value}</span>
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} aria-label={`Sumar en ${label}`} className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630] hover:bg-cream transition"><Plus className="w-4 h-4" aria-hidden /></button>
      </div>
    </div>
  );
}

export function TaskEditor({
  task,
  presetTipo,
  presetSubTareaId,
  subTareas,
  subprinciples,
  platform,
  onClose,
}: {
  task: TaskCard | null;
  presetTipo?: string;
  presetSubTareaId?: string;
  subTareas: SubTareaNode[];
  subprinciples: LibraryData["subprinciples"];
  platform: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const router = useRouter();
  const [busy, startTransition] = useTransition();

  const initialTipo = resolveTipoId(
    presetTipo ?? task?.family ?? "activacion",
    task?.title ?? "",
    task?.objective ?? "",
  );

  const [title, setTitle] = useState(task?.title ?? "");
  const [objective, setObjective] = useState(task?.objective ?? "");
  const [workComments, setWorkComments] = useState(task?.workComments ?? "");
  const [phases, setPhases] = useState<string[]>(task?.phases?.length ? task.phases : ["OFFENSIVE"]);
  const [tipoId, setTipoId] = useState(initialTipo);
  const [subTareaId, setSubTareaId] = useState(presetSubTareaId ?? task?.subTareaId ?? "");

  const [spaceLengthM, setSpaceLengthM] = useState(task?.spaceLengthM ? String(task.spaceLengthM) : "");
  const [spaceWidthM, setSpaceWidthM] = useState(task?.spaceWidthM ? String(task.spaceWidthM) : "");
  const [spaceNote, setSpaceNote] = useState(task?.spaceNote ?? "");
  const [videoUrl, setVideoUrl] = useState(task?.videoUrl ?? "");

  const [teamAPlayers, setTeamAPlayers] = useState(task?.playersMin ?? 10);
  const [teamBPlayers, setTeamBPlayers] = useState(task?.playersMax ?? 10);
  const [jokers, setJokers] = useState<number | "libre">("libre");
  const [durationMin, setDurationMin] = useState(task?.durationMin ?? 20);
  const [repetitions, setRepetitions] = useState(task?.repetitions ?? "");

  const [intensity, setIntensity] = useState(task?.intensity ?? "MEDIUM");
  const [definicionTrabajo, setDefinicionTrabajo] = useState(task?.definicionTrabajo ?? "");
  const [etapasFormacion, setEtapasFormacion] = useState<string[]>(task?.etapasFormacion ?? []);

  const [provocationRules, setProvocationRules] = useState<string[]>(task?.rulesOfProvocation ?? []);
  const [provocationDraft, setProvocationDraft] = useState("");

  const [coachingPoints, setCoachingPoints] = useState<string[]>(task?.coachingPoints ?? []);
  const [coachingDraft, setCoachingDraft] = useState("");

  const initialEquipment = normalizeEquipment(task?.equipment ?? [])
    .map((t) => resolveBoardToolId(t))
    .filter((id): id is NonNullable<typeof id> => id !== null)
    .map((id) => BOARD_TOOLS[id].label);

  const [equipmentCounts, setEquipmentCounts] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const tool of initialEquipment) {
      const id = resolveBoardToolId(tool);
      map[tool] = id ? BOARD_TOOLS[id].defaultQty : 1;
    }
    return map;
  });
  const equipment = useMemo(
    () => Object.entries(equipmentCounts).filter(([, qty]) => qty > 0).map(([tool]) => tool),
    [equipmentCounts],
  );

  const [materials, setMaterials] = useState<string[]>(task?.materials ?? []);
  const [materialDraft, setMaterialDraft] = useState("");

  const fieldZoneOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ value: string; label: string }> = [];
    for (const z of FIELD_ZONE_VALUES) {
      const label = fieldZoneLabel(z);
      const key = label.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push({ value: z, label });
      }
    }
    for (const z of PDF_FIELD_ZONES) {
      const key = z.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push({ value: z, label: z });
      }
    }
    return list;
  }, []);

  const [fieldZone, setFieldZone] = useState(task?.fieldZoneLabel ?? FIELD_ZONE_VALUES[0] ?? "Todo el campo");
  const [diagramUrl, setDiagramUrl] = useState(task?.diagramUrl ?? "");
  const [fieldShape, setFieldShape] = useState<FieldShapeKind>("rect");
  const [usePlayerSilhouette, setUsePlayerSilhouette] = useState(true);
  const [arrowStyleDraft, setArrowStyleDraft] = useState<ArrowStyleKind>("solid");
  const [arrowStrokeDraft, setArrowStrokeDraft] = useState<number>(0.55);

  const [drawingOpen, setDrawingOpen] = useState(true);
  const [activeStep, setActiveStep] = useState<0 | 1>(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<DragTarget>(null);
  const [boardFrames, setBoardFrames] = useState<[BoardFrame, BoardFrame]>(() => {
    const initCounts: Record<string, number> = {};
    for (const tool of initialEquipment) {
      const id = resolveBoardToolId(tool);
      initCounts[tool] = id ? BOARD_TOOLS[id].defaultQty : 1;
    }
    const base = buildInitialBoardActors(initCounts, task?.playersMin ?? 10, task?.playersMax ?? 10, "libre");
    return [
      { step: 0, actors: base, shapes: [], arrows: [] },
      {
        step: 1,
        actors: base.map((a) =>
          a.kind === "herramienta"
            ? a
            : {
                ...a,
                x: Math.min(92, Math.max(8, a.x + (a.kind === "propio" ? 10 : 6))),
                y: Math.min(88, Math.max(14, a.y + (a.kind === "propio" ? -8 : 4))),
              },
        ),
        shapes: [],
        arrows: [],
      },
    ];
  });
  const boardSvgRef = useRef<SVGSVGElement | null>(null);

  const [animationData, setAnimationData] = useState(task?.animationData ?? null);
  const [spQuery, setSpQuery] = useState("");
  const [selectedRecipes, setSelectedRecipes] = useState<
    Array<{ subPrincipleId: string; relevance: number; usageNote?: string }>
  >(
    task?.recipes?.map((r) => ({
      subPrincipleId: r.subPrincipleId,
      relevance: r.relevance,
      usageNote: r.usageNote ?? "",
    })) ?? [],
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentTipoMeta = taskTipoMeta(tipoId) ?? TASK_TIPOS[0];
  const availableSubTareas = useMemo(() => subTareas.filter((s) => s.family === tipoId), [subTareas, tipoId]);

  const filteredSubprinciples = useMemo(() => {
    const q = spQuery.trim().toLowerCase();
    if (!q) return subprinciples.slice(0, 12);
    return subprinciples
      .filter((sp) => sp.name.toLowerCase().includes(q) || sp.phase.toLowerCase().includes(q))
      .slice(0, 12);
  }, [subprinciples, spQuery]);

  const compiledDrawingAnimation = useMemo(() => {
    const base = seleccionarAnimacion({
      id: task?.id ?? "draft",
      title: title || "Nueva tarea",
      objective: objective || "",
      family: tipoId,
      phases,
      equipment,
      fieldZoneLabel: fieldZone,
    } as TaskCard);

    const frames = boardFrames.map((frame, idx) => ({
      label: idx === 0 ? "Fase 1 · Disposición" : "Fase 2 · Evolución",
      zone: fieldZone,
      fieldShape,
      usePlayerSilhouette,
      dimensions: {
        lengthM: spaceLengthM ? Number(spaceLengthM) : null,
        widthM: spaceWidthM ? Number(spaceWidthM) : null,
      },
      players: { own: teamAPlayers, rival: teamBPlayers, jokers },
      actors: frame.actors,
      shapes: frame.shapes,
      arrows: frame.arrows.map((ar) => ({
        ...ar,
        strokeWidth: normalizeEditorStrokeWidth(ar.strokeWidth),
      })),
    }));

    return {
      ...base,
      source: "editor-drawing-v13",
      zoneLabel: fieldZone,
      fieldShape,
      usePlayerSilhouette,
      equipment,
      equipmentCounts,
      frames,
    };
  }, [
    task?.id, title, objective, tipoId, phases, equipment, equipmentCounts, fieldZone, fieldShape,
    usePlayerSilhouette, boardFrames, spaceLengthM, spaceWidthM, teamAPlayers, teamBPlayers, jokers,
  ]);

  useEffect(() => {
    setAnimationData(compiledDrawingAnimation);
  }, [compiledDrawingAnimation]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedId(null);
        setDragTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toSvgCoords = (clientX: number, clientY: number) => {
    const rect = boardSvgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 50, y: 31 };
    const x = Math.min(96, Math.max(4, ((clientX - rect.left) / rect.width) * 100));
    const yNorm = Math.min(96, Math.max(4, ((clientY - rect.top) / rect.height) * 100));
    return { x, y: (yNorm / 100) * 62 };
  };

  const toggleTool = (tool: string) => {
    const id = resolveBoardToolId(tool);
    const defaultQty = id ? BOARD_TOOLS[id].defaultQty : 1;
    setEquipmentCounts((prev) => {
      const next = { ...prev };
      if ((next[tool] ?? 0) > 0) delete next[tool];
      else next[tool] = defaultQty;
      return next;
    });
  };

  const changeToolQty = (tool: string, delta: number) => {
    const id = resolveBoardToolId(tool);
    const maxQty = id ? BOARD_TOOLS[id].maxQty : 30;
    setEquipmentCounts((prev) => {
      const current = prev[tool] ?? 0;
      const updated = Math.min(maxQty, Math.max(0, current + delta));
      const next = { ...prev };
      if (updated === 0) delete next[tool];
      else next[tool] = updated;
      return next;
    });
  };

  const incorporateSelectedToolsToBoard = () => {
    setDrawingOpen(true);
    setBoardFrames((prev) =>
      prev.map((frame, idx) => {
        const nonTools = frame.actors.filter((a) => a.kind !== "herramienta");
        const existingById = new Map(
          frame.actors.filter((a) => a.kind === "herramienta").map((a) => [a.id, a]),
        );
        const generated = buildToolActors(equipmentCounts, idx === 0 ? 0 : 2);
        const syncedTools = generated.map((item) => existingById.get(item.id) ?? item);
        return { ...frame, actors: [...nonTools, ...syncedTools] };
      }) as [BoardFrame, BoardFrame],
    );
    const summary = Object.entries(equipmentCounts)
      .filter(([, q]) => q > 0)
      .map(([t, q]) => `${q} ${t.toLowerCase()}`)
      .join(", ");
    toast({
      title: "Herramientas incorporadas al dibujo",
      description: summary || "Sin herramientas marcadas.",
      duration: 2000,
    });
  };

  const addShape = (kind: "circle" | "square" | "rect") => {
    const id = `shape-${kind}-${Date.now()}`;
    const newShape: BoardShape = {
      id,
      kind,
      x: 50,
      y: 50,
      w: kind === "rect" ? 24 : 15,
      h: kind === "rect" ? 14 : 15,
      stroke: "#e8f500",
      fillColor: "#facc15",
      fillOpacity: 0.24,
      noStroke: false,
      rotation: 0,
    };
    setBoardFrames((prev) => prev.map((f) => (f.step !== activeStep ? f : { ...f, shapes: [...f.shapes, newShape] })) as [BoardFrame, BoardFrame]);
    setSelectedId(id);
  };

  const updateSelectedShape = (
    patch: Partial<Pick<BoardShape, "fillColor" | "fillOpacity" | "noStroke" | "stroke">>,
  ) => {
    if (!selectedId) return;
    setBoardFrames((prev) =>
      prev.map((frame) => {
        if (frame.step !== activeStep) return frame;
        return {
          ...frame,
          shapes: frame.shapes.map((s) => (s.id === selectedId ? { ...s, ...patch } : s)),
        };
      }) as [BoardFrame, BoardFrame],
    );
  };

  const scaleSelectedShapeBy = (factor: number) => {
    if (!selectedId) return;
    setBoardFrames((prev) =>
      prev.map((frame) => {
        if (frame.step !== activeStep) return frame;
        return {
          ...frame,
          shapes: frame.shapes.map((s) => {
            if (s.id !== selectedId) return s;
            if (s.kind === "circle" || s.kind === "square") {
              const size = Math.min(54, Math.max(6, s.w * factor));
              return { ...s, w: size, h: size };
            }
            return {
              ...s,
              w: Math.min(72, Math.max(8, s.w * factor)),
              h: Math.min(56, Math.max(6, s.h * factor)),
            };
          }),
        };
      }) as [BoardFrame, BoardFrame],
    );
  };

  const setSelectedShapePresetSize = (factor: number) => {
    if (!selectedId) return;
    setBoardFrames((prev) =>
      prev.map((frame) => {
        if (frame.step !== activeStep) return frame;
        return {
          ...frame,
          shapes: frame.shapes.map((s) => {
            if (s.id !== selectedId) return s;
            const baseW = s.kind === "rect" ? 24 : 15;
            const baseH = s.kind === "rect" ? 14 : 15;
            if (s.kind === "circle" || s.kind === "square") {
              const size = Math.min(54, Math.max(6, baseW * factor));
              return { ...s, w: size, h: size };
            }
            return {
              ...s,
              w: Math.min(72, Math.max(8, baseW * factor)),
              h: Math.min(56, Math.max(6, baseH * factor)),
            };
          }),
        };
      }) as [BoardFrame, BoardFrame],
    );
  };

  const setSelectedActorScale = (nextScale: number) => {
    if (!selectedId) return;
    const clamped = Math.min(2.6, Math.max(0.18, Number(nextScale.toFixed(2))));
    setBoardFrames((prev) =>
      prev.map((frame) => {
        if (frame.step !== activeStep) return frame;
        return {
          ...frame,
          actors: frame.actors.map((a) => (a.id === selectedId ? { ...a, scale: clamped } : a)),
        };
      }) as [BoardFrame, BoardFrame],
    );
  };

  const addArrow = (style: ArrowStyleKind = arrowStyleDraft) => {
    const id = `arrow-${style}-${Date.now()}`;
    const newArrow: BoardArrow = {
      id,
      style,
      strokeWidth: arrowStrokeDraft,
      x1: 30,
      y1: 58,
      x2: 68,
      y2: 34,
    };
    setBoardFrames((prev) => prev.map((f) => (f.step !== activeStep ? f : { ...f, arrows: [...f.arrows, newArrow] })) as [BoardFrame, BoardFrame]);
    setSelectedId(id);
  };

  const setSelectedArrowStyle = (style: ArrowStyleKind) => {
    setArrowStyleDraft(style);
    if (!selectedId) return;
    setBoardFrames((prev) =>
      prev.map((f) =>
        f.step !== activeStep
          ? f
          : { ...f, arrows: f.arrows.map((ar) => (ar.id === selectedId ? { ...ar, style } : ar)) },
      ) as [BoardFrame, BoardFrame],
    );
  };

  const setSelectedArrowStroke = (width: number) => {
    const normalized = normalizeEditorStrokeWidth(width);
    setArrowStrokeDraft(normalized);
    if (!selectedId) return;
    setBoardFrames((prev) =>
      prev.map((f) =>
        f.step !== activeStep
          ? f
          : {
              ...f,
              arrows: f.arrows.map((ar) =>
                ar.id === selectedId ? { ...ar, strokeWidth: normalized } : ar,
              ),
            },
      ) as [BoardFrame, BoardFrame],
    );
  };

  const addColoredPlayer = (color: JerseyColor) => {
    const id = `player-${color}-${Date.now()}`;
    const nextNum = String(boardFrames[activeStep].actors.filter((a) => a.kind !== "herramienta").length + 1);
    const actor: BoardActor = {
      id,
      kind: color === "rojo" ? "rival" : color === "amarillo" ? "comodin" : "propio",
      color,
      secondaryColor: color === "blanco" ? "negro" : "blanco",
      pattern: "solid",
      jerseyNumber: nextNum,
      label: nextNum,
      x: 50,
      y: 50,
      scale: 1,
      rotation: 0,
    };
    setBoardFrames((prev) => prev.map((f) => (f.step !== activeStep ? f : { ...f, actors: [...f.actors, actor] })) as [BoardFrame, BoardFrame]);
    setSelectedId(id);
  };

  const updateSelectedActorKit = (
    patch: Partial<Pick<BoardActor, "color" | "secondaryColor" | "pattern" | "jerseyNumber">>,
    applyToKind = false,
  ) => {
    if (!selectedId) return;
    const targetKind = boardFrames[activeStep].actors.find((a) => a.id === selectedId)?.kind;
    setBoardFrames((prev) =>
      prev.map((frame) => {
        if (frame.step !== activeStep) return frame;
        return {
          ...frame,
          actors: frame.actors.map((a) => {
            const match = applyToKind ? a.kind === targetKind : a.id === selectedId;
            if (!match || a.kind === "herramienta") return a;
            const nextNumber =
              patch.jerseyNumber !== undefined && a.id === selectedId
                ? patch.jerseyNumber
                : a.jerseyNumber;
            return {
              ...a,
              ...patch,
              jerseyNumber: nextNumber,
              label: nextNumber || a.label,
            };
          }),
        };
      }) as [BoardFrame, BoardFrame],
    );
  };

  const deleteSelectedElement = () => {
    if (!selectedId) return;
    setBoardFrames((prev) =>
      prev.map((f) =>
        f.step !== activeStep
          ? f
          : {
              ...f,
              actors: f.actors.filter((a) => a.id !== selectedId),
              shapes: f.shapes.filter((s) => s.id !== selectedId),
              arrows: f.arrows.filter((ar) => ar.id !== selectedId),
            },
      ) as [BoardFrame, BoardFrame],
    );
    setSelectedId(null);
  };

  const syncPlayersToBoard = () => {
    const fresh = buildInitialBoardActors(equipmentCounts, teamAPlayers, teamBPlayers, jokers);
    setBoardFrames((prev) => [
      { step: 0, actors: fresh, shapes: prev[0].shapes, arrows: prev[0].arrows },
      {
        step: 1,
        actors: fresh.map((a) =>
          a.kind === "herramienta"
            ? a
            : { ...a, x: Math.min(92, Math.max(8, a.x + (a.kind === "propio" ? 10 : 6))), y: Math.min(88, Math.max(14, a.y + (a.kind === "propio" ? -8 : 4))) },
        ),
        shapes: prev[1].shapes,
        arrows: prev[1].arrows,
      },
    ]);
  };

  const handlePointerMoveBoard = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTarget || !boardSvgRef.current) return;
    const { x: svgX, y: svgY } = toSvgCoords(e.clientX, e.clientY);
    const pctX = Math.min(95, Math.max(5, svgX));
    const pctY = Math.min(94, Math.max(6, (svgY / 62) * 100));

    setBoardFrames((prev) =>
      prev.map((frame) => {
        if (frame.step !== activeStep) return frame;

        if (dragTarget.type === "actor") {
          return { ...frame, actors: frame.actors.map((a) => (a.id === dragTarget.id ? { ...a, x: pctX, y: pctY } : a)) };
        }
        if (dragTarget.type === "actor-scale") {
          const delta = (svgX - dragTarget.startX + (dragTarget.startY - svgY)) * 0.06;
          const nextScale = Math.min(2.6, Math.max(0.18, dragTarget.baseScale + delta));
          return { ...frame, actors: frame.actors.map((a) => (a.id === dragTarget.id ? { ...a, scale: nextScale } : a)) };
        }
        if (dragTarget.type === "actor-rotate") {
          return {
            ...frame,
            actors: frame.actors.map((a) => {
              if (a.id !== dragTarget.id) return a;
              const cy = (a.y / 100) * 62;
              const deg = (Math.atan2(svgY - cy, svgX - a.x) * 180) / Math.PI + 90;
              return { ...a, rotation: Math.round(deg) };
            }),
          };
        }

        if (dragTarget.type === "shape") {
          return { ...frame, shapes: frame.shapes.map((s) => (s.id === dragTarget.id ? { ...s, x: pctX, y: pctY } : s)) };
        }
        if (dragTarget.type === "shape-scale") {
          const dx = Math.max(6, Math.abs(svgX - dragTarget.startX) * 2);
          const dyNorm = Math.max(5, ((Math.abs(svgY - dragTarget.startY) * 2) / 62) * 100);
          return {
            ...frame,
            shapes: frame.shapes.map((s) => {
              if (s.id !== dragTarget.id) return s;
              if (s.kind === "circle") {
                const radius = Math.min(27, Math.max(3, Math.hypot(svgX - dragTarget.startX, svgY - dragTarget.startY)));
                const size = radius * 2;
                return { ...s, w: size, h: size };
              }
              if (s.kind === "square") {
                const size = Math.min(54, Math.max(6, Math.max(dx, dyNorm)));
                return { ...s, w: size, h: size };
              }
              return { ...s, w: Math.min(72, Math.max(8, dx)), h: Math.min(56, Math.max(6, dyNorm)) };
            }),
          };
        }
        if (dragTarget.type === "shape-rotate") {
          return {
            ...frame,
            shapes: frame.shapes.map((s) => {
              if (s.id !== dragTarget.id) return s;
              const cy = (s.y / 100) * 62;
              const deg = (Math.atan2(svgY - cy, svgX - s.x) * 180) / Math.PI + 90;
              return { ...s, rotation: Math.round(deg) };
            }),
          };
        }

        if (dragTarget.type === "arrow-move") {
          const dxPct = pctX - dragTarget.lastX;
          const dyPct = pctY - dragTarget.lastY;
          dragTarget.lastX = pctX;
          dragTarget.lastY = pctY;
          return {
            ...frame,
            arrows: frame.arrows.map((ar) =>
              ar.id === dragTarget.id
                ? {
                    ...ar,
                    x1: Math.min(96, Math.max(4, ar.x1 + dxPct)),
                    y1: Math.min(96, Math.max(4, ar.y1 + dyPct)),
                    x2: Math.min(96, Math.max(4, ar.x2 + dxPct)),
                    y2: Math.min(96, Math.max(4, ar.y2 + dyPct)),
                  }
                : ar,
            ),
          };
        }
        if (dragTarget.type === "arrow-start") {
          return { ...frame, arrows: frame.arrows.map((ar) => (ar.id === dragTarget.id ? { ...ar, x1: pctX, y1: pctY } : ar)) };
        }
        if (dragTarget.type === "arrow-end") {
          return { ...frame, arrows: frame.arrows.map((ar) => (ar.id === dragTarget.id ? { ...ar, x2: pctX, y2: pctY } : ar)) };
        }
        if (dragTarget.type === "arrow-rotate") {
          const angle = Math.atan2(svgY - dragTarget.cy, svgX - dragTarget.cx);
          const dx = Math.cos(angle) * dragTarget.halfLen;
          const dyPct = ((Math.sin(angle) * dragTarget.halfLen) / 62) * 100;
          const cxPct = (dragTarget.cx / 100) * 100;
          const cyPct = (dragTarget.cy / 62) * 100;
          return {
            ...frame,
            arrows: frame.arrows.map((ar) =>
              ar.id === dragTarget.id
                ? {
                    ...ar,
                    x1: Math.min(96, Math.max(4, cxPct - dx)),
                    y1: Math.min(96, Math.max(4, cyPct - dyPct)),
                    x2: Math.min(96, Math.max(4, cxPct + dx)),
                    y2: Math.min(96, Math.max(4, cyPct + dyPct)),
                  }
                : ar,
            ),
          };
        }
        return frame;
      }) as [BoardFrame, BoardFrame],
    );
  };

  const handleWheelBoard = (e: React.WheelEvent<SVGSVGElement>) => {
    if (!selectedId) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.88;
    setBoardFrames((prev) =>
      prev.map((frame) => {
        if (frame.step !== activeStep) return frame;
        return {
          ...frame,
          actors: frame.actors.map((a) =>
            a.id === selectedId ? { ...a, scale: Math.min(2.6, Math.max(0.18, (a.scale ?? 1) * factor)) } : a,
          ),
          shapes: frame.shapes.map((s) => {
            if (s.id !== selectedId) return s;
            if (s.kind === "circle" || s.kind === "square") {
              const size = Math.min(54, Math.max(6, s.w * factor));
              return { ...s, w: size, h: size };
            }
            return {
              ...s,
              w: Math.min(72, Math.max(8, s.w * factor)),
              h: Math.min(56, Math.max(6, s.h * factor)),
            };
          }),
          arrows: frame.arrows.map((ar) => {
            if (ar.id !== selectedId) return ar;
            const y1 = (ar.y1 / 100) * 62;
            const y2 = (ar.y2 / 100) * 62;
            const cx = (ar.x1 + ar.x2) / 2;
            const cy = (y1 + y2) / 2;
            const dx = ((ar.x2 - ar.x1) / 2) * factor;
            const dy = ((y2 - y1) / 2) * factor;
            return {
              ...ar,
              x1: Math.min(96, Math.max(4, cx - dx)),
              y1: Math.min(96, Math.max(4, ((cy - dy) / 62) * 100)),
              x2: Math.min(96, Math.max(4, cx + dx)),
              y2: Math.min(96, Math.max(4, ((cy + dy) / 62) * 100)),
            };
          }),
        };
      }) as [BoardFrame, BoardFrame],
    );
  };

  const toggleInList = (list: string[], value: string) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
  const addProvocation = () => { if (!provocationDraft.trim()) return; setProvocationRules((p) => [...p, provocationDraft.trim()]); setProvocationDraft(""); };
  const addCoaching = () => { if (!coachingDraft.trim()) return; setCoachingPoints((p) => [...p, coachingDraft.trim()]); setCoachingDraft(""); };
  const addMaterial = () => { if (!materialDraft.trim()) return; setMaterials((p) => [...p, materialDraft.trim()]); setMaterialDraft(""); };
  const toggleRecipe = (subPrincipleId: string) =>
    setSelectedRecipes((prev) =>
      prev.some((r) => r.subPrincipleId === subPrincipleId)
        ? prev.filter((r) => r.subPrincipleId !== subPrincipleId)
        : [...prev, { subPrincipleId, relevance: 2, usageNote: "" }],
    );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!title.trim()) {
      setErrorMsg("Indica el título de la tarea.");
      return;
    }
    const payload = {
      id: task?.id,
      title: title.trim(),
      objective: objective.trim(),
      workComments: workComments.trim(),
      phases,
      family: tipoId,
      subTareaId: subTareaId || null,
      spaceLengthM: spaceLengthM ? Number(spaceLengthM) : null,
      spaceWidthM: spaceWidthM ? Number(spaceWidthM) : null,
      spaceNote: spaceNote.trim() || null,
      videoUrl: videoUrl.trim() || null,
      playersMin: teamAPlayers,
      playersMax: teamBPlayers,
      durationMin,
      repetitions: repetitions.trim() || null,
      intensity,
      definicionTrabajo: definicionTrabajo.trim(),
      etapasFormacion,
      rulesOfProvocation: provocationRules,
      coachingPoints,
      equipment,
      materials,
      fieldZoneLabel: fieldZone,
      diagramUrl: diagramUrl.trim() || null,
      animationData: compiledDrawingAnimation,
      recipes: selectedRecipes,
      scope: platform ? "cathedral" : "club",
    };
    startTransition(async () => {
      const res = await saveTask(payload as never);
      if (res.ok) {
        toast({ title: task ? "Tarea actualizada" : "Tarea creada", description: title.trim(), duration: 2200 });
        router.refresh();
        onClose();
      } else {
        setErrorMsg(res.error ?? "No se pudo guardar la tarea.");
      }
    });
  }

  const currentFrame = boardFrames[activeStep];
  const selectedActor = currentFrame.actors.find((a) => a.id === selectedId) ?? null;
  const selectedPlayerActor = selectedActor && selectedActor.kind !== "herramienta" ? selectedActor : null;
  const selectedShape = currentFrame.shapes.find((s) => s.id === selectedId) ?? null;
  const selectedArrow = currentFrame.arrows.find((ar) => ar.id === selectedId) ?? null;
  const activeArrowStroke = normalizeEditorStrokeWidth(selectedArrow?.strokeWidth ?? arrowStrokeDraft);
  const markerScale = Math.max(0.65, Math.min(1.25, activeArrowStroke / 0.55));

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        className="bg-[#fcfaf3] border-[#e3dec8] rounded-t-3xl max-h-[95vh] overflow-y-auto px-4 sm:px-6 pb-10 pt-4"
      >
        <SheetHeader className="text-left pb-3 border-b border-[#e3dec8]">
          <SheetTitle className="text-xl font-black uppercase tracking-tight text-peel">
            {task ? "Editar tarea" : "Nueva tarea"}
          </SheetTitle>
          <SheetDescription className="text-xs text-[#6c8070]">
            Identidad, clasificación oficial, espacio, carga, dibujo con herramientas y recetas.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 max-w-4xl mx-auto">
          <SectionCard title="Identidad de la tarea">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4b6050]">Título</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="ej. «Salida de balón 4+3 bajo presión media»"
                className="w-full rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2.5 text-sm font-semibold text-peel focus:outline-none focus:border-brand-600"
              />
            </label>
          </SectionCard>

          <SectionCard title="Sección de trabajo">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4b6050]">Objetivo de la tarea</span>
              <textarea
                rows={2}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="Objetivo principal de la tarea en lenguaje de míster..."
                className="w-full rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2.5 text-sm text-peel focus:outline-none focus:border-brand-600"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4b6050]">Momento de juego</span>
              <textarea
                rows={2}
                value={workComments}
                onChange={(e) => setWorkComments(e.target.value)}
                placeholder="Notas, matices o variaciones editables de la tarea..."
                className="w-full rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2.5 text-sm text-peel focus:outline-none focus:border-brand-600"
              />
            </label>
            <div className="pt-1">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070] mb-1.5">
                Fases del juego que trabaja
              </p>
              <div className="flex flex-wrap gap-1.5">
                {GAME_PHASES.map((gp) => {
                  const active = phases.includes(gp.id);
                  return (
                    <button
                      key={gp.id}
                      type="button"
                      onClick={() => setPhases((prev) => toggleInList(prev, gp.id))}
                      className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-[#dcd6be] bg-white text-[#3d5844] hover:bg-cream"
                      }`}
                    >
                      {gp.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Clasificación principal obligatoria (9 tipos de tarea · sub-tareas dentro de cada tipo · sin «sin clasificar»)"
            subtitle={`Clasificada como: ${currentTipoMeta.name} — ${currentTipoMeta.hint}`}
          >
            <div className="flex flex-wrap gap-1.5">
              {TASK_TIPOS.map((tipo) => {
                const active = tipo.id === tipoId;
                return (
                  <button
                    key={tipo.id}
                    type="button"
                    onClick={() => {
                      setTipoId(tipo.id);
                      setSubTareaId("");
                    }}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                      active
                        ? "border-brand-700 bg-brand-600 text-white shadow-sm"
                        : "border-[#dcd6be] bg-white text-[#2a4630] hover:bg-cream"
                    }`}
                  >
                    <span aria-hidden>{tipo.emoji}</span>
                    <span>{tipo.name}</span>
                  </button>
                );
              })}
            </div>

            <label className="block space-y-1 pt-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">
                Sub-tarea dentro del tipo (opcional)
              </span>
              <select
                value={subTareaId}
                onChange={(e) => setSubTareaId(e.target.value)}
                className="w-full rounded-xl border border-[#e3dec8] bg-white px-3 py-2.5 text-sm font-semibold text-peel focus:outline-none focus:border-brand-600"
              >
                <option value="">— Sin sub-tarea —</option>
                {availableSubTareas.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </label>
          </SectionCard>

          <SectionCard title="Espacio">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block rounded-xl border border-[#e3dec8] bg-white px-3 py-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">Largo (m)</span>
                <input
                  type="number"
                  min={0}
                  value={spaceLengthM}
                  onChange={(e) => setSpaceLengthM(e.target.value)}
                  placeholder="—"
                  className="mt-1 w-full text-sm font-bold text-peel focus:outline-none"
                />
              </label>
              <label className="block rounded-xl border border-[#e3dec8] bg-white px-3 py-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">Ancho (m)</span>
                <input
                  type="number"
                  min={0}
                  value={spaceWidthM}
                  onChange={(e) => setSpaceWidthM(e.target.value)}
                  placeholder="—"
                  className="mt-1 w-full text-sm font-bold text-peel focus:outline-none"
                />
              </label>
            </div>
            <input
              value={spaceNote}
              onChange={(e) => setSpaceNote(e.target.value)}
              placeholder="Nota del espacio — ej. «con dos zonas laterales libres»"
              className="w-full rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2.5 text-sm text-peel focus:outline-none focus:border-brand-600"
            />
          </SectionCard>

          <SectionCard
            title="Vídeo real de la tarea"
            subtitle="Grábala en los metros y la zona marcados arriba: así el vídeo y la ficha cuentan lo mismo."
          >
            <input
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://... enlace del vídeo grabado en esta zona"
              className="w-full rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2.5 text-sm text-peel focus:outline-none focus:border-brand-600"
            />
          </SectionCard>

          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-[#e3dec8] bg-[#f7f4e8] px-3.5 py-2.5">
              <span className="text-sm font-bold text-[#2a4630]">Número de jugadores</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setTeamAPlayers((v) => Math.max(1, v - 1))} className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center">
                  <Minus className="w-4 h-4" aria-hidden />
                </button>
                <span className="min-w-[2rem] text-center text-sm font-black">{teamAPlayers}</span>
                <button type="button" onClick={() => setTeamAPlayers((v) => Math.min(22, v + 1))} className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center">
                  <Plus className="w-4 h-4" aria-hidden />
                </button>
                <span className="text-xs font-black text-[#6c8070] px-1">VS</span>
                <button type="button" onClick={() => setTeamBPlayers((v) => Math.max(1, v - 1))} className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center">
                  <Minus className="w-4 h-4" aria-hidden />
                </button>
                <span className="min-w-[2rem] text-center text-sm font-black">{teamBPlayers}</span>
                <button type="button" onClick={() => setTeamBPlayers((v) => Math.min(22, v + 1))} className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center">
                  <Plus className="w-4 h-4" aria-hidden />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#e3dec8] bg-[#f7f4e8] px-3.5 py-2.5">
              <span className="text-sm font-bold text-[#2a4630]">Número de comodines</span>
              <button
                type="button"
                onClick={() => setJokers((prev) => (prev === "libre" ? 1 : prev >= 6 ? "libre" : prev + 1))}
                className="rounded-xl border border-[#d6d0b8] bg-white px-3.5 py-1.5 text-xs font-black text-[#2a4630]"
              >
                {jokers === "libre" ? "libre" : `${jokers} comodines`}
              </button>
            </div>

            <StepperRow label="Duración de la tarea (min)" value={durationMin} onChange={setDurationMin} min={5} max={120} />

            <div className="rounded-2xl border border-[#e3dec8] bg-[#f7f4e8] px-3.5 py-2.5">
              <input
                value={repetitions}
                onChange={(e) => setRepetitions(e.target.value)}
                placeholder="Repeticiones — ej. «3 series x 6′»"
                className="w-full bg-transparent text-sm text-peel focus:outline-none"
              />
            </div>
          </div>

          <SectionCard title="Intensidad de la tarea">
            <div className="grid grid-cols-3 gap-2">
              {INTENSITY_OPTIONS.map((opt) => {
                const active = intensity === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setIntensity(opt.id)}
                    className={`rounded-2xl border py-2.5 px-3 text-xs font-black inline-flex items-center justify-center gap-2 transition ${
                      active ? opt.active : "border-[#e3dec8] bg-white text-[#4b6050]"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${opt.dot}`} aria-hidden />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard title="Definición del trabajo">
            <textarea
              rows={3}
              value={definicionTrabajo}
              onChange={(e) => setDefinicionTrabajo(e.target.value)}
              placeholder="Qué es este trabajo — ej. «Rondo 6v2 que obliga a la salida de balón en triple cambio de orientación»..."
              className="w-full rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2.5 text-sm text-peel focus:outline-none focus:border-brand-600"
            />
          </SectionCard>

          <SectionCard title="Etapa — Proceso de formación">
            <div className="flex flex-wrap gap-1.5">
              {FORMATION_STAGES.map((stage) => {
                const active = etapasFormacion.includes(stage);
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => setEtapasFormacion((prev) => toggleInList(prev, stage))}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      active ? "border-brand-600 bg-brand-600 text-white" : "border-[#dcd6be] bg-white text-[#3d5844] hover:bg-cream"
                    }`}
                  >
                    {stage}
                  </button>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard title="Reglas de provocación">
            <div className="flex gap-2">
              <input
                value={provocationDraft}
                onChange={(e) => setProvocationDraft(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addProvocation())}
                placeholder="ej. «robo en 5s = gol vale doble»"
                className="flex-1 rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2 text-sm text-peel focus:outline-none focus:border-brand-600"
              />
              <button type="button" onClick={addProvocation} aria-label="Añadir regla de provocación" className="h-10 w-10 rounded-xl border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630]">
                <Plus className="w-4 h-4" aria-hidden />
              </button>
            </div>
            {provocationRules.length > 0 && (
              <ul className="space-y-1 pt-1">
                {provocationRules.map((item, idx) => (
                  <li key={`${item}-${idx}`} className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#e3dec8] px-3 py-1.5 text-xs font-semibold text-peel">
                    <span>{item}</span>
                    <button type="button" onClick={() => setProvocationRules((prev) => prev.filter((_, i) => i !== idx))}>
                      <X className="w-3.5 h-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Evaluación del entrenador">
            <div className="flex gap-2">
              <input
                value={coachingDraft}
                onChange={(e) => setCoachingDraft(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addCoaching())}
                placeholder="ej. «ángulos de pase superiores a 45°»"
                className="flex-1 rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2 text-sm text-peel focus:outline-none focus:border-brand-600"
              />
              <button type="button" onClick={addCoaching} aria-label="Añadir clave de evaluación" className="h-10 w-10 rounded-xl border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630]">
                <Plus className="w-4 h-4" aria-hidden />
              </button>
            </div>
            {coachingPoints.length > 0 && (
              <ul className="space-y-1 pt-1">
                {coachingPoints.map((item, idx) => (
                  <li key={`${item}-${idx}`} className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#e3dec8] px-3 py-1.5 text-xs font-semibold text-peel">
                    <span>{item}</span>
                    <button type="button" onClick={() => setCoachingPoints((prev) => prev.filter((_, i) => i !== idx))}>
                      <X className="w-3.5 h-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            title="Herramientas del entrenamiento"
            subtitle="Marca las herramientas con su dibujo 2D, ajusta la cantidad con - / + y pulsa «Incorporar herramientas al dibujo»."
          >
            <div className="flex flex-wrap gap-2">
              {TRAINING_TOOLS.map((tool) => {
                const qty = equipmentCounts[tool] ?? 0;
                const active = qty > 0;
                if (!active) {
                  return (
                    <button
                      key={tool}
                      type="button"
                      onClick={() => toggleTool(tool)}
                      className="rounded-xl border border-[#dcd6be] bg-white px-2.5 py-1.5 text-xs font-bold text-[#3d5844] hover:bg-cream inline-flex items-center gap-2 transition"
                    >
                      <ToolPreviewIcon tool={tool} size={24} />
                      <span>{tool}</span>
                      <Plus className="w-3 h-3 opacity-70" aria-hidden />
                    </button>
                  );
                }

                return (
                  <div
                    key={tool}
                    className="rounded-xl border border-brand-600 bg-brand-600 text-white px-2.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <button type="button" onClick={() => toggleTool(tool)} aria-label={`Quitar ${tool}`} className="hover:opacity-80">
                      <Trash2 className="w-3 h-3" aria-hidden />
                    </button>
                    <ToolPreviewIcon tool={tool} size={22} />
                    <span>{tool}</span>
                    <button type="button" onClick={() => changeToolQty(tool, -1)} aria-label={`Restar ${tool}`} className="h-5 w-5 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center">
                      <Minus className="w-3 h-3" aria-hidden />
                    </button>
                    <span className="min-w-[1.25rem] text-center font-black">{qty}</span>
                    <button type="button" onClick={() => changeToolQty(tool, 1)} aria-label={`Sumar ${tool}`} className="h-5 w-5 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center">
                      <Plus className="w-3 h-3" aria-hidden />
                    </button>
                  </div>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard
            title="Herramienta de dibujo · base de la animación"
            subtitle="Pincha un jugador, ficha, figura o flecha para editarlo. Pincha fuera o pulsa Esc para ocultar tiradores."
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={incorporateSelectedToolsToBoard}
                className="rounded-xl bg-brand-600 px-3 py-2 text-xs font-black text-white hover:bg-brand inline-flex items-center gap-1.5"
              >
                <Move className="w-3.5 h-3.5" aria-hidden />
                Incorporar herramientas al dibujo
              </button>
              <button
                type="button"
                onClick={syncPlayersToBoard}
                className="rounded-xl border border-[#d6d0b8] bg-white px-2.5 py-2 text-xs font-bold text-[#2a4630] inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden />
                Sincronizar jugadores
              </button>
              <button
                type="button"
                onClick={() => setUsePlayerSilhouette((v) => !v)}
                className="rounded-xl border border-[#d6d0b8] bg-white px-2.5 py-2 text-xs font-bold text-[#2a4630] inline-flex items-center gap-1"
              >
                <UserRound className="w-3.5 h-3.5" aria-hidden />
                {usePlayerSilhouette ? "Estilo: Silueta PPTX" : "Estilo: Ficha"}
              </button>

              <div className="flex items-center gap-1 rounded-xl border border-[#d6d0b8] bg-white p-0.5">
                {(
                  [
                    { id: "rect", label: "Rectángulo" },
                    { id: "square", label: "Cuadrado" },
                    { id: "circle", label: "Círculo" },
                    { id: "pitch", label: "Campo" },
                  ] as Array<{ id: FieldShapeKind; label: string }>
                ).map((shapeOpt) => (
                  <button
                    key={shapeOpt.id}
                    type="button"
                    onClick={() => setFieldShape(shapeOpt.id)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                      fieldShape === shapeOpt.id ? "bg-[#2a4630] text-white" : "text-[#3d5844]"
                    }`}
                  >
                    {shapeOpt.label}
                  </button>
                ))}
              </div>

              {(["azul", "rojo", "amarillo", "negro", "blanco", "verde"] as JerseyColor[]).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => addColoredPlayer(col)}
                  className="rounded-xl border border-[#d6d0b8] bg-white px-2.5 py-2 text-xs font-bold text-[#2a4630] inline-flex items-center gap-1.5"
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full border border-slate-500 ${KIT_PALETTE[col].swatch}`}
                  />
                  {KIT_PALETTE[col].label}
                </button>
              ))}

              <button type="button" onClick={() => addShape("circle")} className="rounded-xl border border-[#d6d0b8] bg-white px-2.5 py-2 text-xs font-bold text-[#2a4630] inline-flex items-center gap-1">
                <Circle className="w-3.5 h-3.5" aria-hidden />
                Círculo
              </button>
              <button type="button" onClick={() => addShape("square")} className="rounded-xl border border-[#d6d0b8] bg-white px-2.5 py-2 text-xs font-bold text-[#2a4630] inline-flex items-center gap-1">
                <Square className="w-3.5 h-3.5" aria-hidden />
                Cuadrado
              </button>
              <button type="button" onClick={() => addShape("rect")} className="rounded-xl border border-[#d6d0b8] bg-white px-2.5 py-2 text-xs font-bold text-[#2a4630] inline-flex items-center gap-1">
                <RectangleHorizontal className="w-3.5 h-3.5" aria-hidden />
                Rectángulo
              </button>

              {selectedShape && (
                <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#d6d0b8] bg-white p-1">
                  <button
                    type="button"
                    onClick={() => scaleSelectedShapeBy(0.85)}
                    aria-label="Empequeñecer figura"
                    className="h-6 w-6 rounded-md border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630] hover:bg-cream"
                  >
                    <Minus className="w-3 h-3" aria-hidden />
                  </button>
                  {SHAPE_SIZE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedShapePresetSize(preset.factor)}
                      className="rounded-md px-1.5 py-1 text-[10px] font-bold text-[#3d5844] hover:bg-cream"
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => scaleSelectedShapeBy(1.18)}
                    aria-label="Agrandar figura"
                    className="h-6 w-6 rounded-md border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630] hover:bg-cream"
                  >
                    <Plus className="w-3 h-3" aria-hidden />
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#d6d0b8] bg-white p-1">
                {ARROW_STYLE_OPTIONS.map((opt) => {
                  const active = (selectedArrow?.style ?? arrowStyleDraft) === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedArrowStyle(opt.id)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                        active ? "bg-[#2a4630] text-white" : "text-[#3d5844] hover:bg-cream"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                <div className="flex items-center gap-0.5 pl-1 border-l border-[#e3dec8]">
                  <button
                    type="button"
                    onClick={() => setSelectedArrowStroke(activeArrowStroke - 0.14)}
                    aria-label="Reducir grosor de flecha o línea"
                    className="h-6 w-6 rounded-md border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630] hover:bg-cream"
                  >
                    <Minus className="w-3 h-3" aria-hidden />
                  </button>
                  {ARROW_STROKE_PRESETS.map((w) => {
                    const active = Math.abs(activeArrowStroke - w) < 0.08;
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setSelectedArrowStroke(w)}
                        title={`Grosor ${STROKE_LABELS[w] ?? w}`}
                        className={`rounded-md px-1.5 py-1 text-[10px] font-bold ${
                          active ? "bg-brand-600 text-white" : "text-[#3d5844] hover:bg-cream"
                        }`}
                      >
                        {STROKE_LABELS[w] ?? w.toFixed(2)}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setSelectedArrowStroke(activeArrowStroke + 0.18)}
                    aria-label="Aumentar grosor de flecha o línea"
                    className="h-6 w-6 rounded-md border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630] hover:bg-cream"
                  >
                    <Plus className="w-3 h-3" aria-hidden />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => addArrow(arrowStyleDraft)}
                  className="rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-black text-white inline-flex items-center gap-1"
                >
                  <MoveRight className="w-3.5 h-3.5" aria-hidden />
                  Añadir flecha
                </button>
              </div>

              {selectedId && (
                <button type="button" onClick={deleteSelectedElement} className="rounded-xl border border-rose-300 bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-700 inline-flex items-center gap-1">
                  <Trash2 className="w-3.5 h-3.5" aria-hidden />
                  Quitar selección
                </button>
              )}

              <div className="ml-auto flex items-center gap-1 rounded-xl bg-white border border-[#e3dec8] p-0.5">
                <button type="button" onClick={() => setActiveStep(0)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${activeStep === 0 ? "bg-brand-600 text-white" : "text-[#3d5844]"}`}>
                  Fase 1
                </button>
                <button type="button" onClick={() => setActiveStep(1)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${activeStep === 1 ? "bg-brand-600 text-white" : "text-[#3d5844]"}`}>
                  Fase 2
                </button>
              </div>
              <button type="button" onClick={() => setDrawingOpen((v) => !v)} className="rounded-xl border border-[#d6d0b8] bg-white px-2.5 py-2 text-xs font-bold text-[#2a4630]">
                {drawingOpen ? "Ocultar lienzo" : "Mostrar lienzo"}
              </button>
            </div>

            {selectedPlayerActor && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#d6d0b8] bg-white px-3 py-2 text-xs font-bold text-[#2a4630]">
                <span>Equipación ({selectedPlayerActor.kind}):</span>

                <div className="inline-flex rounded-lg border border-[#d6d0b8] overflow-hidden">
                  {(
                    [
                      { id: "solid", label: "Completo" },
                      { id: "stripes", label: "A rayas" },
                    ] as Array<{ id: KitPattern; label: string }>
                  ).map((pat) => (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => updateSelectedActorKit({ pattern: pat.id })}
                      className={`px-2.5 py-1 text-[11px] font-bold ${
                        (selectedPlayerActor.pattern ?? "solid") === pat.id
                          ? "bg-[#2a4630] text-white"
                          : "bg-white text-[#3d5844] hover:bg-cream"
                      }`}
                    >
                      {pat.label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1">
                  <span className="text-[11px] text-[#6c8070]">Color:</span>
                  {(["azul", "rojo", "amarillo", "negro", "blanco", "verde"] as JerseyColor[]).map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => updateSelectedActorKit({ color: col })}
                      title={`Color ${KIT_PALETTE[col].label}`}
                      className={`h-5 w-5 rounded-full border ${KIT_PALETTE[col].swatch} ${
                        (selectedPlayerActor.color ?? "azul") === col
                          ? "ring-2 ring-sky-400 border-slate-900"
                          : "border-slate-500"
                      }`}
                    />
                  ))}
                </div>

                {(selectedPlayerActor.pattern ?? "solid") === "stripes" && (
                  <div className="inline-flex items-center gap-1">
                    <span className="text-[11px] text-[#6c8070]">Raya:</span>
                    {(["azul", "rojo", "amarillo", "negro", "blanco", "verde"] as JerseyColor[]).map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => updateSelectedActorKit({ secondaryColor: col })}
                        title={`Raya ${KIT_PALETTE[col].label}`}
                        className={`h-5 w-5 rounded-full border ${KIT_PALETTE[col].swatch} ${
                          (selectedPlayerActor.secondaryColor ?? "blanco") === col
                            ? "ring-2 ring-amber-400 border-slate-900"
                            : "border-slate-500"
                        }`}
                      />
                    ))}
                  </div>
                )}

                <label className="inline-flex items-center gap-1.5">
                  <span className="text-[11px] text-[#6c8070]">Dorsal:</span>
                  <input
                    value={selectedPlayerActor.jerseyNumber ?? ""}
                    maxLength={3}
                    onChange={(e) => updateSelectedActorKit({ jerseyNumber: e.target.value })}
                    placeholder="10"
                    className="w-14 rounded-lg border border-[#d6d0b8] bg-[#f7f4e8] px-2 py-1 text-xs font-black text-center text-peel focus:outline-none focus:border-brand-600"
                  />
                </label>

                <div className="inline-flex items-center gap-1">
                  <span className="text-[11px] text-[#6c8070]">Tamaño:</span>
                  <button
                    type="button"
                    onClick={() => setSelectedActorScale((selectedPlayerActor.scale ?? 1) * 0.8)}
                    aria-label="Hacer jugador más pequeño"
                    className="h-6 w-6 rounded-md border border-[#d6d0b8] bg-[#f7f4e8] flex items-center justify-center hover:bg-cream"
                  >
                    <Minus className="w-3 h-3" aria-hidden />
                  </button>
                  {ACTOR_SCALE_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setSelectedActorScale(p.value)}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        Math.abs((selectedPlayerActor.scale ?? 1) - p.value) < 0.05
                          ? "bg-brand-600 text-white"
                          : "bg-[#f7f4e8] text-[#3d5844] hover:bg-cream"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedActorScale((selectedPlayerActor.scale ?? 1) * 1.2)}
                    aria-label="Hacer jugador más grande"
                    className="h-6 w-6 rounded-md border border-[#d6d0b8] bg-[#f7f4e8] flex items-center justify-center hover:bg-cream"
                  >
                    <Plus className="w-3 h-3" aria-hidden />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateSelectedActorKit(
                      {
                        color: selectedPlayerActor.color ?? "azul",
                        secondaryColor: selectedPlayerActor.secondaryColor ?? "blanco",
                        pattern: selectedPlayerActor.pattern ?? "solid",
                      },
                      true,
                    )
                  }
                  className="ml-auto rounded-lg border border-[#d6d0b8] bg-[#f7f4e8] px-2.5 py-1 text-[11px] font-bold text-[#2a4630] hover:bg-cream"
                >
                  Aplicar colores a todos ({selectedPlayerActor.kind})
                </button>
              </div>
            )}

            {selectedShape && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#d6d0b8] bg-white px-3 py-2 text-xs font-bold text-[#2a4630]">
                <span>Zona / figura ({selectedShape.kind}):</span>

                <button
                  type="button"
                  onClick={() => updateSelectedShape({ noStroke: !(selectedShape.noStroke ?? false) })}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                    selectedShape.noStroke
                      ? "border-[#2a4630] bg-[#2a4630] text-white"
                      : "border-[#d6d0b8] bg-[#f7f4e8] text-[#2a4630]"
                  }`}
                >
                  {selectedShape.noStroke ? "Sin contorno (activo)" : "Sin contorno"}
                </button>

                <div className="inline-flex items-center gap-1">
                  <span className="text-[11px] text-[#6c8070]">Color sombra:</span>
                  {SHAPE_FILL_PALETTE.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => updateSelectedShape({ fillColor: c.hex, stroke: c.hex })}
                      title={c.label}
                      className={`h-5 w-5 rounded-full border ${c.swatch} ${
                        (selectedShape.fillColor ?? "#facc15") === c.hex
                          ? "ring-2 ring-sky-400 border-slate-900"
                          : "border-slate-500"
                      }`}
                    />
                  ))}
                </div>

                <div className="inline-flex items-center gap-1">
                  <span className="text-[11px] text-[#6c8070]">Translucidez:</span>
                  {SHAPE_OPACITY_PRESETS.map((op) => (
                    <button
                      key={op.label}
                      type="button"
                      onClick={() => updateSelectedShape({ fillOpacity: op.value })}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        Math.abs((selectedShape.fillOpacity ?? 0.24) - op.value) < 0.05
                          ? "bg-brand-600 text-white"
                          : "bg-[#f7f4e8] text-[#3d5844] hover:bg-cream"
                      }`}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {drawingOpen && (
              <div className="space-y-2 pt-1">
                <svg
                  ref={boardSvgRef}
                  viewBox="0 0 100 62"
                  onPointerDown={() => {
                    setSelectedId(null);
                    setDragTarget(null);
                  }}
                  onPointerMove={handlePointerMoveBoard}
                  onPointerUp={() => setDragTarget(null)}
                  onPointerLeave={() => setDragTarget(null)}
                  onWheel={handleWheelBoard}
                  className="w-full aspect-[16/10] rounded-2xl border-2 border-[#2a4630]/30 bg-[#00a600] touch-none select-none cursor-grab active:cursor-grabbing"
                  aria-label="Lienzo interactivo de dibujo de la tarea"
                >
                  <defs>
                    <marker
                      id="arrow-end-head"
                      markerWidth={4.2 * markerScale}
                      markerHeight={4.2 * markerScale}
                      refX={3.4 * markerScale}
                      refY={2.1 * markerScale}
                      orient="auto"
                    >
                      <polygon
                        points={`0 0, ${4.2 * markerScale} ${2.1 * markerScale}, 0 ${4.2 * markerScale}`}
                        fill="#e8f500"
                      />
                    </marker>
                    <marker
                      id="arrow-start-head"
                      markerWidth={4.2 * markerScale}
                      markerHeight={4.2 * markerScale}
                      refX={0.8 * markerScale}
                      refY={2.1 * markerScale}
                      orient="auto"
                    >
                      <polygon
                        points={`${4.2 * markerScale} 0, 0 ${2.1 * markerScale}, ${4.2 * markerScale} ${4.2 * markerScale}`}
                        fill="#e8f500"
                      />
                    </marker>
                  </defs>

                  <rect x="0" y="0" width="100" height="62" fill="transparent" />
                  <FieldBaseLines fieldShape={fieldShape} />

                  {currentFrame.shapes.map((shape) => {
                    const cy = (shape.y / 100) * 62;
                    const hScaled = (shape.h / 100) * 62;
                    const isSel = selectedId === shape.id;
                    const rot = shape.rotation ?? 0;
                    const fillHex = shape.fillColor ?? "#facc15";
                    const fillOpacity = shape.fillOpacity ?? 0.24;
                    const hideOutline = Boolean(shape.noStroke) && !isSel;
                    const strokeColor = isSel ? "#38bdf8" : hideOutline ? "none" : (shape.stroke || fillHex);

                    return (
                      <g key={shape.id} transform={`translate(${shape.x},${cy}) rotate(${rot})`}>
                        {shape.kind === "circle" ? (
                          <circle
                            r={shape.w / 2}
                            fill={fillHex}
                            fillOpacity={fillOpacity}
                            stroke={strokeColor}
                            strokeWidth={isSel ? "0.65" : "0.75"}
                            strokeDasharray={isSel && shape.noStroke ? "1.4 1.1" : undefined}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setSelectedId(shape.id);
                              setDragTarget({ type: "shape", id: shape.id });
                            }}
                          />
                        ) : (
                          <rect
                            x={-shape.w / 2}
                            y={-hScaled / 2}
                            width={shape.w}
                            height={hScaled}
                            fill={fillHex}
                            fillOpacity={fillOpacity}
                            stroke={strokeColor}
                            strokeWidth={isSel ? "0.65" : "0.75"}
                            strokeDasharray={isSel && shape.noStroke ? "1.4 1.1" : undefined}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setSelectedId(shape.id);
                              setDragTarget({ type: "shape", id: shape.id });
                            }}
                          />
                        )}

                        {isSel && (
                          <>
                            <circle
                              cx={shape.w / 2}
                              cy={hScaled / 2}
                              r="1.35"
                              fill="#38bdf8"
                              stroke="#0f172a"
                              strokeWidth="0.25"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setDragTarget({ type: "shape-scale", id: shape.id, startX: shape.x, startY: cy, baseW: shape.w, baseH: shape.h });
                              }}
                            />
                            <circle
                              cx={0}
                              cy={-hScaled / 2 - 2.4}
                              r="1.35"
                              fill="#f59e0b"
                              stroke="#0f172a"
                              strokeWidth="0.25"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setDragTarget({ type: "shape-rotate", id: shape.id });
                              }}
                            />
                          </>
                        )}
                      </g>
                    );
                  })}

                  {currentFrame.arrows.map((ar) => {
                    const y1 = (ar.y1 / 100) * 62;
                    const y2 = (ar.y2 / 100) * 62;
                    const isDashed = ar.style === "dashed";
                    const hasStart = ar.style === "double" || ar.style === "single-start";
                    const hasEnd = ar.style === "double" || ar.style === "single-end" || ar.style === "solid" || ar.style === "dashed";
                    const isSel = selectedId === ar.id;
                    const strokeW = normalizeEditorStrokeWidth(ar.strokeWidth);
                    const cx = (ar.x1 + ar.x2) / 2;
                    const cy = (y1 + y2) / 2;
                    const halfLen = Math.max(4, Math.hypot(ar.x2 - ar.x1, y2 - y1) / 2);

                    return (
                      <g key={ar.id}>
                        <line
                          x1={ar.x1}
                          y1={y1}
                          x2={ar.x2}
                          y2={y2}
                          stroke="transparent"
                          strokeWidth={Math.max(3.2, strokeW * 3.5)}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setSelectedId(ar.id);
                            const pt = toSvgCoords(e.clientX, e.clientY);
                            setDragTarget({
                              type: "arrow-move",
                              id: ar.id,
                              lastX: pt.x,
                              lastY: (pt.y / 62) * 100,
                            });
                          }}
                        />
                        <line
                          x1={ar.x1}
                          y1={y1}
                          x2={ar.x2}
                          y2={y2}
                          stroke={isSel ? "#38bdf8" : "#e8f500"}
                          strokeWidth={strokeW}
                          strokeDasharray={isDashed ? `${strokeW * 2.6} ${strokeW * 1.8}` : undefined}
                          markerStart={hasStart ? "url(#arrow-start-head)" : undefined}
                          markerEnd={hasEnd ? "url(#arrow-end-head)" : undefined}
                          pointerEvents="none"
                        />
                        {isSel && (
                          <>
                            <circle
                              cx={ar.x1}
                              cy={y1}
                              r="1.35"
                              fill="#e8f500"
                              stroke="#0f172a"
                              strokeWidth="0.22"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setSelectedId(ar.id);
                                setDragTarget({ type: "arrow-start", id: ar.id });
                              }}
                            />
                            <circle
                              cx={ar.x2}
                              cy={y2}
                              r="1.35"
                              fill="#38bdf8"
                              stroke="#0f172a"
                              strokeWidth="0.22"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setSelectedId(ar.id);
                                setDragTarget({ type: "arrow-end", id: ar.id });
                              }}
                            />
                            <circle
                              cx={cx}
                              cy={cy}
                              r="1.25"
                              fill="#f59e0b"
                              stroke="#0f172a"
                              strokeWidth="0.25"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setDragTarget({ type: "arrow-rotate", id: ar.id, cx, cy, halfLen });
                              }}
                            />
                          </>
                        )}
                      </g>
                    );
                  })}

                  {currentFrame.actors.map((actor) => {
                    const cy = (actor.y / 100) * 62;
                    const isSel = selectedId === actor.id;
                    const scale = actor.scale ?? 1;
                    return (
                      <g key={actor.id}>
                        <g
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setSelectedId(actor.id);
                            setDragTarget({ type: "actor", id: actor.id });
                          }}
                        >
                          <ActorGlyph
                            actor={actor}
                            cy={cy}
                            useSilhouette={usePlayerSilhouette}
                            isSelected={isSel}
                          />
                        </g>
                        {isSel && (
                          <>
                            <circle
                              cx={actor.x + Math.max(1.2, 2.2 * scale)}
                              cy={cy + Math.max(1.2, 2.2 * scale)}
                              r="1.15"
                              fill="#38bdf8"
                              stroke="#0f172a"
                              strokeWidth="0.22"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setDragTarget({ type: "actor-scale", id: actor.id, startX: actor.x, startY: cy, baseScale: scale });
                              }}
                            />
                            <circle
                              cx={actor.x}
                              cy={cy - Math.max(1.8, 3.6 * scale)}
                              r="1.15"
                              fill="#f59e0b"
                              stroke="#0f172a"
                              strokeWidth="0.22"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setDragTarget({ type: "actor-rotate", id: actor.id });
                              }}
                            />
                          </>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {(selectedActor || selectedShape || selectedArrow) && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#e3dec8] bg-white px-3 py-2 text-xs font-bold text-[#2a4630]">
                    <span>Selección activa:</span>
                    {selectedActor && (
                      <>
                        {selectedPlayerActor && (
                          <span>
                            Dorsal #{selectedPlayerActor.jerseyNumber || selectedPlayerActor.label} ·{" "}
                            {(selectedPlayerActor.pattern ?? "solid") === "stripes"
                              ? `Rayas (${KIT_PALETTE[selectedPlayerActor.color ?? "azul"].label}/${KIT_PALETTE[selectedPlayerActor.secondaryColor ?? "blanco"].label})`
                              : KIT_PALETTE[selectedPlayerActor.color ?? "azul"].label}{" "}
                            ·
                          </span>
                        )}
                        <span>Escala {(selectedActor.scale ?? 1).toFixed(2)}×</span>
                        <span>· Giro {selectedActor.rotation ?? 0}°</span>
                      </>
                    )}
                    {selectedShape && (
                      <>
                        <span>Tamaño {Math.round(selectedShape.w)}×{Math.round(selectedShape.h)}</span>
                        <span>· {selectedShape.noStroke ? "Sin contorno" : "Con contorno"}</span>
                        <span>· Sombra {Math.round((selectedShape.fillOpacity ?? 0.24) * 100)}%</span>
                        <span>· Giro {selectedShape.rotation ?? 0}°</span>
                        <span className="inline-flex items-center gap-1 pl-1">
                          <button
                            type="button"
                            onClick={() => scaleSelectedShapeBy(0.85)}
                            aria-label="Empequeñecer figura"
                            className="h-6 w-6 rounded-md border border-[#d6d0b8] bg-[#f7f4e8] flex items-center justify-center hover:bg-cream"
                          >
                            <Minus className="w-3 h-3" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => scaleSelectedShapeBy(1.18)}
                            aria-label="Agrandar figura"
                            className="h-6 w-6 rounded-md border border-[#d6d0b8] bg-[#f7f4e8] flex items-center justify-center hover:bg-cream"
                          >
                            <Plus className="w-3 h-3" aria-hidden />
                          </button>
                        </span>
                      </>
                    )}
                    {selectedArrow && (
                      <>
                        <span>Estilo: {selectedArrow.style}</span>
                        <span>· Grosor {activeArrowStroke.toFixed(2)}</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Materiales">
            <div className="flex gap-2">
              <input
                value={materialDraft}
                onChange={(e) => setMaterialDraft(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addMaterial())}
                placeholder="ej. «conos», «petos 2 colores»..."
                className="flex-1 rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2 text-sm text-peel focus:outline-none focus:border-brand-600"
              />
              <button type="button" onClick={addMaterial} aria-label="Añadir material" className="h-10 w-10 rounded-xl border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630]">
                <Plus className="w-4 h-4" aria-hidden />
              </button>
            </div>
            {materials.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {materials.map((m, idx) => (
                  <span key={`${m}-${idx}`} className="inline-flex items-center gap-1 rounded-full bg-white border border-[#e3dec8] px-2.5 py-1 text-xs font-bold text-peel">
                    {m}
                    <button type="button" onClick={() => setMaterials((prev) => prev.filter((_, i) => i !== idx))}>
                      <X className="w-3 h-3" aria-hidden />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Zona del campo donde se hace">
            <div className="flex flex-wrap gap-2">
              {fieldZoneOptions.map((zone) => {
                const active = fieldZone === zone.value;
                return (
                  <button
                    key={zone.value}
                    type="button"
                    onClick={() => setFieldZone(zone.value)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      active ? "border-brand-600 bg-brand-600 text-white" : "border-[#e3dec8] bg-white text-[#2a4630] hover:bg-cream"
                    }`}
                  >
                    {zone.label}
                  </button>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard title="Diagrama (opcional)">
            <input
              value={diagramUrl}
              onChange={(e) => setDiagramUrl(e.target.value)}
              placeholder="URL de la pizarra / esquema (http...)"
              className="w-full rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2.5 text-sm text-peel focus:outline-none focus:border-brand-600"
            />
          </SectionCard>

          <SectionCard
            title="Pizarra táctica animada (interpretada desde el dibujo)"
            subtitle="Previsualización generada automáticamente a partir de tus fases, herramientas, forma del campo, formas, flechas y jugadores."
          >
            <div className="flex items-center justify-between gap-2 pb-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3d5844]">
                <MonitorPlay className="w-4 h-4 text-brand-600" aria-hidden />
                {activeStep === 0 ? "Fase 1" : "Fase 2"} · {fieldZoneLabel(fieldZone)}
              </span>
              <button
                type="button"
                onClick={() => setActiveStep((s) => (s === 0 ? 1 : 0))}
                className="rounded-xl border border-[#d6d0b8] bg-white px-3 py-1.5 text-xs font-bold text-[#2a4630] inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" aria-hidden />
                Alternar fase
              </button>
            </div>
            <div className="rounded-2xl border border-[#dcd6be] bg-white p-2.5">
              <PizarraAnimada
                animacion={(animationData ?? compiledDrawingAnimation) as never}
                variante="detalle"
                equipment={equipment}
                taskId={task?.id ?? "draft"}
                zoneLabel={fieldZone}
              />
            </div>
          </SectionCard>

          <SectionCard
            title="Qué subprincipios corrige esta tarea"
            subtitle="Sin recetas la tarea no aparecerá en la prescripción del motor. Conéctala a la taxonomía para que el lunes sepa cuándo usarla."
          >
            <div className="relative">
              <Search className="w-4 h-4 text-[#6c8070] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
              <input
                value={spQuery}
                onChange={(e) => setSpQuery(e.target.value)}
                placeholder="Buscar subprincipio para conectar..."
                className="w-full rounded-xl border border-[#e3dec8] bg-white pl-9 pr-3 py-2 text-sm text-peel focus:outline-none focus:border-brand-600"
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {filteredSubprinciples.map((sp) => {
                const active = selectedRecipes.some((r) => r.subPrincipleId === sp.id);
                const pMeta = PHASE_META[sp.phase];
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => toggleRecipe(sp.id)}
                    className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                      active ? "border-brand-600 bg-brand-600 text-white" : "border-[#dcd6be] bg-white text-[#3d5844] hover:bg-cream"
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" aria-hidden />}
                    <span>{sp.name}</span>
                    {pMeta && <span className="text-[10px] opacity-80">· {pMeta.label}</span>}
                  </button>
                );
              })}
            </div>
          </SectionCard>

          {errorMsg && (
            <p className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="rounded-2xl border-[#dcd6be] bg-white text-[#2a4630] font-bold">
              Cancelar
            </Button>
            <Button type="submit" disabled={busy} className="rounded-2xl bg-brand-600 hover:bg-brand text-white font-black px-6">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : task ? "Guardar cambios" : "Crear tarea"}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

