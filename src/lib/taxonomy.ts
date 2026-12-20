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
          { id: "off-pos-generacion-ventajas", name: "Tareas de generación y aprovechamiento de ventajas" },
          { id: "off-pos-equilibrio-ofensivo", name: "Tareas de mantenimiento del equilibrio ofensivo" },
          { id: "off-pos-reproduccion-modelo-ofensivo", name: "Tareas de reproducción del modelo ofensivo" },
        ],
      },
      {
        groupKey: "JUEGOS_DE_POSESION",
        groupLabel: "Juegos de posesión",
        items: [
          { id: "off-pes-conservacion-basica", name: "Conservación básica" },
          { id: "off-pes-conservacion-colectiva", name: "Conservación colectiva" },
          { id: "off-pes-conservacion-superioridad", name: "Conservación con superioridad" },
          { id: "off-pes-conservacion-espacial", name: "Conservación espacial" },
          { id: "off-pes-conservacion-posicional", name: "Conservación posicional" },
          { id: "off-pes-conservacion-progresion", name: "Conservación y progresión" },
          { id: "off-pes-conservacion-profundidad", name: "Conservación y profundidad" },
          { id: "off-pes-conservacion-finalizacion", name: "Conservación y finalización" },
          { id: "off-pes-conservacion-transicion", name: "Conservación y transición" },
        ],
      },
      {
        groupKey: "JUEGOS_DE_PROGRESION",
        groupLabel: "Juegos de progresión",
        items: [
          { id: "off-prg-conservacion-circulacion", name: "Tareas de conservación y circulación" },
          { id: "off-prg-superacion-lineas", name: "Tareas de superación de líneas" },
          { id: "off-prg-progresion-vertical", name: "Tareas de progresión vertical" },
          { id: "off-prg-progresion-espacios", name: "Tareas de progresión por los espacios" },
          { id: "off-prg-progresion-oposicion", name: "Tareas de progresión ante oposición" },
          { id: "off-prg-aplicacion-modelo-juego", name: "Tareas de aplicación al modelo de juego" },
        ],
      },
      {
        groupKey: "JUEGOS_DE_FINALIZACION",
        groupLabel: "Juegos de finalización",
        items: [
          { id: "off-fin-analitica", name: "Tareas de finalización analítica" },
          { id: "off-fin-oposicion-pasiva-condicionada", name: "Tareas de finalización con oposición pasiva o condicionada" },
          { id: "off-fin-oposicion-activa", name: "Tareas de finalización con oposición activa" },
          { id: "off-fin-situaciones-combinativas", name: "Tareas de finalización en situaciones combinativas" },
          { id: "off-fin-contextualizadas-juego", name: "Tareas de finalización contextualizadas en el juego" },
        ],
      },
    ],
  },
  {
    phaseKey: "DEFENSIVE_TRANSITION",
    label: "Transición Defensiva",
    aliases: ["transicion_defensiva", "reaccion_perdida"],
    groups: [],
  },
  {
    phaseKey: "DEFENSIVE",
    label: "Fase Defensiva",
    aliases: ["fase_defensiva", "defensiva", "repliegue"],
    groups: [
      {
        groupKey: "DEF_TAREAS",
        groupLabel: "Tareas defensivas",
        items: [
          { id: "def-ocupacion-distribucion-espacial", name: "Tareas de ocupación y distribución espacial defensiva" },
          { id: "def-relaciones-defensivas", name: "Tareas de establecimiento de relaciones defensivas" },
          { id: "def-movilidad-basculacion-colectiva", name: "Tareas de movilidad y basculación colectiva" },
          { id: "def-presion-orientacion", name: "Tareas de presión y orientación defensiva" },
          { id: "def-proteccion-espacios-porteria", name: "Tareas de protección de espacios y portería" },
          { id: "def-control-vigilancia-adversario", name: "Tareas de control y vigilancia del adversario" },
          { id: "def-equilibrio-seguridad", name: "Tareas de equilibrio y seguridad defensiva" },
          { id: "def-reproduccion-modelo-defensivo", name: "Tareas de reproducción del modelo defensivo" },
        ],
      },
    ],
  },
  {
    phaseKey: "OFFENSIVE_TRANSITION",
    label: "Transición Ofensiva",
    aliases: ["transicion_ofensiva", "contraataque"],
    groups: [],
  },
  {
    phaseKey: "RONDOS",
    label: "Rondos",
    aliases: ["rondo", "rondos"],
    groups: [
      {
        groupKey: "RONDOS_TIPOS",
        groupLabel: "Tipos de rondo",
        items: [
          { id: "rondo-basico-tradicional", name: "Rondo básico o tradicional" },
          { id: "rondo-posicional", name: "Rondo posicional" },
          { id: "rondo-transicion", name: "Rondo de transición" },
          { id: "rondo-direccional", name: "Rondo direccional" },
          { id: "rondo-finalizacion", name: "Rondo con finalización" },
          { id: "rondo-competitivo", name: "Rondo competitivo" },
          { id: "rondo-tactico", name: "Rondo táctico" },
        ],
      },
    ],
  },
  {
    phaseKey: "SSG",
    label: "Tareas en espacios reducidos (SSG)",
    aliases: ["ssg", "espacios_reducidos"],
    groups: [],
  },
  {
    phaseKey: "CONDITIONED_GAMES",
    label: "Partidos condicionados",
    aliases: ["partidos_condicionados", "juegos_condicionados"],
    groups: [],
  },
  {
    phaseKey: "SET_PIECE",
    label: "Tareas para A.B.P.",
    aliases: ["abp", "balon_parado", "estrategia"],
    groups: [
      {
        groupKey: "ABP_ACCIONES",
        groupLabel: "Acciones a balón parado",
        items: [
          { id: "abp-saque-esquina", name: "Saque de esquina" },
          { id: "abp-falta-frontal", name: "Falta frontal" },
          { id: "abp-falta-escorada", name: "Falta escorada" },
          { id: "abp-falta-lateral", name: "Falta lateral" },
          { id: "abp-saque-banda", name: "Saque de banda" },
        ],
      },
    ],
  },
];

export function normalizePhaseKey(raw: string): string {
  const upper = raw.trim().toUpperCase();
  const lower = raw.trim().toLowerCase();
  for (const org of PHASE_ORGANIZATIONS) {
    if (org.phaseKey === upper || org.aliases.includes(lower)) {
      return org.phaseKey;
    }
  }
  return upper;
}

export function getPhaseOrganization(rawPhase: string): PhaseOrganizationDef | undefined {
  const key = normalizePhaseKey(rawPhase);
  return PHASE_ORGANIZATIONS.find((o) => o.phaseKey === key);
}

export function getFlatSubtasksForPhase(rawPhase: string): PhaseSubtaskDef[] {
  const org = getPhaseOrganization(rawPhase);
  if (!org) return [];
  return org.groups.flatMap((group, gIdx) =>
    group.items.map((item, iIdx) => ({
      id: item.id,
      name: item.name,
      groupKey: group.groupKey,
      groupLabel: group.groupLabel,
      sortOrder: (gIdx + 1) * 100 + (iIdx + 1),
    })),
  );
}
