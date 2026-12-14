// ============================================================================
// TAXONOMÍA OFICIAL DE TAREAS — organización del míster (esquema 14-12-2026
// + feedback 14-12-2026: «falta Fase Ofensiva y Transición Defensiva»)
// ----------------------------------------------------------------------------
// «La clasificación tiene 9 tipos de tarea principales y cada una de ellas
//  debe tener un desplegable con un botón de añadir sub-tarea para ir
//  incorporando.» — con el esquema adjunto del míster:
//   ▶ FASE DEFENSIVA: TAREAS POSICIONALES · TAREAS DE REPLIEGUE · TAREAS DE
//     PRESIÓN · TAREAS DE BASCULACIÓN DEFENSIVA · TAREAS DE DEFENSA DEL AREA
//   TRANSICIÓN OFENSIVA: ZONA DE INICIO RIVAL · ZONA DE CREACIÓN ·
//     ZONA DE FINALIZACIÓN
//   ▶ RONDOS · ▶ TAREAS EN ESPACIOS REDUCIDOS (SSG) · ▶ PARTIDOS
//     CONDICIONADOS · ▶ TAREAS PARA A.B.P.
// El esquema dibujaba 12 TIPOS DE TAREA PRINCIPALES; el míster completa los
// CUATRO MOMENTOS DEL JUEGO (mismo orden que PHASE_ORDER de la biblioteca):
//   ⚽ FASE OFENSIVA: Ataque posicional · Construcción · Circulación ·
//     Ampliación · Finalización
//   🛡️ FASE DEFENSIVA: (los 5 del esquema)
//   🚀 TRANSICIÓN OFENSIVA: (las 3 zonas del esquema)
//   🛑 TRANSICIÓN DEFENSIVA: Pressing tras pérdida · Reequilibrio ·
//     Reorganización defensiva
//   🎯 + las formas de siempre sin fase fija: Rondos · SSG · Partidos
//     condicionados · A.B.P.
// En total 20 TIPOS PRINCIPALES y TODOS se comportan igual: desplegable con
// sus SUB-TAREAS y botón «+ Añadir sub-tarea» para ir incorporándolas; el
// botón «+ Nueva tarea» de cada tipo queda EXTERIOR, siempre a la vista.
// Task.family guarda el id del TIPO principal; las SUB-TAREAS (con nombre
// propio, creadas por el míster desde el propio desplegable) viven en la
// tabla TaskSubTarea y se referencian desde Task.subTareaId. Los ids son
// texto validado contra TASK_FAMILY_IDS — sin enum para poder crecer sin
// migrar la columna.
// Complementaria a la taxonomía de subprincipios (por fases del juego): una
// tarea pertenece a UN tipo oficial (+ una sub-tarea opcional) y resuelve
// VARIOS subprincipios (recetas del motor).
// ============================================================================

export type TaskTipo = {
  /** Id estable que se persiste en Task.family */
  id: string;
  /** Nombre exacto del esquema del míster */
  name: string;
  /** Descriptor corto (tooltip / ayudas) */
  hint: string;
  emoji: string;
};

export type TaskSeccion = {
  id: string;
  name: string;
  hint: string;
  emoji: string;
  tipos: TaskTipo[];
};

