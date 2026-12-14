// ============================================================================
// TAXONOMÍA OFICIAL DE TAREAS — ORGANIZACIÓN DEFINITIVA (esquema del míster
// 14-12-2026: «esta es la organización definitiva, a ver cómo la plasmas»)
// ----------------------------------------------------------------------------
// 9 TIPOS DE TAREA PRINCIPALES, en el ORDEN EXACTO del esquema, con sus
// SUB-TAREAS PREDEFINIDAS (las que el esquema dibuja colgadas de cada fase):
//   ▶ TAREAS DE CALENTAMIENTO / ACTIVACIÓN (sub-tarea nueva a golpe de clic)
//   ▶ FASE OFENSIVA: Juegos de posición · Juegos de posesión · Juegos de
//     progresión · Juegos de finalización
//   ▶ TRANSICIÓN DEFENSIVA: Zona baja (zona de inicio) · Zona de creación ·
//     Zona de finalización
//   ▶ FASE DEFENSIVA: Tareas posicionales · Tareas de repliegue · Tareas de
//     presión · Tareas de basculación defensiva · Tareas de defensa del área
//   ▶ TRANSICIÓN OFENSIVA: Zona de inicio rival · Zona de creación · Zona de
//     finalización
//   ▶ RONDOS · ▶ TAREAS EN ESPACIOS REDUCIDOS (SSG) · ▶ PARTIDOS
//     CONDICIONADOS · ▶ TAREAS PARA A.B.P. (sub-tarea nueva a golpe de clic)
// Cada tipo tiene su desplegable con las SUB-TAREAS (el «SUB-TAREA NUEVA»
// rojo del esquema: las 15 predefinidas se SIEMBRAN como globales de la
// Cátedra y se pueden añadir más desde el propio árbol) y su botón «+ Tarea»
// EXTERIOR, siempre visible sin expandir. Task.family guarda el id del TIPO
// principal; las SUB-TAREAS viven en la tabla TaskSubTarea y se referencian
// desde Task.subTareaId. Los ids son texto validado contra TASK_FAMILY_IDS —
// sin enum para poder crecer sin migrar la columna.
// Complementaria a la taxonomía de subprincipios (por fases del juego): una
// tarea pertenece a UN tipo oficial (+ una sub-tarea opcional) y resuelve
// VARIOS subprincipios (recetas del motor).
// ============================================================================

export type TaskTipo = {
  /** Id estable que se persiste en Task.family */
  id: string;
  /** Nombre exacto del esquema definitivo del míster */
  name: string;
  /** Etiqueta compacta para los chips de filtro (nombre completo en tooltip) */
  short: string;
  /** Descriptor corto (tooltip / ayudas) */
  hint: string;
  emoji: string;
};

/** Los 9 TIPOS PRINCIPALES en el orden EXACTO del esquema definitivo */
export const TASK_TIPOS: TaskTipo[] = [
  {
    id: "CAL",
    name: "Tareas de calentamiento / activación",
    short: "Calentamiento",
    hint: "Activar el cuerpo antes del trabajo principal: movilidad, activación y preparación física",
    emoji: "🔥",
  },
  {
    id: "FASE_OFENSIVA",
    name: "Fase Ofensiva",
    short: "Fase Ofensiva",
    hint: "Atacar organizados con el balón: juegos de posición, posesión, progresión y finalización",
    emoji: "⚽",
  },
  {
    id: "TRANSICION_DEFENSIVA",
    name: "Transición Defensiva",
    short: "Trans. Defensiva",
    hint: "Reacción tras perder el balón, por zonas: zona baja (inicio), creación y finalización",
    emoji: "🛑",
  },
  {
    id: "FASE_DEFENSIVA",
    name: "Fase Defensiva",
    short: "Fase Defensiva",
    hint: "Defender organizados sin el balón: posicionales, repliegue, presión, basculación y defensa del área",
    emoji: "🛡️",
  },
  {
    id: "TRANSICION_OFENSIVA",
    name: "Transición Ofensiva",
    short: "Trans. Ofensiva",
    hint: "Transición al ataque por zonas: inicio rival, creación y finalización",
    emoji: "🚀",
  },
  {
    id: "RONDOS",
    name: "Rondos",
    short: "Rondos",
    hint: "Circulación y presión en círculo (4v2, 5v2, 6v3…)",
    emoji: "⭕",
  },
  {
    id: "SSG",
    name: "Tareas en espacios reducidos (SSG)",
    short: "SSG",
    hint: "Formatos reducidos con porterías pequeñas",
    emoji: "⚔️",
  },
  {
    id: "PARTIDOS_CONDICIONADOS",
    name: "Partidos condicionados",
    short: "Partidos cond.",
    hint: "El juego real con reglas de provocación",
    emoji: "🚦",
  },
  {
    id: "ABP",
    name: "Tareas para A.B.P.",
    short: "A.B.P.",
    hint: "Córners, faltas, penaltis y saques ensayados",
    emoji: "🚩",
  },
];

