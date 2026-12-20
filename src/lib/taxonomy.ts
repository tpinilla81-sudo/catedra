export type PositionCode =
  | "POR"
  | "LTD"
  | "LTI"
  | "DFC"
  | "CAR_D"
  | "CAR_I"
  | "MCD"
  | "PD"
  | "PO"
  | "MC"
  | "MCO"
  | "MD"
  | "MI"
  | "ED"
  | "EI"
  | "DC";

export type PositionZone = "porteria" | "defensa" | "mediocampo" | "ataque";

export interface PositionMeta {
  code: PositionCode;
  short: string;
  label: string;
  zone: PositionZone;
  aliases: ReadonlyArray<string>;
}

export const POSITIONS_META: ReadonlyArray<PositionMeta> = [
  { code: "POR", short: "POR", label: "Portero", zone: "porteria", aliases: ["gk", "portero", "arquero"] },
  { code: "LTD", short: "LTD", label: "Lateral derecho", zone: "defensa", aliases: ["rb", "ld", "lateral derecho"] },
  { code: "LTI", short: "LTI", label: "Lateral izquierdo", zone: "defensa", aliases: ["lb", "li", "lateral izquierdo"] },
  { code: "DFC", short: "DFC", label: "Defensa central", zone: "defensa", aliases: ["cb", "dfc", "central"] },
  { code: "CAR_D", short: "CAD", label: "Carrilero derecho", zone: "defensa", aliases: ["rwb", "card", "carrilero derecho"] },
  { code: "CAR_I", short: "CAI", label: "Carrilero izquierdo", zone: "defensa", aliases: ["lwb", "cari", "carrilero izquierdo"] },
  { code: "MCD", short: "MCD", label: "Mediocentro defensivo", zone: "mediocampo", aliases: ["cdm", "mcd", "pivote"] },
  { code: "PD", short: "PD", label: "Pivote defensivo", zone: "mediocampo", aliases: ["pd", "pivote defensivo"] },
  { code: "PO", short: "PO", label: "Pivote ofensivo", zone: "mediocampo", aliases: ["po", "pivote ofensivo"] },
  { code: "MC", short: "MC", label: "Mediocentro", zone: "mediocampo", aliases: ["cm", "mc", "interior"] },
  { code: "MCO", short: "MCO", label: "Mediapunta", zone: "mediocampo", aliases: ["cam", "mco", "enganche"] },
  { code: "MD", short: "MD", label: "Interior derecho", zone: "mediocampo", aliases: ["rm", "md", "banda derecha"] },
  { code: "MI", short: "MI", label: "Interior izquierdo", zone: "mediocampo", aliases: ["lm", "mi", "banda izquierda"] },
  { code: "ED", short: "ED", label: "Extremo derecho", zone: "ataque", aliases: ["rw", "ed", "extremo derecho"] },
  { code: "EI", short: "EI", label: "Extremo izquierdo", zone: "ataque", aliases: ["lw", "ei", "extremo izquierdo"] },
  { code: "DC", short: "DC", label: "Delantero centro", zone: "ataque", aliases: ["st", "cf", "dc", "delantero"] },
];

export const ALL_POSITIONS: ReadonlyArray<PositionCode> = POSITIONS_META.map((p) => p.code);

export const POSITION_SHORT = Object.fromEntries(
  POSITIONS_META.map((item) => [item.code, item.short]),
) as Record<PositionCode, string>;

export const POSITION_LABEL = Object.fromEntries(
  POSITIONS_META.map((item) => [item.code, item.label]),
) as Record<PositionCode, string>;

export const POSITION_ZONE = Object.fromEntries(
  POSITIONS_META.map((item) => [item.code, item.zone]),
) as Record<PositionCode, PositionZone>;

export function normalizePositionCode(raw: string | null | undefined): PositionCode | null {
  if (!raw) return null;
  const clean = raw.trim().toUpperCase();
  if ((ALL_POSITIONS as ReadonlyArray<string>).includes(clean)) {
    return clean as PositionCode;
  }
  const lower = raw.trim().toLowerCase();
  for (const meta of POSITIONS_META) {
    if (meta.short.toLowerCase() === lower || meta.aliases.includes(lower)) {
      return meta.code;
    }
  }
  return null;
}

export interface TaxonomyFlagMeta {
  code: string;
  label: string;
  shortLabel?: string;
  tone?: "ok" | "warn" | "danger" | "info" | "neutral";
  color?: string;
}

function createMetaRecord<T extends Record<string, TaxonomyFlagMeta>>(entries: T): T {
  return entries;
}

export const PLAYER_STATUS_META = createMetaRecord({
  AVAILABLE: { code: "AVAILABLE", label: "Disponible", shortLabel: "Disp.", tone: "ok", color: "#16a34a" },
  DOUBT: { code: "DOUBT", label: "Duda", shortLabel: "Duda", tone: "warn", color: "#d97706" },
  INJURED: { code: "INJURED", label: "Lesionado", shortLabel: "Les.", tone: "danger", color: "#dc2626" },
  SUSPENDED: { code: "SUSPENDED", label: "Sancionado", shortLabel: "Sanc.", tone: "neutral", color: "#475569" },
  REST: { code: "REST", label: "Descanso", shortLabel: "Desc.", tone: "info", color: "#0284c7" },
});

