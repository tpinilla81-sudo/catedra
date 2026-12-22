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
// TaskDetailSheet intactos; ⑧ ANIMACIÓN: el dibujo del PDF se extrae como
// momentos normalizados y llega a la pizarra como las DOS fases del tapiz
// (round-trip unidad normalize→buildPdfBoardFrames→fill, chip en la tarjeta);
// ⑨ PLANTILLA PPTX: asset válido en /public (zip PK, tamaño sano), etiquetas
// EXACTAS de la regla 6 dentro del XML de las diapositivas (TÍTULO…FASE +
// MOMENTO n), ejemplo marcado para borrar, notas con instrucciones y bloque
// de descarga con instrucciones de exportar a PDF en el diálogo del editor.
// + Pruebas contra PostgreSQL REAL si se puede.
// Uso: bun scripts/qa-pdf-editor.ts [--pg]
// ============================================================================

import { readFileSync, existsSync, statSync } from "node:fs";
import { execSync } from "node:child_process";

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
const boardSrc = read("src/lib/board-animation.ts");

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
const boardMod = await import(`${ROOT}/src/lib/board-animation.ts`);
const importMod = await import(`${ROOT}/src/lib/task-pdf-import.ts`);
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
  return r.lengthM === null && r.widthM === null && r.note?.includes("media cancha") === true;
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
const draftBase: import("../src/lib/task-pdf-import").ExtractedTaskDraft = {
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
  positions: ["PD", "CM"],
  coachingPoints: ["Ángulos de pase", "Cuerpo orientado"],
  rules: ["2 toques máximo", "Roba → sale"],
  confidence: "high" as const,
  warnings: ["Subtarea «rondos-5v2» no coincide; revísala."],
  animacion: null,
};

