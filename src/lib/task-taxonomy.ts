export type MethodologyNode = {
  id: string;
  label: string;
  children?: MethodologyNode[];
};

export type TaskTipoMeta = {
  id: string;
  name: string;
  hint: string;
  emoji: string;
  color: string;
};

export type Level3Item = {
  id: string;
  nombre: string;
  bloque: string;
  parentId?: string;
};

export const PLANIFICACION_METODOLOGICA: MethodologyNode[] = [
  {
    id: "activacion",
    label: "ACTIVACIÓN",
  },
  {
    id: "coordinacion",
    label: "COORDINACIÓN Y JUEGOS LÚDICOS",
  },
  {
    id: "fase-ofensiva",
    label: "FASE OFENSIVA",
    children: [
      {
        id: "juegos-de-posicion",
        label: "JUEGOS DE POSICIÓN",
        children: [
          { id: "jp-ubicacion-ocupacion", label: "Tareas de ubicación y ocupación espacial" },
          { id: "jp-relaciones-posicionales", label: "Tareas de establecimiento de relaciones posicionales" },
          { id: "jp-movilidad-reorganizacion", label: "Tareas de movilidad y reorganización posicional" },
          { id: "jp-progresion-lineas", label: "Tareas de progresión y superación de líneas" },
          { id: "jp-ocupacion-finalizacion", label: "Tareas de ocupación y organización en zonas de finalización" },
          { id: "jp-generacion-ventajas", label: "Tareas de generación y aprovechamiento de ventajas" },
          { id: "jp-equilibrio-ofensivo", label: "Tareas de mantenimiento del equilibrio ofensivo" },
          { id: "jp-modelo-ofensivo", label: "Tareas de reproducción del modelo ofensivo" },
        ],
      },
      {
        id: "juegos-de-posesion",
        label: "JUEGOS DE POSESIÓN",
        children: [
          { id: "jpos-basica", label: "Conservación básica" },
          { id: "jpos-colectiva", label: "Conservación colectiva" },
          { id: "jpos-superioridad", label: "Conservación con superioridad" },
          { id: "jpos-espacial", label: "Conservación espacial" },
          { id: "jpos-posicional", label: "Conservación posicional" },
          { id: "jpos-progresion", label: "Conservación y progresión" },
          { id: "jpos-profundidad", label: "Conservación y profundidad" },
          { id: "jpos-finalizacion", label: "Conservación y finalización" },
          { id: "jpos-transicion", label: "Conservación y transición" },
          { id: "jpos-circulacion", label: "Tareas de conservación y circulación" },
        ],
      },
      {
        id: "juegos-de-progresion",
        label: "JUEGOS DE PROGRESIÓN",
        children: [
          { id: "jpr-superacion-lineas", label: "Tareas de superación de líneas" },
          { id: "jpr-progresion-vertical", label: "Tareas de progresión vertical" },
          { id: "jpr-progresion-espacios", label: "Tareas de progresión por los espacios" },
          { id: "jpr-progresion-oposicion", label: "Tareas de progresión ante oposición" },
          { id: "jpr-modelo-juego", label: "Tareas de aplicación al modelo de juego" },
        ],
      },
      {
        id: "juegos-de-finalizacion",
        label: "JUEGOS DE FINALIZACIÓN",
        children: [
          { id: "jf-analitica", label: "Tareas de finalización analítica" },
          { id: "jf-oposicion-pasiva", label: "Tareas de finalización con oposición pasiva o condicionada" },
          { id: "jf-oposicion-activa", label: "Tareas de finalización con oposición activa" },
          { id: "jf-combinativas", label: "Tareas de finalización en situaciones combinativas" },
          { id: "jf-contextualizadas", label: "Tareas de finalización contextualizadas en el juego" },
        ],
      },
    ],
  },
  {
    id: "transicion-defensiva",
    label: "TRANSICIÓN DEFENSIVA",
  },
  {
    id: "fase-defensiva",
    label: "FASE DEFENSIVA",
    children: [
      { id: "fd-ocupacion-distribucion", label: "Tareas de ocupación y distribución espacial defensiva" },
      { id: "fd-relaciones-defensivas", label: "Tareas de establecimiento de relaciones defensivas" },
      { id: "fd-movilidad-basculacion", label: "Tareas de movilidad y basculación colectiva" },
      { id: "fd-presion-orientacion", label: "Tareas de presión y orientación defensiva" },
      { id: "fd-proteccion-porteria", label: "Tareas de protección de espacios y portería" },
      { id: "fd-control-vigilancia", label: "Tareas de control y vigilancia del adversario" },
      { id: "fd-equilibrio-seguridad", label: "Tareas de equilibrio y seguridad defensiva" },
      { id: "fd-modelo-defensivo", label: "Tareas de reproducción del modelo defensivo" },
    ],
  },
  {
    id: "transicion-ofensiva",
    label: "TRANSICIÓN OFENSIVA",
  },
  {
    id: "rondos",
    label: "RONDOS",
    children: [
      { id: "rondo-basico", label: "Rondo básico o tradicional" },
      { id: "rondo-posicional", label: "Rondo posicional" },
      { id: "rondo-transicion", label: "Rondo de transición" },
      { id: "rondo-direccional", label: "Rondo direccional" },
      { id: "rondo-finalizacion", label: "Rondo con finalización" },
      { id: "rondo-competitivo", label: "Rondo competitivo" },
      { id: "rondo-tactico", label: "Rondo táctico" },
    ],
  },
  {
    id: "ssg",
    label: "TAREAS EN ESPACIOS REDUCIDOS (SSG)",
  },
  {
    id: "partidos-condicionados",
    label: "PARTIDOS CONDICIONADOS",
  },
  {
    id: "abp",
    label: "TAREAS PARA A.B.P.",
    children: [
      { id: "abp-saque-esquina", label: "SAQUE DE ESQUINA" },
      { id: "abp-falta-frontal", label: "FALTA FRONTAL" },
      { id: "abp-falta-escorada", label: "FALTA ESCORADA" },
      { id: "abp-falta-lateral", label: "FALTA LATERAL" },
      { id: "abp-saque-banda", label: "SAQUE DE BANDA" },
    ],
  },
];

