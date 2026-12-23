export type BoardJerseyColor = "amarillo" | "rojo" | "azul" | "negro" | "blanco" | "verde";
export type BoardKitPattern = "solid" | "stripes";
export type BoardFieldShape = "pitch" | "rect" | "square" | "circle";
export type BoardArrowStyle =
  | "solid"
  | "dashed"
  | "double"
  | "single-start"
  | "single-end"
  | "line"
  | "line-dashed"
  | "line-dotted";

export interface BoardActor {
  id: string;
  kind: "propio" | "rival" | "comodin" | "herramienta";
  label: string;
  tool?: string;
  color?: BoardJerseyColor;
  secondaryColor?: BoardJerseyColor;
  pattern?: BoardKitPattern;
  jerseyNumber?: string;
  x: number;
  y: number;
  scale?: number;
  rotation?: number;
}

export interface BoardShape {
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
}

export interface BoardArrow {
  id: string;
  style: BoardArrowStyle;
  strokeWidth?: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface BoardFrame {
  step: 0 | 1;
  label?: string;
  zone?: string;
  fieldShape?: BoardFieldShape;
  dimensions?: { lengthM: number | null; widthM: number | null };
  players?: { own: number; rival: number; jokers: number | "libre" };
  actors: BoardActor[];
  shapes: BoardShape[];
  arrows: BoardArrow[];
}

export interface BoardAnimationPayload {
  version: 1;
  source: "board-frames-v1";
  mode: "interpolated-frames" | "empty";
  hasContent: boolean;
  zoneLabel: string;
  fieldShape: BoardFieldShape;
  usePlayerSilhouette: false;
  equipment: string[];
  equipmentCounts: Record<string, number>;
  frames: [BoardFrame, BoardFrame];
  /** LA GRABACIÓN (míster 24-12-2026: «para hacer la animación lo que vamos
   *  hacer es grabarla moviendo y así se recrea») — la jugada grabada en vivo
   *  sobre el tapiz, que RECREA el movimiento de las fichas tal cual se hizo.
   *  Opcional: las tareas antiguas siguen animándose por sus dos fases. */
  grabacion?: import("./board-grabacion").GrabacionBoard;
}

export function normalizeBoardStrokeWidth(width?: number): number {
  if (typeof width !== "number" || Number.isNaN(width)) return 0.55;
  return Math.min(2.6, Math.max(0.18, Number(width.toFixed(2))));
}

export function hasBoardFrameContent(frames: ReadonlyArray<BoardFrame>): boolean {
  return frames.some(
    (f) => f.actors.length > 0 || f.shapes.length > 0 || f.arrows.length > 0,
  );
}

export function isBoardAnimationPayload(value: unknown): value is BoardAnimationPayload {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<BoardAnimationPayload>;
  return (
    candidate.source === "board-frames-v1" &&
    Array.isArray(candidate.frames) &&
    candidate.frames.length === 2
  );
}

export function extractFramesFromAnimation(
  animationData: unknown,
  fallbackFrames: [BoardFrame, BoardFrame],
): [BoardFrame, BoardFrame] {
  if (!isBoardAnimationPayload(animationData)) return fallbackFrames;
  const [f0, f1] = animationData.frames;
  return [
    {
      step: 0,
      label: f0.label ?? "Fase 1 · Disposición",
      zone: f0.zone,
      fieldShape: f0.fieldShape,
      dimensions: f0.dimensions,
      players: f0.players,
      actors: Array.isArray(f0.actors) ? f0.actors : [],
      shapes: Array.isArray(f0.shapes) ? f0.shapes : [],
      arrows: Array.isArray(f0.arrows) ? f0.arrows : [],
    },
    {
      step: 1,
      label: f1.label ?? "Fase 2 · Evolución",
      zone: f1.zone,
      fieldShape: f1.fieldShape,
      dimensions: f1.dimensions,
      players: f1.players,
      actors: Array.isArray(f1.actors) ? f1.actors : [],
      shapes: Array.isArray(f1.shapes) ? f1.shapes : [],
      arrows: Array.isArray(f1.arrows) ? f1.arrows : [],
    },
  ];
}

export function compileBoardAnimation(params: {
  frames: [BoardFrame, BoardFrame];
  zoneLabel: string;
  fieldShape: BoardFieldShape;
  equipment: string[];
  equipmentCounts: Record<string, number>;
  spaceLengthM: string;
  spaceWidthM: string;
  teamAPlayers: number;
  teamBPlayers: number;
  jokers: number | "libre";
  /** La grabación en vivo del tapiz (opcional): viaja tal cual al payload.
   *  La validación de verdad la hace parseGrabacion al guardar. */
  grabacion?: import("./board-grabacion").GrabacionBoard;
}): BoardAnimationPayload {
  const hasContent = hasBoardFrameContent(params.frames);
  const dims = {
    lengthM: params.spaceLengthM ? Number(params.spaceLengthM) : null,
    widthM: params.spaceWidthM ? Number(params.spaceWidthM) : null,
  };
  const players = {
    own: params.teamAPlayers,
    rival: params.teamBPlayers,
    jokers: params.jokers,
  };

  const normalizedFrames: [BoardFrame, BoardFrame] = [
    {
      ...params.frames[0],
      step: 0,
      label: "Fase 1 · Disposición",
      zone: params.zoneLabel,
      fieldShape: params.fieldShape,
      dimensions: dims,
      players,
      arrows: params.frames[0].arrows.map((ar) => ({
        ...ar,
        strokeWidth: normalizeBoardStrokeWidth(ar.strokeWidth),
      })),
    },
    {
      ...params.frames[1],
      step: 1,
      label: "Fase 2 · Evolución",
      zone: params.zoneLabel,
      fieldShape: params.fieldShape,
      dimensions: dims,
      players,
      arrows: params.frames[1].arrows.map((ar) => ({
        ...ar,
        strokeWidth: normalizeBoardStrokeWidth(ar.strokeWidth),
      })),
    },
  ];

  return {
    version: 1,
    source: "board-frames-v1",
    mode: hasContent ? "interpolated-frames" : "empty",
    hasContent,
    zoneLabel: params.zoneLabel,
    fieldShape: params.fieldShape,
    usePlayerSilhouette: false,
    equipment: params.equipment,
    equipmentCounts: params.equipmentCounts,
    frames: normalizedFrames,
    ...(params.grabacion ? { grabacion: params.grabacion } : {}),
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngleShortest(a = 0, b = 0, t: number): number {
  const diff = ((((b - a) % 360) + 540) % 360) - 180;
  return a + diff * t;
}

export function interpolateBoardFrame(
  frameA: BoardFrame,
  frameB: BoardFrame,
  rawT: number,
): { actors: BoardActor[]; shapes: BoardShape[]; arrows: BoardArrow[] } {
  const t = Math.min(1, Math.max(0, rawT));

  const mapBActors = new Map(frameB.actors.map((a) => [a.id, a]));
  const seenActorIds = new Set<string>();
  const actors: BoardActor[] = [];

  for (const a of frameA.actors) {
    seenActorIds.add(a.id);
    const b = mapBActors.get(a.id);
    if (!b) {
      actors.push(a);
      continue;
    }
    actors.push({
      ...b,
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      scale: lerp(a.scale ?? 1, b.scale ?? 1, t),
      rotation: lerpAngleShortest(a.rotation ?? 0, b.rotation ?? 0, t),
    });
  }
  for (const b of frameB.actors) {
    if (!seenActorIds.has(b.id)) actors.push(b);
  }

  const mapBShapes = new Map(frameB.shapes.map((s) => [s.id, s]));
  const seenShapeIds = new Set<string>();
  const shapes: BoardShape[] = [];

  for (const s of frameA.shapes) {
    seenShapeIds.add(s.id);
    const b = mapBShapes.get(s.id);
    if (!b) {
      shapes.push(s);
      continue;
    }
    shapes.push({
      ...b,
      x: lerp(s.x, b.x, t),
      y: lerp(s.y, b.y, t),
      w: lerp(s.w, b.w, t),
      h: lerp(s.h, b.h, t),
      rotation: lerpAngleShortest(s.rotation ?? 0, b.rotation ?? 0, t),
    });
  }
  for (const b of frameB.shapes) {
    if (!seenShapeIds.has(b.id)) shapes.push(b);
  }

  const mapBArrows = new Map(frameB.arrows.map((ar) => [ar.id, ar]));
  const seenArrowIds = new Set<string>();
  const arrows: BoardArrow[] = [];

  for (const ar of frameA.arrows) {
    seenArrowIds.add(ar.id);
    const b = mapBArrows.get(ar.id);
    if (!b) {
      arrows.push(ar);
      continue;
    }
    arrows.push({
      ...b,
      strokeWidth: lerp(
        normalizeBoardStrokeWidth(ar.strokeWidth),
        normalizeBoardStrokeWidth(b.strokeWidth),
        t,
      ),
      x1: lerp(ar.x1, b.x1, t),
      y1: lerp(ar.y1, b.y1, t),
      x2: lerp(ar.x2, b.x2, t),
      y2: lerp(ar.y2, b.y2, t),
    });
  }
  for (const b of frameB.arrows) {
    if (!seenArrowIds.has(b.id)) arrows.push(b);
  }

  return { actors, shapes, arrows };
}
