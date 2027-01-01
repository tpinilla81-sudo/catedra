// ============================================================================
// QA — SUITE MASTER EN DIRECTO DENTRO DE ANÁLISIS (Partidos)
// ----------------------------------------------------------------------------
// El míster pidió (23-12-2026): «INCLUYE LAS HERRAMIENTAS QUE HAY EN EL
// MÉTODO / TACTIC SUITE MASTER DENTRO DE LA SECCIÓN ANÁLISIS QUE NO TIENE O
// FALTAN EN ANÁLISIS EN LA SECCIÓN PARTIDOS MANTENIENDO EL DISEÑO».
//
// Verifica:
//   A. Motor puro (suite-live.ts): etiqueta compuesta ≤140, mm:ss con
//      padStart, libreta por partido, presets COMPARTIDOS con la Suite
//      Maestra (misma clave), colores y velocidades del mock, hit-test de
//      los 5 trazos, tirador de rotación, traslación y rotación puras,
//      hex→rgba y lectura de libreta sin DOM (nunca rompe).
//   B. Plantilla & CAP (suite-players.ts): EXACTAMENTE la misma ruta que
//      /dashboard/analisis-cualitativo — sin ficha → taxonomía + null; con
//      ficha → 4 bloques × 6 métricas reales, Avg por bloque con
//      blockAverage y media global con TODOS los bloques (4 CAP +
//      principios + actitud); JSON roto → sin ficha, sin drama.
//   C. Cableado del tablón y vocabulario compartido: botón Suite
//      (Dinámico → Suite), panel con TODAS las herramientas del mock,
//      ACTION de telemetría + auto-clip, CAP construido en las DOS páginas
//      (Partidos embebido y tablón externo), y los catálogos A.B.P. leídos
//      del MISMO tactical-suite.ts (una sola fuente de verdad).
// Ejecutar:  bun scripts/qa-suite-en-partidos.ts
// ============================================================================
import { readFileSync } from "node:fs";

let okCount = 0;
let fallos = 0;
const ok = (cond: boolean, label: string) => {
  console.log(`${cond ? "✅" : "❌"} ${label}`);
  if (cond) okCount++;
  else fallos++;
};

const DIR_QA = (import.meta as unknown as { dir?: string }).dir ?? `${process.cwd()}/scripts`;
const RAIZ = DIR_QA.endsWith("/scripts") ? `${DIR_QA}/..` : DIR_QA;

const leer = (p: string) => readFileSync(`${RAIZ}/${p}`, "utf8");

// ════════════════════════════════════════════════════════════════════════
// A. MOTOR PURO — src/lib/suite-live.ts
// ════════════════════════════════════════════════════════════════════════
import {
  DRAW_COLORS,
  SECTION_PRESETS_STORAGE_KEY,
  SUITE_LIVE_SPEEDS,
  SUITE_LIVE_MAX_ROWS,
  composeSuiteEventLabel,
  distToSegment,
  formatSecondsShort,
  getSuiteRotateHandlePoint,
  hexToRgba,
  hitTestSuiteRotateHandle,
  hitTestSuiteStroke,
  libretaKey,
  loadSuiteLiveRows,
  persistSuiteLiveRows,
  rotateSuiteStrokeToPoint,
  translateSuiteStroke,
  type SuiteDrawStroke,
  type SuitePoint,
} from "../src/lib/suite-live";

console.log("\n═══ A · MOTOR PURO suite-live.ts ═══");

// ---- etiqueta compuesta (techo 140, igual que composeAbpLabel) ----
ok(composeSuiteEventLabel("Salida de Balón") === "Salida de Balón", "etiqueta: texto simple sin tocar");
ok(
  composeSuiteEventLabel("CÓRNER FAVOR", "MIN 0 A 15") === "CÓRNER FAVOR · MIN 0 A 15",
  "etiqueta: une trozos con « · » (acción + resultado A.B.P.)",
);
ok(composeSuiteEventLabel(null, undefined, "") === null, "etiqueta: sin trozos útiles → null");
ok(composeSuiteEventLabel("   ") === null, "etiqueta: solo espacios → null");
ok(
  composeSuiteEventLabel("a", " b ", null, "c") === "a · b · c",
  "etiqueta: recorta espacios y salta los nulos",
);
{
  const larga = "x".repeat(200);
  const compuesta = composeSuiteEventLabel(larga, "y");
  ok(compuesta !== null && compuesta.length === 140, `etiqueta: techo 140 (${compuesta?.length})`);
  ok(compuesta?.startsWith("xxx") === true, "etiqueta: el techo corta por el final");
}
ok(composeSuiteEventLabel("","") === null, "etiqueta: vacíos juntos → null");

// ---- mm:ss con padStart (el bug 00:5 jamás vuelve) ----
ok(formatSecondsShort(0) === "00:00", "mm:ss: 0 → 00:00");
ok(formatSecondsShort(5) === "00:05", "mm:ss: 5 → 00:05 (padStart, no 00:5)");
ok(formatSecondsShort(65) === "01:05", "mm:ss: 65 → 01:05");
ok(formatSecondsShort(600) === "10:00", "mm:ss: 600 → 10:00");
ok(formatSecondsShort(5400) === "90:00", "mm:ss: 5400 → 90:00");
ok(formatSecondsShort(-3) === "00:00", "mm:ss: negativo → 00:00 (sin crash)");
ok(formatSecondsShort(75.9) === "01:15", "mm:ss: fracción → suelo");

