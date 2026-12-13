// ============================================================================
// TAXONOMÍA OFICIAL COMPLETA DE TAREAS — Biblioteca Maestra (mock del míster)
// ----------------------------------------------------------------------------
// CLASIFICACIÓN PRINCIPAL (petición del míster con el mapa de su método):
// «la clasificación principal es la integrada globales. las demás están
// dentro de cada una de estas». Las 7 FORMAS INTEGRADAS O GLOBALES son el
// primer nivel de la clasificación y las 4 DIMENSIONES (Físicas · Técnicas ·
// Tácticas · Psicológicas) viven DENTRO de cada forma — no son bloques
// paralelos. 7 formas × 4 dimensiones = 28 familias oficiales con id
// <FORMA>_<DIM> (POS_TEC = Juegos de posición · Técnicas). Es la misma
// clasificación que guarda Task.family y que valida el server action, y la
// misma que ordena el árbol de la Biblioteca y el lanzador de Tareas.
// Dimension complementaria a la taxonomía de subprincipios (por fases del
// juego): una tarea pertenece a UNA familia oficial y resuelve VARIOS
// subprincipios (recetas del motor). Se guarda en Task.family (texto libre
// validado contra TASK_FAMILY_IDS — sin enum para poder crecer sin migrar).
// ============================================================================

export type TaskTaxonomyFamily = {
  /** Id estable que se persiste en Task.family */
  id: string;
  /** Nombre exacto de la familia (mock del míster) */
  name: string;
  /** Descriptor entre paréntesis del mock (qué incluye la familia) */
  descriptor: string;
  /** Etiqueta corta del chip: Física · Técnica · Táctica · Psico */
  chip: string;
  /** Clases del chip en el estilo crema/verde de la casa */
  chipClass: string;
};

export type TaskTaxonomyCategory = {
  id: string;
  emoji: string;
  label: string;
  /** Descriptor corto de la forma (tooltip / cabecera de cada sección) */
  hint: string;
  families: TaskTaxonomyFamily[];
};

/** Las 4 dimensiones que viven DENTRO de cada forma integrada o global */
const DIMENSIONES = [
  {
    suf: "FIS",
    name: "Físicas",
    descriptor: "Estímulo físico dentro de la forma",
    chip: "Física",
    chipClass: "bg-[#b45309]/10 text-[#b45309] border-[#b45309]/30",
  },
  {
    suf: "TEC",
    name: "Técnicas",
    descriptor: "Gesto técnico dentro de la forma",
    chip: "Técnica",
    chipClass: "bg-brand-600/10 text-brand-600 border-brand-600/30",
  },
  {
    suf: "TAC",
    name: "Tácticas",
    descriptor: "Contenido táctico dentro de la forma",
    chip: "Táctica",
    chipClass: "bg-[#4d7c0f]/10 text-[#4d7c0f] border-[#4d7c0f]/30",
  },
  {
    suf: "PSI",
    name: "Psicológicas",
    descriptor: "Carga psicológica dentro de la forma",
    chip: "Psico",
    chipClass: "bg-[#be185d]/10 text-[#be185d] border-[#be185d]/30",
  },
] as const;

/** Una forma integrada o global con sus 4 dimensiones dentro */
function forma(
  id: string,
  prefijo: string,
  emoji: string,
  label: string,
  hint: string,
): TaskTaxonomyCategory {
  return {
    id,
    emoji,
    label,
    hint,
    families: DIMENSIONES.map((d) => ({
      id: `${prefijo}_${d.suf}`,
      name: d.name,
      descriptor: d.descriptor,
      chip: d.chip,
      chipClass: d.chipClass,
    })),
  };
}

export const TASK_TAXONOMY: TaskTaxonomyCategory[] = [
  forma(
    "posicion",
    "POS",
    "🎯",
    "Juegos de posición",
    "Ocupación de espacios, circulación y amplitud con estructura",
  ),
  forma(
    "conservacion",
    "CON",
    "🔄",
    "Juegos de conservación",
    "Mantener el balón con superioridad ofensiva",
  ),
  forma("rondos", "RON", "⭕", "Rondos", "Circulación y presión en círculo (4v2, 5v2, 6v3…)"),
  forma("reducidos", "RED", "⚔️", "Juegos reducidos", "Formatos reducidos con porterías pequeñas"),
  forma("condicionados", "PAR", "🚦", "Partidos condicionados", "El juego real con reglas de provocación"),
  forma("reales", "SIT", "🏟️", "Situaciones reales de juego", "El juego tal y como ocurre en competición"),
  forma("balon-parado", "ABP", "🚩", "Balón parado", "Córners, faltas, penaltis y saques ensayados"),
];

/** Todas las familias planas (para validar Task.family en el server action) */
export const TASK_FAMILIES: TaskTaxonomyFamily[] = TASK_TAXONOMY.flatMap(
  (c) => c.families,
);

