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
import {
  TASK_TIPOS,
  resolveTipoId,
  taskTipoMeta,
} from "@/lib/task-taxonomy";
import { FIELD_ZONE_VALUES, fieldZoneLabel } from "@/lib/field-zone";
import { normalizeEquipment } from "@/lib/training-gear";
import { PHASE_META } from "@/lib/taxonomy";
import { saveTask } from "@/app/dashboard/library/actions";
import type {
  LibraryData,
  SubTareaNode,
  TaskCard,
} from "@/components/library/types";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { PizarraAnimada } from "@/components/library/pizarra-animada";
import { seleccionarAnimacion } from "@/lib/animaciones-ejercicio";
import { useToast } from "@/hooks/use-toast";

const GAME_PHASES = [
  { id: "OFFENSIVE", label: "Fase Ofensiva" },
  { id: "OFFENSIVE_TRANSITION", label: "Transición Ofensiva" },
  { id: "SET_PIECE", label: "Balón Parado (ABP)" },
  { id: "DEFENSIVE", label: "Fase Defensiva" },
  { id: "DEFENSIVE_TRANSITION", label: "Transición Defensiva" },
] as const;

const INTENSITY_OPTIONS = [
  {
    id: "LOW",
    label: "Suave",
    dot: "bg-emerald-600",
    active: "border-emerald-500 bg-emerald-50 text-emerald-900",
  },
  {
    id: "MEDIUM",
    label: "Media",
    dot: "bg-amber-500",
    active: "border-amber-400 bg-amber-50 text-amber-900",
  },
  {
    id: "HIGH",
    label: "Alta",
    dot: "bg-rose-600",
    active: "border-rose-500 bg-rose-50 text-rose-900",
  },
] as const;

const FORMATION_STAGES = [
  "Fase de Iniciación (Benjamín y Alevín)",
  "Fase de Desarrollo (Infantil)",
  "Fase de Perfeccionamiento (Cadete y Juvenil 1º año)",
  "Fase de Rendimiento (2º y 3º Juvenil, Filial y Primer Equipo)",
  "Fase de Culminación (Filial y Primer Equipo)",
] as const;

const TRAINING_TOOLS = [
  "Balones",
  "Conos",
  "Vallas",
  "Escalera de coordinación",
  "Picas",
  "Aros",
  "Petos",
  "Balizas",
  "Porterías plegables",
  "Maniquíes",
  "Cuerdas",
  "Colchonetas",
] as const;

const PDF_FIELD_ZONES = [
  "Todo el campo",
  "Medio campo",
  "Campo propio",
  "Campo rival",
  "Tres cuartos",
  "Área propia",
  "Área rival",
  "Banda izquierda",
  "Banda derecha",
  "Carril central",
  "Campo en blanco",
] as const;

type JerseyColor = "amarillo" | "rojo" | "azul" | "negro";
type FieldShapeKind = "pitch" | "rect" | "square" | "circle";

type BoardActor = {
  id: string;
  kind: "propio" | "rival" | "comodin" | "herramienta";
  label: string;
  tool?: string;
  color?: JerseyColor;
  x: number; // 0..100
  y: number; // 0..100
};

type BoardShape = {
  id: string;
  kind: "circle" | "square" | "rect";
  x: number; // 0..100
  y: number; // 0..100
  w: number;
  h: number;
  stroke: string;
};