export const CLINICAL_FLAG_META = createMetaRecord({
  NONE: { code: "NONE", label: "Sin alerta clínica", shortLabel: "OK", tone: "ok", color: "#16a34a" },
  OVERLOAD: { code: "OVERLOAD", label: "Sobrecarga muscular", shortLabel: "Sobrec.", tone: "warn", color: "#d97706" },
  READAPTATION: { code: "READAPTATION", label: "Readaptación", shortLabel: "Readap.", tone: "info", color: "#0284c7" },
  INJURY: { code: "INJURY", label: "Lesión activa", shortLabel: "Lesión", tone: "danger", color: "#dc2626" },
});

export const FATIGUE_FLAG_META = createMetaRecord({
  LOW: { code: "LOW", label: "Fatiga baja", shortLabel: "Baja", tone: "ok", color: "#16a34a" },
  MODERATE: { code: "MODERATE", label: "Fatiga moderada", shortLabel: "Mod.", tone: "warn", color: "#d97706" },
  HIGH: { code: "HIGH", label: "Fatiga alta", shortLabel: "Alta", tone: "danger", color: "#dc2626" },
  CRITICAL: { code: "CRITICAL", label: "Fatiga crítica", shortLabel: "Crít.", tone: "danger", color: "#991b1b" },
});

export const TACTICAL_FLAG_META = createMetaRecord({
  ON_PLAN: { code: "ON_PLAN", label: "En plan táctico", shortLabel: "Plan", tone: "ok", color: "#16a34a" },
  ADJUSTMENT: { code: "ADJUSTMENT", label: "Ajuste posicional", shortLabel: "Ajuste", tone: "warn", color: "#d97706" },
  UNDERPERFORM: { code: "UNDERPERFORM", label: "Por debajo del nivel", shortLabel: "Bajo", tone: "danger", color: "#dc2626" },
  HIGHLIGHT: { code: "HIGHLIGHT", label: "Destacado", shortLabel: "Dest.", tone: "info", color: "#2563eb" },
});

export const TACTICAL_TAG_META = createMetaRecord({
  PRESSING: { code: "PRESSING", label: "Presión tras pérdida", shortLabel: "Presión", tone: "info", color: "#0f766e" },
  BUILD_UP: { code: "BUILD_UP", label: "Salida limpia", shortLabel: "Salida", tone: "ok", color: "#1d4ed8" },
  TRANSITION: { code: "TRANSITION", label: "Transición rápida", shortLabel: "Trans.", tone: "warn", color: "#c2410c" },
  SET_PIECE: { code: "SET_PIECE", label: "Balón parado", shortLabel: "ABP", tone: "neutral", color: "#4338ca" },
  DISCIPLINE: { code: "DISCIPLINE", label: "Disciplina táctica", shortLabel: "Disc.", tone: "ok", color: "#15803d" },
});

export const RPE_LOAD_META = createMetaRecord({
  LIGHT: { code: "LIGHT", label: "Carga ligera", shortLabel: "1–3", tone: "ok", color: "#16a34a" },
  MEDIUM: { code: "MEDIUM", label: "Carga media", shortLabel: "4–6", tone: "info", color: "#0284c7" },
  HARD: { code: "HARD", label: "Carga alta", shortLabel: "7–8", tone: "warn", color: "#d97706" },
  MAX: { code: "MAX", label: "Esfuerzo máximo", shortLabel: "9–10", tone: "danger", color: "#dc2626" },
});

export function rpeLoadLevel(rpe: number | null | undefined): keyof typeof RPE_LOAD_META {
  if (typeof rpe !== "number" || Number.isNaN(rpe)) return "MEDIUM";
  if (rpe <= 3) return "LIGHT";
  if (rpe <= 6) return "MEDIUM";
  if (rpe <= 8) return "HARD";
  return "MAX";
}

export interface PhaseSubtaskDef {
  id: string;
  name: string;
  groupKey: string;
  groupLabel: string;
  sortOrder: number;
}

export interface PhaseOrganizationDef {
  phaseKey: string;
  label: string;
  aliases: ReadonlyArray<string>;
  groups: ReadonlyArray<{
    groupKey: string;
    groupLabel: string;
    items: ReadonlyArray<{ id: string; name: string }>;
  }>;
}

export const PHASE_ORGANIZATIONS: ReadonlyArray<PhaseOrganizationDef> = [
  {
    phaseKey: "ACTIVATION",
    label: "Activación",
    aliases: ["activacion", "calentamiento"],
    groups: [],
  },
  {
    phaseKey: "OFFENSIVE",
    label: "Fase Ofensiva",
    aliases: ["fase_ofensiva", "ofensiva", "ataque"],
    groups: [
      {
        groupKey: "JUEGOS_DE_POSICION",
        groupLabel: "Juegos de posición",
        items: [
         { id: "off-pos-ubicacion-ocupacion-espacial", name: "Tareas de ubicación y ocupación espacial" },
          { id: "off-pos-relaciones-posicionales", name: "Tareas de establecimiento de relaciones posicionales" },
          { id: "off-pos-movilidad-reorganizacion", name: "Tareas de movilidad y reorganización posicional" },
          { id: "off-pos-progresion-superacion-lineas", name: "Tareas de progresión y superación de líneas" },
          { id: "off-pos-ocupacion-zonas-finalizacion", name: "Tareas de ocupación y organización en zonas de finalización" },