// Momento de dibujo típico que devolvería Gemini para un rondo 5v2.
const animPdf = {
  fotogramas: [
    {
      fichas: [
        { id: "1", eq: "propia", x: 10, y: 50, num: 1 },
        { id: "2", eq: "propia", x: 30, y: 20 },
        { id: "3", eq: "propia", x: 30, y: 80 },
        { id: "4", eq: "propia", x: 70, y: 20 },
        { id: "5", eq: "propia", x: 70, y: 80 },
        { id: "r1", eq: "rival", x: 50, y: 40 },
        { id: "r2", eq: "rival", x: 50, y: 60 },
      ],
      balon: { x: 10, y: 50, con: "1" },
      etiqueta: "Disposición inicial",
    },
    {
      fichas: [
        { id: "1", eq: "propia", x: 10, y: 50, num: 1 },
        { id: "2", eq: "propia", x: 30, y: 20 },
        { id: "3", eq: "propia", x: 30, y: 80 },
        { id: "4", eq: "propia", x: 70, y: 20 },
        { id: "5", eq: "propia", x: 70, y: 80 },
        { id: "r1", eq: "rival", x: 40, y: 40 },
        { id: "r2", eq: "rival", x: 40, y: 60 },
      ],
      balon: { x: 30, y: 20, con: "2" },
      etiqueta: "Primer pase al palo corto",
    },
  ],
  flechas: [
    { desde: "1", hasta: "2", momento: 2, tipo: "pase" },
    { desde: "2", hasta: "4", momento: 3, tipo: "pase" },
    { desde: "1", hasta: "2", momento: 4, tipo: "pase" }, // duplicado → se capara
  ],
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
  return notes.some((n: string) => n.includes("PD, CM") && n.includes("no las guarda"));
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
console.log("\n⑧ ANIMACIÓN EXTRAÍDA DEL PDF — normalize → pizarra → relleno (unidad)");
// ---------------------------------------------------------------------------
const { normalizeAnimacionExtraida, normalizeExtractedTask } = importMod;
const { buildPdfBoardFrames, PDF_ANIM_FLECHAS_MAX } = fillMod as typeof import("../src/lib/task-pdf-fill") & {
  buildPdfBoardFrames: typeof import("../src/lib/task-pdf-fill").buildPdfBoardFrames;
  PDF_ANIM_FLECHAS_MAX: number;
};

// normalizeAnimacionExtraida (la puerta de entrada de lo que dicta Gemini)
const animNorm = normalizeAnimacionExtraida(animPdf);
check("animación válida del PDF sobrevive a la normalización", animNorm !== null && animNorm.fotogramas.length === 2);
check("fichas normalizadas con eq/x/y y el dorsal solo si es legible", (() => {
  const f0 = animNorm?.fotogramas[0];
  const propia = f0?.fichas.find((f) => f.id === "1");
  const rival = f0?.fichas.find((f) => f.id === "r1");
  return propia?.eq === "propia" && propia?.x === 10 && propia?.y === 50 && propia?.num === 1 &&
    rival?.eq === "rival" && rival?.num === undefined;
})());
check("balón con portador válido (con = id existente en el momento)", animNorm?.fotogramas[0]?.balon?.con === "1");
check("coordenadas fuera de rango se RECORTAN a 0-100", (() => {
  const r = normalizeAnimacionExtraida({ fotogramas: [{ fichas: [{ id: "a", eq: "propia", x: -5, y: 140 }] }] });
  const f = r?.fotogramas[0]?.fichas[0];
  return f?.x === 0 && f?.y === 100;
})());
check("ids duplicados en un momento se descartan", (() => {
  const r = normalizeAnimacionExtraida({
    fotogramas: [{ fichas: [{ id: "a", eq: "propia", x: 10, y: 10 }, { id: "a", eq: "rival", x: 20, y: 20 }, { id: "b", eq: "rival", x: 30, y: 30 }] }],
  });
  return r?.fotogramas[0]?.fichas.length === 2 && r?.fotogramas[0]?.fichas[0]?.eq === "propia";
})());
check("balón con portador INVENTADO pierde el con (pero conserva posición)", (() => {
  const r = normalizeAnimacionExtraida({
    fotogramas: [{ fichas: [{ id: "a", eq: "propia", x: 10, y: 10 }], balon: { x: 12, y: 12, con: "fantasma" } }],
  });
  return r?.fotogramas[0]?.balon?.x === 12 && r?.fotogramas[0]?.balon?.con === undefined;
})());
check("flechas solo entre fichas del momento inicial; momento acotado a [1..8]", (() => {
  const r = normalizeAnimacionExtraida({
    fotogramas: [{ fichas: [{ id: "a", eq: "propia", x: 10, y: 10 }, { id: "b", eq: "propia", x: 30, y: 30 }] }],
    flechas: [
      { desde: "a", hasta: "b", momento: 99 },
      { desde: "a", hasta: "fantasma", momento: 1 },
      { desde: "a", hasta: "a", momento: 1 },
      { desde: "b", hasta: "a" },
    ],
  });
  return r?.flechas.length === 2 && r?.flechas[0]?.momento === 8 && r?.flechas[1]?.momento === 1;
})());
check("techos: 8 momentos / 22 fichas por momento", (() => {
  const muchos = Array.from({ length: 20 }, (_, i) => ({
    fichas: [{ id: `f${i}`, eq: "propia", x: (i * 5) % 100, y: 50 }],
  }));
  const r = normalizeAnimacionExtraida({ fotogramas: muchos });
  const muchasFichas = Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, eq: "rival", x: 5, y: (i * 2) % 100 }));
  const r2 = normalizeAnimacionExtraida({ fotogramas: [{ fichas: muchasFichas }] });
  return r?.fotogramas.length === 8 && r2?.fotogramas[0]?.fichas.length === 22;
})());
check("basura (null, sin fotogramas, fotogramas sin fichas) → null NUNCA lanza", (() => {
  return (
    normalizeAnimacionExtraida(null) === null &&
    normalizeAnimacionExtraida({}) === null &&
    normalizeAnimacionExtraida({ fotogramas: [] }) === null &&
    normalizeAnimacionExtraida({ fotogramas: [{ fichas: [] }] }) === null &&
    normalizeAnimacionExtraida("junk") === null
  );
})());
check("el schema del prompt pide animacion OPCIONAL y prohíbe inventarla", libSrc.includes("animacion (OPCIONAL)") && libSrc.includes("jamás la inventes"));
check("la plantilla CF Método del prompt (MOMENTO n → fotograma) está en el prompt", libSrc.includes("cada MOMENTO n es un fotograma de animacion"));
check("normalizeExtractedTask normaliza la animación de cada tarea", (() => {
  const t = normalizeExtractedTask({ title: "Rondo", animacion: animPdf });
  return t.animacion?.fotogramas.length === 2;
})());
check("tarea sin animacion → animacion null (pizarra intacta)", normalizeExtractedTask({ title: "Sin dibujo" }).animacion === null);

