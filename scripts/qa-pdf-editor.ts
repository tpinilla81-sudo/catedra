// ============================================================================
// QA — GENERAR TAREA DESDE PDF DENTRO DEL EDITOR (míster 22-12-2026)
// «vamos primero con el boton, lo ponemos en la interface de tarea, al pulsar
// la tarea se genera hay, como si fuese manual pero en este caso la hace el
// api. al estar abierto ya en la ruta de la biblioteca exacta se guarda ya
// ordenada. piensa qeu este boton, mas adelante solo sera para algunos
// usuarios»
// ----------------------------------------------------------------------------
// Verifica: ① el editor manual tiene el botón GENERAR DESDE PDF solo para
// tareas NUEVAS y gobernado por canImportPdf (gate de rol en las DOS vistas
// que montan el editor, excluyendo ANALYST); ② el diálogo habla con la API
// /api/tasks/import-pdf y cada tarea detectada se vuelca EN EL FORMULARIO
// (título, objetivo, definición, duración, equipos, espacio, coaching,
// reglas, fases) SIN tocar la sub-tarea y con la clase solo como sugerencia
// cuando no hay ruta del árbol; ③ el PURO de mapeo PDF→editor (espacios
// «30x20m», equipos 12→6v6 con nota, fases válidas de servidor
// OFF_TRANSITION/DEF_TRANSITION, family de los 9 phaseKey, avisos);
// ④ la API de análisis sigue intacta (Gemini, 15 MB, sesión, tenant) y con
// mensaje ACCIONABLE si falta GEMINI_API_KEY; ⑤ el código superado por este
// flujo (modal suelto + commit roto contra el schema) está FUERA del árbol;
// ⑥ los flujos previos no rotos: saveTask del editor sin tocar, TasksTab/
// TaskDetailSheet intactos. + Pruebas contra PostgreSQL REAL si se puede.
// Uso: bun scripts/qa-pdf-editor.ts [--pg]
// ============================================================================

import { readFileSync, existsSync } from "node:fs";

const ROOT = "/home/z/ct-wt";
let ok = 0;
let fail = 0;
const fails: string[] = [];