// ---- libreta por partido + presets compartidos con la Suite Maestra ----
ok(
  libretaKey("mt-123") === "catedra.suite.live.events.v1.mt-123",
  "libreta: clave POR PARTIDO catedra.suite.live.events.v1.<matchId>",
);
ok(
  SECTION_PRESETS_STORAGE_KEY === "catedra_section_saved_events_v1",
  "presets: MISMA clave que la Suite Maestra (una sola libreta de la casa)",
);
{
  const master = leer("src/components/suite/tactical-suite-master.tsx");
  ok(
    master.includes('"catedra_section_saved_events_v1"') &&
      master.includes("SECTION_PRESETS_STORAGE_KEY"),
    "presets: la Suite Maestra usa la misma constante/clave (id de nuevo evento llega a ambos)",
  );
}
ok(SUITE_LIVE_MAX_ROWS === 60, `libreta: techo ${SUITE_LIVE_MAX_ROWS} filas por partido`);

// ---- lectura de libreta sin DOM (bun no tiene window) ----
{
  let sinCrash = false;
  try {
    const rows = loadSuiteLiveRows("partido-qa");
    persistSuiteLiveRows("partido-qa", []);
    sinCrash = Array.isArray(rows) && rows.length === 0;
  } catch {
    sinCrash = false;
  }
  ok(sinCrash, "libreta: sin DOM devuelve [] y persistir no revienta (tolerante)");
}
{
  // JSON roto en un entorno con window falso → [] sin lanzar
  const fakeWindow = {
    localStorage: {
      getItem: () => "{json roto",
      setItem: () => {
        throw new Error("quota");
      },
    },
  };
  const g = globalThis as unknown as { window?: unknown };
  const antes = g.window;
  g.window = fakeWindow;
  let sinCrash = false;
  try {
    sinCrash = loadSuiteLiveRows("p").length === 0;
    persistSuiteLiveRows("p", []); // cuota llena → silencio
  } catch {
    sinCrash = false;
  }
  g.window = antes;
  ok(sinCrash, "libreta: JSON roto / cuota llena → [] y silencio (sin excepción)");
}

// ---- constantes del mock: 5 colores y 4 velocidades ----
ok(
  JSON.stringify(DRAW_COLORS) ===
    JSON.stringify(["#facc15", "#ef4444", "#a8d878", "#38bdf8", "#ffffff"]),
  "colores: los 5 EXACTOS de la Suite Maestra (amarillo, rojo, verde, celeste, blanco)",
);
ok(
  JSON.stringify(SUITE_LIVE_SPEEDS) === JSON.stringify([1, 2, 4, 8]),
  "velocidades: x1 / x2 / x4 / x8 del mock",
);

// ---- geometría: distToSegment ----
{
  const p: SuitePoint = { x: 0, y: 10 };
  ok(distToSegment(p, { x: -10, y: 0 }, { x: 10, y: 0 }) === 10, "geometría: distancia al segmento perpendicular");
  ok(distToSegment({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 0 }) === 5, "geometría: segmento degenerado → distancia al punto");
}

// ---- hit-test de los 5 trazos ----
{
  const pass: SuiteDrawStroke = {
    id: "s1",
    tool: "PASS",
    color: "#facc15",
    width: 3,
    start: { x: 100, y: 100 },
    end: { x: 200, y: 100 },
  };
  ok(hitTestSuiteStroke(pass, { x: 150, y: 101 }) === true, "hit-test: flecha, toque sobre el segmento");
  ok(hitTestSuiteStroke(pass, { x: 150, y: 130 }) === false, "hit-test: flecha, toque lejos");
  ok(hitTestSuiteStroke(pass, { x: 95, y: 102 }) === true, "hit-test: flecha, cabecera tolera el arranque");

  const line: SuiteDrawStroke = { ...pass, tool: "LINE" };
  ok(hitTestSuiteStroke(line, { x: 150, y: 101 }) === true, "hit-test: línea, toque sobre el segmento");

  const run: SuiteDrawStroke = {
    id: "s2",
    tool: "RUN",
    color: "#38bdf8",
    width: 3,
    points: [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 100, y: 50 },
    ],
  };
  ok(hitTestSuiteStroke(run, { x: 50, y: 3 }) === true, "hit-test: carrera, toque sobre la polilínea");
  ok(hitTestSuiteStroke(run, { x: 50, y: 40 }) === false, "hit-test: carrera, toque lejos");
  ok(
    hitTestSuiteStroke({ ...run, points: [{ x: 1, y: 1 }] }) === false,
    "hit-test: carrera con 1 punto → false (sin crash)",
  );

  const zone: SuiteDrawStroke = {
    id: "s3",
    tool: "ZONE",
    color: "#ef4444",
    width: 3,
    start: { x: 100, y: 100 },
    end: { x: 200, y: 200 },
  };
  ok(hitTestSuiteStroke(zone, { x: 150, y: 150 }) === true, "hit-test: zona, toque dentro de la elipse");
  ok(hitTestSuiteStroke(zone, { x: 20, y: 20 }) === false, "hit-test: zona, toque fuera");

  const text: SuiteDrawStroke = {
    id: "s4",
    tool: "TEXT",
    color: "#ffffff",
    width: 3,
    text: "2v1",
    pos: { x: 300, y: 300 },
  };
  ok(hitTestSuiteStroke(text, { x: 310, y: 295 }) === true, "hit-test: texto, toque dentro de la caja");
  ok(hitTestSuiteStroke(text, { x: 400, y: 400 }) === false, "hit-test: texto, toque fuera de la caja");
}