export const TASK_SECCIONES: TaskSeccion[] = [
  {
    id: "fase-ofensiva",
    name: "Fase Ofensiva",
    hint: "Atacar organizados con el balón: ataque posicional, construcción, circulación, ampliación y finalización",
    emoji: "⚽",
    tipos: [
      {
        id: "OF_POSICIONALES",
        name: "Tareas de ataque posicional",
        hint: "Ataque posicional: ocupar y atacar los espacios con el balón",
        emoji: "🧭",
      },
      {
        id: "OF_CONSTRUCCION",
        name: "Tareas de construcción",
        hint: "Salida desde el portero y los centrales para progresar desde atrás",
        emoji: "🧱",
      },
      {
        id: "OF_CIRCULACION",
        name: "Tareas de circulación",
        hint: "Mover el balón de lado a lado para desordenar el bloque rival",
        emoji: "🔄",
      },
      {
        id: "OF_AMPLIACION",
        name: "Tareas de ampliación",
        hint: "Anchura y largura para abrir y romper el bloque rival",
        emoji: "↔️",
      },
      {
        id: "OF_FINALIZACION",
        name: "Tareas de finalización",
        hint: "Último pase, llegada al área y remate",
        emoji: "🥅",
      },
    ],
  },
  {
    id: "fase-defensiva",
    name: "Fase Defensiva",
    hint: "Defender ordenados: posicionales, repliegue, presión, basculación y defensa del área",
    emoji: "🛡️",
    tipos: [
      {
        id: "DEF_POSICIONALES",
        name: "Tareas posicionales",
        hint: "Ocupación del espacio y posicionamiento para defender",
        emoji: "📍",
      },
      {
        id: "DEF_REPLIEGUE",
        name: "Tareas de repliegue",
        hint: "Vuelta ordenada a nuestra zona tras perder el balón",
        emoji: "↩️",
      },
      {
        id: "DEF_PRESION",
        name: "Tareas de presión",
        hint: "Presión tras pérdida y caza del balón",
        emoji: "⚡",
      },
      {
        id: "DEF_BASCULACION",
        name: "Tareas de basculación defensiva",
        hint: "Desplazamientos colectivos y cobertura de espacios",
        emoji: "🔁",
      },
      {
        id: "DEF_DEFENSA_AREA",
        name: "Tareas de defensa del área",
        hint: "Defender el área: cruces, remates y segundas jugadas",
        emoji: "🥅",
      },
    ],
  },
  {
    id: "transicion-ofensiva",
    name: "Transición Ofensiva",
    hint: "Zonas de la transición al ataque: inicio rival, creación y finalización",
    emoji: "🚀",
    tipos: [
      {
        id: "TRA_INICIO_RIVAL",
        name: "Zona de inicio rival",
        hint: "Transición ofensiva en su zona de inicio",
        emoji: "🏁",
      },
      {
        id: "TRA_CREACION",
        name: "Zona de creación",
        hint: "Transición ofensiva en zona de creación",
        emoji: "🧠",
      },
      {
        id: "TRA_FINALIZACION",
        name: "Zona de finalización",
        hint: "Transición ofensiva en zona de finalización",
        emoji: "⚽",
      },
    ],
  },
  {
    id: "transicion-defensiva",
    name: "Transición Defensiva",
    hint: "Reacción tras perder el balón: pressing, reequilibrio y reorganización defensiva",
    emoji: "🛑",
    tipos: [
      {
        id: "TD_PRESSING",
        name: "Tareas de pressing tras pérdida",
        hint: "Cazar el balón de inmediato tras la pérdida (los 5 segundos)",
        emoji: "⏱️",
      },
      {
        id: "TD_REEQUILIBRIO",
        name: "Tareas de reequilibrio",
        hint: "Cobertura y equilibrio detrás del balón mientras se presiona",
        emoji: "⚖️",
      },
      {
        id: "TD_REORGANIZACION",
        name: "Tareas de reorganización defensiva",
        hint: "Pasar de atacar a defender ordenados en bloque",
        emoji: "🧩",
      },
    ],
  },
  {
    id: "otros",
    name: "Otros tipos de tarea",
    hint: "Las formas de siempre del método, sin fase fija",
    emoji: "🎯",
    tipos: [
      {
        id: "RONDOS",
        name: "Rondos",
        hint: "Circulación y presión en círculo (4v2, 5v2, 6v3…)",
        emoji: "⭕",
      },
      {
        id: "SSG",
        name: "Tareas en espacios reducidos (SSG)",
        hint: "Formatos reducidos con porterías pequeñas",
        emoji: "⚔️",
      },
      {
        id: "PARTIDOS_CONDICIONADOS",
        name: "Partidos condicionados",
        hint: "El juego real con reglas de provocación",
        emoji: "🚦",
      },
      {
        id: "ABP",
        name: "Tareas para A.B.P.",
        hint: "Córners, faltas, penaltis y saques ensayados",
        emoji: "🚩",
      },
    ],
  },
];

/** Las secciones que agrupan visualmente en el árbol (los 4 momentos del
 *  juego como cabeceras plegables; los «otros» cuelgan directos). */
export const TASK_SECCIONES_ARBOL: TaskSeccion[] = TASK_SECCIONES.filter(
  (s) => s.id !== "otros",
);

/** Los 20 tipos principales en orden oficial (flat, para validar y contar) */
export const TASK_TIPOS: TaskTipo[] = TASK_SECCIONES.flatMap((s) => s.tipos);

/** Ids válidos para Task.family (validación en el server action y en la API) */
export const TASK_FAMILY_IDS = new Set(TASK_TIPOS.map((t) => t.id));

export const TASK_FAMILY_COUNT = TASK_TIPOS.length;