export const ETAPAS_FORMACION = [
  "Iniciación",
  "Desarrollo",
  "Perfeccionamiento",
  "Rendimiento",
] as const;

export const TASK_TIPOS: TaskTipoMeta[] = [
  {
    id: "activacion",
    name: "ACTIVACIÓN",
    hint: "Calentamiento y puesta a punto inicial",
    emoji: "🔥",
    color: "#0c7a43",
  },
  {
    id: "coordinacion",
    name: "COORDINACIÓN Y JUEGOS LÚDICOS",
    hint: "Coordinación motriz y juegos lúdicos previos al juego",
    emoji: "🤹",
    color: "#ea580c",
  },
  {
    id: "fase-ofensiva",
    name: "FASE OFENSIVA",
    hint: "Juegos de posición, posesión, progresión y finalización",
    emoji: "⚽",
    color: "#007a43",
  },
  {
    id: "transicion-defensiva",
    name: "TRANSICIÓN DEFENSIVA",
    hint: "Reacción tras pérdida y repliegue",
    emoji: "🛡️",
    color: "#b45309",
  },
  {
    id: "fase-defensiva",
    name: "FASE DEFENSIVA",
    hint: "Ocupación, basculación, presión y protección de portería",
    emoji: "🧱",
    color: "#1d4ed8",
  },
  {
    id: "transicion-ofensiva",
    name: "TRANSICIÓN OFENSIVA",
    hint: "Contraataque y ataque rápido tras recuperación",
    emoji: "⚡",
    color: "#0f766e",
  },
  {
    id: "rondos",
    name: "RONDOS",
    hint: "Básico, posicional, transición, direccional y táctico",
    emoji: "🔄",
    color: "#6d28d9",
  },
  {
    id: "ssg",
    name: "TAREAS EN ESPACIOS REDUCIDOS (SSG)",
    hint: "Situaciones reducidas de alta densidad e intensidad",
    emoji: "🎯",
    color: "#be123c",
  },
  {
    id: "partidos-condicionados",
    name: "PARTIDOS CONDICIONADOS",
    hint: "Partidos con reglas de provocación y objetivos tácticos",
    emoji: "🏟️",
    color: "#4338ca",
  },
  {
    id: "abp",
    name: "TAREAS PARA A.B.P.",
    hint: "Saques de esquina, faltas frontales, escoradas, laterales y banda",
    emoji: "🚩",
    color: "#8a6206",
  },
];