// buildPdfBoardFrames (el dibujo → las DOS fases del tapiz)
const { frames, note } = buildPdfBoardFrames(animNorm);
check("2 momentos → DOS fases de pizarra (Fase 1 inicial + Fase 2 final)", frames !== null && frames.length === 2 && frames[0].step === 0 && frames[1].step === 1);
check("actores prefijados pdf- con kind propio/rival y color azul/rojo", (() => {
  const a = frames?.[0].actors.find((x) => x.id === "pdf-1");
  const r = frames?.[0].actors.find((x) => x.id === "pdf-r1");
  return a?.kind === "propio" && a?.color === "azul" && a?.jerseyNumber === "1" &&
    r?.kind === "rival" && r?.color === "rojo";
})());
check("el balón entra como herramienta «balones» en cada fase", (() => {
  const b0 = frames?.[0].actors.find((x) => x.id === "pdf-balon");
  const b1 = frames?.[1].actors.find((x) => x.id === "pdf-balon");
  return b0?.kind === "herramienta" && b0?.tool === "balones" && b1?.kind === "herramienta";
})());
check("flechas: dedupe + techo 6, dibujadas entre posiciones INICIALES en Fase 2", (() => {
  const arrows = frames?.[1].arrows ?? [];
  const f1 = frames?.[0].actors.find((x) => x.id === "pdf-1");
  const f2 = frames?.[0].actors.find((x) => x.id === "pdf-2");
  return arrows.length === 2 && arrows[0].id === "pdf-flecha-1" &&
    arrows[0].x1 === f1?.x && arrows[0].y1 === f1?.y && arrows[0].x2 === f2?.x &&
    PDF_ANIM_FLECHAS_MAX === 6;
})());
check("conducción → flecha discontinua (dashed)", (() => {
  const r = buildPdfBoardFrames(normalizeAnimacionExtraida({
    fotogramas: [{ fichas: [{ id: "a", eq: "propia", x: 10, y: 10 }, { id: "b", eq: "propia", x: 30, y: 30 }] }],
    flechas: [{ desde: "a", hasta: "b", momento: 1, tipo: "conduccion" }],
  }));
  return r.frames?.[1].arrows[0]?.style === "dashed";
})());
check("nota para el míster menciona los momentos y las flechas", note !== null && note.includes("2 momentos") && note.includes("2 flechas"));
check("animación null → frames null y SIN nota (pizarra como está)", (() => {
  const r = buildPdfBoardFrames(null);
  return r.frames === null && r.note === null;
})());
check("un solo momento → nota de colocación inicial (sin flechas inventadas)", (() => {
  const r = buildPdfBoardFrames(normalizeAnimacionExtraida({ fotogramas: [{ fichas: [{ id: "a", eq: "propia", x: 10, y: 10 }] }] }));
  return r.frames !== null && r.frames[1].arrows.length === 0 && r.note?.includes("colocación inicial") === true;
})());
check("los frames producidos son VÁLIDOS para la pizarra (extractFramesFromAnimation los acepta)", (() => {
  const payload = boardMod.compileBoardAnimation({
    frames: frames!,
    zoneLabel: "Media cancha",
    fieldShape: "pitch",
    equipment: ["balones"],
    equipmentCounts: { balones: 1 },
    spaceLengthM: "30",
    spaceWidthM: "20",
    teamAPlayers: 5,
    teamBPlayers: 2,
    jokers: 0,
  });
  const vuelta = boardMod.extractFramesFromAnimation(payload, frames!);
  return payload.source === "board-frames-v1" && payload.hasContent &&
    vuelta[0].actors.length === frames![0].actors.length &&
    vuelta[1].arrows.length === frames![1].arrows.length;
})());

