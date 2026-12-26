// ============================================================================
// TAXONOMÍA COMPARTIDA — El vocabulario táctico de la Cátedra en la UI
// ----------------------------------------------------------------------------
// Fuente única de verdad para etiquetas, colores y agrupaciones. La usan
// componentes de servidor y de cliente (sin dependencias de Prisma).
// ============================================================================

import { PLANIFICACION_METODOLOGICA } from "@/lib/task-taxonomy";

import {
  Cloud,
  Crosshair,
  FastForward,
  Flag,
  Goal,
  Hand,
  HeartPulse,
  Landmark,
  Shield,
  ShieldAlert,
  Swords,
  TrendingDown,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";

// ---------- Posiciones ----------

export const POSITION_LABEL: Record<string, string> = {
  GK: "Portero",
  CB: "Central",
  LB: "Lateral izq.",
  RB: "Lateral der.",
  LWB: "Carrilero izq.",
  RWB: "Carrilero der.",
  PD: "Pivote defensivo",
  PO: "Pivote ofensivo",
  CM: "Medio centro",
  AM: "Mediapunta",
  LM: "Interior izq.",
  RM: "Interior der.",
  LW: "Extremo izq.",
  RW: "Extremo der.",
  SS: "Media punta",
  CF: "Delantero centro",
};

export const ALL_POSITIONS = Object.keys(POSITION_LABEL) as PositionCode[];

/** Filtros rápidos por demarcación principal (1 toque) */
export const POSITION_GROUPS: Array<{
  key: string;
  label: string;
  positions: string[];
}> = [
  { key: "GK", label: "Porteros", positions: ["GK"] },
  { key: "DEF", label: "Defensas", positions: ["CB", "LB", "RB", "LWB", "RWB"] },
  { key: "MED", label: "Medios", positions: ["PD", "PO", "CM", "AM", "LM", "RM"] },
  { key: "DEL", label: "Ataque", positions: ["LW", "RW", "SS", "CF"] },
];

export function positionGroupKey(pos: string): string {
  const group = POSITION_GROUPS.find((g) => g.positions.includes(pos));
  return group?.key ?? "MED";
}

/**
 * Normaliza cualquier denominación (código internacional o castellano de
 * cantera) a la Position del enum. Insensible a mayúsculas y acentos.
 * Devuelve null si no es reconocible.
 */
export function normalizePosition(raw: string): string | null {
  const s = raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (!s) return null;

  const aliases: Record<string, string> = {
    gk: "GK", portero: "GK", portera: "GK", guardameta: "GK", pt: "GK", goalkeeper: "GK",
    cb: "CB", dfc: "CB", central: "CB", "defensa central": "CB", zaga: "CB",
    lb: "LB", li: "LB", "lateral izquierdo": "LB", "lateral izq": "LB", "lateral izquierda": "LB",
    rb: "RB", ld: "RB", "lateral derecho": "RB", "lateral der": "RB",
    lwb: "LWB", ci: "LWB", "carrilero izquierdo": "LWB", "carrilero izq": "LWB",
    rwb: "RWB", cd: "RWB", "carrilero derecho": "RWB", "carrilero der": "RWB",
    dm: "PD", mcd: "PD", pd: "PD", pivote: "PD", pivot: "PD", "medio centro defensivo": "PD", "mediocentro defensivo": "PD", "pivote defensivo": "PD",
    po: "PO", "pivote ofensivo": "PO",
    cm: "CM", mc: "CM", "medio centro": "CM", mediocentro: "CM",
    am: "AM", mco: "AM", mediapunta: "AM", "media punta": "AM", "medio centro ofensivo": "AM", "mediocentro ofensivo": "AM",
    lm: "LM", mi: "LM", "interior izquierdo": "LM", "interior izq": "LM",
    rm: "RM", md: "RM", "interior derecho": "RM", "interior der": "RM",
    lw: "LW", ei: "LW", "extremo izquierdo": "LW", "extremo izq": "LW", "extremo izquierda": "LW",
    rw: "RW", ed: "RW", "extremo derecho": "RW", "extremo der": "RW",
    ss: "SS", sd: "SS", "segundo delantero": "SS", "media punta alta": "SS", "segunda punta": "SS",
    cf: "CF", dc: "CF", "delantero centro": "CF", delantero: "CF", ariete: "CF", punta: "CF",
  };
  return aliases[s] ?? null;
}

// ---------- Semáforo universal ----------

export const SEMAPHORE_META: Record<
  string,
  { label: string; hint: string; dot: string; btn: string; text: string; bg: string; border: string }
> = {
  GREEN: {
    label: "Verde",
    hint: "Buen sabor de boca",
    dot: "bg-brand-400",
    btn: "bg-brand-600/15 border-brand-600/50 text-brand-600",
    text: "text-brand-600",
    bg: "bg-brand-600/15",
    border: "border-brand-600/40",
  },
  AMBER: {
    label: "Ámbar",
    hint: "Con matices",
    dot: "bg-[#e3a93c]",
    btn: "bg-amber-500/15 border-amber-500/50 text-[#8a6206]",
    text: "text-[#8a6206]",
    bg: "bg-amber-500/15",
    border: "border-amber-500/40",
  },
  RED: {
    label: "Rojo",
    hint: "Preocupado",
    dot: "bg-[#e05252]",
    btn: "bg-[#c62f32]/15 border-rose-500/50 text-[#b4232a]",
    text: "text-[#b4232a]",
    bg: "bg-[#c62f32]/15",
    border: "border-rose-500/40",
  },
};

export const PLAYER_STATUS_META: Record<
  string,
  { label: string; chip: string; dot: string }
> = {
  AVAILABLE: { label: "Disponible", chip: "bg-brand-600/15 text-brand-600 border-brand-600/40", dot: "bg-brand-400" },
  INJURED: { label: "Lesionado", chip: "bg-[#c62f32]/15 text-[#b4232a] border-rose-500/40", dot: "bg-[#e05252]" },
  SUSPENDED: { label: "Sancionado", chip: "bg-amber-500/15 text-[#8a6206] border-amber-500/40", dot: "bg-[#e3a93c]" },
  RETURNING: { label: "Reincorporación", chip: "bg-sky-500/15 text-[#0369a1] border-sky-500/40", dot: "bg-sky-400" },
};

// ---------- Eventing de la pizarra ----------

export const EVENT_META: Record<
  string,
  {
    label: string;
    short: string;
    icon: LucideIcon;
    /** clase del botón seleccionado */
    btn: string;
    /** color del punto en la pizarra */
    dot: string;
    /** color del texto de conteo */
    text: string;
    negative: boolean;
  }
> = {
  BALL_LOSS: { label: "Pérdida", short: "P", icon: TrendingDown, btn: "bg-[#c62f32]/20 border-rose-500/60 text-[#8f1d22]", dot: "#f43f5e", text: "text-[#b4232a]", negative: true },
  BALL_RECOVERY: { label: "Recuperación", short: "R", icon: Hand, btn: "bg-brand-600/20 border-brand-600/60 text-brand", dot: "#2e9654", text: "text-brand-600", negative: false },
  POSITIVE_DUEL: { label: "Duelo ganado", short: "D+", icon: Swords, btn: "bg-brand-600/20 border-brand-600/60 text-brand", dot: "#1f7a3d", text: "text-brand-600", negative: false },
  NEGATIVE_DUEL: { label: "Duelo perdido", short: "D−", icon: ShieldAlert, btn: "bg-[#c62f32]/20 border-rose-500/60 text-[#8f1d22]", dot: "#fb7185", text: "text-[#b4232a]", negative: true },
  ATTEMPTED_SHOT: { label: "Remate", short: "T", icon: Crosshair, btn: "bg-amber-500/20 border-amber-500/60 text-amber-200", dot: "#fbbf24", text: "text-[#8a6206]", negative: false },
  GOAL_FOR: { label: "Gol a favor", short: "G+", icon: Goal, btn: "bg-brand-600/20 border-brand-600/60 text-brand", dot: "#2e9654", text: "text-brand-600", negative: false },
  GOAL_AGAINST: { label: "Gol en contra", short: "G−", icon: Goal, btn: "bg-[#c62f32]/20 border-rose-500/60 text-[#8f1d22]", dot: "#e11d48", text: "text-[#b4232a]", negative: true },
  OPPONENT_CHANCE: { label: "Ocasión rival", short: "O", icon: Zap, btn: "bg-amber-500/20 border-amber-500/60 text-amber-200", dot: "#f59e0b", text: "text-[#8a6206]", negative: true },
  CUSTOM: { label: "Otro", short: "C", icon: Cloud, btn: "bg-cream-border-strong/40 border-[#a8a389]/60 text-[#2a4630]", dot: "#a1a1aa", text: "text-[#3d5844]", negative: false },
};

/** Paleta compacta para el marcado exprés (CUSTOM queda para fase 4) */
export const QUICK_EVENT_TYPES: string[] = [
  "BALL_LOSS",
  "BALL_RECOVERY",
  "NEGATIVE_DUEL",
  "POSITIVE_DUEL",
  "ATTEMPTED_SHOT",
  "GOAL_FOR",
  "GOAL_AGAINST",
  "OPPONENT_CHANCE",
];

// ---------- Evaluación táctica en directo (Pilar 3 · tablón 1-clic) ----------

/**
 * Vocabulario canónico del tablón en directo: qué se ve en el jugador mientras
 * se mira el partido. El servidor valida SIEMPRE contra este mapa (la fuente
 * de verdad del tipo POSITIVE/CORRECTIVE); el cliente solo lo pinta.
 * Debe cubrir exactamente los valores del enum TagCode del esquema.
 */
export const TACTICAL_TAG_META: Record<
  string,
  { label: string; type: "POSITIVE" | "CORRECTIVE" }
> = {
  GOOD_UNMARKED: { label: "Desmarque / Profundidad", type: "POSITIVE" },
  PASS_ACCURACY: { label: "Precisión en el pase", type: "POSITIVE" },
  DECISION_MAKING: { label: "Toma de decisiones", type: "POSITIVE" },
  TRACKBACK_QUICK: { label: "Repliegue rápido", type: "POSITIVE" },
  PRESS_INTENSITY: { label: "Presión intensa", type: "POSITIVE" },
  POSITION_FAULT: { label: "Descolgado de línea", type: "CORRECTIVE" },
  OVER_DRIBBLING: { label: "Exceso de conducción", type: "CORRECTIVE" },
  NO_PRESS: { label: "Falta de presión", type: "CORRECTIVE" },
  FATIGUE_NOTICED: { label: "Fatiga visible", type: "CORRECTIVE" },
};

/** Códigos cortos (es) para el chip del jugador en la pizarra en directo */
export const POSITION_SHORT: Record<string, string> = {
  GK: "PT",
  CB: "DFC",
  LB: "LI",
  RB: "LD",
  LWB: "CI",
  RWB: "CD",
  PD: "PD",
  PO: "PO",
  CM: "MC",
  AM: "MCO",
  LM: "MI",
  RM: "MD",
  LW: "EI",
  RW: "ED",
  SS: "SD",
  CF: "DC",
};

// ---------- Ficha rápida en directo (Pilar 3 · 1 toque) ----------

/**
 * Vocabulario canónico de la ficha rápida: los tres ejes de ESTADO del
 * jugador durante el partido (fatiga, clínico y táctico). Estado único por
 * eje — el último toque gana y repetir el toque lo apaga. El servidor valida
 * SIEMPRE contra estos mapas (fuente de verdad); el cliente solo los pinta.
 * Deben cubrir exactamente los enums FatigueFlag / ClinicalFlag / TacticalFlag.
 */
export const FATIGUE_FLAG_META: Record<
  string,
  { label: string; hint: string; emoji: string; dot: string; btn: string; chip: string }
> = {
  FRESH: {
    label: "Fresco / Arriba",
    hint: "Rindiendo al máximo",
    emoji: "",
    dot: "bg-brand-400",
    btn: "bg-brand-600/15 border-brand-600/60 hover:bg-brand-600/25 text-lime-brand",
    chip: "bg-brand-600/15 text-brand-400 border-brand-600/40",
  },
  HEAVY: {
    label: "Cargado / Al límite",
    hint: "Vigila sus minutos",
    emoji: "",
    dot: "bg-amber-400",
    btn: "bg-amber-500/15 border-amber-500/60 hover:bg-amber-500/25 text-amber-200",
    chip: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  },
  EXHAUSTED: {
    label: "Fundido / Pide cambio",
    hint: "Avisa al banquillo ya",
    emoji: "",
    dot: "bg-rose-400",
    btn: "bg-rose-500/15 border-rose-500/60 hover:bg-rose-500/25 text-rose-200",
    chip: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  },
};

export const CLINICAL_FLAG_META: Record<
  string,
  { label: string; hint: string; emoji: string; dot: string; btn: string; chip: string }
> = {
  MINOR: {
    label: "Molestia leve / En observación",
    hint: "Sigue jugando, con vigilancia",
    emoji: "",
    dot: "bg-amber-400",
    btn: "bg-amber-500/15 border-amber-500/60 hover:bg-amber-500/25 text-amber-200",
    chip: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  },
  FORCED_SUB: {
    label: "Golpe fuerte / Cambio forzado",
    hint: "Prioridad máxima en la banqueta",
    emoji: "",
    dot: "bg-rose-400",
    btn: "bg-rose-500/15 border-rose-500/60 hover:bg-rose-500/25 text-rose-200",
    chip: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  },
};

export const TACTICAL_FLAG_META: Record<
  string,
  { label: string; hint: string; emoji: string; dot: string; btn: string; chip: string }
> = {
  EXPLOITING: {
    label: "Explotando su fortaleza",
    hint: "El plan le beneficia: mantiene",
    emoji: "",
    dot: "bg-violet-400",
    btn: "bg-violet-500/15 border-violet-500/60 hover:bg-violet-500/25 text-violet-200",
    chip: "bg-violet-500/15 text-violet-300 border-violet-500/40",
  },
  STRUGGLING: {
    label: "Sufriendo / Necesita ajuste",
    hint: "Revisa el plan con él",
    emoji: "",
    dot: "bg-orange-400",
    btn: "bg-orange-500/15 border-orange-500/60 hover:bg-orange-500/25 text-orange-200",
    chip: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  },
};

// ---------- Carga RPE (Pilar 2 · semáforo de frescura pre-partido) ----------

export type RpeLoadLevel = "FRESH" | "TIGHT" | "FATIGUED" | null;

/**
 * Nivel de carga del RPE reciente (1-10): ≤4 fresco, 5-7 justo, ≥8 fatigado.
 * Función PURA — la usa la vista de plantilla, la importación CSV y la
 * pizarra en directo (ficha pre-partido en la ficha rápida).
 */
export function rpeLoadLevel(rpe: number | null | undefined): RpeLoadLevel {
  if (rpe === null || rpe === undefined) return null;
  if (rpe <= 4) return "FRESH";
  if (rpe <= 7) return "TIGHT";
  return "FATIGUED";
}

/** Chip y punto del nivel de carga RPE (mismo lenguaje visual que Plantilla) */
export const RPE_LOAD_META: Record<
  Exclude<RpeLoadLevel, null>,
  { label: string; chip: string; dot: string }
> = {
  FRESH: {
    label: "Fresco",
    chip: "bg-brand-600/15 text-brand-400 border-brand-600/40",
    dot: "bg-brand-400",
  },
  TIGHT: {
    label: "Con carga",
    chip: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    dot: "bg-amber-400",
  },
  FATIGUED: {
    label: "Fatigado",
    chip: "bg-rose-500/15 text-rose-300 border-rose-500/40",
    dot: "bg-rose-400",
  },
};

// ---------- Varios ----------

export const PHASE_LABEL: Record<string, string> = {
  OFFENSIVE: "Ofensiva",
  DEFENSIVE: "Defensiva",
  OFF_TRANSITION: "Trans. ofensiva",
  DEF_TRANSITION: "Trans. defensiva",
  SET_PIECE: "ABP",
};

/** Icono para el pulso anímico (reutilizable en vistas de plantilla) */
export const MORALE_ICON = HeartPulse;
export const DEFENSE_ICON = Shield;

/** Normaliza nombres para matching en importación (insensible a acentos/caso) */
export function normalizeName(s: string): string {
  return s
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// ============================================================================
// PILAR 1 — BIBLIOTECA DE SABIDURÍA (CÁTEDRA)
// ============================================================================

/** Orden canónico de las 5 fases del juego en toda la biblioteca */
export const PHASE_ORDER: string[] = [
  "OFFENSIVE",
  "DEFENSIVE",
  "OFF_TRANSITION",
  "DEF_TRANSITION",
  "SET_PIECE",
];

export const PHASE_META: Record<
  string,
  { label: string; icon: LucideIcon; chip: string; solid: string; desc: string }
> = {
  OFFENSIVE: {
    label: "Fase Ofensiva",
    icon: Swords,
    chip: "bg-brand-600/15 text-brand-600 border-brand-600/40",
    solid: "text-brand-600",
    desc: "Ataque posicional: creación y ocupación de espacios con el balón.",
  },
  DEFENSIVE: {
    label: "Fase Defensiva",
    icon: Shield,
    chip: "bg-sky-500/15 text-[#0369a1] border-sky-500/40",
    solid: "text-[#0369a1]",
    desc: "Bloque coordinado: compactación, coberturas y presión.",
  },
  OFF_TRANSITION: {
    label: "Transición Ofensiva",
    icon: Zap,
    chip: "bg-amber-500/15 text-[#8a6206] border-amber-500/40",
    solid: "text-[#8a6206]",
    desc: "Pérdida → reacción inmediata: verticalidad en los 5 segundos.",
  },
  DEF_TRANSITION: {
    label: "Transición Defensiva",
    icon: FastForward,
    chip: "bg-violet-500/15 text-[#6d28d9] border-violet-500/40",
    solid: "text-[#6d28d9]",
    desc: "Recuperación → progresión: counter-pressing y repliegue organizado.",
  },
  SET_PIECE: {
    label: "Balón Parado (ABP)",
    icon: Flag,
    chip: "bg-zinc-500/15 text-[#3d5844] border-[#a8a389]/40",
    solid: "text-[#3d5844]",
    desc: "Córners, tiros libres y saques: rutinas de ataque y defensa.",
  },
};

/** Relevancia de la "receta" (TaskSubPrinciple): ponderación 1-3 del motor */
export const RELEVANCE_META: Record<
  number,
  { label: string; hint: string; chip: string; btn: string }
> = {
  3: {
    label: "Núcleo",
    hint: "La corrige de forma directa — primera opción del motor",
    chip: "bg-brand-600/15 text-brand-600 border-brand-600/40",
    btn: "bg-brand-600/20 border-brand-600/60 text-brand",
  },
  2: {
    label: "Refuerza",
    hint: "Trabaja el objetivo de forma secundaria",
    chip: "bg-amber-500/15 text-[#8a6206] border-amber-500/40",
    btn: "bg-amber-500/20 border-amber-500/60 text-amber-200",
  },
  1: {
    label: "Apoyo",
    hint: "Conexión periférica / calentamiento",
    chip: "bg-zinc-500/15 text-[#3d5844] border-[#b9b49c]",
    btn: "bg-cream-border-strong/40 border-[#a8a389]/60 text-[#2a4630]",
  },
};

export const INTENSITY_META: Record<
  string,
  { label: string; chip: string; dot: string }
> = {
  LOW: {
    label: "Suave",
    chip: "bg-brand-600/15 text-brand-600 border-brand-600/40",
    dot: "bg-brand-400",
  },
  MEDIUM: {
    label: "Media",
    chip: "bg-amber-500/15 text-[#8a6206] border-amber-500/40",
    dot: "bg-[#e3a93c]",
  },
  HIGH: {
    label: "Alta",
    chip: "bg-[#c62f32]/15 text-[#b4232a] border-rose-500/40",
    dot: "bg-[#e05252]",
  },
};

/** Origen del contenido de la biblioteca: Cátedra global vs. club */
export const ORIGIN_META: Record<
  "cathedral" | "club",
  { label: string; hint: string; chip: string; icon: LucideIcon }
> = {
  cathedral: {
    label: "Cátedra",
    hint: "Contenido oficial de la plataforma — solo lectura · duplica para personalizar",
    chip: "bg-violet-500/15 text-[#6d28d9] border-violet-500/40",
    icon: Landmark,
  },
  club: {
    label: "Mi club",
    hint: "Contenido propio del club — editable por el cuerpo técnico",
    chip: "bg-brand-600/15 text-brand-600 border-brand-600/40",
    icon: Users,
  },
};

// ============================================================================
// FASES ORGANIZATIVAS + DEMARCACIONES + CATÁLOGO DE SUBTAREAS
// (pegamento para la importación de tareas desde PDF y filtros de tareas:
//  vocabulario canónico derivado de la taxonomía real de la app)
// ============================================================================

/** Claves canónicas de fase (las del editor de tareas + las de importación) */
export type PhaseKey =
  | "ACTIVATION"
  | "OFFENSIVE"
  | "DEFENSIVE_TRANSITION"
  | "DEFENSIVE"
  | "OFFENSIVE_TRANSITION"
  | "RONDOS"
  | "SSG"
  | "CONDITIONED_GAMES"
  | "SET_PIECE";

/** Fases organizativas para filtros y selects de importación */
export const PHASE_ORGANIZATIONS: Array<{ phaseKey: PhaseKey; label: string }> = [
  { phaseKey: "ACTIVATION", label: "Activación" },
  { phaseKey: "OFFENSIVE", label: "Fase Ofensiva" },
  { phaseKey: "OFFENSIVE_TRANSITION", label: "Transición Ofensiva" },
  { phaseKey: "DEFENSIVE", label: "Fase Defensiva" },
  { phaseKey: "DEFENSIVE_TRANSITION", label: "Transición Defensiva" },
  { phaseKey: "RONDOS", label: "Rondos" },
  { phaseKey: "SSG", label: "Espacios Reducidos (SSG)" },
  { phaseKey: "CONDITIONED_GAMES", label: "Partidos Condicionados" },
  { phaseKey: "SET_PIECE", label: "Balón Parado (ABP)" },
];

const claveNormalizada = (v: string): string =>
  (v ?? "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, "_");

const FASES_ALIASES: Record<string, PhaseKey> = {
  ACTIVATION: "ACTIVATION",
  ACTIVACION: "ACTIVATION",
  OFFENSIVE: "OFFENSIVE",
  FASE_OFENSIVA: "OFFENSIVE",
  OFENSIVA: "OFFENSIVE",
  DEFENSIVE: "DEFENSIVE",
  FASE_DEFENSIVA: "DEFENSIVE",
  DEFENSIVA: "DEFENSIVE",
  OFFENSIVE_TRANSITION: "OFFENSIVE_TRANSITION",
  TRANSICION_OFENSIVA: "OFFENSIVE_TRANSITION",
  OFF_TRANSITION: "OFFENSIVE_TRANSITION",
  DEFENSIVE_TRANSITION: "DEFENSIVE_TRANSITION",
  TRANSICION_DEFENSIVA: "DEFENSIVE_TRANSITION",
  DEF_TRANSITION: "DEFENSIVE_TRANSITION",
  RONDOS: "RONDOS",
  RONDO: "RONDOS",
  SSG: "SSG",
  ESPACIOS_REDUCIDOS: "SSG",
  CONDITIONED_GAMES: "CONDITIONED_GAMES",
  PARTIDOS_CONDICIONADOS: "CONDITIONED_GAMES",
  SET_PIECE: "SET_PIECE",
  BALON_PARADO: "SET_PIECE",
  ABP: "SET_PIECE",
};

/** Cualquier variante (acentos, guiones, castellano) → clave canónica de fase.
 *  Desconocida → OFFENSIVE (la fase por defecto del editor). */
export function normalizePhaseKey(raw: string): PhaseKey {
  return FASES_ALIASES[claveNormalizada(raw)] ?? "OFFENSIVE";
}

/** La organización (fase) completa para una clave, o null si no existe */
export function getPhaseOrganization(raw: string): {
  phaseKey: PhaseKey;
  label: string;
} | null {
  const key = normalizePhaseKey(raw);
  return PHASE_ORGANIZATIONS.find((org) => org.phaseKey === key) ?? null;
}

/** Códigos canónicos de demarcación (las claves de POSITION_LABEL/POSITION_SHORT) */
export type PositionCode =
  | "GK"
  | "CB"
  | "LB"
  | "RB"
  | "LWB"
  | "RWB"
  | "PD"
  | "PO"
  | "CM"
  | "AM"
  | "LM"
  | "RM"
  | "LW"
  | "RW"
  | "SS"
  | "CF";

const POSICIONES_ALIASES: Record<string, PositionCode> = {
  GK: "GK",
  POR: "GK",
  PORTERO: "GK",
  CB: "CB",
  DFC: "CB",
  CENTRAL: "CB",
  LB: "LB",
  LTI: "LB",
  LI: "LB",
  RB: "RB",
  LTD: "RB",
  LD: "RB",
  LWB: "LWB",
  CI: "LWB",
  CAR_I: "LWB",
  RWB: "RWB",
  CD: "RWB",
  CAR_D: "RWB",
  PD: "PD",
  MCD: "PD",
  PO: "PO",
  CM: "CM",
  MC: "CM",
  AM: "AM",
  MCO: "AM",
  LM: "LM",
  MI: "LM",
  RM: "RM",
  MD: "RM",
  LW: "LW",
  EI: "LW",
  RW: "RW",
  ED: "RW",
  SS: "SS",
  SD: "SS",
  CF: "CF",
  DC: "CF",
};

/** Cualquier variante de demarcación (castellano, inglés, abreviada) → código
 *  canónico; desconocida → null (la importación la ignora con aviso). */
export function normalizePositionCode(raw: string): PositionCode | null {
  return POSICIONES_ALIASES[claveNormalizada(raw)] ?? null;
}

export type SubtareaPlana = {
  id: string;
  groupKey: string;
  groupLabel: string;
  name: string;
};

/** Catálogo PLANO de subtareas de una fase, derivado de la taxonomía real
 *  (PLANIFICACION_METODOLOGICA): { id, groupKey/groupLabel (el grupo padre), name }. */
export function getFlatSubtasksForPhase(raw: string): SubtareaPlana[] {
  const nodoIdPorFase: Record<PhaseKey, string> = {
    ACTIVATION: "activacion",
    OFFENSIVE: "fase-ofensiva",
    DEFENSIVE_TRANSITION: "transicion-defensiva",
    DEFENSIVE: "fase-defensiva",
    OFFENSIVE_TRANSITION: "transicion-ofensiva",
    RONDOS: "rondos",
    SSG: "ssg",
    CONDITIONED_GAMES: "partidos-condicionados",
    SET_PIECE: "abp",
  };
  const nodo = PLANIFICACION_METODOLOGICA.find(
    (n) => n.id === nodoIdPorFase[normalizePhaseKey(raw)],
  );
  if (!nodo?.children) return [];
  const flat: SubtareaPlana[] = [];
  for (const grupo of nodo.children) {
    if (grupo.children?.length) {
      for (const st of grupo.children) {
        flat.push({
          id: st.id,
          groupKey: grupo.id,
          groupLabel: grupo.label,
          name: st.label,
        });
      }
    } else {
      flat.push({
        id: grupo.id,
        groupKey: nodo.id,
        groupLabel: nodo.label,
        name: grupo.label,
      });
    }
  }
  return flat;
}