export const TASK_FAMILY_IDS = new Set(TASK_FAMILIES.map((f) => f.id));

export const TASK_FAMILY_COUNT = TASK_FAMILIES.length;

// ============================================================================
// CANONICALIZACIÓN DE FAMILIAS LEGACY (en lectura, sin tocar la BD)
// ----------------------------------------------------------------------------
// La taxonomía anterior (5 bloques × 14 familias: FIS_FUERZA,
// TEC_PASE_CONTROL, INT_RONDOS_POSICION…) quedó SUSTITUIDA por las 28
// <FORMA>_<DIM>. Las tareas guardadas con ids legacy NO se pierden:
// canonicalFamilyId traduce EN LECTURA los ids que tienen un lugar inequívoco
// en la nueva clasificación (ABP = balón parado, rondos, SSG/reducidos). El
// resto quedan «sin familia» a un clic de re-clasificar desde el editor o el
// chip rojo del lanzador — nunca se inventa una ubicación arbitraria. Al
// guardar de nuevo desde el editor, el id se actualiza al oficial nuevo.
// ============================================================================

const LEGACY_FAMILY_MAP: Record<string, string> = {
  TAC_ABP: "ABP_TAC", // Estrategia / Balón Parado (ABP) → Balón parado · Tácticas
  INT_RONDOS_POSICION: "RON_TEC", // Rondos y Juegos de Posición → Rondos · Técnicas
  INT_SSG_CONDICIONADOS: "RED_TAC", // SSG y Partidos Condicionados → Juegos reducidos · Tácticas
};

/** Id oficial vigente de una familia guardada (null si no tiene lugar claro) */
export function canonicalFamilyId(family: string | null | undefined): string | null {
  if (!family) return null;
  if (TASK_FAMILY_IDS.has(family)) return family;
  return LEGACY_FAMILY_MAP[family] ?? null;
}

/** Meta de una familia por id (null si el id no es de la taxonomía oficial) */
export function taskFamilyMeta(id: string | null | undefined): {
  family: TaskTaxonomyFamily;
  category: TaskTaxonomyCategory;
} | null {
  if (!id) return null;
  for (const cat of TASK_TAXONOMY) {
    const fam = cat.families.find((f) => f.id === id);
    if (fam) return { family: fam, category: cat };
  }
  return null;
}

// ============================================================================
// ETAPAS DEL PROCESO DE FORMACIÓN (mock 'EditorTarea' · documento oficial)
// ----------------------------------------------------------------------------
// Las 5 fases del proceso de formación del futbolista, con su denominación
// LITERAL del mock (cada fase entre paréntesis nombre las categorías que la
// viven). Multiselección en el editor: una tarea puede servir a VARIAS etapas.
// Se persisten los STRINGS completos en Task.etapasFormacion (String[]).
// ============================================================================

export const ETAPAS_FORMACION: readonly string[] = [
  "Fase de Iniciación (Benjamín y Alevín)",
  "Fase de Desarrollo (Infantil)",
  "Fase de Perfeccionamiento (Cadete y Juvenil 1º año)",
  "Fase de Rendimiento (2º y 3º Juvenil, Filial y Primer Equipo)",
  "Fase de Culminación (Filial y Primer Equipo)",
];

export const ETAPA_FORMACION_IDS = new Set(ETAPAS_FORMACION);

// ============================================================================
// CLASIFICACIÓN TAXONÓMICA NIVEL 3 (mock 'EditorTarea' · multiselección cruzada)
// ----------------------------------------------------------------------------
// El NIVEL 3 de la taxonomía: las 28 categorías específicas agrupadas en los
// 5 bloques del documento oficial (Físicas · Técnicas · Tácticas ·
// Psicológicas · Integradas o Globales). Es la dimensión FINA y MULTISELECT
// (una tarea toca varias categorías a la vez — "multiselección cruzada"),
// complementaria a la familia Nivel 2 (Task.family, un único valor).
// Se persisten los ids en Task.nivel3Ids (String[]). Los nombres son
// LITERALES del mock, incluidas las nuevas de Técnicas (Juego aéreo, Entrada)
// y Balón parado (la 7ª forma del mapa del míster).
// ============================================================================

export type TaskLevel3Category = {
  id: string;
  bloque: "Físicas" | "Técnicas" | "Tácticas" | "Psicológicas" | "Integradas o Globales";
  nombre: string;
};