// ============================================================================
// CANONICALIZACIÓN DE FAMILIAS LEGACY (en lectura, sin tocar la BD)
// ----------------------------------------------------------------------------
// Dos generaciones anteriores de ids siguen pudiendo llegar desde la BD:
//   · 7 formas × 4 dimensiones (<FORMA>_<DIM>: POS_TEC, RON_FIS…) —
//     las que tienen lugar inequívoco en el esquema nuevo se traducen:
//     POS → Tareas posicionales (mismo nombre), RON → Rondos, RED → SSG,
//     PAR → Partidos condicionados, ABP → A.B.P.
//   · la taxonomía previa de 5 bloques (TAC_ABP, INT_RONDOS_POSICION…).
// Conservación y Situaciones reales no tienen tipo equivalente inequívoco en
// el esquema nuevo → quedan «Sin clasificar» a un clic de re-clasificar desde
// el editor o la rama SIN CLASIFICAR del árbol. Nunca se inventa una
// ubicación arbitraria. Al guardar desde el editor, el id queda oficial nuevo.
// ============================================================================

const LEGACY_FORMA_A_TIPO: Record<string, string> = {
  POS: "DEF_POSICIONALES",
  RON: "RONDOS",
  RED: "SSG",
  PAR: "PARTIDOS_CONDICIONADOS",
  ABP: "ABP",
};

const LEGACY_FAMILY_MAP: Record<string, string> = {
  // Taxonomía de 5 bloques (ids con lugar inequívoco)
  TAC_ABP: "ABP",
  INT_RONDOS_POSICION: "RONDOS",
  INT_SSG_CONDICIONADOS: "SSG",
  // Ids de forma antiguos a secas (2ª generación)
  posicion: "DEF_POSICIONALES",
  rondos: "RONDOS",
  reducidos: "SSG",
  condicionados: "PARTIDOS_CONDICIONADOS",
  "balon-parado": "ABP",
};
for (const [p, tipoId] of Object.entries(LEGACY_FORMA_A_TIPO)) {
  for (const d of ["FIS", "TEC", "TAC", "PSI"]) {
    LEGACY_FAMILY_MAP[`${p}_${d}`] = tipoId;
  }
}

/** Id oficial vigente de una familia guardada (null si no tiene lugar claro) */
export function canonicalFamilyId(family: string | null | undefined): string | null {
  if (!family) return null;
  if (TASK_FAMILY_IDS.has(family)) return family;
  return LEGACY_FAMILY_MAP[family] ?? null;
}

/** Meta de un tipo principal por id (null si el id no es de la taxonomía oficial) */
export function taskTipoMeta(
  id: string | null | undefined,
): { tipo: TaskTipo; seccion: TaskSeccion } | null {
  if (!id) return null;
  for (const sec of TASK_SECCIONES) {
    const tipo = sec.tipos.find((t) => t.id === id);
    if (tipo) return { tipo, seccion: sec };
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
// complementaria a la clasificación principal (Task.family, un único valor
// + sub-tarea opcional). Se persisten los ids en Task.nivel3Ids (String[]).
// Los nombres son LITERALES del mock, incluidas las nuevas de Técnicas
// (Juego aéreo, Entrada) y Balón parado (la 7ª forma del mapa anterior).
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
  // INTEGRADAS O GLOBALES (7 — las formas del mapa anterior)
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
//   2) Si no, y tiene clasificación oficial vigente (los ids legacy se
//      canonicalizan primero) → la hoja int_* del TIPO cuando existe
//      (Posicionales, Rondos, SSG, Partidos condicionados, A.B.P.) + las
//      hojas que salen de las palabras clave del título/objetivo.
//   3) Sin clasificación reconocible → heurística pura de texto sobre las 28 hojas.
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

/** Hoja int_* del catálogo Nivel 3 que corresponde a cada TIPO oficial
 *  (solo los que tienen equivalencia inequívoca con la forma de siempre) */
const TIPO_INT_LEVEL3: Record<string, string> = {
  DEF_POSICIONALES: "int_posicion",
  RONDOS: "int_rondos",
  SSG: "int_reducidos",
  PARTIDOS_CONDICIONADOS: "int_condicionados",
  ABP: "int_balon_parado",
};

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

  // 2) Con tipo oficial vigente (los ids legacy se canonicalizan antes):
  //    la hoja int_* del TIPO + las hojas por palabras clave
  //    (LEVEL3_BY_ID ordena por catálogo y elimina duplicados).
  const canon = canonicalFamilyId(family);
  if (canon) {
    const base = TIPO_INT_LEVEL3[canon];
    if (base) return LEVEL3_BY_ID([base, ...level3TextHits(text)]);
  }

  // 3) Sin clasificación reconocible: heurística pura de texto sobre las 28 hojas.
  return LEVEL3_BY_ID(level3TextHits(text));
}
