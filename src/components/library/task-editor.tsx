"use client";

// ============================================================================
// PILAR 1 — EDITOR DE FICHA DE TAREA (creación / edición)
// ----------------------------------------------------------------------------
// Ficha profesional completa con todos los metadatos de ingeniería:
//   • Dimensiones del espacio (largo/ancho en m + nota)
//   • Zona del campo donde se hace: 11 píldoras y el mini-campo DIBUJA la
//     zona activa (sombreado + etiqueta) — «real», petición del míster —
//     y pin exacto opcional (coordenadas 0-100). «Campo en blanco» = el
//     dibujo SIN marcas de fútbol: sin porterías/áreas y sin línea y círculo
//     de medio campo (definición del míster).
//   • Jugadores mín/máx, duración, repeticiones, intensidad
//   • Reglas de provocación / puntos de co-achéo / materiales (listas rápidas)
//   • Fases del juego (multi-selección)
//   • MOTOR DE RECETAS: conexión bidireccional con la taxonomía ponderando
//     relevancia 1-3 (Núcleo / Refuerza / Apoyo) + nota de uso.
// Se abre sobre cualquier tarea visible: copias del club, tareas nuevas y —
// desde la petición del míster — también sobre las tareas de la Cátedra
// (el COACH_ADMIN edita la Cátedra directamente; el guard autoriza).
// ============================================================================

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Minus, Plus, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { saveTask, type TaskInput } from "@/app/dashboard/library/actions";
import {
  INTENSITY_META,
  ORIGIN_META,
  PHASE_META,
  PHASE_ORDER,
  RELEVANCE_META,
  normalizeName,
} from "@/lib/taxonomy";
import type { SPNode, TaskCard } from "@/components/library/types";
import type { Animacion } from "@/lib/animaciones-ejercicio";
import { TacticalAnimationBuilder } from "@/components/library/tactical-animation-builder";
import { useToast } from "@/hooks/use-toast";
import { FIELD_ZONES, fieldZoneRect } from "@/lib/field-zone";
import { TRAINING_GEAR, equipmentChips, type TaskEquipment } from "@/lib/training-gear";
import {
  ETAPAS_FORMACION,
  LEVEL3_BLOQUES,
  TASK_TIPOS,
  TASK_TAXONOMY_LEVEL3,
  TASK_TIPO_DEFAULT,
  deriveLevel3Ids,
  classifyTaskByTitle,
  resolveTipoId,
  taskTipoMeta,
} from "@/lib/task-taxonomy";
import type { SubTareaNode } from "@/components/library/types";

type RecipeDraft = { subPrincipleId: string; relevance: number; usageNote: string };

type Draft = {
  title: string;
  objective: string;
  phases: string[];
  spaceLengthM: string;
  spaceWidthM: string;
  spaceNote: string;
  fieldZoneLabel: string;
  fieldZoneX: string;
  fieldZoneY: string;
  videoUrl: string;
  playersMin: number;
  playersMax: string;
  durationMin: number;
  repetitions: string;
  intensity: string;
  /** Tipo principal de la TAXONOMÍA OFICIAL ("" = sin elegir aún; al guardar es OBLIGATORIO — y la acción lo deduce del título si llegara vacío) */
  family: string;
  /** Sub-tarea del míster dentro del tipo ("" = sin sub-tarea) */
  subTareaId: string;
  /** «Comentarios sobre el Trabajo» (mock del editor: notas, matices, variaciones) */
  workComments: string;
  /** «Definición del Trabajo»: qué es el trabajo, en claro (mock 'EditorTarea') */
  definicionTrabajo: string;
  /** Etapas del proceso de formación que sirve (multiselección) */
  etapasFormacion: string[];
  /** Clasificación Taxonómica Nivel 3 — multiselección cruzada (ids) */
  nivel3Ids: string[];
  rules: string[];
  points: string[];
  materials: string[];
  /** Herramientas del entrenamiento: catálogo TRAINING_GEAR con cantidades */
  equipment: TaskEquipment[];
  diagramUrl: string;
  /** Pizarra animada personalizada (null = sin pizarra propia) */
  animationData: Animacion | null;
  recipes: RecipeDraft[];
};

function initialDraft(task: TaskCard | null): Draft {
  return {
    title: task?.title ?? "",
    objective: task?.objective ?? "",
    phases: task ? [...task.phases] : [],
    spaceLengthM: task?.spaceLengthM != null ? String(task.spaceLengthM) : "",
    spaceWidthM: task?.spaceWidthM != null ? String(task.spaceWidthM) : "",
    spaceNote: task?.spaceNote ?? "",
    fieldZoneLabel: task?.fieldZoneLabel ?? "TODO_EL_CAMPO",
    fieldZoneX: task?.fieldZoneX != null ? String(task.fieldZoneX) : "",
    fieldZoneY: task?.fieldZoneY != null ? String(task.fieldZoneY) : "",
    videoUrl: task?.videoUrl ?? "",
    playersMin: task?.playersMin ?? 10,
    playersMax: task?.playersMax != null ? String(task.playersMax) : "",
    durationMin: task?.durationMin ?? 20,
    repetitions: task?.repetitions ?? "",
    intensity: task?.intensity ?? "MEDIUM",
    family: task?.family ?? "",
    subTareaId: task?.subTareaId ?? "",
    workComments: task?.workComments ?? "",
    definicionTrabajo: task?.definicionTrabajo ?? "",
    etapasFormacion: task ? [...task.etapasFormacion] : [],
    // Backfill Nivel 3: al abrir una tarea legacy se propone su clasificación
    // derivada (familia + texto) y se PERSISTE al guardar.
    nivel3Ids: task ? deriveLevel3Ids(task.nivel3Ids, task.family, `${task.title} ${task.objective}`) : [],
    rules: task ? [...task.rulesOfProvocation] : [],
    points: task ? [...task.coachingPoints] : [],
    materials: task ? [...task.materials] : [],
    equipment: task?.equipment ? [...task.equipment] : [],
    diagramUrl: task?.diagramUrl ?? "",
    animationData: task?.animationData ?? null,
    recipes: task
      ? task.recipes.map((r) => ({
          subPrincipleId: r.subPrincipleId,
          relevance: r.relevance,
          usageNote: r.usageNote ?? "",
        }))
      : [],
  };
}

