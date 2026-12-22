"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Circle,
  Download,
  FileText,
  Loader2,
  Minus,
  MonitorPlay,
  Move,
  MoveRight,
  Plus,
  RectangleHorizontal,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { TASK_TIPOS, canonicalFamilyId, resolveTipoId, taskTipoMeta } from "@/lib/task-taxonomy";
import { FIELD_ZONE_VALUES, fieldZoneLabel } from "@/lib/field-zone";
import { normalizeEquipment } from "@/lib/training-gear";
import { saveTask } from "@/app/dashboard/library/actions";
import { buildPdfFillFromDraft } from "@/lib/task-pdf-fill";
import type { ExtractedTaskDraft } from "@/lib/task-pdf-import";
import type { LibraryData, SubTareaNode, TaskCard } from "@/components/library/types";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PizarraAnimada } from "@/components/library/pizarra-animada";
import { useToast } from "@/hooks/use-toast";
import {
  ARROW_STYLE_OPTIONS,
  BOARD_TOOLS,
  DEFAULT_ARROW_STROKE_WIDTH,
  TRAINING_TOOLS,
  arrowStyleDashArray,
  isDashedArrowStyle,
  isDottedArrowStyle,
  isLineArrowStyle,
  resolveBoardToolId,
  type ArrowStyleKind,
} from "@/lib/board-tools";
import {
  compileBoardAnimation,
  extractFramesFromAnimation,
  normalizeBoardStrokeWidth,
  type BoardActor,
  type BoardArrow,
  type BoardFieldShape,
  type BoardFrame,
  type BoardJerseyColor,
  type BoardKitPattern,
} from "@/lib/board-animation";
import {
  ACTOR_SCALE_PRESETS,
  ARROW_STROKE_PRESETS,
  ActorGlyph,
  FieldBaseLines,
  KIT_PALETTE,
  SHAPE_FILL_PALETTE,
  SHAPE_OPACITY_PRESETS,
  SHAPE_SIZE_PRESETS,
  STROKE_LABELS,
  ToolPreviewIcon,
} from "@/components/library/board-glyphs";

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

function normalizeEditorStrokeWidth(width?: number): number {
  if (typeof width !== "number" || Number.isNaN(width)) {
    return Math.min(DEFAULT_ARROW_STROKE_WIDTH, normalizeBoardStrokeWidth(0.55));
  }
  return normalizeBoardStrokeWidth(width);
}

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
  // Hasta 6 comodines (el mismo techo que marca el selector − / +) y en
  // parrilla de 4 en fila: con 5 o 6 ya no se salen del tapiz.
  const jokerCount = jokers === "libre" ? 2 : Math.min(Math.max(jokers, 0), 6);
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
      x: 52 + (i % 4) * 12,
      y: 48 + Math.floor(i / 4) * 11,
      scale: 1,
      rotation: 0,
    });
  }
  return [...list, ...buildToolActors(equipmentCounts, 0)];
}