type BoardArrow = {
  id: string;
  style: "solid" | "dashed";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

type BoardFrame = {
  step: 0 | 1;
  actors: BoardActor[];
  shapes: BoardShape[];
  arrows: BoardArrow[];
};

type DragTarget =
  | { type: "actor"; id: string }
  | { type: "shape"; id: string }
  | { type: "arrow-start"; id: string }
  | { type: "arrow-end"; id: string }
  | null;

function buildInitialBoardActors(
  equipment: string[],
  ownCount: number,
  rivalCount: number,
  jokers: number | "libre",
): BoardActor[] {
  const list: BoardActor[] = [];
  const ownVisible = Math.min(Math.max(ownCount, 1), 11);
  const rivalVisible = Math.min(Math.max(rivalCount, 1), 11);

  for (let i = 0; i < ownVisible; i++) {
    list.push({
      id: `own-${i}`,
      kind: "propio",
      color: "azul",
      label: `${i + 1}`,
      x: 18 + (i % 4) * 12,
      y: 62 + Math.floor(i / 4) * 14,
    });
  }

  for (let i = 0; i < rivalVisible; i++) {
    list.push({
      id: `riv-${i}`,
      kind: "rival",
      color: "rojo",
      label: `R${i + 1}`,
      x: 26 + (i % 4) * 12,
      y: 26 + Math.floor(i / 4) * 14,
    });
  }

  const jokerCount = jokers === "libre" ? 2 : Math.min(jokers, 4);
  for (let i = 0; i < jokerCount; i++) {
    list.push({
      id: `com-${i}`,
      kind: "comodin",
      color: "amarillo",
      label: `C${i + 1}`,
      x: 52 + i * 10,
      y: 48,
    });
  }

  equipment.forEach((tool, idx) => {
    list.push({
      id: `tool-${tool}-${idx}`,
      kind: "herramienta",
      label: tool.slice(0, 3).toUpperCase(),
      tool,
      x: 12 + ((idx * 16) % 76),
      y: 14 + Math.floor(idx / 4) * 26,
    });
  });

  return list;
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
  const toolLower = (actor.tool ?? "").toLowerCase();

  if (actor.kind === "herramienta") {
    if (toolLower.includes("balon")) {
      return (
        <g transform={`translate(${actor.x}, ${cy})`}>
          <circle r="3.4" fill="#ffffff" stroke={isSelected ? "#38bdf8" : "#0f172a"} strokeWidth="0.7" />
          <polygon
            points="0,-1.6 1.5,-0.5 0.9,1.4 -0.9,1.4 -1.5,-0.5"
            fill="#1e1b4b"
          />
        </g>
      );
    }
    if (toolLower.includes("cono")) {
      return (
        <g transform={`translate(${actor.x}, ${cy})`}>
          <polygon
            points="0,-4.2 -3.4,3.1 3.4,3.1"
            fill="#dc2626"
            stroke={isSelected ? "#38bdf8" : "#0f172a"}
            strokeWidth="0.55"
          />
          <polygon points="-1.8,-0.5 1.8,-0.5 2.5,1.3 -2.5,1.3" fill="#ffffff" />
          <rect x="-4" y="2.8" width="8" height="1.1" fill="#1f2937" />
        </g>
      );
    }
    if (toolLower.includes("escalera") || toolLower.includes("valla")) {
      return (
        <g transform={`translate(${actor.x}, ${cy})`}>
          <rect
            x="-6.5"
            y="-2.4"
            width="13"
            height="4.8"
            rx="0.6"
            fill="#f8fafc"
            stroke={isSelected ? "#38bdf8" : "#0f172a"}
            strokeWidth="0.65"
          />
          <line x1="-3.2" y1="-2.4" x2="-3.2" y2="2.4" stroke="#0f172a" strokeWidth="0.55" />
          <line x1="0" y1="-2.4" x2="0" y2="2.4" stroke="#0f172a" strokeWidth="0.55" />
          <line x1="3.2" y1="-2.4" x2="3.2" y2="2.4" stroke="#0f172a" strokeWidth="0.55" />
        </g>
      );
    }
    return (
      <g transform={`translate(${actor.x}, ${cy})`}>
        <rect
          x="-4.5"
          y="-3"
          width="9"
          height="6"
          rx="1.2"
          fill="#0f172a"
          stroke={isSelected ? "#38bdf8" : "#fde047"}
          strokeWidth="0.6"
        />
        <text textAnchor="middle" dy="1" fontSize="2.3" fontWeight="800" fill="#ffffff">
          {actor.label}
        </text>
      </g>
    );
  }

  const jerseyFill =
    actor.color === "amarillo"
      ? "#facc15"
      : actor.color === "rojo"
        ? "#ef4444"
        : actor.color === "negro"
          ? "#111827"
          : "#2563eb";
  const textFill = actor.color === "amarillo" ? "#111827" : "#ffffff";

  if (useSilhouette) {
    return (
      <g transform={`translate(${actor.x}, ${cy})`}>
        {isSelected && (
          <ellipse
            cx="0"
            cy="3.9"
            rx="4.2"
            ry="1.3"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="0.8"
          />
        )}
        {/* Cabeza */}
        <circle cx="0" cy="-3.5" r="1.45" fill="#f4a261" stroke="#0f172a" strokeWidth="0.3" />
        {/* Camiseta / torso */}
        <path
          d="M-2.8,-1.6 L-1.4,-2.1 L1.4,-2.1 L2.8,-1.6 L3.3,0.4 L2.1,0.8 L1.8,2.2 L-1.8,2.2 L-2.1,0.8 L-3.3,0.4 Z"
          fill={jerseyFill}
          stroke="#ffffff"
          strokeWidth="0.35"
        />
        {/* Piernas */}
        <rect x="-1.5" y="2.2" width="1.15" height="2.1" rx="0.3" fill="#f4a261" />
        <rect x="0.35" y="2.2" width="1.15" height="2.1" rx="0.3" fill="#f4a261" />
        <text textAnchor="middle" dy="0.9" fontSize="1.9" fontWeight="900" fill={textFill}>
          {actor.label}
        </text>
      </g>
    );
  }

  return (
    <g transform={`translate(${actor.x}, ${cy})`}>
      <circle
        r="3.4"
        fill={jerseyFill}
        stroke={isSelected ? "#38bdf8" : "#ffffff"}
        strokeWidth={isSelected ? "0.95" : "0.55"}
      />
      <text textAnchor="middle" dy="1.1" fontSize="2.4" fontWeight="800" fill={textFill}>
        {actor.label}
      </text>
    </g>
  );
}

function FieldBaseLines({ fieldShape }: { fieldShape: FieldShapeKind }) {
  if (fieldShape === "square") {
    return (
      <g stroke="rgba(255,255,255,0.72)" fill="none">
        <rect x="24" y="5" width="52" height="52" strokeWidth="0.8" />
        <line x1="50" y1="5" x2="50" y2="57" strokeWidth="0.5" strokeDasharray="1.8 1.4" />
        <circle cx="50" cy="31" r="6.5" strokeWidth="0.5" />
      </g>
    );
  }

  if (fieldShape === "rect") {
    return (
      <g stroke="rgba(255,255,255,0.72)" fill="none">
        <rect x="13" y="9" width="74" height="44" strokeWidth="0.8" />
        <line x1="50" y1="9" x2="50" y2="53" strokeWidth="0.5" strokeDasharray="1.8 1.4" />
        <circle cx="50" cy="31" r="7" strokeWidth="0.5" />
      </g>
    );
  }

  if (fieldShape === "circle") {
    return (
      <g stroke="rgba(255,255,255,0.72)" fill="none">
        <ellipse cx="50" cy="31" rx="34" ry="23" strokeWidth="0.8" />
        <circle cx="50" cy="31" r="8" strokeWidth="0.55" strokeDasharray="1.8 1.4" />
      </g>
    );
  }

  return (
    <g stroke="rgba(255,255,255,0.65)" fill="none">
      <rect x="3" y="3" width="94" height="56" strokeWidth="0.6" />
      <line x1="50" y1="3" x2="50" y2="59" strokeWidth="0.5" />
      <circle cx="50" cy="31" r="8" strokeWidth="0.5" />
      <rect x="3" y="16" width="14" height="30" strokeWidth="0.5" />
      <rect x="83" y="16" width="14" height="30" strokeWidth="0.5" />
    </g>
  );
}

function SectionCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#e3dec8] bg-[#f7f4e8] p-3.5 sm:p-4 space-y-2.5">
      <div>
        <h3 className="text-[11px] font-black uppercase tracking-widest text-[#4b6050]">
          {title}
        </h3>
        {subtitle && (
          <p className="text-[11px] text-[#6c8070] mt-0.5">{subtitle}</p>
        )}
      </div>
      {children}
    </section>
  );
}