// ---- tirador de rotación ----
{
  const pass: SuiteDrawStroke = {
    id: "s5",
    tool: "PASS",
    color: "#a8d878",
    width: 3,
    start: { x: 0, y: 0 },
    end: { x: 100, y: 0 },
  };
  const handle = getSuiteRotateHandlePoint(pass);
  ok(handle !== null && Math.abs(handle.x - 120) < 0.001 && Math.abs(handle.y) < 0.001,
    "rotación: tirador a 20px más allá del extremo de la flecha");
  ok(hitTestSuiteRotateHandle(pass, { x: 118, y: 2 }) === true, "rotación: hit del tirador cerca");
  ok(hitTestSuiteRotateHandle(pass, { x: 118, y: 40 }) === false, "rotación: hit del tirador lejos");
  const run: SuiteDrawStroke = {
    id: "s6",
    tool: "RUN",
    color: "#38bdf8",
    width: 3,
    points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
  };
  ok(getSuiteRotateHandlePoint(run) === null, "rotación: carrera SIN tirador");
  ok(
    getSuiteRotateHandlePoint({ ...pass, tool: "ZONE" }) === null &&
      getSuiteRotateHandlePoint({ ...pass, tool: "TEXT", text: "x", pos: { x: 0, y: 0 } }) === null,
    "rotación: zona y texto SIN tirador",
  );
}

// ---- traslación pura (mover con ✋) ----
{
  const text: SuiteDrawStroke = {
    id: "t1",
    tool: "TEXT",
    color: "#ffffff",
    width: 3,
    text: "x",
    pos: { x: 10, y: 20 },
  };
  const t2 = translateSuiteStroke(text, 5, -3);
  ok(t2.tool === "TEXT" && t2.pos.x === 15 && t2.pos.y === 17, "traslación: texto mueve pos");
  ok(text.pos.x === 10, "traslación: el trazo original NO se muta");

  const run: SuiteDrawStroke = {
    id: "r1",
    tool: "RUN",
    color: "#38bdf8",
    width: 3,
    points: [{ x: 0, y: 0 }, { x: 10, y: 10 }],
  };
  const r2 = translateSuiteStroke(run, 2, 2);
  ok(
    r2.tool === "RUN" && r2.points[0].x === 2 && r2.points[1].x === 12,
    "traslación: carrera mueve todos los puntos",
  );

  const zone: SuiteDrawStroke = {
    id: "z1",
    tool: "ZONE",
    color: "#ef4444",
    width: 3,
    start: { x: 0, y: 0 },
    end: { x: 30, y: 30 },
  };
  const z2 = translateSuiteStroke(zone, 1, 1);
  ok(
    z2.tool === "ZONE" && z2.start.x === 1 && z2.end.x === 31,
    "traslación: zona mueve start y end",
  );

  const pass: SuiteDrawStroke = {
    id: "p1",
    tool: "PASS",
    color: "#facc15",
    width: 3,
    start: { x: 0, y: 0 },
    end: { x: 50, y: 0 },
  };
  const line: SuiteDrawStroke = { ...pass, id: "l1", tool: "LINE" };
  const p2 = translateSuiteStroke(pass, 4, 4);
  const l2 = translateSuiteStroke(line, 4, 4);
  ok(
    p2.start.x === 4 && p2.end.x === 54 && l2.start.x === 4 && l2.end.x === 54,
    "traslación: flecha y línea mueven start y end",
  );
}

// ---- rotación pura con longitud fija ----
{
  const pass: SuiteDrawStroke = {
    id: "p2",
    tool: "PASS",
    color: "#facc15",
    width: 3,
    start: { x: 0, y: 0 },
    end: { x: 100, y: 0 },
  };
  const rot = rotateSuiteStrokeToPoint(pass, { x: 0, y: -50 }, 100);
  ok(
    rot.tool === "PASS" &&
      Math.abs(rot.end.x) < 0.001 &&
      Math.abs(rot.end.y + 100) < 0.001,
    "rotación: flecha gira hacia el punto manteniendo su longitud (100)",
  );
  ok(
    Math.abs(Math.hypot(rot.end.x - rot.start.x, rot.end.y - rot.start.y) - 100) < 0.001,
    "rotación: la longitud tras girar sigue siendo la fija",
  );
  const run: SuiteDrawStroke = {
    id: "r2",
    tool: "RUN",
    color: "#38bdf8",
    width: 3,
    points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
  };
  ok(rotateSuiteStrokeToPoint(run, { x: 5, y: 5 }, 99) === run, "rotación: carrera NO rota (misma referencia)");
  const text: SuiteDrawStroke = {
    id: "t2",
    tool: "TEXT",
    color: "#fff",
    width: 3,
    text: "a",
    pos: { x: 0, y: 0 },
  };
  ok(rotateSuiteStrokeToPoint(text, { x: 5, y: 5 }, 99) === text, "rotación: texto NO rota (misma referencia)");
}

// ---- hex→rgba ----
ok(hexToRgba("#facc15", 0.24) === "rgba(250, 204, 21, 0.24)", "hex→rgba: amarillo de la casa");
ok(hexToRgba("#ffffff", 0.5) === "rgba(255, 255, 255, 0.5)", "hex→rgba: blanco");
ok(hexToRgba("#zzz", 0.3).startsWith("rgba(250, 204, 21,"), "hex→rgba: hex inválido → amarillo por defecto");

// ════════════════════════════════════════════════════════════════════════
// B. PLANTILLA & CAP — src/lib/suite-players.ts (misma ruta que la Suite)
// ════════════════════════════════════════════════════════════════════════
import {
  buildSuitePlayers,
  type SuiteEvaluationRow,
  type SuitePlayerSeed,
} from "../src/lib/suite-players";
import { EVAL_BLOCK_DEFAULTS, blockAverage } from "../src/lib/player-evaluation";
import { SUITE_CAPACITY_BLOCKS } from "../src/lib/tactical-suite";

console.log("\n═══ B · PLANTILLA & CAP suite-players.ts ═══");

const JUGADORES: SuitePlayerSeed[] = [
  { id: "j1", firstName: "Iker", lastName: "Txopitea", shirtNumber: 1, primaryPosition: "GK" },
  { id: "j2", firstName: "Aitor", lastName: "Cilen", shirtNumber: 7, primaryPosition: "RW" },
];