export const TASK_FAMILY_IDS: string[] = TASK_TIPOS.map((t) => t.id);

export const TASK_TIPO_DEFAULT = "fase-ofensiva";

const TIPO_MAP = new Map<string, TaskTipoMeta>(TASK_TIPOS.map((t) => [t.id, t]));

const LEGACY_FAMILY_ALIAS: Record<string, string> = {
  activacion: "activacion",
  calentamiento: "activacion",
  // La BD guarda la variante UPPERCASE del esquema definitivo (seed y las
  // migraciones 20261214163000 / 20261215000000 escriben «CAL») — sin este
  // alias esas filas caían al clasificador por título y «Regeneración:
  // rondos suaves + movilidad» acababa pintada en RONDOS.
  cal: "activacion",
  // COORDINACIÓN Y JUEGOS LÚDICOS (míster 22-12-2026): variantes razonables
  // del nombre — el id vigente NO lleva guion (los slugs sub-<sección>-…
  // del árbol cortan en el primer guion).
  coordinacion_ludicos: "coordinacion",
  "coordinacion-ludicos": "coordinacion",
  coordinacion_y_juegos_ludicos: "coordinacion",
  juegos_ludicos: "coordinacion",
  ludicos: "coordinacion",
  ofensiva: "fase-ofensiva",
  fase_ofensiva: "fase-ofensiva",
  "fase-ofensiva": "fase-ofensiva",
  ataque: "fase-ofensiva",
  juegos_posicion: "fase-ofensiva",
  juegos_posesion: "fase-ofensiva",
  juegos_progresion: "fase-ofensiva",
  juegos_finalizacion: "fase-ofensiva",
  transicion_defensiva: "transicion-defensiva",
  "transicion-defensiva": "transicion-defensiva",
  defensiva: "fase-defensiva",
  fase_defensiva: "fase-defensiva",
  "fase-defensiva": "fase-defensiva",
  defensa: "fase-defensiva",
  transicion_ofensiva: "transicion-ofensiva",
  "transicion-ofensiva": "transicion-ofensiva",
  rondos: "rondos",
  rondo: "rondos",
  ssg: "ssg",
  espacios_reducidos: "ssg",
  partidos_condicionados: "partidos-condicionados",
  "partidos-condicionados": "partidos-condicionados",
  abp: "abp",
  balon_parado: "abp",
};

export function canonicalFamilyId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase().replace(/\s+/g, "_");
  if (TIPO_MAP.has(key)) return key;
  return LEGACY_FAMILY_ALIAS[key] ?? null;
}

export function taskTipoMeta(raw: string | null | undefined): TaskTipoMeta | undefined {
  if (!raw) return undefined;
  const id = canonicalFamilyId(raw);
  return id ? TIPO_MAP.get(id) : undefined;
}