function StepperRow({
  label,
  value,
  onChange,
  min = 0,
  max = 30,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#e3dec8] bg-[#f7f4e8] px-3.5 py-2.5">
      <span className="text-sm font-bold text-[#2a4630]">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Restar en ${label}`}
          className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630] hover:bg-cream transition"
        >
          <Minus className="w-4 h-4" aria-hidden />
        </button>
        <span className="min-w-[2.25rem] text-center text-sm font-black text-peel">
          {value}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`Sumar en ${label}`}
          className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630] hover:bg-cream transition"
        >
          <Plus className="w-4 h-4" aria-hidden />
        </button>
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
  const [phases, setPhases] = useState<string[]>(
    task?.phases?.length ? task.phases : ["OFFENSIVE"],
  );
  const [tipoId, setTipoId] = useState(initialTipo);
  const [subTareaId, setSubTareaId] = useState(
    presetSubTareaId ?? task?.subTareaId ?? "",
  );

  const [spaceLengthM, setSpaceLengthM] = useState(
    task?.spaceLengthM ? String(task.spaceLengthM) : "",
  );
  const [spaceWidthM, setSpaceWidthM] = useState(
    task?.spaceWidthM ? String(task.spaceWidthM) : "",
  );
  const [spaceNote, setSpaceNote] = useState(task?.spaceNote ?? "");
  const [videoUrl, setVideoUrl] = useState(task?.videoUrl ?? "");

  const [teamAPlayers, setTeamAPlayers] = useState(task?.playersMin ?? 10);
  const [teamBPlayers, setTeamBPlayers] = useState(task?.playersMax ?? 10);
  const [jokers, setJokers] = useState<number | "libre">("libre");
  const [durationMin, setDurationMin] = useState(task?.durationMin ?? 20);
  const [repetitions, setRepetitions] = useState(task?.repetitions ?? "");

  const [intensity, setIntensity] = useState(task?.intensity ?? "MEDIUM");
  const [definicionTrabajo, setDefinicionTrabajo] = useState(
    task?.definicionTrabajo ?? "",
  );
  const [etapasFormacion, setEtapasFormacion] = useState<string[]>(
    task?.etapasFormacion ?? [],
  );

  const [provocationRules, setProvocationRules] = useState<string[]>(
    task?.rulesOfProvocation ?? [],
  );
  const [provocationDraft, setProvocationDraft] = useState("");

  const [coachingPoints, setCoachingPoints] = useState<string[]>(
    task?.coachingPoints ?? [],
  );
  const [coachingDraft, setCoachingDraft] = useState("");

  const [equipment, setEquipment] = useState<string[]>(
    normalizeEquipment(task?.equipment ?? []),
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

  const [fieldZone, setFieldZone] = useState(
    task?.fieldZoneLabel ?? FIELD_ZONE_VALUES[0] ?? "Todo el campo",
  );
  const [diagramUrl, setDiagramUrl] = useState(task?.diagramUrl ?? "");

  // Forma del campo + estilo de jugador (silueta PPTX o ficha)
  const [fieldShape, setFieldShape] = useState<FieldShapeKind>("rect");
  const [usePlayerSilhouette, setUsePlayerSilhouette] = useState(true);

  const [drawingOpen, setDrawingOpen] = useState(true);
  const [activeStep, setActiveStep] = useState<0 | 1>(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<DragTarget>(null);
  const [boardFrames, setBoardFrames] = useState<[BoardFrame, BoardFrame]>(() => {
    const base = buildInitialBoardActors(
      normalizeEquipment(task?.equipment ?? []),
      task?.playersMin ?? 10,
      task?.playersMax ?? 10,
      "libre",
    );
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
                y: Math.min(92, Math.max(8, a.y + (a.kind === "propio" ? -8 : 4))),
              },
        ),
        shapes: [],
        arrows: [],
      },
    ];
  });
  const boardSvgRef = useRef<SVGSVGElement | null>(null);

  const [animationData, setAnimationData] = useState(
    task?.animationData ?? null,
  );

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
  const availableSubTareas = useMemo(
    () => subTareas.filter((s) => s.family === tipoId),
    [subTareas, tipoId],
  );

  const filteredSubprinciples = useMemo(() => {
    const q = spQuery.trim().toLowerCase();
    if (!q) return subprinciples.slice(0, 12);
    return subprinciples
      .filter(
        (sp) =>
          sp.name.toLowerCase().includes(q) ||
          sp.phase.toLowerCase().includes(q),
      )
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
      players: {
        own: teamAPlayers,
        rival: teamBPlayers,
        jokers,
      },
      actors: frame.actors,
      shapes: frame.shapes,
      arrows: frame.arrows,
    }));

    return {
      ...base,
      source: "editor-drawing-v3",
      zoneLabel: fieldZone,
      fieldShape,
      usePlayerSilhouette,
      equipment,
      frames,
    };
  }, [
    task?.id,
    title,
    objective,
    tipoId,
    phases,
    equipment,
    fieldZone,
    fieldShape,
    usePlayerSilhouette,
    boardFrames,
    spaceLengthM,
    spaceWidthM,
    teamAPlayers,
    teamBPlayers,
    jokers,
  ]);

  useEffect(() => {
    setAnimationData(compiledDrawingAnimation);
  }, [compiledDrawingAnimation]);

  const incorporateSelectedToolsToBoard = () => {
    setDrawingOpen(true);
    setBoardFrames((prev) =>
      prev.map((frame) => {
        const nonTools = frame.actors.filter((a) => a.kind !== "herramienta");
        const existingTools = new Map(
          frame.actors
            .filter((a) => a.kind === "herramienta" && a.tool)
            .map((a) => [a.tool!, a]),
        );

        const syncedTools: BoardActor[] = equipment.map((tool, idx) => {
          const prevTool = existingTools.get(tool);
          if (prevTool) return prevTool;
          return {
            id: `tool-${tool}-${idx}`,
            kind: "herramienta",
            label: tool.slice(0, 3).toUpperCase(),
            tool,
            x: 12 + ((idx * 16) % 76),
            y: 16 + Math.floor(idx / 4) * 26,
          };
        });

        return {
          ...frame,
          actors: [...nonTools, ...syncedTools],
        };
      }) as [BoardFrame, BoardFrame],
    );
    toast({
      title: "Herramientas incorporadas al dibujo",
      description:
        equipment.length > 0
          ? equipment.join(", ")
          : "Sin herramientas marcadas; se mantiene el campo base.",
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
      w: kind === "rect" ? 26 : 16,
      h: kind === "rect" ? 15 : 16,
      stroke: "#fde047",
    };
    setBoardFrames((prev) =>
      prev.map((frame) =>
        frame.step !== activeStep
          ? frame
          : { ...frame, shapes: [...frame.shapes, newShape] },
      ) as [BoardFrame, BoardFrame],
    );
    setSelectedId(id);
  };

  const addArrow = (style: "solid" | "dashed") => {
    const id = `arrow-${style}-${Date.now()}`;
    const newArrow: BoardArrow = {
      id,
      style,
      x1: 30,
      y1: 58,
      x2: 68,
      y2: 34,
    };
    setBoardFrames((prev) =>
      prev.map((frame) =>
        frame.step !== activeStep
          ? frame
          : { ...frame, arrows: [...frame.arrows, newArrow] },
      ) as [BoardFrame, BoardFrame],
    );
    setSelectedId(id);
  };

  const addColoredPlayer = (color: JerseyColor) => {
    const id = `player-${color}-${Date.now()}`;
    const actor: BoardActor = {
      id,
      kind: color === "rojo" ? "rival" : color === "amarillo" ? "comodin" : "propio",
      color,
      label: color[0].toUpperCase(),
      x: 50,
      y: 50,
    };
    setBoardFrames((prev) =>
      prev.map((frame) =>
        frame.step !== activeStep
          ? frame
          : { ...frame, actors: [...frame.actors, actor] },
      ) as [BoardFrame, BoardFrame],
    );
    setSelectedId(id);
  };

  const deleteSelectedElement = () => {
    if (!selectedId) return;
    setBoardFrames((prev) =>
      prev.map((frame) =>
        frame.step !== activeStep
          ? frame
          : {
              ...frame,
              actors: frame.actors.filter((a) => a.id !== selectedId),
              shapes: frame.shapes.filter((s) => s.id !== selectedId),
              arrows: frame.arrows.filter((ar) => ar.id !== selectedId),
            },
      ) as [BoardFrame, BoardFrame],
    );
    setSelectedId(null);
  };

  const syncPlayersToBoard = () => {
    const fresh = buildInitialBoardActors(
      equipment,
      teamAPlayers,
      teamBPlayers,
      jokers,
    );
    setBoardFrames((prev) => [
      {
        step: 0,
        actors: fresh,
        shapes: prev[0].shapes,
        arrows: prev[0].arrows,
      },
      {
        step: 1,
        actors: fresh.map((a) =>
          a.kind === "herramienta"
            ? a
            : {
                ...a,
                x: Math.min(92, Math.max(8, a.x + (a.kind === "propio" ? 10 : 6))),
                y: Math.min(92, Math.max(8, a.y + (a.kind === "propio" ? -8 : 4))),
              },
        ),
        shapes: prev[1].shapes,
        arrows: prev[1].arrows,
      },
    ]);
  };

  const handlePointerMoveBoard = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTarget || !boardSvgRef.current) return;
    const rect = boardSvgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.min(95, Math.max(5, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(95, Math.max(5, ((e.clientY - rect.top) / rect.height) * 100));

    setBoardFrames((prev) =>
      prev.map((frame) => {
        if (frame.step !== activeStep) return frame;
        if (dragTarget.type === "actor") {
          return {
            ...frame,
            actors: frame.actors.map((a) =>
              a.id === dragTarget.id ? { ...a, x, y } : a,
            ),
          };
        }
        if (dragTarget.type === "shape") {
          return {
            ...frame,
            shapes: frame.shapes.map((s) =>
              s.id === dragTarget.id ? { ...s, x, y } : s,
            ),
          };
        }
        if (dragTarget.type === "arrow-start") {
          return {
            ...frame,
            arrows: frame.arrows.map((ar) =>
              ar.id === dragTarget.id ? { ...ar, x1: x, y1: y } : ar,
            ),
          };
        }
        return {
          ...frame,
          arrows: frame.arrows.map((ar) =>
            ar.id === dragTarget.id ? { ...ar, x2: x, y2: y } : ar,
          ),
        };
      }) as [BoardFrame, BoardFrame],
    );
  };

  const toggleInList = (list: string[], value: string) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value];

  const addProvocation = () => {
    const v = provocationDraft.trim();
    if (!v) return;
    setProvocationRules((prev) => [...prev, v]);
    setProvocationDraft("");
  };

  const addCoaching = () => {
    const v = coachingDraft.trim();
    if (!v) return;
    setCoachingPoints((prev) => [...prev, v]);
    setCoachingDraft("");
  };

  const addMaterial = () => {
    const v = materialDraft.trim();
    if (!v) return;
    setMaterials((prev) => [...prev, v]);
    setMaterialDraft("");
  };

  const toggleRecipe = (subPrincipleId: string) => {
    setSelectedRecipes((prev) => {
      const exists = prev.some((r) => r.subPrincipleId === subPrincipleId);
      if (exists) return prev.filter((r) => r.subPrincipleId !== subPrincipleId);
      return [...prev, { subPrincipleId, relevance: 2, usageNote: "" }];
    });
  };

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
        toast({
          title: task ? "Tarea actualizada" : "Tarea creada",
          description: title.trim(),
          duration: 2200,
        });
        router.refresh();
        onClose();
      } else {
        setErrorMsg(res.error ?? "No se pudo guardar la tarea.");
      }
    });
  }

  const currentFrame = boardFrames[activeStep];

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
                <span className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">
                  Largo (m)
                </span>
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
                <span className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">
                  Ancho (m)
                </span>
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
                <button
                  type="button"
                  onClick={() => setTeamAPlayers((v) => Math.max(1, v - 1))}
                  className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" aria-hidden />
                </button>
                <span className="min-w-[2rem] text-center text-sm font-black">{teamAPlayers}</span>
                <button
                  type="button"
                  onClick={() => setTeamAPlayers((v) => Math.min(22, v + 1))}
                  className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" aria-hidden />
                </button>
                <span className="text-xs font-black text-[#6c8070] px-1">VS</span>
                <button
                  type="button"
                  onClick={() => setTeamBPlayers((v) => Math.max(1, v - 1))}
                  className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" aria-hidden />
                </button>
                <span className="min-w-[2rem] text-center text-sm font-black">{teamBPlayers}</span>
                <button
                  type="button"
                  onClick={() => setTeamBPlayers((v) => Math.min(22, v + 1))}
                  className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" aria-hidden />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#e3dec8] bg-[#f7f4e8] px-3.5 py-2.5">
              <span className="text-sm font-bold text-[#2a4630]">Número de comodines</span>
              <button
                type="button"
                onClick={() =>
                  setJokers((prev) =>
                    prev === "libre" ? 1 : prev >= 6 ? "libre" : prev + 1,
                  )
                }
                className="rounded-xl border border-[#d6d0b8] bg-white px-3.5 py-1.5 text-xs font-black text-[#2a4630]"
              >
                {jokers === "libre" ? "libre" : `${jokers} comodines`}
              </button>
            </div>

            <StepperRow
              label="Duración de la tarea (min)"
              value={durationMin}
              onChange={setDurationMin}
              min={5}
              max={120}
            />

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
                    onClick={() =>
                      setEtapasFormacion((prev) => toggleInList(prev, stage))
                    }
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-[#dcd6be] bg-white text-[#3d5844] hover:bg-cream"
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
                onKeyDown={(e) =>
                  e.key === "Enter" && (e.preventDefault(), addProvocation())
                }
                placeholder="ej. «robo en 5s = gol vale doble»"
                className="flex-1 rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2 text-sm text-peel focus:outline-none focus:border-brand-600"
              />
              <button
                type="button"
                onClick={addProvocation}
                aria-label="Añadir regla de provocación"
                className="h-10 w-10 rounded-xl border border-[#d6d0b8] bg