export const TASK_TAXONOMY_LEVEL3: readonly TaskLevel3Category[] = [
  // FÍSICAS (5)
  { id: "fis_fuerza", bloque: "Físicas", nombre: "Fuerza" },
  { id: "fis_resistencia", bloque: "Físicas", nombre: "Resistencia" },
  { id: "fis_velocidad", bloque: "Físicas", nombre: "Velocidad" },
  { id: "fis_flexibilidad", bloque: "Físicas", nombre: "Flexibilidad" },
  { id: "fis_coordinacion", bloque: "Físicas", nombre: "Coordinación" },
  // TÉCNICAS (7)
  { id: "tec_pase", bloque: "Técnicas", nombre: "Pase" },
  { id: "tec_control", bloque: "Técnicas", nombre: "Control" },
  { id: "tec_conduccion", bloque: "Técnicas", nombre: "Conducción" },
  { id: "tec_regate", bloque: "Técnicas", nombre: "Regate" },
  { id: "tec_tiro", bloque: "Técnicas", nombre: "Tiro" },
  { id: "tec_juego_aereo", bloque: "Técnicas", nombre: "Juego aéreo" },
  { id: "tec_entrada", bloque: "Técnicas", nombre: "Entrada" },
  // TÁCTICAS (4)
  { id: "tac_ofensiva", bloque: "Tácticas", nombre: "Ofensiva" },
  { id: "tac_defensiva", bloque: "Tácticas", nombre: "Defensiva" },
  { id: "tac_transiciones", bloque: "Tácticas", nombre: "Transiciones" },
  { id: "tac_estrategia", bloque: "Tácticas", nombre: "Estrategia" },
  // PSICOLÓGICAS (5)
  { id: "psi_concentracion", bloque: "Psicológicas", nombre: "Concentración" },
  { id: "psi_motivacion", bloque: "Psicológicas", nombre: "Motivación" },
  { id: "psi_confianza", bloque: "Psicológicas", nombre: "Confianza" },
  { id: "psi_emocional", bloque: "Psicológicas", nombre: "Gestión emocional" },
  { id: "psi_cohesion", bloque: "Psicológicas", nombre: "Cohesión grupal" },
  // INTEGRADAS O GLOBALES (7 — las formas del mapa del míster)
  { id: "int_posicion", bloque: "Integradas o Globales", nombre: "Juegos de posición" },
  { id: "int_conservacion", bloque: "Integradas o Globales", nombre: "Juegos de conservación" },
  { id: "int_rondos", bloque: "Integradas o Globales", nombre: "Rondos" },
  { id: "int_reducidos", bloque: "Integradas o Globales", nombre: "Juegos reducidos" },
  { id: "int_condicionados", bloque: "Integradas o Globales", nombre: "Partidos condicionados" },
  { id: "int_reales", bloque: "Integradas o Globales", nombre: "Situaciones reales de juego" },
  { id: "int_balon_parado", bloque: "Integradas o Globales", nombre: "Balón parado" },
];

export const TASK_LEVEL3_IDS = new Set(TASK_TAXONOMY_LEVEL3.map((c) => c.id));

/** Orden de los 5 bloques Nivel 3 (cabeceras del mock) */
export const LEVEL3_BLOQUES: readonly TaskLevel3Category["bloque"][] = [
  "Físicas",
  "Técnicas",
  "Tácticas",
  "Psicológicas",
  "Integradas o Globales",
];

/** Meta de una categoría Nivel 3 por id (null si no existe) */
export function taskLevel3Meta(id: string): TaskLevel3Category | null {
  return TASK_TAXONOMY_LEVEL3.find((c) => c.id === id) ?? null;
}

// ============================================================================
// BACKFILL DE CLASIFICACIÓN NIVEL 3 (editor y buscador)
// ----------------------------------------------------------------------------
// Las tareas creadas ANTES de tener nivel3Ids quedan huérfanas en la
// multiselección fina. deriveLevel3Ids clasifica una tarea legacy SIN tocar
// la BD (backfill en lectura, idempotente y estable):
//   1) Si ya tiene nivel3Ids válidos → se devuelven limpios y en orden del
//      catálogo (el catálogo manda, no el orden de selección).
//   2) Si no, y tiene familia oficial vigente (los ids legacy se canonicalizan
//      primero) → la hoja int_* de la FORMA integrada + las hojas de
//      dimensión que salen de las palabras clave del título/objetivo
//      (multiselección cruzada válida: p. ej. «Rondo 5v2 con finishing» →
//      Rondos + Tiro).
//   3) Sin familia reconocible → heurística pura de texto sobre las 28 hojas.
//   4) Si nada encaja → [] y la tarea aparece en «Sin clasificar», a un clic
//      de re-clasificar desde el editor.
// ============================================================================

const LEVEL3_BY_ID = (ids: string[]): string[] =>
  TASK_TAXONOMY_LEVEL3.filter((c) => ids.includes(c.id)).map((c) => c.id);