/** Las 15 SUB-TAREAS PREDEFINIDAS del esquema definitivo, por tipo. Se SIEMBRAN
 *  una vez como globales de la Cátedra (migración de datos) y desde entonces
 *  viven como cualquier sub-tarea: el míster puede añadir más («SUB-TAREA
 *  NUEVA») o borrar las vacías desde el propio árbol. */
export const TASK_SUBTAREAS_SEMILLA: ReadonlyArray<{ family: string; name: string }> = [
  // FASE OFENSIVA (4 juegos)
  { family: "FASE_OFENSIVA", name: "Juegos de posición" },
  { family: "FASE_OFENSIVA", name: "Juegos de posesión" },
  { family: "FASE_OFENSIVA", name: "Juegos de progresión" },
  { family: "FASE_OFENSIVA", name: "Juegos de finalización" },
  // TRANSICIÓN DEFENSIVA (3 zonas)
  { family: "TRANSICION_DEFENSIVA", name: "Zona baja (zona de inicio)" },
  { family: "TRANSICION_DEFENSIVA", name: "Zona de creación" },
  { family: "TRANSICION_DEFENSIVA", name: "Zona de finalización" },
  // FASE DEFENSIVA (5 tareas)
  { family: "FASE_DEFENSIVA", name: "Tareas posicionales" },
  { family: "FASE_DEFENSIVA", name: "Tareas de repliegue" },
  { family: "FASE_DEFENSIVA", name: "Tareas de presión" },
  { family: "FASE_DEFENSIVA", name: "Tareas de basculación defensiva" },
  { family: "FASE_DEFENSIVA", name: "Tareas de defensa del área" },
  // TRANSICIÓN OFENSIVA (3 zonas)
  { family: "TRANSICION_OFENSIVA", name: "Zona de inicio rival" },
  { family: "TRANSICION_OFENSIVA", name: "Zona de creación" },
  { family: "TRANSICION_OFENSIVA", name: "Zona de finalización" },
];

/** Ids válidos para Task.family (validación en el server action y en la API) */
export const TASK_FAMILY_IDS = new Set(TASK_TIPOS.map((t) => t.id));

export const TASK_FAMILY_COUNT = TASK_TIPOS.length;

// ============================================================================
// CANONICALIZACIÓN DE FAMILIAS LEGACY (en lectura y en escritura, sin migrar
// el texto de la BD)
// ----------------------------------------------------------------------------
// Tres generaciones anteriores de ids siguen pudiendo llegar desde la BD:
//   · los 20 tipos de la generación anterior (4 momentos del juego: OF_* ·
//     DEF_* · TRA_* · TD_*) — cada uno tiene lugar inequívoco en la
//     organización definitiva: OF_* → FASE_OFENSIVA, DEF_* → FASE_DEFENSIVA,
//     TRA_* → TRANSICION_OFENSIVA, TD_* → TRANSICION_DEFENSIVA.
//   · 7 formas × 4 dimensiones (<FORMA>_<DIM>: POS_TEC, RON_FIS…) y las formas
//     a secas — los JUEGOS de posición y conservación son ofensivos en el
//     esquema definitivo (FASE OFENSIVA); Rondos, SSG, Partidos condicionados
//     y A.B.P. son tipos propios.
//   · la taxonomía previa de 5 bloques (TAC_ABP, INT_RONDOS_POSICION…).
// «Situaciones reales» (reales, SIT_*) no tiene tipo equivalente inequívoco
// en el esquema definitivo → desde 15-12 la clasifica el clasificador por
// palabras clave (classifyTaskByTitle: «situacion real» → Partidos
// condicionados, el juego real del esquema) y, si nada encaja, el tipo por
// defecto. Nunca queda una fila fuera de los 9 tipos.
// ============================================================================