function SlideFieldBlock({
  label,
  hint,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`border-b border-[#1c2b36] bg-white px-3.5 py-2.5 last:border-b-0 ${className}`}>
      <div className="flex items-baseline justify-between gap-2 mb-1">
        <span className="text-[10px] font-black uppercase tracking-widest text-[#1c2b36]">{label}</span>
        {hint && <span className="text-[10px] text-[#6c8070]">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export function TaskEditor({
  task,
  presetTipo,
  presetSubTareaId,
  lockClassification = false,
  subTareas,
  subprinciples,
  platform,
  canImportPdf = false,
  onClose,
}: {
  task: TaskCard | null;
  presetTipo?: string;
  presetSubTareaId?: string;
  lockClassification?: boolean;
  subTareas: SubTareaNode[];
  subprinciples: LibraryData["subprinciples"];
  platform: boolean;
  /** Generación desde PDF (API Gemini): solo tareas NUEVAS y solo para los
      roles que la vista decida (hoy COACH_ADMIN y PLATFORM_ADMIN; mañana,
      cuando el míster lo pida, podrá afearse a cualquier lista de usuarios). */
  canImportPdf?: boolean;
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
  const [videoUrl] = useState(task?.videoUrl ?? "");

  // Equipos del ejercicio (míster 21-12-2026): CADA equipo con su propio −
  // y +, y «+ Equipo» hasta 4 máximo («9v11», «7v7v7», «6v6v6v6»). Tareas
  // legadas sin teamSizes → los dos equipos clásicos de siempre.
  const [teamSizes, setTeamSizes] = useState<number[]>(() => {
    const saved = (task?.teamSizes ?? []).filter((n) => Number.isFinite(n) && n >= 1);
    if (saved.length >= 2) return saved.slice(0, 4);
    return [task?.playersMin ?? 10, task?.playersMax ?? task?.playersMin ?? 10];
  });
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

  const [materials] = useState<string[]>(task?.materials ?? []);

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

  const [fieldZone] = useState(task?.fieldZoneLabel ?? FIELD_ZONE_VALUES[0] ?? "Todo el campo");
  const [diagramUrl] = useState(task?.diagramUrl ?? "");
  const [fieldShape, setFieldShape] = useState<BoardFieldShape>(() => {
    const anim = task?.animationData as { fieldShape?: BoardFieldShape } | null | undefined;
    return anim?.fieldShape ?? "rect";
  });
  const [arrowStyleDraft, setArrowStyleDraft] = useState<ArrowStyleKind>("solid");
  const [arrowStrokeDraft, setArrowStrokeDraft] = useState<number>(0.55);

  const [drawingOpen, setDrawingOpen] = useState(true);
  const [animationModalOpen, setAnimationModalOpen] = useState(false);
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
    const fallback: [BoardFrame, BoardFrame] = [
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
    return extractFramesFromAnimation(task?.animationData, fallback);
  });

  const boardSvgRef = useRef<SVGSVGElement | null>(null);

  const [selectedRecipes] = useState<
    Array<{ subPrincipleId: string; relevance: number; usageNote?: string }>
  >(
    task?.recipes?.map((r) => ({
      subPrincipleId: r.subPrincipleId,
      relevance: r.relevance,
      usageNote: r.usageNote ?? "",
    })) ?? [],
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // ---------------------------------------------------------------------
  // GENERAR DESDE PDF (míster 22-12-2026): el botón vive en este editor;
  // la API analiza el PDF y la tarea se RELLENA AQUÍ, como si se escribiera
  // a mano pero la hace el API. La ruta de biblioteca (clase/sub-tarea) NO
  // se toca: el editor ya está abierto en la ruta exacta del árbol y la
  // tarea se guarda YA ORDENADA en ese sitio.
  // ---------------------------------------------------------------------
  const [pdfOpen, setPdfOpen] = useState(false);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfTasks, setPdfTasks] = useState<ExtractedTaskDraft[]>([]);
  const [pdfMeta, setPdfMeta] = useState<{ fileName: string; pageCount: number } | null>(null);

  const canGeneratePdf = canImportPdf && !task;

  function resetPdfPanel() {
    setPdfFile(null);
    setPdfError(null);
    setPdfTasks([]);
    setPdfMeta(null);
  }

  async function handlePdfExtract() {
    if (!pdfFile) {
      setPdfError("Selecciona primero un PDF.");
      return;
    }
    setPdfError(null);
    setPdfBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", pdfFile);
      const res = await fetch("/api/tasks/import-pdf", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        import?: { fileName: string; pageCount: number; tasks: ExtractedTaskDraft[] };
      } | null;
      if (!res.ok || !data?.ok || !data.import) {
        setPdfError(data?.error ?? "No se pudo analizar el PDF. Inténtalo de nuevo.");
        return;
      }
      if (!data.import.tasks?.length) {
        setPdfError("La IA no detectó tareas en ese PDF. Prueba con otra página u otro documento.");
        return;
      }
      setPdfMeta({ fileName: data.import.fileName, pageCount: data.import.pageCount });
      setPdfTasks(data.import.tasks);
    } catch {
      setPdfError("Error de red al analizar el PDF.");
    } finally {
      setPdfBusy(false);
    }
  }

  function handlePdfApply(draft: ExtractedTaskDraft) {
    const { fill, notes } = buildPdfFillFromDraft(draft, {
      hasPresetRoute: Boolean(presetTipo || presetSubTareaId),
    });
    setTitle(fill.title);
    setObjective(fill.objective);
    setDefinicionTrabajo(fill.definicionTrabajo);
    setDurationMin(fill.durationMin);
    if (fill.teamSizes) setTeamSizes(fill.teamSizes);
    if (fill.spaceLengthM !== null) setSpaceLengthM(String(fill.spaceLengthM));
    if (fill.spaceWidthM !== null) setSpaceWidthM(String(fill.spaceWidthM));
    if (fill.spaceNote) setSpaceNote(fill.spaceNote);
    setCoachingPoints(fill.coachingPoints);
    setProvocationRules(fill.rulesOfProvocation);
    if (fill.phases) setPhases(fill.phases);
    if (fill.familySuggestion && !presetTipo) setTipoId(fill.familySuggestion);
    // ANIMACIÓN DEL PDF (míster 22-12-2026): el dibujo extraído llega ya
    // convertido a las DOS fases de la pizarra → la animación queda VISTA y
    // EDITABLE en el tapiz ANTES de guardar y viaja por el MISMO camino que la
    // pizarra manual (compileBoardAnimation → Task.animationData). Solo tareas
    // NUEVAS: el botón «Generar desde PDF» ya exige canImportPdf && !task, así
    // que este relleno jamás pisa la pizarra de una tarea existente.
    if (fill.boardFrames) {
      setBoardFrames(fill.boardFrames);
      setActiveStep(0);
      setSelectedId(null);
    }
    setPdfOpen(false);
    resetPdfPanel();
    toast({
      title: "Tarea generada desde el PDF",
      description: notes.length ? notes.join(" · ") : "Revisa los campos y crea la tarea.",
      duration: 7000,
    });
  }

  void fieldZoneOptions;
  void subprinciples;

  const currentTipoMeta = taskTipoMeta(tipoId) ?? TASK_TIPOS[0];
  // Comparación CANONICALIZADA: los nodos del árbol llegan con el id de la
  // SECCIÓN (p. ej. «fase_ofensiva», «coordinacion») y el tipo vigente es el
  // id de TASK_TIPOS («fase-ofensiva») — sin canonicalizar, el desplegable de
  // sub-tareas salía VACÍO en todos los tipos cuyo id lleva guion.
  const tipoCanon = canonicalFamilyId(tipoId);
  const availableSubTareas = useMemo(
    () => subTareas.filter((s) => canonicalFamilyId(s.family) === tipoCanon),
    [subTareas, tipoCanon],
  );
  const selectedSubTarea = useMemo(
    () => subTareas.find((s) => s.id === subTareaId) ?? null,
    [subTareas, subTareaId],
  );

  const compiledDrawingAnimation = useMemo(
    () =>
      compileBoardAnimation({
        frames: boardFrames,
        zoneLabel: fieldZone,
        fieldShape,
        equipment,
        equipmentCounts,
        spaceLengthM,
        spaceWidthM,
        teamAPlayers: teamSizes[0],
        teamBPlayers: teamSizes[1] ?? teamSizes[0],
        jokers,
      }),
    [
      boardFrames,
      fieldZone,
      fieldShape,
      equipment,
      equipmentCounts,
      spaceLengthM,
      spaceWidthM,
      teamSizes,
      jokers,
    ],
  );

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
      title: "Herramientas incorporadas al tapiz",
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
    const normalized = normalizeEditorStrokeWidth(width);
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

  const syncPlayersToBoard = () => {
    const fresh = buildInitialBoardActors(
      equipmentCounts,
      teamSizes[0],
      teamSizes[1] ?? teamSizes[0],
      jokers,
    );
    setBoardFrames((prev) => [
      { ...prev[0], step: 0, actors: fresh },
      {
        ...prev[1],
        step: 1,
        actors: fresh.map((a) =>
          a.kind === "herramienta"
            ? a
            : {
                ...a,
                x: Math.min(92, Math.max(8, a.x + (a.kind === "propio" ? 10 : 6))),
                y: Math.min(88, Math.max(14, a.y + (a.kind === "propio" ? -8 : 4))),
              },
        ),
      },
    ]);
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

  const toggleInList = (list: string[], value: string) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
  const addProvocation = () => {
    if (!provocationDraft.trim()) return;
    setProvocationRules((p) => [...p, provocationDraft.trim()]);
    setProvocationDraft("");
  };
  const addCoaching = () => {
    if (!coachingDraft.trim()) return;
    setCoachingPoints((p) => [...p, coachingDraft.trim()]);
    setCoachingDraft("");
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
      playersMin: Math.min(...teamSizes),
      playersMax: Math.max(...teamSizes),
      teamSizes,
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
  const selectedActor = currentFrame.actors.find((a) => a.id === selectedId) ?? null;
  const selectedPlayerActor = selectedActor && selectedActor.kind !== "herramienta" ? selectedActor : null;
  const selectedShape = currentFrame.shapes.find((s) => s.id === selectedId) ?? null;
  const selectedArrow = currentFrame.arrows.find((ar) => ar.id === selectedId) ?? null;
  const activeArrowStroke = normalizeEditorStrokeWidth(selectedArrow?.strokeWidth ?? arrowStrokeDraft);
  const markerScale = Math.max(0.65, Math.min(1.25, activeArrowStroke / 0.55));
  // Lo que se va a añadir con el botón principal: flecha (con cabeza) o recta (línea pura).
  const nextStyleIsLine = isLineArrowStyle(selectedArrow?.style ?? arrowStyleDraft);

  return (
    <>
      <Sheet open onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side="bottom"
          className="bg-[#f4f1e6] border-[#1c2b36] rounded-t-2xl h-[96vh] max-h-[96vh] overflow-y-auto px-3 sm:px-5 pb-8 pt-3"
        >
          <SheetHeader className="text-left pb-2.5 border-b border-[#1c2b36]/25 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle className="text-lg sm:text-xl font-black uppercase tracking-tight text-peel">
                  {task ? "Editar tarea" : "Nueva tarea"}
                </SheetTitle>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2a4630] text-white px-2.5 py-0.5 text-[11px] font-bold">
                  <span aria-hidden>{currentTipoMeta.emoji}</span>
                  <span>Clase: {currentTipoMeta.name}</span>
                </span>
              </div>
              <SheetDescription className="text-xs text-[#4b6050]">
                Formato diapositiva: datos a la izquierda y tapiz + herramientas integradas a la derecha.
              </SheetDescription>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {canGeneratePdf && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={pdfBusy}
                  onClick={() => {
                    resetPdfPanel();
                    setPdfOpen(true);
                  }}
                  title="La IA lee un PDF de tareas y rellena este formulario por ti"
                  className="rounded-xl border-brand-600/50 bg-brand-600/10 text-brand-700 hover:bg-brand-600/20 font-bold"
                >
                  <Sparkles className="w-4 h-4 mr-1.5" aria-hidden />
                  Generar desde PDF
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="rounded-xl border-[#1c2b36]/40 bg-white text-[#2a4630] font-bold"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                form="slide-task-form"
                disabled={busy}
                className="rounded-xl bg-brand-600 hover:bg-brand text-white font-black px-5"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
                ) : task ? (
                  "Guardar cambios"
                ) : (
                  "Crear tarea"
                )}
              </Button>
            </div>
          </SheetHeader>

          <form id="slide-task-form" onSubmit={handleSubmit} className="mt-3 space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 rounded-xl border-2 border-[#1c2b36] bg-white p-3">
              <label
                className={
                  lockClassification && !task ? "lg:col-span-7 block space-y-1" : "lg:col-span-6 block space-y-1"
                }
              >
                <span className="text-[10px] font-black uppercase tracking-widest text-[#1c2b36]">
                  Título de la tarea
                </span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ej. «Salida de balón 4+3 bajo presión media»"
                  className="w-full rounded-lg border border-[#d6d0b8] bg-[#fcfaf3] px-3 py-2 text-sm font-bold text-peel focus:outline-none focus:border-brand-600"
                />
              </label>

              {lockClassification && !task ? (
                <div className="lg:col-span-5 flex flex-col justify-center rounded-lg border border-[#d6d0b8] bg-[#fcfaf3] px-3 py-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">
                    Ubicación asignada
                  </span>
                  <p className="text-xs font-black text-[#1c2b36]">
                    {currentTipoMeta.emoji} {currentTipoMeta.name}
                    {selectedSubTarea ? ` · ${selectedSubTarea.name}` : ""}
                  </p>
                </div>
              ) : (
                <>
                  <label className="lg:col-span-3 block space-y-1">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#1c2b36]">
                      Clase / tipo de tarea
                    </span>
                    <select
                      value={tipoId}
                      onChange={(e) => {
                        setTipoId(e.target.value);
                        setSubTareaId("");
                      }}
                      className="w-full rounded-lg border border-[#d6d0b8] bg-[#fcfaf3] px-2.5 py-2 text-xs font-bold text-peel focus:outline-none focus:border-brand-600"
                    >
                      {TASK_TIPOS.map((tipo) => (
                        <option key={tipo.id} value={tipo.id}>
                          {tipo.emoji} {tipo.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="lg:col-span-3 block space-y-1">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#1c2b36]">
                      Sub-tarea
                    </span>
                    <select
                      value={subTareaId}
                      onChange={(e) => setSubTareaId(e.target.value)}
                      className="w-full rounded-lg border border-[#d6d0b8] bg-[#fcfaf3] px-2.5 py-2 text-xs font-semibold text-peel focus:outline-none focus:border-brand-600"
                    >
                      <option value="">— Sin sub-tarea —</option>
                      {availableSubTareas.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
              <div className="xl:col-span-5 border-2 border-[#1c2b36] bg-white overflow-hidden flex flex-col">
                <SlideFieldBlock label="Objetivo">
                  <textarea
                    rows={2}
                    value={objective}
                    onChange={(e) => setObjective(e.target.value)}
                    placeholder="Objetivo principal de la tarea..."
                    className="w-full rounded-lg border border-[#e3dec8] bg-[#fcfaf3] px-2.5 py-1.5 text-xs text-peel focus:outline-none focus:border-brand-600"
                  />
                </SlideFieldBlock>

                <SlideFieldBlock label="Descripción / Definición del trabajo">
                  <textarea
                    rows={3}
                    value={definicionTrabajo}
                    onChange={(e) => setDefinicionTrabajo(e.target.value)}
                    placeholder="Qué es este trabajo, organización y dinámica..."
                    className="w-full rounded-lg border border-[#e3dec8] bg-[#fcfaf3] px-2.5 py-1.5 text-xs text-peel focus:outline-none focus:border-brand-600"
                  />
                </SlideFieldBlock>

                <SlideFieldBlock label="Reglas de provocación">
                  <div className="flex gap-1.5">
                    <input
                      value={provocationDraft}
                      onChange={(e) => setProvocationDraft(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addProvocation())}
                      placeholder="ej. «robo en 5s = gol vale doble»"
                      className="flex-1 rounded-lg border border-[#e3dec8] bg-[#fcfaf3] px-2.5 py-1.5 text-xs text-peel focus:outline-none focus:border-brand-600"
                    />
                    <button
                      type="button"
                      onClick={addProvocation}
                      aria-label="Añadir regla"
                      className="h-8 w-8 rounded-lg border border-[#d6d0b8] bg-[#f7f4e8] flex items-center justify-center text-[#2a4630]"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden />
                    </button>
                  </div>
                  {provocationRules.length > 0 && (
                    <ul className="mt-1.5 space-y-1">
                      {provocationRules.map((item, idx) => (
                        <li
                          key={`${item}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded bg-[#f7f4e8] px-2 py-1 text-[11px] font-semibold text-peel"
                        >
                          <span>{item}</span>
                          <button
                            type="button"
                            onClick={() => setProvocationRules((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            <X className="w-3 h-3" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </SlideFieldBlock>

                <SlideFieldBlock label="Puntuación / Evaluación del entrenador">
                  <div className="flex gap-1.5">
                    <input
                      value={coachingDraft}
                      onChange={(e) => setCoachingDraft(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addCoaching())}
                      placeholder="ej. «ángulos de pase > 45°»"
                      className="flex-1 rounded-lg border border-[#e3dec8] bg-[#fcfaf3] px-2.5 py-1.5 text-xs text-peel focus:outline-none focus:border-brand-600"
                    />
                    <button
                      type="button"
                      onClick={addCoaching}
                      aria-label="Añadir evaluación"
                      className="h-8 w-8 rounded-lg border border-[#d6d0b8] bg-[#f7f4e8] flex items-center justify-center text-[#2a4630]"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden />
                    </button>
                  </div>
                  {coachingPoints.length > 0 && (
                    <ul className="mt-1.5 space-y-1">
                      {coachingPoints.map((item, idx) => (
                        <li
                          key={`${item}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded bg-[#f7f4e8] px-2 py-1 text-[11px] font-semibold text-peel"
                        >
                          <span>{item}</span>
                          <button
                            type="button"
                            onClick={() => setCoachingPoints((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            <X className="w-3 h-3" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </SlideFieldBlock>

                <div className="grid grid-cols-1 sm:grid-cols-3 border-b border-[#1c2b36]">
                  <div className="p-2.5 border-b sm:border-b-0 sm:border-r border-[#1c2b36] space-y-1.5">
                    <span className="block text-[10px] font-black uppercase tracking-widest text-[#1c2b36]">
                      Espacio
                    </span>
                    <div className="grid grid-cols-2 gap-1">
                      <input
                        type="number"
                        min={0}
                        value={spaceLengthM}
                        onChange={(e) => setSpaceLengthM(e.target.value)}
                        placeholder="Largo m"
                        className="rounded border border-[#e3dec8] bg-[#fcfaf3] px-1.5 py-1 text-[11px] font-bold"
                      />
                      <input
                        type="number"
                        min={0}
                        value={spaceWidthM}
                        onChange={(e) => setSpaceWidthM(e.target.value)}
                        placeholder="Ancho m"
                        className="rounded border border-[#e3dec8] bg-[#fcfaf3] px-1.5 py-1 text-[11px] font-bold"
                      />
                    </div>
                    <input
                      value={spaceNote}
                      onChange={(e) => setSpaceNote(e.target.value)}
                      placeholder="Nota espacio"
                      className="w-full rounded border border-[#e3dec8] bg-[#fcfaf3] px-1.5 py-1 text-[11px]"
                    />
                  </div>

                  <div className="p-2.5 border-b sm:border-b-0 sm:border-r border-[#1c2b36] space-y-1.5">
                    <span className="block text-[10px] font-black uppercase tracking-widest text-[#1c2b36]">
                      Tiempo
                    </span>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setDurationMin((v) => Math.max(5, v - 5))}
                        className="h-6 w-6 rounded border border-[#d6d0b8] bg-[#f7f4e8] flex items-center justify-center"
                      >
                        <Minus className="w-3 h-3" aria-hidden />
                      </button>
                      <span className="text-xs font-black text-peel">{durationMin}′</span>
                      <button
                        type="button"
                        onClick={() => setDurationMin((v) => Math.min(120, v + 5))}
                        className="h-6 w-6 rounded border border-[#d6d0b8] bg-[#f7f4e8] flex items-center justify-center"
                      >
                        <Plus className="w-3 h-3" aria-hidden />
                      </button>
                    </div>
                    <input
                      value={repetitions}
                      onChange={(e) => setRepetitions(e.target.value)}
                      placeholder="Series (ej. 3×6′)"
                      className="w-full rounded border border-[#e3dec8] bg-[#fcfaf3] px-1.5 py-1 text-[11px]"
                    />
                  </div>

                  <div className="p-2.5 space-y-1.5">
                    <span className="block text-[10px] font-black uppercase tracking-widest text-[#1c2b36]">
                      Jugadores
                    </span>
                    {/* Míster 21-12-2026: CADA equipo con su PROPIO − y +
                        (antes un solo −/＋ movía un equipo cada uno), y hasta
                        4 equipos con «+ Equipo». */}
                    {teamSizes.map((size, idx) => (
                      <div
                        key={`equipo-${idx}`}
                        className="flex items-center justify-between gap-1"
                      >
                        <span className="text-[10px] font-bold text-[#3d5844]">
                          Eq. {idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Quitar jugador al equipo ${idx + 1}`}
                            onClick={() =>
                              setTeamSizes((prev) =>
                                prev.map((v, i) => (i === idx ? Math.max(1, v - 1) : v)),
                              )
                            }
                            className="h-6 w-6 rounded border border-[#d6d0b8] bg-[#f7f4e8] flex items-center justify-center"
                          >
                            <Minus className="w-3 h-3" aria-hidden />
                          </button>
                          <span className="text-[11px] font-black w-4 text-center">
                            {size}
                          </span>
                          <button
                            type="button"
                            aria-label={`Añadir jugador al equipo ${idx + 1}`}
                            onClick={() =>
                              setTeamSizes((prev) =>
                                prev.map((v, i) => (i === idx ? Math.min(22, v + 1) : v)),
                              )
                            }
                            className="h-6 w-6 rounded border border-[#d6d0b8] bg-[#f7f4e8] flex items-center justify-center"
                          >
                            <Plus className="w-3 h-3" aria-hidden />
                          </button>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center gap-1">
                      {teamSizes.length < 4 && (
                        <button
                          type="button"
                          onClick={() =>
                            setTeamSizes((prev) => [
                              ...prev,
                              Math.min(22, Math.max(1, prev[prev.length - 1] ?? 7)),
                            ])
                          }
                          className="flex-1 rounded border border-dashed border-[#2a4630]/60 bg-[#f7f4e8] px-1.5 py-1 text-[10px] font-black text-[#2a4630]"
                        >
                          + Equipo ({teamSizes.length}/4)
                        </button>
                      )}
                      {teamSizes.length > 2 && (
                        <button
                          type="button"
                          aria-label="Quitar el último equipo"
                          onClick={() => setTeamSizes((prev) => prev.slice(0, -1))}
                          className="rounded border border-[#d6d0b8] bg-white px-1.5 py-1 text-[10px] font-black text-[#6c8070]"
                        >
                          − Equipo
                        </button>
                      )}
                    </div>
                    {/* Comodines: menos / contador / más — «libre» equivale a 2 en el
                        tapiz, por eso el primer toque revela 1 (−) o 3 (+) */}
                    <div className="flex items-center gap-1">
                      <span className="flex-1 pl-1 text-[10px] font-black text-[#2a4630]">
                        Comodines:
                      </span>
                      <button
                        type="button"
                        aria-label="Quitar un comodín"
                        onClick={() =>
                          setJokers((prev) => (prev === "libre" ? 1 : Math.max(0, prev - 1)))
                        }
                        className="h-6 w-6 rounded border border-[#d6d0b8] bg-[#f7f4e8] flex items-center justify-center"
                      >
                        <Minus className="w-3 h-3" aria-hidden />
                      </button>
                      <span className="text-[11px] font-black w-5 text-center" aria-live="polite">
                        {jokers === "libre" ? "libre" : jokers}
                      </span>
                      <button
                        type="button"
                        aria-label="Añadir un comodín"
                        onClick={() =>
                          setJokers((prev) => (prev === "libre" ? 3 : Math.min(6, prev + 1)))
                        }
                        className="h-6 w-6 rounded border border-[#d6d0b8] bg-[#f7f4e8] flex items-center justify-center"
                      >
                        <Plus className="w-3 h-3" aria-hidden />
                      </button>
                    </div>
                  </div>
                </div>

                <SlideFieldBlock label="Trabajo · Fases, intensidad y etapas">
                  <div className="flex flex-wrap gap-1 mb-2">
                    {GAME_PHASES.map((gp) => {
                      const active = phases.includes(gp.id);
                      return (
                        <button
                          key={gp.id}
                          type="button"
                          onClick={() => setPhases((prev) => toggleInList(prev, gp.id))}
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                            active
                              ? "border-brand-600 bg-brand-600 text-white"
                              : "border-[#e3dec8] bg-[#fcfaf3] text-[#2a4630]"
                          }`}
                        >
                          {gp.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {INTENSITY_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setIntensity(opt.id)}
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold inline-flex items-center gap-1 ${
                          intensity === opt.id ? opt.active : "border-[#e3dec8] bg-[#fcfaf3] text-[#3d5844]"
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${opt.dot}`} />
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {FORMATION_STAGES.map((stage) => {
                      const active = etapasFormacion.includes(stage);
                      return (
                        <button
                          key={stage}
                          type="button"
                          onClick={() => setEtapasFormacion((prev) => toggleInList(prev, stage))}
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                            active
                              ? "border-[#2a4630] bg-[#2a4630] text-white"
                              : "border-[#e3dec8] bg-[#fcfaf3] text-[#3d5844]"
                          }`}
                        >
                          {stage.split(" (")[0]}
                        </button>
                      );
                    })}
                  </div>
                </SlideFieldBlock>

                <SlideFieldBlock label="Comentarios · Momento de juego" className="flex-1 flex flex-col">
                  <textarea
                    rows={2}
                    value={workComments}
                    onChange={(e) => setWorkComments(e.target.value)}
                    placeholder="Notas, matices o variaciones de la tarea..."
                    className="w-full flex-1 min-h-[84px] resize-none rounded-lg border border-[#e3dec8] bg-[#fcfaf3] px-2.5 py-1.5 text-xs text-peel focus:outline-none focus:border-brand-600"
                  />
                </SlideFieldBlock>
              </div>

              <div className="xl:col-span-7 border-2 border-[#1c2b36] bg-white p-2.5 sm:p-3 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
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
                </div>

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
                          <span
                            aria-hidden
                            className="mx-0.5 h-4 w-px self-center bg-[#d6d0b8]"
                          />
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

                {drawingOpen && (
                  <div className="flex-1 min-h-[360px] flex rounded-xl border-2 border-[#1c2b36] bg-[#00a600] overflow-hidden">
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
                      aria-label="Tapiz interactivo de realización de la tarea"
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
                        // Rectas: línea pura sin cabeza (continua, discontinua, punteada)
                        const isLine = isLineArrowStyle(ar.style);
                        const dash = arrowStyleDashArray(ar.style, normalizeEditorStrokeWidth(ar.strokeWidth));
                        const hasStart =
                          !isLine && (ar.style === "double" || ar.style === "single-start");
                        const hasEnd =
                          !isLine &&
                          (ar.style === "double" ||
                            ar.style === "single-end" ||
                            ar.style === "solid" ||
                            ar.style === "dashed");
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
                              strokeDasharray={dash}
                              strokeLinecap={isDotted ? "round" : undefined}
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
                              <ActorGlyph actor={actor} cy={cy} isSelected={isSel} />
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
              </div>
            </div>

            {errorMsg && (
              <p className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700">
                {errorMsg}
              </p>
            )}
          </form>
        </SheetContent>
      </Sheet>

      <Dialog open={animationModalOpen} onOpenChange={setAnimationModalOpen}>
        <DialogContent className="max-w-3xl bg-[#f4f1e6] border-2 border-[#1c2b36]">
          <DialogHeader className="flex flex-row items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="text-base font-black uppercase tracking-tight text-peel">
                Animación de la tarea
              </DialogTitle>
              <DialogDescription className="text-xs text-[#4b6050]">
                {activeStep === 0 ? "Fase 1" : "Fase 2"} · {fieldZoneLabel(fieldZone)}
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
              taskId={task?.id ?? "draft"}
              zoneLabel={fieldZone}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* GENERAR DESDE PDF — el PDF se elige aquí, la API lo analiza y cada
          tarea detectada se vuelca EN EL FORMULARIO de arriba («como si fuese
          manual, pero la hace el API», míster 22-12-2026). La clase/sub-tarea
          no se tocan: la ruta ya la eligió el árbol al abrir este editor. */}
      <Dialog open={pdfOpen} onOpenChange={(open) => !open && setPdfOpen(false)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border-[#1c2b36] bg-[#fcfaf3]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-black text-peel">
              <Sparkles className="w-4 h-4 text-brand-600" aria-hidden />
              Generar tarea desde PDF
            </DialogTitle>
            <DialogDescription className="text-xs text-[#4b6050]">
              La IA lee el PDF y rellena el formulario por ti. Se guardará en la ruta exacta donde abriste el editor
              {presetSubTareaId ? " (sub-tarea seleccionada en el árbol)" : presetTipo ? " (clase seleccionada en el árbol)" : ""} — luego ajusta lo que quieras antes de crearla.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {/* PLANTILLA POWERPOINT (míster 22-12-2026: «las tareas ahora están
                en un power point que habría que convertir a pdf... incorporar
                una plantilla para descargar, rellenarlo rápido con el power
                point para luego subir» · 23-12-2026: «que la plantilla que se
                descarga en tareas sea exactamente como la app, con desplegables
                para no escribir, botones para añadir lo que se tenga que
                añadir, herramientas para completar las pizarras») — la
                plantilla trae AHORA una diapositiva BANCO con los desplegables
                de la app (FASE, TIEMPO, JUGADORES, ESPACIO como chips) y el
                mismo material de la pizarra (fichas, porteros, balón, flechas,
                conos, vallas, porterías), y el formato de las diapositivas de
                tarea es EXACTAMENTE el que el prompt de extracción espera
                (regla 6: cabecera TÍTULO/…/FASE + viñeta de campo + líneas
                MOMENTO n; el banco NO es una tarea y la regla 6 ya lo dice).
                Las instrucciones completas van en las NOTAS de cada diapositiva
                (el PDF de PowerPoint no exporta notas). */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-sky-200 bg-sky-50 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black text-sky-900">¿Tus tareas están en PowerPoint?</p>
                <p className="text-[11px] leading-snug text-sky-800">
                  Descarga la plantilla CF Método —IGUAL que la app: los mismos campos del formulario a la izquierda
                  (TÍTULO, FASE, OBJETIVO, DESCRIPCIÓN, REGLAS, EVALUACIÓN, ESPACIO, TIEMPO y JUGADORES) con sus
                  DESPLEGABLES para no escribir (chips de FASE, TIEMPO, JUGADORES y ESPACIO), la misma paleta de la
                  pizarra (fichas azules y rojas, porteros, balón, conos, vallas, porterías y flechas) y la pizarra
                  verde con MOMENTO 1 y MOMENTO 2 a la derecha. Rellena UNA tarea por diapositiva, expórtala a PDF
                  (Archivo → Guardar como → PDF) y súbelo aquí: la IA generará la tarea con su animación.
                </p>
              </div>
              <a
                href="/plantilla-tareas-cf-metodo.pptx"
                download="plantilla-tareas-cf-metodo.pptx"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-black text-white hover:bg-sky-500"
              >
                <Download className="w-3.5 h-3.5" aria-hidden />
                Descargar plantilla (.pptx)
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#dcd6be] bg-white p-3">
              <FileText className="w-4 h-4 shrink-0 text-[#6c8070]" aria-hidden />
              <input
                type="file"
                accept="application/pdf,.pdf"
                disabled={pdfBusy}
                onChange={(e) => {
                  setPdfFile(e.target.files?.[0] ?? null);
                  setPdfError(null);
                }}
                className="block min-w-0 flex-1 text-xs text-[#4b6050] file:mr-3 file:rounded-lg file:border-0 file:bg-brand-600 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-brand"
              />
              <Button
                type="button"
                disabled={!pdfFile || pdfBusy}
                onClick={handlePdfExtract}
                className="rounded-lg bg-brand-600 hover:bg-brand text-white text-xs font-black"
              >
                {pdfBusy ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" aria-hidden />
                    Analizando…
                  </>
                ) : (
                  "Analizar con la IA"
                )}
              </Button>
            </div>

            {pdfError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                {pdfError}
              </div>
            )}

            {pdfMeta && pdfTasks.length > 0 && (
              <>
                <p className="text-[11px] font-bold text-[#4b6050]">
                  {pdfMeta.fileName} · {pdfMeta.pageCount} {pdfMeta.pageCount === 1 ? "página" : "páginas"} ·{" "}
                  {pdfTasks.length} {pdfTasks.length === 1 ? "tarea detectada" : "tareas detectadas"} — elige la que
                  quieras generar (podrás repetir el proceso con otro PDF):
                </p>
                <div className="space-y-2">
                  {pdfTasks.map((draft, idx) => (
                    <div
                      key={`${draft.sourcePage}-${idx}`}
                      className="rounded-xl border border-[#dcd6be] bg-white p-3 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-md bg-cream px-2 py-0.5 text-[10px] font-black text-[#3d5844]">
                          Pág. {draft.sourcePage}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-black ${
                            draft.confidence === "high"
                              ? "border-emerald-500/40 bg-emerald-50 text-emerald-700"
                              : draft.confidence === "low"
                                ? "border-rose-500/40 bg-rose-50 text-rose-700"
                                : "border-amber-500/40 bg-amber-50 text-amber-700"
                          }`}
                        >
                          {draft.confidence === "high"
                            ? "Alta confianza"
                            : draft.confidence === "low"
                              ? "Revisar"
                              : "Confianza media"}
                        </span>
                      </div>
                      <p className="text-sm font-black text-peel leading-snug">{draft.title}</p>
                      <p className="text-[11px] text-[#4b6050]">
                        {[
                          draft.durationMin ? `${draft.durationMin} min` : null,
                          draft.playersCount ? `${draft.playersCount} jugadores` : null,
                          draft.spaceDimensions ?? null,
                          draft.subtaskName ?? null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Sin datos numéricos detectados"}
                      </p>
                      {draft.animacion && (
                        <div className="flex items-center gap-1.5 text-[10px] font-black text-sky-700">
                          <MonitorPlay className="w-3 h-3" aria-hidden />
                          Animación detectada · {draft.animacion.fotogramas.length}{" "}
                          {draft.animacion.fotogramas.length === 1 ? "momento" : "momentos"}
                          {draft.animacion.flechas.length > 0
                            ? ` · ${draft.animacion.flechas.length} flechas`
                            : ""}
                        </div>
                      )}
                      {draft.warnings.length > 0 && (
                        <p className="text-[10px] font-semibold text-amber-700">{draft.warnings.join(" · ")}</p>
                      )}
                      <Button
                        type="button"
                        onClick={() => handlePdfApply(draft)}
                        className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black"
                      >
                        Rellenar el formulario con esta tarea
                      </Button>
                    </div>
                  ))}
                </div>
              </>
            )}

            <p className="text-[10px] leading-snug text-[#6c8070]">
              La clase y la sub-tarea no cambian: la tarea se guardará en la ruta del árbol donde abriste este editor.
              Límite: PDFs de hasta 15 MB.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