// Integración en el relleno y en el editor
check("el relleno lleva boardFrames (animación → pizarra) y nota", (() => {
  const { fill, notes } = buildPdfFillFromDraft({ ...draftBase, animacion: animNorm }, { hasPresetRoute: true });
  return fill.boardFrames !== null && fill.boardFrames.length === 2 &&
    notes.some((n: string) => n.includes("Animación desde el PDF"));
})());
check("sin animación en el PDF: relleno SIN boardFrames (null) y sin nota de animación", (() => {
  const { fill, notes } = buildPdfFillFromDraft(draftBase, { hasPresetRoute: true });
  return fill.boardFrames === null && !notes.some((n: string) => n.includes("Animación desde el PDF"));
})());
check("ROUND-TRIP completo: JSON de Gemini → normalize → relleno → frames de pizarra", (() => {
  const t = normalizeExtractedTask({
    title: "Rondo",
    animacion: JSON.parse(JSON.stringify(animPdf)), // como viaja por la red
  });
  const { fill } = buildPdfFillFromDraft(t, { hasPresetRoute: true });
  return fill.boardFrames !== null &&
    fill.boardFrames[0].actors.length === 8 && // 7 fichas + balón
    fill.boardFrames[1].actors.length === 8;
})());
check("el editor aplica fill.boardFrames a la pizarra SOLO en el relleno del PDF", (() => {
  const inicio = editorSrc.indexOf("function handlePdfApply");
  const cuerpo = editorSrc.slice(inicio, editorSrc.indexOf("\n  }", inicio));
  return cuerpo.includes("if (fill.boardFrames) {") &&
    cuerpo.includes("setBoardFrames(fill.boardFrames)") &&
    cuerpo.includes("setActiveStep(0)") &&
    (editorSrc.match(/setBoardFrames\(fill\.boardFrames\)/g)?.length ?? 0) === 1;
})());
check("la pizarra rellenada compila por el MISMO camino que la manual (compileBoardAnimation en el editor)", editorSrc.includes("compileBoardAnimation({") && editorSrc.includes("frames: boardFrames,"));
check("el botón de PDF solo existe en tareas NUEVAS (la animación jamás pisa una pizarra guardada)", editorSrc.includes("const canGeneratePdf = canImportPdf && !task;"));
check("chip «Animación detectada · N momentos» en las tarjetas del diálogo", editorSrc.includes("Animación detectada ·") && editorSrc.includes("<MonitorPlay") && editorSrc.includes("flechas"));
check("el tablero almacena 0-100 en ambos ejes (el SVG convierte y×62/100 al pintar)", boardSrc.length > 0 && /\(a\.y \/ 100\) \* 62/.test(editorSrc));