/** Texto comparable: minúsculas, sin acentos y espacios colapsados */
function level3Haystack(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Hoja int_* del catálogo Nivel 3 que corresponde a cada FORMA oficial */
const CAT_ID_LEVEL3: Record<string, string> = {
  posicion: "int_posicion",
  conservacion: "int_conservacion",
  rondos: "int_rondos",
  reducidos: "int_reducidos",
  condicionados: "int_condicionados",
  reales: "int_reales",
  "balon-parado": "int_balon_parado",
};

/** Mapa familia oficial vigente → hoja int_* de su forma (28 entradas) */
const FAMILY_INT_LEVEL3: Record<string, string> = {};
for (const cat of TASK_TAXONOMY) {
  const hoja = CAT_ID_LEVEL3[cat.id];
  if (hoja) for (const fam of cat.families) FAMILY_INT_LEVEL3[fam.id] = hoja;
}

/** Hojas Nivel 3 que salen de las palabras clave del título/objetivo */
function level3TextHits(text: string): string[] {
  const hit = (re: RegExp) => re.test(text);
  const fromText: string[] = [];
  if (hit(/fuerza|potencia muscular|core/)) fromText.push("fis_fuerza");
  if (hit(/resistencia/)) fromText.push("fis_resistencia");
  if (hit(/velocidad|sprint|reaccion|agilidad/)) fromText.push("fis_velocidad");
  if (hit(/flexibilidad|estiramiento|movilidad/)) fromText.push("fis_flexibilidad");
  if (hit(/coordinacion|equilibrio|lateralidad|propiocep/)) fromText.push("fis_coordinacion");
  if (hit(/pase|pases/)) fromText.push("tec_pase");
  if (hit(/control|recepcion/)) fromText.push("tec_control");
  if (hit(/conduccion/)) fromText.push("tec_conduccion");
  if (hit(/regate|finta|1v1|1vs1|1x1|dribling/)) fromText.push("tec_regate");
  if (hit(/tiro|disparo|remate|finalizacion|definicion/)) fromText.push("tec_tiro");
  if (hit(/aereo|aerea|cabeza|cabezazo/)) fromText.push("tec_juego_aereo");
  if (hit(/entrada al duelo|entradas? (al |a la )?(cancha|duelo)|intercepcion|recuperacion del balon/)) fromText.push("tec_entrada");
  if (hit(/ofensiva|ataque|atacar|progresion/)) fromText.push("tac_ofensiva");
  if (hit(/defensiva|defensa|pressing|presion|marcaje|cobertura|basculacion/)) fromText.push("tac_defensiva");
  if (hit(/transicion|contraataque|reaccion tras perdida/)) fromText.push("tac_transiciones");
  if (hit(/estrategia|balon parado|corner|faltas|penalti|saque de banda/)) fromText.push("tac_estrategia");
  if (hit(/concentracion|atencion|focus/)) fromText.push("psi_concentracion");
  if (hit(/motivacion/)) fromText.push("psi_motivacion");
  if (hit(/confianza/)) fromText.push("psi_confianza");
  if (hit(/emocional|manejo del error|gestion de la presion/)) fromText.push("psi_emocional");
  if (hit(/cohesion|liderazgo|grupo/)) fromText.push("psi_cohesion");
  if (hit(/juegos? de posicion/)) fromText.push("int_posicion");
  if (hit(/conservacion|posesion/)) fromText.push("int_conservacion");
  if (hit(/rondo/)) fromText.push("int_rondos");
  if (hit(/reducid|ssg/)) fromText.push("int_reducidos");
  if (hit(/condicionad|regla de provocacion/)) fromText.push("int_condicionados");
  if (hit(/situacion real|partido real|11 contra 11|11v11/)) fromText.push("int_reales");
  if (hit(/balon parado|corner|faltas|penalti/)) fromText.push("int_balon_parado");
  // «presion» solo la cuenta como táctica defensiva; la psicológica se cubre
  // con frases largas («gestion de la presion») y no con la palabra suelta.
  return fromText;
}

export function deriveLevel3Ids(
  nivel3Ids: string[] | null | undefined,
  family: string | null | undefined,
  searchText: string,
): string[] {
  // 1) Ya clasificada: catálogo manda (limpieza + orden oficial).
  const own = (nivel3Ids ?? []).filter((id) => TASK_LEVEL3_IDS.has(id));
  if (own.length > 0) return LEVEL3_BY_ID(own);

  const text = level3Haystack(searchText);

  // 2) Con familia oficial vigente (los ids legacy se canonicalizan antes):
  //    la hoja int_* de la FORMA + las hojas de dimensión por palabras clave
  //    (LEVEL3_BY_ID ordena por catálogo y elimina duplicados).
  const canon = canonicalFamilyId(family);
  if (canon) {
    const base = FAMILY_INT_LEVEL3[canon];
    if (base) return LEVEL3_BY_ID([base, ...level3TextHits(text)]);
  }

  // 3) Sin familia reconocible: heurística pura de texto sobre las 28 hojas.
  return LEVEL3_BY_ID(level3TextHits(text));
}