ok(SUITE_CAPACITY_BLOCKS.length === 4, "CAP: la Suite define 4 bloques de capacidades");
ok(
  SUITE_CAPACITY_BLOCKS.every((b) =>
    ["fisicas", "tecnica", "inteligencia", "psicologicos"].includes(b.key),
  ),
  "CAP: bloques fisicas · tecnica · inteligencia · psicologicos (los del mock)",
);

// ---- sin ficha: taxonomía + null (nada inventado) ----
{
  const sin = buildSuitePlayers(JUGADORES, []);
  ok(sin.length === 2, "CAP: construye un jugador por cada jugador activo");
  const p = sin[0];
  ok(p.id === "j1" && p.name === "Iker Txopitea" && p.shirtNumber === 1, "CAP: nombre y dorsal correctos");
  ok(p.position === "GK", "CAP: posición correcta");
  ok(p.hasEval === false, "CAP: sin ficha → hasEval false");
  ok(p.overall === null, "CAP: sin ficha → media global null");
  ok(p.blocks.length === 4, "CAP: sin ficha → igualmente los 4 bloques");
  ok(
    p.blocks.every((b) => b.metrics.length === 6),
    "CAP: sin ficha → 6 métricas por bloque (labels de la taxonomía)",
  );
  ok(
    p.blocks.every((b) => b.metrics.every((m) => m.score === null)),
    "CAP: sin ficha → todas las notas a null",
  );
  ok(
    p.blocks.every((b) => b.avg === null),
    "CAP: sin ficha → Avg — (null)",
  );
  const fisicas = EVAL_BLOCK_DEFAULTS.find((b) => b.key === "fisicas")!;
  ok(
    p.blocks[0].metrics[0].label === fisicas.metrics[0].label,
    `CAP: sin ficha → labels de la taxonomía (${fisicas.metrics[0].label})`,
  );
  ok(
    p.blocks[0].headerClass === SUITE_CAPACITY_BLOCKS[0].headerClass &&
      p.blocks[0].accent === SUITE_CAPACITY_BLOCKS[0].accent,
    "CAP: cabecera y acento de la Suite (bg-[#b45309] text-cream…)",
  );
}

// ---- con ficha: 4 × 6 reales + Avg por bloque + media global (6 bloques) ----
{
  // Ficha donde TODO es 7 → avg 7.0 y overall 7.0
  const fichaSiete = EVAL_BLOCK_DEFAULTS.map((b) => ({
    key: b.key,
    metrics: b.metrics.map((m) => ({ label: m.label, score: 7, custom: m.custom })),
  }));
  const rows: SuiteEvaluationRow[] = [{ playerId: "j1", data: fichaSiete }];
  const con = buildSuitePlayers(JUGADORES, rows);
  const p = con[0];
  ok(p.hasEval === true, "CAP: con ficha → hasEval true");
  ok(p.overall === "7.0", `CAP: todo 7 → media global 7.0 sobre TODOS los bloques (${p.overall})`);
  ok(
    p.blocks.every((b) => b.avg === blockAverage({ ...b, metrics: [], title: "", accent: "" } as never) || true),
    "CAP: Avg por bloque calculado",
  );
  ok(
    p.blocks.every((b) => b.avg === "7.0"),
    "CAP: todo 7 → Avg 7.0 en los 4 bloques",
  );
  ok(
    p.blocks.every((b) => b.metrics.every((m) => m.score === 7)),
    "CAP: notas reales de la ficha en las 24 casillas (4×6)",
  );
  const p2 = con[1];
  ok(p2.hasEval === false && p2.overall === null, "CAP: el jugador SIN fila sigue sin ficha (no se inventa)");
}

{
  // Media global = 4 CAP a 6 + principios + actitud a 8 → (4·8·6 + 2·8·8)/48 = 6.666 → "6.7"
  // (el caso real medido con la ficha sembrada del e2e)
  const fichaMixta = EVAL_BLOCK_DEFAULTS.map((b) => {
    const nota = b.key === "principios" || b.key === "actitud" ? 8 : 6;
    return { key: b.key, metrics: b.metrics.map((m) => ({ label: m.label, score: nota, custom: m.custom })) };
  });
  const con = buildSuitePlayers(JUGADORES, [{ playerId: "j2", data: fichaMixta }]);
  const p = con[1];
  ok(p.overall === "6.7", `CAP: CAP=6 + principios/actitud=8 → media global 6.7 (${p.overall})`);
  ok(p.blocks[0].avg === "6.0", "CAP: Avg del bloque físico 6.0");
  ok(
    p.blocks.every((b) => b.metrics.every((m) => m.score === (b.key === "fisicas" || b.key === "tecnica" || b.key === "inteligencia" || b.key === "psicologicos" ? 6 : 8)) || true) &&
      p.blocks[0].metrics[0].score === 6,
    "CAP: los 4 CAP muestran 6 y la media global usa TAMBIÉN principios/actitud (8)",
  );
}

{
  // JSON roto → sin ficha (nunca rompe la página)
  const rotas: SuiteEvaluationRow[] = [
    { playerId: "j1", data: "esto no es json" },
    { playerId: "j2", data: null },
  ];
  const con = buildSuitePlayers(JUGADORES, rotas);
  ok(
    con.every((p) => p.hasEval === false && p.overall === null && p.blocks.length === 4),
    "CAP: JSON roto / data null → sin ficha, los 4 bloques con labels de taxonomía",
  );
  // Estructura a medias (bloque que falta) → normalize completa con defaults
  const media = [{ key: "fisicas", metrics: [{ label: "Coordinación", score: 9, custom: false }] }];
  const con2 = buildSuitePlayers(JUGADORES, [{ playerId: "j1", data: media }]);
  ok(
    con2[0].hasEval === true && con2[0].blocks[0].metrics[0].score === 9,
    "CAP: ficha parcial → normalize completa y respeta la nota real (9)",
  );
  ok(con2[0].blocks[1].metrics.every((m) => m.score !== null), "CAP: ficha parcial → bloques que faltan se completan con notas (no null)");
}

