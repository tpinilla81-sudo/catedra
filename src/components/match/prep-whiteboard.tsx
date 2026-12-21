"use client";

// ============================================================================
// PIZARRA LIBRE DE PREPARACIÓN — TAPIZ COMPLETO DE LA PIZARRA DE TAREA
// ----------------------------------------------------------------------------
// Míster 22-12-2026: «en esta pizarra táctica, sustituir las herramientas que
// hay de uso por todas las herramientas que están en la pizarra de tarea».
// HASTA HOY: fichas propias/rivales/balón + flechas de una línea recta con
// tres colores y las líneas discontinuas de tercios marcadas sobre el césped
// («quitar las líneas marcadas»). DESDE AHORA: el MISMO tapiz de la ficha de
// tarea (task-editor.tsx) — Incorporar al tapiz · Sincronizar fichas · Ver
// animación · forma del campo (Campo/Rect./Cuad./Circ.) · Fase 1 / Fase 2 /
// Ocultar · fichas por color (azul/rojo/amarillo/negro/blanco/verde) ·
// Círculo/Cuadrado/Rect. · los 8 estilos de trazo (flechas y RECTAS) ·
// grosores Hilo→Muy gruesa con − / + · MATERIAL completo con contadores − / +
// · barras contextuales de ficha/forma seleccionada · QUITAR el elemento
// seleccionado · y «Ver animación» con la misma PizarraAnimada (Fase 1 ↔
// Fase 2). Los glifos y paletas son LOS MISMOS (board-glyphs.tsx).
//
// Lo que sigue siendo propio de esta pizarra: el «Volcar once ⚡» con la
// alineación confirmada del partido (dorsales y apellidos REALES por su
// demarcación) y «Sincronizar fichas» que reconstruye el 11v11 estándar.
// Nada se sella ni se guarda: pizarra previa para explicar (sin telemetría).
// ============================================================================

import { Fragment, useMemo, useRef, useState } from "react";
import {
  CalendarSync,
  Circle,
  Minus,
  MonitorPlay,
  Move,
  MoveRight,
  Plus,
  RectangleHorizontal,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PizarraAnimada } from "@/components/library/pizarra-animada";
import {
  ACTOR_SCALE_PRESETS,
  ActorGlyph,
  FieldBaseLines,
  KIT_PALETTE,
  SHAPE_FILL_PALETTE,
  SHAPE_OPACITY_PRESETS,
  SHAPE_SIZE_PRESETS,
  STROKE_LABELS,
  ARROW_STROKE_PRESETS,
  ToolPreviewIcon,
} from "@/components/library/board-glyphs";
import { useToast } from "@/hooks/use-toast";
import {
  ARROW_STYLE_OPTIONS,
  BOARD_TOOLS,
  DEFAULT_ARROW_STROKE_WIDTH,
  TRAINING_TOOLS,
  arrowStyleDashArray,
  isDottedArrowStyle,
  isLineArrowStyle,
  resolveBoardToolId,
  type ArrowStyleKind,
} from "@/lib/board-tools";
import {
  compileBoardAnimation,
  normalizeBoardStrokeWidth,
  type BoardActor,
  type BoardArrow,
  type BoardFieldShape,
  type BoardFrame,
  type BoardJerseyColor,
  type BoardKitPattern,
  type BoardShape,
} from "@/lib/board-animation";

export type PrepPlayerData = {
  id: string;
  firstName: string;
  lastName: string;
  shirtNumber: number | null;
  primaryPosition: string;
};

/** Alineación confirmada de un partido (LiveMatchEvaluation.isStarter=true):
 *  el mock del míster la llama "Alineación Sincronizada Automáticamente" —
 *  el once se vuelca a la pizarra en formación real, listo para explicar. */
export type PrepLineupData = {
  matchId: string;
  label: string;
  starters: Array<{
    id: string;
    firstName: string;
    lastName: string;
    shirtNumber: number | null;
    position: string;
  }>;
};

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

function normalizePrepStrokeWidth(width?: number): number {
  if (typeof width !== "number" || Number.isNaN(width)) {
    return Math.min(DEFAULT_ARROW_STROKE_WIDTH, normalizeBoardStrokeWidth(0.55));
  }
  return normalizeBoardStrokeWidth(width);
}

/** Actores de MATERIAL sobre el tapiz (misma rejilla que la pizarra de tarea). */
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

// 4-3-3 (svg 100×62, la portería PROPIA a la IZQUIERDA — misma orientación
// del campo completo de FieldBaseLines «Campo»)
const FORMACION_433: [number, number][] = [
  [8, 31], // GK
  [16, 11], [14.5, 24], [14.5, 38], [16, 51], // LB CB CB RB
  [30, 18], [27, 31], [30, 44], // CM PD CM
  [42, 12], [41, 31], [42, 50], // LW ST RW
];

/** Slot preferente de la formación 4-3-3 para cada demarcación real. */
const SLOT_OF_POSITION: Record<string, number> = {
  GK: 0,
  LB: 1,
  LWB: 1,
  CB: 2,
  RB: 4,
  RWB: 4,
  PD: 6,
  CM: 5,
  AM: 7,
  LM: 8,
  RM: 10,
  LW: 8,
  RW: 10,
  SS: 9,
  CF: 9,
};

