"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Loader2,
  Minus,
  MonitorPlay,
  Move,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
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
  "Conos",
  "Vallas",
  "Balones",
  "Picas",
  "Escalera de coordinación",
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

type BoardActor = {
  id: string;
  kind: "propio" | "rival" | "comodin" | "herramienta";
  label: string;
  tool?: string;
  x: number; // 0..100
  y: number; // 0..100
};

type BoardFrame = {
  step: 0 | 1;
  actors: BoardActor[];
};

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
      label: `${i + 1}`,
      x: 20 + (i % 4) * 12,
      y: 62 + Math.floor(i / 4) * 12,
    });
  }

  for (let i = 0; i < rivalVisible; i++) {
    list.push({
      id: `riv-${i}`,
      kind: "rival",
      label: `R${i + 1}`,
      x: 26 + (i % 4) * 12,
      y: 26 + Math.floor(i / 4) * 12,
    });
  }

  const jokerCount = jokers === "libre" ? 2 : Math.min(jokers, 4);
  for (let i = 0; i < jokerCount; i++) {
    list.push({
      id: `com-${i}`,
      kind: "comodin",
      label: `C${i + 1}`,
      x: 50 + i * 10,
      y: 50,
    });
  }

  equipment.forEach((tool, idx) => {
    list.push({
      id: `tool-${tool}-${idx}`,
      kind: "herramienta",
      label: tool.slice(0, 3).toUpperCase(),
      tool,
      x: 12 + ((idx * 17) % 76),
      y: 14 + Math.floor(idx / 4) * 24,
    });
  });

  return list;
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

  // Estado de la herramienta de dibujo (2 fases interpretables por la pizarra animada)
  const [drawingOpen, setDrawingOpen] = useState(true);
  const [activeStep, setActiveStep] = useState<0 | 1>(0);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [boardFrames, setBoardFrames] = useState<[BoardFrame, BoardFrame]>(() => {
    const base = buildInitialBoardActors(
      normalizeEquipment(task?.equipment ?? []),
      task?.playersMin ?? 10,
      task?.playersMax ?? 10,
      "libre",
    );
    return [
      { step: 0, actors: base },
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

  // Convierte el dibujo en estructura interpretable para la pizarra animada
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
      arrows: frame.actors
        .filter((a) => a.kind === "propio")
        .slice(0, 4)
        .map((a) => {
          const nextActor = boardFrames[1]?.actors.find((b) => b.id === a.id);
          return {
            from: { x: a.x, y: a.y },
            to: { x: nextActor?.x ?? a.x, y: nextActor?.y ?? a.y },
          };
        }),
    }));

    return {
      ...base,
      source: "editor-drawing",
      zoneLabel: fieldZone,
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
            x: 12 + ((idx * 17) % 76),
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

  const syncPlayersToBoard = () => {
    const fresh = buildInitialBoardActors(
      equipment,
      teamAPlayers,
      teamBPlayers,
      jokers,
    );
    setBoardFrames([
      { step: 0, actors: fresh },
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
      },
    ]);
  };

  const handlePointerMoveBoard = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId || !boardSvgRef.current) return;
    const rect = boardSvgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.min(95, Math.max(5, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(95, Math.max(5, ((e.clientY - rect.top) / rect.height) * 100));

    setBoardFrames((prev) =>
      prev.map((frame) =>
        frame.step !== activeStep
          ? frame
          : {
              ...frame,
              actors: frame.actors.map((a) =>
                a.id === draggingId ? { ...a, x, y } : a,
              ),
            },
      ) as [BoardFrame, BoardFrame],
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

  const currentActors = boardFrames[activeStep]?.actors ?? [];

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
              <span className="text-[11px] font-bold text-[#4b6050]">
                Objetivo de la tarea
              </span>
              <textarea
                rows={2}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="Objetivo principal de la tarea en lenguaje de míster..."
                className="w-full rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2.5 text-sm text-peel focus:outline-none focus:border-brand-600"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#4b6050]">
                Momento de juego
              </span>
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
              <span className="text-sm font-bold text-[#2a4630]">
                Número de jugadores
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTeamAPlayers((v) => Math.max(1, v - 1))}
                  className="h-9 w-9 rounded-full border border-[#d6d0b8] bg-white flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" aria-hidden />
                </button>
                <span className="min-w-[2rem] text-center text-sm font-black">
                  {teamAPlayers}
                </span>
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
                <span className="min-w-[2rem] text-center text-sm font-black">
                  {teamBPlayers}
                </span>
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
              <span className="text-sm font-bold text-[#2a4630]">
                Número de comodines
              </span>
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
                      active
                        ? opt.active
                        : "border-[#e3dec8] bg-white text-[#4b6050]"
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
                className="h-10 w-10 rounded-xl border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630]"
              >
                <Plus className="w-4 h-4" aria-hidden />
              </button>
            </div>
            {provocationRules.length > 0 && (
              <ul className="space-y-1 pt-1">
                {provocationRules.map((item, idx) => (
                  <li
                    key={`${item}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#e3dec8] px-3 py-1.5 text-xs font-semibold text-peel"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setProvocationRules((prev) =>
                          prev.filter((_, i) => i !== idx),
                        )
                      }
                    >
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
                onKeyDown={(e) =>
                  e.key === "Enter" && (e.preventDefault(), addCoaching())
                }
                placeholder="ej. «ángulos de pase superiores a 45°»"
                className="flex-1 rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2 text-sm text-peel focus:outline-none focus:border-brand-600"
              />
              <button
                type="button"
                onClick={addCoaching}
                aria-label="Añadir clave de evaluación"
                className="h-10 w-10 rounded-xl border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630]"
              >
                <Plus className="w-4 h-4" aria-hidden />
              </button>
            </div>
            {coachingPoints.length > 0 && (
              <ul className="space-y-1 pt-1">
                {coachingPoints.map((item, idx) => (
                  <li
                    key={`${item}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#e3dec8] px-3 py-1.5 text-xs font-semibold text-peel"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCoachingPoints((prev) =>
                          prev.filter((_, i) => i !== idx),
                        )
                      }
                    >
                      <X className="w-3.5 h-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            title="Herramientas del entrenamiento"
            subtitle="Toca + para marcar lo que necesita la tarea. Después pulsa «Incorporar herramientas al dibujo» para colocarlas en el campo."
          >
            <div className="flex flex-wrap gap-1.5">
              {TRAINING_TOOLS.map((tool) => {
                const active = equipment.includes(tool);
                return (
                  <button
                    key={tool}
                    type="button"
                    onClick={() => setEquipment((prev) => toggleInList(prev, tool))}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                      active
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-[#dcd6be] bg-white text-[#3d5844] hover:bg-cream"
                    }`}
                  >
                    {active ? (
                      <Trash2 className="w-3 h-3" aria-hidden />
                    ) : (
                      <Plus className="w-3 h-3" aria-hidden />
                    )}
                    <span>{tool}</span>
                  </button>
                );
              })}
            </div>
          </SectionCard>

          {/* HERRAMIENTA DE DIBUJO (justo tras las herramientas) */}
          <SectionCard
            title="Herramienta de dibujo · base de la animación"
            subtitle={`Zona: ${fieldZoneLabel(fieldZone)} · ${
              spaceLengthM || spaceWidthM
                ? `${spaceLengthM || "—"}m × ${spaceWidthM || "—"}m`
                : "Medidas sin fijar"
            } · ${teamAPlayers} vs ${teamBPlayers} (comodines: ${jokers})`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={incorporateSelectedToolsToBoard}
                className="rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-black text-white hover:bg-brand inline-flex items-center gap-1.5"
              >
                <Move className="w-3.5 h-3.5" aria-hidden />
                Incorporar herramientas al dibujo
              </button>
              <button
                type="button"
                onClick={syncPlayersToBoard}
                className="rounded-xl border border-[#d6d0b8] bg-white px-3 py-2 text-xs font-bold text-[#2a4630] hover:bg-cream inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden />
                Sincronizar jugadores
              </button>
              <div className="ml-auto flex items-center gap-1 rounded-xl bg-white border border-[#e3dec8] p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveStep(0)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    activeStep === 0
                      ? "bg-brand-600 text-white"
                      : "text-[#3d5844]"
                  }`}
                >
                  Fase 1
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStep(1)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    activeStep === 1
                      ? "bg-brand-600 text-white"
                      : "text-[#3d5844]"
                  }`}
                >
                  Fase 2
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDrawingOpen((v) => !v)}
                className="rounded-xl border border-[#d6d0b8] bg-white px-3 py-2 text-xs font-bold text-[#2a4630]"
              >
                {drawingOpen ? "Ocultar lienzo" : "Mostrar lienzo"}
              </button>
            </div>

            {drawingOpen && (
              <div className="space-y-2 pt-1">
                <svg
                  ref={boardSvgRef}
                  viewBox="0 0 100 62"
                  onPointerMove={handlePointerMoveBoard}
                  onPointerUp={() => setDraggingId(null)}
                  onPointerLeave={() => setDraggingId(null)}
                  className="w-full aspect-[16/10] rounded-2xl border-2 border-[#2a4630]/30 bg-[#1f6f43] touch-none select-none cursor-grab active:cursor-grabbing"
                  aria-label="Lienzo interactivo de dibujo de la tarea"
                >
                  {/* Líneas de campo */}
                  <rect x="3" y="3" width="94" height="56" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="0.6" />
                  <line x1="50" y1="3" x2="50" y2="59" stroke="rgba(255,255,255,0.55)" strokeWidth="0.5" />
                  <circle cx="50" cy="31" r="8" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.5" />
                  <rect x="3" y="16" width="14" height="30" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.5" />
                  <rect x="83" y="16" width="14" height="30" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.5" />

                  {/* Vectores Fase 1 -> Fase 2 */}
                  {activeStep === 1 &&
                    boardFrames[0].actors
                      .filter((a) => a.kind === "propio")
                      .slice(0, 4)
                      .map((a) => {
                        const target = boardFrames[1].actors.find((b) => b.id === a.id);
                        if (!target) return null;
                        return (
                          <line
                            key={`vec-${a.id}`}
                            x1={a.x}
                            y1={(a.y / 100) * 62}
                            x2={target.x}
                            y2={(target.y / 100) * 62}
                            stroke="#fde047"
                            strokeWidth="0.7"
                            strokeDasharray="1.8 1.2"
                          />
                        );
                      })}

                  {/* Fichas y herramientas arrastrables */}
                  {currentActors.map((actor) => {
                    const cy = (actor.y / 100) * 62;
                    const fill =
                      actor.kind === "propio"
                        ? "#ffffff"
                        : actor.kind === "rival"
                          ? "#ef4444"
                          : actor.kind === "comodin"
                            ? "#f59e0b"
                            : "#0f172a";
                    const textFill = actor.kind === "propio" ? "#0f172a" : "#ffffff";

                    return (
                      <g
                        key={actor.id}
                        transform={`translate(${actor.x}, ${cy})`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setDraggingId(actor.id);
                        }}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        {actor.kind === "herramienta" ? (
                          <rect
                            x="-4.2"
                            y="-3.2"
                            width="8.4"
                            height="6.4"
                            rx="1.2"
                            fill={fill}
                            stroke="#fde047"
                            strokeWidth="0.5"
                          />
                        ) : (
                          <circle
                            r="3.4"
                            fill={fill}
                            stroke="#0f172a"
                            strokeWidth="0.45"
                          />
                        )}
                        <text
                          textAnchor="middle"
                          dy="1.1"
                          fontSize="2.5"
                          fontWeight="800"
                          fill={textFill}
                        >
                          {actor.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-[#4b6050]">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-white border border-slate-900" />
                    Propios
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                    Rivales
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    Comodines
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-2 rounded-sm bg-slate-900 border border-yellow-300" />
                    Herramientas
                  </span>
                </div>
              </div>
            )}
          </SectionCard>

          <SectionCard title="Materiales">
            <div className="flex gap-2">
              <input
                value={materialDraft}
                onChange={(e) => setMaterialDraft(e.target.value)}
                onKeyDown={(e) =>
                  e.key === "Enter" && (e.preventDefault(), addMaterial())
                }
                placeholder="ej. «conos», «petos 2 colores»..."
                className="flex-1 rounded-xl border border-[#e3dec8] bg-white px-3.5 py-2 text-sm text-peel focus:outline-none focus:border-brand-600"
              />
              <button
                type="button"
                onClick={addMaterial}
                aria-label="Añadir material"
                className="h-10 w-10 rounded-xl border border-[#d6d0b8] bg-white flex items-center justify-center text-[#2a4630]"
              >
                <Plus className="w-4 h-4" aria-hidden />
              </button>
            </div>
            {materials.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {materials.map((m, idx) => (
                  <span
                    key={`${m}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-full bg-white border border-[#e3dec8] px-2.5 py-1 text-xs font-bold text-peel"
                  >
                    {m}
                    <button
                      type="button"
                      onClick={() =>
                        setMaterials((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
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
                      active
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-[#e3dec8] bg-white text-[#2a4630] hover:bg-cream"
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
            subtitle="Previsualización generada automáticamente a partir de tus fases, herramientas, medidas y jugadores."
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
              <Search
                className="w-4 h-4 text-[#6c8070] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden
              />
              <input
                value={spQuery}
                onChange={(e) => setSpQuery(e.target.value)}
                placeholder="Buscar subprincipio para conectar..."
                className="w-full rounded-xl border border-[#e3dec8] bg-white pl-9 pr-3 py-2 text-sm text-peel focus:outline-none focus:border-brand-600"
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {filteredSubprinciples.map((sp) => {
                const active = selectedRecipes.some(
                  (r) => r.subPrincipleId === sp.id,
                );
                const pMeta = PHASE_META[sp.phase];
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => toggleRecipe(sp.id)}
                    className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                      active
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-[#dcd6be] bg-white text-[#3d5844] hover:bg-cream"
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" aria-hidden />}
                    <span>{sp.name}</span>
                    {pMeta && (
                      <span className="text-[10px] opacity-80">
                        · {pMeta.label}
                      </span>
                    )}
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
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="rounded-2xl border-[#dcd6be] bg-white text-[#2a4630] font-bold"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={busy}
              className="rounded-2xl bg-brand-600 hover:bg-brand text-white font-black px-6"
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
        </form>
      </SheetContent>
    </Sheet>
  );
}