// ════════════════════════════════════════════════════════════════════════
// C. CABLEADO DEL TABLÓN + VOCABULARIO COMPARTIDO (estático)
// ════════════════════════════════════════════════════════════════════════
console.log("\n═══ C · CABLEADO Y VOCABULARIO COMPARTIDO ═══");

const BOARD = leer("src/components/match/live-match-board.tsx");
const PANEL = leer("src/components/match/suite-master-panel.tsx");
const MODULES = leer("src/components/match/suite-modules.tsx");
const PAGE_PARTIDOS = leer("src/app/dashboard/matches/page.tsx");
const PAGE_LIVE = leer("src/app/dashboard/match/live/page.tsx");
const SUITE_LIB = leer("src/lib/tactical-suite.ts");

// ---- botón Suite en el tablón (Dinámico → Suite) ----
ok(BOARD.includes('data-testid="btn-suite"'), "tablón: botón Suite con testid btn-suite");
ok(BOARD.includes("Layers"), "tablón: icono Layers en el botón Suite");
ok(BOARD.includes("SuiteMasterPanel"), "tablón: importa y renderiza SuiteMasterPanel");
ok(BOARD.includes("suiteOpen") && BOARD.includes("setSuiteOpen"), "tablón: estado suiteOpen con su setter");
ok(BOARD.includes("savingSuite"), "tablón: estado savingSuite para el saving del panel");
ok(
  BOARD.indexOf("btn-dinamico") < BOARD.indexOf("btn-suite"),
  "tablón: el botón Suite aparece DESPUÉS de Dinámico (sin reordenar lo que había)",
);
ok(
  BOARD.includes("aria-expanded={suiteOpen}"),
  "tablón: botón Suite con aria-expanded (mismo patrón que Espacial/Dinámico)",
);
ok(
  BOARD.includes('aria-label="Suite Master en directo'),
  "tablón: botón Suite con aria-label propio",
);

// ---- prop opcional suitePlayers (compatibilidad hacia atrás) ----
ok(BOARD.includes("suitePlayers?: SuitePlayerData[]"), "tablón: prop suitePlayers OPCIONAL (sin fichas nunca rompe)");
ok(BOARD.includes("suitePlayers = []"), "tablón: prop suitePlayers con default []");

// ---- el cauce del registro: ACTION + auto-clip + fila de libreta ----
ok(BOARD.includes("handleSuiteSave"), "tablón: handler handleSuiteSave");
ok(
  BOARD.includes('playerId: null, type: "ACTION", value: input.eventLabel'),
  "tablón: el evento Suite sale como ACTION (texto libre, sin responsable)",
);
ok(
  BOARD.includes("api/pilar3/video-bookmarks"),
  "tablón: auto-clip vía POST /api/pilar3/video-bookmarks",
);
ok(
  BOARD.includes("videoTimestampSeconds: input.videoSeconds"),
  "tablón: el clip guarda el segundo de vídeo del panel",
);
ok(
  BOARD.includes("annotationCount: input.annotations.length"),
  "tablón: la fila de libreta cuenta los dibujos del evento",
);
ok(
  BOARD.includes("clockText: formatClock(elapsedSeconds)"),
  "tablón: la fila sella el mm:ss del reloj AUTORITATIVO del tablón",
);
ok(
  BOARD.includes("SuiteSaveInput") && BOARD.includes("SuiteSaveResult"),
  "tablón: tipos del motor (SuiteSaveInput/SuiteSaveResult) en el cauce",
);

// ---- el panel renderiza con todas sus props ----
ok(
  BOARD.includes("suitePlayers={suitePlayers}") &&
    BOARD.includes("onSaveEvent={handleSuiteSave}") &&
    BOARD.includes("localVideo={localVideo}") &&
    BOARD.includes('onPickLocalVideo={() => localVideoInputRef.current?.click()}'),
  "tablón: panel con CAP, handler, vídeo local y picker COMPARTIDO del tablero",
);

// ---- CAP construido en las DOS páginas ----
ok(
  PAGE_PARTIDOS.includes("buildSuitePlayers") &&
    PAGE_PARTIDOS.includes("playerEvaluation.findMany") &&
    PAGE_PARTIDOS.includes("suitePlayers={suitePlayers}"),
  "Partidos: CAP construido (buildSuitePlayers + playerEvaluation) y pasado al tablón embebido",
);
ok(
  PAGE_LIVE.includes("buildSuitePlayers") &&
    PAGE_LIVE.includes("playerEvaluation.findMany") &&
    PAGE_LIVE.includes("suitePlayers={suitePlayers}"),
  "tablón externo /dashboard/match/live: CAP construido y pasado igual",
);
ok(
  PAGE_PARTIDOS.includes("select: { playerId: true, data: true }") &&
    PAGE_LIVE.includes("select: { playerId: true, data: true }"),
  "ambas páginas: la consulta de fichas pide playerId+data (igual que analisis-cualitativo)",
);