/** Coordenada estándar 4-3-3 para cada ficha propia según su demarcación real
 *  (la usan «Volcar once ⚡» y «Sincronizar fichas»): respeta la posición del
 *  jugador; si dos caen en el mismo hueco, el segundo toma el slot libre y
 *  los que no caben van a una columna aparte. */
function slots433(positions: (string | null)[]): Array<{ sx: number; sy: number }> {
  const usados = new Set<number>();
  const orden = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const out: Array<{ sx: number; sy: number }> = [];
  let columna = 0;
  for (const pos of positions) {
    const prefer = pos != null ? (SLOT_OF_POSITION[pos] ?? -1) : -1;
    const slot =
      prefer >= 0 && !usados.has(prefer)
        ? prefer
        : (orden.find((s) => !usados.has(s)) ?? -1);
    if (slot === -1) {
      out.push({ sx: 22, sy: Math.min(58, 10 + columna++ * 9) });
      continue;
    }
    usados.add(slot);
    out.push({ sx: FORMACION_433[slot][0], sy: FORMACION_433[slot][1] });
  }
  return out;
}

export function PrepWhiteboard({
  players,
  lineups = [],
}: {
  players: PrepPlayerData[];
  lineups?: PrepLineupData[];
}) {
  const { toast } = useToast();

  // ---------- estado del TAPIZ (mismo modelo BoardFrame que la ficha de tarea) ----------
  const [fieldShape, setFieldShape] = useState<BoardFieldShape>("pitch");
  const [arrowStyleDraft, setArrowStyleDraft] = useState<ArrowStyleKind>("solid");
  const [arrowStrokeDraft, setArrowStrokeDraft] = useState<number>(0.55);
  const [drawingOpen, setDrawingOpen] = useState(true);
  const [animationModalOpen, setAnimationModalOpen] = useState(false);
  const [activeStep, setActiveStep] = useState<0 | 1>(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<DragTarget>(null);
  const [equipmentCounts, setEquipmentCounts] = useState<Record<string, number>>({});

  const boardSvgRef = useRef<SVGSVGElement | null>(null);

  // Fichas del once estándar: dorsales y apellidos REALES de la plantilla
  // (fase 1 en su demarcación 4-3-3; fase 2 desplazada como en la tarea).
  const buildOwnActors = (): BoardActor[] => {
    const once = players.slice(0, 11);
    if (once.length === 0) return [];
    const coords = slots433(once.map((p) => p.primaryPosition ?? null));
    return once.map((p, i) => ({
      id: `own-${p.id}`,
      kind: "propio" as const,
      color: "azul" as const,
      secondaryColor: "blanco" as const,
      pattern: "solid" as const,
      jerseyNumber: p.shirtNumber != null ? String(p.shirtNumber) : String(i + 1),
      label: String(p.shirtNumber ?? i + 1),
      x: coords[i].sx,
      y: coords[i].sy,
      scale: 1,
      rotation: 0,
    }));
  };

  const buildRivalActors = (): BoardActor[] =>
    FORMACION_433.map((pos, i) => ({
      id: `riv-${i}`,
      kind: "rival" as const,
      color: "rojo" as const,
      secondaryColor: "blanco" as const,
      pattern: "solid" as const,
      jerseyNumber: `R${i + 1}`,
      label: `R${i + 1}`,
      x: 100 - pos[0],
      y: pos[1],
      scale: 1,
      rotation: 0,
    }));

  const shiftForFrame2 = (a: BoardActor): BoardActor =>
    a.kind === "herramienta"
      ? a
      : {
          ...a,
          x: Math.min(92, Math.max(8, a.x + (a.kind === "propio" ? 10 : 6))),
          y: Math.min(88, Math.max(14, a.y + (a.kind === "propio" ? -8 : 4))),
        };

  const [boardFrames, setBoardFrames] = useState<[BoardFrame, BoardFrame]>(() => {
    const base = [...buildOwnActors(), ...buildRivalActors()];
    return [
      { step: 0, actors: base, shapes: [], arrows: [] },
      { step: 1, actors: base.map(shiftForFrame2), shapes: [], arrows: [] },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  });

  // ---------- Alineación sincronizada: volcar el once confirmado ----------
  const [volcadoSel, setVolcadoSel] = useState<string>(lineups[0]?.matchId ?? "");
  const [volcadoLabel, setVolcadoLabel] = useState<string | null>(null);

  const volcarOnce = (matchId: string) => {
    const lineup = lineups.find((l) => l.matchId === matchId);
    if (!lineup || lineup.starters.length === 0) return;
    const props = lineup.starters.slice(0, 11);
    const coords = slots433(props.map((p) => p.position));
    const propias: BoardActor[] = props.map((p, i) => ({
      id: `own-${p.id}`,
      kind: "propio" as const,
      color: "azul" as const,
      secondaryColor: "blanco" as const,
      pattern: "solid" as const,
      jerseyNumber: p.shirtNumber != null ? String(p.shirtNumber) : String(i + 1),
      label: String(p.shirtNumber ?? i + 1),
      x: coords[i].sx,
      y: coords[i].sy,
      scale: 1,
      rotation: 0,
    }));
    setBoardFrames((prev) => [
      {
        ...prev[0],
        step: 0,
        actors: [...prev[0].actors.filter((a) => a.kind !== "propio"), ...propias],
      },
      {
        ...prev[1],
        step: 1,
        actors: [
          ...prev[1].actors.filter((a) => a.kind !== "propio"),
          ...propias.map(shiftForFrame2),
        ],
      },
    ]);
    setVolcadoLabel(lineup.label);
  };

  // ---------- baratas de material (idéntico a la tarea) ----------
  const equipment = useMemo(
    () => Object.entries(equipmentCounts).filter(([, qty]) => qty > 0).map(([tool]) => tool),
    [equipmentCounts],
  );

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
      title: "Herramientas incorporadas al tapiz",
      description: summary || "Sin herramientas marcadas.",
      duration: 2000,
    });
  };

  // ---------- Sincronizar fichas: 11v11 estándar (propios reales + rivales) ----------
  const syncPlayersToBoard = () => {
    const fresh = [...buildOwnActors(), ...buildRivalActors(), ...buildToolActors(equipmentCounts, 0)];
    setBoardFrames((prev) => [
      { ...prev[0], step: 0, actors: fresh },
      { ...prev[1], step: 1, actors: fresh.map(shiftForFrame2) },
    ]);
  };

  // ---------- formas (Círculo / Cuadrado / Rect.) ----------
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
    setBoardFrames(
      (prev) =>
        prev.map((f) => (f.step !== activeStep ? f : { ...f, shapes: [...f.shapes, newShape] })) as [
          BoardFrame,
          BoardFrame,
        ],
    );
    setSelectedId(id);
  };

  const updateSelectedShape = (
    patch: Partial<Pick<BoardShape, "fillColor" | "fillOpacity" | "noStroke" | "stroke">>,
  ) => {
    if (!selectedId) return;
    setBoardFrames(
      (prev) =>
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
    setBoardFrames(
      (prev) =>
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
    setBoardFrames(
      (prev) =>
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
    setBoardFrames(
      (prev) =>
        prev.map((frame) => {
          if (frame.step !== activeStep) return frame;
          return {
            ...frame,
            actors: frame.actors.map((a) => (a.id === selectedId ? { ...a, scale: clamped } : a)),
          };
        }) as [BoardFrame, BoardFrame],
    );
  };

  // ---------- flechas y rectas (los 8 estilos, con − / + de grosor) ----------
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
    setBoardFrames(
      (prev) =>
        prev.map((f) => (f.step !== activeStep ? f : { ...f, arrows: [...f.arrows, newArrow] })) as [
          BoardFrame,
          BoardFrame,
        ],
    );
    setSelectedId(id);
  };

  const setSelectedArrowStyle = (style: ArrowStyleKind) => {
    setArrowStyleDraft(style);
    if (!selectedId) return;
    setBoardFrames(
      (prev) =>
        prev.map((f) =>
          f.step !== activeStep
            ? f
            : { ...f, arrows: f.arrows.map((ar) => (ar.id === selectedId ? { ...ar, style } : ar)) },
        ) as [BoardFrame, BoardFrame],
    );
  };

  const setSelectedArrowStroke = (width: number) => {
    const normalized = normalizePrepStrokeWidth(width);
    setArrowStrokeDraft(normalized);
    if (!selectedId) return;
    setBoardFrames(
      (prev) =>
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

  // ---------- fichas por color (azul/rojo/amarillo/negro/blanco/verde) ----------
  const addColoredPlayer = (color: BoardJerseyColor) => {
    const id = `player-${color}-${Date.now()}`;
    const nextNum = String(
      boardFrames[activeStep].actors.filter((a) => a.kind !== "herramienta").length + 1,
    );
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
    setBoardFrames(
      (prev) =>
        prev.map((f) => (f.step !== activeStep ? f : { ...f, actors: [...f.actors, actor] })) as [
          BoardFrame,
          BoardFrame,
        ],
    );
    setSelectedId(id);
  };

  const updateSelectedActorKit = (
    patch: Partial<Pick<BoardActor, "color" | "secondaryColor" | "pattern" | "jerseyNumber">>,
    applyToKind = false,
  ) => {
    if (!selectedId) return;
    const targetKind = boardFrames[activeStep].actors.find((a) => a.id === selectedId)?.kind;
    setBoardFrames(
      (prev) =>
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
    setBoardFrames(
      (prev) =>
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

  // ---------- coordenadas y gestos (idéntico a la pizarra de tarea) ----------
  const toSvgCoords = (clientX: number, clientY: number) => {
    const rect = boardSvgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 50, y: 31 };
    const x = Math.min(96, Math.max(4, ((clientX - rect.left) / rect.width) * 100));
    const yNorm = Math.min(96, Math.max(4, ((clientY - rect.top) / rect.height) * 100));
    return { x, y: (yNorm / 100) * 62 };
  };

  const handlePointerMoveBoard = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTarget || !boardSvgRef.current) return;
    const { x: svgX, y: svgY } = toSvgCoords(e.clientX, e.clientY);
    const pctX = Math.min(95, Math.max(5, svgX));
    const pctY = Math.min(94, Math.max(6, (svgY / 62) * 100));

    setBoardFrames(
      (prev) =>
        prev.map((frame) => {
          if (frame.step !== activeStep) return frame;

          if (dragTarget.type === "actor") {
            return {
              ...frame,
              actors: frame.actors.map((a) => (a.id === dragTarget.id ? { ...a, x: pctX, y: pctY } : a)),
            };
          }
          if (dragTarget.type === "actor-scale") {
            const delta = (svgX - dragTarget.startX + (dragTarget.startY - svgY)) * 0.06;
            const nextScale = Math.min(2.6, Math.max(0.18, dragTarget.baseScale + delta));
            return {
              ...frame,
              actors: frame.actors.map((a) => (a.id === dragTarget.id ? { ...a, scale: nextScale } : a)),
            };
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
            return {
              ...frame,
              shapes: frame.shapes.map((s) => (s.id === dragTarget.id ? { ...s, x: pctX, y: pctY } : s)),
            };
          }
          if (dragTarget.type === "shape-scale") {
            const dx = Math.max(6, Math.abs(svgX - dragTarget.startX) * 2);
            const dyNorm = Math.max(5, ((Math.abs(svgY - dragTarget.startY) * 2) / 62) * 100);
            return {
              ...frame,
              shapes: frame.shapes.map((s) => {
                if (s.id !== dragTarget.id) return s;
                if (s.kind === "circle") {
                  const radius = Math.min(
                    27,
                    Math.max(3, Math.hypot(svgX - dragTarget.startX, svgY - dragTarget.startY)),
                  );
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
            return {
              ...frame,
              arrows: frame.arrows.map((ar) => (ar.id === dragTarget.id ? { ...ar, x1: pctX, y1: pctY } : ar)),
            };
          }
          if (dragTarget.type === "arrow-end") {
            return {
              ...frame,
              arrows: frame.arrows.map((ar) => (ar.id === dragTarget.id ? { ...ar, x2: pctX, y2: pctY } : ar)),
            };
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
    setBoardFrames(
      (prev) =>
        prev.map((frame) => {
          if (frame.step !== activeStep) return frame;
          return {
            ...frame,
            actors: frame.actors.map((a) =>
              a.id === selectedId
                ? { ...a, scale: Math.min(2.6, Math.max(0.18, (a.scale ?? 1) * factor)) }
                : a,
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

  // ---------- animación (misma PizarraAnimada que la ficha) ----------
  const currentFrame = boardFrames[activeStep];
  const selectedActor = currentFrame.actors.find((a) => a.id === selectedId) ?? null;
  const selectedPlayerActor = selectedActor && selectedActor.kind !== "herramienta" ? selectedActor : null;
  const selectedShape = currentFrame.shapes.find((s) => s.id === selectedId) ?? null;
  const selectedArrow = currentFrame.arrows.find((ar) => ar.id === selectedId) ?? null;
  const activeArrowStroke = normalizePrepStrokeWidth(selectedArrow?.strokeWidth ?? arrowStrokeDraft);
  const markerScale = Math.max(0.65, Math.min(1.25, activeArrowStroke / 0.55));
  const nextStyleIsLine = isLineArrowStyle(selectedArrow?.style ?? arrowStyleDraft);

  const compiledDrawingAnimation = useMemo(
    () =>
      compileBoardAnimation({
        frames: boardFrames,
        zoneLabel: "Pizarra libre · preparación",
        fieldShape,
        equipment,
        equipmentCounts,
        spaceLengthM: "",
        spaceWidthM: "",
        teamAPlayers: boardFrames[0].actors.filter((a) => a.kind === "propio").length,
        teamBPlayers: boardFrames[0].actors.filter((a) => a.kind === "rival").length,
        jokers: boardFrames[0].actors.filter((a) => a.kind === "comodin").length,
      }),
    [boardFrames, fieldShape, equipment, equipmentCounts],
  );

  // Sub-etiqueta real (apellido) solo para fichas PROPIAS de jugadores reales:
  // los ids own-<playerId> nacen de Volcar once / Sincronizar fichas.
  const sublabelOfActor = (actor: BoardActor): string | undefined => {
    if (actor.kind !== "propio" || !actor.id.startsWith("own-")) return undefined;
    const pid = actor.id.slice(4);
    const p = players.find((pl) => pl.id === pid);
    return p?.lastName ?? undefined;
  };

  const propiosCount = boardFrames[activeStep].actors.filter((a) => a.kind === "propio").length;
  const rivalesCount = boardFrames[activeStep].actors.filter((a) => a.kind === "rival").length;
  const comodinesCount = boardFrames[activeStep].actors.filter((a) => a.kind === "comodin").length;
  const herramientasCount = boardFrames[activeStep].actors.filter((a) => a.kind === "herramienta").length;

  return (
    <div className="space-y-3">
      {/* Alineación sincronizada (propio de la Pizarra Táctica): volcar el once confirmado */}
      {lineups.length > 0 && (
        <div className="rounded-2xl border border-cream-border bg-white/70 px-3 py-2.5">
          <p className="text-[10px] font-bold text-[#6c8070] uppercase tracking-widest mb-2 flex items-center gap-1.5">
            <CalendarSync className="w-3.5 h-3.5 text-brand-600" aria-hidden />
            Alineación sincronizada · dorsal y apellido REALES en su demarcación
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={volcadoSel}
              onChange={(e) => setVolcadoSel(e.target.value)}
              aria-label="Partido cuyo once confirmado volcar a la pizarra"
              className="min-h-[36px] flex-1 min-w-[140px] rounded-lg border border-cream-border-strong bg-white px-2 text-xs font-bold text-[#3d5844]"
            >
              {lineups.map((l) => (
                <option key={l.matchId} value={l.matchId}>
                  Once de {l.label} ({l.starters.length})
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="outline"
              onClick={() => volcarOnce(volcadoSel)}
              disabled={!volcadoSel}
              className="min-h-[36px] rounded-lg border-emerald-500/50 bg-brand-600 px-3 text-[11px] font-black text-white hover:bg-brand-600/90"
            >
              Volcar once ⚡
            </Button>
            {volcadoLabel && (
              <span className="text-[10px] font-bold text-brand-600">volcado: {volcadoLabel}</span>
            )}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-cream-border bg-white/70 p-3 space-y-2">
        {/* ---------- fila 1: Incorporar · Sincronizar · Ver animación · forma del campo ---------- */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={incorporateSelectedToolsToBoard}
            className="rounded-lg bg-brand-600 px-2.5 py-1.5 text-[11px] font-black text-white hover:bg-brand inline-flex items-center gap-1"
          >
            <Move className="w-3.5 h-3.5" aria-hidden />
            Incorporar al tapiz
          </button>
          <button
            type="button"
            onClick={syncPlayersToBoard}
            className="rounded-lg border border-[#d6d0b8] bg-[#f7f4e8] px-2.5 py-1.5 text-[11px] font-bold text-[#2a4630] inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden />
            Sincronizar fichas
          </button>
          <button
            type="button"
            onClick={() => setAnimationModalOpen(true)}
            className="rounded-lg border border-[#2a4630] bg-[#2a4630] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#1f3423] inline-flex items-center gap-1"
          >
            <MonitorPlay className="w-3.5 h-3.5" aria-hidden />
            Ver animación
          </button>
          <div className="flex items-center gap-0.5 rounded-lg border border-[#d6d0b8] bg-[#f7f4e8] p-0.5">
            {(
              [
                { id: "rect", label: "Rect." },
                { id: "square", label: "Cuad." },
                { id: "circle", label: "Circ." },
                { id: "pitch", label: "Campo" },
              ] as Array<{ id: BoardFieldShape; label: string }>
            ).map((shapeOpt) => (
              <button
                key={shapeOpt.id}
                type="button"
                onClick={() => setFieldShape(shapeOpt.id)}
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  fieldShape === shapeOpt.id ? "bg-[#2a4630] text-white" : "text-[#3d5844]"
                }`}
              >
                {shapeOpt.label}
              </button>
            ))}
          </div>
        </div>

        {/* ---------- fila 2: Fase 1 / Fase 2 / Ocultar ---------- */}
        <div className="flex items-center gap-1">
          <div className="flex items-center gap-0.5 rounded-lg bg-[#f7f4e8] border border-[#d6d0b8] p-0.5">
            <button
              type="button"
              onClick={() => setActiveStep(0)}
              className={`rounded px-2.5 py-1 text-[11px] font-bold ${
                activeStep === 0 ? "bg-brand-600 text-white" : "text-[#3d5844]"
              }`}
            >
              Fase 1
            </button>
            <button
              type="button"
              onClick={() => setActiveStep(1)}
              className={`rounded px-2.5 py-1 text-[11px] font-bold ${
                activeStep === 1 ? "bg-brand-600 text-white" : "text-[#3d5844]"
              }`}
            >
              Fase 2
            </button>
          </div>
          <button
            type="button"
            onClick={() => setDrawingOpen((v) => !v)}
            className="rounded-lg border border-[#d6d0b8] bg-[#f7f4e8] px-2.5 py-1 text-[11px] font-bold text-[#2a4630]"
          >
            {drawingOpen ? "Ocultar" : "Ver"}
          </button>
        </div>

        {/* ---------- fila 3: colores + formas + estilos de trazo ---------- */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#e3dec8] bg-[#fcfaf3] p-1.5">
          {(["azul", "rojo", "amarillo", "negro", "blanco", "verde"] as BoardJerseyColor[]).map(
            (col) => (
              <button
                key={col}
                type="button"
                onClick={() => addColoredPlayer(col)}
                className="rounded-md border border-[#d6d0b8] bg-white px-2 py-1 text-[11px] font-bold text-[#2a4630] inline-flex items-center gap-1"
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full border border-slate-500 ${KIT_PALETTE[col].swatch}`}
                />
                {KIT_PALETTE[col].label}
              </button>
            ),
          )}

          <button
            type="button"
            onClick={() => addShape("circle")}
            className="rounded-md border border-[#d6d0b8] bg-white px-2 py-1 text-[11px] font-bold text-[#2a4630] inline-flex items-center gap-1"
          >
            <Circle className="w-3 h-3" aria-hidden />
            Círculo
          </button>
          <button
            type="button"
            onClick={() => addShape("square")}
            className="rounded-md border border-[#d6d0b8] bg-white px-2 py-1 text-[11px] font-bold text-[#2a4630] inline-flex items-center gap-1"
          >
            <Square className="w-3 h-3" aria-hidden />
            Cuadrado
          </button>
          <button
            type="button"
            onClick={() => addShape("rect")}
            className="rounded-md border border-[#d6d0b8] bg-white px-2 py-1 text-[11px] font-bold text-[#2a4630] inline-flex items-center gap-1"
          >
            <RectangleHorizontal className="w-3 h-3" aria-hidden />
            Rect.
          </button>

          {/* Flechas con cabeza · separador · RECTAS (línea pura, continua/discontinua/punteada) */}
          {ARROW_STYLE_OPTIONS.map((opt, idx) => {
            const active = (selectedArrow?.style ?? arrowStyleDraft) === opt.id;
            const firstRecta =
              isLineArrowStyle(opt.id) && !isLineArrowStyle(ARROW_STYLE_OPTIONS[idx - 1]?.id);
            return (
              <Fragment key={opt.id}>
                {firstRecta && (
                  <span aria-hidden className="mx-0.5 h-4 w-px self-center bg-[#d6d0b8]" />
                )}
                <button
                  type="button"
                  onClick={() => setSelectedArrowStyle(opt.id)}
                  className={`rounded-md px-2 py-1 text-[10px] font-bold ${
                    active
                      ? "bg-[#2a4630] text-white"
                      : "bg-white border border-[#d6d0b8] text-[#3d5844]"
                  }`}
                >
                  {opt.label}
                </button>
              </Fragment>
            );
          })}
        </div>

        {/* ---------- fila 4: grosor − presets + · añadir · quitar ---------- */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#e3dec8] bg-[#fcfaf3] p-1.5">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setSelectedArrowStroke(activeArrowStroke - 0.14)}
              aria-label="Reducir grosor"
              className="h-6 w-6 rounded border border-[#d6d0b8] bg-white flex items-center justify-center"
            >
              <Minus className="w-3 h-3" aria-hidden />
            </button>
            {ARROW_STROKE_PRESETS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setSelectedArrowStroke(w)}
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  Math.abs(activeArrowStroke - w) < 0.08
                    ? "bg-brand-600 text-white"
                    : "bg-white border border-[#e3dec8] text-[#3d5844]"
                }`}
              >
                {STROKE_LABELS[w] ?? w.toFixed(2)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSelectedArrowStroke(activeArrowStroke + 0.18)}
              aria-label="Aumentar grosor"
              className="h-6 w-6 rounded border border-[#d6d0b8] bg-white flex items-center justify-center"
            >
              <Plus className="w-3 h-3" aria-hidden />
            </button>
          </div>

          <button
            type="button"
            onClick={() => addArrow(arrowStyleDraft)}
            className="rounded-md bg-brand-600 px-2.5 py-1 text-[11px] font-black text-white inline-flex items-center gap-1"
          >
            {nextStyleIsLine ? (
              <Minus className="w-3.5 h-3.5" aria-hidden />
            ) : (
              <MoveRight className="w-3.5 h-3.5" aria-hidden />
            )}
            {nextStyleIsLine ? "Recta" : "Flecha"}
          </button>

          {selectedId && (
            <button
              type="button"
              onClick={deleteSelectedElement}
              className="rounded-md border border-rose-300 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 inline-flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" aria-hidden />
              Quitar
            </button>
          )}
        </div>

        {/* ---------- fila 5: MATERIAL con contadores − / + ---------- */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#e3dec8] bg-[#fcfaf3] px-2 py-1.5">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#4b6050] mr-1">
            Material:
          </span>
          {TRAINING_TOOLS.map((tool) => {
            const qty = equipmentCounts[tool] ?? 0;
            if (qty === 0) {
              return (
                <button
                  key={tool}
                  type="button"
                  onClick={() => toggleTool(tool)}
                  className="rounded-md border border-[#dcd6be] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#3d5844] inline-flex items-center gap-1"
                >
                  <ToolPreviewIcon tool={tool} size={16} />
                  <span>{tool}</span>
                </button>
              );
            }
            return (
              <div
                key={tool}
                className="rounded-md bg-brand-600 text-white px-1.5 py-0.5 text-[10px] font-bold inline-flex items-center gap-1"
              >
                <ToolPreviewIcon tool={tool} size={16} />
                <span>{tool}</span>
                <button
                  type="button"
                  onClick={() => changeToolQty(tool, -1)}
                  className="h-4 w-4 rounded bg-white/20 flex items-center justify-center"
                >
                  <Minus className="w-2.5 h-2.5" aria-hidden />
                </button>
                <span className="font-black">{qty}</span>
                <button
                  type="button"
                  onClick={() => changeToolQty(tool, 1)}
                  className="h-4 w-4 rounded bg-white/20 flex items-center justify-center"
                >
                  <Plus className="w-2.5 h-2.5" aria-hidden />
                </button>
              </div>
            );
          })}
        </div>

        {/* ---------- barras contextuales del elemento seleccionado ---------- */}
        {selectedPlayerActor && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#d6d0b8] bg-[#fcfaf3] px-2.5 py-1.5 text-[11px] font-bold text-[#2a4630]">
            <span>Ficha ({selectedPlayerActor.kind}):</span>
            <div className="inline-flex rounded border border-[#d6d0b8] overflow-hidden">
              {(["solid", "stripes"] as BoardKitPattern[]).map((pat) => (
                <button
                  key={pat}
                  type="button"
                  onClick={() => updateSelectedActorKit({ pattern: pat })}
                  className={`px-2 py-0.5 text-[10px] font-bold ${
                    (selectedPlayerActor.pattern ?? "solid") === pat
                      ? "bg-[#2a4630] text-white"
                      : "bg-white text-[#3d5844]"
                  }`}
                >
                  {pat === "solid" ? "Completa" : "A rayas"}
                </button>
              ))}
            </div>
            <div className="inline-flex items-center gap-1">
              {(["azul", "rojo", "amarillo", "negro", "blanco", "verde"] as BoardJerseyColor[]).map(
                (col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => updateSelectedActorKit({ color: col })}
                    className={`h-4 w-4 rounded-full border ${KIT_PALETTE[col].swatch} ${
                      (selectedPlayerActor.color ?? "azul") === col
                        ? "ring-2 ring-sky-400 border-slate-900"
                        : "border-slate-500"
                    }`}
                  />
                ),
              )}
            </div>
            {(selectedPlayerActor.pattern ?? "solid") === "stripes" && (
              <div className="inline-flex items-center gap-1">
                <span className="text-[10px] text-[#6c8070]">Raya:</span>
                {(["azul", "rojo", "amarillo", "negro", "blanco", "verde"] as BoardJerseyColor[]).map(
                  (col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => updateSelectedActorKit({ secondaryColor: col })}
                      className={`h-4 w-4 rounded-full border ${KIT_PALETTE[col].swatch} ${
                        (selectedPlayerActor.secondaryColor ?? "blanco") === col
                          ? "ring-2 ring-amber-400 border-slate-900"
                          : "border-slate-500"
                      }`}
                    />
                  ),
                )}
              </div>
            )}
            <input
              value={selectedPlayerActor.jerseyNumber ?? ""}
              maxLength={3}
              onChange={(e) => updateSelectedActorKit({ jerseyNumber: e.target.value })}
              placeholder="10"
              className="w-12 rounded border border-[#d6d0b8] bg-white px-1.5 py-0.5 text-[11px] font-black text-center"
            />
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedActorScale((selectedPlayerActor.scale ?? 1) * 0.8)}
                className="h-5 w-5 rounded border border-[#d6d0b8] bg-white flex items-center justify-center"
              >
                <Minus className="w-2.5 h-2.5" aria-hidden />
              </button>
              {ACTOR_SCALE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setSelectedActorScale(p.value)}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    Math.abs((selectedPlayerActor.scale ?? 1) - p.value) < 0.05
                      ? "bg-brand-600 text-white"
                      : "bg-white border border-[#e3dec8]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedActorScale((selectedPlayerActor.scale ?? 1) * 1.2)}
                className="h-5 w-5 rounded border border-[#d6d0b8] bg-white flex items-center justify-center"
              >
                <Plus className="w-2.5 h-2.5" aria-hidden />
              </button>
            </div>
          </div>
        )}

        {selectedShape && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#d6d0b8] bg-[#fcfaf3] px-2.5 py-1.5 text-[11px] font-bold text-[#2a4630]">
            <button
              type="button"
              onClick={() => updateSelectedShape({ noStroke: !(selectedShape.noStroke ?? false) })}
              className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                selectedShape.noStroke
                  ? "border-[#2a4630] bg-[#2a4630] text-white"
                  : "border-[#d6d0b8] bg-white"
              }`}
            >
              Sin contorno
            </button>
            <div className="inline-flex items-center gap-1">
              {SHAPE_FILL_PALETTE.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => updateSelectedShape({ fillColor: c.hex, stroke: c.hex })}
                  className={`h-4 w-4 rounded-full border ${c.swatch} ${
                    (selectedShape.fillColor ?? "#facc15") === c.hex
                      ? "ring-2 ring-sky-400 border-slate-900"
                      : "border-slate-500"
                  }`}
                />
              ))}
            </div>
            <div className="inline-flex items-center gap-1">
              {SHAPE_OPACITY_PRESETS.map((op) => (
                <button
                  key={op.label}
                  type="button"
                  onClick={() => updateSelectedShape({ fillOpacity: op.value })}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    Math.abs((selectedShape.fillOpacity ?? 0.24) - op.value) < 0.05
                      ? "bg-brand-600 text-white"
                      : "bg-white border border-[#e3dec8]"
                  }`}
                >
                  {op.label}
                </button>
              ))}
            </div>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => scaleSelectedShapeBy(0.85)}
                className="h-5 w-5 rounded border border-[#d6d0b8] bg-white flex items-center justify-center"
              >
                <Minus className="w-2.5 h-2.5" aria-hidden />
              </button>
              {SHAPE_SIZE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedShapePresetSize(preset.factor)}
                  className="rounded px-1.5 py-0.5 text-[10px] font-bold bg-white border border-[#e3dec8]"
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => scaleSelectedShapeBy(1.18)}
                className="h-5 w-5 rounded border border-[#d6d0b8] bg-white flex items-center justify-center"
              >
                <Plus className="w-2.5 h-2.5" aria-hidden />
              </button>
            </div>
          </div>
        )}

        {/* ---------- TAPIZ (mismo lienzo que la pizarra de tarea) ---------- */}
        {drawingOpen && (
          <div className="w-full aspect-[100/62] rounded-xl border-2 border-[#1c2b36] bg-[#00a600] overflow-hidden">
            <svg
              ref={boardSvgRef}
              viewBox="0 0 100 62"
              preserveAspectRatio="xMidYMid meet"
              onPointerDown={() => {
                setSelectedId(null);
                setDragTarget(null);
              }}
              onPointerMove={handlePointerMoveBoard}
              onPointerUp={() => setDragTarget(null)}
              onPointerLeave={() => setDragTarget(null)}
              onWheel={handleWheelBoard}
              className="w-full h-full touch-none select-none cursor-grab active:cursor-grabbing"
              role="application"
              aria-label="Tapiz libre de preparación con las mismas herramientas que la pizarra de tarea: fichas arrastrables, formas, flechas, rectas y material. Sin registro de eventos ni telemetría."
            >
              <defs>
                <marker
                  id="prep-arrow-end-head"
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
                  id="prep-arrow-start-head"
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
                const strokeColor = isSel
                  ? "#38bdf8"
                  : hideOutline
                    ? "none"
                    : shape.stroke || fillHex;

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
                            setDragTarget({
                              type: "shape-scale",
                              id: shape.id,
                              startX: shape.x,
                              startY: cy,
                              baseW: shape.w,
                              baseH: shape.h,
                            });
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
                const isDotted = isDottedArrowStyle(ar.style);
                const isLine = isLineArrowStyle(ar.style);
                const dash = arrowStyleDashArray(ar.style, normalizePrepStrokeWidth(ar.strokeWidth));
                const hasStart = !isLine && (ar.style === "double" || ar.style === "single-start");
                const hasEnd =
                  !isLine &&
                  (ar.style === "double" ||
                    ar.style === "single-end" ||
                    ar.style === "solid" ||
                    ar.style === "dashed");
                const isSel = selectedId === ar.id;
                const strokeW = normalizePrepStrokeWidth(ar.strokeWidth);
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
                      strokeDasharray={dash}
                      strokeLinecap={isDotted ? "round" : undefined}
                      markerStart={hasStart ? "url(#prep-arrow-start-head)" : undefined}
                      markerEnd={hasEnd ? "url(#prep-arrow-end-head)" : undefined}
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
                            setSelectedId(ar.id);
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
                        isSelected={isSel}
                        sublabel={sublabelOfActor(actor)}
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
                            setDragTarget({
                              type: "actor-scale",
                              id: actor.id,
                              startX: actor.x,
                              startY: cy,
                              baseScale: scale,
                            });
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
          </div>
        )}

        <p className="text-[11px] text-[#6c8070] leading-snug">
          Modo explicación táctica · sin registro de pérdidas ni telemetría —{" "}
          <span className="font-bold text-[#3d5844]">
            {propiosCount} propios · {rivalesCount} rivales · {comodinesCount} comodines ·{" "}
            {herramientasCount} herramientas · {currentFrame.arrows.length} trazos ·{" "}
            {currentFrame.shapes.length} formas
          </span>
          {" · "}toca un elemento para seleccionarlo y arrástralo (también escala y rota con sus
          tiradores); «Quitar» elimina el seleccionado.
        </p>
      </div>

      {/* ---------- Ver animación (misma PizarraAnimada que la tarea) ---------- */}
      <Dialog open={animationModalOpen} onOpenChange={setAnimationModalOpen}>
        <DialogContent className="max-w-3xl bg-[#f4f1e6] border-2 border-[#1c2b36]">
          <DialogHeader className="flex flex-row items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="text-base font-black uppercase tracking-tight text-peel">
                Animación de la pizarra
              </DialogTitle>
              <DialogDescription className="text-xs text-[#4b6050]">
                {activeStep === 0 ? "Fase 1" : "Fase 2"} · Pizarra libre · preparación
              </DialogDescription>
            </div>
            <div className="flex items-center gap-0.5 rounded-lg bg-[#fcfaf3] border border-[#d6d0b8] p-0.5">
              <button
                type="button"
                onClick={() => setActiveStep(0)}
                className={`rounded px-2.5 py-1 text-[11px] font-bold ${
                  activeStep === 0 ? "bg-brand-600 text-white" : "text-[#3d5844]"
                }`}
              >
                Fase 1
              </button>
              <button
                type="button"
                onClick={() => setActiveStep(1)}
                className={`rounded px-2.5 py-1 text-[11px] font-bold ${
                  activeStep === 1 ? "bg-brand-600 text-white" : "text-[#3d5844]"
                }`}
              >
                Fase 2
              </button>
            </div>
          </DialogHeader>

          <div className="rounded-xl border border-[#dcd6be] bg-white p-2.5">
            <PizarraAnimada
              animacion={compiledDrawingAnimation}
              variante="detalle"
              equipment={equipment}
              taskId="pizarra-libre"
              zoneLabel="Pizarra libre · preparación"
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