// ---------- Editor de listas rápidas (Enter o [+], chip con X) ----------

function ListEditor({
  label,
  placeholder,
  items,
  onChange,
}: {
  label: string;
  placeholder: string;
  items: string[];
  onChange: (items: string[]) => void;
}) {
  const [v, setV] = useState("");

  function add() {
    const s = v.trim().slice(0, 160);
    if (!s || items.includes(s)) {
      setV("");
      return;
    }
    onChange([...items, s]);
    setV("");
  }

  return (
    <div className="rounded-2xl bg-cream-dark/60 p-3">
      <p className="text-[10px] font-bold text-[#6c8070] uppercase tracking-widest">{label}</p>
      {items.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {items.map((it) => (
            <span
              key={it}
              className="inline-flex items-center gap-1 rounded-lg bg-white border border-cream-border-strong pl-2 pr-1 py-1 text-xs font-semibold text-[#2a4630]"
            >
              {it}
              <button
                type="button"
                onClick={() => onChange(items.filter((x) => x !== it))}
                aria-label={`Quitar: ${it}`}
                className="w-6 h-6 rounded-md flex items-center justify-center text-[#6c8070] hover:text-[#b4232a] hover:bg-[#c62f32]/10"
              >
                <X className="w-3.5 h-3.5" aria-hidden />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2 mt-2">
        <Input
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          maxLength={160}
          className="min-h-[44px] rounded-xl bg-cream border-cream-border-strong text-peel placeholder:text-[#8a9a8d]"
        />
        <Button
          type="button"
          size="icon"
          onClick={add}
          aria-label={`Añadir a ${label}`}
          className="h-11 w-11 shrink-0 rounded-xl bg-cream border border-cream-border-strong text-brand-600 hover:bg-brand-600/10"
        >
          <Plus className="w-5 h-5" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

// ---------- HERRAMIENTAS DEL ENTRENAMIENTO (petición del míster) ----------
// Paleta con cantidades del catálogo TRAINING_GEAR: conos, vallas, balones,
// picas, escaleras… «todo lo necesario para configurar una tarea». Cada
// herramienta lleva + / − (cantidad 1-99); 0 la quita de la tarea.

function GearPicker({
  items,
  onChange,
}: {
  items: TaskEquipment[];
  onChange: (items: TaskEquipment[]) => void;
}) {
  const qtyOf = (code: string) => items.find((e) => e.code === code)?.qty ?? 0;

  function bump(code: string, delta: number) {
    const cur = qtyOf(code);
    const next = Math.min(99, Math.max(0, cur + delta));
    if (next === cur) return;
    const rest = items.filter((e) => e.code !== code);
    // Orden del catálogo SIEMPRE: la paleta nunca se desordena.
    const ordered = TRAINING_GEAR.filter(
      (g) => g.value === code || rest.some((e) => e.code === g.value),
    ).map((g) => ({ code: g.value, qty: g.value === code ? next : (qtyOf(g.value) || 0) }));
    onChange(ordered.filter((e) => e.qty > 0));
  }

  return (
    <div className="rounded-2xl bg-cream-dark/60 p-3" data-testid="editor-gear-seccion">
      <div className="flex flex-wrap gap-1.5">
        {TRAINING_GEAR.map((g) => {
          const qty = qtyOf(g.value);
          const active = qty > 0;
          return (
            <span
              key={g.value}
              data-testid={`editor-gear-${g.value}`}
              className={`inline-flex items-center gap-0.5 rounded-full border pl-1 pr-2 py-0.5 text-xs font-bold transition ${
                active
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-cream-border-strong bg-cream text-[#3d5844]"
              }`}
            >
              <button
                type="button"
                data-testid={`editor-gear-${g.value}-menos`}
                onClick={() => bump(g.value, -1)}
                aria-label={`Quitar una unidad de ${g.label}`}
                className={`h-7 w-7 rounded-full flex items-center justify-center text-base leading-none ${
                  active ? "hover:bg-white/20" : "text-[#8a9a8d] hover:bg-brand-600/10 hover:text-brand-600"
                }`}
              >
                −
              </button>
              <span className="min-w-[28px] text-center whitespace-nowrap">
                {g.label}
                {active ? ` ×${qty}` : ""}
              </span>
              <button
                type="button"
                data-testid={`editor-gear-${g.value}-mas`}
                onClick={() => bump(g.value, 1)}
                aria-label={`Añadir una unidad de ${g.label}`}
                className={`h-7 w-7 rounded-full flex items-center justify-center text-base leading-none ${
                  active ? "hover:bg-white/20" : "text-brand-600 hover:bg-brand-600/10"
                }`}
              >
                +
              </button>
            </span>
          );
        })}
      </div>
      <p className="mt-2 text-[10px] text-[#6c8070]" data-testid="editor-gear-resumen">
        {items.length
          ? `Material de la tarea: ${equipmentChips(items).join(" · ")}`
          : "Toca + para marcar lo que necesita la tarea: conos, vallas, balones, picas, escaleras…"}
      </p>
      <p className="mt-1 text-[10px] text-[#6c8070]" data-testid="editor-gear-videohint">
        {items.length
          ? "El material sale DIBUJADO sobre el campo en el vídeo de la tarea (pizarra en movimiento)."
          : "Lo que marques aquí sale dibujado sobre el campo en el vídeo de la tarea."}
      </p>
    </div>
  );
}

// ---------- Stepper táctil (jugadores / duración) ----------

function Stepper({
  label,
  suffix,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  suffix?: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-cream-dark/70 px-3 py-2">
      <span className="text-sm font-semibold text-[#3d5844]">
        {label}
        {suffix ? <span className="text-[#6c8070]"> ({suffix})</span> : null}
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-11 w-11 rounded-2xl border-cream-border-strong bg-cream text-[#2a4630] hover:bg-cream-dark"
          onClick={() => onChange(Math.max(min, value - step))}
          aria-label={`Bajar ${label}`}
        >
          <Minus className="w-5 h-5" aria-hidden />
        </Button>
        <span className="w-10 text-center text-xl font-black text-peel" aria-live="polite">
          {value}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-11 w-11 rounded-2xl border-cream-border-strong bg-cream text-[#2a4630] hover:bg-cream-dark"
          onClick={() => onChange(Math.min(max, value + step))}
          aria-label={`Subir ${label}`}
        >
          <Plus className="w-5 h-5" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-bold text-[#6c8070] uppercase tracking-widest mt-5 mb-2 first:mt-1">
      {children}
    </p>
  );
}

// ---------- Editor principal ----------

export function TaskEditor({
  task,
  presetTipo,
  presetSubTareaId,
  subTareas = [],
  subprinciples,
  platform = false,
  onClose,
}: {
  task: TaskCard | null;
  /** Tipo principal de la taxonomía oficial preseleccionado (creación desde el árbol) */
  presetTipo?: string;
  /** Sub-tarea preseleccionada (creación desde el desplegable de un tipo) */
  presetSubTareaId?: string;
  /** Sub-tareas visibles del tenant (para el select dentro del tipo elegido) */
  subTareas?: SubTareaNode[];
  subprinciples: SPNode[];
  /** Modo Plataforma: la ficha se crea/edita como contenido global de la Cátedra */
  platform?: boolean;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => {
    const base = initialDraft(task);
    if (presetTipo && !task) {
      return { ...base, family: presetTipo, subTareaId: presetSubTareaId ?? "" };
    }
    // Clasificación vigente EN LECTURA: id guardado → canonicalización legacy →
    // palabras clave del título. «SIN CLASIFICAR» NO PUEDE EXISTIR (míster
    // 15-12): al editar siempre hay un tipo sobre el que partir.
    return {
      ...base,
      family: resolveTipoId(base.family, base.title, base.objective),
    };
  });
  const [spQuery, setSpQuery] = useState("");
  const [saving, startTransition] = useTransition();
  const { toast } = useToast();
  const router = useRouter();

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  // Título → tipo: PRELLENADO INTELIGENTE. Mientras la tarea no tenga tipo
  // elegido, escribir el título lo clasifica al vuelo («Rondo 4v2» → Rondos,
  // «Activación pre-partido» → Calentamiento). Nunca sobrescribe una elección
  // manual ni un preset del árbol; si nada encaja, se elige a mano (la
  // clasificación es obligatoria al guardar).
  const setTitle = (title: string) => {
    setDraft((d) => {
      if (d.family !== "") return { ...d, title };
      const auto = classifyTaskByTitle(title, d.objective);
      return auto ? { ...d, title, family: auto } : { ...d, title };
    });
  };

  // Sub-tareas visibles del tipo elegido (+ defensa para una sub-tarea ya
  // asignada que estuviera fuera del alcance actual: nunca se pierde el dato)
  const subsDelTipo = useMemo(
    () => subTareas.filter((st) => st.family === draft.family),
    [subTareas, draft.family],
  );
  const subTareaFuera =
    draft.subTareaId && !subsDelTipo.some((st) => st.id === draft.subTareaId)
      ? task?.subTareaName ?? "Sub-tarea actual"
      : null;

  // Cambio de tipo principal: la sub-tarea solo se conserva si pertenece al nuevo
  const pickTipo = (tipoId: string) => {
    setDraft((d) => {
      const next = d.family === tipoId ? "" : tipoId;
      const keep =
        !!d.subTareaId && !!next && subTareas.some((st) => st.id === d.subTareaId && st.family === next);
      return { ...d, family: next, subTareaId: keep ? d.subTareaId : "" };
    });
  };

  /// Pin exacto de la zona: toca el mini-campo (ratón o dedo) → coordenadas 0-100
  const handlePinField = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)));
    set("fieldZoneX", String(x));
    set("fieldZoneY", String(y));
  };

  // Subprincipios disponibles para conectar (visible para el club y aún no conectados)
  const spCandidates = useMemo(() => {
    const q = normalizeName(spQuery);
    const connected = new Set(draft.recipes.map((r) => r.subPrincipleId));
    return subprinciples
      .filter((s) => !connected.has(s.id))
      .filter((s) => (q ? normalizeName(s.name).includes(q) : true))
      .slice(0, 8);
  }, [subprinciples, draft.recipes, spQuery]);

  function addRecipe(sp: SPNode) {
    setDraft((d) => ({
      ...d,
      recipes: [...d.recipes, { subPrincipleId: sp.id, relevance: 3, usageNote: "" }].slice(0, 12),
    }));
    setSpQuery("");
  }

  function save() {
    // La clasificación SIEMPRE acompaña a la tarea (míster 15-12: «SIN
    // CLASIFICAR NO PUEDE EXISTIR»). Si quedó sin elegir: el título la deduce
    // al vuelo y, si nada encaja, el tipo por defecto — cero fricción y la
    // píldora queda encendida (se puede cambiar antes de enviar).
    const familyFinal =
      draft.family ||
      classifyTaskByTitle(draft.title, draft.objective) ||
      TASK_TIPO_DEFAULT;
    const payload: TaskInput = {
      id: task?.id ?? "",
      title: draft.title,
      objective: draft.objective,
      phases: draft.phases,
      spaceLengthM: draft.spaceLengthM.trim() ? Number(draft.spaceLengthM) : null,
      spaceWidthM: draft.spaceWidthM.trim() ? Number(draft.spaceWidthM) : null,
      spaceNote: draft.spaceNote,
      fieldZoneLabel: draft.fieldZoneLabel || "TODO_EL_CAMPO",
      fieldZoneX: draft.fieldZoneX.trim() ? Number(draft.fieldZoneX) : null,
      fieldZoneY: draft.fieldZoneY.trim() ? Number(draft.fieldZoneY) : null,
      videoUrl: draft.videoUrl,
      playersMin: draft.playersMin,
      playersMax: draft.playersMax.trim() ? Number(draft.playersMax) : null,
      durationMin: draft.durationMin,
      repetitions: draft.repetitions,
      intensity: draft.intensity,
      family: familyFinal,
      subTareaId: draft.subTareaId || null,
      workComments: draft.workComments,
      definicionTrabajo: draft.definicionTrabajo,
      etapasFormacion: draft.etapasFormacion,
      nivel3Ids: draft.nivel3Ids,
      rulesOfProvocation: draft.rules,
      coachingPoints: draft.points,
      materials: draft.materials,
      equipment: draft.equipment,
      diagramUrl: draft.diagramUrl,
      // La pizarra viaja con la ficha: guardar la tarea guarda la animación
      animationData: draft.animationData,
      recipes: draft.recipes.map((r) => ({
        subPrincipleId: r.subPrincipleId,
        relevance: r.relevance,
        usageNote: r.usageNote.trim() || null,
      })),
    };

    startTransition(async () => {
      const res = await saveTask(payload);
      if (res.ok) {
        toast({
          title: task
            ? "Ficha actualizada"
            : platform
              ? "Tarea creada en la Cátedra"
              : "Tarea creada en tu club",
          description: draft.title,
          duration: 2000,
        });
        router.refresh();
        onClose();
      } else {
        toast({ title: "No se pudo guardar", description: res.error, duration: 5000 });
      }
    });
  }

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="bottom"
        className="bg-white border-cream-border rounded-t-3xl max-h-[94vh] px-4 pb-4 pt-2 overflow-y-auto"
      >
        <SheetHeader className="text-left pb-1">
          <SheetTitle className="text-xl font-black text-peel">
            {task ? "Editar tarea" : platform ? "Nueva tarea de la Cátedra" : "Nueva tarea del club"}
          </SheetTitle>
          <SheetDescription className="text-[#5d7263] text-sm">
            Ficha de ingeniería: espacio, jugadores, intensidad y recetas hacia la taxonomía.
          </SheetDescription>
        </SheetHeader>

        {/* ---------- Identidad ---------- */}
        <SectionTitle>Identidad de la tarea</SectionTitle>
        <Input
          value={draft.title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título — ej. «Salida de balón 4+3 bajo presión media»"
          maxLength={120}
          className="min-h-[48px] rounded-2xl bg-cream-dark/70 border-cream-border text-peel placeholder:text-[#8a9a8d] font-semibold"
        />
        {/* ---------- SECCIÓN DE TRABAJO (mock 'EditorTarea': ¿Para qué sirve? + Comentarios) ---------- */}
        <SectionTitle>Sección de Trabajo</SectionTitle>
        <div className="rounded-2xl border border-brand-500/25 bg-brand-600/[0.04] p-3 space-y-3" data-testid="editor-seccion-trabajo">
          <div>
            <label className="text-xs font-bold text-[#3d5844]" htmlFor="editor-para-que-sirve">
              ¿Para qué sirve?
            </label>
            <Textarea
              id="editor-para-que-sirve"
              value={draft.objective}
              onChange={(e) => set("objective", e.target.value)}
              placeholder="Objetivo principal de la tarea en lenguaje de míster…"
              maxLength={600}
              rows={2}
              data-testid="editor-para-que-sirve"
              className="mt-1 rounded-2xl bg-cream-dark/70 border-cream-border text-peel placeholder:text-[#8a9a8d]"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[#3d5844]" htmlFor="editor-comentarios">
              Comentarios sobre el Trabajo
            </label>
            <Textarea
              id="editor-comentarios"
              value={draft.workComments}
              onChange={(e) => set("workComments", e.target.value)}
              placeholder="Notas, matices o variaciones editables de la tarea…"
              maxLength={500}
              rows={3}
              data-testid="editor-comentarios"
              className="mt-1 rounded-2xl bg-cream-dark/70 border-cream-border text-peel placeholder:text-[#8a9a8d]"
            />
          </div>
        </div>

        {/* ---------- Fases del juego ---------- */}
        <SectionTitle>Fases del juego que trabaja</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {PHASE_ORDER.map((p) => {
            const meta = PHASE_META[p];
            const Icon = meta.icon;
            const selected = draft.phases.includes(p);
            return (
              <button
                key={p}
                type="button"
                onClick={() =>
                  set(
                    "phases",
                    selected ? draft.phases.filter((x) => x !== p) : [...draft.phases, p],
                  )
                }
                aria-pressed={selected}
                className={`min-h-[52px] rounded-2xl border px-3 py-2 text-left text-sm font-bold transition ${
                  selected ? meta.chip : "bg-cream-dark/70 border-cream-border text-[#5d7263]"
                }`}
              >
                <Icon className="w-4 h-4 inline mr-1.5 -mt-0.5" aria-hidden />
                {meta.label}
              </button>
            );
          })}
        </div>

        {/* ---------- CLASIFICACIÓN PRINCIPAL: los 9 tipos del esquema definitivo del míster ---------- */}
        <SectionTitle>
          Clasificación principal · OBLIGATORIA ({TASK_TIPOS.length} tipos de tarea · sub-tareas
          dentro de cada tipo · sin «Sin clasificar»)
        </SectionTitle>
        <div className="rounded-2xl bg-cream-dark/70 px-3 py-2.5" data-testid="editor-family">
          <div>
            <div className="flex flex-wrap gap-1.5">
              {TASK_TIPOS.map((tipo) => {
                const active = draft.family === tipo.id;
                return (
                  <button
                    key={tipo.id}
                    type="button"
                    title={`${tipo.name} (${tipo.hint})`}
                    onClick={() => pickTipo(tipo.id)}
                    aria-pressed={active}
                    data-testid={`editor-family-${tipo.id}`}
                    className={`rounded-full border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-cream-border-strong bg-cream text-[#3d5844] hover:border-brand-500"
                    }`}
                  >
                    <span aria-hidden className="mr-1">{tipo.emoji}</span>
                    {tipo.name}
                  </button>
                );
              })}
            </div>
          </div>
          {draft.family !== "" && (
            <div className="mt-2.5">
              <label
                className="text-[10px] font-bold text-[#6c8070] uppercase tracking-widest"
                htmlFor="editor-subtarea"
              >
                Sub-tarea dentro del tipo (opcional)
              </label>
              <select
                id="editor-subtarea"
                data-testid="editor-subtarea"
                value={draft.subTareaId}
                onChange={(e) => set("subTareaId", e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-cream-border-strong bg-cream px-3 text-sm font-semibold text-peel focus:outline-none focus:border-brand-500"
              >
                <option value="">— Sin sub-tarea —</option>
                {subsDelTipo.map((st) => (
                  <option key={st.id} value={st.id} data-testid={`editor-subtarea-opt-${st.id}`}>
                    {st.name}
                  </option>
                ))}
                {subTareaFuera && (
                  <option value={draft.subTareaId}>(otro ámbito) {subTareaFuera}</option>
                )}
              </select>
            </div>
          )}
          {taskTipoMeta(draft.family) && (
            <p className="mt-2 text-[10px] font-bold text-brand-600" data-testid="editor-family-current">
              Clasificada como: {taskTipoMeta(draft.family)!.name}
              {subsDelTipo.find((st) => st.id === draft.subTareaId)
                ? ` · ${subsDelTipo.find((st) => st.id === draft.subTareaId)!.name}`
                : ""}
              {" — "}
              {taskTipoMeta(draft.family)!.hint}
            </p>
          )}
        </div>

        {/* ---------- CLASIFICACIÓN TAXONÓMICA NIVEL 3 (mock: multiselección cruzada) ---------- */}
        <SectionTitle>
          Clasificación Taxonómica · Nivel 3 (Multiselección Cruzada)
        </SectionTitle>
        <div className="rounded-2xl bg-cream-dark/70 px-3 py-2.5" data-testid="editor-nivel3">
          {LEVEL3_BLOQUES.map((bloque) => (
            <div key={bloque} className={bloque !== "Físicas" ? "mt-2.5" : ""}>
              <p className="text-[9px] font-black text-[#6c8070] uppercase tracking-widest">
                {bloque}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {TASK_TAXONOMY_LEVEL3.filter((c) => c.bloque === bloque).map((cat) => {
                  const active = draft.nivel3Ids.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        set(
                          "nivel3Ids",
                          active
                            ? draft.nivel3Ids.filter((x) => x !== cat.id)
                            : [...draft.nivel3Ids, cat.id],
                        )
                      }
                      aria-pressed={active}
                      data-testid={`editor-nivel3-${cat.id}`}
                      className={`rounded-full border px-2.5 py-1.5 text-[11px] font-bold transition ${
                        active
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-cream-border-strong bg-cream text-[#3d5844] hover:border-brand-500"
                      }`}
                    >
                      {cat.nombre}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {draft.nivel3Ids.length > 0 && (
            <p className="mt-2 text-[10px] font-bold text-brand-600" data-testid="editor-nivel3-count">
              {draft.nivel3Ids.length} categorí{draft.nivel3Ids.length === 1 ? "a" : "as"} Nivel 3 marcada{draft.nivel3Ids.length === 1 ? "" : "s"} ·{" "}
              {draft.nivel3Ids
                .map((id) => TASK_TAXONOMY_LEVEL3.find((c) => c.id === id)?.nombre)
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>

        {/* ---------- Ingeniería del espacio y la carga ---------- */}
        <SectionTitle>Ingeniería del espacio y la carga</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-cream-dark/70 px-3 py-2">
            <p className="text-[10px] font-bold text-[#6c8070] uppercase tracking-widest">
              LARGO (M)
            </p>
            <Input
              type="number"
              inputMode="numeric"
              min={3}
              max={140}
              value={draft.spaceLengthM}
              onChange={(e) => set("spaceLengthM", e.target.value)}
              placeholder="—"
              className="mt-1 h-11 rounded-xl bg-cream border-cream-border-strong text-peel text-lg font-black placeholder:text-[#8a9a8d]"
            />
          </div>
          <div className="rounded-2xl bg-cream-dark/70 px-3 py-2">
            <p className="text-[10px] font-bold text-[#6c8070] uppercase tracking-widest">
              ANCHO (M)
            </p>
            <Input
              type="number"
              inputMode="numeric"
              min={3}
              max={140}
              value={draft.spaceWidthM}
              onChange={(e) => set("spaceWidthM", e.target.value)}
              placeholder="—"
              className="mt-1 h-11 rounded-xl bg-cream border-cream-border-strong text-peel text-lg font-black placeholder:text-[#8a9a8d]"
            />
          </div>
        </div>
        <Input
          value={draft.spaceNote}
          onChange={(e) => set("spaceNote", e.target.value)}
          placeholder="Nota del espacio — ej. «con dos zonas laterales libres»"
          maxLength={200}
          className="mt-2 min-h-[44px] rounded-2xl bg-cream-dark/70 border-cream-border text-peel placeholder:text-[#8a9a8d]"
        />

        {/* ---------- Zona del campo donde se hace (petición del míster) ---------- */}
        <div className="mt-3 rounded-2xl bg-cream-dark/70 px-3 py-2.5" data-testid="editor-zona-seccion">
          <p className="text-[10px] font-bold text-[#6c8070] uppercase tracking-widest">
            Zona del campo donde se hace
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {FIELD_ZONES.map((z) => {
              const active = draft.fieldZoneLabel === z.value;
              return (
                <button
                  key={z.value}
                  type="button"
                  data-testid={`editor-zona-${z.value}`}
                  title={z.hint}
                  onClick={() => set("fieldZoneLabel", z.value)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-cream-border-strong bg-cream text-[#3d5844] hover:border-brand-500"
                  }`}
                >
                  {z.label}
                </button>
              );
            })}
          </div>

          {/* Mini-campo: DIBUJA la zona activa (real, petición del míster)
              y encima acepta el pin exacto opcional */}
          <div
            onClick={handlePinField}
            data-testid="editor-mini-campo"
            style={{ touchAction: "manipulation" }}
            className="relative mt-2.5 aspect-[16/10] w-full cursor-crosshair overflow-hidden rounded-xl border-2 border-[#4c7a55] bg-[#e8f1e2]"
          >
            {/* Marcas del campo: el perímetro se conserva SIEMPRE; las marcas
                de fútbol (porterías/áreas, línea y círculo de medio campo)
                DESAPARECEN con «Campo en blanco» — definición del míster:
                campo en blanco = sin porterías y sin líneas de medio campo. */}
            <div
              data-testid="editor-campo-perimetro"
              className="pointer-events-none absolute inset-2 rounded-lg border border-[#4c7a55]/50"
            />
            {draft.fieldZoneLabel !== "CAMPO_EN_BLANCO" && (
              <>
                <div
                  data-testid="editor-campo-circulo"
                  className="pointer-events-none absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#4c7a55]/50"
                />
                <div
                  data-testid="editor-campo-medio"
                  className="pointer-events-none absolute left-1/2 top-2 bottom-2 w-px bg-[#4c7a55]/50"
                />
                <div
                  data-testid="editor-campo-area-izq"
                  className="pointer-events-none absolute left-2 top-1/2 h-12 w-7 -translate-y-1/2 border-y border-r border-[#4c7a55]/50"
                />
                <div
                  data-testid="editor-campo-area-der"
                  className="pointer-events-none absolute right-2 top-1/2 h-12 w-7 -translate-y-1/2 border-y border-l border-[#4c7a55]/50"
                />
              </>
            )}
            {/* El dibujo responde al botón de zona activo: sombreado + etiqueta.
                pointer-events-none para que el pin siga funcionando encima. */}
            {(() => {
              const r = fieldZoneRect(draft.fieldZoneLabel);
              // CAMPO EN BLANCO: el dibujo queda SIN overlay (petición del
              // míster) — el pin exacto sigue funcionando encima.
              if (!r) return null;
              const zona = FIELD_ZONES.find((zz) => zz.value === draft.fieldZoneLabel);
              const estrecha = r.width < 30; // áreas: etiqueta anclada, no centrada
              return (
                <div
                  data-testid="editor-zona-overlay"
                  data-zona={draft.fieldZoneLabel}
                  aria-hidden
                  className="pointer-events-none absolute rounded-lg border-2 border-brand-600/80 bg-brand-600/25 shadow-inner transition-all duration-200"
                  style={{
                    left: `${r.left}%`,
                    top: `${r.top}%`,
                    width: `${r.width}%`,
                    height: `${r.height}%`,
                  }}
                >
                  <span
                    className={`absolute whitespace-nowrap rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-brand-600 shadow ${
                      estrecha
                        ? r.left < 50
                          ? "left-0.5 top-1/2 -translate-y-1/2"
                          : "right-0.5 top-1/2 -translate-y-1/2"
                        : "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                    }`}
                  >
                    {zona?.label ?? "Todo el campo"}
                  </span>
                </div>
              );
            })()}
            {draft.fieldZoneX && draft.fieldZoneY && (
              <div
                data-testid="editor-zona-pin"
                className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand-600 shadow"
                style={{ left: `${draft.fieldZoneX}%`, top: `${draft.fieldZoneY}%` }}
              />
            )}
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="text-[10px] text-[#6c8070]" data-testid="editor-zona-ayuda">
              {draft.fieldZoneLabel === "CAMPO_EN_BLANCO"
                ? "Campo en blanco: sin porterías ni líneas de medio campo · toca el mini-campo para fijar el punto exacto (opcional)."
                : "La zona sombreada es la marcada arriba · toca el mini-campo para fijar el punto exacto (opcional)."}
            </p>
            {draft.fieldZoneX && (
              <button
                type="button"
                onClick={() => {
                  set("fieldZoneX", "");
                  set("fieldZoneY", "");
                }}
                className="shrink-0 text-[10px] font-bold text-[#6c8070] underline underline-offset-2"
              >
                Quitar pin
              </button>
            )}
          </div>
        </div>

        {/* ---------- Vídeo REAL de la tarea ---------- */}
        <div className="mt-3 rounded-2xl bg-cream-dark/70 px-3 py-2.5">
          <p className="text-[10px] font-bold text-[#6c8070] uppercase tracking-widest">
            Vídeo REAL de la tarea
          </p>
          <Input
            value={draft.videoUrl}
            onChange={(e) => set("videoUrl", e.target.value)}
            placeholder="https://… enlace del vídeo grabado en esta zona"
            maxLength={300}
            className="mt-2 min-h-[44px] rounded-2xl bg-cream border-cream-border text-peel placeholder:text-[#8a9a8d]"
          />
          <p className="mt-1 text-[10px] text-[#6c8070]">
            Grábala en los metros y la zona marcados arriba: así el vídeo y la ficha cuentan lo mismo.
          </p>
        </div>

        <div className="space-y-2 mt-2">
          <Stepper
            label="Jugadores mínimo"
            value={draft.playersMin}
            onChange={(v) => set("playersMin", v)}
            min={1}
            max={40}
          />
          <div className="flex items-center justify-between rounded-2xl bg-cream-dark/70 px-3 py-2">
            <span className="text-sm font-semibold text-[#3d5844]">Jugadores máximo</span>
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={40}
              value={draft.playersMax}
              onChange={(e) => set("playersMax", e.target.value)}
              placeholder="libre"
              className="w-24 h-11 rounded-xl bg-cream border-cream-border-strong text-peel text-lg font-black text-center placeholder:text-[#8a9a8d] placeholder:text-sm placeholder:font-semibold"
            />
          </div>
          <Stepper
            label="Duración"
            suffix="min"
            value={draft.durationMin}
            onChange={(v) => set("durationMin", v)}
            min={1}
            max={180}
            step={5}
          />
          <Input
            value={draft.repetitions}
            onChange={(e) => set("repetitions", e.target.value)}
            placeholder="Repeticiones — ej. «3 series x 6'»"
            maxLength={80}
            className="min-h-[44px] rounded-2xl bg-cream-dark/70 border-cream-border text-peel placeholder:text-[#8a9a8d]"
          />
        </div>

        {/* ---------- Intensidad ---------- */}
        <SectionTitle>Intensidad — el motor la cruza con la fatiga del Pulso</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          {(["LOW", "MEDIUM", "HIGH"] as const).map((i) => {
            const meta = INTENSITY_META[i];
            const selected = draft.intensity === i;
            return (
              <button
                key={i}
                type="button"
                onClick={() => set("intensity", i)}
                aria-pressed={selected}
                className={`min-h-[52px] rounded-2xl border text-sm font-bold transition flex items-center justify-center gap-2 ${
                  selected ? meta.chip : "bg-cream-dark/70 border-cream-border text-[#5d7263]"
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${meta.dot}`} aria-hidden />
                {meta.label}
              </button>
            );
          })}
        </div>

        {/* ---------- Definición del Trabajo + Etapa (petición del míster: al lado de espacio, jugadores, intensidad) ---------- */}
        <SectionTitle>Definición del Trabajo</SectionTitle>
        <Textarea
          id="editor-definicion-trabajo"
          value={draft.definicionTrabajo}
          onChange={(e) => set("definicionTrabajo", e.target.value)}
          placeholder="Qué es este trabajo — ej. «Rondo 6v2 que obliga a la salida de balón en triple cambio de orientación»…"
          maxLength={600}
          rows={3}
          data-testid="editor-definicion-trabajo"
          className="rounded-2xl bg-cream-dark/70 border-cream-border text-peel placeholder:text-[#8a9a8d]"
        />

        <SectionTitle>Etapa — Proceso de Formación (multiselección)</SectionTitle>
        <div className="flex flex-wrap gap-1.5" data-testid="editor-etapas">
          {ETAPAS_FORMACION.map((etapa, i) => {
            const active = draft.etapasFormacion.includes(etapa);
            return (
              <button
                key={etapa}
                type="button"
                onClick={() =>
                  set(
                    "etapasFormacion",
                    active
                      ? draft.etapasFormacion.filter((x) => x !== etapa)
                      : [...draft.etapasFormacion, etapa],
                  )
                }
                aria-pressed={active}
                data-testid={`editor-etapa-${i}`}
                className={`rounded-full border px-3 py-2 text-xs font-bold transition ${
                  active
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "bg-cream-dark/60 border-cream-border text-[#3d5844] hover:border-brand-500"
                }`}
              >
                {etapa}
              </button>
            );
          })}
        </div>

        {/* ---------- Listas de conocimiento ---------- */}
        <SectionTitle>Reglas de provocación</SectionTitle>
        <ListEditor
          label="Reglas que provocan el comportamiento objetivo"
          placeholder="ej. «robo en 5s = gol vale doble»"
          items={draft.rules}
          onChange={(items) => set("rules", items)}
        />

        <SectionTitle>Puntos de co-achéo</SectionTitle>
        <ListEditor
          label="Claves para el segundo entrenador en el campo"
          placeholder="ej. «ángulos de pase superiores a 45°»"
          items={draft.points}
          onChange={(items) => set("points", items)}
        />

        <SectionTitle>Herramientas del entrenamiento</SectionTitle>
        <GearPicker items={draft.equipment} onChange={(items) => set("equipment", items)} />

        <SectionTitle>Materiales</SectionTitle>
        <ListEditor
          label="Material necesario"
          placeholder="ej. «conos», «petos 2 colores»…"
          items={draft.materials}
          onChange={(items) => set("materials", items)}
        />

        <SectionTitle>Diagrama (opcional)</SectionTitle>
        <Input
          value={draft.diagramUrl}
          onChange={(e) => set("diagramUrl", e.target.value)}
          placeholder="URL de la pizarra / esquema (http…)"
          maxLength={300}
          inputMode="url"
          className="min-h-[44px] rounded-2xl bg-cream-dark/70 border-cream-border text-peel placeholder:text-[#8a9a8d]"
        />

        {/* ---------- PIZARRA TÁCTICA ANIMADA (se guarda con la ficha) ---------- */}
        <div className="mt-5">
          <TacticalAnimationBuilder
            value={draft.animationData}
            onChange={(anim) => set("animationData", anim)}
            taskId={task?.id ?? "borrador"}
            equipment={draft.equipment}
            zoneLabel={draft.fieldZoneLabel}
          />
        </div>

        {/* ---------- MOTOR DE RECETAS ---------- */}
        <SectionTitle>
          Recetas — qué subprincipios corrige esta tarea (relevancia 1-3)
        </SectionTitle>
        <div className="rounded-2xl bg-cream-dark/60 p-3">
          <Input
            value={spQuery}
            onChange={(e) => setSpQuery(e.target.value)}
            placeholder="Buscar subprincipio para conectar…"
            className="min-h-[44px] rounded-xl bg-cream border-cream-border-strong text-peel placeholder:text-[#8a9a8d]"
            aria-label="Buscar subprincipio"
          />
          {spQuery.trim() && spCandidates.length > 0 && (
            <div className="mt-2 max-h-44 overflow-y-auto rounded-xl border border-cream-border divide-y divide-cream-border">
              {spCandidates.map((s) => {
                const pMeta = PHASE_META[s.phase] ?? PHASE_META.OFFENSIVE;
                const origin = s.clubId === null ? ORIGIN_META.cathedral : ORIGIN_META.club;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => addRecipe(s)}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-cream-dark/75 min-h-[44px]"
                  >
                    <span className="text-sm font-semibold text-[#2a4630] flex-1 min-w-0 truncate">
                      {s.name}
                    </span>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-black border ${pMeta.chip}`}
                    >
                      {pMeta.label}
                    </span>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-black border ${origin.chip}`}
                    >
                      {origin.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {spQuery.trim() && spCandidates.length === 0 && (
            <p className="text-xs text-[#6c8070] mt-2">Sin resultados para «{spQuery}».</p>
          )}

          {/* Recetas conectadas */}
          {draft.recipes.length > 0 ? (
            <div className="mt-3 space-y-2">
              {draft.recipes.map((r) => {
                const sp = subprinciples.find((s) => s.id === r.subPrincipleId);
                return (
                  <div key={r.subPrincipleId} className="rounded-xl bg-white border border-cream-border p-2.5">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-peel flex-1 min-w-0 truncate">
                        {sp?.name ?? "subprincipio"}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          set(
                            "recipes",
                            draft.recipes.filter((x) => x.subPrincipleId !== r.subPrincipleId),
                          )
                        }
                        aria-label={`Quitar receta: ${sp?.name ?? ""}`}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6c8070] hover:text-[#b4232a] hover:bg-[#c62f32]/10 shrink-0"
                      >
                        <X className="w-4 h-4" aria-hidden />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 mt-2">
                      {([3, 2, 1] as const).map((rel) => {
                        const meta = RELEVANCE_META[rel];
                        const active = r.relevance === rel;
                        return (
                          <button
                            key={rel}
                            type="button"
                            onClick={() =>
                              set(
                                "recipes",
                                draft.recipes.map((x) =>
                                  x.subPrincipleId === r.subPrincipleId
                                    ? { ...x, relevance: rel }
                                    : x,
                                ),
                              )
                            }
                            aria-pressed={active}
                            title={meta.hint}
                            className={`min-h-[40px] rounded-lg border text-xs font-black transition ${
                              active ? meta.btn : "bg-cream border-cream-border text-[#6c8070]"
                            }`}
                          >
                            {rel} · {meta.label}
                          </button>
                        );
                      })}
                    </div>
                    <Input
                      value={r.usageNote}
                      onChange={(e) =>
                        set(
                          "recipes",
                          draft.recipes.map((x) =>
                            x.subPrincipleId === r.subPrincipleId
                              ? { ...x, usageNote: e.target.value }
                              : x,
                          ),
                        )
                      }
                      placeholder="Nota de uso — ¿cuándo usarla para este objetivo?"
                      maxLength={200}
                      className="mt-2 min-h-[40px] rounded-xl bg-cream border-cream-border text-peel text-sm placeholder:text-[#8a9a8d]"
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#6c8070] mt-2">
              Sin recetas la tarea no aparecerá en la prescripción del motor. Conéctala a la
              taxonomía para que el lunes sepa cuándo usarla.
            </p>
          )}
        </div>

        {/* ---------- Guardar ---------- */}
        <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-1 bg-gradient-to-t from-zinc-900 via-zinc-900 to-transparent">
          <Button
            onClick={save}
            disabled={saving}
            className="w-full min-h-[56px] rounded-2xl bg-brand-600 hover:bg-brand text-white font-black text-base"
          >
            {saving ? (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden />
            ) : (
              <>
                <Save className="w-5 h-5" aria-hidden />
                {task ? "Guardar cambios" : "Crear tarea"}
              </>
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