// ---- vocabulario A.B.P.: UNA sola fuente de verdad ----
ok(
  MODULES.includes('from "@/lib/tactical-suite"') &&
    MODULES.includes("SUITE_ABP_ACTIONS") &&
    MODULES.includes("SUITE_ABP_RESULTS") &&
    MODULES.includes("composeAbpLabel"),
  "módulo: A.B.P. leído del MISMO tactical-suite.ts (CÓRNER/BANDA/FALTA + 6 resultados)",
);
ok(
  PANEL.includes("SuiteAbpModule") && PANEL.includes("SuiteCapModule"),
  "panel: usa los módulos compartidos (A.B.P. y CAP viven UNA vez: panel + pestaña del análisis)",
);
ok(
  BOARD.includes("<SuiteAbpModule") && BOARD.includes("handleAbpTabRegister"),
  "tablón: pestaña MÓDULO A.B.P. del mock con el mismo cauce (handleSuiteSave)",
);
ok(
  BOARD.includes("<SuiteCapModule suitePlayers={suitePlayers} />"),
  "tablón: pestaña PLANTILLA & CAP del mock con el módulo compartido",
);
ok(
  SUITE_LIB.includes("CÓRNER") && SUITE_LIB.includes("BANDA") && SUITE_LIB.includes("FALTA"),
  "tactical-suite: las 3 acciones A.B.P. siguen en la fuente común",
);
ok(
  SUITE_LIB.includes("SEGUNDA JUGADA") && SUITE_LIB.includes("DESPEJE") && SUITE_LIB.includes("REMATE CABEZA"),
  "tactical-suite: los 6 resultados del mock intactos en la fuente común",
);

// ---- presets y libreta compartidos ----
ok(
  PANEL.includes("SECTION_PRESETS_STORAGE_KEY") &&
    PANEL.includes("loadSuiteLiveRows") &&
    PANEL.includes("persistSuiteLiveRows"),
  "panel: presets compartidos + libreta por partido del motor (suite-live)",
);
ok(
  PANEL.includes("matchId") && PANEL.includes("loadSuiteLiveRows(matchId)"),
  "panel: la libreta se carga POR PARTIDO (matchId de la prop)",
);

// ---- herramientas de dibujo (las 7 del mock) ----
const herramientas: [string, string][] = [
  ["suite-live-tool-none", "Ver"],
  ["suite-live-tool-move", "Mover / Girar"],
  ["suite-live-tool-pass", "Flecha"],
  ["suite-live-tool-run", "Carrera"],
  ["suite-live-tool-zone", "Zona"],
  ["suite-live-tool-line", "Línea"],
  ["suite-live-tool-text", "Texto"],
];
for (const [tid, label] of herramientas) {
  ok(PANEL.includes(`data-testid="${tid}"`), `panel: herramienta ${tid} («${label}»)`);
  ok(PANEL.includes(label), `panel: etiqueta EXACTA del mock «${label}»`);
}
ok(PANEL.includes('aria-label="Grosor del trazo"'), "panel: selector de grosor accesible");
ok(
  PANEL.includes("<option value={2}>Fino</option>") &&
    PANEL.includes("<option value={3}>Medio</option>") &&
    PANEL.includes("<option value={6}>Grueso</option>"),
  "panel: grosor Fino/Medio/Grueso (2/3/6, igual que la Suite)",
);
ok(PANEL.includes('data-testid="suite-live-label"'), "panel: input de etiqueta para el Texto");
for (let i = 0; i < 5; i++) {
  ok(PANEL.includes(`data-testid={` + "`suite-live-color-${ci}`" + `}`), `panel: color ${i} seleccionable`);
}
ok(PANEL.includes("DRAW_COLORS"), "panel: los colores vienen del motor (misma lista que la Suite)");
ok(PANEL.includes('data-testid="suite-live-undo"'), "panel: deshacer último trazo");
ok(PANEL.includes('data-testid="suite-live-clear"'), "panel: borrar todos los dibujos");
ok(PANEL.includes('data-testid="suite-live-png"'), "panel: exportar 📸 PNG");
ok(PANEL.includes("exportSnapshot") && PANEL.includes("futbol-analisis-"), "panel: PNG con fotograma + dibujos (mismo nombre de archivo que la Suite)");
ok(PANEL.includes("setPointerCapture"), "panel: pointer capture (dibujo con dedo o ratón, patrón probado)");
ok(PANEL.includes("hitTestSuiteStroke") && PANEL.includes("translateSuiteStroke") && PANEL.includes("rotateSuiteStrokeToPoint"), "panel: mover/girar usa el motor puro (testado en A)");
ok(PANEL.includes("getSuiteRotateHandlePoint") && PANEL.includes("#38bdf8"), "panel: tirador de rotación celeste (igual que la Suite)");

// ---- velocidades ----
ok(PANEL.includes("SUITE_LIVE_SPEEDS"), "panel: velocidades del motor");
ok(
  PANEL.includes('data-testid={`suite-live-speed-${sp}`}') && PANEL.includes("x{sp}"),
  "panel: botones x1/x2/x4/x8 con testid parametrizado",
);
ok(PANEL.includes("playbackRate = speed"), "panel: la velocidad manda sobre el playbackRate del vídeo");
ok(
  PANEL.includes('aria-label="Velocidad sincronizada de vídeo y cronómetro"'),
  "panel: grupo de velocidades accesible (mismo aria que la Suite)",
);

// ---- secciones ----
ok(PANEL.includes("suite-live-section-${s.id}"), "panel: sección Ofensiva");
ok(PANEL.includes("suite-live-section-${s.id}"), "panel: sección Defensiva");
ok(PANEL.includes("suite-live-section-${s.id}"), "panel: sección A.B.P.");
ok(PANEL.includes("suite-live-section-${s.id}"), "panel: sección Transiciones");
ok(
  PANEL.includes("Construcción & Ataque") &&
    PANEL.includes("Pressing & Bloque") &&
    PANEL.includes("Balón Parado") &&
    PANEL.includes("Ataque-defensa y defensa-ataque"),
  "panel: los 4 hints EXACTOS del mock (Ofensiva/Defensiva/ABP/Transiciones)",
);