const LEGACY_FORMA_A_TIPO: Record<string, string> = {
  POS: "FASE_OFENSIVA",
  CON: "FASE_OFENSIVA",
  RON: "RONDOS",
  RED: "SSG",
  PAR: "PARTIDOS_CONDICIONADOS",
  ABP: "ABP",
};

const LEGACY_FAMILY_MAP: Record<string, string> = {
  // Generación anterior: los 20 tipos de los 4 momentos del juego
  OF_POSICIONALES: "FASE_OFENSIVA",
  OF_CONSTRUCCION: "FASE_OFENSIVA",
  OF_CIRCULACION: "FASE_OFENSIVA",
  OF_AMPLIACION: "FASE_OFENSIVA",
  OF_FINALIZACION: "FASE_OFENSIVA",
  DEF_POSICIONALES: "FASE_DEFENSIVA",
  DEF_REPLIEGUE: "FASE_DEFENSIVA",
  DEF_PRESION: "FASE_DEFENSIVA",
  DEF_BASCULACION: "FASE_DEFENSIVA",
  DEF_DEFENSA_AREA: "FASE_DEFENSIVA",
  TRA_INICIO_RIVAL: "TRANSICION_OFENSIVA",
  TRA_CREACION: "TRANSICION_OFENSIVA",
  TRA_FINALIZACION: "TRANSICION_OFENSIVA",
  TD_PRESSING: "TRANSICION_DEFENSIVA",
  TD_REEQUILIBRIO: "TRANSICION_DEFENSIVA",
  TD_REORGANIZACION: "TRANSICION_DEFENSIVA",
  // Taxonomía de 5 bloques (ids con lugar inequívoco)
  TAC_ABP: "ABP",
  INT_RONDOS_POSICION: "RONDOS",
  INT_SSG_CONDICIONADOS: "SSG",
  // Ids de forma antiguos a secas (2ª generación)
  posicion: "FASE_OFENSIVA",
  conservacion: "FASE_OFENSIVA",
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
export function taskTipoMeta(id: string | null | undefined): TaskTipo | null {
  if (!id) return null;
  return TASK_TIPOS.find((t) => t.id === id) ?? null;
}

// ============================================================================
// CLASIFICADOR POR TÍTULO — «SIN CLASIFICAR» NO PUEDE EXISTIR (míster 15-12)
// ----------------------------------------------------------------------------
// Peticiones del míster: «NO PUEDE HABER SIN CLASIFICAR, AHORA MÉTELAS EN LA
// MÁS APROPIADA Y ELIMINA SIN CLASIFICAR, NO PUEDE EXISTIR». Tres capas:
//   1) Migración de datos: clasifica en BD las tareas huérfanas por palabras
//      clave (mismo ORDEN y vocabulario que aquí — fuente compartida).
//   2) Escritura: server actions y API resuelven SIEMPRE un tipo (nunca
//      guardan null) y el editor exige el tipo (con prellenado por título).
//   3) Lectura: resolveTipoId devuelve un id oficial para CUALQUIER tarea,
//      aunque una fila rebelde llegara sin familia — la rama desaparece del
//      árbol y del resto de vistas porque no puede haber nada que caiga en ella.
// El ORDEN de los patrones ES la clasificación: primero las formas/proposito
// inequívocos (calentamiento, balón parado, rondos…), luego contenidos. Un
// «Regeneración: rondos suaves + movilidad» cae en CAL (antes que Rondos) y
// un «Partido 8v8 con reacción tras pérdida» en Partidos condicionados
// (antes que Transición Defensiva): la FORMA y el PROPÓSITO mandan sobre el
// contenido cuando lo nombran expresamente.
// ============================================================================

/** Texto comparable: minúsculas y sin acentos (independiente de normalizeName
 *  para no crear ciclos de imports desde la taxonomía de subprincipios) */
function textoClave(s: string | null | undefined): string {
  return (s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** (patrón, tipo) en ORDEN DE PRIORIDAD — espejado en la migración de datos
 *  prisma/migrations/20261215000000_tareas_sin_huerfanas (mantener a la par) */
const CLASIFICADOR_PATRONES: ReadonlyArray<[RegExp, string]> = [
  // Propósito físico inequívoco: activar, regenerar, movilidad
  [
    /(calentamiento|activacion|regeneracion|movilidad|estiramiento|pre-?partido)/,
    "CAL",
  ],
  // Balón parado: córners, faltas, penaltis, saques ensayados
  [/(c[oó]rner|corner|falta|penalti|balon parado|saque de|estrategia|a\.?b\.?p\.?)/, "ABP"],
  // Formas con identidad propia en el esquema
  [/rondo/, "RONDOS"],
  [/(reducid|ssg|espacios reducidos)/, "SSG"],
  // El juego real (con o sin reglas): partidos y situaciones reales
  [/(partido|situaciones? reales?)/, "PARTIDOS_CONDICIONADOS"],
  // Contenido: transición defensiva (reacción tras pérdida, retraso, reorganización)
  [
    /(reaccion tras perdida|tras perder|retraso|reorganizacion defensiva|pressing tras|counter-?press|transicion defensiva|perdida)/,
    "TRANSICION_DEFENSIVA",
  ],
  // Contenido: transición ofensiva (contraataque, verticalidad tras robar)
  [/(tras robar|contraataque|verticalidad|transicion ofensiva)/, "TRANSICION_OFENSIVA"],
  // Contenido: ataque (posesión, construcción, progresión, finalización…)
  [
    /(posesion|posicion|construccion|salida de balon|progresion|finalizacion|circulacion|ampliacion|ataque)/,
    "FASE_OFENSIVA",
  ],
  // Contenido: defensa (presión, marcaje, basculación, bloque, área…)
  [
    /(defensiv|defensa|pressing|presion|marcaje|basculacion|bloque|cobertura|despeje|area|duelo aereo|fuera de juego|intercepcion)/,
    "FASE_DEFENSIVA",
  ],
];

/** Tipo oficial deducido del título y objetivo de una tarea (null si nada encaja) */
export function classifyTaskByTitle(
  title: string | null | undefined,
  objective?: string | null | undefined,
): string | null {
  const text = `${textoClave(title)} ${textoClave(objective ?? "")}`;
  for (const [re, tipoId] of CLASIFICADOR_PATRONES) {
    if (re.test(text)) return tipoId;
  }
  return null;
}

/** Último tipo posible: para lo que ni la migración ni las palabras pueden
 *  clasificar (una tarea «Tarea nueva» sin pistas). Fase Ofensiva: la primera
 *  fase del juego y el contenido más general — a un clic de recolocar. */
export const TASK_TIPO_DEFAULT = "FASE_OFENSIVA";

/** Resolución VIGENTE de una fila Task (lectura de árboles, filtros, ficha,
 *  buscador y API): id guardado → canonicalización legacy → palabras clave →
 *  tipo por defecto. NUNCA devuelve null — «Sin clasificar» no puede existir. */
export function resolveTipoId(
  family: string | null | undefined,
  title?: string | null | undefined,
  objective?: string | null | undefined,
): string {
  return (
    canonicalFamilyId(family) ??
    classifyTaskByTitle(title, objective) ??
    TASK_TIPO_DEFAULT
  );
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
//      (Fase Ofensiva→Juegos de posición, Rondos, SSG, Partidos condicionados,
//      A.B.P.) + las hojas que salen de las palabras clave del título/objetivo.
//   3) Sin clasificación reconocible → heurística pura de texto sobre las 28 hojas.
//   4) Si nada encaja → [] (la multiselección fina queda vacía; el TIPO
//      principal, ese sí, SIEMPRE está resuelto).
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
  FASE_OFENSIVA: "int_posicion",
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