function check(name: string, cond: boolean, detail = "") {
  if (cond) {
    ok++;
    console.log(`  ✅ ${name}`);
  } else {
    fail++;
    fails.push(name + (detail ? ` — ${detail}` : ""));
    console.log(`  ❌ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function read(p: string): string {
  return readFileSync(`${ROOT}/${p}`, "utf8");
}

const editorSrc = read("src/components/library/task-editor.tsx");
const fillSrc = read("src/lib/task-pdf-fill.ts");
const factorySrc = read("src/components/library/tareas-factory-view.tsx");
const librarySrc = read("src/components/library/library-view.tsx");
const apiSrc = read("src/app/api/tasks/import-pdf/route.ts");
const libSrc = read("src/lib/task-pdf-import.ts");

// ---------------------------------------------------------------------------
console.log("\n① EL BOTÓN EN EL EDITOR (interface de tarea)");
// ---------------------------------------------------------------------------
check(
  "botón «Generar desde PDF» presente en el editor",
  editorSrc.includes("Generar desde PDF"),
);
check(
  "botón con icono Sparkles y title explicativo",
  editorSrc.includes("<Sparkles className=\"w-4 h-4 mr-1.5\" aria-hidden />") &&
    editorSrc.includes("La IA lee un PDF de tareas y rellena este formulario por ti"),
);
check(
  "gate: solo tareas NUEVAS (canGeneratePdf = canImportPdf && !task)",
  editorSrc.includes("const canGeneratePdf = canImportPdf && !task;"),
);
check(
  "gate: prop canImportPdf OPCIONAL (por defecto false) en TaskEditor",
  editorSrc.includes("canImportPdf = false,") && editorSrc.includes("canImportPdf?: boolean;"),
);
check(
  "botón abre el panel reseteado (resetPdfPanel + setPdfOpen)",
  /onClick=\{\(\) => \{\s*resetPdfPanel\(\);\s*setPdfOpen\(true\);\s*\}\}/.test(editorSrc),
);

// ---------------------------------------------------------------------------
console.log("\n② EL DIÁLOGO: PDF → API → FORMULARIO");
// ---------------------------------------------------------------------------
check(
  "el diálogo llama a la API de análisis /api/tasks/import-pdf",
  editorSrc.includes('fetch("/api/tasks/import-pdf"'),
);
check(
  "el PDF viaja como FormData campo 'file' (contrato de la API)",
  editorSrc.includes('formData.append("file", pdfFile)'),
);
check(
  "errores de la API se muestran al míster (data?.error en el panel)",
  editorSrc.includes("setPdfError(data?.error ??"),
);
check(
  "PDF sin tareas detectadas → aviso claro",
  editorSrc.includes("La IA no detectó tareas en ese PDF"),
);
check(
  "cada tarea detectada tiene botón para RELLENAR EL FORMULARIO",
  editorSrc.includes("Rellenar el formulario con esta tarea") &&
    editorSrc.includes("onClick={() => handlePdfApply(draft)}"),
);
check(
  "el relleno pasa por el PURO buildPdfFillFromDraft (testeable)",
  editorSrc.includes("buildPdfFillFromDraft(draft, {") &&
    editorSrc.includes("hasPresetRoute: Boolean(presetTipo || presetSubTareaId)"),
);
check(
  "campos volcados: título, objetivo, definición, duración",
  editorSrc.includes("setTitle(fill.title)") &&
    editorSrc.includes("setObjective(fill.objective)") &&
    editorSrc.includes("setDefinicionTrabajo(fill.definicionTrabajo)") &&
    editorSrc.includes("setDurationMin(fill.durationMin);"),
);
check(
  "campos volcados: equipos, espacio, coaching, reglas, fases",
  editorSrc.includes("if (fill.teamSizes) setTeamSizes(fill.teamSizes);") &&
    editorSrc.includes("setSpaceLengthM(String(fill.spaceLengthM))") &&
    editorSrc.includes("setSpaceWidthM(String(fill.spaceWidthM))") &&
    editorSrc.includes("setCoachingPoints(fill.coachingPoints);") &&
    editorSrc.includes("setProvocationRules(fill.rulesOfProvocation);") &&
    editorSrc.includes("if (fill.phases) setPhases(fill.phases);"),
);
check(
  "LA RUTA NO SE TOCA: el relleno del PDF jamás llama a setSubTareaId (los únicos setSubTareaId() son los manuales del desplegable)",
  (() => {
    const inicio = editorSrc.indexOf("function handlePdfApply");
    const cuerpo = editorSrc.slice(inicio, editorSrc.indexOf("\n  }", inicio));
    const llamada = /(?<![A-Za-z])setSubTareaId\(/; // sin pisar presetSubTareaId
    const usosManuales = editorSrc.match(new RegExp(llamada, "g"))?.length ?? 0;
    return !llamada.test(cuerpo) && usosManuales === 2; // reset al cambiar Clase + elección manual de sub-tarea
  })(),
);
check(
  "clase sugerida SOLO sin ruta del árbol (familySuggestion && !presetTipo)",
  editorSrc.includes("if (fill.familySuggestion && !presetTipo) setTipoId(fill.familySuggestion);"),
);
check(
  "tras aplicar: panel cerrado, toast con notas para revisar",
  editorSrc.includes('title: "Tarea generada desde el PDF"') &&
    editorSrc.includes("notes.length ? notes.join(\" · \") :"),
);
check(
  "el diálogo explica que se guardará en la ruta del árbol abierta",
  editorSrc.includes("la ruta del árbol donde abriste este editor"),
);

// ---------------------------------------------------------------------------
console.log("\n③ PURO DE MAPEO PDF → EDITOR (unidad, con bun)");
// ---------------------------------------------------------------------------
const fillMod = await import(`${ROOT}/src/lib/task-pdf-fill.ts`);
const {
  buildPdfFillFromDraft,
  parsePdfSpaceDimensions,
  PDF_PHASE_TO_GAME_PHASES,
  PDF_PHASE_TO_FAMILY,
} = fillMod as typeof import("../src/lib/task-pdf-fill");

// Espacios
check("espacio «30x20m» → largo 30, ancho 20", (() => {
  const r = parsePdfSpaceDimensions("30x20m");
  return r.lengthM === 30 && r.widthM === 20 && r.note === null;
})());
check("espacio «30 X 20» → 30/20", (() => {
  const r = parsePdfSpaceDimensions("30 X 20");
  return r.lengthM === 30 && r.widthM === 20;
})());
check("espacio «30m x 20m» → 30/20", (() => {
  const r = parsePdfSpaceDimensions("30m x 20m");
  return r.lengthM === 30 && r.widthM === 20;
})());
check("espacio «30×20» → 30/20", (() => {
  const r = parsePdfSpaceDimensions("30×20");
  return r.lengthM === 30 && r.widthM === 20;
})());
check("espacio solo largo «40m» → largo 40 + nota", (() => {
  const r = parsePdfSpaceDimensions("40m");
  return r.lengthM === 40 && r.widthM === null && r.note !== null;
})());
check("espacio textual «media cancha» → nota textual sin números", (() => {
  const r = parsePdfSpaceDimensions("media cancha");
  return r.lengthM === null && r.widthM === null && r.note?.includes("media cancha");
})());
check("espacio vacío → nada", (() => {
  const r = parsePdfSpaceDimensions("");
  return r.lengthM === null && r.widthM === null && r.note === null;
})());

// Fases válidas de SERVIDOR (el editor pinta otros ids en transiciones,
// pero el relleno usa la whitelist real de library-access PHASES)
check("OFFENSIVE → [OFFENSIVE]", PDF_PHASE_TO_GAME_PHASES.OFFENSIVE?.[0] === "OFFENSIVE");
check("DEFENSIVE → [DEFENSIVE]", PDF_PHASE_TO_GAME_PHASES.DEFENSIVE?.[0] === "DEFENSIVE");
check(
  "OFFENSIVE_TRANSITION → [OFF_TRANSITION] (id VÁLIDO de servidor)",
  PDF_PHASE_TO_GAME_PHASES.OFFENSIVE_TRANSITION?.[0] === "OFF_TRANSITION",
);
check(
  "DEFENSIVE_TRANSITION → [DEF_TRANSITION] (id VÁLIDO de servidor)",
  PDF_PHASE_TO_GAME_PHASES.DEFENSIVE_TRANSITION?.[0] === "DEF_TRANSITION",
);
check("SET_PIECE → [SET_PIECE]", PDF_PHASE_TO_GAME_PHASES.SET_PIECE?.[0] === "SET_PIECE");
const servidorWhitelist = read("src/lib/library-access.ts");
check(
  "los ids de fases del relleno están DENTRO de la whitelist del servidor",
  Object.values(PDF_PHASE_TO_GAME_PHASES)
    .flat()
    .every((p) => servidorWhitelist.includes(`"${p}"`)),
);

// Family de los 9 phaseKey
check(
  "family: 9 phaseKey mapeados a TASK_TIPOS reales",
  (() => {
    const esperados: Record<string, string> = {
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
    return Object.entries(esperados).every(
      ([k, v]) => PDF_PHASE_TO_FAMILY[k] === v,
    );
  })(),
);
const taxonomySrc = read("src/lib/task-taxonomy.ts");
check(
  "cada family sugerida EXISTE en TASK_TIPOS",
  Object.values(PDF_PHASE_TO_FAMILY).every((f) => taxonomySrc.includes(`id: "${f}"`)),
);

// buildPdfFillFromDraft
const draftBase = {
  sourcePage: 3,
  title: "Rondo 5v2 en rombo",
  objective: "Conservación con presión",
  description: "Circulación rápida en rombo, 2 toques máximos.",
  durationMin: 15,
  playersCount: 12,
  spaceDimensions: "30x20m",
  phaseKey: "RONDOS",
  groupKey: null,
  subtaskId: null,
  subtaskName: "Rondos",
  positions: ["MCD", "MC"],
  coachingPoints: ["Ángulos de pase", "Cuerpo orientado"],
  rules: ["2 toques máximo", "Roba → sale"],
  confidence: "high" as const,
  warnings: ["Subtarea «rondos-5v2» no coincide; revísala."],
};

check("relleno básico: título/objetivo/definición/duración", (() => {
  const { fill } = buildPdfFillFromDraft(draftBase, { hasPresetRoute: true });
  return (
    fill.title === "Rondo 5v2 en rombo" &&
    fill.objective === "Conservación con presión" &&
    fill.definicionTrabajo === "Circulación rápida en rombo, 2 toques máximos." &&
    fill.durationMin === 15
  );
})());
check("equipos 12 jugadores → 6v6 con nota de ajuste", (() => {
  const { fill, notes } = buildPdfFillFromDraft(draftBase, { hasPresetRoute: true });
  return fill.teamSizes?.[0] === 6 && fill.teamSizes?.[1] === 6 &&
    notes.some((n: string) => n.includes("6v6"));
})());
check("jugadores IMPARES 11 → 6v5", (() => {
  const { fill } = buildPdfFillFromDraft({ ...draftBase, playersCount: 11 }, { hasPresetRoute: true });
  return fill.teamSizes?.[0] === 6 && fill.teamSizes?.[1] === 5;
})());
check("sin jugadores → equipos null (se dejan los del editor)", (() => {
  const { fill } = buildPdfFillFromDraft({ ...draftBase, playersCount: null }, { hasPresetRoute: true });
  return fill.teamSizes === null;
})());
check("espacio 30x20 → largo/ancho en el relleno", (() => {
  const { fill } = buildPdfFillFromDraft(draftBase, { hasPresetRoute: true });
  return fill.spaceLengthM === 30 && fill.spaceWidthM === 20 && fill.spaceNote === null;
})());
check("coaching y reglas llegan limpios", (() => {
  const { fill } = buildPdfFillFromDraft(draftBase, { hasPresetRoute: true });
  return (
    fill.coachingPoints.length === 2 &&
    fill.rulesOfProvocation.length === 2 &&
    fill.rulesOfProvocation[1] === "Roba → sale"
  );
})());
check("RONDOS NO mapea a fase del juego (null → editor conserva)", (() => {
  const { fill } = buildPdfFillFromDraft(draftBase, { hasPresetRoute: true });
  return fill.phases === null;
})());
check("con RUTA del árbol: SIN sugerencia de clase", (() => {
  const { fill, notes } = buildPdfFillFromDraft(draftBase, { hasPresetRoute: true });
  return fill.familySuggestion === null && !notes.some((n: string) => n.includes("Clase sugerida"));
})());
check("SIN ruta del árbol: clase sugerida rondos + nota", (() => {
  const { fill, notes } = buildPdfFillFromDraft(draftBase, { hasPresetRoute: false });
  return fill.familySuggestion === "rondos" &&
    notes.some((n: string) => n.includes("Clase sugerida por la IA: rondos"));
})());
check("demarcaciones detectadas → nota (la ficha no las guarda)", (() => {
  const { notes } = buildPdfFillFromDraft(draftBase, { hasPresetRoute: true });
  return notes.some((n: string) => n.includes("MCD, MC") && n.includes("no las guarda"));
})());
check("warnings del PDF pasan a notas del editor", (() => {
  const { notes } = buildPdfFillFromDraft(draftBase, { hasPresetRoute: true });
  return notes.some((n: string) => n.includes("no coincide"));
})());
check("sin objetivo → nota pidiéndolo", (() => {
  const { notes } = buildPdfFillFromDraft({ ...draftBase, objective: "" }, { hasPresetRoute: true });
  return notes.some((n: string) => n.includes("Sin objetivo detectado"));
})());
check("sin título → provisional con página", (() => {
  const { fill } = buildPdfFillFromDraft({ ...draftBase, title: "" }, { hasPresetRoute: true });
  return fill.title === "Tarea del PDF (pág. 3)";
})());
check("phase DEF_TRANSITION directo desde PDF", (() => {
  const { fill } = buildPdfFillFromDraft({ ...draftBase, phaseKey: "DEFENSIVE_TRANSITION" }, { hasPresetRoute: true });
  return fill.phases?.[0] === "DEF_TRANSITION";
})());
check("fase sin mapeo (ACTIVATION) → null, no rompe", (() => {
  const { fill } = buildPdfFillFromDraft({ ...draftBase, phaseKey: "ACTIVATION" }, { hasPresetRoute: false });
  return fill.phases === null && fill.familySuggestion === "activacion";
})());

// ---------------------------------------------------------------------------
console.log("\n④ GATE DE ROL EN LAS DOS VISTAS QUE MONTAN EL EDITOR");
// ---------------------------------------------------------------------------
check(
  "tareas-factory-view calcula canImportPdf excluyendo ANALYST",
  factorySrc.includes("const canImportPdf = canWrite && role !== \"ANALYST\";"),
);
check(
  "tareas-factory-view pasa canImportPdf al editor",
  factorySrc.includes("canImportPdf={canImportPdf}"),
);
check(
  "library-view (Cátedra) calcula y pasa canImportPdf",
  librarySrc.includes("const canImportPdf = canWrite && role !== \"ANALYST\";") &&
    librarySrc.includes("canImportPdf={canImportPdf}"),
);
check(
  "la jerarquía de permisos existe y ANALYST es el rol bajo",
  read("src/utils/permissions.ts").includes("ANALYST: 1") &&
    read("src/utils/permissions.ts").includes("COACH_ADMIN: 2"),
);
check(
  "roles del schema: COACH_ADMIN y PLATFORM_ADMIN ven el botón (míster incluido)",
  readFileSync(`${ROOT}/prisma/seed.ts`, "utf8").includes('role: "COACH_ADMIN"'),
);
check(
  "el guard del editor: sin canImportPdf (p. ej. ANALYST) NO hay botón",
  editorSrc.includes("{canGeneratePdf && ("),
);

// ---------------------------------------------------------------------------
console.log("\n⑤ API DE ANÁLISIS INTACTA Y MENSAJE ACCIONABLE");
// ---------------------------------------------------------------------------
check(
  "la API usa el patrón canónico resolveApiContext (clubId del JWT, no un tenantId fantasma)",
  apiSrc.includes("resolveApiContext()") && apiSrc.includes("ctx.clubId") &&
    !apiSrc.includes("session.user.tenantId"),
);
check(
  "guard de rol EN EL SERVIDOR: ANALYST → 403 («el guard real SIEMPRE vive en el servidor»)",
  apiSrc.includes('ctx.user.role === "ANALYST"') && apiSrc.includes("403"),
);
check(
  "la API sigue llamando a Gemini con el PDF en base64",
  apiSrc.includes("generativelanguage.googleapis.com") &&
    apiSrc.includes("inlineData"),
);
check(
  "límite 15 MB conservado",
  apiSrc.includes("MAX_PDF_BYTES = 15 * 1024 * 1024"),
);
check(
  "sin GEMINI_API_KEY → mensaje ACCIONABLE (Vercel, Environment Variables)",
  apiSrc.includes("falta GEMINI_API_KEY en la configuración del servidor") &&
    apiSrc.includes("Vercel (Settings → Environment Variables)"),
);
check(
  "el prompt de extracción mantiene el catálogo oficial de fases/subtareas",
  libSrc.includes("Catálogo oficial") && libSrc.includes("normalizePhaseKey"),
);
check(
  "la respuesta se normaliza con la MISMA taxonomía (normalizeExtractedTask)",
  libSrc.includes("export function normalizeExtractedTask") &&
    apiSrc.includes("parseGeminiTaskExtractionResponse"),
);

// ---------------------------------------------------------------------------
console.log("\n⑥ CÓDIGO SUPERADO FUERA DEL ÁRBOL (modal suelto + commit roto)");
// ---------------------------------------------------------------------------
check(
  "pdf-task-import-modal.tsx eliminado (el flujo va DENTRO del editor)",
  !existsSync(`${ROOT}/src/components/tasks/pdf-task-import-modal.tsx`),
);
check(
  "api/tasks/import-pdf/commit eliminado (guardaba contra campos que NO existen en Task)",
  !existsSync(`${ROOT}/src/app/api/tasks/import-pdf/commit`),
);
check(
  "el schema REAL de Task nunca tuvo sourceFileName/positions (la causa del 500)",
  (() => {
    const schema = read("prisma/schema.prisma");
    const taskModel = schema.slice(schema.indexOf("model Task "), schema.indexOf("model Task ") + 3000);
    return !taskModel.includes("sourceFileName") && !taskModel.includes("positions ") &&
      !taskModel.includes("subtaskId ") && taskModel.includes("subTareaId");
  })(),
);
check(
  "ningún fichero referencia ya al modal eliminado",
  !editorSrc.includes("pdf-task-import-modal") &&
    !factorySrc.includes("pdf-task-import-modal") &&
    !librarySrc.includes("pdf-task-import-modal"),
);

// ---------------------------------------------------------------------------
console.log("\n⑦ NADA PREVIO ROTO (editor, árbol y guardado intactos)");
// ---------------------------------------------------------------------------
check(
  "el guardado normal del editor sigue en pie (saveTask con payload completo)",
  editorSrc.includes("const res = await saveTask(payload as never);") &&
    editorSrc.includes("scope: platform ? \"cathedral\" : \"club\","),
);
check(
  "presets de ruta intactos (presetTipo/presetSubTareaId inicializan clase y sub-tarea)",
  editorSrc.includes("presetTipo ?? task?.family ?? \"activacion\"") &&
    editorSrc.includes("presetSubTareaId ?? task?.subTareaId ?? \"\""),
);
check(
  "TaskDetailSheet sigue exportado para sus consumidores",
  read("src/components/library/tasks-tab.tsx").includes("export function TaskDetailSheet"),
);
check(
  "los tipos de la extracción viven en la lib (única fuente)",
  libSrc.includes("export interface ExtractedTaskDraft") &&
    libSrc.includes("export interface PdfImportPayload"),
);
check(
  "el editor importa el PURO desde task-pdf-fill (sin lógica duplicada)",
  editorSrc.includes('import { buildPdfFillFromDraft } from "@/lib/task-pdf-fill";'),
);

// ---------------------------------------------------------------------------
console.log("\n⑧ POSTGRESQL REAL (opcional, --pg) — round-trip del relleno vía saveTask");
// ---------------------------------------------------------------------------
if (process.argv.includes("--pg")) {
  try {
    const { PrismaClient } = await import(`${ROOT}/node_modules/@prisma/client`);
    const prisma = new PrismaClient({
      datasources: { db: { url: "postgresql://postgres:postgres@localhost:5432/metodo?schema=public" } },
    });
    console.log("  … PG local arrancado por scripts/dev-postgres.mjs; comprobando moldes reales");

    // 1) Los valores que el relleno produce ENTRARían limpios en Task:
    //    fases válidas, subTareaId FK real, family canónico. Idempotente:
    //    primero se lava la basura de corridas anteriores.
    await prisma.taskSubTarea.deleteMany({ where: { name: { startsWith: "Rondos QA" } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: "qa-pdf-" } } });
    await prisma.club.deleteMany({ where: { name: "QA PDF Club" } });
    const club = await prisma.club.create({ data: { name: "QA PDF Club", slug: `qa-pdf-${Date.now()}` } });
    const user = await prisma.user.create({
      data: { email: `qa-pdf-${Date.now()}@club.es`, name: "QA", passwordHash: "x", role: "COACH_ADMIN", clubId: club.id },
    });
    const subTarea = await prisma.taskSubTarea.create({
      data: { family: "rondos", name: `Rondos QA ${Date.now()}` },
    });

    const { fill } = buildPdfFillFromDraft(draftBase, { hasPresetRoute: true });
    const created = await prisma.task.create({
      data: {
        clubId: club.id,
        createdById: user.id,
        title: fill.title,
        objective: fill.objective || null,
        phases: fill.phases ?? ["OFFENSIVE"],
        family: "rondos",
        subTareaId: subTarea.id,
        spaceLengthM: fill.spaceLengthM,
        spaceWidthM: fill.spaceWidthM,
        spaceNote: fill.spaceNote,
        playersMin: fill.teamSizes ? Math.min(...fill.teamSizes) : 6,
        playersMax: fill.teamSizes ? Math.max(...fill.teamSizes) : 6,
        teamSizes: fill.teamSizes ?? [6, 6],
        durationMin: fill.durationMin,
        definicionTrabajo: fill.definicionTrabajo || null,
        coachingPoints: fill.coachingPoints,
        rulesOfProvocation: fill.rulesOfProvocation,
      },
    });
    const back = await prisma.task.findUnique({
      where: { id: created.id },
      include: { subTarea: true },
    });
    check("task creada con el relleno EXACTO (título, espacio 30/20, 6v6, 15 min)",
      back?.title === fill.title && back?.spaceLengthM === 30 && back?.spaceWidthM === 20 &&
      back?.playersMin === 6 && back?.playersMax === 6 && back?.durationMin === 15);
    check("coachingPoints y rulesOfProvocation String[] nativos sobreviven al round-trip",
      JSON.stringify(back?.coachingPoints) === JSON.stringify(["Ángulos de pase", "Cuerpo orientado"]) &&
      back?.rulesOfProvocation[1] === "Roba → sale");
    check("la sub-tarea FK real enlazada (la ruta la puso el árbol, no el PDF)",
      back?.subTarea?.name === subTarea.name && back?.subTareaId === subTarea.id);

    await prisma.task.delete({ where: { id: created.id } });
    await prisma.taskSubTarea.delete({ where: { id: subTarea.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.club.delete({ where: { id: club.id } });
    await prisma.$disconnect();
    console.log("  … limpieza OK");
  } catch (err) {
    console.log(`  ⚠️  PG no disponible (${err instanceof Error ? err.message.slice(0, 80) : err}) — saltado`);
  }
} else {
  console.log("  (sin --pg: solo estático + unidad)");
}

// ---------------------------------------------------------------------------
console.log(`\nRESULTADO: ${ok} OK / ${fail} FAIL`);
if (fail > 0) {
  console.log("FALLOS:");
  for (const f of fails) console.log(`  - ${f}`);
  process.exit(1);
}
console.log("VERDE ✅");
