"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Loader2,
  Minus,
  MonitorPlay,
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
  extra,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  extra?: React.ReactNode;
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
        {extra}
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

  const previewAnim = useMemo(() => {
    if (animationData) return animationData;
    return seleccionarAnimacion({
      id: task?.id ?? "draft",
      title: title || "Nueva tarea",
      objective: objective || "",
      family: tipoId,
      phases,
      equipment,
      fieldZoneLabel: fieldZone,
    } as TaskCard);
  }, [animationData, task?.id, title, objective, tipoId, phases, equipment, fieldZone]);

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
      animationData: animationData ?? previewAnim,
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
            Identidad, clasificación oficial, espacio, carga, pizarra y recetas de taxonomía.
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
            <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">
              Reglas que provocan el comportamiento objetivo
            </p>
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
                      className="text-[#6c8070] hover:text-rose-700"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Evaluación del entrenador">
            <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">
              Claves para el segundo entrenador en el campo
            </p>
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
                      className="text-[#6c8070] hover:text-rose-700"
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
            subtitle="Toca + para marcar lo que necesita la tarea. Lo que marques aquí sale dibujado sobre el campo en el vídeo de la tarea."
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

          <SectionCard title="Materiales">
            <p className="text-[10px] font-black uppercase tracking-widest text-[#6c8070]">
              Material necesario
            </p>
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
            title="Pizarra táctica animada (opcional)"
            subtitle="Dibuja el movimiento con fichas y fases: los jugadores verán la jugada en movimiento en la ficha de la tarea."
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3d5844]">
                <MonitorPlay className="w-4 h-4 text-brand-600" aria-hidden />
                Campo: {fieldZoneLabel(fieldZone)}
              </span>
              <button
                type="button"
                onClick={() => {
                  const fresh = seleccionarAnimacion({
                    id: task?.id ?? "draft",
                    title: title || "Nueva tarea",
                    objective: objective || "",
                    family: tipoId,
                    phases,
                    equipment,
                    fieldZoneLabel: fieldZone,
                  } as TaskCard);
                  setAnimationData(fresh);
                }}
                className="rounded-xl border border-[#d6d0b8] bg-white px-3 py-1.5 text-xs font-bold text-[#2a4630] hover:bg-cream inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden />
                Recargar plantilla en el campo
              </button>
            </div>
            <div className="rounded-2xl border border-[#dcd6be] bg-white p-2.5">
              <PizarraAnimada
                animacion={animationData ?? previewAnim}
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