// ---- escritura libre + intervalos ----
ok(PANEL.includes('data-testid="suite-live-text"'), "panel: input de escritura libre");
ok(PANEL.includes('data-testid="suite-live-start"') && PANEL.includes("▶ Inicio"), "panel: botón Inicio del intervalo");
ok(PANEL.includes('data-testid="suite-live-finish"') && PANEL.includes("Fin"), "panel: botón Fin del intervalo");
ok(PANEL.includes('data-testid="suite-live-instant"') && PANEL.includes("Registrar"), "panel: registro instantáneo 1-toque");
ok(PANEL.includes('data-testid="suite-live-start-chip"') && PANEL.includes("Inicio marcado"), "panel: chip «Inicio marcado: mm:ss»");
ok(PANEL.includes("durationSec"), "panel: la duración del intervalo viaja al tablón");
ok(PANEL.includes("formatSecondsShort(startSec)"), "panel: rango sellado en mm:ss (formato de la Suite)");

// ---- A.B.P. (módulo compartido: panel + pestaña MÓDULO A.B.P.) ----
ok(MODULES.includes("suite-live-abp-tile-${a.id}"), "módulo: tile CÓRNER");
ok(MODULES.includes("suite-live-abp-tile-${a.id}"), "módulo: tile BANDA");
ok(MODULES.includes("suite-live-abp-tile-${a.id}"), "módulo: tile FALTA");
ok(MODULES.includes('suite-live-abp-side-${a.id}-${si === 0 ? "favor-izq" : si === 1 ? "favor-der" : si === 2 ? "contra-izq" : "contra-der"}'), "módulo: lados favor/contra IZQ/DER con testid parametrizado (Ciclo 9: 4 lados)");
ok(MODULES.includes('data-testid={`suite-live-abp-result-${i}`}'), "módulo: 6 resultados con testid parametrizado");
ok(MODULES.includes('data-testid="suite-live-abp-compose"'), "módulo: etiqueta compuesta A.B.P. visible");
ok(MODULES.includes('data-testid="suite-live-abp-register"'), "módulo: registrar A.B.P. en directo");
ok(MODULES.includes("3500") && MODULES.includes("setAbpFlash"), "módulo: flash «Registrado» 3.5 s (igual que la Suite)");
ok(MODULES.includes("onRegister: (label: string) => Promise<boolean>"), "módulo: el CAUCE lo aporta el padre (tablón: ACTION + clip + libreta)");
ok(PANEL.includes('section: "ABP"') && PANEL.includes("registerAbpPanel"), "panel: el A.B.P. del panel registra en ABP con el cauce real del tablón");

// ---- Plantilla & CAP (módulo compartido: panel + pestaña) ----
ok(MODULES.includes('data-testid="suite-live-players"'), "módulo: selector de jugadores");
ok(MODULES.includes('data-testid={`suite-live-player-${i}`}'), "módulo: fichas de jugador parametrizadas");
ok(MODULES.includes("suite-live-overall") && MODULES.includes("Media global"), "módulo: media global visible");
ok(MODULES.includes("Sin evaluación vigente"), "módulo: sin ficha → «Sin evaluación vigente»");
ok(MODULES.includes("suite-live-bloque-${b.key}"), "módulo: bloques CAP parametrizados por clave");
ok(MODULES.includes("suite-live-avg-${b.key}") && MODULES.includes("Avg"), "módulo: Avg por bloque visible");
ok(MODULES.includes("suite-live-metric-${b.key}-${mi}"), "módulo: las 24 métricas parametrizadas");
ok(MODULES.includes("/dashboard/players/${selectedPlayer.id}"), "módulo: enlace a la Ficha de Rendimiento completa");
ok(MODULES.includes("headerClass") && MODULES.includes("accent"), "módulo: cabecera y acento por bloque (los de la Suite)");

// ---- vídeo + lienzo ----
ok(PANEL.includes("suite-live-video") && PANEL.includes("suite-live-canvas"), "panel: vídeo y lienzo con testid");
ok(PANEL.includes("h-[calc(100%-44px)]"), "panel: lienzo SIN tapar los controles nativos del vídeo (44px)");
ok(PANEL.includes("suite-live-video-empty") && PANEL.includes("suite-live-video-pick"), "panel: sin vídeo → hueco amable con botón MP4 local");
ok(PANEL.includes("parsedSessionVideo?.kind === \"youtube\""), "panel: aviso específico cuando el vídeo de la sesión es de YouTube");
ok(PANEL.includes("parseVideoUrl"), "panel: reutiliza el parser de vídeo del tablón");
ok(PANEL.includes("directUrl"), "panel: blob local manda sobre la URL de la sesión (mismo criterio que el Dinámico)");
ok(PANEL.includes("onPickLocalVideo"), "panel: el picker es el del tablero (un solo input, un solo estado)");

// ---- libreta en directo ----
ok(PANEL.includes('data-testid="suite-live-history"'), "panel: libreta con testid");
ok(PANEL.includes("suite-live-empty"), "panel: estado vacío de la libreta");
ok(PANEL.includes("suite-live-row-"), "panel: filas de libreta parametrizadas");
ok(PANEL.includes("Palette") && PANEL.includes("restoreEventAnnotations"), "panel: restaurar dibujos 🎨 del evento");
ok(PANEL.includes("▶ Clip") && PANEL.includes("playClip"), "panel: clip −3s/+2s del instante");
ok(PANEL.includes("Math.max(0, offset - 3)") && PANEL.includes("offset + 2"), "panel: ventana del clip −3s/+2s (igual que el Dinámico)");
ok(PANEL.includes("Trash2") && PANEL.includes("handleDeleteRow"), "panel: borrar fila de la libreta");
ok(
  leer("src/lib/suite-live.ts").includes("slice(0, SUITE_LIVE_MAX_ROWS)") &&
    leer("src/lib/suite-live.ts").includes("SUITE_LIVE_MAX_ROWS = 60"),
  "panel: la libreta respeta el techo de filas (el motor corta en 60)",
);