export function classifyTaskByTitle(title = "", objective = ""): string | null {
  const normalized = `${title} ${objective}`.toLowerCase();
  if (!normalized.trim()) return null;
  if (normalized.includes("rondo")) return "rondos";
  if (
    normalized.includes("abp") ||
    normalized.includes("córner") ||
    normalized.includes("corner") ||
    normalized.includes("falta") ||
    normalized.includes("saque de esquina") ||
    normalized.includes("saque de banda")
  ) {
    return "abp";
  }
  if (normalized.includes("ssg") || normalized.includes("reducido")) return "ssg";
  if (normalized.includes("partido")) return "partidos-condicionados";
  if (
    normalized.includes("transición def") ||
    normalized.includes("transicion def") ||
    normalized.includes("tras pérdida") ||
    normalized.includes("tras perdida") ||
    normalized.includes("replegar")
  ) {
    return "transicion-defensiva";
  }
  if (
    normalized.includes("transición of") ||
    normalized.includes("transicion of") ||
    normalized.includes("contraataque")
  ) {
    return "transicion-ofensiva";
  }
  if (
    normalized.includes("defens") ||
    normalized.includes("presión") ||
    normalized.includes("presion") ||
    normalized.includes("basculación") ||
    normalized.includes("basculacion")
  ) {
    return "fase-defensiva";
  }
  if (
    normalized.includes("activación") ||
    normalized.includes("activacion") ||
    normalized.includes("calentamiento")
  ) {
    return "activacion";
  }
  if (
    normalized.includes("coordinac") ||
    normalized.includes("lúdic") ||
    normalized.includes("ludic") ||
    normalized.includes("ludograma")
  ) {
    return "coordinacion";
  }
  if (
    normalized.includes("poses") ||
    normalized.includes("posici") ||
    normalized.includes("progres") ||
    normalized.includes("finaliz") ||
    normalized.includes("ofens") ||
    normalized.includes("ataque")
  ) {
    return "fase-ofensiva";
  }
  return null;
}

export function resolveTipoId(
  family: string | null | undefined,
  title = "",
  objective = "",
): string {
  return canonicalFamilyId(family) ?? classifyTaskByTitle(title, objective) ?? TASK_TIPO_DEFAULT;
}

function buildLevel3FromMethodology(): {
  bloques: string[];
  items: Level3Item[];
} {
  const bloques: string[] = [];
  const items: Level3Item[] = [];

  for (const root of PLANIFICACION_METODOLOGICA) {
    if (!root.children || root.children.length === 0) continue;

    const hasNestedGroups = root.children.some((c) => c.children && c.children.length > 0);
    if (hasNestedGroups) {
      for (const group of root.children) {
        bloques.push(group.label);
        for (const leaf of group.children ?? []) {
          items.push({
            id: leaf.id,
            nombre: leaf.label,
            bloque: group.label,
            parentId: root.id,
          });
        }
      }
    } else {
      bloques.push(root.label);
      for (const leaf of root.children) {
        items.push({
          id: leaf.id,
          nombre: leaf.label,
          bloque: root.label,
          parentId: root.id,
        });
      }
    }
  }

  return { bloques, items };
}

const BUILT_L3 = buildLevel3FromMethodology();

export const LEVEL3_BLOQUES: string[] = BUILT_L3.bloques;
export const TASK_TAXONOMY_LEVEL3: Level3Item[] = BUILT_L3.items;

const LEVEL3_MAP = new Map<string, Level3Item>(
  TASK_TAXONOMY_LEVEL3.map((item) => [item.id, item]),
);

export function taskLevel3Meta(id: string | null | undefined): Level3Item | undefined {
  if (!id) return undefined;
  return LEVEL3_MAP.get(id);
}

export function deriveLevel3Ids(
  existing: string[] | null | undefined,
  family: string | null | undefined,
  textHint = "",
): string[] {
  if (Array.isArray(existing) && existing.length > 0) {
    return existing.filter(Boolean);
  }
  const resolved = resolveTipoId(family, textHint);
  const hint = textHint.toLowerCase();

  if (resolved === "fase-ofensiva") {
    if (hint.includes("finaliz")) return ["jf-contextualizadas"];
    if (hint.includes("progres")) return ["jpr-superacion-lineas"];
    if (hint.includes("poses") || hint.includes("conserv")) return ["jpos-posicional"];
    return ["jp-ubicacion-ocupacion"];
  }
  if (resolved === "fase-defensiva") {
    return ["fd-ocupacion-distribucion"];
  }
  if (resolved === "rondos") {
    return ["rondo-posicional"];
  }
  if (resolved === "abp") {
    return ["abp-saque-esquina"];
  }
  return [];
}
