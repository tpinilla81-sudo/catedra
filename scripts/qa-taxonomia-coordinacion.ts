// Verificación de la taxonomía de tareas tras añadir COORDINACIÓN Y JUEGOS LÚDICOS
import {
  TASK_TIPOS,
  TASK_FAMILY_IDS,
  PLANIFICACION_METODOLOGICA,
  canonicalFamilyId,
  taskTipoMeta,
  classifyTaskByTitle,
  resolveTipoId,
  deriveLevel3Ids,
} from "../src/lib/task-taxonomy.ts";

let fails = 0;
const check = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? "OK " : "FALLO"} ${name}: ${JSON.stringify(got)}${ok ? "" : ` (esperado ${JSON.stringify(want)})`}`);
};

// --- Orden y contenido de los catálogos ---
check("TASK_TIPOS orden", TASK_TIPOS.map((t) => t.id), [
  "activacion", "coordinacion", "fase-ofensiva", "transicion-defensiva",
  "fase-defensiva", "transicion-ofensiva", "rondos", "ssg",
  "partidos-condicionados", "abp",
]);
// Barrido copyright (míster 27-12-2026: «quitar todos estos simbolos… qeu nos
// pueden comprometer al copyright»): el campo emoji de los catálogos queda
// VACÍO («») — el texto manda, el acordeón pinta el nombre y el color de casa.
check("TASK_TIPOS[1] meta", { name: TASK_TIPOS[1].name, emoji: TASK_TIPOS[1].emoji, color: TASK_TIPOS[1].color },
  { name: "COORDINACIÓN Y JUEGOS LÚDICOS", emoji: "", color: "#ea580c" });
check("TASK_FAMILY_IDS incluye coordinacion", TASK_FAMILY_IDS.includes("coordinacion"), true);
check("Árbol orden", PLANIFICACION_METODOLOGICA.map((n) => n.label), [
  "ACTIVACIÓN", "COORDINACIÓN Y JUEGOS LÚDICOS", "FASE OFENSIVA", "TRANSICIÓN DEFENSIVA",
  "FASE DEFENSIVA", "TRANSICIÓN OFENSIVA", "RONDOS", "TAREAS EN ESPACIOS REDUCIDOS (SSG)",
  "PARTIDOS CONDICIONADOS", "TAREAS PARA A.B.P.",
]);

// --- Canonicalización ---
check("CAL → activacion", canonicalFamilyId("CAL"), "activacion");
check("cal lowercase", canonicalFamilyId("cal"), "activacion");
check("coordinacion (id vigente)", canonicalFamilyId("coordinacion"), "coordinacion");
check("COORDINACION_LUDICOS", canonicalFamilyId("COORDINACION_LUDICOS"), "coordinacion");
check("coordinacion-ludicos", canonicalFamilyId("coordinacion-ludicos"), "coordinacion");
check("coordinacion y juegos ludicos", canonicalFamilyId("coordinacion y juegos ludicos"), "coordinacion");
check("juegos_ludicos", canonicalFamilyId("juegos_ludicos"), "coordinacion");
check("ludicos", canonicalFamilyId("ludicos"), "coordinacion");
check("legacy intacto fase_ofensiva", canonicalFamilyId("FASE_OFENSIVA"), "fase-ofensiva");
check("legacy intacto RONDOS", canonicalFamilyId("RONDOS"), "rondos");
check("null sigue null", canonicalFamilyId(null), null);

// --- Clasificador por título ---
check("título coordinación", classifyTaskByTitle("Circuitos de coordinación con balón", ""), "coordinacion");
check("título lúdicos", classifyTaskByTitle("Juegos lúdicos de persecución", ""), "coordinacion");
check("título ludograma", classifyTaskByTitle("Ludograma del pañuelo", ""), "coordinacion");
check("posesión sigue fase-ofensiva", classifyTaskByTitle("Posesión 6v6+3 con zonas", ""), "fase-ofensiva");
check("rondo sigue rondos", classifyTaskByTitle("Rondo 6v2", ""), "rondos");
check("coordinación posicional (colisión)", classifyTaskByTitle("Coordinación posicional 5v3", ""), "coordinacion");

// --- Lectura de filas BD (resolveTipoId) ---
check("fila CAL Regeneración → activacion", resolveTipoId("CAL", "Regeneración: rondos suaves + movilidad", "Recuperar al grupo"), "activacion");
check("fila CAL Activación pre-partido", resolveTipoId("CAL", "Activación pre-partido: velocidad", ""), "activacion");
check("fila COORDINACION_LUDICOS → coordinacion", resolveTipoId("COORDINACION_LUDICOS", "Lo que sea", ""), "coordinacion");
check("fila vacía sin pistas → default", resolveTipoId(null, "Tarea nueva", ""), "fase-ofensiva");

// --- Nivel 3 y meta ---
check("deriveLevel3Ids coordinacion (sin hijos)", deriveLevel3Ids(null, "coordinacion", "x"), []);
const meta = taskTipoMeta("coordinacion");
check("taskTipoMeta coordinacion", meta?.name, "COORDINACIÓN Y JUEGOS LÚDICOS");
check("taskTipoMeta variante legacy (sin glifo tras el barrido copyright)", taskTipoMeta("JUEGOS_LUDICOS")?.emoji, "");

// --- Simulación resolverSubTareaCanonica: slug con la sección del árbol ---
const slug = "sub-coordinacion-mi-subtarea";
const rest = slug.slice(4);
const dash = rest.indexOf("-");
const section = rest.slice(0, dash);
check("sección del slug", section, "coordinacion");
check("sección canonicaliza al tipo", canonicalFamilyId(section), canonicalFamilyId("coordinacion"));

console.log(fails === 0 ? "\nTODOS VERDE" : `\n${fails} FALLOS`);
process.exit(fails === 0 ? 0 : 1);