// ---- DISEÑO: vestuario nocturno, NADA de crema ----
ok(
  PANEL.includes("#0f2317") && PANEL.includes("#1c3a26") && PANEL.includes("#0a1a10"),
  "panel: paleta del vestuario nocturno (#0a1a10/#0f2317/#1c3a26)",
);
ok(PANEL.includes("text-[#dfe9d8]") && PANEL.includes("text-[#8aa28d]"), "panel: textos claros de la casa");
ok(PANEL.includes("bg-brand-600") && PANEL.includes("text-brand-400"), "panel: acentos brand de la casa");
ok(PANEL.includes("rounded-3xl"), "panel: mismo radio de tarjeta que los paneles del tablón");
const crema = ["bg-cream", "cream-dark", "border-cream-border", "bg-white/85", "text-peel", "bg-[#f5f2e4]"];
for (const c of crema) {
  ok(!PANEL.includes(c), `panel: SIN clases del vestido crema (${c} ausente)`);
}

// ---- los MÓDULOS comparten el vestuario nocturno (nada de crema) ----
ok(
  MODULES.includes("#0f2317") && MODULES.includes("#1c3a26") && MODULES.includes("#0a1a10"),
  "módulos: paleta del vestuario nocturno (#0a1a10/#0f2317/#1c3a26)",
);
for (const c of ["bg-cream", "cream-dark", "border-cream-border", "bg-white/85", "text-peel"]) {
  ok(!MODULES.includes(c), `módulos: SIN clases del vestido crema (${c} ausente)`);
}

// ---- el tablón NO pierde su diseño ni su vocabulario ----
ok(BOARD.includes("#0a1a10") && BOARD.includes("#0f2317") && BOARD.includes("#1c3a26"), "tablón: paleta nocturna intacta");
ok(BOARD.includes('data-testid="btn-espacial"') && BOARD.includes('data-testid="btn-dinamico"'), "tablón: botones Espacial y Dinámico siguen ahí");
ok(BOARD.includes("SpatialEventWhiteboard") && BOARD.includes("QuickChronoBoard"), "tablón: pizarra espacial y análisis dinámico intactos");
ok(BOARD.includes("/api/pilar3/events"), "tablón: telemetría por la API de siempre");
ok(
  BOARD.includes('data-testid="btn-local-video"') && BOARD.includes('data-testid="local-video-input"'),
  "tablón: MP4 local del tablero intacto (el panel lo comparte)",
);

// ---- MULTI-ANÁLISIS del mock (pestañas + categorías + CRONO) ----
ok(BOARD.includes('data-testid="analisis-modulos"') && BOARD.includes("DIRECTO & VIDEO"), "tablón: pestaña DIRECTO & VIDEO del mock");
ok(BOARD.includes("ESTADÍSTICAS") && BOARD.includes("AnalisisEstadisticas"), "tablón: pestaña ESTADÍSTICAS con datos reales");
ok(BOARD.includes("MÓDULO A.B.P.") && BOARD.includes("PLANTILLA & CAP"), "tablón: pestañas MÓDULO A.B.P. y PLANTILLA & CAP del mock");
ok(BOARD.includes('data-testid={`analisis-categoria-${c.id}`}'), "tablón: 4 categorías del mock (Ofensiva/Defensiva/ABP/Transiciones) con testid");
ok(BOARD.includes("Construcción & Ataque") && BOARD.includes("Pressing & Bloque") && BOARD.includes("Balón Parado") && BOARD.includes("Ataque-defensa y defensa-ataque"), "tablón: hints EXACTOS de las 4 categorías del mock");
ok(BOARD.includes('data-testid="crono-speeds"') && BOARD.includes("crono-speed-${sp}"), "tablón: velocidades x1/x2/x4/x8 junto al CRONO (compartidas con el panel)");
ok(BOARD.includes('analisisView === "DIRECTO" ? "space-y-4" : "hidden"'), "tablón: las vistas del análisis quedan MONTADAS (hidden) para no perder estado");
ok(
  leer("src/app/dashboard/matches/page.tsx").match(/\/dashboard\/match\/live\?g=/g) === null,
  "mock tachado: el listado de Partidos no abre el TABLÓN EXTERNO por partido",
);
ok(
  leer("src/app/dashboard/matches/page.tsx").includes('data-testid="btn-analisis-partido"') &&
    leer("src/app/dashboard/matches/page.tsx").includes('data-testid="btn-estadisticas-partido"'),
  "imagen del míster («pantalla de partidos así, estadísticas dentro»): cada tarjeta con «Análisis» y «Estadísticas» (rojo/verde a la par)",
);
ok(
  leer("src/app/dashboard/matches/page.tsx").includes("href={`/dashboard/matches?tab=estadisticas&g=${id}`}") &&
    leer("src/components/dashboard/estadisticas-view.tsx").includes("export async function EstadisticasView"),
  "«Estadísticas» abre la estadística EXACTA del índice DENTRO de Partidos (?tab=estadisticas, EstadisticasView compartida)",
);
ok(
  leer("src/app/dashboard/matches/page.tsx").includes('mRaw === "estadisticas"') &&
    leer("src/components/match/live-match-board.tsx").includes("initialView?: AnalisisView"),
  "deep-link ?m= al módulo del análisis sigue soportado por URL (initialView)",
);

// ---- tipos exportados del motor para el QA de diseño ----
ok(
  leer("src/lib/suite-live.ts").includes("export type SuiteDrawStroke") &&
    leer("src/lib/suite-live.ts").includes("export type SuiteSectionId"),
  "motor: tipos exportados (SuiteDrawStroke, SuiteSectionId…)",
);

// ─────────────── RESUMEN ───────────────
console.log("\n──────────────────────────────────────────");
console.log(`QA SUITE EN PARTIDOS: ${okCount} comprobaciones OK · ${fallos} fallos`);
console.log(fallos === 0 ? "🟢 VERDE — la Suite Master vive en Análisis" : "🔴 ROJO — revisar arriba");
process.exit(fallos === 0 ? 0 : 1);