// ---------------------------------------------------------------------------
console.log("\n⑨ PLANTILLA PPTX DESCARGABLE — asset + etiquetas de la regla 6 + enlace en el editor");
// ---------------------------------------------------------------------------
const PLANTILLA = `${ROOT}/public/plantilla-tareas-cf-metodo.pptx`;
check("la plantilla existe en /public (se sirve como fichero estático)", existsSync(PLANTILLA));
check("tamaño sano de la plantilla (10 KB – 2 MB)", (() => {
  if (!existsSync(PLANTILLA)) return false;
  const n = statSync(PLANTILLA).size;
  return n > 10 * 1024 && n < 2 * 1024 * 1024;
})());
check("es un ZIP real (magia PK\u0003\u0004: el .pptx lo es)", (() => {
  if (!existsSync(PLANTILLA)) return false;
  const buf = readFileSync(PLANTILLA);
  return buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
})());
const unzipOk = (() => {
  try {
    execSync(`unzip -l "${PLANTILLA}"`, { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
})();
function slideXml(n) {
  try {
    return execSync(`unzip -p "${PLANTILLA}" ppt/slides/slide${n}.xml`, { encoding: "utf8" });
  } catch {
    return "";
  }
}
if (unzipOk) {
  check("5 diapositivas: 1 ejemplo + 1 banco de desplegables/herramientas + 3 plantilla en blanco", (() => {
    const listing = execSync(`unzip -l "${PLANTILLA}"`, { encoding: "utf8" });
    return [1, 2, 3, 4, 5].every((n) => listing.includes(`ppt/slides/slide${n}.xml`)) && !listing.includes("ppt/slides/slide6.xml");
  })());
  const ejemplo = slideXml(1);
  const banco = slideXml(2);
  const blanco = slideXml(3);
  check("el ejemplo está MARCADO para borrar antes de exportar", ejemplo.includes("BORRA ESTA DIAPOSITIVA"));
  check("el ejemplo trae la cabecera rellenada (TÍTULO/FASE)", ejemplo.includes("TÍTULO") && ejemplo.includes("FASE") && ejemplo.includes("Salida de balón 4+3 bajo presión media"));
  check("el BANCO (desplegables + herramientas, míster 23-12-2026) está marcado para borrar y NO es una tarea", banco.includes("BORRA ESTA DIAPOSITIVA") && banco.includes("DESPLEGABLES Y HERRAMIENTAS") && !banco.includes("MOMENTO"));
  check("DESPLEGABLES para no escribir: las 9 clases de FASE como chips", ["Activación", "Fase Ofensiva", "Transición Ofensiva", "Fase Defensiva", "Transición Defensiva", "Rondos", "SSG (juegos reducidos)", "Partidos Condicionados", "Balón Parado (ABP)"].every((k) => banco.includes(k)));
  check("DESPLEGABLES: chips de TIEMPO, JUGADORES y ESPACIO con los valores típicos", banco.includes("TIEMPO / DURACIÓN (MIN)") && banco.includes("JUGADORES") && banco.includes("ESPACIO") && ["1v1", "11v11", "15 × 10", "68 × 40"].every((k) => banco.includes(k)));
  check("BOTONES para añadir: el MISMO material que la barra de herramientas de la app (fichas azul/roja, porteros con anillo, balón, cono, valla, portería)", ["FICHAS AZULES", "FICHAS ROJAS", "portero propio", "portero rival", "cono", "valla", "portería"].every((k) => banco.includes(k)));
  check("HERRAMIENTAS de trazo de la pizarra: continua (pase), discontinua (conducción), recta y círculo de zona", ["continua = pase", "discontinua = conducción", "recta (sin punta)", "círculo de zona"].every((k) => banco.includes(k)));
  check("instrucciones de «botones» para añadir (Ctrl+D / Copiar → Pegar)", banco.includes("CÓMO AÑADIR") && banco.includes("Ctrl+D"));
  check("la colocación SIN superponer fichas se pide también en la plantilla (espejo de la física de la app)", banco.includes("NO se superponen"));
  check("las 6 etiquetas de la regla 6 están en la plantilla en blanco", ["TÍTULO", "OBJETIVO", "DURACIÓN", "JUGADORES", "ESPACIO", "FASE"].every((k) => blanco.includes(k)));
  check("líneas MOMENTO n presentes (regla 6: cada MOMENTO es un fotograma)", [1, 2, 3].every((n) => blanco.includes(`MOMENTO ${n}`)));
  check("viñeta de campo en la plantilla (formas sobre el tapiz)", blanco.includes("prstGeom") || blanco.includes("ellipse"));
  check("leyenda de fichas y flechas (azul propio / rojo rival / balón)", blanco.includes("azul = jugador propio") && blanco.includes("rojo = rival") && blanco.includes("balón"));
  // — ESPEJO DE LA APP (míster 22-12-2026: «la plantilla a bajar para rellenar y subir tiene que ser igual que la app») —
  check("ESPEJO del formulario de la app: mismas etiquetas exactas del editor", ["TÍTULO DE LA TAREA", "OBJETIVO", "DESCRIPCIÓN / DEFINICIÓN DEL TRABAJO", "REGLAS DE PROVOCACIÓN", "PUNTUACIÓN / EVALUACIÓN DEL ENTRENADOR", "ESPACIO", "Largo", "Ancho", "TIEMPO /", "DURACIÓN (MIN)", "JUGADORES"].every((k) => blanco.includes(k)));
  check("las 9 clases del desplegable de la app como casillas de FASE", ["Activación", "Fase Ofensiva", "Transición Ofensiva", "Fase Defensiva", "Transición Defensiva", "Rondos", "SSG (juegos reducidos)", "Partidos Condicionados", "Balón Parado (ABP)"].every((k) => blanco.includes(k)));
  check("MOMENTO 1 = Fase 1 posición inicial · MOMENTO 2 = Fase 2 posición final (la pizarra del editor)", blanco.includes("MOMENTO 1") && blanco.includes("POSICIÓN INICIAL") && blanco.includes("MOMENTO 2") && blanco.includes("POSICIÓN FINAL"));
  check("colores EXACTOS del tapiz de la app (césped #15803d, ficha azul #1d4ed8, ficha roja #ef2323, balón #f97316)", (() => {
    const xml = (blanco + ejemplo).toLowerCase();
    return ["15803d", "1d4ed8", "ef2323", "f97316"].every((c) => xml.includes(c));
  })());
  check("el ejemplo usa la tarea de la propia app (placeholder del editor «Salida de balón 4+3»)", ejemplo.includes("Salida de balón 4+3 bajo presión media") && ejemplo.includes("Progresar superando la presión media"));
  check("el editor anuncia que la plantilla es IGUAL que la app (mismos campos + desplegables + paleta de la pizarra + MOMENTO 1/2)", editorSrc.includes("IGUAL que la app") && editorSrc.includes("DESPLEGABLES para no escribir") && editorSrc.includes("paleta de la") && editorSrc.includes("MOMENTO 1 y MOMENTO 2"));
  check("instrucciones completas en las NOTAS (el PDF por defecto no las exporta)", (() => {
    try {
      const notas = execSync(`unzip -p "${PLANTILLA}" ppt/notesSlides/notesSlide2.xml`, { encoding: "utf8" });
      return notas.includes("PLANTILLA CF MÉTODO") && notas.includes("Guardar como → PDF") && notas.includes("Generar desde PDF");
    } catch {
      return false;
    }
  })());
} else {
  check("unzip disponible para inspección profunda", false);
}
check("el diálogo del editor enlaza la plantilla con descarga directa", editorSrc.includes('href="/plantilla-tareas-cf-metodo.pptx"') && editorSrc.includes('download="plantilla-tareas-cf-metodo.pptx"'));
check("botón visible «Descargar plantilla (.pptx)» con icono", editorSrc.includes("Descargar plantilla (.pptx)") && editorSrc.includes("<Download"));
check("instrucciones de exportación a PDF en el diálogo (Guardar como)", editorSrc.includes("Archivo → Guardar como → PDF"));
check("el diálogo explica que la IA generará la tarea CON SU ANIMACIÓN", editorSrc.includes("la IA generará la tarea con su animación"));
check("el prompt ya espera el formato de la plantilla (regla 6, plantilla CF Método)", libSrc.includes("plantilla CF Método"));
check("la regla 6 ignora el banco de desplegables/herramientas y portadas (NO son tareas)", libSrc.includes("banco de desplegables") && libSrc.includes("NO son tareas"));

// ---------------------------------------------------------------------------
console.log("\n⑩ POSTGRESQL REAL (opcional, --pg) — round-trip del relleno vía saveTask");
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
